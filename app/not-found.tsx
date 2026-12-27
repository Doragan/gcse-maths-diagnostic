import Link from 'next/link'
import { colors, font, pageContainer, narrowCard, pageTitle, primaryButton } from '../lib/styles'

export default function NotFound() {
  return (
    <main style={pageContainer}>
      <div style={narrowCard}>
        <h1 style={pageTitle}>Page not found</h1>
        <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: '1.6' }}>
          The link may be old, or there may be a typo in the address.
        </p>
        <Link href="/" style={{ ...primaryButton, textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }}>
          Go to the homepage
        </Link>
      </div>
    </main>
  )
}
