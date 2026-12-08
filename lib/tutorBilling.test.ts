import { describe, it, expect } from 'vitest'
import { periodEndOf, stripeId } from './tutorBilling'

const NOW = new Date('2026-12-08T12:00:00Z')
const JAN_8 = Date.UTC(2027, 0, 8, 12) / 1000

describe('periodEndOf', () => {
  it('reads current_period_end on the subscription (older API versions)', () => {
    expect(periodEndOf({ current_period_end: JAN_8 }, NOW)).toBe('2027-01-08T12:00:00.000Z')
  })

  it('reads it from the first item (API 2025-03-31 and later)', () => {
    expect(periodEndOf({ items: { data: [{ current_period_end: JAN_8 }] } }, NOW)).toBe('2027-01-08T12:00:00.000Z')
  })

  it('falls back to 31 days from now when Stripe gives no date', () => {
    expect(periodEndOf(null, NOW)).toBe('2027-01-08T12:00:00.000Z')
    expect(periodEndOf({}, NOW)).toBe('2027-01-08T12:00:00.000Z')
  })
})

describe('stripeId', () => {
  it('takes a bare id or an expanded object, and nothing else', () => {
    expect(stripeId('sub_1')).toBe('sub_1')
    expect(stripeId({ id: 'cus_1' })).toBe('cus_1')
    expect(stripeId(null)).toBeNull()
    expect(stripeId({})).toBeNull()
  })
})
