/**
 * Daily digest email — pure aggregation and builder (no I/O, no SDK clients), the
 * same split as lib/email/reengagement.ts. lib/email/dailyDigestData.ts fetches
 * the rows; the cron route (app/api/cron/ad-digest) sends the result. This file
 * only counts and formats, so it is unit-tested without a database.
 *
 * This is an internal ops email to the founder, not a marketing email to a
 * third party — no unsubscribe link, no click tracking, no CTA button.
 *
 * It was an ad-campaign funnel digest until paid ads stopped (2026-10-10). It now
 * answers the questions that outlast the campaign: is traffic arriving, are
 * people signing up, are students coming back, and are the paying ones active.
 * Everything is UTC days. Aggregates and opaque id prefixes only — no emails or
 * names, per the no-PII-in-analytics rule.
 */

import { CSP_PATH, type CspSummaryLine } from '../csp'

const DAY_MS = 86_400_000
/** Policy reports listed; the rest are counted. */
const MAX_CSP_LINES = 8
const MAX_ERROR_LINES = 8

// ── Traffic ───────────────────────────────────────────────────────────────────

export type DigestEvent = {
  event: string
  /** The normalised route the event fired on (lib/analytics.ts). Null on very old rows. */
  path: string | null
  session_id: string
  properties: Record<string, unknown> | null
  created_at: string
}

export type TrafficWindow = {
  /** Distinct sessions (browser tabs) that started in the window. Includes crawlers. */
  visits: number
  /**
   * Visits where someone did something: a click or an answer, or looked at more
   * than one page. Loading a page does not count, even when it records a second
   * event, so a crawler that renders a page is a visit but not an engaged one.
   */
  engaged: number
  /** Visits that carried a Google Ads click id. */
  adTagged: number
  signups: number
  /**
   * Visits where a person touched the page: a trusted click, key press, touch or
   * wheel (lib/engagement/humanSignal.ts). The count that crawlers do not inflate,
   * since "engaged" above still counts a crawler that loads two pages.
   */
  human: number
}

export type TrafficSummary = {
  yesterday: TrafficWindow
  last7: TrafficWindow
  prev7: TrafficWindow
  /**
   * UTC date (YYYY-MM-DD) of the first human_signal in the data, or null if there
   * is none. The event began on 2026-12-11, so earlier days read 0 for `human`
   * because it was not recorded, not because nobody came; the email says so
   * (only while that date is inside the 14-day window, see `dataFrom`).
   */
  humanSince: string | null
  /** UTC date (YYYY-MM-DD) the 14-day data window starts on. */
  dataFrom: string
}

/**
 * Events that fire when a page LOADS, with no click or answer behind them. A
 * visit made only of these did nothing, which is exactly what a search crawler
 * that renders the page (JavaScript included) looks like.
 *
 * Counting them as engagement was the original bug. A briefing page records
 * page_view AND skill_briefing_view on load, so a crawler fetching it scored as
 * an "engaged" visit, and roughly half of "engaged" visits were that.
 *
 * ADD to this set whenever you introduce an event that fires on mount: the test
 * checks every name here is still emitted, but it cannot find a new one for you.
 *
 * Deliberately NOT here: founder_popup_shown (only a signed-in student sees it,
 * so a person is there) and the offered/shown events that follow an answer.
 */
export const LOAD_EVENTS: ReadonlySet<string> = new Set([
  'page_view',
  'skill_briefing_view',
  'skills_index_view',
  'investigation_start',
  'investigation_leave',   // fires on tab-hide/pagehide, so every visit that loads sends one, bots included
  'worked_example_open',   // fires on load of a worked-example stop (docs/audit/35, §4)
  'worked_example_leave',  // tab-hide/pagehide, like investigation_leave
  'track_view',            // fires on load of /track
  'track_pace_blocked',    // fires when /practice shows the daily limit is spent
  'next_stop_shown',       // fires when the card is half on screen, which a short page does with no action
  'signup_start',          // fires on mount when /student?mode=signup is the landing URL
  'teacher_signup_start',  // likewise for /auth?mode=signup
  'error_page_shown',      // fires when app/error.tsx appears
])

/** Events from before the cookie banner was removed (2026-10-10); old rows remain. */
export const LEGACY_LOAD_EVENTS: ReadonlySet<string> = new Set(['cookie_consent'])

const isLoadEvent = (name: string): boolean => LOAD_EVENTS.has(name) || LEGACY_LOAD_EVENTS.has(name)

/**
 * Written by the server: an email sent or clicked, each under its own session
 * id, or a browser's security-policy report (lib/csp.ts). Not a visit.
 */
export const isServerWritten = (e: DigestEvent): boolean =>
  (e.path ?? '').startsWith('/email/') || e.path === CSP_PATH

/** The maintainer's own admin pages. Not public, so a session that touches one is not a visitor. */
export const isAdminPath = (e: DigestEvent): boolean => (e.path ?? '').startsWith('/admin')

const hasGclid = (e: DigestEvent): boolean =>
  typeof e.properties?.gclid === 'string' && e.properties.gclid.length > 0

/**
 * Count visits, engaged visits, ad-tagged visits and signups over three UTC
 * windows ending at `todayStartMs`: yesterday, the last 7 days (including
 * yesterday) and the 7 days before that.
 *
 * A visit belongs to the day of its first event in the data. Signups are counted
 * by the day of the event itself. Left out: the maintainer's own traffic
 * (`properties.internal === true`, see lib/analytics.ts), the server-written
 * email events, and any session that touched an /admin page.
 */
export function summariseTraffic(events: DigestEvent[], todayStartMs: number): TrafficSummary {
  const empty = (): TrafficWindow => ({ visits: 0, engaged: 0, adTagged: 0, signups: 0, human: 0 })
  const out: TrafficSummary = { yesterday: empty(), last7: empty(), prev7: empty(), humanSince: null, dataFrom: new Date(todayStartMs - 14 * DAY_MS).toISOString().slice(0, 10) }

  const windowsFor = (ms: number): TrafficWindow[] => {
    if (ms >= todayStartMs || ms < todayStartMs - 14 * DAY_MS) return []
    if (ms >= todayStartMs - DAY_MS) return [out.yesterday, out.last7]
    if (ms >= todayStartMs - 7 * DAY_MS) return [out.last7]
    return [out.prev7]
  }

  const adminSessions = new Set<string>()
  for (const e of events) if (isAdminPath(e)) adminSessions.add(e.session_id)

  const visits = new Map<string, { firstMs: number; interactions: number; pageViews: number; ad: boolean; human: boolean }>()
  let humanSinceMs: number | null = null
  for (const e of events) {
    if (e.properties?.internal === true) continue
    if (isServerWritten(e)) continue
    const ms = Date.parse(e.created_at)
    if (Number.isNaN(ms)) continue

    if (e.event === 'signup_success') {
      for (const w of windowsFor(ms)) w.signups++
    }
    if (adminSessions.has(e.session_id)) continue

    const v = visits.get(e.session_id) ?? { firstMs: ms, interactions: 0, pageViews: 0, ad: false, human: false }
    if (ms < v.firstMs) v.firstMs = ms
    if (e.event === 'page_view') v.pageViews++
    if (e.event === 'human_signal') {
      v.human = true
      if (humanSinceMs === null || ms < humanSinceMs) humanSinceMs = ms
    }
    if (!isLoadEvent(e.event)) v.interactions++
    if (hasGclid(e)) v.ad = true
    visits.set(e.session_id, v)
  }

  for (const v of visits.values()) {
    for (const w of windowsFor(v.firstMs)) {
      w.visits++
      if (v.interactions > 0 || v.pageViews > 1) w.engaged++
      if (v.human) w.human++
      if (v.ad) w.adTagged++
    }
  }
  out.humanSince = humanSinceMs === null ? null : new Date(humanSinceMs).toISOString().slice(0, 10)
  return out
}

// ── Students ──────────────────────────────────────────────────────────────────

export type PracticeRow = { student_id: string; attempted_at: string }

export type StudentWindow = {
  /** Distinct students who answered at least one practice question. */
  practised: number
  /** Of those, whose first-ever practice answer fell inside the window. */
  newlyStarted: number
  /** Of those, who had practised before the window started. */
  returning: number
}

export type StudentSummary = { yesterday: StudentWindow; last7: StudentWindow }

/**
 * Who practised yesterday and over the last 7 days, split into students on their
 * first day of practice and students who have been here before. `attempts` must
 * be the non-placement attempts inside the last 7 days; `firstAttemptAt` maps a
 * student id to the timestamp of their first-ever non-placement attempt. A
 * student missing from the map falls back to their earliest attempt in `attempts`
 * — which can only over-count them as new, never as returning.
 */
export function summariseStudents(
  attempts: PracticeRow[],
  firstAttemptAt: Record<string, string>,
  todayStartMs: number,
): StudentSummary {
  const yesterdayStart = todayStartMs - DAY_MS
  const weekStart = todayStartMs - 7 * DAY_MS

  const yesterday = new Set<string>()
  const week = new Set<string>()
  const earliestInData = new Map<string, number>()
  for (const a of attempts) {
    const ms = Date.parse(a.attempted_at)
    if (Number.isNaN(ms) || ms < weekStart || ms >= todayStartMs) continue
    week.add(a.student_id)
    if (ms >= yesterdayStart) yesterday.add(a.student_id)
    const seen = earliestInData.get(a.student_id)
    if (seen === undefined || ms < seen) earliestInData.set(a.student_id, ms)
  }

  const firstMs = (id: string): number => {
    const known = Date.parse(firstAttemptAt[id] ?? '')
    return Number.isNaN(known) ? (earliestInData.get(id) as number) : known
  }
  const tally = (ids: Set<string>, windowStart: number): StudentWindow => {
    let newlyStarted = 0
    for (const id of ids) if (firstMs(id) >= windowStart) newlyStarted++
    return { practised: ids.size, newlyStarted, returning: ids.size - newlyStarted }
  }
  return { yesterday: tally(yesterday, yesterdayStart), last7: tally(week, weekStart) }
}

// ── Error pages ───────────────────────────────────────────────────────────────

export type ErrorPageLine = { page: string; crashes: number; loads: number }

/** Error pages shown to visitors between two times. The founder's own are left out, as above. */
export function summariseErrorPages(events: DigestEvent[], fromMs: number, toMs: number): ErrorPageLine[] {
  const lines = new Map<string, ErrorPageLine>()
  for (const e of events) {
    const at = Date.parse(e.created_at)
    if (e.event !== 'error_page_shown' || !(at >= fromMs && at < toMs) || e.properties?.internal === true) continue
    // Anyone can write to this table, and the digest is HTML.
    const page = /^\/[a-z0-9/_[\]-]{0,100}$/i.test(e.path ?? '') ? e.path! : 'unknown page'
    const line = lines.get(page) ?? { page, crashes: 0, loads: 0 }
    if (e.properties?.kind === 'crash') line.crashes++
    else line.loads++
    lines.set(page, line)
  }
  return [...lines.values()].sort((a, b) => b.crashes + b.loads - a.crashes - a.loads)
}

// ── Email ─────────────────────────────────────────────────────────────────────

export type PaidAccess = {
  /** Student id; only its first 8 characters are ever printed. */
  id: string
  /** Whole days since their last practice answer; null if they never practised. */
  daysSincePractised: number | null
}

export type DailyDigestInput = {
  /** e.g. "16 July 2026" — the UTC day being summarised. */
  dateLabel: string
  traffic: TrafficSummary
  students: StudentSummary
  totalStudents: number
  /** All students with unexpired paid access (a subset of them is listed in `paid`). */
  paidCount: number
  paid: PaidAccess[]
  /** In-date one-off exam passes; null when the count failed. */
  examPasses: number | null
  /** Yesterday hit the daily limit on public analytics writes, so its traffic is under-counted. */
  analyticsCapped: boolean
  /** Times a visitor was shown an error page yesterday, by route, commonest first. */
  errorPages: ErrorPageLine[]
  /** What the content security policy would have blocked yesterday, commonest first. */
  cspReports: CspSummaryLine[]
}

export type BuiltEmail = { subject: string; html: string; text: string }

const round1 = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1))
const perDay = (weekTotal: number): string => round1(weekTotal / 7)
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

const ago = (days: number | null): string => {
  if (days === null) return 'no practice recorded'
  if (days <= 0) return 'practised today'
  return `last practised ${days === 1 ? '1 day' : `${days} days`} ago`
}

const FOOTNOTE =
  'Engaged = a visit where someone clicked or answered something, or looked at more than one page; ' +
  'loading a page does not count, so crawlers are excluded from it (but not from Visits). ' +
  'Human = a visit with a real click, key press, touch or wheel on any page; scripted input is ignored, so this is the figure bots do not inflate. ' +
  'A visit is one browser tab, not one person. Your own /admin pages are left out. All days are UTC.'

/**
 * The human-visit line. Until a full 14 days of data exist the earlier days are
 * zero because the event did not exist yet, so say when recording began rather
 * than let a zero read as a collapse.
 */
function humanLine(t: TrafficSummary): string {
  if (t.humanSince === null) return 'Human visits: none recorded yet'
  const base = `Human visits: ${t.yesterday.human} (7-day avg ${perDay(t.last7.human)}, previous 7 days ${perDay(t.prev7.human)})`
  return t.humanSince > t.dataFrom ? `${base} · recorded since ${t.humanSince}, earlier days read 0` : base
}

export function buildDailyDigestEmail(input: DailyDigestInput): BuiltEmail {
  const { dateLabel, traffic, students, totalStudents, paidCount, paid, examPasses, analyticsCapped, errorPages, cspReports } = input
  const { yesterday: ty, last7: t7, prev7: tp } = traffic

  // Lead with HUMAN visits once they are being recorded: "engaged" still counts a crawler
  // that follows a link and loads two pages, so on bot-heavy days it reads as a crowd.
  // With no human_signal on record at all (before the event shipped) fall back to engaged,
  // so the subject never reads "0 human visits" for a day the measure did not exist.
  const lead = traffic.humanSince === null
    ? plural(ty.engaged, 'engaged visit', 'engaged visits')
    : plural(ty.human, 'human visit', 'human visits')
  const subject =
    `Mathsense daily — ${dateLabel}: ${lead}, ` +
    `${plural(ty.signups, 'signup', 'signups')}, ${students.yesterday.practised} practised`

  const sections: { heading: string; lines: string[] }[] = [
    {
      heading: 'Traffic',
      lines: [
        ...(analyticsCapped
          ? ['⚠ The daily limit on analytics was reached, so events after that were not recorded. Either someone flooded it, or traffic has outgrown the limit (supabase/migrations/20261227_analytics_write_cap.sql).']
          : []),
        `Visits: ${ty.visits} (7-day avg ${perDay(t7.visits)}, previous 7 days ${perDay(tp.visits)})`,
        humanLine(traffic),
        `Engaged visits: ${ty.engaged} (7-day avg ${perDay(t7.engaged)}, previous 7 days ${perDay(tp.engaged)})`,
        `Ad-tagged visits: ${ty.adTagged} (last 7 days: ${t7.adTagged})`,
      ],
    },
    {
      heading: 'Signups',
      lines: [`Yesterday: ${ty.signups} · last 7 days: ${t7.signups} · previous 7 days: ${tp.signups}`],
    },
    {
      heading: 'Students',
      lines: [
        `Practised yesterday: ${students.yesterday.practised} (${students.yesterday.newlyStarted} new, ${students.yesterday.returning} returning)`,
        `Practised in the last 7 days: ${students.last7.practised} (${students.last7.newlyStarted} new, ${students.last7.returning} returning)`,
        `Total students: ${totalStudents}`,
      ],
    },
    {
      heading: 'Paid access',
      lines: [
        `${paidCount} active · exam passes held: ${examPasses ?? 'unknown'}`,
        ...paid.map(p => `${p.id.slice(0, 8)} — ${ago(p.daysSincePractised)}`),
        ...(paidCount > paid.length ? [`…and ${paidCount - paid.length} more`] : []),
      ],
    },
    ...(errorPages.length > 0
      ? [{
          heading: 'Error pages shown to visitors',
          lines: [
            ...errorPages.slice(0, MAX_ERROR_LINES).map(e => `${e.page}: ${[
              ...(e.crashes ? [plural(e.crashes, 'crash', 'crashes')] : []),
              ...(e.loads ? [`${e.loads} could not load`] : []),
            ].join(', ')}`),
            ...(errorPages.length > MAX_ERROR_LINES ? [`…and ${errorPages.length - MAX_ERROR_LINES} more pages`] : []),
          ],
        }]
      : []),
    // Only when there is something: silence is the result being waited for.
    ...(cspReports.length > 0
      ? [{
          heading: 'Security policy (report only)',
          lines: [
            'Would have been blocked. Nothing was.',
            ...cspReports.slice(0, MAX_CSP_LINES).map(r => `${r.directive}: ${r.blocked} on ${r.page} (${r.count}×)`),
            ...(cspReports.length > MAX_CSP_LINES ? [`…and ${cspReports.length - MAX_CSP_LINES} more`] : []),
          ],
        }]
      : []),
  ]

  const text = [
    `Mathsense daily digest — ${dateLabel}`,
    '',
    ...sections.flatMap(s => [s.heading.toUpperCase(), ...s.lines, '']),
    FOOTNOTE,
  ].join('\n')

  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;color:#111827;line-height:1.6;">
    <p style="font-size:16px;font-weight:700;margin:0 0 14px;color:#2563eb;">Mathsense daily digest &mdash; ${dateLabel}</p>
    ${sections
      .map(
        s => `<p style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6b7280;margin:16px 0 4px;">${s.heading}</p>
    <ul style="margin:0;padding-left:18px;">
      ${s.lines.map(l => `<li style="margin:0 0 4px;">${l}</li>`).join('\n      ')}
    </ul>`,
      )
      .join('\n    ')}
    <p style="font-size:12px;color:#6b7280;margin:18px 0 0;">${FOOTNOTE}</p>
  </div>`

  return { subject, html, text }
}
