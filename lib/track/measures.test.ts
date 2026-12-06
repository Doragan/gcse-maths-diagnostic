import { describe, expect, it } from 'vitest'
import type { DigestEvent } from '../email/dailyDigest'
import {
  dayTwoReturnByWeek, nextStopByWeek, share, stopsByWeek, visitorEvents,
  weekOf, weeksBetween,
} from './measures'

const at = (iso: string) => Date.parse(iso)
const ev = (event: string, session_id: string, created_at: string, extra: Partial<DigestEvent> = {}): DigestEvent =>
  ({ event, session_id, created_at, path: '/practice', properties: null, ...extra })

describe('weeks', () => {
  it('start on Monday, UTC, whatever the day', () => {
    expect(weekOf(at('2026-12-07T00:00:00Z'))).toBe('2026-12-07') // Monday
    expect(weekOf(at('2026-12-13T23:59:59Z'))).toBe('2026-12-07') // Sunday night
    expect(weekOf(at('2026-12-06T23:59:59Z'))).toBe('2026-11-30')
  })

  it('run from the week holding the start to the week holding the end', () => {
    expect(weeksBetween(at('2026-11-25T12:00:00Z'), at('2026-12-07T09:00:00Z')))
      .toEqual(['2026-11-23', '2026-11-30', '2026-12-07'])
  })

  it('include the week that starts at the very moment the range ends', () => {
    expect(weeksBetween(at('2026-11-30T12:00:00Z'), at('2026-12-07T00:00:00Z')))
      .toEqual(['2026-11-30', '2026-12-07'])
  })
})

describe('dayTwoReturnByWeek', () => {
  const weeks = ['2026-11-16', '2026-11-23']
  const now = at('2026-12-06T12:00:00Z')

  it('counts signups, answerers and returners (two distinct UTC days) per signup week', () => {
    const rows = dayTwoReturnByWeek(
      [
        { id: 'a', createdAt: '2026-11-16T09:00:00Z' }, // answers on two days
        { id: 'b', createdAt: '2026-11-17T09:00:00Z' }, // twice on one day
        { id: 'c', createdAt: '2026-11-18T09:00:00Z' }, // never answers
        { id: 'd', createdAt: '2026-11-24T09:00:00Z' },
      ],
      [
        { studentId: 'a', at: '2026-11-16T10:00:00Z' },
        { studentId: 'a', at: '2026-11-19T10:00:00Z' },
        { studentId: 'b', at: '2026-11-17T10:00:00Z' },
        { studentId: 'b', at: '2026-11-17T23:00:00Z' },
        { studentId: 'd', at: '2026-11-24T23:30:00Z' },
        { studentId: 'd', at: '2026-11-25T00:30:00Z' }, // over midnight: counts, as the baseline did
      ],
      weeks, now,
    )
    expect(rows).toEqual([
      { week: '2026-11-16', signups: 3, answered: 2, returned: 1, complete: true },
      { week: '2026-11-23', signups: 1, answered: 1, returned: 1, complete: false }, // its Sunday is not yet a week ago
    ])
  })

  it('leaves out students too young to have had a week to come back, and says the week is not complete', () => {
    const rows = dayTwoReturnByWeek(
      [
        { id: 'old', createdAt: '2026-11-29T11:00:00Z' },   // 7 days and an hour before now
        { id: 'young', createdAt: '2026-11-29T13:00:00Z' }, // an hour short of 7 days
      ],
      [], ['2026-11-23'], now,
    )
    expect(rows).toEqual([{ week: '2026-11-23', signups: 1, answered: 0, returned: 0, complete: false }])
  })

  it('calls a week complete only once its last signup is a week old', () => {
    // Week of 23 Nov ends at the start of 30 Nov; complete from 7 Dec 00:00.
    expect(dayTwoReturnByWeek([], [], ['2026-11-23'], at('2026-12-06T23:59:00Z'))[0].complete).toBe(false)
    expect(dayTwoReturnByWeek([], [], ['2026-11-23'], at('2026-12-07T00:00:00Z'))[0].complete).toBe(true)
  })

  it('ignores signups outside the weeks asked for', () => {
    const rows = dayTwoReturnByWeek([{ id: 'x', createdAt: '2026-10-01T09:00:00Z' }], [], weeks, now)
    expect(rows.map(r => r.signups)).toEqual([0, 0])
  })
})

describe('visitorEvents', () => {
  it('drops the maintainer, the server\'s email events and any session that opened /admin', () => {
    const keep = ev('next_stop_shown', 's1', '2026-12-07T10:00:00Z')
    const events = [
      keep,
      ev('next_stop_shown', 's2', '2026-12-07T10:00:00Z', { properties: { internal: true } }),
      ev('email_click', 's3', '2026-12-07T10:00:00Z', { path: '/email/digest' }),
      ev('next_stop_shown', 's4', '2026-12-07T10:00:00Z'),
      ev('page_view', 's4', '2026-12-07T10:05:00Z', { path: '/admin/usage' }),
    ]
    expect(visitorEvents(events)).toEqual([keep])
  })
})

describe('nextStopByWeek', () => {
  it('counts visits, not events, in the week the card was first seen', () => {
    const rows = nextStopByWeek([
      ev('next_stop_shown', 's1', '2026-12-06T22:00:00Z'), // Sunday: first seen the week before
      ev('next_stop_shown', 's1', '2026-12-07T01:00:00Z'),
      ev('next_stop_click', 's1', '2026-12-07T01:01:00Z'),
      ev('next_stop_shown', 's2', '2026-12-08T10:00:00Z'),
      ev('next_stop_shown', 's2', '2026-12-08T10:05:00Z'),
      ev('next_stop_track_click', 's2', '2026-12-08T10:06:00Z'),
      ev('next_stop_shown', 's3', '2026-12-09T10:00:00Z'),
      ev('next_stop_click', 's4', '2026-12-09T10:00:00Z'), // a click with no shown: not in the share
    ], ['2026-11-30', '2026-12-07'])
    expect(rows).toEqual([
      { week: '2026-11-30', shown: 1, clicked: 1, openedTrack: 0 },
      { week: '2026-12-07', shown: 2, clicked: 0, openedTrack: 1 },
    ])
  })
})

describe('stopsByWeek', () => {
  it('sets starts against the students who practised that week, and counts visitors\' starts and blocked visits', () => {
    const rows = stopsByWeek(
      [
        { studentId: 'a', startedAt: '2026-12-07T10:00:00Z', counted: true },
        { studentId: 'a', startedAt: '2026-12-08T10:00:00Z', counted: false },
        { studentId: 'b', startedAt: '2026-12-01T10:00:00Z', counted: true },
      ],
      [
        { studentId: 'a', at: '2026-12-07T10:01:00Z' },
        { studentId: 'a', at: '2026-12-08T10:01:00Z' },
        { studentId: 'c', at: '2026-12-09T10:00:00Z' },
        { studentId: 'b', at: '2026-12-01T10:01:00Z' },
      ],
      [
        ev('track_stop_started', 'v1', '2026-12-07T11:00:00Z', { properties: { signed_in: false } }),
        ev('track_stop_started', 'v2', '2026-12-07T11:00:00Z', { properties: { signed_in: true } }),
        ev('track_pace_blocked', 'v1', '2026-12-08T11:00:00Z'),
        ev('track_pace_blocked', 'v1', '2026-12-08T11:30:00Z'),
      ],
      ['2026-11-30', '2026-12-07'],
    )
    expect(rows).toEqual([
      { week: '2026-11-30', activeStudents: 1, started: 1, counted: 1, visitorStarted: 0, paceBlocked: 0 },
      { week: '2026-12-07', activeStudents: 2, started: 2, counted: 1, visitorStarted: 1, paceBlocked: 1 },
    ])
  })
})

describe('share', () => {
  it('gives no percentage of nothing', () => {
    expect(share(0, 0)).toBe('0 of 0')
    expect(share(1, 3)).toBe('1 of 3 (33%)')
  })
})
