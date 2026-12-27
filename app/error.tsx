'use client'

import { useEffect } from 'react'
import { trackEvent } from '../lib/analytics'
import { pageFailureKind, reportPageFailure } from '../lib/pageFailure'
import { normalizePath } from '../lib/pageTitles'
import {
  colors, font, pageContainer, narrowCard, pageTitle, primaryButton, secondaryButton,
} from '../lib/styles'

/**
 * Shown when a screen crashes, or when its data could not be loaded
 * (lib/useErrorPage.ts). The header-free layout is deliberate:
 * whatever failed may be something the header needs too.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
    // So failures can be counted. The message is left out: it can quote what
    // was being loaded, and analytics must not hold anything about a person.
    const kind = pageFailureKind(error)
    trackEvent('error_page_shown', {
      path: normalizePath(window.location.pathname),
      kind,
      ...(error.digest ? { digest: error.digest } : {}),
    })
    // Separately, because this is what emails the founder.
    reportPageFailure(kind)
  }, [error])

  return (
    <main style={pageContainer}>
      <div style={narrowCard} role="alert">
        <h1 style={pageTitle}>Something went wrong</h1>
        <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: '1.6' }}>
          We couldn&apos;t load this page. Check your internet connection, then try again.
        </p>
        {/* reset, not retry: these pages load their own data in the browser, so
            starting the screen afresh is the retry. */}
        <button onClick={reset} style={primaryButton}>Try again</button>
        {/* A full page load, not a <Link>: the app itself may be what broke. */}
        <button onClick={() => { window.location.href = '/' }} style={secondaryButton}>
          Go to the homepage
        </button>
        <p style={{ fontSize: font.sm, color: colors.textHint, margin: 0, lineHeight: '1.6' }}>
          If it keeps happening, email{' '}
          <a href="mailto:hello@mathsense.net" style={{ color: colors.primary }}>hello@mathsense.net</a>.
        </p>
      </div>
    </main>
  )
}
