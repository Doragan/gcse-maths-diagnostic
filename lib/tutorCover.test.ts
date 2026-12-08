import { describe, it, expect } from 'vitest'
import { coverFor, type MembershipRow } from './tutorCover'

// The shared fixture doc 36 asks for: 12 students, then a 13th, then one of
// the first twelve leaving. Student s01 joined first, s13 last.
const at = (n: number) => new Date(Date.UTC(2026, 11, 1, 9, n)).toISOString()
const id = (n: number) => `s${String(n).padStart(2, '0')}`
const twelve: MembershipRow[] = Array.from({ length: 12 }, (_, i) => ({
  student_id: id(i + 1), joined_at: at(i + 1), status: 'active',
}))
const thirteenth: MembershipRow = { student_id: id(13), joined_at: at(13), status: 'active' }

describe('coverFor', () => {
  it('covers all twelve when twelve have joined', () => {
    const c = coverFor(twelve, 12)
    expect(c.covered.size).toBe(12)
    expect(c.uncovered).toEqual([])
  })

  it('leaves the 13th uncovered, and joining still counts them', () => {
    const c = coverFor([...twelve, thirteenth], 12)
    expect(c.ranked).toHaveLength(13)
    expect(c.covered.has(id(13))).toBe(false)
    expect(c.uncovered).toEqual([id(13)])
  })

  it('covers the 13th as soon as one of the first twelve leaves', () => {
    const left = twelve.map(r => r.student_id === id(5) ? { ...r, status: 'left' } : r)
    const c = coverFor([...left, thirteenth], 12)
    expect(c.covered.has(id(13))).toBe(true)
    expect(c.covered.has(id(5))).toBe(false)
    expect(c.uncovered).toEqual([])
  })

  it('ranks the 13th by when they joined, not by the order of the rows', () => {
    const c = coverFor([thirteenth, ...twelve].reverse(), 12)
    expect(c.uncovered).toEqual([id(13)])
  })

  it('counts a student in two classes once, at their earliest join', () => {
    // s13 joined a second class before anyone else: that earliest active join
    // is their rank, so they are covered and s12 (latest) is not.
    const early: MembershipRow = { student_id: id(13), joined_at: at(0), status: 'active' }
    const c = coverFor([...twelve, thirteenth, early], 12)
    expect(c.ranked).toHaveLength(13)
    expect(c.covered.has(id(13))).toBe(true)
    expect(c.uncovered).toEqual([id(12)])
  })

  it('ignores an inactive membership even if it is the earliest', () => {
    const removedEarly: MembershipRow = { student_id: id(13), joined_at: at(0), status: 'left' }
    const c = coverFor([...twelve, thirteenth, removedEarly], 12)
    expect(c.uncovered).toEqual([id(13)])
  })

  it('breaks a tie on join time by student id', () => {
    const tie: MembershipRow[] = [
      { student_id: 'b', joined_at: at(1) },
      { student_id: 'a', joined_at: at(1) },
    ]
    expect(coverFor(tie, 1).uncovered).toEqual(['b'])
  })

  it('covers everyone when seats is null (the legacy pass)', () => {
    const c = coverFor([...twelve, thirteenth], null)
    expect(c.covered.size).toBe(13)
    expect(c.uncovered).toEqual([])
  })

  it('covers nobody at zero seats', () => {
    expect(coverFor(twelve, 0).covered.size).toBe(0)
  })
})
