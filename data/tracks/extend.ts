import type { TrackUnit } from './types'

/**
 * A track built on another: the base track's units, with skills added to the
 * end of some and new units put in after others.
 *
 * Higher contains every Foundation skill, so its track is Foundation's plus
 * what Higher adds. Building it this way means an edit to the Foundation
 * order carries through to Higher, and the Higher file holds only the choices
 * that are Higher's own.
 *
 * Throws on a unit id the base does not have, so a renamed Foundation unit
 * fails loudly at import (and in lib/track/tracks.test.ts) instead of quietly
 * dropping skills.
 */
export function extendTrack(
  base: readonly TrackUnit[],
  additions: {
    /** Skills to add to the end of an existing unit, by unit id. */
    append?: Record<string, string[]>
    /** New units, each put in after the unit with id `after`, in the order given. */
    insert?: { after: string; unit: TrackUnit }[]
  },
): TrackUnit[] {
  const ids = new Set(base.map(u => u.id))
  const known = (id: string, what: string) => {
    if (!ids.has(id)) throw new Error(`extendTrack: ${what} names unknown unit '${id}'`)
  }
  for (const id of Object.keys(additions.append ?? {})) known(id, 'append')
  for (const { after } of additions.insert ?? []) known(after, 'insert')

  const out: TrackUnit[] = []
  for (const unit of base) {
    out.push({ ...unit, skills: [...unit.skills, ...(additions.append?.[unit.id] ?? [])] })
    for (const ins of additions.insert ?? []) {
      if (ins.after === unit.id) out.push({ ...ins.unit, skills: [...ins.unit.skills] })
    }
  }
  return out
}
