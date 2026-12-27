import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'

const SECRET = 'Invalid API Key provided: sk_live_abc123. No such customer: cus_999'

vi.mock('stripe', () => ({
  default: class {
    subscriptions = { retrieve: async () => { throw new Error(SECRET) } }
    checkout = { sessions: { create: async () => { throw new Error(SECRET) } } }
    billingPortal = { sessions: { create: async () => { throw new Error(SECRET) } } }
    webhooks = { constructEvent: () => { throw new Error(SECRET) } }
  },
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => {
    const row = { data: { id: 'u1', stripe_customer_id: 'cus_999' }, error: null }
    const q = { select: () => q, eq: () => q, single: async () => row, maybeSingle: async () => row }
    return { auth: { getUser: async () => ({ data: { user: { id: 'u1', email: 'a@example.com' } }, error: null }) }, from: () => q }
  },
}))
vi.mock('./classGrant', () => ({ fetchClassGrant: async () => false }))
vi.mock('./parentPay', () => ({
  verifyPayToken: () => ({ studentId: 'u1' }),
  signPayToken: () => { throw new Error(SECRET) },
}))

import { POST as parentCheckout } from '../app/api/parent-pay/checkout/route'
import { POST as parentLink } from '../app/api/parent-pay/link/route'
import { POST as portal } from '../app/api/stripe/portal/route'
import { POST as studentCheckout } from '../app/api/stripe/student-checkout/route'
import { POST as tutorCheckout } from '../app/api/stripe/tutor-checkout/route'
import { POST as webhook } from '../app/api/stripe/webhook/route'
import { CHECKOUT_FAILED, PAY_LINK_FAILED, PORTAL_FAILED } from './paymentErrors'
import { founderAddress } from './email/founderAddress'

const request = () => new Request('https://x.test', {
  method: 'POST',
  headers: { Authorization: 'Bearer t', 'stripe-signature': 's' },
  body: JSON.stringify({ plan: 'monthly', token: 't' }),
})

describe('payment routes keep the real error to themselves', () => {
  beforeEach(() => { vi.stubEnv('STRIPE_TUTOR_MONTHLY_PRICE_ID', 'price_1') })
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

  it.each([
    ['parent checkout', parentCheckout, 500, CHECKOUT_FAILED],
    ['parent link', parentLink, 500, PAY_LINK_FAILED],
    ['billing portal', portal, 500, PORTAL_FAILED],
    ['student checkout', studentCheckout, 500, CHECKOUT_FAILED],
    ['tutor checkout', tutorCheckout, 500, CHECKOUT_FAILED],
    ['webhook', webhook, 400, 'Webhook signature could not be verified'],
  ])('%s', async (_name, post, status, message) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await post(request())
    expect(res.status).toBe(status)
    expect(await res.json()).toEqual({ error: message })
    // …and still reaches the log, where it is needed.
    expect(log.mock.calls.flat().map(String).join(' ')).toContain('sk_live_abc123')
  })
})

describe('founderAddress', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('prefers the alert setting, then the reports one, then the public address', () => {
    vi.stubEnv('FOUNDER_ALERT_EMAIL', 'alerts@example.com')
    vi.stubEnv('REPORT_NOTIFY_EMAIL', 'reports@example.com')
    expect(founderAddress()).toBe('alerts@example.com')
    vi.stubEnv('FOUNDER_ALERT_EMAIL', '')
    expect(founderAddress()).toBe('reports@example.com')
    vi.stubEnv('REPORT_NOTIFY_EMAIL', '')
    expect(founderAddress()).toBe('hello@mathsense.net')
  })

  it('no personal address is written into the site’s code, which is public', () => {
    const found = ['app', 'lib', 'components'].flatMap(dir =>
      readdirSync(dir, { recursive: true, encoding: 'utf8' })
        .filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
        .filter(f => /@(gmail|googlemail|hotmail|outlook|icloud|yahoo)\./i.test(readFileSync(`${dir}/${f}`, 'utf8'))))
    expect(found).toEqual([])
  })
})
