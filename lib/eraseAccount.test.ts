import { readFileSync } from 'node:fs'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { eraseAccount } from './eraseAccount'

type Row = Record<string, unknown>
type Tables = Record<string, Row[]>

/** Enough of the client to run the real filters over rows held in memory. */
function fakeAdmin(
  tables: Tables,
  user: { email: string; email_confirmed_at: string | null } | null,
  failDeleteOn?: string,
) {
  const log: string[] = []
  const read = (row: Row, column: string) => {
    const [head, key] = column.split('->>')
    return key ? (row[head] as Row | undefined)?.[key] : row[head]
  }
  const query = (table: string) => {
    let rows = tables[table]
    let deleting = false
    const keep = (test: (r: Row) => boolean) => { rows = rows.filter(test); return q }
    const q = {
      select: () => q,
      delete: () => { deleting = true; return q },
      eq: (c: string, v: unknown) => keep(r => read(r, c) === v),
      in: (c: string, v: unknown[]) => keep(r => v.includes(read(r, c))),
      ilike: (c: string, pattern: string) => {
        const re = new RegExp(`^${pattern.replace(/[.+]/g, '\\$&').replace(/_/g, '.').replace(/[%*]/g, '.*')}$`, 'i')
        return keep(r => typeof read(r, c) === 'string' && re.test(read(r, c) as string))
      },
      then: (done: (r: unknown) => unknown) => {
        if (!deleting) return Promise.resolve({ data: rows, error: null }).then(done)
        if (table === failDeleteOn) return Promise.resolve({ data: null, error: { message: 'down' } }).then(done)
        log.push(`delete ${table}`)
        tables[table] = tables[table].filter(r => !rows.includes(r))
        return Promise.resolve({ data: null, error: null }).then(done)
      },
    }
    return q
  }
  const admin = {
    from: query,
    auth: {
      admin: {
        getUserById: async () => ({ data: { user }, error: user ? null : { message: 'User not found' } }),
        deleteUser: async (id: string) => { log.push(`deleteUser ${id}`); return { error: null } },
      },
    },
  }
  return { admin: admin as unknown as SupabaseClient, log }
}

const confirmed = { email: 'Jo_Smith@example.com', email_confirmed_at: '2026-10-01T00:00:00Z' }
const event = (id: string, name: string, properties: Row) => ({ id, event: name, properties })
const ids = (rows: Row[]) => rows.map(r => r.id)

const tables = (): Tables => ({
  analytics_events: [
    event('report', 'question_report', { student_id: 'me' }),
    event('feedback', 'feedback', { user_id: 'me' }),
    event('tutor', 'tutor_conversion', { teacher_id: 'me' }),
    event('contact', 'contact', { email: 'JO_SMITH@example.com' }),
    event('lookalike', 'contact', { email: 'joxsmith@example.com' }),
    event('other', 'question_report', { student_id: 'someone-else' }),
    event('anonymous', 'page_view', {}),
  ],
  class_invitations: [
    { id: 'accepted', accepted_by: 'me', email: 'parent@example.com', class_id: 'c9' },
    { id: 'pending', accepted_by: null, email: 'jo_smith@example.com', class_id: 'c9' },
    { id: 'my-class', accepted_by: null, email: 'pupil@example.com', class_id: 'c1' },
    { id: 'other', accepted_by: null, email: 'else@example.com', class_id: 'c9' },
  ],
  classes: [{ id: 'c1', teacher_id: 'me' }, { id: 'c9', teacher_id: 'someone-else' }],
})

describe('eraseAccount', () => {
  it('removes everything that names the person, and nothing else', async () => {
    const t = tables()
    const { admin, log } = fakeAdmin(t, confirmed)
    expect(await eraseAccount(admin, 'me')).toEqual({ error: null })
    expect(ids(t.analytics_events)).toEqual(['lookalike', 'other', 'anonymous'])
    expect(ids(t.class_invitations)).toEqual(['other'])
    expect(log.at(-1)).toBe('deleteUser me')
  })

  it('does not match on an address that was never confirmed', async () => {
    const t = tables()
    const { admin } = fakeAdmin(t, { ...confirmed, email_confirmed_at: null })
    await eraseAccount(admin, 'me')
    expect(ids(t.analytics_events)).toContain('contact')
    expect(ids(t.class_invitations)).toContain('pending')
  })

  it.each(['analytics_events', 'class_invitations'])('keeps the account when %s cannot be cleared', async table => {
    const { admin, log } = fakeAdmin(tables(), confirmed, table)
    expect((await eraseAccount(admin, 'me')).error).toContain(table)
    expect(log).not.toContain('deleteUser me')
  })

  it('reports an account that cannot be read, and deletes nothing', async () => {
    const { admin, log } = fakeAdmin(tables(), null)
    expect((await eraseAccount(admin, 'me')).error).toBe('User not found')
    expect(log).toEqual([])
  })

  // Deleting the auth user directly would leave the rows above behind.
  it.each(['app/api/account/delete/route.ts', 'app/api/cron/retention/route.ts'])('%s deletes accounts through it', path => {
    const source = readFileSync(path, 'utf8')
    expect(source).toContain('eraseAccount(admin, ')
    expect(source).not.toContain('auth.admin.deleteUser(')
  })
})
