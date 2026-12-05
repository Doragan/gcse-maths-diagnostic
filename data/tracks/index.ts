import type { TrackUnit } from './types'
import { gcseFoundationTrack } from './gcseFoundation'
import { gcseHigherTrack } from './gcseHigher'

export type { TrackUnit } from './types'

/**
 * The tracks there are, by course id (data/courses.ts). A course with no
 * track yet is simply absent. GCSE Foundation and Higher are drafted (doc 35,
 * D2); the iGCSE courses have none yet.
 */
export const tracksByCourse: Readonly<Record<string, readonly TrackUnit[]>> = {
  gcse_foundation: gcseFoundationTrack,
  gcse_higher: gcseHigherTrack,
}
