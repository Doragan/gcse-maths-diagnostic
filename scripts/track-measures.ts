import './env'
import { createClient } from '@supabase/supabase-js'
import type { DigestEvent } from '../lib/email/dailyDigest'
import { DEMO_SEED_PATTERN, demoSeedStudentIds } from '../lib/demoSeed'
import {
  dayTwoReturnByWeek, nextStopByWeek, share, stopsByWeek, visitorEvents, weeksBetween,
  type Answer, type Signup, type StopStart,
} from '../lib/track/measures'

// ─────────────────────────────────────────────────────────────────────────────
// The learning track's weekly figures (docs/audit/35, §5; increment 3).
//
//   npx tsx scripts/track-measures.ts [--since=YYYY-MM-DD] [--exclude=<student id>,…]
//
// Prints three tables by week (Monday to Sunday, UTC): day-2 return by signup
// week, "next stop" followed, and stops started per active student. The rules
// live in lib/track/measures.ts; this file only reads.
//
// Read-only. Aggregates only: no names, no emails, and no student ids printed.
// Seeded demo students are always left out (lib/demoSeed). --exclude leaves out
// your own accounts too; pass their ids on the command line rather than writing
// them here.
// ─────────────────────────────────────────────────────────────────────────────

/** "Next stop" (#355) and the track page with the daily pace (#356) both went live on 5 December 2026. */
const TRACK_LIVE = '2026-12-05'
/** Default start: eight weeks before the track, so there is a before to compare with. */
const DEFAULT_SINCE = '2026-10-05'
const EVENTS = [
  'next_stop_shown', 'next_stop_click', 'next_stop_track_click',
  'track_stop_started', 'track_pace_blocked',
]
const PAGE_SIZE = 1000

const arg = (name: string) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1]
const since = arg('since') ?? DEFAULT_SINCE
if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error(`--since wants YYYY-MM-DD, not ${since}`)
const excluded = new Set((arg('exclude') ?? '').split(',').map(s => s.trim()).filter(Boolean))

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
})

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>

/** Every row of a query, page by page; order by something unique per row. */
async function fetchAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) break
  }
  return rows
}

async function main() {
  const nowMs = Date.now()
  const sinceIso = `${since}T00:00:00Z`
  const weeks = weeksBetween(Date.parse(sinceIso), nowMs)
  const seeded = await demoSeedStudentIds(db)
  const real = (id: string) => !seeded.has(id) && !excluded.has(id)

  const students = await fetchAll<{ id: string; created_at: string }>((from, to) =>
    db.from('students').select('id, created_at')
      .not('display_name', 'ilike', DEMO_SEED_PATTERN)
      .gte('created_at', sinceIso)
      .order('id').range(from, to))
  const signups: Signup[] = students.filter(s => real(s.id)).map(s => ({ id: s.id, createdAt: s.created_at }))

  const attempts = await fetchAll<{ student_id: string; attempted_at: string }>((from, to) =>
    db.from('practice_attempts').select('student_id, attempted_at')
      .neq('kind', 'placement')
      .gte('attempted_at', sinceIso)
      .order('id').range(from, to))
  const answers: Answer[] = attempts.filter(a => real(a.student_id)).map(a => ({ studentId: a.student_id, at: a.attempted_at }))

  const startRows = await fetchAll<{ student_id: string; skill_id: string; started_at: string; counted: boolean }>((from, to) =>
    db.from('track_stop_starts').select('student_id, skill_id, started_at, counted')
      .gte('started_at', sinceIso)
      .order('student_id').order('skill_id').range(from, to))
  const starts: StopStart[] = startRows.filter(s => real(s.student_id))
    .map(s => ({ studentId: s.student_id, startedAt: s.started_at, counted: s.counted }))

  const select = 'id, event, path, session_id, properties, created_at'
  const trackEvents = await fetchAll<DigestEvent & { id: number }>((from, to) =>
    db.from('analytics_events').select(select).in('event', EVENTS).gte('created_at', sinceIso)
      .order('id').range(from, to))
  // The admin-session rule needs every event on an /admin page, not only ours.
  const adminEvents = await fetchAll<DigestEvent & { id: number }>((from, to) =>
    db.from('analytics_events').select(select).like('path', '/admin%').gte('created_at', sinceIso)
      .order('id').range(from, to))
  const events = visitorEvents([...trackEvents, ...adminEvents])

  const liveWeek = weeks.find(w => w <= TRACK_LIVE && TRACK_LIVE < addDays(w, 7))
  const mark = (w: string) => (w === liveWeek ? ' ← track live (5 Dec)' : '')
  const thisWeek = weeks.at(-1)
  const partial = (w: string) => (w === thisWeek ? ' (so far)' : '')
  /** Before the live week the thing measured did not exist: say so rather than print a zero. */
  const notLive = (w: string) => liveWeek !== undefined && w < liveWeek

  console.log(`# Learning track measures, ${since} to ${new Date(nowMs).toISOString().slice(0, 16)}Z`)
  console.log(`Weeks are Monday to Sunday, UTC. Demo-seed students left out${excluded.size ? `, and ${excluded.size} excluded account(s)` : ''}.\n`)

  console.log('## 1. Day-2 return, by signup week')
  console.log('Students at least 7 days old; "returned" = practice on 2+ distinct UTC days; share of signups.\n')
  console.log('| week | signups | answered | returned |')
  console.log('|---|---|---|---|')
  const cohorts = dayTwoReturnByWeek(signups, answers, weeks, nowMs)
  for (const r of cohorts) {
    const note = r.complete ? '' : ' (not all a week old yet)'
    console.log(`| ${r.week}${mark(r.week)} | ${r.signups}${note} | ${r.answered} | ${share(r.returned, r.signups)} |`)
  }
  // The weekly cohorts are a handful each, so the comparison is pooled. The week
  // the track went live is in neither pool: its signups saw it for part of it.
  const pool = (rows: typeof cohorts) => rows.reduce(
    (t, r) => ({ signups: t.signups + r.signups, returned: t.returned + r.returned, weeks: t.weeks + 1 }),
    { signups: 0, returned: 0, weeks: 0 })
  const before = pool(cohorts.filter(r => liveWeek !== undefined && r.week < liveWeek && r.complete))
  const after = pool(cohorts.filter(r => liveWeek !== undefined && r.week > liveWeek && r.complete))
  console.log(`
Pooled, complete weeks only, the live week left out: before the track ${share(before.returned, before.signups)} over ${before.weeks} weeks; since ${share(after.returned, after.signups)} over ${after.weeks} weeks.`)

  console.log('\n## 2. "Next stop" followed, by the week the card was first seen')
  console.log('Visits (one browser tab), not events.\n')
  console.log('| week | visits shown | followed it | opened the track |')
  console.log('|---|---|---|---|')
  for (const r of nextStopByWeek(events, weeks)) {
    if (notLive(r.week)) { console.log(`| ${r.week} | not live | | |`); continue }
    console.log(`| ${r.week}${mark(r.week)}${partial(r.week)} | ${r.shown} | ${share(r.clicked, r.shown)} | ${share(r.openedTrack, r.shown)} |`)
  }

  console.log('\n## 3. Stops started')
  console.log('Signed-in starts (track_stop_starts) against students who practised that week; visitors\' starts from events.\n')
  console.log('| week | active students | stops started | per active student | of which counted (free) | visitor starts | visits told "used up today" |')
  console.log('|---|---|---|---|---|---|---|')
  for (const r of stopsByWeek(starts, answers, events, weeks)) {
    if (notLive(r.week)) { console.log(`| ${r.week} | ${r.activeStudents} | not live | | | | |`); continue }
    const per = r.activeStudents === 0 ? '–' : (r.started / r.activeStudents).toFixed(2)
    console.log(`| ${r.week}${mark(r.week)}${partial(r.week)} | ${r.activeStudents} | ${r.started} | ${per} | ${r.counted} | ${r.visitorStarted} | ${r.paceBlocked} |`)
  }

  console.log('\nRead changes over weeks, not days, and say how few students are behind each figure (doc 35, §5).')
}

function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
