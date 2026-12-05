import { describe, it, expect } from 'vitest'
import { trackForCourse, trackSequence, placeOf, nextStop } from './track'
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
