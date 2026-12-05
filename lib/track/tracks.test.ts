import { describe, it, expect } from 'vitest'
import { courses } from '../../data/courses'
import { tracksByCourse } from '../../data/tracks'
import { extendTrack } from '../../data/tracks/extend'
import { prerequisiteTreeWithin } from '../skills/skillGraph'

// A track is a course's skills in units and in order (docs/audit/35, D2).
// The graph in data/skills.ts is a TRUE dependency graph, so the one thing a
// track may never do is put a skill before something it rests on. Every other
// choice in a track is the reviewer's, and is free to change.

const entries = Object.entries(tracksByCourse)

describe('learning tracks', () => {
  it('there is at least one', () => {
    expect(entries.length).toBeGreaterThan(0)
  })

  describe.each(entries)('%s', (courseId, units) => {
    const course = courses.find(c => c.id === courseId)
    const sequence = units.flatMap(u => u.skills)

    it('names a real course', () => {
      expect(course).toBeDefined()
    })

    it('holds every skill of the course exactly once, and nothing else', () => {
      const pool = new Set(course!.skills)
      const counts = new Map<string, number>()
      for (const id of sequence) counts.set(id, (counts.get(id) ?? 0) + 1)
      const twice = [...counts].filter(([, n]) => n > 1).map(([id]) => id)
      const outside = sequence.filter(id => !pool.has(id))
      const missing = course!.skills.filter(id => !counts.has(id))
      expect({ twice, outside, missing }).toEqual({ twice: [], outside: [], missing: [] })
    })

    it('puts no skill before its prerequisites', () => {
      // Within the course: a prerequisite the course does not teach is not
      // one of its prerequisites (prerequisiteTreeWithin). The tree is
      // transitive, so this also catches an order that is only wrong two
      // steps removed.
      const tree = prerequisiteTreeWithin(course!.skills)
      const position = new Map(sequence.map((id, i) => [id, i]))
      const early: string[] = []
      sequence.forEach((id, i) => {
        for (const prereq of tree(id)) {
          if ((position.get(prereq) ?? -1) > i) early.push(`${id} comes before ${prereq}`)
        }
      })
      expect(early).toEqual([])
    })

    it('gives every unit a unique id, a name and at least one skill', () => {
      const ids = units.map(u => u.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const u of units) {
        expect(u.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
        expect(u.name.trim()).not.toBe('')
        expect(u.skills.length).toBeGreaterThan(0)
      }
    })
  })
})

describe('extendTrack', () => {
  const base = [
    { id: 'a', name: 'A', skills: ['x'] },
    { id: 'b', name: 'B', skills: ['y'] },
  ]

  it('appends to a unit and inserts new units after their anchor, in order', () => {
    const out = extendTrack(base, {
      append: { a: ['x2'] },
      insert: [
        { after: 'a', unit: { id: 'n1', name: 'N1', skills: ['p'] } },
        { after: 'a', unit: { id: 'n2', name: 'N2', skills: ['q'] } },
      ],
    })
    expect(out.map(u => [u.id, u.skills])).toEqual([
      ['a', ['x', 'x2']], ['n1', ['p']], ['n2', ['q']], ['b', ['y']],
    ])
    expect(base[0].skills).toEqual(['x'])
  })

  it('refuses a unit id the base does not have', () => {
    expect(() => extendTrack(base, { append: { c: ['z'] } })).toThrow(/unknown unit 'c'/)
    expect(() => extendTrack(base, { insert: [{ after: 'c', unit: base[0] }] })).toThrow(/unknown unit 'c'/)
  })

  it('keeps every Foundation unit, in order, inside the Higher track', () => {
    // Higher is built on Foundation so that the reviewer's Foundation choices
    // carry through. A Higher track that dropped or reordered them would be
    // making its own choices silently.
    const higher = tracksByCourse.gcse_higher
    const foundation = tracksByCourse.gcse_foundation
    const kept = higher.filter(u => foundation.some(f => f.id === u.id))
    expect(kept.map(u => u.id)).toEqual(foundation.map(u => u.id))
    for (const f of foundation) {
      const h = kept.find(u => u.id === f.id)!
      expect(h.skills.slice(0, f.skills.length)).toEqual(f.skills)
    }
  })
})
