import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { TUTOR_PLAN } from '../../../../lib/tutorPlan'
import { liveSubscriptionStatus } from '../../../../lib/duplicateSubscription'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// ─────────────────────────────────────────────────────────────────────────────
// The tutor plan checkout (docs/audit/36, B4.3): £4.99 a month, subscription
// mode. The webhook's `tutor_monthly` branch stores the Stripe ids and the
// seat count on the teacher; renewal keeps `paid_until` current.
//
// The retired £10 pass route, /api/stripe/checkout, stays a 410.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }
    const token = authHeader.replace('Bearer ', '')

    const authClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
    const { data: { user }, error: userError } = await authClient.auth.getUser(token)
    if (userError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    )
    const { data: teacher } = await admin
      .from('teachers')
      .select('id, stripe_customer_id, stripe_subscription_id')
      .eq('id', user.id)
      .maybeSingle()

    if (!teacher) {
      return NextResponse.json({ error: 'Only a teacher account can buy the tutor plan.' }, { status: 403 })
    }

    // Don't sell it twice (B6). A live subscription is managed in the portal.
    // Asks Stripe rather than reading paid_until, which passes when a payment
    // fails although Stripe is still retrying the card.
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
    const status = await liveSubscriptionStatus(stripe, teacher.stripe_subscription_id)
    if (status) {
      return NextResponse.json({
        error: status === 'active' || status === 'trialing'
          ? 'You already have the tutor plan.'
          : 'You already have the tutor plan, but its last payment didn’t go through. Update the card and it will carry on.',
        code: 'ALREADY_SUBSCRIBED',
      }, { status: 409 })
    }

    const priceId = process.env.STRIPE_TUTOR_MONTHLY_PRICE_ID
    if (!priceId) {
      console.error('[tutor checkout] STRIPE_TUTOR_MONTHLY_PRICE_ID is not set')
      return NextResponse.json({ error: 'The tutor plan is not available yet.' }, { status: 503 })
    }

    const metadata = { teacher_id: user.id, plan: TUTOR_PLAN.id }
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      // A tutor who cancelled and comes back keeps one Stripe customer, so
      // their invoices stay in one place.
      ...(teacher.stripe_customer_id
        ? { customer: teacher.stripe_customer_id }
        : { customer_email: user.email }),
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard?tutor=started`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard`,
      metadata,
      subscription_data: { metadata },
    })

    return NextResponse.json({ url: session.url })
  } catch (err: unknown) {
    console.error('Tutor checkout error:', err)
    const message = err instanceof Error ? err.message : 'Unexpected error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
