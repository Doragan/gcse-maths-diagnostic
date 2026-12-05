import { describe, expect, it } from 'vitest'
import {
  browserFacts, FREE_NEW_STOPS_PER_DAY, londonDay, parseBrowserStarts, resolveStopStart,
  withBrowserStart, type StopFacts,
} from './dailyPace'

const fresh: StopFacts = { alreadyStarted: false, hasAnswers: false, countedToday: 0, isPaid: false }

describe('londonDay', () => {
  it('turns at UK midnight in winter (GMT)', () => {
    expect(londonDay(new Date('2026-12-05T23:59:00Z'))).toBe('2026-12-05')
    expect(londonDay(new Date('2026-12-06T00:00:00Z'))).toBe('2026-12-06')
  })

  it('turns at UK midnight in summer (BST), an hour before UTC does', () => {
    expect(londonDay(new Date('2027-06-01T22:59:00Z'))).toBe('2027-06-01')
    expect(londonDay(new Date('2027-06-01T23:00:00Z'))).toBe('2027-06-02')
  })
})

describe('resolveStopStart', () => {
  it('lets a free student start three new stops a day, and counts each', () => {
    for (let n = 0; n < FREE_NEW_STOPS_PER_DAY; n++) {
      expect(resolveStopStart({ ...fresh, countedToday: n }))
        .toEqual({ allowed: true, remaining: FREE_NEW_STOPS_PER_DAY - n, record: true, counted: true })
    }
  })

  it('refuses a fourth new stop, and records nothing', () => {
    expect(resolveStopStart({ ...fresh, countedToday: 3 }))
      .toEqual({ allowed: false, remaining: 0, record: false, counted: false })
  })

  it('never reports a negative remainder', () => {
    expect(resolveStopStart({ ...fresh, countedToday: 7 }).remaining).toBe(0)
    expect(resolveStopStart({ ...fresh, countedToday: -2 }).remaining).toBe(3)
  })

  it('never cuts a student off at a stop already started, even with none left', () => {
    expect(resolveStopStart({ ...fresh, alreadyStarted: true, countedToday: 3 }))
      .toEqual({ allowed: true, remaining: 0, record: false, counted: false })
  })

  it('does not charge for a skill the student already has answers on', () => {
    expect(resolveStopStart({ ...fresh, hasAnswers: true, countedToday: 3 }))
      .toEqual({ allowed: true, remaining: 0, record: true, counted: false })
  })

  it('records a paid student\'s start but never counts it, and reports no limit', () => {
    expect(resolveStopStart({ ...fresh, isPaid: true, countedToday: 9 }))
      .toEqual({ allowed: true, remaining: null, record: true, counted: false })
  })

  it('takes a different limit', () => {
    expect(resolveStopStart({ ...fresh, countedToday: 2 }, 2).allowed).toBe(false)
  })
})

describe('signed-out starts in the browser', () => {
  const now = new Date('2026-12-05T10:00:00Z')

  it('drops malformed entries', () => {
    expect(parseBrowserStarts('nope')).toEqual([])
    expect(parseBrowserStarts([
      null,
      { skill: 'ratio' },
      { skill: 'ratio', day: '2026-12-05' },
      { skill: 'ratio', day: '2026-12-05', counted: true },
    ]))
      .toEqual([{ skill: 'ratio', day: '2026-12-05', counted: true }])
  })

  it('counts only today\'s counted starts', () => {
    const starts = [
      { skill: 'a', day: '2026-12-04', counted: true },
      { skill: 'b', day: '2026-12-05', counted: true },
      { skill: 'c', day: '2026-12-05', counted: false },
    ]
    expect(browserFacts(starts, 'd', false, now)).toEqual({ ...fresh, countedToday: 1 })
    expect(browserFacts(starts, 'a', false, now).alreadyStarted).toBe(true)
  })

  it('adds a start once, keeping yesterday\'s so they never cost again', () => {
    const starts = [{ skill: 'a', day: '2026-12-04', counted: true }]
    const once = withBrowserStart(starts, 'b', resolveStopStart(fresh), now)
    expect(once).toEqual([...starts, { skill: 'b', day: '2026-12-05', counted: true }])
    expect(withBrowserStart(once, 'b', resolveStopStart(fresh), now)).toBe(once)
  })

  it('adds nothing when the start is refused', () => {
    expect(withBrowserStart([], 'b', resolveStopStart({ ...fresh, countedToday: 3 }), now)).toEqual([])
  })
})
