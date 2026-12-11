import { describe, expect, it } from 'vitest'
import { eventRequest } from './analytics'

describe('eventRequest', () => {
  const row = { event: 'investigation_leave', path: '/skill/[slug]/investigate', session_id: 'abc', properties: { visible_s: 12 } }
  const [url, init] = eventRequest('https://x.supabase.co', 'anon-key', row)

  it('posts to the analytics_events table', () => {
    expect(url).toBe('https://x.supabase.co/rest/v1/analytics_events')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual(row)
  })

  // Without keepalive the browser cancels the insert when the tab closes, which
  // lost every leave event real visitors sent (2026-12-11).
  it('survives the page going away', () => {
    expect(init.keepalive).toBe(true)
  })

  it('authenticates as anon and asks for no row back', () => {
    const h = init.headers as Record<string, string>
    expect(h.apikey).toBe('anon-key')
    expect(h.Authorization).toBe('Bearer anon-key')
    expect(h.Prefer).toBe('return=minimal')
    expect(h['Content-Type']).toBe('application/json')
  })
})
