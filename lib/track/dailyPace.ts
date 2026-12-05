/**
 * The daily pace on the learning track (docs/audit/35, D7): a free student may
 * start three new stops a UK day; paid and school-covered students have no
 * limit.
 *
 * A stop (one skill) starts at the first answer in practice the student chose
 * for that skill. None of these cost a start:
 *   - answering again at a stop already started (nobody is cut off mid-skill);
 *   - a skill the student already has answers on: placement ticked it, or
 *     adaptive practice reached it. Charging to carry on with something begun
 *     would read as a penalty;
 *   - a paid or covered student's starts (recorded, never counted).
 *
 * Pure and clock-injected, like lib/exam/monthlyQuota.ts: the server route
 * (app/api/track/start) supplies the stored facts and writes what this says to
 * write; the browser applies the same rule to a signed-out visitor's own
 * localStorage, which is all a signed-out visitor has.
 */

export const FREE_NEW_STOPS_PER_DAY = 3

/** The Europe/London calendar day a moment falls in, as `YYYY-MM-DD`. */
export function londonDay(now: Date): string {
  // en-CA formats as YYYY-MM-DD. London, not UTC, so the day turns at UK
  // midnight, which is when a UK student's "today" ends (BST is UTC+1).
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

/** What is known about one student and one skill at the moment of asking. */
export type StopFacts = {
  /** A start is already recorded for this skill. */
  alreadyStarted: boolean
  /** The student has answers on this skill from anywhere (practice, placement). */
  hasAnswers: boolean
  /** Counted starts already made today. */
  countedToday: number
  isPaid: boolean
}

export type StopDecision = {
  /** May the student practise this stop now? */
  allowed: boolean
  /**
   * Counted starts left today BEFORE this one; null = no limit (paid). The
   * track page shows it as "2 of 3 new stops left today".
   */
  remaining: number | null
  /** Write a start row for this skill (on the first answer). */
  record: boolean
  /** Whether that row uses one of today's free starts. */
  counted: boolean
}

export function resolveStopStart(facts: StopFacts, limit: number = FREE_NEW_STOPS_PER_DAY): StopDecision {
  const remaining = facts.isPaid ? null : Math.max(0, limit - Math.max(0, facts.countedToday))
  if (facts.alreadyStarted) return { allowed: true, remaining, record: false, counted: false }
  if (facts.isPaid || facts.hasAnswers) return { allowed: true, remaining, record: true, counted: false }
  const allowed = (remaining ?? 0) > 0
  return { allowed, remaining, record: allowed, counted: allowed }
}

// ── A signed-out visitor's starts, kept in their own browser ────────────────
//
// D7: "the same pace, then asked to sign in to carry on". Nothing here is
// enforced: a visitor can clear their storage. It is the same pace shown
// honestly, and the reason to sign in once it is spent.

export const BROWSER_STARTS_KEY = 'track_stop_starts'

/** One stored start, signed out. */
export type BrowserStart = { skill: string; day: string; counted: boolean }

/** Read whatever is stored, dropping anything malformed. */
export function parseBrowserStarts(raw: unknown): BrowserStart[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((s): s is BrowserStart =>
    !!s && typeof s === 'object'
    && typeof (s as BrowserStart).skill === 'string'
    && typeof (s as BrowserStart).day === 'string'
    && typeof (s as BrowserStart).counted === 'boolean')
}

/** The facts for one skill, from a signed-out visitor's stored starts. */
export function browserFacts(starts: BrowserStart[], skill: string, hasAnswers: boolean, now: Date): StopFacts {
  const today = londonDay(now)
  return {
    alreadyStarted: starts.some(s => s.skill === skill),
    hasAnswers,
    countedToday: starts.filter(s => s.day === today && s.counted).length,
    isPaid: false,
  }
}

/**
 * The stored starts after this one. Earlier days' starts are kept: their
 * skills stay "already started", so they never cost a start again.
 */
export function withBrowserStart(starts: BrowserStart[], skill: string, decision: StopDecision, now: Date): BrowserStart[] {
  if (!decision.record || starts.some(s => s.skill === skill)) return starts
  return [...starts, { skill, day: londonDay(now), counted: decision.counted }]
}
