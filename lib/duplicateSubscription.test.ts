import { beforeEach, describe, expect, it, vi } from 'vitest'

// A stand-in Stripe that keeps state: subscriptions have a status, cancelling
// changes it, and every checkout session created is recorded.
const fake = vi.hoisted(() => ({
  subs: {} as Record<string, string>,
  sessions: [] as { mode: string }[],
  down: false,
  event: null as unknown,
}))
vi.mock('stripe', () => ({
  default: class {
    subscriptions = {
      retrieve: async (id: string) => {
        if (fake.down) throw Object.assign(new Error('stripe down'), { statusCode: 500 })
        if (!(id in fake.subs)) throw Object.assign(new Error('gone'), { code: 'resource_missing' })
        return { status: fake.subs[id], current_period_end: 1893456000 }
      },
      cancel: async (id: string) => { fake.subs[id] = 'canceled' },
    }
    checkout = { sessions: { create: async (o: { mode: string }) => { fake.sessions.push(o); return { url: 'https://stripe.test/pay' } } } }
    webhooks = { constructEvent: () => fake.event }
  },
}))

type Student = { id: string; subscription_tier: string; paid_until: string | null; stripe_subscription_id: string | null }
const db = vi.hoisted(() => ({ student: null as Student | null, events: [] as string[], readFails: false, writeFails: false }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 's1', email: 's@x.uk' } }, error: null }) },
    from(table: string) {
      const match: [string, unknown][] = []
      let update: Partial<Student> | null = null
      const hit = () => table === 'students' && !!db.student && match.every(([k, v]) => db.student![k as keyof Student] === v)
      const read = async () => db.readFails && table === 'students'
        ? { data: null, error: { message: 'db down' } }
        : { data: hit() ? { ...db.student } : null, error: null }
      const q = {
        select: () => q,
        eq(k: string, v: unknown) { match.push([k, v]); return q },
        update(v: Partial<Student>) { update = v; return q },
        insert: async (row: { event?: string }) => { if (row.event) db.events.push(row.event); return { error: null } },
        maybeSingle: read,
        single: read,
        then(done: (v: unknown) => void) {
          if (update && db.writeFails) return done({ data: null, error: { message: 'db down' } })
          if (update && hit()) Object.assign(db.student!, update)
          done({ data: [], error: null })
        },
      }
      return q
    },
  }),
}))
vi.mock('./classGrant', () => ({ fetchClassGrant: async () => false }))
vi.mock('./parentPay', () => ({ verifyPayToken: () => ({ studentId: 's1' }) }))
const mail = vi.hoisted(() => ({ sent: [] as { subject: string; text: string }[], throws: false }))
vi.mock('./email/brevo', () => ({
  isEmailConfigured: () => true,
  sendTransactionalEmail: async (m: { subject: string; text: string }) => {
    if (mail.throws) throw new Error('mail down')
    mail.sent.push(m)
    return { ok: true, messageId: null }
  },
}))

import { POST as studentCheckout } from '../app/api/stripe/student-checkout/route'
import { POST as parentCheckout } from '../app/api/parent-pay/checkout/route'
import { POST as webhook } from '../app/api/stripe/webhook/route'

const FUTURE = '2099-01-01T00:00:00Z'
const PAST = '2020-01-01T00:00:00Z'
const student = (over: Partial<Student> = {}) => {
  db.student = { id: 's1', subscription_tier: 'free', paid_until: null, stripe_subscription_id: null, ...over }
}
const request = (body: unknown) => new Request('http://localhost/x', {
  method: 'POST', headers: { Authorization: 'Bearer t', 'stripe-signature': 'x' }, body: JSON.stringify(body),
})
const read = async (r: Response) => ({ status: r.status, json: await r.json() })
const buy = async (plan = 'monthly') => read(await studentCheckout(request({ plan })))
const parentBuy = async (plan = 'monthly') => read(await parentCheckout(request({ token: 't', plan })))
const completed = async (subscription: string | null) => {
  fake.event = {
    id: 'evt_1', type: 'checkout.session.completed',
    data: { object: { metadata: { student_id: 's1', plan: 'monthly' }, customer: 'cus_1', subscription } },
  }
  return read(await webhook(request({})))
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  Object.assign(fake, { subs: {}, sessions: [], down: false })
  Object.assign(db, { events: [], readFails: false, writeFails: false })
  Object.assign(mail, { sent: [], throws: false })
  student()
})

describe('student checkout', () => {
  it('sells to a student with no subscription', async () => {
    expect((await buy()).json.url).toBeTruthy()
    expect(fake.sessions).toHaveLength(1)
  })

  it('refuses every plan while a subscription is active', async () => {
    student({ subscription_tier: 'paid', paid_until: FUTURE, stripe_subscription_id: 'old' })
    fake.subs.old = 'active'
    for (const plan of ['monthly', 'annual', 'exam']) {
      expect(await buy(plan)).toMatchObject({ status: 409, json: { code: 'ALREADY_SUBSCRIBED' } })
    }
    expect(fake.sessions).toHaveLength(0)
  })

  it('refuses while Stripe is still retrying a failed card, though access has lapsed', async () => {
    student({ subscription_tier: 'paid', paid_until: PAST, stripe_subscription_id: 'old' })
    fake.subs.old = 'past_due'
    const { status, json } = await buy()
    expect(status).toBe(409)
    expect(json.error).toContain('last payment')
  })

  it('refuses a student who holds an exam pass', async () => {
    student({ subscription_tier: 'paid', paid_until: FUTURE })
    expect(await buy()).toMatchObject({ status: 409, json: { code: 'ALREADY_PAID' } })
  })

  it('lets a former subscriber come back', async () => {
    student({ subscription_tier: 'paid', paid_until: PAST, stripe_subscription_id: 'old' })
    fake.subs.old = 'canceled'
    expect((await buy()).status).toBe(200)
    student({ stripe_subscription_id: 'not_in_stripe' })
    expect((await buy()).status).toBe(200)
  })

  it('does not sell when it cannot tell', async () => {
    student({ stripe_subscription_id: 'old' })
    fake.down = true
    expect((await buy()).status).toBe(500)
    fake.down = false
    db.readFails = true
    expect((await buy()).status).toBe(500)
    expect(fake.sessions).toHaveLength(0)
  })
})

describe('parent checkout', () => {
  it('sells normally, and refuses while a failed payment is being retried', async () => {
    expect((await parentBuy()).status).toBe(200)
    student({ subscription_tier: 'paid', paid_until: PAST, stripe_subscription_id: 'old' })
    fake.subs.old = 'past_due'
    expect(await parentBuy()).toMatchObject({ status: 409, json: { code: 'ALREADY_SUBSCRIBED' } })
    expect(fake.sessions).toHaveLength(1)
  })
})

describe('webhook: a subscription checkout completes', () => {
  it('starts a first subscription with an end date and no alert', async () => {
    fake.subs.new = 'active'
    expect((await completed('new')).status).toBe(200)
    expect(db.student).toMatchObject({
      subscription_tier: 'paid', stripe_subscription_id: 'new', paid_until: '2030-01-01T00:00:00.000Z',
    })
    expect(db.events).toEqual(['subscription_started'])
    expect(mail.sent).toHaveLength(0)
  })

  it('is unchanged when the same subscription is delivered twice', async () => {
    fake.subs.new = 'active'
    await completed('new')
    await completed('new')
    expect(fake.subs.new).toBe('active')
    expect(mail.sent).toHaveLength(0)
  })

  it('cancels a second subscription, keeps the first, and asks for a refund', async () => {
    student({ subscription_tier: 'paid', paid_until: FUTURE, stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'active', new: 'active' })
    expect((await completed('new')).status).toBe(200)
    expect(fake.subs).toEqual({ old: 'active', new: 'canceled' })
    expect(db.student).toMatchObject({ stripe_subscription_id: 'old', paid_until: FUTURE })
    expect(db.events).toEqual([])
    expect(mail.sent[0].subject).toContain('refund')
    expect(mail.sent[0].text).toMatch(/Cancelled: new\nKept: {6}old/)
    expect(mail.sent[0].text).not.toContain('@')
  })

  it('replaces an old subscription that had stopped paying', async () => {
    student({ subscription_tier: 'paid', paid_until: PAST, stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'past_due', new: 'active' })
    await completed('new')
    expect(fake.subs).toEqual({ old: 'canceled', new: 'active' })
    expect(db.student!.stripe_subscription_id).toBe('new')
    expect(mail.sent[0].subject).not.toContain('refund')
  })

  it('still cancels the old one when the first attempt fails half way', async () => {
    student({ stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'past_due', new: 'active' })
    db.writeFails = true
    expect((await completed('new')).status).toBe(500)
    db.writeFails = false
    expect((await completed('new')).status).toBe(200)
    expect(fake.subs).toEqual({ old: 'canceled', new: 'active' })
    expect(db.student!.stripe_subscription_id).toBe('new')
  })

  it('asks Stripe to retry, changing nothing, when it cannot tell', async () => {
    student({ stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'active', new: 'active' })
    fake.down = true
    expect((await completed('new')).status).toBe(500)
    fake.down = false
    db.readFails = true
    expect((await completed('new')).status).toBe(500)
    expect((await completed(null)).status).toBe(500)
    expect(db.student!.stripe_subscription_id).toBe('old')
    expect(fake.subs).toEqual({ old: 'active', new: 'active' })
  })

  it('still grants a first subscription if only the end-date lookup fails', async () => {
    fake.down = true
    expect((await completed('new')).status).toBe(200)
    expect(db.student).toMatchObject({ stripe_subscription_id: 'new', paid_until: null })
  })

  it('does not fail the webhook when the alert cannot be sent', async () => {
    student({ stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'active', new: 'active' })
    mail.throws = true
    expect((await completed('new')).status).toBe(200)
  })
})
