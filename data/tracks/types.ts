/**
 * A learning track: a course's skills grouped into units and put in order
 * (docs/audit/35-learning-track.md, D1 and D2).
 *
 * The prerequisite graph in data/skills.ts decides what MUST come first. It
 * leaves many choices open: the order of skills that do not depend on each
 * other, and which skills go together in a unit. Those choices are written
 * down here, per course, so the reviewer can read and change them.
 * lib/track/tracks.test.ts holds every track to the graph.
 */
export interface TrackUnit {
  /** Stable id, kebab-case. Analytics and URLs may carry it, so do not rename lightly. */
  id: string
  /** What a student sees. */
  name: string
  /** Skill ids, in the order a student meets them. */
  skills: string[]
}
