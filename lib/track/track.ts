import { tracksByCourse, type TrackUnit } from '../../data/tracks'

// ─────────────────────────────────────────────────────────────────────────────
// Reading a learning track (docs/audit/35). Pure: the order lives in
// data/tracks, and mastery comes in from the caller, so the same functions
// serve a signed-in student, a signed-out one and the tests.
// ─────────────────────────────────────────────────────────────────────────────

/** The track for a course, or null when the course has none yet (iGCSE today). */
export function trackForCourse(courseId: string): readonly TrackUnit[] | null {
  return tracksByCourse[courseId] ?? null
}

/** Every stop of a track, in order. */
export function trackSequence(units: readonly TrackUnit[]): string[] {
  return units.flatMap(u => u.skills)
}

/** Where a stop sits: its unit (0-based) and its place in that unit. */
export function placeOf(
  units: readonly TrackUnit[],
  skillId: string,
): { unitIndex: number; unit: TrackUnit; indexInUnit: number } | null {
  for (let unitIndex = 0; unitIndex < units.length; unitIndex++) {
    const indexInUnit = units[unitIndex].skills.indexOf(skillId)
    if (indexInUnit >= 0) return { unitIndex, unit: units[unitIndex], indexInUnit }
  }
  return null
}

/**
 * The stop to offer next ("next stop", doc 35 §4 increment 1).
 *
 * - After a skill on the track: the first stop AFTER it that is not mastered.
 * - With nothing to go after, or a skill not on this track (a Higher-only
 *   briefing read by a Foundation student): the first stop not mastered from
 *   the start. That is the stop the track page glows.
 * - When everything after the skill is mastered, it wraps to the first gap
 *   from the start: a student who worked out of order still has one.
 * - Never the skill just done, and null when no stop is left.
 *
 * `mastered` is whatever is known: the account's mastery, a signed-out
 * browser's own answers, or nothing. Knowing nothing gives the plain order,
 * which is all increment 1 needs.
 */
export function nextStop(
  units: readonly TrackUnit[],
  { after, mastered }: { after?: string | null; mastered: ReadonlySet<string> },
): string | null {
  const sequence = trackSequence(units)
  const from = after ? sequence.indexOf(after) : -1
  const open = (id: string) => id !== after && !mastered.has(id)
  return sequence.slice(from + 1).find(open)
    ?? sequence.slice(0, from + 1).find(open)
    ?? null
}
