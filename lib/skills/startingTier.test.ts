import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { getTier, setPracticePool, setTier, startingTier } from './tierPreference'
import { applyAccountCourse } from './accountCourse'

// Practice, the mini-exam and the placement test all used to open on Foundation
// whatever the student had saved, while the track opened on their own level.

const store = new Map<string, string>()

beforeEach(() => {
  store.clear()
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v) },
  })
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get('s:' + k) ?? null,
    setItem: (k: string, v: string) => { store.set('s:' + k, v) },
  })
})

afterEach(() => { vi.unstubAllGlobals() })

describe('the level a page starts on', () => {
  it('is Foundation when nothing is saved', () => {
    expect(startingTier()).toBe('foundation')
  })

  it('is the level saved in this browser', () => {
    setTier('higher')
    expect(startingTier()).toBe('higher')
  })

  it('is the account course once that has been read', () => {
    setTier('foundation')
    applyAccountCourse({ course_id: 'gcse_higher' })
    expect(startingTier()).toBe('higher')
  })

  it('ignores Both, which is a practice setting and not a level', () => {
    store.set('s:practice_tier', 'both')
    expect(startingTier()).toBe('foundation')
    store.set('mathsense_tier', 'higher')
    expect(startingTier()).toBe('higher')
  })

  it('saves nothing by being read', () => {
    startingTier()
    expect([...store]).toEqual([])
    store.set('s:practice_tier', 'higher')
    expect(startingTier()).toBe('higher')
    expect([...store]).toEqual([['s:practice_tier', 'higher']])
  })
})

describe('starting practice on Both', () => {
  it('leaves a saved level alone', () => {
    for (const tier of ['foundation', 'higher'] as const) {
      setTier(tier)
      setPracticePool('both')
      expect(store.get('s:practice_tier')).toBe('both')
      expect(startingTier()).toBe(tier)
      expect(getTier()).toBe(tier)
    }
  })

  it('does not lose a Higher that only the session held', () => {
    setPracticePool('higher')
    expect(store.has('mathsense_tier')).toBe(false)
    setPracticePool('both')
    expect(getTier()).toBe('higher')
  })

  it('saves no level for someone who has none', () => {
    setPracticePool('both')
    expect(store.has('mathsense_tier')).toBe(false)
    expect(getTier()).toBe('foundation')
  })
})

describe('the three pages use it', () => {
  // Pages cannot be rendered in this suite, so this only guards the wiring.
  it.each([
    'app/practice/page.tsx',
    'components/exam/ExamRunner.tsx',
    'app/student/diagnostic/page.tsx',
  ])('%s', file => {
    const source = readFileSync(join(process.cwd(), file), 'utf8')
    expect(source).toMatch(/startingTier\(\)/)
  })

  it('and practice records its pool without touching the level directly', () => {
    const source = readFileSync(join(process.cwd(), 'app/practice/page.tsx'), 'utf8')
    expect(source).toMatch(/setPracticePool\(tier\)/)
    expect(source).not.toMatch(/setItem\('practice_tier'/)
  })

  it('and the mini-exam reads the account course first', () => {
    const source = readFileSync(join(process.cwd(), 'components/exam/ExamRunner.tsx'), 'utf8')
    expect(source).toMatch(/select\('id, course_id'\)/)
    const applied = source.indexOf('applyAccountCourse(student)')
    expect(applied).toBeGreaterThan(-1)
    expect(source.indexOf('setTier(startingTier())')).toBeGreaterThan(applied)
  })
})
