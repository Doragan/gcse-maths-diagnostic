import type { Tier } from '../skills/examProfile'

/**
 * What the practice page has selected when it opens: the student's own course,
 * unless a link asked for something specific.
 *
 * A Higher student opens on 'both', not 'higher'. On this page 'higher' is the
 * Higher-ONLY skills; 'both' is the whole Higher course, which is what their
 * paper covers.
 *
 *   ?focus=gaps       the placement test's gaps (any signed-in student)
 *   ?skillId=<id>     one skill: anyone, signed out included. Free students go
 *                     at the track's daily pace (docs/audit/35, D7), which is
 *                     checked when they press Start.
 *   ?focus=weakspots  the weak-spot blitz (paid only)
 *
 * Each of those links forces 'both', whatever level is saved: the target can sit in
 * either tier, and it has to be in the pool to be practised.
 */
export type StartingPoint = {
  tier: 'foundation' | 'both'
  gapSession: boolean
  focus: { mode: 'skill'; skillId: string } | { mode: 'weakspots' } | null
}

export function practiceStartingPoint(
  search: string,
  student: { signedIn: boolean; paid: boolean },
  savedTier: Tier,
): StartingPoint {
  const params = new URLSearchParams(search)
  const skillId = params.get('skillId')
  const gapSession = student.signedIn && params.get('focus') === 'gaps'

  let focus: StartingPoint['focus'] = null
  if (skillId) focus = { mode: 'skill', skillId }
  else if (student.paid && params.get('focus') === 'weakspots') focus = { mode: 'weakspots' }

  const wholeCourse = savedTier === 'higher' ? 'both' : 'foundation'
  return { tier: gapSession || focus ? 'both' : wholeCourse, gapSession, focus }
}
