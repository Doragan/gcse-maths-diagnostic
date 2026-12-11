'use client'

/**
 * Auto-tracks a page_view event on every navigation.
 * Drop this into the root layout — it never renders any DOM.
 */

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { trackEvent, captureAttribution } from '../lib/analytics'
import { titleForPath, normalizePath, hasRouteTitle } from '../lib/pageTitles'
import { useHumanSignal } from '../lib/engagement/useHumanSignal'

export default function Analytics() {
  const pathname = usePathname()
  // One event per session when a person first touches the page (bots do not).
  useHumanSignal()

  useEffect(() => {
    // Set the tab title from our central map, since most pages are client
    // components and can't export Next metadata. Sent as an explicit
    // page_title property too, so the stored title is right regardless of tab
    // timing.
    const title = titleForPath(pathname)
    // A route with its own server-side title keeps it (see hasRouteTitle).
    if (!hasRouteTitle(pathname)) document.title = title

    // First-touch campaign capture (idempotent — first hit of the session wins),
    // so the landing utm_*/gclid is recorded before the page_view fires.
    captureAttribution()
    // Send the normalised route, never the raw path — a parent-pay token in
    // `/pay/<token>` must not land in analytics_events.
    trackEvent('page_view', { path: normalizePath(pathname), page_title: title })
  }, [pathname])

  return null
}
