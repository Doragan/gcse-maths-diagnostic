import { describe, expect, it } from 'vitest'
import {
  isPreviewSection, previewShut, readResumeNote, resumeNote, RESUME_LESSON_MAX_AGE_MS,
} from './lessonPreview'

const NOW = Date.UTC(2026, 11, 8, 12)
const atSection = (section: number, from: string | null = null) => ({ section, from })

describe('isPreviewSection', () => {
  it('opens the first section and nothing else on a normal start', () => {
    expect([0, 1, 2, 3].map(i => isPreviewSection(i, null))).toEqual([true, false, false, false])
  })

  it('also opens the section a link sent them to, but not the ones before it', () => {
    const e = atSection(2, 'a653ffa7-038e-434e-90a5-d692e9fa8675')
    expect([0, 1, 2, 3].map(i => isPreviewSection(i, e))).toEqual([true, false, true, false])
  })
})

describe('previewShut', () => {
  const base = { board: false, entry: null }

  it('shuts nothing for anyone signed in', () => {
    expect([0, 1, 2].some(i => previewShut(i, { ...base, signedOut: false }))).toBe(false)
  })

  it('shuts nothing while the session is still being read', () => {
    expect([0, 1, 2].some(i => previewShut(i, { ...base, signedOut: null }))).toBe(false)
  })

  it('shuts every section after the first for a signed-out visitor', () => {
    expect([0, 1, 2].map(i => previewShut(i, { ...base, signedOut: true }))).toEqual([false, true, true])
  })

  it('never shuts anything on the board', () => {
    expect([0, 1, 2].some(i => previewShut(i, { signedOut: true, board: true, entry: null }))).toBe(false)
  })

  it('keeps the entry section open for a signed-out visitor sent there', () => {
    const entry = atSection(1)
    expect([0, 1, 2].map(i => previewShut(i, { signedOut: true, board: false, entry }))).toEqual([false, false, true])
  })
})

describe('resume note', () => {
  it('round-trips', () => {
    expect(readResumeNote(resumeNote('ratio', 1, NOW), NOW + 1000)).toEqual({ skillId: 'ratio', section: 1, at: NOW })
  })

  it('is kept for a week and dropped after it', () => {
    const raw = resumeNote('ratio', 1, NOW)
    expect(readResumeNote(raw, NOW + RESUME_LESSON_MAX_AGE_MS)).not.toBeNull()
    expect(readResumeNote(raw, NOW + RESUME_LESSON_MAX_AGE_MS + 1)).toBeNull()
  })

  it('rejects anything missing, malformed or from the future', () => {
    expect(readResumeNote(null, NOW)).toBeNull()
    expect(readResumeNote('not json', NOW)).toBeNull()
    expect(readResumeNote(JSON.stringify({ skillId: '', section: 1, at: NOW }), NOW)).toBeNull()
    expect(readResumeNote(JSON.stringify({ skillId: 'ratio', section: -1, at: NOW }), NOW)).toBeNull()
    expect(readResumeNote(JSON.stringify({ skillId: 'ratio', section: 1.5, at: NOW }), NOW)).toBeNull()
    expect(readResumeNote(resumeNote('ratio', 1, NOW + 5000), NOW)).toBeNull()
  })
})
