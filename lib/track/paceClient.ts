'use client'
import { trackEvent } from '../analytics'
import { PENDING_KEY } from '../pendingPractice'
import { supabase } from '../supabase'
import {
  BROWSER_STARTS_KEY, browserFacts, FREE_NEW_STOPS_PER_DAY, londonDay, parseBrowserStarts,
  resolveStopStart, withBrowserStart, type BrowserStart,
} from './dailyPace'

// ─────────────────────────────────────────────────────────────────────────────
// The browser's side of the daily pace (docs/audit/35, D7; rule in dailyPace.ts).
//
// Signed in, the server decides (app/api/track/start). Signed out, the same rule
// runs on the visitor's own localStorage: not enforceable, but the same pace,
// then a reason to sign in.
//
// FAILS OPEN. If the server cannot answer (a network error, or the table not
// there yet), a student is let through: wrongly letting a free student practise
// one more skill costs nothing, while wrongly locking anyone out of practice is
// the bug students would actually feel.
// ─────────────────────────────────────────────────────────────────────────────

export type PacePeek = {
  allowed: boolean
  /** New stops left today; null = no limit. */
  remaining: number | null
  limit: number
  /** Starting it now would use one of today's free new stops. */
  counts: boolean
  signedIn: boolean
}

const OPEN: Omit<PacePeek, 'signedIn'> = { allowed: true, remaining: null, limit: FREE_NEW_STOPS_PER_DAY, counts: false }

async function bearer(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.access_token ?? null
}

function readStarts(): BrowserStart[] {
  try { return parseBrowserStarts(JSON.parse(localStorage.getItem(BROWSER_STARTS_KEY) ?? '[]')) } catch { return [] }
}

/** Has this signed-out browser answered a question on the skill already? */
function pendingAnswersOn(skill: string): boolean {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]')
    return Array.isArray(raw) && raw.some(a => Array.isArray(a?.skill_ids) && a.skill_ids.includes(skill))
  } catch { return false }
}

/** May the student practise this stop now? Asked on the way into practice. */
export async function peekStop(skill: string): Promise<PacePeek> {
  const token = await bearer()
  if (!token) {
    const d = resolveStopStart(browserFacts(readStarts(), skill, pendingAnswersOn(skill), new Date()))
    return { allowed: d.allowed, remaining: d.remaining, limit: FREE_NEW_STOPS_PER_DAY, counts: d.counted, signedIn: false }
  }
  try {
    const res = await fetch(`/api/track/start?skill=${encodeURIComponent(skill)}`, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) return { ...OPEN, signedIn: true }
    const j = await res.json()
    return { allowed: j.allowed !== false, remaining: j.remaining ?? null, limit: j.limit ?? FREE_NEW_STOPS_PER_DAY, counts: j.wouldCount === true, signedIn: true }
  } catch {
    return { ...OPEN, signedIn: true }
  }
}

/** New stops left today, for the track page (no skill in mind). */
export async function peekToday(): Promise<Omit<PacePeek, 'allowed' | 'counts'>> {
  const token = await bearer()
  if (!token) {
    const today = londonDay(new Date())
    const used = readStarts().filter(s => s.day === today && s.counted).length
    return { remaining: Math.max(0, FREE_NEW_STOPS_PER_DAY - used), limit: FREE_NEW_STOPS_PER_DAY, signedIn: false }
  }
  try {
    const res = await fetch('/api/track/start', { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) return { remaining: null, limit: FREE_NEW_STOPS_PER_DAY, signedIn: true }
    const j = await res.json()
    return { remaining: j.remaining ?? null, limit: j.limit ?? FREE_NEW_STOPS_PER_DAY, signedIn: true }
  } catch {
    return { remaining: null, limit: FREE_NEW_STOPS_PER_DAY, signedIn: true }
  }
}

/**
 * The one skill a practice session is drilling, or null for a mixed session.
 * Set by /practice when the student chose one skill (practice_focus_skills).
 */
export function focusedStop(): string | null {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem('practice_focus_skills') ?? 'null')
    return Array.isArray(raw) && raw.length === 1 && typeof raw[0] === 'string' ? raw[0] : null
  } catch { return null }
}

/**
 * Record the start if this answer is the first at the session's one skill.
 * Not in a class session (never limited) or an assignment (the teacher chose
 * the skill). Await it BEFORE saving the answer (see recordStopStart).
 */
export async function startStopIfFocused(answerSkills: readonly string[], context: { sessionId?: string | null; assignmentId?: string | null }) {
  const stop = focusedStop()
  if (stop && !context.sessionId && !context.assignmentId && answerSkills.includes(stop)) await recordStopStart(stop)
}

const SESSION_RECORDED = 'track_stop_recorded'

/**
 * The first answer at a stop: record its start. Call it BEFORE the answer
 * itself is saved — the server reads "has answers on this skill" as "already
 * begun, so free", and the answer being recorded would make every start look
 * like that.
 *
 * Once per skill per browser session; the server ignores repeats anyway.
 */
export async function recordStopStart(skill: string): Promise<void> {
  let done: string[] = []
  try { done = JSON.parse(sessionStorage.getItem(SESSION_RECORDED) ?? '[]') } catch { /* start afresh */ }
  if (done.includes(skill)) return
  sessionStorage.setItem(SESSION_RECORDED, JSON.stringify([...done, skill]))

  const token = await bearer()
  if (!token) {
    const now = new Date()
    const starts = readStarts()
    const facts = browserFacts(starts, skill, pendingAnswersOn(skill), now)
    const d = resolveStopStart(facts)
    if (d.record) {
      localStorage.setItem(BROWSER_STARTS_KEY, JSON.stringify(withBrowserStart(starts, skill, d, now)))
      trackEvent('track_stop_started', { skill, counted: d.counted, signed_in: false })
    }
    return
  }
  try {
    const res = await fetch('/api/track/start', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ skill }),
    })
    if (res.ok) {
      const j = await res.json()
      if (j.recorded) trackEvent('track_stop_started', { skill, counted: !!j.counted, signed_in: true })
    }
  } catch { /* fails open: practice carries on */ }
}
