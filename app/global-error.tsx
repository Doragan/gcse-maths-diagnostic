'use client'

import { useEffect } from 'react'

/**
 * The last resort: shown when the root layout itself fails. It replaces the
 * whole document, so it uses no shared styles or helpers. Anything imported
 * here could be the thing that broke.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error)
    // Emails the founder. Written out here rather than using lib/pageFailure.ts.
    fetch('/api/client-error', {
      method: 'POST',
      keepalive: true,
      body: JSON.stringify({ kind: 'crash', page: 'whole site' }),
    }).catch(() => {})
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#f4f6f8', color: '#111827', fontFamily: 'system-ui, sans-serif' }}>
        <title>Something went wrong — Mathsense</title>
        <main style={{ maxWidth: 420, margin: '80px auto', padding: 20, textAlign: 'center' }}>
          <h1 style={{ fontSize: 22 }}>Something went wrong</h1>
          <p style={{ lineHeight: 1.6 }}>Mathsense couldn&apos;t load. Please try again.</p>
          <button
            onClick={() => window.location.reload()}
            style={{ background: '#2563eb', color: '#fff', border: 0, borderRadius: 8, padding: '12px 20px', fontSize: 16, cursor: 'pointer' }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
