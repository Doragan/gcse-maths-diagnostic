/**
 * The tutor plan (docs/audit/36) — the one place its terms live.
 *
 * Every page that prints the price or the seat count reads it from here, and
 * the webhook writes `covered_seats` from here, so a page and what the tutor
 * actually gets cannot disagree. The Stripe price id is server-only and lives
 * with the checkout route (STRIPE_TUTOR_MONTHLY_PRICE_ID).
 *
 * The offer (B1): every teacher tool is free; the £4.99 gives up to 12 of the
 * tutor's students the full student plan, through arm (b) of the class grant.
 */

export const TUTOR_PLAN = {
  /** Written to Stripe metadata as `plan`; the webhook branches on it. */
  id: 'tutor_monthly',
  price: '£4.99',
  period: 'month',
  /** Students covered, ranked by when they joined (lib/tutorCover.ts). */
  coveredSeats: 12,
} as const

export type TutorPlanId = typeof TUTOR_PLAN.id

/** "£4.99 a month for up to 12 of your students". */
export function tutorOfferLine(): string {
  return `${TUTOR_PLAN.price} a ${TUTOR_PLAN.period} for up to ${TUTOR_PLAN.coveredSeats} of your students`
}

/**
 * What the tutor's dashboard shows about their plan. Computed by
 * /api/tutor/plan from the teacher row and lib/tutorCover.ts.
 *
 *  - 'none'       nothing in date: offer the plan.
 *  - 'subscribed' the monthly plan: show "8 of 12 covered" and Manage billing.
 *  - 'legacy'     an in-date pass with no subscription (the old fixed-date
 *                 pass, or seats granted by hand): show the count, no billing.
 */
export type TutorPlanStatus =
  | { state: 'none' }
  | {
      state: 'subscribed' | 'legacy'
      paidUntil: string
      /** null = uncapped. */
      seats: number | null
      students: number
      covered: number
      /** Display names past the cap, in join order. */
      uncoveredNames: string[]
    }

/** "8 of 12 covered", "14 students, 12 covered", "All 3 covered". */
export function coverSummary(s: { seats: number | null; students: number; covered: number }): string {
  if (s.seats === null) return s.students === 1 ? 'Your 1 student is covered' : `All ${s.students} of your students are covered`
  if (s.students > s.seats) return `${s.students} students, ${s.covered} covered`
  return `${s.covered} of ${s.seats} places used`
}
