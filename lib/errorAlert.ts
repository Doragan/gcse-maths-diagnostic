import { after } from 'next/server'
import { Resend } from 'resend'
import { sendTransactionalEmail } from './email/brevo'
import { founderAddress } from './email/founderAddress'
import { claimAlert } from './rateLimit'

/**
 * Emails the founder when something breaks. Server only.
 *
 * Nearly every API route catches its own failures and logs them, so the one
 * place they all pass through is console.error. instrumentation.ts has every
 * call to it reported here, which means:
 *
 *   ⚠ On the server, console.error EMAILS THE FOUNDER. Use console.warn for
 *     anything expected, such as a visitor's mistake.
 *
 * One email per problem every six hours, and a daily maximum (lib/rateLimit.ts).
 * Live site only. A site that is down altogether cannot report itself, so
 * .github/workflows/uptime.yml checks from outside.
 */

export type Failure = {
  source: 'server' | 'browser'
  /** What failed, in the words of the code that logged it. Repeats are matched on this. */
  what: string
  /** The error message, if there was one. */
  detail?: string
}

/** Logged as errors, but not worth an email. */
const EXPECTED = [
  // Anyone can post a forged webhook, and Stripe itself emails when real ones fail.
  /^\[stripe webhook\] rejected/,
  // Sends its own, fuller email.
  /^\[duplicate subscription\]/,
  // A teacher reached a limit, which is the limit working.
  /not emailed: (teacher|recipient)_limit/,
]

/**
 * Take out anything that could identify a person or unlock something: emails go
 * through outside companies, and a log line can quote whatever failed.
 */
export function redact(text: string): string {
  return text
    .replace(/[^\s@"'<>()=]+@[^\s@"'<>()=]+/g, '[email]')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
    .replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, '$1')
    // Keys, tokens and Stripe ids: long, with a digit in them.
    .replace(/(?=[\w.-]*\d)[\w.-]{20,}/g, '[token]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}

const messageOf = (value: unknown): string => {
  if (typeof value === 'string') return value
  if (typeof value === 'object' && value !== null && 'message' in value && typeof value.message === 'string') {
    return 'code' in value && typeof value.code === 'string' ? `${value.code} ${value.message}` : value.message
  }
  // Never the whole object: it may hold a request or a row.
  return ''
}

/** Turn console.error's arguments into a failure, or null if it needs no email. */
export function failureFromLog(args: unknown[]): Failure | null {
  // A request whose body was not JSON. That is whoever sent it, usually a bot.
  if (args.some(a => a instanceof SyntaxError && a.message.includes('JSON'))) return null
  const what = redact(messageOf(args[0]))
  // Next logs its own crashes as "⨯" and the error; onRequestError reports those, with the route.
  if (!/[a-z]{3}/i.test(what) || EXPECTED.some(re => re.test(what))) return null
  const detail = redact(args.slice(1).map(messageOf).filter(Boolean).join(' '))
  return { source: 'server', what, ...(detail ? { detail } : {}) }
}

export function buildAlert({ source, what, detail }: Failure, at: Date): { subject: string; text: string } {
  return {
    subject: `[Mathsense] ${source === 'server' ? 'Something failed' : 'A visitor saw an error page'}: ${what.slice(0, 90)}`,
    text: [
      source === 'server'
        ? 'Something failed on the live site.'
        : 'Someone using the live site was shown the "Something went wrong" page.',
      '',
      `What:   ${what}`,
      ...(detail ? [`Detail: ${detail}`] : []),
      `When:   ${at.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
      '',
      ...(source === 'server'
        ? ['The full entry is in Vercel, under Logs, at that time.']
        : []),
      'You will not get another email about this same problem for six hours, even if it keeps happening.',
    ].join('\n'),
  }
}

/** Send the alert, unless the limits say not to. Never throws. */
export async function sendFailureAlert(failure: Failure): Promise<void> {
  try {
    // Numbers vary between repeats of one problem.
    const key = `${failure.source}:${failure.what.replace(/\d+/g, '#')}`
    if (!(await claimAlert(failure.source, key))) return
    const { subject, text } = buildAlert(failure, new Date())
    const to = founderAddress()
    const sent = await sendTransactionalEmail({ to, subject, text })
    if (sent.ok) return
    // Brevo itself may be what broke, so try the service that sends the digest.
    const resendKey = process.env.RESEND_API_KEY
    const { error } = resendKey
      ? await new Resend(resendKey).emails.send({
          from: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev', to, subject, text,
        })
      : { error: { message: 'no RESEND_API_KEY' } }
    if (error) console.warn('[error alert] not sent:', sent.reason, error.message)
  } catch (err) {
    console.warn('[error alert] not sent:', err instanceof Error ? err.message : err)
  }
}

/** Alert once the response has gone, so nobody waits for an email to send. */
export function alertAfterResponse(failure: Failure): void {
  try {
    after(() => sendFailureAlert(failure))
  } catch {
    // Not inside a request. Nothing to wait for.
    void sendFailureAlert(failure)
  }
}

/** Report everything the server logs as an error. Called once, from instrumentation.ts. */
export function watchServerErrors(): void {
  const log = console.error
  console.error = (...args: unknown[]) => {
    log(...args)
    try {
      const failure = failureFromLog(args)
      if (failure) alertAfterResponse(failure)
    } catch { /* logging must never be what breaks a request */ }
  }
}
