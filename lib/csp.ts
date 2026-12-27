import { normalizePath } from './pageTitles'

/**
 * The content security policy, in REPORT-ONLY mode since 2026-12-27: browsers
 * report what it would block and block nothing. The daily digest lists the
 * reports. To enforce it once they are quiet, rename the header in
 * next.config.ts to `Content-Security-Policy`.
 *
 * What it can stop: scripts loaded from other sites, data sent to other sites,
 * injected forms and embeds, and other sites framing ours.
 *
 * What it cannot: script written straight into a page. That needs
 * 'unsafe-inline' and 'unsafe-eval' gone, and each has a cost:
 *   'unsafe-inline'  Next's own start-up scripts are inline, and allowing only
 *                    those takes a nonce, so every page built in advance would
 *                    have to be rendered on each visit
 *   'unsafe-eval'    the question engine builds functions from the question
 *                    bank's expressions (lib/questions/paramEngine.ts)
 */
export function contentSecurityPolicy(supabaseUrl: string | undefined): string {
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : 'https://*.supabase.co'
  const directives: Record<string, string> = {
    'default-src': `'self'`,
    'script-src': `'self' 'unsafe-inline' 'unsafe-eval'`,
    // React writes style attributes throughout.
    'style-src': `'self' 'unsafe-inline'`,
    // Question images are stored in Supabase; the PDFs draw from data: and blob:.
    'img-src': `'self' data: blob: ${supabase}`,
    'font-src': `'self' data:`,
    'connect-src': `'self' ${supabase}`,
    'worker-src': `'self' blob:`,
    'object-src': `'none'`,
    'frame-src': `'none'`,
    'base-uri': `'self'`,
    'form-action': `'self'`,
    'frame-ancestors': `'none'`,
    // Officially replaced by report-to, but every browser still sends it. Do not
    // add report-to as well: Chrome then ignores this one, and when tried on
    // 2026-12-27 its reports never arrived.
    'report-uri': '/api/csp-report',
  }
  return Object.entries(directives).map(([name, value]) => `${name} ${value}`).join('; ')
}

// ── Reports ───────────────────────────────────────────────────────────────────

export const CSP_EVENT = 'csp_report'
/** analytics_events `path` for reports, so nothing counts them as visits. */
export const CSP_PATH = '/csp'

/** One thing the policy would have blocked. Never a full address: those can hold a token or an id. */
export type CspReport = {
  directive: string
  /** The origin blocked, or a keyword such as `inline`. */
  blocked: string
  /** The route pattern it happened on. */
  page: string
}

const DIRECTIVES = new Set([
  'default-src', 'script-src', 'script-src-elem', 'script-src-attr', 'style-src', 'style-src-elem',
  'style-src-attr', 'img-src', 'font-src', 'connect-src', 'worker-src', 'object-src', 'frame-src',
  'child-src', 'media-src', 'manifest-src', 'base-uri', 'form-action', 'frame-ancestors',
])

/** `https://x.com/a?b` → `https://x.com`; `data`, `blob:…` and `inline` → the bare word. */
function blockedSource(value: string): string {
  try {
    const url = new URL(value)
    return url.host ? `${url.protocol}//${url.host}` : url.protocol.replace(':', '')
  } catch {
    return value
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/**
 * Read a browser's report, or null if it is not worth keeping. Anyone can post
 * here, so anything unexpected is dropped, as are pages that are not on `host`.
 */
export function parseCspReport(body: unknown, host: string): CspReport | null {
  const report = isObject(body) ? body['csp-report'] : null
  if (!isObject(report)) return null
  const text = (name: string) => (typeof report[name] === 'string' ? report[name] as string : '')

  const directive = (text('effective-directive') || text('violated-directive')).split(' ')[0]
  if (!DIRECTIVES.has(directive)) return null

  // A visitor's browser extension is not the site.
  const blocked = blockedSource(text('blocked-uri'))
  if (/extension:/.test(blocked) || /extension:/.test(text('source-file'))) return null
  if (!SAFE_SOURCE.test(blocked)) return null

  let page: URL
  try { page = new URL(text('document-uri')) } catch { return null }
  if (page.host !== host) return null

  return { directive, blocked, page: normalizePath(page.pathname).slice(0, 200) }
}

/** An origin or a keyword, and nothing that could be markup in the digest email. */
const SAFE_SOURCE = /^[a-z0-9.:/_-]{1,200}$/i

export type CspSummaryLine = { directive: string; blocked: string; page: string; count: number }

/**
 * Yesterday's reports, commonest first. Checks every value again: the table can
 * be written to directly, without going through parseCspReport.
 */
export function summariseCspReports(
  events: { event: string; created_at: string; properties: Record<string, unknown> | null }[],
  fromMs: number,
  toMs: number,
): CspSummaryLine[] {
  const lines = new Map<string, CspSummaryLine>()
  for (const e of events) {
    const at = Date.parse(e.created_at)
    if (e.event !== CSP_EVENT || !(at >= fromMs && at < toMs)) continue
    const { directive, blocked, page } = e.properties ?? {}
    if (typeof directive !== 'string' || !DIRECTIVES.has(directive)) continue
    if (typeof blocked !== 'string' || !SAFE_SOURCE.test(blocked)) continue
    const where = typeof page === 'string' && /^\/[a-z0-9/_[\]-]*$/i.test(page) ? page : 'unknown page'
    const key = `${directive} ${blocked}`
    const line = lines.get(key) ?? { directive, blocked, page: where, count: 0 }
    line.count++
    lines.set(key, line)
  }
  return [...lines.values()].sort((a, b) => b.count - a.count)
}
