import { describe, expect, it } from 'vitest'
import { pageFailureKind, parsePageFailure } from './pageFailure'

describe('pageFailureKind', () => {
  it.each([
    'Load failed: timeout', 'Load failed', 'Failed to fetch', 'NetworkError when attempting to fetch resource.',
    'signal timed out', 'Loading chunk 12 failed.', 'Failed to load chunk /_next/static/x.js',
  ])('%s is a load failure', message => {
    expect(pageFailureKind(new Error(message))).toBe('load')
  })

  it('anything else is a crash', () => {
    expect(pageFailureKind(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe('crash')
    expect(pageFailureKind({})).toBe('crash')
  })
})

describe('parsePageFailure', () => {
  it('keeps the route and never a payment-link token', () => {
    expect(parsePageFailure({ kind: 'crash', page: '/pay/secret' })).toEqual({ kind: 'crash', page: '/pay/[token]' })
    expect(parsePageFailure({ kind: 'crash', page: 'whole site' })).toEqual({ kind: 'crash', page: 'whole site' })
  })

  it('drops anything unexpected', () => {
    expect(parsePageFailure({ kind: 'crash', page: 'Buy now http://x.example' })?.page).toBe('unknown page')
    for (const body of [null, 'x', [], { kind: 'other', page: '/' }]) expect(parsePageFailure(body)).toBeNull()
  })
})
