/**
 * "A person touched this page", recorded once per browser-tab session.
 *
 * Why: from 4 to 10 Dec 2026 visits tripled (275 to 730) while 98% arrived with no
 * referrer, 45% landed on exam-tips pages in daily spikes, and not one of 40
 * external interactive-lesson starts ever sent a leave event. Almost all of it was
 * automated, and nothing in the data could count the people. The digest's
 * "engaged" figure is also bot-contaminated (a crawler that follows a link loads two
 * pages). This is the measure that is not.
 *
 * Only a TRUSTED event counts (event.isTrusted): input a page script dispatches
 * itself is ignored. A crawler that merely renders the page and scrolls it by script
 * records nothing. A browser driven with real input events (Playwright, Selenium)
 * does count, which is what the `automated` hint on the event is for.
 *
 * Pure and framework-free so it is tested without a DOM; the wiring is in
 * useHumanSignal.ts.
 */

/** The DOM events that count. Scrolling by script is not on the list; a wheel is. */
export const HUMAN_INPUT_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const

export interface HumanSignal {
  /**
   * Call for each input event. Returns true exactly once per session, on the first
   * trusted one, and false for everything else.
   */
  input(trusted: boolean): boolean
}

/**
 * `alreadySent` and `markSent` are the session flag. They are separate from the
 * in-memory `done` so that a client-side navigation (which keeps this object) and a
 * fresh page load within the same tab (which does not) both stop after one event.
 */
export function createHumanSignal(store: { alreadySent: () => boolean; markSent: () => void }): HumanSignal {
  let done = false
  return {
    input(trusted) {
      if (done || !trusted) return false
      if (store.alreadySent()) { done = true; return false }
      done = true
      store.markSent()
      return true
    },
  }
}
