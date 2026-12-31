/**
 * Error pages, as reported by the browser that showed one. No imports beyond
 * the route names: this runs when something has already broken.
 */
import { normalizePath } from './pageTitles'

/**
 * `load`: the page could not fetch what it needed, which is often the visitor's
 * own connection. `crash`: our code broke.
 */
export type PageFailureKind = 'load' | 'crash'

/** How each browser words a failed or timed-out request, ours (lib/loadFailure.ts), and a missing script file. */
const LOAD_FAILURE = /^Load failed|Failed to fetch|NetworkError|timed out|Loading (CSS )?chunk|Failed to load chunk|error loading dynamically imported module/i

export function pageFailureKind(error: { name?: string; message?: string }): PageFailureKind {
  return error.name === 'ChunkLoadError' || LOAD_FAILURE.test(error.message ?? '') ? 'load' : 'crash'
}

/** Tell the server an error page was shown. Never throws. */
export function reportPageFailure(kind: PageFailureKind): void {
  try {
    // Once per tab, so one person pressing "Try again" does not look like several.
    const key = `mathsense_reported_${kind}`
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch { /* storage blocked: report it anyway */ }
  fetch('/api/client-error', {
    method: 'POST',
    keepalive: true,
    body: JSON.stringify({ kind, page: normalizePath(window.location.pathname) }),
  }).catch(() => {})
}

/** Read a report. Anyone can post one, so only known kinds and plain route names survive. */
export function parsePageFailure(body: unknown): { kind: PageFailureKind; page: string } | null {
  if (typeof body !== 'object' || body === null) return null
  const { kind, page } = body as Record<string, unknown>
  if (kind !== 'load' && kind !== 'crash') return null
  // app/global-error.tsx, which replaces every page.
  if (page === 'whole site') return { kind, page }
  const route = typeof page === 'string' ? normalizePath(page) : ''
  return { kind, page: /^\/[a-z0-9/_[\]-]{0,100}$/i.test(route) ? route : 'unknown page' }
}
