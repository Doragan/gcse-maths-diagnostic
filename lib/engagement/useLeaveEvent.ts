'use client'

import { useEffect, useRef } from 'react'
import { trackEvent } from '../analytics'
import { normalizePath } from '../pageTitles'
import { createLeaveTracker, looksAutomated, scrollPercent, viewportClass } from './leaveTracker'

/**
 * Records one `name` event each time the visitor hides the tab or leaves the
 * page, carrying how long it was visible, how far they scrolled, whether they
 * touched anything, a phone/tablet/desktop class and an automated-browser hint.
 * See leaveTracker.ts for why and for what is deliberately not recorded.
 *
 * A visitor who switches tabs and comes back sends again with the running totals,
 * so read the HIGHEST `leaves` row per session, not every row.
 *
 * `left_page` is the page the visitor was on. It is there because the event's own
 * `path` is taken from the address bar when it is sent, which after an in-app
 * navigation is already the next page.
 *
 * `extra` is read at send time, so it can be a changing value. Pass `enabled`
 * false to record nothing (for example while the route is a not-found state).
 *
 * visibilitychange is the reliable signal on phones, where pagehide often never
 * fires; pagehide covers desktop browsers that close the tab without hiding it
 * first. The tracker collapses the two into one send.
 */
export function useLeaveEvent(
  name: string,
  extra: () => Record<string, unknown>,
  enabled = true,
): void {
  const extraRef = useRef(extra)
  useEffect(() => { extraRef.current = extra })

  useEffect(() => {
    if (!enabled) return
    const tracker = createLeaveTracker(() => Date.now(), document.visibilityState === 'visible')
    // Captured now: by the time a client-side navigation runs the cleanup below, the
    // address bar already shows the NEXT page, and trackEvent stamps `path` from it.
    const leftPage = normalizePath(window.location.pathname)
    const automated = looksAutomated({ webdriver: navigator.webdriver, userAgent: navigator.userAgent })

    const send = () => {
      tracker.hide()
      const stats = tracker.take()
      if (!stats) return
      trackEvent(name, {
        ...stats,
        viewport: viewportClass(window.innerWidth),
        automated,
        left_page: leftPage,
        ...extraRef.current(),
      })
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') send()
      else tracker.show()
    }
    const onScroll = () => {
      const el = document.documentElement
      tracker.scrolled(scrollPercent(window.scrollY, window.innerHeight, el.scrollHeight))
    }
    const onTouch = () => tracker.interacted()

    // The page may already be scrolled or short enough to need no scrolling.
    onScroll()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', send)
    window.addEventListener('scroll', onScroll, { passive: true })
    for (const t of ['pointerdown', 'keydown', 'touchstart'] as const) {
      window.addEventListener(t, onTouch, { passive: true, capture: true })
    }
    return () => {
      // Leaving the route inside the app (client-side navigation) is a leave too.
      send()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', send)
      window.removeEventListener('scroll', onScroll)
      for (const t of ['pointerdown', 'keydown', 'touchstart'] as const) {
        window.removeEventListener(t, onTouch, { capture: true })
      }
    }
  }, [name, enabled])
}
