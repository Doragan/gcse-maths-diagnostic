import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { CHECKOUT_FAILED } from '../../../../lib/paymentErrors'
import { priceIdFor, isSubscriptionPlan, toPlan } from '../../../../lib/stripePlans'
import { fetchClassGrant } from '../../../../lib/classGrant'
import { isPaidStudent } from '../../../../lib/entitlements'
import { liveSubscriptionStatus } from '../../../../lib/duplicateSubscription'

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const token = authHeader.replace('Bearer ', '')
    const plan = toPlan((await req.json()).plan)

    if (!plan) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    const { data: { user }, error: userError } = await supabase.auth.getUser(token)
    if (userError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Don't sell a plan to a student a class already covers (docs/audit/36,
    // B6): their tutor's plan, or a school grant. The upgrade page hides the
    // buttons; this is the backstop for a stale page.
    const grantClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    )
    if (await fetchClassGrant(grantClient, user.id)) {
      return NextResponse.json(
        { error: 'A class you are in already covers the full plan, so there is nothing to buy.', code: 'COVERED_BY_CLASS' },
        { status: 409 },
      )
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

    // Never sell to someone who is already paying. A failed read stops the sale:
    // not knowing is not the same as "no subscription".
    const { data: student, error: studentError } = await grantClient
      .from('students')
      .select('subscription_tier, paid_until, stripe_subscription_id')
      .eq('id', user.id)
      .maybeSingle()
    if (studentError) throw new Error('Could not check your account. Please try again.')

    // Covers the exam pass as well as another subscription: a renewal would
    // overwrite the pass's end date, and cancelling would clear it.
    const status = await liveSubscriptionStatus(stripe, student?.stripe_subscription_id)
    if (status) {
      return NextResponse.json({
        error: status === 'active' || status === 'trialing'
          ? 'You already have a subscription, so we haven’t charged you. To change plan, cancel it first. You can buy the new plan once it ends.'
          : 'You already have a subscription, but its last payment didn’t go through. Update the card and it will carry on.',
        code: 'ALREADY_SUBSCRIBED',
      }, { status: 409 })
    }
    if (student && isPaidStudent(student)) {
      return NextResponse.json(
        { error: 'You already have the full plan, so there is nothing to buy.', code: 'ALREADY_PAID' },
        { status: 409 },
      )
    }

    const isSubscription = isSubscriptionPlan(plan)

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{ price: priceIdFor(plan), quantity: 1 }],
      mode: isSubscription ? 'subscription' : 'payment',
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/student/dashboard?upgraded=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/student/upgrade`,
      customer_email: user.email,
      metadata: {
        student_id: user.id,
        plan,
      },
      ...(isSubscription
        ? {
            subscription_data: {
              metadata: { student_id: user.id, plan },
            },
          }
        : {
            // One-off (exam pass). Subscription mode always creates a Customer;
            // payment mode defaults to `if_required`, which with only
            // customer_email set means NO Customer is created at all — so the
            // webhook had nothing to store and an exam-pass buyer could not be
            // linked back to Stripe from the app afterwards.
            //
            // Only valid in payment mode: sending it alongside a subscription
            // is an error from Stripe, hence the branch rather than a spread.
            customer_creation: 'always' as const,
          }),
    })

    return NextResponse.json({ url: session.url })

  } catch (err) {
    console.error('Student checkout error:', err)
    return NextResponse.json({ error: CHECKOUT_FAILED }, { status: 500 })
  }
}
