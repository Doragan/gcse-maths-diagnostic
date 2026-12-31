import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  buildDailyDigestEmail,
  summariseStudents,
  summariseErrorPages, summariseTraffic,
  LOAD_EVENTS,
  LEGACY_LOAD_EVENTS,
  type DailyDigestInput,
  type DigestEvent,
} from './dailyDigest'
import { ANALYTICS_DAILY_CAP } from './dailyDigestData'

const DAY = 86_400_000
// "Today" is 17 Oct 2026 00:00 UTC, so the summarised day is 16 Oct.
const TODAY = Date.UTC(2026, 9, 17)
const at = (daysAgo: number, hour = 12) => new Date(TODAY - daysAgo * DAY + hour * 3_600_000).toISOString()

const ev = (
  session_id: string,
  event: string,
  created_at: string,
  properties: Record<string, unknown> | null = {},
  path: string | null = '/',
): DigestEvent => ({ event, path, session_id, properties, created_at })

describe('summariseTraffic', () => {
  it('does not count a visit that only loaded a page and answered the cookie banner as engaged', () => {
    const t = summariseTraffic(
      [
        ev('a', 'page_view', at(1)), ev('a', 'cookie_consent', at(1)),
        ev('b', 'page_view', at(1)),
      ],
      TODAY,
    )
    expect(t.yesterday).toMatchObject({ visits: 2, engaged: 0 })
  })

  it('does not count an investigation visit that only loaded and left as engaged', () => {
    // investigation_leave fires on tab-hide for EVERY visit that loaded the page, bots
    // included, so counting it would put every crawler visit back into "engaged".
    const t = summariseTraffic(
      [
        ev('a', 'page_view', at(1)), ev('a', 'investigation_start', at(1)), ev('a', 'investigation_leave', at(1)),
      ],
      TODAY,
    )
    expect(t.yesterday).toMatchObject({ visits: 1, engaged: 0 })
  })

  describe('human visits', () => {
    it('counts only sessions with a human_signal, so a crawler that loads two pages is engaged but not human', () => {
      const t = summariseTraffic(
        [
          // a person
          ev('person', 'page_view', at(1)), ev('person', 'human_signal', at(1)),
          // a crawler that followed a link: two page views, no input
          ev('bot', 'page_view', at(1)), ev('bot', 'page_view', at(1)),
          // a plain bounce
          ev('bounce', 'page_view', at(1)),
        ],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 3, engaged: 2, human: 1 })
    })

    it('counts a session once however many signals it sends', () => {
      const t = summariseTraffic(
        [ev('a', 'page_view', at(1)), ev('a', 'human_signal', at(1)), ev('a', 'human_signal', at(1))],
        TODAY,
      )
      expect(t.yesterday.human).toBe(1)
    })

    it('treats a human signal as engagement, because it is an action', () => {
      const t = summariseTraffic([ev('a', 'page_view', at(1)), ev('a', 'human_signal', at(1))], TODAY)
      expect(t.yesterday.engaged).toBe(1)
    })

    it('leaves out the maintainer’s own signal, and sessions that touched /admin', () => {
      const t = summariseTraffic(
        [
          ev('me', 'page_view', at(1), { internal: true }), ev('me', 'human_signal', at(1), { internal: true }),
          ev('admin', 'page_view', at(1), {}, '/admin'), ev('admin', 'human_signal', at(1), {}, '/admin'),
        ],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 0, human: 0 })
      expect(t.humanSince).toBeNull()
    })

    it('splits human visits across the three windows', () => {
      const t = summariseTraffic(
        [
          ev('y', 'page_view', at(1)), ev('y', 'human_signal', at(1)),
          ev('w', 'page_view', at(4)), ev('w', 'human_signal', at(4)),
          ev('p', 'page_view', at(9)), ev('p', 'human_signal', at(9)),
        ],
        TODAY,
      )
      expect([t.yesterday.human, t.last7.human, t.prev7.human]).toEqual([1, 2, 1])
    })

    it('reports the first day a human signal was recorded, and the start of the data window', () => {
      const t = summariseTraffic(
        [ev('a', 'page_view', at(5)), ev('a', 'human_signal', at(5)), ev('b', 'page_view', at(2)), ev('b', 'human_signal', at(2))],
        TODAY,
      )
      expect(t.humanSince).toBe('2026-10-12')   // 17 Oct minus 5 days
      expect(t.dataFrom).toBe('2026-10-03')
      expect(summariseTraffic([ev('a', 'page_view', at(1))], TODAY).humanSince).toBeNull()
    })
  })

  it('counts a visit with a click or an answer as engaged', () => {
    const t = summariseTraffic(
      [
        ev('a', 'page_view', at(1)), ev('a', 'demo_question_answered', at(1)),
        ev('b', 'page_view', at(1)), ev('b', 'hero_practice_clicked', at(1)),
      ],
      TODAY,
    )
    expect(t.yesterday).toMatchObject({ visits: 2, engaged: 2 })
  })

  it('counts a visit that looked at more than one page as engaged, even with no tracked click', () => {
    const t = summariseTraffic(
      [ev('a', 'page_view', at(1)), ev('a', 'page_view', at(1, 13)), ev('b', 'page_view', at(1))],
      TODAY,
    )
    expect(t.yesterday).toMatchObject({ visits: 2, engaged: 1 })
  })

  describe('a page load is not engagement', () => {
    // Each of these pages records a SECOND event the moment it renders, so a crawler that
    // runs the page's JavaScript used to score as an "engaged" visit. They are still visits.
    it.each([
      ['a briefing', 'skill_briefing_view', '/skill/[slug]'],
      ['an investigation', 'investigation_start', '/skill/[slug]/investigate'],
      ['the skills index', 'skills_index_view', '/skills'],
      ['a signup form opened by ?mode=signup', 'signup_start', '/student'],
      ['the teacher signup form', 'teacher_signup_start', '/auth'],
    ])('%s: page_view plus its own load event is a visit, not an engaged one', (_label, loadEvent, path) => {
      const t = summariseTraffic(
        [ev('crawler', 'page_view', at(1), {}, path), ev('crawler', loadEvent, at(1), {}, path)],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 1, engaged: 0 })
    })

    it('but the same visit becomes engaged the moment there is a real interaction', () => {
      const t = summariseTraffic(
        [
          ev('p', 'page_view', at(1), {}, '/skill/[slug]'),
          ev('p', 'skill_briefing_view', at(1), {}, '/skill/[slug]'),
          ev('p', 'skill_briefing_stage', at(1), {}, '/skill/[slug]'),
        ],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 1, engaged: 1 })
    })

    it('a signed-in student arriving on a dashboard that shows the founder popup is a person, so it counts', () => {
      const t = summariseTraffic(
        [ev('s', 'page_view', at(1), {}, '/student/dashboard'), ev('s', 'founder_popup_shown', at(1), {}, '/student/dashboard')],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 1, engaged: 1 })
    })
  })

  describe('events that are not visits', () => {
    it('ignores the events the server writes when an email is sent or clicked', () => {
      // Each send has its own session id. With an interaction-based rule these would otherwise
      // each become an engaged visit, so this is not optional.
      const t = summariseTraffic(
        [
          ev('send-1', 'reengagement_email_sent', at(1), {}, '/email/reengagement'),
          ev('send-2', 'weekly_nudge_email_sent', at(1), {}, '/email/weekly-nudge'),
          ev('send-1', 'reengagement_email_clicked', at(1), {}, '/email/reengagement'),
          ev('real', 'page_view', at(1)),
        ],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 1, engaged: 0 })
    })

    it('drops a whole session once it touches an /admin page, including its events on other pages', () => {
      const t = summariseTraffic(
        [
          ev('me', 'page_view', at(1), {}, '/'),
          ev('me', 'page_view', at(1, 13), {}, '/admin/questions/[id]'),
          ev('me', 'practice_question_answered', at(1, 14), {}, '/practice/question/[id]'),
          ev('visitor', 'page_view', at(1)),
        ],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 1, engaged: 0 })
    })

    it('keeps /dashboard: that is where real teachers work', () => {
      const t = summariseTraffic(
        [ev('t', 'page_view', at(1), {}, '/dashboard'), ev('t', 'dashboard_classes_clicked', at(1), {}, '/dashboard')],
        TODAY,
      )
      expect(t.yesterday).toMatchObject({ visits: 1, engaged: 1 })
    })

    it('treats rows with no path as ordinary visits', () => {
      const t = summariseTraffic([ev('old', 'page_view', at(1), {}, null), ev('old', 'demo_question_answered', at(1), {}, null)], TODAY)
      expect(t.yesterday).toMatchObject({ visits: 1, engaged: 1 })
    })
  })

  describe('LOAD_EVENTS stays true to the code', () => {
    // A name in the set that nothing emits any more is dead config, and usually means an event was
    // renamed, which would silently make that page's crawler visits count as engaged again.
    function sourceFiles(dir: string): string[] {
      return readdirSync(join(process.cwd(), dir), { recursive: true, withFileTypes: true })
        // Not dailyDigest.ts itself: it lists every name in quotes, so it would satisfy this check on its own.
        .filter(d => d.isFile() && /\.(ts|tsx)$/.test(d.name) && !/\.test\./.test(d.name) && d.name !== 'dailyDigest.ts')
        .map(d => join(d.parentPath, d.name))
    }
    const source = ['app', 'components', 'lib'].flatMap(sourceFiles).map(f => readFileSync(f, 'utf8')).join('\n')

    it.each([...LOAD_EVENTS])('%s is still emitted by the app', name => {
      expect(source, `no source file mentions '${name}'`).toContain(`'${name}'`)
    })

    it('keeps the retired cookie banner event out of the live list', () => {
      expect(LOAD_EVENTS.has('cookie_consent')).toBe(false)
      expect(LEGACY_LOAD_EVENTS.has('cookie_consent')).toBe(true)
    })
  })

  it('splits yesterday, the last 7 days (inclusive) and the 7 days before', () => {
    const t = summariseTraffic(
      [
        ev('y', 'page_view', at(1)),
        ev('w', 'page_view', at(4)),
        ev('p', 'page_view', at(9)),
        ev('old', 'page_view', at(15)),
        ev('today', 'page_view', new Date(TODAY + 3_600_000).toISOString()),
      ],
      TODAY,
    )
    expect(t.yesterday.visits).toBe(1)
    expect(t.last7.visits).toBe(2)
    expect(t.prev7.visits).toBe(1)
  })

  it('puts the 7-day boundaries on the right side', () => {
    const t = summariseTraffic(
      [ev('edge7', 'page_view', new Date(TODAY - 7 * DAY).toISOString()), ev('edge14', 'page_view', new Date(TODAY - 14 * DAY).toISOString())],
      TODAY,
    )
    expect(t.last7.visits).toBe(1)
    expect(t.prev7.visits).toBe(1)
  })

  it('assigns a visit to the day of its first event, even when events arrive out of order', () => {
    const t = summariseTraffic(
      [ev('s', 'page_view', at(0, -1)), ev('s', 'page_view', at(1, 20)), ev('s', 'page_view', at(1, 2))],
      TODAY,
    )
    // earliest event is 02:00 yesterday → counted once, yesterday
    expect(t.yesterday.visits).toBe(1)
    expect(t.last7.visits).toBe(1)
  })

  it('flags ad-tagged visits from any event carrying a gclid, and ignores an empty one', () => {
    const t = summariseTraffic(
      [
        ev('ad', 'page_view', at(1)), ev('ad', 'signup_success', at(1), { gclid: 'Cj0KCQ' }),
        ev('blank', 'page_view', at(1), { gclid: '' }),
        ev('org', 'page_view', at(1)),
      ],
      TODAY,
    )
    expect(t.yesterday.adTagged).toBe(1)
    expect(t.yesterday.visits).toBe(3)
  })

  it('counts signups by the day of the event, regardless of ad attribution', () => {
    const t = summariseTraffic(
      [
        ev('a', 'signup_success', at(1), { gclid: 'x' }),
        ev('b', 'signup_success', at(1)),
        ev('c', 'signup_success', at(3)),
        ev('d', 'signup_success', at(10)),
        ev('e', 'signup_submit', at(1)),
      ],
      TODAY,
    )
    expect(t.yesterday.signups).toBe(2)
    expect(t.last7.signups).toBe(3)
    expect(t.prev7.signups).toBe(1)
  })

  it('excludes the maintainer’s own traffic', () => {
    const t = summariseTraffic(
      [
        ev('me', 'page_view', at(1), { internal: true }),
        ev('me', 'signup_success', at(1), { internal: true }),
        ev('real', 'page_view', at(1)),
      ],
      TODAY,
    )
    expect(t.yesterday).toMatchObject({ visits: 1, signups: 0 })
  })

  it('returns zeros, not NaN, for no data', () => {
    const t = summariseTraffic([], TODAY)
    expect(t.yesterday).toEqual({ visits: 0, engaged: 0, adTagged: 0, signups: 0, human: 0 })
    expect(t.prev7).toEqual({ visits: 0, engaged: 0, adTagged: 0, signups: 0, human: 0 })
  })
})

describe('summariseStudents', () => {
  const row = (student_id: string, daysAgo: number) => ({ student_id, attempted_at: at(daysAgo) })

  it('counts a student once however many answers, and splits new from returning', () => {
    const attempts = [row('new1', 1), row('new1', 1), row('back1', 1), row('back1', 4)]
    const first = { new1: at(1), back1: at(40) }
    const s = summariseStudents(attempts, first, TODAY)
    expect(s.yesterday).toEqual({ practised: 2, newlyStarted: 1, returning: 1 })
    expect(s.last7).toEqual({ practised: 2, newlyStarted: 1, returning: 1 })
  })

  it('treats "new" as relative to each window', () => {
    // First practised 4 days ago: new for the week, returning for yesterday.
    const s = summariseStudents([row('x', 4), row('x', 1)], { x: at(4) }, TODAY)
    expect(s.yesterday).toEqual({ practised: 1, newlyStarted: 0, returning: 1 })
    expect(s.last7).toEqual({ practised: 1, newlyStarted: 1, returning: 0 })
  })

  it('does not count activity from today or before the week', () => {
    const attempts = [
      { student_id: 'today', attempted_at: new Date(TODAY + 3_600_000).toISOString() },
      row('old', 9),
    ]
    const s = summariseStudents(attempts, { today: at(0), old: at(9) }, TODAY)
    expect(s.last7.practised).toBe(0)
    expect(s.yesterday.practised).toBe(0)
  })

  it('falls back to the earliest attempt in the data when the first-attempt lookup is missing', () => {
    const s = summariseStudents([row('x', 3), row('x', 1)], {}, TODAY)
    expect(s.last7).toEqual({ practised: 1, newlyStarted: 1, returning: 0 })
  })

  it('returns zeros for no activity', () => {
    const s = summariseStudents([], {}, TODAY)
    expect(s.yesterday).toEqual({ practised: 0, newlyStarted: 0, returning: 0 })
  })
})

/** The digest warns at the same figure the database stops at. */
describe('the analytics cap', () => {
  it('is the same number in the code and in the migration', () => {
    const sql = readFileSync('supabase/migrations/20261227_analytics_write_cap.sql', 'utf8')
    expect(Number(sql.match(/daily_cap\s+constant integer := (\d+)/)?.[1])).toBe(ANALYTICS_DAILY_CAP)
  })
})

describe('buildDailyDigestEmail', () => {
  const window = (visits: number, engaged: number, adTagged: number, signups: number, human = 0) => ({ visits, engaged, adTagged, signups, human })
  const input: DailyDigestInput = {
    dateLabel: '16 October 2026',
    traffic: { yesterday: window(41, 12, 1, 1, 9), last7: window(294, 84, 7, 3, 70), prev7: window(1050, 210, 590, 12, 0), humanSince: '2026-10-12', dataFrom: '2026-10-03' },
    students: {
      yesterday: { practised: 4, newlyStarted: 1, returning: 3 },
      last7: { practised: 9, newlyStarted: 6, returning: 3 },
    },
    totalStudents: 131,
    paidCount: 2,
    paid: [
      { id: '6aa3a9e1-4aa7-4b86-94ea-1e49904ce58a', daysSincePractised: 2 },
      { id: 'bf08febf-b457-4087-a517-7a6695b37ca7', daysSincePractised: null },
    ],
    examPasses: 3,
    analyticsCapped: false,
    errorPages: [],
    cspReports: [],
  }

  it('leads the subject with the date and the three numbers that matter', () => {
    expect(buildDailyDigestEmail(input).subject).toBe(
      'Mathsense daily — 16 October 2026: 9 human visits, 1 signup, 4 practised',
    )
  })

  it('singularises one human visit and reads plural at zero', () => {
    const one = buildDailyDigestEmail({ ...input, traffic: { ...input.traffic, yesterday: window(5, 1, 0, 0, 1) } })
    expect(one.subject).toContain('1 human visit,')
    const none = buildDailyDigestEmail({ ...input, traffic: { ...input.traffic, yesterday: window(5, 1, 0, 0, 0) } })
    expect(none.subject).toContain('0 human visits,')
    expect(one.subject).toContain('0 signups')
  })

  it('falls back to engaged visits while no human signal has ever been recorded', () => {
    // Before the event shipped there is nothing to count, and "0 human visits" would be a false report.
    const { subject } = buildDailyDigestEmail({ ...input, traffic: { ...input.traffic, humanSince: null } })
    expect(subject).toBe('Mathsense daily — 16 October 2026: 12 engaged visits, 1 signup, 4 practised')
  })

  it('keeps engaged visits in the body when the subject leads with human ones', () => {
    expect(buildDailyDigestEmail(input).text).toContain('Engaged visits: 12')
  })

  it('warns when the analytics cap was reached, and only then', () => {
    expect(buildDailyDigestEmail(input).text).not.toContain('daily limit on analytics')
    const { text, html } = buildDailyDigestEmail({ ...input, analyticsCapped: true })
    expect(text).toContain('daily limit on analytics was reached')
    expect(html).toContain('daily limit on analytics was reached')
  })

  it('lists error pages by route, and says nothing when there were none', () => {
    expect(buildDailyDigestEmail(input).text.toLowerCase()).not.toContain('error pages')
    const day = Date.UTC(2026, 11, 28)
    const shown = (path: string, kind: string, extra = {}, hour = 1) => ({
      event: 'error_page_shown', path, session_id: 's', properties: { kind, ...extra },
      created_at: new Date(day + hour * 3_600_000).toISOString(),
    })
    const errorPages = summariseErrorPages([
      shown('/mark', 'load'), shown('/practice', 'crash'), shown('/practice', 'load'), shown('/practice', 'load'),
      shown('/<b>x</b>', 'crash'), shown('/skills', 'crash', { internal: true }), shown('/skills', 'crash', {}, 25),
    ], day, day + 86_400_000)
    const { text } = buildDailyDigestEmail({ ...input, errorPages })
    expect(text).toContain('/practice: 1 crash, 2 could not load')
    expect(text).toContain('/mark: 1 could not load')
    expect(text).toContain('unknown page: 1 crash')
    expect(text).not.toContain('<b>')
    expect(text).not.toContain('/skills')
  })

  it('lists what the security policy would have blocked, and says nothing when there is nothing', () => {
    expect(buildDailyDigestEmail(input).text.toLowerCase()).not.toContain('security policy')
    const line = { directive: 'img-src', blocked: 'https://pics.example', page: '/practice', count: 3 }
    const { text } = buildDailyDigestEmail({ ...input, cspReports: Array.from({ length: 10 }, () => line) })
    expect(text).toContain('img-src: https://pics.example on /practice (3×)')
    expect(text).toContain('…and 2 more')
  })

  describe('human visits line', () => {
    it('shows the day, the 7-day average and the previous week', () => {
      const { text } = buildDailyDigestEmail(input)
      expect(text).toContain('Human visits: 9 (7-day avg 10, previous 7 days 0)')
    })

    it('says when recording began while that date is inside the window, so zeros are not read as a collapse', () => {
      const { text } = buildDailyDigestEmail(input)   // humanSince 2026-10-12 is after dataFrom 2026-10-03
      expect(text).toContain('recorded since 2026-10-12, earlier days read 0')
    })

    it('drops that note once recording predates the window', () => {
      const { text } = buildDailyDigestEmail({ ...input, traffic: { ...input.traffic, humanSince: '2026-09-01' } })
      expect(text).toContain('Human visits: 9')
      expect(text).not.toContain('recorded since')
    })

    it('says plainly when nothing has been recorded yet', () => {
      const { text } = buildDailyDigestEmail({ ...input, traffic: { ...input.traffic, humanSince: null } })
      expect(text).toContain('Human visits: none recorded yet')
    })

    it('explains the figure in the footnote', () => {
      expect(buildDailyDigestEmail(input).text).toContain('Human = a visit with a real click')
    })
  })

  it('gives each figure its 7-day context and the previous week to compare against', () => {
    const { text } = buildDailyDigestEmail(input)
    expect(text).toContain('Visits: 41 (7-day avg 42, previous 7 days 150)')
    expect(text).toContain('Engaged visits: 12 (7-day avg 12, previous 7 days 30)')
    expect(text).toContain('Ad-tagged visits: 1 (last 7 days: 7)')
    expect(text).toContain('Yesterday: 1 · last 7 days: 3 · previous 7 days: 12')
  })

  it('reports new and returning students separately', () => {
    const { text } = buildDailyDigestEmail(input)
    expect(text).toContain('Practised yesterday: 4 (1 new, 3 returning)')
    expect(text).toContain('Practised in the last 7 days: 9 (6 new, 3 returning)')
    expect(text).toContain('Total students: 131')
  })

  it('lists paid access by id prefix only, with how long since each last practised', () => {
    const { text, html } = buildDailyDigestEmail(input)
    expect(text).toContain('2 active · exam passes held: 3')
    expect(text).toContain('6aa3a9e1 — last practised 2 days ago')
    expect(text).toContain('bf08febf — no practice recorded')
    expect(text).not.toContain('6aa3a9e1-4aa7')
    expect(html).not.toContain('b457-4087')
  })

  it('says so when more payers exist than are listed, and when nobody is paying', () => {
    expect(buildDailyDigestEmail({ ...input, paidCount: 14 }).text).toContain('…and 12 more')
    const none = buildDailyDigestEmail({ ...input, paidCount: 0, paid: [] }).text
    expect(none).toContain('0 active · exam passes held: 3')
    expect(none).not.toContain('…and')
  })

  it('phrases the day-count correctly at 0 and 1 days', () => {
    const { text } = buildDailyDigestEmail({
      ...input,
      paidCount: 2,
      paid: [{ id: 'aaaaaaaa-x', daysSincePractised: 0 }, { id: 'bbbbbbbb-x', daysSincePractised: 1 }],
    })
    expect(text).toContain('aaaaaaaa — practised today')
    expect(text).toContain('bbbbbbbb — last practised 1 day ago')
  })

  it('never prints NaN or undefined on an all-zero day', () => {
    const z = window(0, 0, 0, 0)
    const zero: DailyDigestInput = {
      ...input,
      traffic: { yesterday: z, last7: z, prev7: z, humanSince: null, dataFrom: '2026-10-03' },
      students: { yesterday: { practised: 0, newlyStarted: 0, returning: 0 }, last7: { practised: 0, newlyStarted: 0, returning: 0 } },
      totalStudents: 0, paidCount: 0, paid: [],
    }
    const { subject, text, html } = buildDailyDigestEmail(zero)
    for (const s of [subject, text, html]) {
      expect(s).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it('explains what “engaged” means', () => {
    const text = buildDailyDigestEmail(input).text
    expect(text).toContain('Engaged = a visit where someone clicked or answered something, or looked at more than one page')
    expect(text).toContain('loading a page does not count')
    expect(text).toContain('Your own /admin pages are left out')
  })
})
