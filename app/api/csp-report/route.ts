import { createClient } from '@supabase/supabase-js'
import { CSP_EVENT, CSP_PATH, parseCspReport } from '../../../lib/csp'

/**
 * Where browsers send what the content security policy would have blocked
 * (lib/csp.ts). Stores the rule, the blocked site and the page's route pattern:
 * no full address, IP address or browser details.
 *
 * Written with the PUBLIC key on purpose, not the service role: this route is
 * open to anyone, and the public key's writes are capped by the database
 * (supabase/migrations/20261227_analytics_write_cap.sql). One session id per
 * rule gives each its own 1,000 a day, so a noisy one cannot hide the others.
 */
const MAX_BODY = 64 * 1024

export async function POST(req: Request) {
  const done = () => new Response(null, { status: 204 })
  try {
    if (Number(req.headers.get('content-length')) > MAX_BODY) return done()
    const body = await req.text()
    if (body.length > MAX_BODY) return done()

    const report = parseCspReport(JSON.parse(body), req.headers.get('host') ?? '')
    if (!report) return done()

    // Only the live site is worth recording. Vercel adds its own toolbar to
    // previews, which the policy would report on every page.
    if (process.env.VERCEL_ENV !== 'production') {
      console.warn('[csp-report]', JSON.stringify(report))
      return done()
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } },
    )
    const { error } = await supabase.from('analytics_events').insert({
      event: CSP_EVENT,
      path: CSP_PATH,
      session_id: `csp:${report.directive}`,
      properties: report,
    })
    if (error) console.error('[csp-report] not saved:', error.message)
  } catch {
    // Malformed: nothing to record, and nobody to tell.
  }
  return done()
}
