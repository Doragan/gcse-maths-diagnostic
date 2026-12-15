import { describe, it, expect } from 'vitest'
import { trackForCourse, trackSequence, placeOf, nextStop, stopStatus, missingPrerequisites, readyUnits, unitStrand } from './track'
import type { TrackUnit } from '../../data/tracks'

const units: TrackUnit[] = [
  { id: 'one', name: 'One', skills: ['a', 'b', 'c'] },
  { id: 'two', name: 'Two', skills: ['d', 'e'] },
]
const none = new Set<string>()

describe('trackForCourse', () => {
  it('has the two GCSE tracks and none for iGCSE yet', () => {
    expect(trackForCourse('gcse_foundation')?.length).toBeGreaterThan(0)
    expect(trackForCourse('gcse_higher')?.length).toBeGreaterThan(0)
    expect(trackForCourse('igcse_foundation')).toBeNull()
    expect(trackForCourse('nonsense')).toBeNull()
  })
})

describe('trackSequence and placeOf', () => {
  it('reads the stops in order and finds where one sits', () => {
    expect(trackSequence(units)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(placeOf(units, 'd')).toMatchObject({ unitIndex: 1, indexInUnit: 0 })
    expect(placeOf(units, 'zz')).toBeNull()
  })
})

describe('nextStop', () => {
  it('with nothing known, is simply the next skill in the order, across units', () => {
    expect(nextStop(units, { after: 'a', mastered: none })).toBe('b')
    expect(nextStop(units, { after: 'c', mastered: none })).toBe('d')
  })

  it('skips stops already mastered', () => {
    expect(nextStop(units, { after: 'a', mastered: new Set(['b', 'c']) })).toBe('d')
  })

  it('with nothing to go after, is the first stop not mastered: the one the track glows', () => {
    expect(nextStop(units, { mastered: new Set(['a']) })).toBe('b')
    expect(nextStop(units, { after: null, mastered: none })).toBe('a')
  })

  it('treats a skill off the track like no skill', () => {
    expect(nextStop(units, { after: 'zz', mastered: new Set(['a']) })).toBe('b')
  })

  it('wraps to the first gap from the start when everything after is mastered', () => {
    expect(nextStop(units, { after: 'e', mastered: none })).toBe('a')
    expect(nextStop(units, { after: 'd', mastered: new Set(['e', 'a']) })).toBe('b')
  })

  it('never offers the skill just done, and is null when nothing is left', () => {
    expect(nextStop(units, { after: 'c', mastered: new Set(['a', 'b', 'd', 'e']) })).toBeNull()
    expect(nextStop(units, { mastered: new Set(['a', 'b', 'c', 'd', 'e']) })).toBeNull()
  })
})

describe('stopStatus', () => {
  it('is mastered, in progress once answered, otherwise not started', () => {
    expect(stopStatus({ status: 'mastered', recentAttempts: 0 })).toBe('mastered')
    expect(stopStatus({ status: 'needs_practice', recentAttempts: 2 })).toBe('in_progress')
    expect(stopStatus({ status: 'in_progress', recentAttempts: 1 })).toBe('in_progress')
    // A placement gap: needs practice, never answered in practice.
    expect(stopStatus({ status: 'needs_practice', recentAttempts: 0 })).toBe('not_started')
    expect(stopStatus(undefined)).toBe('not_started')
  })
})

describe('soft gates and ready units', () => {
  // b needs a; d needs c; e needs d and zz (zz is outside the course).
  const prereqs: Record<string, string[]> = { b: ['a'], d: ['c'], e: ['d', 'zz'] }
  const of = (id: string) => prereqs[id] ?? []
  const pool = ['a', 'b', 'c', 'd', 'e']

  it('names the direct prerequisites not mastered, within the course', () => {
    expect(missingPrerequisites('e', pool, none, of)).toEqual(['d'])
    expect(missingPrerequisites('e', pool, new Set(['d']), of)).toEqual([])
    expect(missingPrerequisites('a', pool, none, of)).toEqual([])
  })

  it('offers each unit whose next stop has nothing left to master first', () => {
    // Glowing a: unit one is left out. Unit two's next stop d needs c.
    expect(readyUnits(units, { mastered: none, glowing: 'a', courseSkills: pool, prerequisitesOf: of })).toEqual([])
    const r = readyUnits(units, { mastered: new Set(['c']), glowing: 'a', courseSkills: pool, prerequisitesOf: of })
    expect(r.map(x => [x.unit.id, x.stop])).toEqual([['two', 'd']])
  })

  it('skips mastered units and keeps to the limit', () => {
    const all = new Set(['a', 'b', 'c'])
    expect(readyUnits(units, { mastered: all, glowing: 'd', courseSkills: pool, prerequisitesOf: of })).toEqual([])
    expect(readyUnits(units, { mastered: new Set(['c']), glowing: null, courseSkills: pool, prerequisitesOf: of })
      .map(x => x.stop)).toEqual(['a', 'd'])
    expect(readyUnits(units, { mastered: new Set(['c']), glowing: null, courseSkills: pool, prerequisitesOf: of, limit: 1 })
      .map(x => x.stop)).toEqual(['a'])
  })
})

describe('stops with no published question', () => {
  const noQuestions = (id: string) => id !== 'b' && id !== 'd'
  const of = (id: string) => ({ c: ['b'], e: ['d'] } as Record<string, string[]>)[id] ?? []
  const pool = ['a', 'b', 'c', 'd', 'e']

  it('are never the next stop', () => {
    expect(nextStop(units, { after: 'a', mastered: none, practisable: noQuestions })).toBe('c')
    expect(nextStop(units, { mastered: new Set(['a']), practisable: noQuestions })).toBe('c')
  })

  it('never block a later stop, and are never offered as a ready unit', () => {
    expect(missingPrerequisites('c', pool, none, of, noQuestions)).toEqual([])
    expect(missingPrerequisites('c', pool, none, of)).toEqual(['b'])
    expect(readyUnits(units, { mastered: none, glowing: 'a', courseSkills: pool, prerequisitesOf: of, practisable: noQuestions })
      .map(x => x.stop)).toEqual(['e'])
  })
})

describe('unitStrand', () => {
  const topic = (id: string) => ({ a: 'Number', b: 'Algebra', c: 'Algebra', d: 'Number' } as Record<string, string>)[id]

  it('is the topic most of the unit has', () => {
    expect(unitStrand({ id: 'u', name: 'U', skills: ['a', 'b', 'c'] }, topic)).toBe('Algebra')
  })

  it('breaks a tie towards the topic met first', () => {
    expect(unitStrand({ id: 'u', name: 'U', skills: ['a', 'b', 'c', 'd'] }, topic)).toBe('Number')
    expect(unitStrand({ id: 'u', name: 'U', skills: ['b', 'a', 'd', 'c'] }, topic)).toBe('Algebra')
  })

  it('is null when no skill has a topic', () => {
    expect(unitStrand({ id: 'u', name: 'U', skills: ['zz'] }, topic)).toBeNull()
  })
})

describe('readyUnits, one per strand', () => {
  // Five units, nothing depending on anything: every unit is ready.
  const five: TrackUnit[] = [
    { id: 'n1', name: 'N1', skills: ['n1'] },
    { id: 'n2', name: 'N2', skills: ['n2'] },
    { id: 'a1', name: 'A1', skills: ['a1'] },
    { id: 'a2', name: 'A2', skills: ['a2'] },
    { id: 's1', name: 'S1', skills: ['s1'] },
  ]
  const strandOf = (u: TrackUnit) => u.id[0]
  const pool = five.flatMap(u => u.skills)
  const free = () => []

  it('takes the first ready unit of each strand, and none from the glowing stop’s strand', () => {
    const r = readyUnits(five, { mastered: none, glowing: 'n1', courseSkills: pool, prerequisitesOf: free, strandOf })
    expect(r.map(x => x.unit.id)).toEqual(['a1', 's1'])
  })

  it('passes over a strand’s unready unit to its next ready one', () => {
    const of = (id: string) => (id === 'a1' ? ['s1'] : [])
    const r = readyUnits(five, { mastered: none, glowing: 'n1', courseSkills: pool, prerequisitesOf: of, strandOf })
    expect(r.map(x => x.unit.id)).toEqual(['a2', 's1'])
  })

  it('without strands, keeps to track order', () => {
    const r = readyUnits(five, { mastered: none, glowing: 'n1', courseSkills: pool, prerequisitesOf: free })
    expect(r.map(x => x.unit.id)).toEqual(['n2', 'a1', 'a2', 's1'])
  })
})
