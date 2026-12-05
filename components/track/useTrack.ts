'use client'
import { useEffect, useState } from 'react'
import { courseFor } from '../../data/courses'
import type { TrackUnit } from '../../data/tracks'
import { getStudentProfile, PENDING_PLACEMENT_KEY } from '../../lib/auth'
import { PENDING_KEY, pendingPracticeRows } from '../../lib/pendingPractice'
import { supabase } from '../../lib/supabase'
import { studentMastery, type SkillMastery } from '../../lib/skills/masteryEngine'
import { prerequisiteTreeWithin } from '../../lib/skills/skillGraph'
import { getQualification } from '../../lib/skills/qualificationPreference'
import { getTier } from '../../lib/skills/tierPreference'
import { trackForCourse } from '../../lib/track/track'

export type TrackState = {
  courseId: string
  courseName: string
  units: readonly TrackUnit[]
  /** Mastery per skill, the same function every other surface uses. */
  mastery: Record<string, SkillMastery>
  signedIn: boolean
}

/** A signed-out browser's own answers, practice and placement both. */
function pendingAttempts() {
  const read = (key: string): unknown => {
    try { return JSON.parse(localStorage.getItem(key) ?? '[]') } catch { return [] }
  }
  const now = Date.now()
  return [
    ...pendingPracticeRows(read(PENDING_KEY), 'anonymous', now),
    ...pendingPracticeRows(read(PENDING_PLACEMENT_KEY), 'anonymous', now),
  ]
}

/**
 * The student's course, its track and where they stand on it.
 *
 * Null until loaded, and null for good when the course has no track (iGCSE
 * today): callers render nothing rather than a wrong guess.
 *
 * The course is read AFTER the profile: getStudentProfile writes an account's
 * course through to the per-browser preferences (lib/skills/accountCourse.ts),
 * so reading it first could show a signed-in student the wrong course's track.
 */
export function useTrack(): TrackState | null {
  const [state, setState] = useState<TrackState | null>(null)

  useEffect(() => {
    let live = true
    ;(async () => {
      const profile = await getStudentProfile().catch(() => null)
      const course = courseFor(getQualification(), getTier())
      const units = trackForCourse(course.id)
      if (!units) return
      let attempts
      if (profile) {
        const { data } = await supabase
          .from('practice_attempts')
          .select('skill_ids, correct, attempted_at, kind')
          .eq('student_id', profile.id)
        attempts = data ?? []
      } else {
        attempts = pendingAttempts()
      }
      const mastery = studentMastery(attempts as never, prerequisiteTreeWithin(course.skills))
      if (live) setState({ courseId: course.id, courseName: course.name, units, mastery, signedIn: !!profile })
    })()
    return () => { live = false }
  }, [])

  return state
}

/** The skills a track state counts as mastered. */
export function masteredSet(state: TrackState): Set<string> {
  return new Set(Object.values(state.mastery).filter(m => m.status === 'mastered').map(m => m.skillId))
}
