// ─────────────────────────────────────────────────────────────────────────────
// How we will know whether the learning track works (docs/audit/35, §5).
//
// Three weekly figures, read for about four weeks before anything else is
// built (increment 3):
//
//   1. Day-2 return: of the students who signed up in a week, how many came
//      back to practise on a second day. The method of the retention baseline
//      (memory: project_retention_baseline), so the series stays comparable:
//      cohort by signup, students at least a week old, "returned" = practice on
//      two or more distinct UTC days, as a share of SIGNUPS (not of answerers).
//   2. "Next stop" followed: of the visits that saw the card, how many clicked it.
//   3. Stops started per active student: rows of track_stop_starts against the
//      students who practised that week, plus visitors' starts (from events).
//
// Pure and clock-injected; scripts/track-measures.ts does the reading. Weeks
// run Monday to Sunday, UTC, like the weekly goal.
// ─────────────────────────────────────────────────────────────────────────────

import { isAdminPath, isServerWritten, type DigestEvent } from '../email/dailyDigest'

export const DAY_MS = 86_400_000
const WEEK_MS = 7 * DAY_MS

/** How old a student must be before their cohort's return can be read. */
export const RETURN_MIN_AGE_DAYS = 7

/** The UTC calendar day of a time, as YYYY-MM-DD. */
export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** Midnight UTC on the Monday of the week holding `ms`. */
export function weekStartMs(ms: number): number {
  const d = new Date(ms)
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  const sinceMonday = (d.getUTCDay() + 6) % 7
  return midnight - sinceMonday * DAY_MS
}

/** The Monday (YYYY-MM-DD) naming the week that holds `ms`. */
export function weekOf(ms: number): string {
  return utcDay(weekStartMs(ms))
}

/** Every week from the one holding `fromMs` to the one holding `toMs`, in order. */
export function weeksBetween(fromMs: number, toMs: number): string[] {
  const out: string[] = []
  for (let w = weekStartMs(fromMs); w <= toMs; w += WEEK_MS) out.push(utcDay(w))
  return out
}

/** Rows keyed by week, one for every week in `weeks`, starting from `blank`. */
function byWeek<R>(weeks: string[], blank: () => R): Map<string, R> {
  return new Map(weeks.map(w => [w, blank()]))
}

// ── 1. Day-2 return ──────────────────────────────────────────────────────────

export type Signup = { id: string; createdAt: string }
/** One non-placement practice answer. */
export type Answer = { studentId: string; at: string }

export type ReturnRow = {
  week: string
  /** Students who signed up that week and are at least RETURN_MIN_AGE_DAYS old. */
  signups: number
  /** Of those, who answered at least one practice question. */
  answered: number
  /** Of those, who practised on two or more distinct UTC days. */
  returned: number
  /** False while some of the week's signups are too young to be counted. */
  complete: boolean
}

export function dayTwoReturnByWeek(
  signups: Signup[],
  answers: Answer[],
  weeks: string[],
  nowMs: number,
  minAgeDays = RETURN_MIN_AGE_DAYS,
): ReturnRow[] {
  const days = new Map<string, Set<string>>()
  for (const a of answers) {
    const ms = Date.parse(a.at)
    if (Number.isNaN(ms)) continue
    const set = days.get(a.studentId) ?? new Set<string>()
    set.add(utcDay(ms))
    days.set(a.studentId, set)
  }

  const oldEnough = nowMs - minAgeDays * DAY_MS
  const rows = byWeek(weeks, () => ({ signups: 0, answered: 0, returned: 0 }))
  for (const s of signups) {
    const ms = Date.parse(s.createdAt)
    if (Number.isNaN(ms) || ms > oldEnough) continue
    const row = rows.get(weekOf(ms))
    if (!row) continue
    row.signups++
    const n = days.get(s.id)?.size ?? 0
    if (n >= 1) row.answered++
    if (n >= 2) row.returned++
  }
  return weeks.map(week => ({
    week,
    ...rows.get(week)!,
    complete: Date.parse(week) + WEEK_MS <= oldEnough,
  }))
}

// ── Visits: the daily digest's exclusions ────────────────────────────────────

/**
 * The events of real visits: not the maintainer's own browser (`internal`), not
 * the server's email events, and no session that touched an /admin page. The
 * same rules as the daily digest's traffic figures, so the two agree.
 */
export function visitorEvents(events: DigestEvent[]): DigestEvent[] {
  const admin = new Set<string>()
  for (const e of events) if (isAdminPath(e)) admin.add(e.session_id)
  return events.filter(e =>
    e.properties?.internal !== true && !isServerWritten(e) && !admin.has(e.session_id))
}

// ── 2. "Next stop" followed ──────────────────────────────────────────────────

export type NextStopRow = {
  week: string
  /** Visits that saw the "next stop" card, by the week they first saw it. */
  shown: number
  /** Of those, the visits that followed it. */
  clicked: number
  /** Of those, the visits that opened the whole track from it instead. */
  openedTrack: number
}

/** `events` should already be visitorEvents(). */
export function nextStopByWeek(events: DigestEvent[], weeks: string[]): NextStopRow[] {
  const firstShown = new Map<string, number>()
  const clicked = new Set<string>()
  const openedTrack = new Set<string>()
  for (const e of events) {
    const ms = Date.parse(e.created_at)
    if (Number.isNaN(ms)) continue
    if (e.event === 'next_stop_shown') {
      const was = firstShown.get(e.session_id)
      if (was === undefined || ms < was) firstShown.set(e.session_id, ms)
    } else if (e.event === 'next_stop_click') clicked.add(e.session_id)
    else if (e.event === 'next_stop_track_click') openedTrack.add(e.session_id)
  }

  const rows = byWeek(weeks, () => ({ shown: 0, clicked: 0, openedTrack: 0 }))
  for (const [session, ms] of firstShown) {
    const row = rows.get(weekOf(ms))
    if (!row) continue
    row.shown++
    if (clicked.has(session)) row.clicked++
    if (openedTrack.has(session)) row.openedTrack++
  }
  return weeks.map(week => ({ week, ...rows.get(week)! }))
}

// ── 3. Stops started ─────────────────────────────────────────────────────────

/** One row of track_stop_starts. */
export type StopStart = { studentId: string; startedAt: string; counted: boolean }

export type StopsRow = {
  week: string
  /** Distinct students with a practice answer that week. */
  activeStudents: number
  /** Stops those signed-in students started that week. */
  started: number
  /** Of those, the ones that used one of a free student's three a day. */
  counted: number
  /** Stops started by signed-out visitors (from their track_stop_started events). */
  visitorStarted: number
  /** Visits that were shown the "used up for today" panel. */
  paceBlocked: number
}

/** `events` should already be visitorEvents(). */
export function stopsByWeek(
  starts: StopStart[],
  answers: Answer[],
  events: DigestEvent[],
  weeks: string[],
): StopsRow[] {
  const rows = byWeek(weeks, () => ({
    active: new Set<string>(), started: 0, counted: 0,
    visitorStarted: 0, blocked: new Set<string>(),
  }))
  const rowAt = (at: string) => {
    const ms = Date.parse(at)
    return Number.isNaN(ms) ? undefined : rows.get(weekOf(ms))
  }

  for (const a of answers) rowAt(a.at)?.active.add(a.studentId)
  for (const s of starts) {
    const row = rowAt(s.startedAt)
    if (!row) continue
    row.started++
    if (s.counted) row.counted++
  }
  for (const e of events) {
    const row = rowAt(e.created_at)
    if (!row) continue
    if (e.event === 'track_stop_started' && e.properties?.signed_in === false) row.visitorStarted++
    if (e.event === 'track_pace_blocked') row.blocked.add(e.session_id)
  }

  return weeks.map(week => {
    const r = rows.get(week)!
    return {
      week,
      activeStudents: r.active.size,
      started: r.started,
      counted: r.counted,
      visitorStarted: r.visitorStarted,
      paceBlocked: r.blocked.size,
    }
  })
}

/** "3 of 12 (25%)", or "0 of 0" with no percentage to mislead. */
export function share(part: number, whole: number): string {
  return whole === 0 ? `${part} of 0` : `${part} of ${whole} (${Math.round((100 * part) / whole)}%)`
}
