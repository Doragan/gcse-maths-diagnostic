import { describe, expect, it } from 'vitest'
import { CSP_EVENT, CSP_PATH, contentSecurityPolicy, parseCspReport, summariseCspReports } from './csp'
import { summariseTraffic } from './email/dailyDigest'

const HOST = 'www.mathsense.net'
const report = (over: Record<string, unknown> = {}) => ({
  'csp-report': {
    'document-uri': `https://${HOST}/practice?x=1`, 'violated-directive': 'img-src',
    'blocked-uri': 'https://pics.example/a/b.png?user=1', ...over,
  },
})
describe('contentSecurityPolicy', () => {
  it('names the Supabase origin, without its path', () => {
    const policy = contentSecurityPolicy('https://abc.supabase.co/rest')
    expect(policy).toContain("connect-src 'self' https://abc.supabase.co;")
    expect(policy).toContain('report-uri /api/csp-report')
    // With both, Chrome ignores report-uri, which is the one that arrives.
    expect(policy).not.toContain('report-to')
    expect(contentSecurityPolicy(undefined)).toContain('https://*.supabase.co')
  })
})

describe('parseCspReport', () => {
  it('keeps only the origin and route', () => {
    expect(parseCspReport(report(), HOST)).toEqual({ directive: 'img-src', blocked: 'https://pics.example', page: '/practice' })
  })

  it('never keeps a payment-link token', () => {
    const r = parseCspReport(report({ 'document-uri': `https://${HOST}/pay/secret-token` }), HOST)
    expect(r?.page).toBe('/pay/[token]')
  })

  it('keeps keywords and schemes', () => {
    expect(parseCspReport(report({ 'blocked-uri': 'inline' }), HOST)?.blocked).toBe('inline')
    expect(parseCspReport(report({ 'blocked-uri': 'blob:https://x/1' }), HOST)?.blocked).toBe('blob')
  })

  it.each([
    ['a browser extension', report({ 'blocked-uri': 'chrome-extension://abc/x.js' })],
    ['a script an extension added', report({ 'source-file': 'moz-extension://abc/x.js' })],
    ['another site', report({ 'document-uri': 'https://other.example/' })],
    ['an unknown rule', report({ 'violated-directive': '<b>x</b>' })],
    ['markup as the source', report({ 'blocked-uri': '<img src=x>' })],
    ['no page', report({ 'document-uri': '' })],
    ['null', null], ['text', 'x'], ['an empty list', []], ['a list of nulls', [null]],
  ])('ignores %s', (_name, body) => {
    expect(parseCspReport(body, HOST)).toBeNull()
  })

})

describe('summariseCspReports', () => {
  const day = Date.UTC(2026, 11, 28)
  const row = (properties: Record<string, unknown>, hour = 1, event = CSP_EVENT) =>
    ({ event, created_at: new Date(day + hour * 3_600_000).toISOString(), properties, path: CSP_PATH, session_id: 'csp:img-src' })
  const good = { directive: 'img-src', blocked: 'https://pics.example', page: '/practice' }

  it('counts the day asked for, commonest first', () => {
    const rows = [
      row({ ...good, blocked: 'https://once.example' }), row(good), row(good),
      row(good, -1), row(good, 24), row(good, 1, 'page_view'),
    ]
    expect(summariseCspReports(rows, day, day + 86_400_000).map(l => [l.blocked, l.count]))
      .toEqual([['https://pics.example', 2], ['https://once.example', 1]])
  })

  it('drops rows written straight to the table with markup in them', () => {
    const rows = [row({ ...good, blocked: '<a href=x>' }), row({ ...good, directive: '<b>' }), row({ ...good, page: '/<script>' })]
    expect(summariseCspReports(rows, day, day + 86_400_000)).toEqual([{ ...good, page: 'unknown page', count: 1 }])
  })

  it('reports are not counted as visits', () => {
    expect(summariseTraffic([row(good)], day + 86_400_000).yesterday.visits).toBe(0)
  })
})
