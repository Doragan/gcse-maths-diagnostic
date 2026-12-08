import { describe, it, expect } from 'vitest'

// stripePlans reads price ids from env at module load, so set them BEFORE the
// (dynamic) import — a static import would be hoisted above these assignments.
describe('priceIdFor', () => {
  it('charges each plan its one price, with no founder price for the exam pass', async () => {
    process.env.STRIPE_STUDENT_MONTHLY_PRICE_ID = 'price_monthly'
    process.env.STRIPE_STUDENT_ANNUAL_PRICE_ID = 'price_annual'
    process.env.STRIPE_STUDENT_EXAM_PRICE_ID = 'price_exam_standard'
    process.env.STRIPE_STUDENT_EXAM_FOUNDER_PRICE_ID = 'price_exam_founder'
    const { priceIdFor } = await import('./stripePlans')

    // Set to prove it is ignored: a stale env var must not undercut the pass.
    expect(priceIdFor('exam')).toBe('price_exam_standard')
    expect(priceIdFor('monthly')).toBe('price_monthly')
    expect(priceIdFor('annual')).toBe('price_annual')
  })
})
