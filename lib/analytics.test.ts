import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  captureAttribution, eventRequest, getSessionId, OPTED_OUT_SESSION, setAnalyticsOptOut, trackEvent,
} from './analytics'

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

describe('opting out, and what is kept about an arrival', () => {
  const storage = () => {
    const m = new Map<string, string>()
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => { m.set(k, v) },
      removeItem: (k: string) => { m.delete(k) },
      size: () => m.size,
    }
  }
  let session: ReturnType<typeof storage>
  let sent: { session_id: string; properties: Record<string, unknown> }[]

  beforeEach(() => {
    session = storage()
    sent = []
    vi.stubGlobal('window', { location: { hostname: 'mathsense.net', pathname: '/', search: '?utm_source=google&gclid=Cj0KCQ' } })
    vi.stubGlobal('document', { referrer: '' })
    vi.stubGlobal('localStorage', storage())
    vi.stubGlobal('sessionStorage', session)
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { sent.push(JSON.parse(init.body as string)) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the campaign name but never the ad click id', () => {
    captureAttribution()
    trackEvent('page_view')
    expect(sent).toHaveLength(1)
    expect(sent[0].properties.utm_source).toBe('google')
    expect(JSON.stringify(sent[0])).not.toContain('Cj0KCQ')
  })

  it('sends and stores nothing once opted out, and clears what the tab held', () => {
    captureAttribution()
    trackEvent('page_view')
    expect(session.size()).toBeGreaterThan(0)

    expect(setAnalyticsOptOut(true)).toBe(true)
    captureAttribution()
    trackEvent('page_view')
    expect(getSessionId()).toBe(OPTED_OUT_SESSION)
    expect(session.size()).toBe(0)
    expect(sent).toHaveLength(1)
  })

  it('records again after opting back in', () => {
    setAnalyticsOptOut(true)
    setAnalyticsOptOut(false)
    trackEvent('page_view')
    expect(sent).toHaveLength(1)
  })

  it('says so when the browser will not save the choice', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('blocked') } })
    expect(setAnalyticsOptOut(true)).toBe(false)
  })
})
