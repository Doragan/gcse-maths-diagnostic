/**
 * Telling "we could not find out" apart from "the answer is no".
 *
 * Supabase returns errors rather than throwing them, so `const { data } = …`
 * reads an outage as an empty answer. A signed-in teacher looked like a
 * non-teacher and was sent away; a class that failed to load was "not found".
 *
 * No React here: lib/supabase.ts needs this file, and server routes use that.
 */

/** Errors that ARE an answer: no such row, or an id in the URL that is not one. */
const NOT_FOUND_CODES = ['PGRST116', '22P02']

/** Throw if a Supabase read failed. "No such row" is not a failure. */
export function throwIfFailed(error: { code?: string; message?: string } | null | undefined): void {
  if (!error || NOT_FOUND_CODES.includes(error.code ?? '')) return
  throw new Error(`Load failed: ${error.message || error.code || 'unknown error'}`)
}

/** Long enough for a slow phone, short enough that nobody is left waiting for ever. */
export const READ_TIMEOUT_MS = 30_000

/**
 * fetch, but a read that never answers fails after READ_TIMEOUT_MS.
 *
 * Reads only. A write that times out may still have happened, so cutting one
 * off could invite a second attempt at something already done.
 */
export const fetchWithReadTimeout: typeof fetch = (input, init) => {
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  const isRead = method === 'GET' || method === 'HEAD'
  if (!isRead || init?.signal || typeof AbortSignal.timeout !== 'function') return fetch(input, init)
  return fetch(input, { ...init, signal: AbortSignal.timeout(READ_TIMEOUT_MS) })
}
