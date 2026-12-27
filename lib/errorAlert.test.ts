import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sendBrevo = vi.fn()
const sendResend = vi.fn()
vi.mock('./email/brevo', () => ({ sendTransactionalEmail: (m: unknown) => sendBrevo(m) }))
vi.mock('resend', () => ({ Resend: class { emails = { send: (m: unknown) => sendResend(m) } } }))
vi.mock('next/server', () => ({ after: () => { throw new Error('outside a request') } }))

// Fresh each time: the limits are remembered in the module.
const load = async () => {
  vi.resetModules()
  return { ...(await import('./errorAlert')), ...(await import('./rateLimit')) }
}

const originalError = console.error
beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 28, 9, 30) })
  sendBrevo.mockReset().mockResolvedValue({ ok: true, messageId: null })
  sendResend.mockReset().mockResolvedValue({ error: null })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  console.error = originalError
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('redact', () => {
  it.each([
    ['no such user jo.bloggs+x@school.sch.uk here', 'no such user [email] here'],
    ['user 3f2b8c1e-1111-2222-3333-444455556666: bad', 'user [id]: bad'],
    ['key sk_live_51Habcdefghijklmnop refused', 'key [token] refused'],
    ['GET https://x.example/a?token=abc failed', 'GET https://x.example/a failed'],
  ])('%s', async (from, to) => {
    expect((await load()).redact(from)).toBe(to)
  })

  it('leaves an ordinary message readable, and short', async () => {
    const { redact } = await load()
    const message = 'duplicate key value violates unique constraint "class_invitations_class_id_email_key"'
    expect(redact(message)).toBe(message)
    expect(redact('word '.repeat(200)).length).toBe(300)
  })
})

describe('failureFromLog', () => {
  it('reads what failed and why', async () => {
    const { failureFromLog } = await load()
    expect(failureFromLog(['class join failed:', { code: '42501', message: 'permission denied' }]))
      .toEqual({ source: 'server', what: 'class join failed:', detail: '42501 permission denied' })
    expect(failureFromLog([new Error('boom')])).toEqual({ source: 'server', what: 'boom' })
  })

  it('never prints a whole object', async () => {
    const { failureFromLog } = await load()
    expect(failureFromLog(['save failed', { name: 'Jo Bloggs' }])).toEqual({ source: 'server', what: 'save failed' })
  })

  it.each([
    ['a forged webhook', ['[stripe webhook] rejected:', 'No signatures found']],
    ['a duplicate subscription, which has its own email', ['[duplicate subscription] student 1: kept a']],
    ['an invitation limit', ['invitation 3 not emailed: teacher_limit']],
    ['a request that was not JSON', ['contact route error:', new SyntaxError('Unexpected token in JSON')]],
    ["Next's own crash line", ['⨯', new Error('boom')]],
    ['nothing', []],
  ])('ignores %s', async (_name, args) => {
    expect((await load()).failureFromLog(args)).toBeNull()
  })

  it('still reports invitations stopped by the site-wide limit', async () => {
    expect((await load()).failureFromLog(['invitation 3 not emailed: daily_cap'])).not.toBeNull()
  })
})

describe('sendFailureAlert', () => {
  const failure = (what: string, source: 'server' | 'browser' = 'server') => ({ source, what })

  it('sends one email per problem every six hours', async () => {
    const { sendFailureAlert } = await load()
    await sendFailureAlert(failure('order 12 failed'))
    await sendFailureAlert(failure('order 13 failed'))
    expect(sendBrevo).toHaveBeenCalledTimes(1)
    expect(sendBrevo.mock.calls[0][0]).toMatchObject({ subject: '[Mathsense] Something failed: order 12 failed' })
    vi.advanceTimersByTime(6 * 3_600_000 + 1)
    await sendFailureAlert(failure('order 14 failed'))
    expect(sendBrevo).toHaveBeenCalledTimes(2)
  })

  it('has a daily maximum, and browser reports cannot use up the server\'s', async () => {
    const { sendFailureAlert } = await load()
    const word = (i: number) => String.fromCharCode(97 + i).repeat(4)
    for (let i = 0; i < 20; i++) await sendFailureAlert(failure(word(i), 'browser'))
    expect(sendBrevo).toHaveBeenCalledTimes(5)
    for (let i = 0; i < 20; i++) await sendFailureAlert(failure(word(i)))
    expect(sendBrevo).toHaveBeenCalledTimes(15)
  })

  it('uses Resend when Brevo is what broke', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test')
    sendBrevo.mockResolvedValue({ ok: false, reason: 'send_failed', detail: '500' })
    await (await load()).sendFailureAlert(failure('it broke'))
    expect(sendResend).toHaveBeenCalledTimes(1)
  })

  it('never throws, and never logs an error, which would raise another alert', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    sendBrevo.mockRejectedValue(new Error('down'))
    await (await load()).sendFailureAlert(failure('it broke'))
    expect(error).not.toHaveBeenCalled()
  })
})

describe('watchServerErrors', () => {
  it('still logs, and alerts', async () => {
    const log = vi.fn()
    console.error = log
    const { watchServerErrors } = await load()
    watchServerErrors()
    console.error('class join failed:', new Error('boom'))
    await vi.waitFor(() => expect(sendBrevo).toHaveBeenCalledTimes(1))
    expect(log).toHaveBeenCalledTimes(1)
  })
})

describe('severalLoadFailures', () => {
  it('is true from the second within an hour', async () => {
    const { severalLoadFailures } = await load()
    expect(await severalLoadFailures()).toBe(false)
    expect(await severalLoadFailures()).toBe(true)
    vi.advanceTimersByTime(3_600_001)
    expect(await severalLoadFailures()).toBe(false)
  })
})
