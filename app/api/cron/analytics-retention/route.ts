import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { analyticsCutoff } from '../../../../lib/analyticsRetention'

/**
 * Daily: delete usage statistics older than six months, and class invitations
 * past their expiry date, which is 180 days after they were made.
 *
 * Everything in analytics_events goes, including feedback, question reports and
 * payment events: those are the rows that name people. Accepted invitations go
 * too. The pupil stays in the class; only the address the teacher typed is lost.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('[analytics-retention] CRON_SECRET not set — refusing to run')
    return NextResponse.json({ error: 'Not configured' }, { status: 503 })
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )
  const now = Date.now()

  const [events, invitations] = await Promise.all([
    admin.from('analytics_events').delete({ count: 'exact' }).lt('created_at', analyticsCutoff(now)),
    admin.from('class_invitations').delete({ count: 'exact' }).lt('expires_at', new Date(now).toISOString()),
  ])
  if (events.error) console.error('[analytics-retention] events not deleted:', events.error.message)
  if (invitations.error) console.error('[analytics-retention] invitations not deleted:', invitations.error.message)

  const report = { events: events.count ?? 0, invitations: invitations.count ?? 0 }
  console.log('[analytics-retention] deleted', JSON.stringify(report))
  return NextResponse.json(report, { status: events.error || invitations.error ? 500 : 200 })
}
