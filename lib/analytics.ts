/**
 * Analytics — first-party event tracking.
 *
 * Every call to trackEvent() writes to the Supabase `analytics_events` table and
 * nowhere else. It is ours, it stays in the UK, and it is never joined to an
 * account: events key on a per-tab session id held in sessionStorage.
 *
 * ── Google Analytics was removed, 2026-10-10 ────────────────────────────────
 * It went out with the ad campaign it existed to measure. With it went the only
 * third-party cookie, the only transfer of usage data to the United States, the
 * link to Google Ads, and the consent banner that gated all of it — the banner
 * had no other purpose.
 *
 * If analytics are ever wanted beyond this table again, note what the banner's
 * removal assumed: that first-party, per-tab, UK-only analytics that never leave
 * our infrastructure sit in the ICO's low-risk category. Anything that sends
 * usage data to a third party does not, and would need the consent mechanism
 * back before it ships.
 *
 * Dev mode (Ctrl+Alt+D):
 *   Toggles a localStorage flag. While active, all tracking is silently skipped
 *   and a small badge is shown in the corner so you know it's on.
 */

import { normalizePath } from './pageTitles'
import { referrerHost } from './referrer'

const SESSION_KEY = 'mathsense_sid'
/** Set once a tab has sent `human_signal` (lib/engagement/useHumanSignal.ts). */
export const HUMAN_SIGNAL_KEY = 'ms_human_signal'
const DEV_KEY     = 'mathsense_dev'
const INTERNAL_KEY = 'mathsense_internal'
const ATTRIBUTION_KEY = 'mathsense_attr'
const OPT_OUT_KEY = 'mathsense_no_analytics'

/** The session id sent with a message from someone who has opted out. */
export const OPTED_OUT_SESSION = 'opted-out'

// ── Opting out ────────────────────────────────────────────────────────────────

/**
 * Whether this browser has turned usage statistics off, with the switch on
 * /privacy. Nothing may then be recorded, or stored in the browser for analytics.
 */
export function analyticsOptedOut(): boolean {
  if (typeof window === 'undefined') return false
  try { return localStorage.getItem(OPT_OUT_KEY) === '1' } catch { return false }
}

/** Turn usage statistics off or on. False if the browser would not save the choice. */
export function setAnalyticsOptOut(optOut: boolean): boolean {
  try {
    if (!optOut) {
      localStorage.removeItem(OPT_OUT_KEY)
      return true
    }
    localStorage.setItem(OPT_OUT_KEY, '1')
    for (const key of [SESSION_KEY, ATTRIBUTION_KEY, HUMAN_SIGNAL_KEY]) sessionStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

// ── Session ID ────────────────────────────────────────────────────────────────

/**
 * Returns a stable anonymous session ID for this browser session.
 * Generated on first access, stored in sessionStorage so it resets when the
 * tab closes (unlike localStorage).
 */
export function getSessionId(): string {
  if (typeof window === 'undefined') return 'ssr'
  if (analyticsOptedOut()) return OPTED_OUT_SESSION
  let sid = sessionStorage.getItem(SESSION_KEY)
  if (!sid) {
    sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
    sessionStorage.setItem(SESSION_KEY, sid)
  }
  return sid
}

// ── Dev mode ──────────────────────────────────────────────────────────────────

export function isDevMode(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(DEV_KEY) === '1'
}

/**
 * Toggles dev mode on/off. Returns the new state (true = dev mode is now on).
 * Keyboard shortcut: Ctrl+Alt+D (wired up in DevModeToggle component).
 */
export function toggleDevMode(): boolean {
  if (typeof window === 'undefined') return false
  const next = !isDevMode()
  if (next) localStorage.setItem(DEV_KEY, '1')
  else      localStorage.removeItem(DEV_KEY)
  return next
}

// ── Internal traffic flag ───────────────────────────────────────────────────────

/**
 * Whether this browser is flagged as internal (the maintainer's own testing).
 * Unlike dev mode, this does NOT skip tracking — events still fire so the pipeline
 * can be tested — but they're stamped `internal: true` so queries can exclude them
 * (`and properties->>'internal' is null`) for a clean external-traffic baseline.
 *
 * Three ways it turns on, in the order checked:
 *
 * 1. **localhost**, automatically. There is ONE Supabase project, so `npm run dev`
 *    writes to the same `analytics_events` table as production — local development
 *    was silently polluting the external-traffic baseline. Real visitors are never
 *    on localhost, so this is free to assume. It also covers the one case the
 *    other two cannot: the *first* page_view of a session, which fires on load
 *    before any console command or in-page code could run.
 *
 * 2. **localStorage**, for a deployed browser you test in repeatedly:
 *      localStorage.setItem('mathsense_internal', '1')   // flag this browser
 *      localStorage.removeItem('mathsense_internal')      // unflag
 *
 * 3. **`?mathsense_internal=1` on the URL**, for a browser you cannot run a console
 *    command in before the first page_view fires — notably an automated/agent
 *    session opening the LIVE site to check something in production. Checked
 *    synchronously, and this runs inside trackEvent, so it stamps the page_view
 *    it arrives on. It seeds the localStorage flag so the label survives onward
 *    client-side navigation, where Next's <Link> won't carry a query string.
 *    (Sharing one name with the key above so the two can't drift apart.)
 *
 * None of these carry into incognito, another browser, or another device.
 *
 * Not a security control — it only labels analytics rows, and is deliberately easy
 * to set. The storage access is guarded because this runs on EVERY tracked event:
 * a storage failure (quota, blocked cookies) must not take tracking down with it.
 */
export function isInternal(): boolean {
  if (typeof window === 'undefined') return false
  const { hostname, search } = window.location
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') return true
  try {
    if (localStorage.getItem(INTERNAL_KEY) === '1') return true
    if (new URLSearchParams(search).get(INTERNAL_KEY) === '1') {
      localStorage.setItem(INTERNAL_KEY, '1')
      return true
    }
  } catch { /* storage unavailable — fall through as external */ }
  return false
}

// ── Campaign attribution (first-touch) ─────────────────────────────────────────

const ATTRIBUTION_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const

/**
 * Capture attribution from the landing URL (utm_*) and the referring
 * host, first-touch: the first hit of the session wins, so a later internal
 * navigation can't overwrite whatever brought them in. Stored in sessionStorage
 * and attached to every tracked event (see trackEvent), so a signup can be tied
 * back to its source in our own analytics_events.
 *
 * Since Google Analytics was removed this is the ONLY record of where a visit
 * came from, which is why the referrer was added here rather than to page_view
 * alone: first-touch means the arrival is still attached to the signup that
 * happens four pages later.
 *
 * A visit with neither campaign parameters nor a referrer stores nothing, and
 * reads back as organic-direct — which is the honest answer, since a stripped
 * referrer and a typed address are indistinguishable.
 */
export function captureAttribution(): void {
  if (typeof window === 'undefined' || analyticsOptedOut()) return
  if (sessionStorage.getItem(ATTRIBUTION_KEY)) return // first touch already recorded
  const params = new URLSearchParams(window.location.search)
  const attr: Record<string, string> = {}
  for (const f of ATTRIBUTION_FIELDS) {
    const v = params.get(f)
    if (v) attr[f] = v
  }
  const ref = referrerHost(document.referrer, window.location.hostname)
  if (ref) attr.referrer_host = ref

  if (Object.keys(attr).length > 0) {
    attr.landing_page = normalizePath(window.location.pathname)
    sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(attr))
  }
}

function getAttribution(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  try { return JSON.parse(sessionStorage.getItem(ATTRIBUTION_KEY) || '{}') } catch { return {} }
}

// ── Main tracking function ────────────────────────────────────────────────────

export function trackEvent(
  name: string,
  properties: Record<string, unknown> = {}
): void {
  if (typeof window === 'undefined') return   // skip server-side renders
  if (isDevMode())                   return   // skip when testing
  if (analyticsOptedOut())           return   // the visitor's choice

  const sessionId = getSessionId()
  // Attach first-touch campaign attribution to every event (explicit properties
  // win on any key collision). Empty for organic visits. Stamp internal:true last
  // when this browser is flagged as the maintainer's own, so it always wins and
  // our own testing can be filtered out of external-traffic queries.
  const enriched = { ...getAttribution(), ...properties, ...(isInternal() ? { internal: true } : {}) }
  // Normalise the path so dynamic segments (parent-pay tokens, ids) never reach
  // analytics — applies to EVERY event, not just page_view.
  const path = normalizePath(window.location.pathname)

  // Supabase — fire and forget (don't block the UI). The only destination:
  // this was step "1." of two until Google Analytics was removed on 2026-10-12.
  const [url, init] = eventRequest(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { event: name, path, session_id: sessionId, properties: enriched },
  )
  fetch(url, init).catch(() => {})
}

export interface EventRow {
  event: string
  path: string
  session_id: string
  properties: Record<string, unknown>
}

/**
 * The insert as a plain request with `keepalive`, so the browser finishes it
 * after the page has gone.
 *
 * It was a supabase-js insert, which the browser cancels when the tab closes.
 * That lost every `investigation_leave` a real visitor sent (found 2026-12-11:
 * 129 leave events since launch, all from the maintainer's own browser), and
 * any event fired by a click that then navigates away. supabase-js cannot set
 * `keepalive` per request, so the insert is written out here: the anon key,
 * which the `anon_insert_analytics` policy allows, and `return=minimal`
 * because nothing reads the row back (anon has no SELECT on this table).
 */
export function eventRequest(baseUrl: string, anonKey: string, row: EventRow): [string, RequestInit] {
  return [
    `${baseUrl}/rest/v1/analytics_events`,
    {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
    },
  ]
}
