import Link from 'next/link'
import { font } from '../lib/styles'

/**
 * The one footer for the public pages: landing, /for-teachers, /skills,
 * /guide, /about.
 *
 * The landing page and /for-teachers each used to carry their own copy, with
 * different links (the teacher one pointed at the class diagnostic, the
 * landing one at the student skill check), and every other public page had
 * none. So the pages a visitor could only reach by luck stayed that way:
 * /guide, /demo and /about were linked from no public page at all.
 *
 * Grouped by who is looking, not by what the pages are: a student wants the
 * learning, a teacher or tutor wants the teaching tools.
 */

const GROUPS: { heading: string; links: { label: string; href: string }[] }[] = [
  {
    heading: 'Learn',
    links: [
      { label: 'Practise', href: '/practice' },
      { label: 'Skills & lessons', href: '/skills' },
      { label: 'Your track', href: '/track' },
      { label: '5-minute skill check', href: '/student/diagnostic' },
    ],
  },
  {
    heading: 'Teach',
    links: [
      { label: 'For teachers & tutors', href: '/for-teachers' },
      { label: 'Guided tour', href: '/demo' },
      { label: 'Quick start guide', href: '/guide' },
      { label: 'Mark a paper', href: '/mark' },
    ],
  },
  {
    heading: 'Mathsense',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact?from=footer' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
  },
]

export default function SiteFooter() {
  return (
    <footer style={{ background: '#0f172a', padding: '44px 24px 32px' }}>
      <div style={{ maxWidth: '760px', margin: '0 auto' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '28px 24px',
          marginBottom: '32px',
        }}>
          {GROUPS.map(g => (
            <nav key={g.heading} aria-label={g.heading}>
              <p style={{
                fontSize: font.sm, fontWeight: '700', color: 'rgba(255,255,255,0.85)',
                margin: '0 0 12px', letterSpacing: '0.06em', textTransform: 'uppercase',
              }}>
                {g.heading}
              </p>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {g.links.map(l => (
                  <li key={l.href}>
                    <Link href={l.href} style={{ color: 'rgba(255,255,255,0.6)', textDecoration: 'none', fontSize: font.sm }}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div style={{
          borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '20px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px',
        }}>
          <Link href="/" style={{ fontSize: font.xl, fontWeight: '800', color: '#ffffff', textDecoration: 'none', letterSpacing: '-0.02em' }}>
            Mathsense
          </Link>
          <p style={{ fontSize: font.sm, color: 'rgba(255,255,255,0.35)', margin: 0 }}>
            © 2026 Mathsense
          </p>
        </div>
      </div>
    </footer>
  )
}
