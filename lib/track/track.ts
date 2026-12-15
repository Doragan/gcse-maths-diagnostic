import { tracksByCourse, type TrackUnit } from '../../data/tracks'

const always = () => true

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
 *
 * `practisable` leaves out stops with no published question yet: a stop
 * that can never be mastered is a dead end to send anyone to.
 */
export function nextStop(
  units: readonly TrackUnit[],
  { after, mastered, practisable = always }: {
    after?: string | null
    mastered: ReadonlySet<string>
    practisable?: (skillId: string) => boolean
  },
): string | null {
  const sequence = trackSequence(units)
  const from = after ? sequence.indexOf(after) : -1
  const open = (id: string) => id !== after && !mastered.has(id) && practisable(id)
  return sequence.slice(from + 1).find(open)
    ?? sequence.slice(0, from + 1).find(open)
    ?? null
}

// ── The track page (doc 35, §4 increment 2) ──────────────────────────────────

export type StopStatus = 'not_started' | 'in_progress' | 'mastered'

/**
 * How a stop shows on the track, from the same mastery every other surface
 * uses: mastered (placement and prerequisite credit included), in progress
 * once the student has answered on it, otherwise not started. A placement
 * gap the student has not practised is not started: it is a stop they have
 * not begun, whatever the test said.
 */
export function stopStatus(
  m: { status: string; recentAttempts: number } | undefined,
): StopStatus {
  if (m?.status === 'mastered') return 'mastered'
  return m && m.recentAttempts > 0 ? 'in_progress' : 'not_started'
}

/**
 * The prerequisites of a stop, within the course, that are not mastered:
 * what a soft gate names and offers first (doc 35, D2). Direct ones only:
 * each of those names its own in turn, and a student who has mastered the
 * direct ones has shown the chain under them. One with no published question
 * is not named: nobody can master it, so it cannot be asked of them.
 */
export function missingPrerequisites(
  skillId: string,
  courseSkills: Iterable<string>,
  mastered: ReadonlySet<string>,
  prerequisitesOf: (skillId: string) => readonly string[],
  practisable: (skillId: string) => boolean = always,
): string[] {
  const pool = new Set(courseSkills)
  return prerequisitesOf(skillId).filter(p => pool.has(p) && !mastered.has(p) && practisable(p))
}

/**
 * A unit's strand: the topic most of its skills have (Number, Algebra, Ratio
 * and Proportion, Shape and Space, Probability and Data, from data/skills.ts).
 * A tie goes to the topic met first in the unit. Derived, not written in the
 * track, so moving a skill between units can never leave a strand stale.
 */
export function unitStrand(unit: TrackUnit, topicOf: (skillId: string) => string | undefined): string | null {
  const count = new Map<string, number>()
  for (const s of unit.skills) {
    const t = topicOf(s)
    if (t) count.set(t, (count.get(t) ?? 0) + 1)
  }
  let best: string | null = null
  // Map keeps first-met order, and only a strictly larger count replaces, so a tie keeps the earlier topic.
  for (const [t, n] of count) if (best === null || n > count.get(best)!) best = t
  return best
}

/**
 * Units a student could start instead of the glowing stop ("or start one of
 * these", doc 35, D2): each unit's first stop not mastered, where that stop
 * has no prerequisites left to master. In track order, leaving out the
 * glowing stop's unit and units already mastered.
 *
 * With `strandOf`, the offer is **one unit per strand** (reviewer,
 * 2026-12-15): the first ready unit of each strand, and none from the glowing
 * stop's own strand, which the glow already stands for. Taking the next few
 * in track order instead offered only the units just ahead, though a dozen
 * others were open.
 */
export function readyUnits(
  units: readonly TrackUnit[],
  {
    mastered, glowing, courseSkills, prerequisitesOf, practisable = always, strandOf, limit = 4,
  }: {
    mastered: ReadonlySet<string>
    glowing: string | null
    courseSkills: Iterable<string>
    prerequisitesOf: (skillId: string) => readonly string[]
    practisable?: (skillId: string) => boolean
    strandOf?: (unit: TrackUnit) => string | null
    limit?: number
  },
): { unit: TrackUnit; unitIndex: number; stop: string }[] {
  const pool = [...courseSkills]
  const out: { unit: TrackUnit; unitIndex: number; stop: string }[] = []
  const glowUnit = glowing ? units.find(u => u.skills.includes(glowing)) : undefined
  const taken = new Set<string | null>()
  if (strandOf && glowUnit) taken.add(strandOf(glowUnit))
  units.forEach((unit, unitIndex) => {
    if (out.length >= limit || unit === glowUnit) return
    const strand = strandOf ? strandOf(unit) : null
    if (strandOf && taken.has(strand)) return
    const stop = unit.skills.find(s => !mastered.has(s) && practisable(s))
    if (!stop) return
    if (missingPrerequisites(stop, pool, mastered, prerequisitesOf, practisable).length === 0) {
      out.push({ unit, unitIndex, stop })
      if (strandOf) taken.add(strand)
    }
  })
  return out
}
