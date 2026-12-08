/**
 * Server-side helpers for the tutor plan's Stripe webhook branches
 * (docs/audit/36, B4.4). Pure, so they can be tested without Stripe.
 */

const DAY = 24 * 60 * 60 * 1000

/**
 * When the subscription's current paid period ends, as an ISO string.
 *
 * Stripe moved `current_period_end` from the Subscription onto its items in
 * API 2025-03-31; read both. If neither is there, fall back to 31 days from
 * now: the first `invoice.payment_succeeded` overwrites it with the real date,
 * and `customer.subscription.deleted` clears it, so the fallback can only ever
 * be briefly generous, never take cover away.
 *
 * Why the checkout branch needs a date at all: Stripe does not promise the
 * order of `checkout.session.completed` and the first
 * `invoice.payment_succeeded`. If the invoice arrives first, the renewal
 * handler finds no teacher with that subscription id yet and writes nothing,
 * so without a date here the tutor's students would wait a month for cover.
 */
export function periodEndOf(subscription: unknown, now: Date = new Date()): string {
  const sub = (subscription ?? {}) as {
    current_period_end?: number
    items?: { data?: Array<{ current_period_end?: number }> }
  }
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end
  if (typeof end === 'number' && end > 0) return new Date(end * 1000).toISOString()
  return new Date(now.getTime() + 31 * DAY).toISOString()
}

/** A Stripe id field that may be a bare id or an expanded object. */
export function stripeId(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && typeof (value as { id?: unknown }).id === 'string') {
    return (value as { id: string }).id
  }
  return null
}
