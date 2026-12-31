import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { createHash } from 'node:crypto'

// ── Public-endpoint rate limiting (audit S3) ─────────────────────────────────
// Backed by Upstash Redis so limits hold across Vercel's serverless instances
// (in-memory counters don't). DEGRADES GRACEFULLY: if the Upstash env vars are
// not set, every check returns ok=true (a one-time warning is logged), so the
// routes keep working before/without provisioning.
//
// Setup to activate: provision an Upstash Redis database (free tier). The Vercel
// Marketplace integration injects KV_REST_API_URL + KV_REST_API_TOKEN; a manual
// Upstash setup gives UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN. We read
// either pair. NB: use the read-WRITE token (KV_REST_API_TOKEN) — the limiter
// increments counters — NOT KV_REST_API_READ_ONLY_TOKEN.

const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN

type Window = `${number} s` | `${number} m` | `${number} h`

function makeLimiter(limit: number, window: Window): Ratelimit | null {
  if (!url || !token) return null
  return new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(limit, window),
    prefix: 'rl',
    analytics: false,
  })
}

// Email-sending endpoints (feedback, report-question): stricter — each request
// can fire an email. 5 per minute per IP.
const emailLimiter = makeLimiter(5, '1 m')
// Code-lookup endpoints (assessment/class join codes): enumeration guard on the
// 4-char space. 20 per minute per IP.
const lookupLimiter = makeLimiter(20, '1 m')

// ── Hard daily spend cap on outbound email (audit F4) ────────────────────────
// The per-IP limiter above is a THROTTLE, not a cap: it fails open (see check())
// and an attacker can rotate IPs, so on its own nothing bounds total Resend
// spend or protects the sending domain's reputation. This is the actual ceiling
// — one global counter across every email-sending route, in a fixed 24h window.
//
// Deliberately NOT per-user: the routes that send are unauthenticated, and the
// `userId` they receive is attacker-supplied body data. Keying a limit on a
// spoofable value would WEAKEN it (rotate the id, get fresh quota), so the cap
// is global and the throttle stays on IP. See the note on identifier() below.
// Override with EMAIL_DAILY_CAP. Parsed defensively: a typo'd value must not
// silently become NaN and hand fixedWindow() a meaningless ceiling.
function capFromEnv(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback
}
const EMAIL_DAILY_CAP = capFromEnv(process.env.EMAIL_DAILY_CAP, 200)

function makeDailyBudget(limit: number, prefix: string): Ratelimit | null {
  return makeWindow(limit, '24 h', prefix)
}

function makeWindow(limit: number, window: Window, prefix: string): Ratelimit | null {
  if (!url || !token) return null
  return new Ratelimit({
    redis: new Redis({ url, token }),
    // Fixed (not sliding) window: this is a budget that resets, not a smoothed rate.
    limiter: Ratelimit.fixedWindow(limit, window),
    prefix,
    analytics: false,
  })
}

const emailBudget = makeDailyBudget(EMAIL_DAILY_CAP, 'budget')

// ── Class invitations: tighter budgets inside the global one ─────────────────
// Anyone can sign up as a teacher, and an invitation goes to whatever address
// they type. Without these, one account could spend the whole global cap on
// strangers, or mail one person over and over with "Send again".
//
//   per teacher   — two full classes a day. Keyed on the VERIFIED user id, so
//                   unlike the public routes above it cannot be spoofed.
//                   Override with INVITE_DAILY_CAP_PER_TEACHER.
//   per recipient — across every class and teacher, so making more classes or
//                   accounts does not reach the same inbox more often.
//   all teachers  — three quarters of the global cap, so invitations can never
//                   use up what the contact and report forms need.
const INVITES_PER_TEACHER = capFromEnv(process.env.INVITE_DAILY_CAP_PER_TEACHER, 60)
const INVITES_PER_RECIPIENT = 3
const INVITES_OVERALL = Math.max(1, Math.floor(EMAIL_DAILY_CAP * 0.75))

const inviteTeacherBudget = makeDailyBudget(INVITES_PER_TEACHER, 'invite-teacher')
const inviteRecipientBudget = makeDailyBudget(INVITES_PER_RECIPIENT, 'invite-recipient')
const inviteOverallBudget = makeDailyBudget(INVITES_OVERALL, 'invite-all')

let warned = false
function warnOnce() {
  if (!warned) {
    console.warn('[rateLimit] KV_REST_API_* / UPSTASH_REDIS_REST_* not set — rate limiting disabled')
    warned = true
  }
}

/** Best-effort client IP from the Vercel-set forwarding header. */
export function clientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for')
  return xff ? xff.split(',')[0].trim() : (req.headers.get('x-real-ip') ?? 'unknown')
}

async function check(limiter: Ratelimit | null, identifier: string): Promise<{ ok: boolean }> {
  if (!limiter) { warnOnce(); return { ok: true } }
  try {
    const { success } = await limiter.limit(identifier)
    return { ok: success }
  } catch (e) {
    // Never let a limiter outage take down the endpoint — fail open, but log.
    console.error('[rateLimit] limiter error — failing open:', e)
    return { ok: true }
  }
}

export const rateLimitEmail  = (req: Request) => check(emailLimiter, clientIp(req))
export const rateLimitLookup = (req: Request) => check(lookupLimiter, clientIp(req))

/**
 * Claim one unit of the global daily email budget. Call IMMEDIATELY BEFORE an
 * outbound send, and only once the request's durable work (the analytics_events
 * row) is already written — so a refusal costs a notification, never the data.
 *
 * FAILS CLOSED, unlike the throttles above, and the distinction is deliberate:
 *
 *   • not configured (no Upstash env vars) → ALLOW. Matches the module's
 *     degrade-gracefully contract so local/preview envs keep working.
 *   • configured but erroring → DENY. A limiter we cannot read is an outage,
 *     and the whole point of a spend cap is that it holds when we're blind.
 *     The alternative (fail open) means the ceiling evaporates exactly when
 *     something is already wrong.
 *
 * Callers should treat a refusal as "skip the email, return success" — the
 * feedback/report is already recorded either way.
 */
export async function emailSendBudget(): Promise<{ ok: boolean; reason?: string }> {
  if (!emailBudget) { warnOnce(); return { ok: true } }
  try {
    const { success } = await emailBudget.limit('global')
    if (!success) {
      console.error(`[rateLimit] daily email cap (${EMAIL_DAILY_CAP}) reached — suppressing send`)
      return { ok: false, reason: 'daily_cap' }
    }
    return { ok: true }
  } catch (e) {
    console.error('[rateLimit] budget check failed — failing CLOSED:', e)
    return { ok: false, reason: 'budget_unavailable' }
  }
}

// ── Error alerts (lib/errorAlert.ts) ─────────────────────────────────────────
// Outside the global email cap, so an alert still goes when that cap is what
// broke. Browser reports come from a public route, so they get their own maximum.
const ALERTS_PER_DAY = { server: 10, browser: 5 }
const HOUR_MS = 3_600_000

const alertRepeat = makeWindow(1, '6 h', 'alert')
const alertDaily = {
  server: makeDailyBudget(ALERTS_PER_DAY.server, 'alert-day'),
  browser: makeDailyBudget(ALERTS_PER_DAY.browser, 'alert-day'),
}
const loadFailures = makeWindow(1, '1 h', 'load-failure')

/** Stands in for Upstash when it is missing or down. Per server instance, so looser. */
const local = new Map<string, { count: number; until: number }>()
function claimLocally(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  for (const [k, v] of local) if (v.until <= now) local.delete(k)
  const entry = local.get(key) ?? { count: 0, until: now + windowMs }
  entry.count++
  local.set(key, entry)
  return entry.count <= limit
}

/**
 * Logs with console.warn, never console.error: that is what raises an alert, so
 * it would come straight back here.
 */
async function claimWindow(limiter: Ratelimit | null, key: string, limit: number, windowMs: number): Promise<boolean> {
  if (limiter) {
    try {
      return (await limiter.limit(key)).success
    } catch (e) {
      console.warn('[rateLimit] alert limits unavailable, counting on this server only:', e)
    }
  }
  return claimLocally(`${limiter ? 'down' : 'none'}:${windowMs}:${key}`, limit, windowMs)
}

/** Whether to send this alert: not sent in the last six hours, and today's maximum not reached. */
export async function claimAlert(source: 'server' | 'browser', problem: string): Promise<boolean> {
  const key = createHash('sha256').update(problem).digest('hex')
  return await claimWindow(alertRepeat, key, 1, 6 * HOUR_MS)
    && await claimWindow(alertDaily[source], source, ALERTS_PER_DAY[source], 24 * HOUR_MS)
}

/** Count one failed page load. True from the second within an hour. */
export async function severalLoadFailures(): Promise<boolean> {
  return !(await claimWindow(loadFailures, 'all', 1, HOUR_MS))
}

export type InviteRefusal = 'teacher_limit' | 'recipient_limit' | 'daily_cap' | 'budget_unavailable'

/**
 * Claim permission to send one class invitation. Replaces emailSendBudget() on
 * that route: it claims the global budget too, last.
 *
 * Same failure rules as emailSendBudget(): not configured → allow, configured
 * but erroring → deny. All the windows reset together, so a unit claimed here
 * by a send that a later check refuses is never carried into the next day.
 *
 * The recipient is hashed because the key is stored with a third party and the
 * address may be a child's.
 */
export async function inviteSendBudget(
  { teacherId, email }: { teacherId: string; email: string },
): Promise<{ ok: true } | { ok: false; reason: InviteRefusal }> {
  const recipient = createHash('sha256').update(email.trim().toLowerCase()).digest('hex')
  const steps: [Ratelimit | null, string, InviteRefusal][] = [
    [inviteTeacherBudget, teacherId, 'teacher_limit'],
    [inviteRecipientBudget, recipient, 'recipient_limit'],
    [inviteOverallBudget, 'global', 'daily_cap'],
  ]
  try {
    for (const [limiter, key, reason] of steps) {
      if (!limiter) { warnOnce(); continue }
      const { success } = await limiter.limit(key)
      if (!success) return { ok: false, reason }
    }
  } catch (e) {
    console.error('[rateLimit] invitation budget check failed — failing CLOSED:', e)
    return { ok: false, reason: 'budget_unavailable' }
  }
  const overall = await emailSendBudget()
  if (overall.ok) return { ok: true }
  return { ok: false, reason: overall.reason === 'daily_cap' ? 'daily_cap' : 'budget_unavailable' }
}
