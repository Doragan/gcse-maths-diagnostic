import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Opens a Stripe Customer Billing Portal session so a subscriber can update
// their card, view invoices or cancel. Callers with no stripe_customer_id get
// a 400 — there is no Stripe customer to open a portal for.
//
// The customer id is NO LONGER a proxy for "has a subscription": one-off exam
// passes now record one too, so that they can be traced back to Stripe. The UI
// gates the "Manage subscription" link on stripe_subscription_id instead. This
// route deliberately still accepts any customer, so a subscriber who has
// cancelled can reach their invoices.
//
// NOTE: the portal must be enabled once per mode in Stripe → Settings → Billing
// → Customer portal. If it isn't, Stripe throws a configuration error here.
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }
    const token = authHeader.replace('Bearer ', '')

    // Verify the caller with their own token via the anon client.
    const authClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
    const { data: { user }, error: userError } = await authClient.auth.getUser(token)
    if (userError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Look up the Stripe customer with the service role so the result is
    // independent of client-facing column privileges / RLS.
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    )
    // A user is a student or a teacher. Teachers can hold the tutor plan
    // (docs/audit/36), so look on both tables and send each back to their
    // own dashboard.
    const { data: student } = await adminClient
      .from('students')
      .select('stripe_customer_id')
      .eq('id', user.id)
      .maybeSingle()

    let customerId: string | null = student?.stripe_customer_id ?? null
    let returnPath = '/student/dashboard'
    if (!student) {
      const { data: teacher } = await adminClient
        .from('teachers')
        .select('stripe_customer_id')
        .eq('id', user.id)
        .maybeSingle()
      customerId = teacher?.stripe_customer_id ?? null
      returnPath = '/dashboard'
    }

    if (!customerId) {
      return NextResponse.json({ error: 'No subscription to manage' }, { status: 400 })
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${process.env.NEXT_PUBLIC_SITE_URL}${returnPath}`,
    })

    return NextResponse.json({ url: session.url })
  } catch (err: unknown) {
    console.error('Billing portal error:', err)
    const message = err instanceof Error ? err.message : 'Unexpected error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
