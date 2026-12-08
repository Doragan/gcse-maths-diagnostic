/**
 * Which of a paying teacher's students the tutor plan covers (docs/audit/36, B2).
 *
 * The rule, the same one `student_has_class_grant()` applies in SQL
 * (supabase/migrations/20261208_tutor_plan.sql):
 *
 *   - every ACTIVE membership in any class the teacher owns counts;
 *   - each student counts once, at their EARLIEST active joined_at;
 *   - students are ranked by that time, ties broken by student id;
 *   - the first `seats` are covered. `seats = null` means uncapped.
 *
 * Joining is never blocked: the cap decides who is covered, not who can be in
 * a class. Nothing is stored, so when a covered student leaves, the next in
 * line is covered on the very next read.
 *
 * Pure, so the server grant path (lib/classGrant.ts) and the tutor's own count
 * (/api/tutor/plan) share it, and the tests can pin it to the SQL.
 */

export type MembershipRow = {
  student_id: string
  joined_at: string
  status?: string
}

export type Cover = {
  /** Student ids in rank order, covered first. */
  ranked: string[]
  covered: Set<string>
  /** Ids past the cap, in rank order. Empty when uncapped. */
  uncovered: string[]
}

/**
 * Rank a teacher's memberships and split them at the seat cap.
 *
 * Rows with a `status` other than 'active' are ignored, so a caller can pass
 * memberships unfiltered; rows with no `status` are taken as already filtered.
 */
export function coverFor(rows: MembershipRow[], seats: number | null): Cover {
  const firstJoined = new Map<string, number>()
  for (const r of rows) {
    if (r.status !== undefined && r.status !== 'active') continue
    const t = Date.parse(r.joined_at)
    const prev = firstJoined.get(r.student_id)
    if (prev === undefined || t < prev) firstJoined.set(r.student_id, t)
  }

  const ranked = [...firstJoined.entries()]
    .sort(([idA, a], [idB, b]) => (a - b) || (idA < idB ? -1 : idA > idB ? 1 : 0))
    .map(([id]) => id)

  const limit = seats === null ? ranked.length : Math.max(0, seats)
  return {
    ranked,
    covered: new Set(ranked.slice(0, limit)),
    uncovered: ranked.slice(limit),
  }
}
