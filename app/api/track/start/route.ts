import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { isPaidStudent } from '../../../../lib/entitlements'
import { fetchClassGrant } from '../../../../lib/classGrant'
import { skillsById } from '../../../../lib/skills/skillGraph'
import { FREE_NEW_STOPS_PER_DAY, londonDay, resolveStopStart } from '../../../../lib/track/dailyPace'

// ─────────────────────────────────────────────────────────────────────────────
// The daily pace on the learning track (docs/audit/35, D7) — server-side gate.
//
// Free students start FREE_NEW_STOPS_PER_DAY new stops a London day; paid and
// school-covered students have no limit. The count lives in track_stop_starts,
// which only the service role may write, so a student cannot reset it.
//
//   GET  ?skill=<id> — peek: may they practise this stop, and how many left.
//          (no skill)— how many new stops are left today, for the track page.
//   POST {skill}     — the first answer at a stop: record its start. 402 when
//                      the day's free starts are spent.
//
// Mirrors app/api/exam/quota: authenticate the JWT with the anon client (no
// RLS bypass), then read and write under the service role.
// ─────────────────────────────────────────────────────────────────────────────

async function authedStudent(req: Request) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return { error: 'Not authenticated' as const, status: 401 }
  const token = authHeader.replace('Bearer ', '')

  const authClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  )
  const { data: { user }, error } = await authClient.auth.getUser(token)
  if (error || !user) return { error: 'Not authenticated' as const, status: 401 }

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )
  const { data: student, error: sErr } = await admin
    .from('students')
    .select('subscription_tier, paid_until')
    .eq('id', user.id)
    .single()
  if (sErr || !student) return { error: 'Student not found' as const, status: 404 }

  // Read the class arm HERE, not only in the browser: this route is the gate.
  // The student_has_class_grant() RPC answers false under the service role
  // (auth.uid() is null), so read the tables directly (lib/classGrant.ts).
  const activeClassMembership = await fetchClassGrant(admin, user.id)
  return { userId: user.id, admin, isPaid: isPaidStudent({ ...student, activeClassMembership }) }
}

/** Counted starts the student has made today. */
async function countedToday(admin: SupabaseClient, userId: string, today: string) {
  const { count, error } = await admin
    .from('track_stop_starts')
    .select('skill_id', { count: 'exact', head: true })
    .eq('student_id', userId)
    .eq('london_day', today)
    .eq('counted', true)
  if (error) throw new Error(`track_stop_starts count failed: ${error.message}`)
  return count ?? 0
}

/** Everything resolveStopStart needs about one student and one skill. */
async function factsFor(admin: SupabaseClient, userId: string, skill: string, isPaid: boolean, today: string) {
  const [started, answers, counted] = await Promise.all([
    admin.from('track_stop_starts').select('skill_id').eq('student_id', userId).eq('skill_id', skill).limit(1),
    admin.from('practice_attempts').select('id').eq('student_id', userId).contains('skill_ids', [skill]).limit(1),
    countedToday(admin, userId, today),
  ])
  if (started.error) throw new Error(`track_stop_starts read failed: ${started.error.message}`)
  if (answers.error) throw new Error(`practice_attempts read failed: ${answers.error.message}`)
  return {
    alreadyStarted: (started.data ?? []).length > 0,
    hasAnswers: (answers.data ?? []).length > 0,
    countedToday: counted,
    isPaid,
  }
}

function skillFrom(value: unknown): string | null {
  return typeof value === 'string' && skillsById[value] ? value : null
}

export async function GET(req: Request) {
  try {
    const ctx = await authedStudent(req)
    if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
    const today = londonDay(new Date())
    const raw = new URL(req.url).searchParams.get('skill')

    if (raw === null) {
      const remaining = ctx.isPaid ? null : Math.max(0, FREE_NEW_STOPS_PER_DAY - await countedToday(ctx.admin, ctx.userId, today))
      return NextResponse.json({ isPaid: ctx.isPaid, remaining, limit: FREE_NEW_STOPS_PER_DAY })
    }

    const skill = skillFrom(raw)
    if (!skill) return NextResponse.json({ error: 'Unknown skill' }, { status: 400 })
    const facts = await factsFor(ctx.admin, ctx.userId, skill, ctx.isPaid, today)
    const d = resolveStopStart(facts)
    return NextResponse.json({
      isPaid: ctx.isPaid, allowed: d.allowed, remaining: d.remaining,
      started: facts.alreadyStarted, wouldCount: d.counted, limit: FREE_NEW_STOPS_PER_DAY,
    })
  } catch (err) {
    console.error('track start GET error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await authedStudent(req)
    if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
    const body = await req.json().catch(() => null) as { skill?: unknown } | null
    const skill = skillFrom(body?.skill)
    if (!skill) return NextResponse.json({ error: 'Unknown skill' }, { status: 400 })

    const now = new Date()
    const today = londonDay(now)
    const d = resolveStopStart(await factsFor(ctx.admin, ctx.userId, skill, ctx.isPaid, today))

    if (!d.allowed) {
      return NextResponse.json(
        { allowed: false, code: 'LIMIT_REACHED', remaining: 0, isPaid: ctx.isPaid },
        { status: 402 },
      )
    }

    // Read-then-write, not atomic: a deliberate race of several tabs buys a
    // free student a stop or two over the day's three. The primary key keeps
    // each skill to one row whatever happens (ignoreDuplicates = ON CONFLICT
    // DO NOTHING), so the worst case is bounded and never corrupts the record.
    if (d.record) {
      const { error } = await ctx.admin
        .from('track_stop_starts')
        .upsert(
          { student_id: ctx.userId, skill_id: skill, started_at: now.toISOString(), london_day: today, counted: d.counted },
          { onConflict: 'student_id,skill_id', ignoreDuplicates: true },
        )
      if (error) {
        console.error('track start insert failed:', error.message)
        return NextResponse.json({ error: 'Could not record the start' }, { status: 500 })
      }
    }

    const remaining = d.remaining === null ? null : d.remaining - (d.counted ? 1 : 0)
    return NextResponse.json({ allowed: true, recorded: d.record, counted: d.counted, remaining, isPaid: ctx.isPaid })
  } catch (err) {
    console.error('track start POST error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
