/**
 * The one-off student exam pass — server-only facts about it.
 *
 * Was lib/founderSeats.ts. The founder price (£4.99 for the first 100) was
 * retired on 2026-12-08 (docs/audit/36, B7) with 3 seats sold; the pass is now
 * £9.99 for everyone. The three founder holders keep their passes to the same
 * date: nothing here or in the webhook revokes `paid_until`.
 *
 * What survives is the expiry the webhook grants, and the count of passes
 * held, which the daily digest reports.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Fixed end-of-season expiry the webhook grants for the one-off student exam
 * pass. Single source of truth, imported by app/api/stripe/webhook/route.ts, so
 * the grant and the count of it below can never drift apart.
 * ⚠ UPDATE EACH EXAM SEASON (or set the env override).
 */
export const STUDENT_EXAM_PASS_UNTIL = process.env.STRIPE_EXAM_PASS_UNTIL ?? '2027-07-31T23:59:59Z'

/**
 * How many students hold an in-date exam pass, or null if the count failed.
 *
 * A pass is inferred, not stored:
 *
 *   subscription_tier = 'paid'  AND  paid_until = STUDENT_EXAM_PASS_UNTIL  AND
 *   stripe_subscription_id IS NULL
 *
 * Matching the EXACT expiry (not just "paid_until IS NOT NULL") is deliberate:
 * only the webhook's exam-pass branch writes that value, so hand-granted test
 * accounts with some other paid_until are not counted. (Production had two such
 * accounts inflating the founder-seat count before this filter.) The null
 * subscription id excludes monthly and annual subscribers.
 *
 * ⚠ Requires a service-role client (bypasses RLS) — call only from the server.
 */
export async function examPassesHeld(admin: SupabaseClient): Promise<number | null> {
  const { count, error } = await admin
    .from('students')
    .select('id', { count: 'exact', head: true })
    .eq('subscription_tier', 'paid')
    .eq('paid_until', STUDENT_EXAM_PASS_UNTIL)
    .is('stripe_subscription_id', null)

  if (error) {
    console.warn(`[examPass] count unavailable (${error.code ?? '?'})`)
    return null
  }
  return count ?? 0
}
