import { describe, it, expect } from 'vitest'
import { examPassesHeld, STUDENT_EXAM_PASS_UNTIL } from './examPass'

// Minimal fake Supabase query builder: chainable + thenable, so
// `await admin.from(...).select(...).eq(...).eq(...).is(...)` resolves to a
// fixed { count, error } result. Records every filter call so a test can assert
// exactly which columns/values were filtered on.
function fakeAdmin(result: { count: number | null; error: { code?: string } | null }) {
  const calls: { method: string; args: unknown[] }[] = []
  const builder: Record<string, unknown> = {}
  for (const method of ['from', 'select', 'eq', 'not', 'is']) {
    builder[method] = (...args: unknown[]) => { calls.push({ method, args }); return builder }
  }
  builder.then = (resolve: (r: typeof result) => void) => resolve(result)
  return { admin: builder as any, calls } // eslint-disable-line @typescript-eslint/no-explicit-any
}

describe('examPassesHeld', () => {
  // Regression carried over from the founder-seat count: two test accounts
  // with an unrelated paid_until and no subscription id were once counted as
  // passes because the filter was "paid_until IS NOT NULL".
  it('filters on the exact exam-pass expiry, not merely "any paid_until"', async () => {
    const { admin, calls } = fakeAdmin({ count: 0, error: null })
    await examPassesHeld(admin)

    expect(calls).toContainEqual({ method: 'eq', args: ['paid_until', STUDENT_EXAM_PASS_UNTIL] })
    expect(calls).toContainEqual({ method: 'is', args: ['stripe_subscription_id', null] })
    expect(calls.some(c => c.method === 'not' && c.args[0] === 'paid_until')).toBe(false)
  })

  it('returns the count on success', async () => {
    const { admin } = fakeAdmin({ count: 3, error: null })
    expect(await examPassesHeld(admin)).toBe(3)
  })

  it('returns null, not zero, when the count fails', async () => {
    const { admin } = fakeAdmin({ count: null, error: { code: '42P01' } })
    expect(await examPassesHeld(admin)).toBeNull()
  })
})
