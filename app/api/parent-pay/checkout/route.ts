import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { CHECKOUT_FAILED } from '../../../../lib/paymentErrors'
import { verifyPayToken } from '../../../../lib/parentPay'
import { isPaidStudent } from '../../../../lib/entitlements'
import { fetchClassGrant } from '../../../../lib/classGrant'
import { liveSubscriptionStatus } from '../../../../lib/duplicateSubscription'
import { priceIdFor, isSubscriptionPlan, toPlan } from '../../../../lib/stripePlans'

/**
 * Public: create a Stripe Checkout Session a parent can complete for a student.
 * The student is resolved from the signed token (not from any login), and the
 * resulting session carries `metadata.student_id` so the existing webhook grants
 * access to the right account — no webhook change needed.
 *
 * Single-use-once-paid: we refuse to create a session for a student who already
 * has active premium, so a shared link stops charging after the first payment
 * lands (and the token also hard-expires after 30 days).
 */
export async function POST(req: Request) {
  try {
    const { token, plan: rawPlan } = await req.json()
    const verified = verifyPayToken(token)
    if (!verified) {
      return NextResponse.json({ error: 'This link is no longer valid.' }, { status: 400 })
    }
    const plan = toPlan(rawPlan)
    if (!plan) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })
    }
    const studentId = verified.studentId

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    )
    const { data: student } = await admin
      .from('students')
      .select('subscription_tier, paid_until, stripe_subscription_id')
      .eq('id', studentId)
      .single()

    if (!student) {
      return NextResponse.json({ error: 'This link is no longer valid.' }, { status: 400 })
    }
    // Guard: don't charge an already-subscribed student (makes the link inert
    // once the first payment succeeds).
    //
    // The class arm counts here too. If the student's school has paid for them,
    // taking a parent's money for the same access is the worst error available
    // in this route, and it is the parent — who cannot see any of this — who
    // would be out of pocket. Erring towards not charging.
    if (isPaidStudent({
      subscription_tier: student.subscription_tier,
      paid_until: student.paid_until,
      activeClassMembership: await fetchClassGrant(admin, studentId),
    })) {
      return NextResponse.json({ alreadyPaid: true })
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

    // Not paid up, but a subscription can still exist: Stripe keeps retrying a
    // failed card, so selling another here could charge twice.
    if (await liveSubscriptionStatus(stripe, student.stripe_subscription_id)) {
      return NextResponse.json({
        error: 'This account already has a subscription whose last payment didn’t go through, so we haven’t charged you. '
          + 'The card can be updated from “Manage subscription” on the student’s dashboard.',
        code: 'ALREADY_SUBSCRIBED',
      }, { status: 409 })
    }
    const isSubscription = isSubscriptionPlan(plan)

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{ price: priceIdFor(plan), quantity: 1 }],
      mode: isSubscription ? 'subscription' : 'payment',
      // Return the PARENT to the pay page; Stripe collects the parent's email.
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/pay/${token}?paid=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/pay/${token}`,
      // Grant is keyed on student_id — same metadata the webhook already reads.
      metadata: { student_id: studentId, plan, payer: 'parent' },
      ...(isSubscription && {
        subscription_data: { metadata: { student_id: studentId, plan, payer: 'parent' } },
      }),
    })

    return NextResponse.json({ url: session.url })
  } catch (err) {
    console.error('Parent-pay checkout error:', err)
    return NextResponse.json({ error: CHECKOUT_FAILED }, { status: 500 })
  }
}
