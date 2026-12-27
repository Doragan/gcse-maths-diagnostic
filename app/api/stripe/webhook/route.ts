import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { STUDENT_EXAM_PASS_UNTIL } from '../../../../lib/examPass'
import { TUTOR_PLAN } from '../../../../lib/tutorPlan'
import { periodEndOf, stripeId } from '../../../../lib/tutorBilling'
import { settleSubscriptions, alertDuplicateSubscription, type Settled } from '../../../../lib/duplicateSubscription'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Season-pass expiry cut-off for the NON-recurring teacher pass. Fixed
// end-of-season date, not a rolling window — named here so it isn't a magic
// string buried in the handler. ⚠ UPDATE EACH EXAM SEASON (or set the env
// override). The student exam-pass equivalent lives in lib/examPass.ts,
// shared with the count of passes held so the two can't drift apart.
const TEACHER_PASS_UNTIL = process.env.STRIPE_TEACHER_PASS_UNTIL ?? '2026-12-31T23:59:59Z'

export async function POST(req: Request) {
  const body = await req.text()
  const signature = req.headers.get('stripe-signature')!

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    )
  } catch (err) {
    // Anyone can reach this, so the reason goes to the log and not the reply.
    console.error('[stripe webhook] rejected:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Webhook signature could not be verified' }, { status: 400 })
  }

  const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )

  // ── Idempotency ─────────────────────────────────────────────────────────────
  // Stripe re-delivers events, and we deliberately ask it to (a failed write
  // below returns 500 → Stripe retries). Skip an event we've already fully
  // processed. The event id is recorded ONLY after success (at the end), so a
  // failed-then-retried event is reprocessed correctly. Degrades gracefully if
  // the `stripe_events` table isn't applied yet — we log and process anyway
  // rather than drop a real payment event.
  const seen = await adminClient.from('stripe_events').select('id').eq('id', event.id).maybeSingle()
  if (seen.data) {
    return NextResponse.json({ received: true, duplicate: true })
  }
  if (seen.error) {
    console.warn(`[stripe webhook] idempotency check unavailable (${seen.error.code ?? '?'}) — processing without dedupe`)
  }

  /**
   * Record a conversion for the usage report. BEST-EFFORT ONLY — deliberately
   * not wrapped in applyOrFail, and its failure is swallowed.
   *
   * `students` has `subscription_tier` and `paid_until` but no `paid_at`, and
   * `stripe_events` is an idempotency ledger holding only (id, processed_at),
   * so nothing currently records WHEN a student converted. This makes that
   * answerable from here on; it cannot backfill the existing subscribers.
   *
   * Analytics must never be able to fail a payment: an error here would turn a
   * successful entitlement grant into a 500, and Stripe would retry a webhook
   * whose real work already succeeded. The idempotency check upstream means a
   * retry cannot double-count this either.
   */
  async function recordConversion(studentId: string, plan: string) {
    const { error } = await adminClient.from('analytics_events').insert({
      event: 'subscription_started',
      path: '/stripe/webhook',
      session_id: event.id,          // Stripe's event id: stable, and not a student's
      properties: { student_id: studentId, plan },
    })
    if (error) console.warn(`[stripe webhook] conversion event not recorded: ${error.message}`)
  }

  /**
   * The tutor plan's events (docs/audit/36 §5). Best-effort, exactly like
   * recordConversion: analytics must never fail a payment. Kept apart from
   * `subscription_started`, which the usage report reads as a STUDENT
   * conversion.
   */
  async function recordEvent(name: string, properties: Record<string, string>) {
    const { error } = await adminClient.from('analytics_events').insert({
      event: name,
      path: '/stripe/webhook',
      session_id: event.id,
      properties,
    })
    if (error) console.warn(`[stripe webhook] ${name} event not recorded: ${error.message}`)
  }

  // Run a Supabase write and turn a DB failure into a 500 so Stripe RETRIES
  // (instead of the old behaviour: swallow the error, return 200, and leave a
  // paying customer with no access). Returns a 500 response on failure, else null.
  async function applyOrFail(
    label: string,
    run: () => PromiseLike<{ error: { message: string } | null }>,
  ): Promise<NextResponse | null> {
    const { error } = await run()
    if (error) {
      console.error(`[stripe webhook] ${label} failed:`, error.message)
      return NextResponse.json({ error: `${label}: ${error.message}` }, { status: 500 })
    }
    return null
  }

  /**
   * Two checkouts can both be paid (a student's and a parent's, or two tabs).
   * Keep one subscription and cancel the other BEFORE the row is written; see
   * lib/duplicateSubscription.ts for the order. Returns a 500 for Stripe to
   * retry when it cannot tell.
   */
  async function settle(
    table: 'students' | 'teachers', accountId: string, newId: string,
  ): Promise<{ settled: Settled; existingId: string | null } | NextResponse> {
    const { data: current, error: readError } = await adminClient
      .from(table)
      .select('stripe_subscription_id')
      .eq('id', accountId)
      .maybeSingle()
    if (readError) {
      console.error(`[stripe webhook] ${table} lookup failed:`, readError.message)
      return NextResponse.json({ error: `${table} lookup: ${readError.message}` }, { status: 500 })
    }
    const existingId: string | null = current?.stripe_subscription_id ?? null
    try {
      return { settled: await settleSubscriptions(stripe, existingId, newId), existingId }
    } catch (err) {
      console.error('[stripe webhook] duplicate subscription check failed:', err)
      return NextResponse.json({ error: 'Could not check for a duplicate subscription' }, { status: 500 })
    }
  }

  /** Email the owner if settle() cancelled anything. Call after the row is written. */
  async function reportSettled(
    account: 'student' | 'tutor', accountId: string, newId: string,
    { settled, existingId }: { settled: Settled; existingId: string | null },
  ) {
    if (!settled.cancelled) return
    const refundLikely = settled.keep === 'existing'
    await alertDuplicateSubscription({
      account, accountId,
      kept: refundLikely ? existingId! : newId,
      cancelled: settled.cancelled,
      refundLikely,
    })
  }

  // ── One-off and subscription initial checkout ──────────────────────────────
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const teacherId = session.metadata?.teacher_id
    const studentId = session.metadata?.student_id
    const plan      = session.metadata?.plan

    if (teacherId && plan === TUTOR_PLAN.id) {
      // The tutor plan (docs/audit/36): a monthly subscription covering up to
      // TUTOR_PLAN.coveredSeats of the teacher's students. paid_until is set
      // here as well as on renewal, because Stripe may deliver the first
      // invoice before this event (see lib/tutorBilling.ts).
      const subscriptionId = stripeId(session.subscription)
      const customerId = stripeId(session.customer)

      const result = subscriptionId ? await settle('teachers', teacherId, subscriptionId) : null
      if (result instanceof NextResponse) return result

      if (result?.settled.keep !== 'existing') {
        let subscription: unknown = null
        if (subscriptionId) {
          try {
            subscription = await stripe.subscriptions.retrieve(subscriptionId)
          } catch (err) {
            console.warn('[stripe webhook] tutor subscription lookup failed, using fallback period end:', err)
          }
        }
        const fail = await applyOrFail('tutor plan start', () =>
          adminClient.from('teachers').update({
            paid_until: periodEndOf(subscription),
            covered_seats: TUTOR_PLAN.coveredSeats,
            ...(subscriptionId ? { stripe_subscription_id: subscriptionId } : {}),
            ...(customerId ? { stripe_customer_id: customerId } : {}),
          }).eq('id', teacherId))
        if (fail) return fail
        await recordEvent('tutor_conversion', { teacher_id: teacherId, plan })
      }
      if (subscriptionId && result) await reportSettled('tutor', teacherId, subscriptionId, result)

    } else if (teacherId) {
      // The retired fixed-date teacher pass, left exactly as it was for any
      // old session still in flight. Its covered_seats stays null: uncapped.
      const fail = await applyOrFail('teacher pass grant', () =>
        adminClient.from('teachers').update({ paid_until: TEACHER_PASS_UNTIL }).eq('id', teacherId))
      if (fail) return fail

    } else if (studentId && plan) {
      if (plan === 'monthly' || plan === 'annual') {
        const newId = stripeId(session.subscription)
        if (!newId) {
          console.error(`[stripe webhook] ${event.id}: subscription checkout with no subscription id`)
          return NextResponse.json({ error: 'No subscription on the session' }, { status: 500 })
        }

        const result = await settle('students', studentId, newId)
        if (result instanceof NextResponse) return result

        if (result.settled.keep === 'new') {
          // Set paid_until here as well as on renewal. Stripe may deliver the
          // first invoice before this event, when no row holds the id yet, and
          // the student would then look unpaid while the checkout, rightly,
          // refused to sell them another. If the lookup fails, leave the date
          // to the invoice, as before.
          let paidUntil: string | null = null
          try {
            paidUntil = periodEndOf(await stripe.subscriptions.retrieve(newId))
          } catch (err) {
            console.warn('[stripe webhook] student subscription lookup failed, leaving paid_until to the invoice:', err)
          }
          const fail = await applyOrFail('student subscription init', () =>
            adminClient.from('students').update({
              subscription_tier: 'paid',
              stripe_customer_id: session.customer as string,
              stripe_subscription_id: newId,
              ...(paidUntil ? { paid_until: paidUntil } : {}),
            }).eq('id', studentId))
          if (fail) return fail
          await recordConversion(studentId, plan)
        }
        await reportSettled('student', studentId, newId, result)
      } else {
        // One-off payment (exam season pass — fixed expiry, no renewal).
        //
        // The customer id is stored even though there is nothing to renew: it
        // is the only link from a student row back to Stripe, without which an
        // exam-pass buyer cannot be looked up, refunded against, or told apart
        // from an account someone granted by hand. There is no subscription id
        // because a one-off payment creates no subscription.
        //
        // Written only when present, so a session that somehow arrives without
        // a Customer cannot null out a value already on the row.
        const customerId = typeof session.customer === 'string' ? session.customer : null
        const fail = await applyOrFail('student exam pass grant', () =>
          adminClient.from('students').update({
            subscription_tier: 'paid',
            paid_until: STUDENT_EXAM_PASS_UNTIL,
            ...(customerId ? { stripe_customer_id: customerId } : {}),
          }).eq('id', studentId))
        if (fail) return fail
        await recordConversion(studentId, plan)
      }
    }
  }

  // ── Monthly / annual renewal ───────────────────────────────────────────────
  if (event.type === 'invoice.payment_succeeded') {
    // `subscription` was removed from the Invoice type in Stripe SDK v17 / API 2024-09-30.
    // Cast via `any` so the code compiles against both old and new SDK versions.
    // At runtime Stripe still sends the field (or its newer equivalent).
    const invoice = event.data.object as any
    const subscriptionId: string | undefined =
      (typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription?.id)
      ?? invoice.parent?.subscription_details?.subscription   // API 2024-09-30+ path
    if (!subscriptionId) return NextResponse.json({ received: true })

    // Use Stripe's billing period end as the paid_until date
    const periodEnd = invoice.lines?.data?.[0]?.period?.end
    const paidUntil = periodEnd
      ? new Date(periodEnd * 1000).toISOString()
      : (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toISOString() })()

    const fail = await applyOrFail('subscription renewal', () =>
      adminClient.from('students').update({ paid_until: paidUntil }).eq('stripe_subscription_id', subscriptionId))
    if (fail) return fail

    // A subscription id belongs to a student or a tutor, never both, so one of
    // these two updates matches nothing. Both run: cheaper than a lookup first.
    const tutorFail = await applyOrFail('tutor plan renewal', () =>
      adminClient.from('teachers').update({ paid_until: paidUntil }).eq('stripe_subscription_id', subscriptionId))
    if (tutorFail) return tutorFail
  }

  // ── Cancellation ───────────────────────────────────────────────────────────
  if (event.type === 'customer.subscription.deleted') {
    const subscription = event.data.object as Stripe.Subscription
    const fail = await applyOrFail('subscription cancel', () =>
      adminClient.from('students').update({
        subscription_tier: 'free',
        paid_until: null,
        stripe_subscription_id: null,
      }).eq('stripe_subscription_id', subscription.id))
    if (fail) return fail

    // The tutor plan ends: the students fall back to the free tier and keep
    // everything they did. covered_seats is left as it was; with paid_until
    // null it grants nothing. The customer id stays, so a returning tutor
    // keeps one Stripe customer.
    const { data: ended, error: tutorError } = await adminClient
      .from('teachers')
      .update({ paid_until: null, stripe_subscription_id: null })
      .eq('stripe_subscription_id', subscription.id)
      .select('id')
    if (tutorError) {
      console.error('[stripe webhook] tutor plan cancel failed:', tutorError.message)
      return NextResponse.json({ error: `tutor plan cancel: ${tutorError.message}` }, { status: 500 })
    }
    for (const t of (ended ?? []) as { id: string }[]) {
      await recordEvent('tutor_cancelled', { teacher_id: t.id })
    }
  }

  // ── Mark processed (best-effort; missing table is non-fatal) ────────────────
  const recorded = await adminClient.from('stripe_events').insert({ id: event.id })
  if (recorded.error && recorded.error.code !== '23505') {
    console.warn(`[stripe webhook] could not record event ${event.id} (${recorded.error.code ?? '?'})`)
  }

  return NextResponse.json({ received: true })
}
