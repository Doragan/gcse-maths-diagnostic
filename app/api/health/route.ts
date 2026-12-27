import { createClient } from '@supabase/supabase-js'

/**
 * Whether the site can reach its database, for .github/workflows/uptime.yml.
 * Reads as a visitor would, and says nothing about what went wrong.
 */
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } },
    )
    const { data, error } = await supabase
      .from('questions').select('id').eq('is_published', true).limit(1)
      .abortSignal(AbortSignal.timeout(8000))
    if (error) throw new Error(error.message)
    if (!data?.length) throw new Error('no published questions')
    // Cached briefly, so calling this over and over does not reach the database.
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'public, s-maxage=60' } })
  } catch (err) {
    console.error('[health] database check failed:', err)
    return Response.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
