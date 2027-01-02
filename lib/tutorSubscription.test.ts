import { beforeEach, describe, expect, it, vi } from 'vitest'

// The tutor plan's money paths: deleting the account, buying, and two
// checkouts paid at once. Students are covered in duplicateSubscription.test.ts;
// deletion is tested for both here because it is one route.
const fake = vi.hoisted(() => ({
  subs: {} as Record<string, string>,
  sessions: [] as unknown[],
  log: [] as string[],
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
      cancel: async (id: string) => { fake.subs[id] = 'canceled'; fake.log.push(`cancel ${id}`) },
    }
    checkout = { sessions: { create: async (o: unknown) => { fake.sessions.push(o); return { url: 'https://stripe.test/pay' } } } }
    webhooks = { constructEvent: () => fake.event }
  },
}))

type Row = Record<string, unknown> & { stripe_subscription_id: string | null }
const db = vi.hoisted(() => ({
  students: null as Row | null, teachers: null as Row | null,
  events: [] as string[], failing: '' as string,
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1', email: 'u@x.uk' } }, error: null }),
      admin: { getUserById: async () => ({ data: { user: { id: 'u1', email: 'u@x.uk', email_confirmed_at: '2026-01-01' } }, error: null }), deleteUser: async (id: string) => { fake.log.push(`delete ${id}`); return { error: null } } },
    },
    from(table: string) {
      const row = () => (table === 'students' ? db.students : table === 'teachers' ? db.teachers : null)
      let update: Partial<Row> | null = null
      const q = {
        select: () => q,
        eq: () => q, in: () => q, ilike: () => q, delete: () => q,
        update(v: Partial<Row>) { update = v; return q },
        insert: async (r: { event?: string }) => { if (r.event) db.events.push(r.event); return { error: null } },
        maybeSingle: async () => db.failing === table
          ? { data: null, error: { message: 'db down' } }
          : { data: row() ? { ...row() } : null, error: null },
        then(done: (v: unknown) => void) {
          if (update && row()) Object.assign(row()!, update)
          done({ data: [], error: null })
        },
      }
      return q
    },
  }),
}))
const mail = vi.hoisted(() => ({ sent: [] as { subject: string; text: string }[] }))
vi.mock('./email/brevo', () => ({
  isEmailConfigured: () => true,
  sendTransactionalEmail: async (m: { subject: string; text: string }) => { mail.sent.push(m); return { ok: true, messageId: null } },
}))

import { DELETE as deleteAccount } from '../app/api/account/delete/route'
import { POST as tutorCheckout } from '../app/api/stripe/tutor-checkout/route'
import { POST as webhook } from '../app/api/stripe/webhook/route'

const PAST = '2020-01-01T00:00:00Z'
const FUTURE = '2099-01-01T00:00:00Z'
const request = () => new Request('http://localhost/x', {
  method: 'POST', headers: { Authorization: 'Bearer t', 'stripe-signature': 'x' }, body: '{}',
})
const read = async (r: Response) => ({ status: r.status, json: await r.json() })
const remove = async () => read(await deleteAccount(request()))
const buy = async () => read(await tutorCheckout(request()))
const completed = async (subscription: string) => {
  fake.event = {
    id: 'evt_1', type: 'checkout.session.completed',
    data: { object: { metadata: { teacher_id: 'u1', plan: 'tutor_monthly' }, customer: 'cus_1', subscription } },
  }
  return read(await webhook(request()))
}
const tutor = (over: Partial<Row> = {}) => {
  db.teachers = { id: 'u1', paid_until: null, covered_seats: null, stripe_customer_id: null, stripe_subscription_id: null, ...over }
}

beforeEach(() => {
  for (const m of ['error', 'warn', 'log'] as const) vi.spyOn(console, m).mockImplementation(() => {})
  vi.stubEnv('STRIPE_TUTOR_MONTHLY_PRICE_ID', 'price_tutor')
  Object.assign(fake, { subs: {}, sessions: [], log: [], down: false })
  Object.assign(db, { students: null, teachers: null, events: [], failing: '' })
  mail.sent = []
})

describe('deleting an account', () => {
  it('cancels a tutor plan first, then deletes', async () => {
    tutor({ stripe_subscription_id: 'sub_t' })
    fake.subs.sub_t = 'active'
    expect(await remove()).toEqual({ status: 200, json: { success: true, subscriptionCancelled: true } })
    expect(fake.log).toEqual(['cancel sub_t', 'delete u1'])
  })

  it('cancels a tutor plan whose card is being retried', async () => {
    tutor({ paid_until: PAST, stripe_subscription_id: 'sub_t' })
    fake.subs.sub_t = 'past_due'
    await remove()
    expect(fake.log).toEqual(['cancel sub_t', 'delete u1'])
  })

  it('still cancels a student subscription', async () => {
    db.students = { stripe_subscription_id: 'sub_s' }
    fake.subs.sub_s = 'active'
    await remove()
    expect(fake.log).toEqual(['cancel sub_s', 'delete u1'])
  })

  it('just deletes when there is nothing to cancel', async () => {
    tutor()
    expect((await remove()).status).toBe(200)
    tutor({ stripe_subscription_id: 'sub_t' })
    fake.subs.sub_t = 'canceled'
    expect((await remove()).status).toBe(200)
    expect(fake.log).toEqual(['delete u1', 'delete u1'])
  })

  it('does not delete when the subscription cannot be checked', async () => {
    tutor({ stripe_subscription_id: 'sub_t' })
    fake.subs.sub_t = 'active'
    fake.down = true
    expect(await remove()).toMatchObject({ status: 503, json: { code: 'SUBSCRIPTION_CANCEL_FAILED' } })
    fake.down = false
    for (const table of ['students', 'teachers']) {
      db.failing = table
      expect(await remove()).toMatchObject({ status: 503, json: { code: 'SUBSCRIPTION_CHECK_FAILED' } })
    }
    expect(fake.log).toEqual([])
  })
})

describe('tutor checkout', () => {
  it('sells to a new tutor and to one whose plan has ended', async () => {
    tutor()
    expect((await buy()).status).toBe(200)
    tutor({ paid_until: FUTURE, stripe_customer_id: 'cus_1', stripe_subscription_id: 'old' })
    fake.subs.old = 'canceled'
    expect((await buy()).status).toBe(200)
    expect(fake.sessions[1]).toMatchObject({ customer: 'cus_1' })
  })

  it('refuses a second plan, including while a failed card is retried', async () => {
    tutor({ paid_until: FUTURE, stripe_subscription_id: 'old' })
    fake.subs.old = 'active'
    expect(await buy()).toMatchObject({ status: 409, json: { code: 'ALREADY_SUBSCRIBED' } })
    tutor({ paid_until: PAST, stripe_subscription_id: 'old' })
    fake.subs.old = 'past_due'
    const { status, json } = await buy()
    expect(status).toBe(409)
    expect(json.error).toContain('last payment')
    expect(fake.sessions).toHaveLength(0)
  })

  it('does not sell when Stripe cannot say', async () => {
    tutor({ stripe_subscription_id: 'old' })
    fake.down = true
    expect((await buy()).status).toBe(500)
    expect(fake.sessions).toHaveLength(0)
  })
})

describe('webhook: a tutor checkout completes', () => {
  it('starts a first plan as before', async () => {
    tutor()
    fake.subs.new = 'active'
    expect((await completed('new')).status).toBe(200)
    expect(db.teachers).toMatchObject({
      stripe_subscription_id: 'new', stripe_customer_id: 'cus_1', covered_seats: 12, paid_until: '2030-01-01T00:00:00.000Z',
    })
    expect(db.events).toEqual(['tutor_conversion'])
    expect(mail.sent).toHaveLength(0)
  })

  it('cancels a second plan, leaves the first alone, and asks for a refund', async () => {
    tutor({ paid_until: FUTURE, covered_seats: 20, stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'active', new: 'active' })
    expect((await completed('new')).status).toBe(200)
    expect(fake.subs).toEqual({ old: 'active', new: 'canceled' })
    expect(db.teachers).toMatchObject({ stripe_subscription_id: 'old', covered_seats: 20, paid_until: FUTURE })
    expect(db.events).toEqual([])
    expect(mail.sent[0].subject).toContain('refund')
    expect(mail.sent[0].text).toContain('for a tutor')
  })

  it('replaces a plan that had stopped paying', async () => {
    tutor({ paid_until: PAST, stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'past_due', new: 'active' })
    await completed('new')
    expect(fake.subs).toEqual({ old: 'canceled', new: 'active' })
    expect(db.teachers!.stripe_subscription_id).toBe('new')
  })

  it('asks Stripe to retry, changing nothing, when it cannot tell', async () => {
    tutor({ stripe_subscription_id: 'old' })
    Object.assign(fake.subs, { old: 'active', new: 'active' })
    fake.down = true
    expect((await completed('new')).status).toBe(500)
    fake.down = false
    db.failing = 'teachers'
    expect((await completed('new')).status).toBe(500)
    expect(db.teachers!.stripe_subscription_id).toBe('old')
  })
})
