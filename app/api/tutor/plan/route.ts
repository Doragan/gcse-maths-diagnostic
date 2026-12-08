import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { coverFor, type MembershipRow } from '../../../../lib/tutorCover'
import type { TutorPlanStatus } from '../../../../lib/tutorPlan'

export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// The signed-in teacher's tutor plan, for their dashboard (docs/audit/36, B5):
// whether they have one, and how many of their students it covers.
//
// Server-side so the count uses the same rank as the grant itself
// (lib/tutorCover.ts) and reads covered_seats with the service role. It returns
// only the teacher's own students, and of those only the display names of the
// ones past the cap, which the teacher already sees on this dashboard.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: Request) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }
  const authClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
  const { data: { user } } = await authClient.auth.getUser(authHeader.replace('Bearer ', ''))
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )

  const { data: teacher, error } = await admin
    .from('teachers')
    .select('paid_until, covered_seats, stripe_subscription_id')
    .eq('id', user.id)
    .maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not load the plan' }, { status: 500 })
  if (!teacher) return NextResponse.json({ error: 'Not a teacher' }, { status: 403 })

  const inDate = !!teacher.paid_until && Date.parse(teacher.paid_until) > Date.now()
  if (!inDate) return NextResponse.json({ state: 'none' } satisfies TutorPlanStatus)

  const { data: classes } = await admin.from('classes').select('id').eq('teacher_id', user.id)
  const classIds = (classes ?? []).map((c: { id: string }) => c.id)
  const { data: members } = classIds.length
    ? await admin
        .from('class_memberships')
        .select('student_id, joined_at')
        .in('class_id', classIds)
        .eq('status', 'active')
    : { data: [] }

  const seats: number | null = teacher.covered_seats ?? null
  const cover = coverFor((members ?? []) as MembershipRow[], seats)

  let uncoveredNames: string[] = []
  if (cover.uncovered.length > 0) {
    const { data: names } = await admin
      .from('students')
      .select('id, display_name')
      .in('id', cover.uncovered)
    const byId = new Map((names ?? []).map((n: { id: string; display_name: string }) => [n.id, n.display_name]))
    uncoveredNames = cover.uncovered.map(id => byId.get(id) ?? 'A student')
  }

  const status: TutorPlanStatus = {
    state: teacher.stripe_subscription_id ? 'subscribed' : 'legacy',
    paidUntil: teacher.paid_until,
    seats,
    students: cover.ranked.length,
    covered: cover.covered.size,
    uncoveredNames,
  }
  return NextResponse.json(status)
}
