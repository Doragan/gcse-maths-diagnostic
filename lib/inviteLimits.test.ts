import { beforeEach, describe, expect, it, vi } from 'vitest'
import { plainForEmail, invitationEmail } from './invitations'

// A working in-memory stand-in for Upstash: counts per prefix and key, so the
// caps are exercised rather than assumed.
const store = vi.hoisted(() => ({ counts: new Map<string, number>(), keys: [] as string[], down: false }))
vi.mock('@upstash/redis', () => ({ Redis: class {} }))
vi.mock('@upstash/ratelimit', () => ({
  Ratelimit: class {
    static fixedWindow(limit: number) { return limit }
    static slidingWindow(limit: number) { return limit }
    constructor(private o: { limiter: number; prefix: string }) {}
    async limit(id: string) {
      if (store.down) throw new Error('redis down')
      const key = `${this.o.prefix}:${id}`
      store.keys.push(key)
      const n = (store.counts.get(key) ?? 0) + 1
      store.counts.set(key, n)
      return { success: n <= this.o.limiter }
    }
  },
}))

const mail = vi.hoisted(() => ({ sent: [] as string[], fail: false }))
vi.mock('./email/brevo', () => ({
  isEmailConfigured: () => true,
  sendTransactionalEmail: async ({ to }: { to: string }) => {
    if (mail.fail) return { ok: false, reason: 'send_failed', detail: 'x' }
    mail.sent.push(to)
    return { ok: true, messageId: null }
  },
}))

type Row = { id: string; class_id: string; email: string; token: string; status: string; sent_at: string | null }
const db = vi.hoisted(() => ({ rows: [] as Row[] }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'teacher-1' } }, error: null }) },
    from(table: string) {
      const filters: ((r: Row) => boolean)[] = []
      let update: Partial<Row> | null = null
      const run = () => {
        const hit = db.rows.filter(r => filters.every(f => f(r)))
        if (update) hit.forEach(r => Object.assign(r, update))
        return hit
      }
      const q = {
        select: () => q,
        update(v: Partial<Row>) { update = v; return q },
        async upsert(rows: { class_id: string; email: string }[]) {
          for (const r of rows) {
            if (db.rows.some(x => x.class_id === r.class_id && x.email === r.email)) continue
            db.rows.push({ ...r, id: `i${db.rows.length}`, token: 't', status: 'pending', sent_at: null })
          }
          return { error: null }
        },
        eq(k: keyof Row, v: string) { filters.push(r => r[k] === v); return q },
        in(k: keyof Row, v: string[]) { filters.push(r => v.includes(r[k] as string)); return q },
        single: async () => ({ data: { id: 'c1', name: '9B', teacher_id: 'teacher-1' } }),
        maybeSingle: async () => ({ data: table === 'teachers' ? { display_name: 'Mr Okafor' } : run()[0] ?? null }),
        then: (done: (v: unknown) => void) => done({ data: run(), error: null }),
      }
      return q
    },
  }),
}))

async function load() {
  vi.resetModules()
  return {
    limits: await import('./rateLimit'),
    route: await import('../app/api/classes/[id]/invitations/route'),
  }
}
type Loaded = Awaited<ReturnType<typeof load>>

async function post({ route }: Loaded, body: unknown) {
  const res = await route.POST(
    new Request('http://localhost/x', {
      method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'c1' }) },
  )
  return { status: res.status, json: await res.json() }
}
const pupils = (n: number, tag = 'p') => Array.from({ length: n }, (_, i) => `${tag}${i}@school.uk`)

beforeEach(() => {
  vi.unstubAllEnvs()
  vi.stubEnv('KV_REST_API_URL', 'https://redis.test')
  vi.stubEnv('KV_REST_API_TOKEN', 'test')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  store.counts.clear(); store.keys = []; store.down = false
  mail.sent = []; mail.fail = false
  db.rows = []
})

describe('inviteSendBudget', () => {
  it('stops one teacher at 60 a day without affecting another', async () => {
    const { limits } = await load()
    for (const email of pupils(60)) {
      expect(await limits.inviteSendBudget({ teacherId: 'a', email })).toEqual({ ok: true })
    }
    expect(await limits.inviteSendBudget({ teacherId: 'a', email: 'new@x.uk' })).toEqual({ ok: false, reason: 'teacher_limit' })
    expect(await limits.inviteSendBudget({ teacherId: 'b', email: 'new@x.uk' })).toEqual({ ok: true })
  })

  it('caps one address across teachers and capitalisation', async () => {
    const { limits } = await load()
    for (const [teacherId, email] of [['a', 'v@x.uk'], ['b', 'V@x.uk'], ['c', ' v@X.uk ']]) {
      expect((await limits.inviteSendBudget({ teacherId, email })).ok).toBe(true)
    }
    expect(await limits.inviteSendBudget({ teacherId: 'd', email: 'v@x.uk' })).toEqual({ ok: false, reason: 'recipient_limit' })
  })

  it('leaves room in the global cap for the contact and report forms', async () => {
    const { limits } = await load()
    let ok = 0
    for (let i = 0; i < 200; i++) {
      if ((await limits.inviteSendBudget({ teacherId: `t${i}`, email: `e${i}@x.uk` })).ok) ok++
    }
    expect(ok).toBe(150)
    expect((await limits.emailSendBudget()).ok).toBe(true)
  })

  it('never stores the address itself', async () => {
    const { limits } = await load()
    await limits.inviteSendBudget({ teacherId: 'a', email: 'child@school.uk' })
    expect(store.keys.length).toBeGreaterThan(0)
    expect(store.keys.join()).not.toContain('child')
  })

  it('refuses when the limiter is down, and allows when none is configured', async () => {
    store.down = true
    expect(await (await load()).limits.inviteSendBudget({ teacherId: 'a', email: 'a@x.uk' }))
      .toEqual({ ok: false, reason: 'budget_unavailable' })
    for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) vi.stubEnv(k, undefined)
    expect(await (await load()).limits.inviteSendBudget({ teacherId: 'a', email: 'a@x.uk' })).toEqual({ ok: true })
  })
})

describe('the invitations route', () => {
  it('emails a normal class in full', async () => {
    const { json } = await post(await load(), { emails: pupils(30) })
    expect(json).toMatchObject({ invited: 30, sent: 30, failed: 0, limited: 0, limitMessage: null })
  })

  it('saves everyone, emails up to the limit, and says so', async () => {
    const m = await load()
    const { json } = await post(m, { emails: pupils(75) })
    expect(json).toMatchObject({ invited: 75, sent: 60, failed: 0, limited: 15 })
    expect(json.limitMessage).toContain('tomorrow')
    expect(db.rows.filter(r => !r.sent_at)).toHaveLength(15)

    // The next day, the same list emails only the ones left over.
    store.counts.clear(); mail.sent = []
    expect((await post(m, { emails: pupils(75) })).json).toMatchObject({ sent: 15, limited: 0 })
    expect(new Set(mail.sent).size).toBe(15)
  })

  it('skips one over-mailed address but carries on with the class', async () => {
    const m = await load()
    for (let i = 0; i < 3; i++) await m.limits.inviteSendBudget({ teacherId: `o${i}`, email: 'p0@school.uk' })
    expect((await post(m, { emails: pupils(5) })).json).toMatchObject({ sent: 4, limited: 1 })
  })

  it('stops "Send again" being used to flood one person', async () => {
    const m = await load()
    await post(m, { emails: ['v@x.uk'] })
    const id = db.rows[0].id
    expect((await post(m, { resend: id })).status).toBe(200)
    expect((await post(m, { resend: id })).status).toBe(200)
    const refused = await post(m, { resend: id })
    expect(refused.status).toBe(429)
    expect(refused.json.error).toContain('tomorrow')
    expect(mail.sent).toHaveLength(3)
  })

  it('still reports a genuine send failure as a failure', async () => {
    mail.fail = true
    expect((await post(await load(), { emails: pupils(2) })).json).toMatchObject({ sent: 0, failed: 2, limited: 0 })
  })
})

describe('plainForEmail', () => {
  it('breaks links, including bare domains and disguised ones', () => {
    for (const raw of ['Win at https://evil.com/x', 'evil.com', 'www.evil.com', 'evil．com', 'evil。com', 'evil.\u200Bcom']) {
      const out = plainForEmail(raw, 80)
      expect(out).not.toMatch(/:\/\/|[.。．]\p{L}/u)
    }
  })

  it('leaves real class and teacher names alone', () => {
    for (const name of ['9B Maths', 'Year 10 – Set 2', 'Mrs Abena-Fosu (Maths)', 'Grade 7.5+', 'Dr. José O’Neil']) {
      expect(plainForEmail(name, 80)).toBe(name)
    }
    expect(plainForEmail('Mr.Smith', 80)).toBe('Mr. Smith')
  })

  it('is applied to both names, and the only links left are ours', () => {
    const { subject, text } = invitationEmail({
      className: `Prize http://evil.com ${'x'.repeat(300)}`, teacherName: 'evil.com',
      acceptUrl: 'https://www.mathsense.net/invite/t',
    })
    expect(`${subject} ${text}`).not.toContain('evil.com')
    expect(text.match(/https?:\/\/\S+/g)).toEqual(['https://www.mathsense.net/invite/t', 'https://mathsense.net/privacy'])
    expect(subject.length).toBeLessThan(180)
  })

  it('falls back when nothing usable is left', () => {
    expect(invitationEmail({ className: '\u200B', teacherName: ' ', acceptUrl: 'https://x/invite/t' }).subject)
      .toBe('Your teacher has invited you to a maths class on Mathsense')
  })
})
