/**
 * What someone sees when a payment route fails unexpectedly.
 *
 * Never the caught error's own message: Stripe's quote price ids, customer ids
 * and part of the API key, and ours name environment variables. The routes log
 * the real error, so nothing is lost.
 */
export const CHECKOUT_FAILED =
  'We couldn’t open the payment page, so you haven’t been charged. Please try again in a few minutes.'
export const PORTAL_FAILED =
  'We couldn’t open your billing page. Please try again in a few minutes, or email hello@mathsense.net.'
export const PAY_LINK_FAILED =
  'We couldn’t create a link. Please try again in a few minutes.'
