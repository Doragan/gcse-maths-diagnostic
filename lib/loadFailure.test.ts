import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ts from 'typescript'
import { readFileSync, readdirSync } from 'node:fs'
import { fetchWithReadTimeout, throwIfFailed } from './loadFailure'

type Reply = { data: unknown; error: { code?: string; message?: string } | null }
const db = vi.hoisted(() => ({ teachers: null as unknown, students: null as unknown, user: null as unknown, session: null as unknown }))
vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      getUser: async () => db.user,
      getSession: async () => db.session,
    },
    from: (table: 'teachers' | 'students') => {
      const q = { select: () => q, eq: () => q, single: async () => db[table], maybeSingle: async () => db[table] }
      return q
    },
  },
}))
vi.mock('./classGrant', () => ({ fetchMyClassGrant: async () => false }))
vi.mock('./analytics', () => ({ trackEvent: () => {} }))

import { getSession, getStudentProfile, getUser, getUserRole, requireTeacher } from './auth'
import { checkIsAdmin } from './admin'
import { AuthRetryableFetchError } from '@supabase/supabase-js'

const found = (data: unknown): Reply => ({ data, error: null })
const missing: Reply = { data: null, error: { code: 'PGRST116', message: 'no rows' } }
const outage: Reply = { data: null, error: { code: '', message: 'TypeError: Failed to fetch' } }

describe('throwIfFailed', () => {
  it('accepts success and "no such row"', () => {
    for (const e of [null, undefined, { code: 'PGRST116' }, { code: '22P02' }]) expect(() => throwIfFailed(e)).not.toThrow()
  })
  it('throws for anything else, including an error with no code', () => {
    for (const e of [outage.error, {}, { code: '42501', message: 'denied' }]) expect(() => throwIfFailed(e)).toThrow(/^Load failed/)
  })
})

describe('account lookups: "could not check" is not "no"', () => {
  beforeEach(() => {
    db.user = { data: { user: { id: 'u1' } }, error: null }
    db.session = { data: { session: { user: { id: 'u1' } } }, error: null }
    db.teachers = found(null)
    db.students = found(null)
  })

  it('still answers when the lookups work', async () => {
    expect(await requireTeacher()).toBe(false)
    db.teachers = found({ id: 'u1', is_admin: true })
    expect(await requireTeacher()).toBe(true)
    expect(await checkIsAdmin()).toBe(true)
    db.teachers = missing
    expect(await checkIsAdmin()).toBe(false)
    db.students = missing
    expect(await getStudentProfile()).toBeNull()
  })

  it('throws, rather than saying no, when a lookup fails', async () => {
    db.teachers = outage
    await expect(requireTeacher()).rejects.toThrow()
    await expect(checkIsAdmin()).rejects.toThrow()
    db.students = outage
    await expect(getStudentProfile()).rejects.toThrow()
  })

  it('treats an unreachable sign-in service as a failure, not as signed out', async () => {
    const error = new AuthRetryableFetchError('down', 0)
    db.user = { data: { user: null }, error }
    db.session = { data: { session: null }, error }
    for (const check of [getUser, getUserRole, checkIsAdmin, getSession, getStudentProfile]) await expect(check()).rejects.toThrow()
    db.user = { data: { user: null }, error: null }
    db.session = { data: { session: null }, error: null }
    expect(await getSession()).toBeNull()
    expect(await getStudentProfile()).toBeNull()
    expect(await getUser()).toBeNull()
    expect(await getUserRole()).toBeNull()
    expect(await checkIsAdmin()).toBe(false)
  })
})

describe('fetchWithReadTimeout', () => {
  const calls: (RequestInit | undefined)[] = []
  beforeEach(() => {
    calls.length = 0
    vi.stubGlobal('fetch', async (_: unknown, init?: RequestInit) => { calls.push(init); return new Response() })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('limits reads and leaves writes alone', async () => {
    await fetchWithReadTimeout('https://x')
    await fetchWithReadTimeout('https://x', { method: 'head' })
    for (const method of ['POST', 'PATCH', 'DELETE']) await fetchWithReadTimeout('https://x', { method })
    expect(calls.map(c => !!c?.signal)).toEqual([true, true, false, false, false])
  })

  it('keeps a signal the caller passed', async () => {
    const { signal } = new AbortController()
    await fetchWithReadTimeout('https://x', { signal })
    expect(calls[0]!.signal).toBe(signal)
  })
})

/**
 * Every screen starts by asking who is signed in. If that promise is left
 * uncaught, any failure after it leaves the page on "Loading…" for good. Read
 * from the source, so a new screen that forgets is caught here.
 */
describe('screens that load behind an account check', () => {
  const ASKS = /\b(getSession|getUser|checkIsAdmin|getStudentProfile|getCachedStudentId|requireTeacher|accountRoleFor)\(/

  function uncaught(file: string): string[] {
    const source = readFileSync(file, 'utf8')
    // Parsing is the slow part, and only a file with both can be at fault.
    if (!source.includes('useEffect') || !ASKS.test(source)) return []
    const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const out: string[] = []
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && n.expression.getText(sf) === 'useEffect') {
        const body = (n.arguments[0] as ts.ArrowFunction).body
        const statements = ts.isBlock(body) ? [...body.statements] : [body]
        for (const s of statements) {
          const e = ts.isExpressionStatement(s) ? s.expression : s
          if (!ts.isCallExpression(e) || !ASKS.test(e.getText(sf))) continue
          const last = ts.isPropertyAccessExpression(e.expression) ? e.expression.name.text : ''
          if (last !== 'catch') out.push(`${file}:${sf.getLineAndCharacterOfPosition(e.getStart(sf)).line + 1}`)
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
    return out
  }

  it('all handle a failure', () => {
    const files = ['app', 'components'].flatMap(dir =>
      readdirSync(dir, { recursive: true, encoding: 'utf8' })
        .filter(f => f.endsWith('.tsx')).map(f => `${dir}/${f.replaceAll('\\', '/')}`))
    expect(files.length).toBeGreaterThan(50)
    expect(files.flatMap(uncaught)).toEqual([])
  }, 30_000)
})
