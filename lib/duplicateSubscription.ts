import { isMissingFromStripe, isTerminalStatus, subscriptionToCancel } from './subscriptionCancel'
import { sendTransactionalEmail } from './email/brevo'
import { alertRecipient } from './email/teacherSignupNotify'

/**
 * One account, one subscription. Server-only.
 *
 * Used by every checkout (student, parent and tutor) before selling, and by the
 * Stripe webhook afterwards.
 *
 * ── Why ask Stripe rather than read `paid_until` ────────────────────────────
 * When a renewal payment fails, `paid_until` passes and the account looks
 * unpaid, but Stripe keeps the subscription and goes on retrying the card. Sell
 * another at that point and both can charge. Only Stripe knows whether a
 * subscription can still take money.
 */

/** The parts of the Stripe client used here, so tests need no Stripe account. */
export type SubscriptionApi = {
  subscriptions: {
    retrieve(id: string): Promise<{ status: string }>
    cancel(id: string): Promise<unknown>
  }
}

/**
 * The status of the stored subscription if it can still charge, else null.
 *
 * Throws if Stripe cannot answer. Callers must not read that as "none": a
 * checkout refused for a minute is recoverable, a second charge is not.
 */
export async function liveSubscriptionStatus(
  stripe: SubscriptionApi,
  subscriptionId: string | null | undefined,
): Promise<string | null> {
  const id = subscriptionToCancel({ stripe_subscription_id: subscriptionId })
  if (!id) return null
  try {
    const { status } = await stripe.subscriptions.retrieve(id)
    return isTerminalStatus(status) ? null : status || 'unknown'
  } catch (err) {
    if (isMissingFromStripe(err)) return null
    throw err
  }
}

/** Which subscription the account's row should point at after a checkout. */
export type Settled =
  /** No other live subscription. The ordinary case. */
  | { keep: 'new'; cancelled: null }
  /** The old one had stopped paying, so the new one replaces it. */
  | { keep: 'new'; cancelled: string }
  /** The old one is paid up, so the new one was cancelled. A refund may be due. */
  | { keep: 'existing'; cancelled: string }

/**
 * A subscription checkout has completed: make sure only one subscription lives.
 *
 * The checkouts already refuse a second sale, but two checkout pages can be open
 * at once (a student's and a parent's, or two tabs) and both can be paid. The
 * webhook used to overwrite the stored id, leaving the first subscription
 * charging with nothing in our database pointing at it.
 *
 * Call BEFORE writing the new id to the row, and let a throw become a 500 so
 * Stripe retries. Cancelling first is what makes a retry safe: the second run
 * finds the loser already ended and reaches the same answer.
 */
export async function settleSubscriptions(
  stripe: SubscriptionApi,
  existingId: string | null | undefined,
  newId: string,
): Promise<Settled> {
  const existing = subscriptionToCancel({ stripe_subscription_id: existingId })
  if (!existing || existing === newId) return { keep: 'new', cancelled: null }

  const status = await liveSubscriptionStatus(stripe, existing)
  if (!status) return { keep: 'new', cancelled: null }

  if (status === 'active' || status === 'trialing') {
    if (await liveSubscriptionStatus(stripe, newId)) await stripe.subscriptions.cancel(newId)
    return { keep: 'existing', cancelled: newId }
  }
  await stripe.subscriptions.cancel(existing)
  return { keep: 'new', cancelled: existing }
}

/**
 * Tell the owner a duplicate was stopped. Refunds are a human decision, and
 * nobody would otherwise know one was due.
 *
 * Carries ids only: no name and no address. Never throws, because the webhook's
 * real work is already done by the time this runs.
 */
export async function alertDuplicateSubscription(
  { account, accountId, kept, cancelled, refundLikely }:
  { account: 'student' | 'tutor'; accountId: string; kept: string; cancelled: string; refundLikely: boolean },
): Promise<void> {
  console.error(
    `[duplicate subscription] ${account} ${accountId}: kept ${kept}, cancelled ${cancelled}`
    + (refundLikely ? '. REFUND LIKELY DUE' : ''),
  )
  try {
    const result = await sendTransactionalEmail({
      to: alertRecipient(),
      subject: refundLikely
        ? '[Mathsense] Second subscription cancelled: refund needed'
        : '[Mathsense] Old unpaid subscription replaced',
      text: [
        refundLikely
          ? `A second subscription was bought for a ${account} who already had one. It has been cancelled, so it will not renew, but its first payment was taken. Please refund it in Stripe.`
          : `A ${account} whose old subscription had stopped paying has started a new one. The old one has been cancelled. There is normally nothing to refund.`,
        '',
        `Cancelled: ${cancelled}`,
        `Kept:      ${kept}`,
        `${account === 'tutor' ? 'Tutor:  ' : 'Student:'}   ${accountId}`,
        '',
        'Search Stripe for the cancelled subscription id to find the payment.',
      ].join('\n'),
    })
    if (!result.ok) console.error(`[duplicate subscription] alert not sent: ${result.reason}`)
  } catch (err) {
    console.error('[duplicate subscription] alert failed:', err instanceof Error ? err.message : err)
  }
}
