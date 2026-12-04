/**
 * What a visitor did on a page before leaving it, as four coarse numbers.
 *
 * Why this exists: 57 of the 78 sessions that started an investigation (3 Nov to
 * 4 Dec 2026) never made a first prediction, and 43 of those recorded a single
 * timestamp. That fits a bot, and it fits a person who read the first screen and
 * left, and the data could not tell the two apart because nothing records time on
 * the page or scrolling. This records them.
 *
 * Deliberately coarse and non-identifying: seconds visible, scroll depth to the
 * nearest 10%, a phone/tablet/desktop class (never the exact width), and two
 * booleans. No user agent string, no coordinates, no text.
 *
 * The state machine is pure (the clock is injected) so it is tested without a DOM.
 * The browser wiring is in useLeaveEvent.ts.
 */

export type ViewportClass = 'phone' | 'tablet' | 'desktop'

export interface LeaveStats {
  /** Whole seconds the tab was actually visible, summed over every stretch. Capped at an hour. */
  visible_s: number
  /** Deepest scroll reached, 0 to 100 in steps of 10. */
  max_scroll: number
  /** Whether a pointer press, key press or touch happened. Scrolling alone does not count. */
  interacted: boolean
  /** How many times the tab has been hidden or left so far, including this one. */
  leaves: number
}

const MAX_VISIBLE_S = 3600

export function viewportClass(width: number): ViewportClass {
  if (width < 640) return 'phone'
  if (width < 1024) return 'tablet'
  return 'desktop'
}

/** Words a crawler, link-preview fetcher or headless browser puts in its user agent. */
const AUTOMATED_UA = /bot|crawl|spider|headless|preview|lighthouse|slurp|facebookexternalhit|embedly|phantomjs/i

/**
 * Whether the browser says it is automated. A hint, not a verdict: a crawler that
 * hides itself passes, and the result is only ever stored as a boolean.
 */
export function looksAutomated(env: { webdriver?: boolean; userAgent?: string }): boolean {
  return env.webdriver === true || AUTOMATED_UA.test(env.userAgent ?? '')
}

/** Scroll position as a percentage of the page, to the nearest 10 below. A page that fits the screen is 100. */
export function scrollPercent(scrollTop: number, viewportHeight: number, pageHeight: number): number {
  if (pageHeight <= viewportHeight) return 100
  const p = ((scrollTop + viewportHeight) / pageHeight) * 100
  return Math.max(0, Math.min(100, Math.floor(p / 10) * 10))
}

export interface LeaveTracker {
  /** The tab became visible. */
  show(): void
  /** The tab was hidden or the page is going away. Safe to call twice in a row. */
  hide(): void
  scrolled(percent: number): void
  interacted(): void
  /**
   * The stats to send for the leave that just happened, or null if there is
   * nothing new (hide() was not called since the last take). visibilitychange and
   * pagehide often both fire for one departure; this makes that one event.
   */
  take(): LeaveStats | null
}

export function createLeaveTracker(now: () => number, startVisible: boolean): LeaveTracker {
  let visibleSince: number | null = startVisible ? now() : null
  let visibleMs = 0
  let maxScroll = 0
  let touched = false
  let leaves = 0
  let pending = false

  return {
    show() {
      if (visibleSince === null) visibleSince = now()
    },
    hide() {
      if (visibleSince !== null) {
        visibleMs += Math.max(0, now() - visibleSince)
        visibleSince = null
        leaves += 1
        pending = true
      }
    },
    scrolled(percent) {
      if (percent > maxScroll) maxScroll = percent
    },
    interacted() {
      touched = true
    },
    take() {
      if (!pending) return null
      pending = false
      return {
        visible_s: Math.min(MAX_VISIBLE_S, Math.round(visibleMs / 1000)),
        max_scroll: maxScroll,
        interacted: touched,
        leaves,
      }
    },
  }
}
