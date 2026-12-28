'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import GridCanvas from '../practice/GridCanvas'
import type { HomeLearn } from '../../lib/homeContent'
import { investigatePath } from '../../lib/skills/slug'
import { HOME_INVESTIGATION_SKILL, HOME_LEARN_SECTION } from '../../lib/homeInvestigation'
import { trackEvent } from '../../lib/analytics'
import type { Rendered } from '../../lib/demoQuestions'
import { colors, font, radius } from '../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// The homepage middle: learn it, practise it, know what's next (site
// presentation review, step 3).
//
// Replaces two generic sections ("Everything you need to revise smarter" with
// emoji cards, and a "how it works" that repeated the hero). Each panel shows
// the REAL thing, in keeping with the "It remembers" section below it:
//
//  - Learn it: a section of the home interactive lesson, its own figure and
//    its own predict question, resolved from the lesson data. It links into
//    that section, which a signed-out visitor can open (the free preview,
//    lib/skills/lessonPreview.ts, covers the section you arrive at).
//  - Practise it: a question from the live demo pool with one of its traps,
//    and the feedback that trap actually gets.
//  - Know what's next: the track's own NextStop card. Signed out, it shows
//    the first stop of the default course.
// ─────────────────────────────────────────────────────────────────────────────

// The track card reads the lesson registry (for its links), which the homepage
// bundle must not carry, so it arrives as its own chunk after the page paints.
// Its data is fetched in the browser anyway, so nothing is lost by skipping SSR.
const NextStop = dynamic(() => import('../track/NextStop'), { ssr: false })

const panel: React.CSSProperties = {
  flex: '1 1 290px',
  background: '#ffffff',
  borderRadius: radius.lg,
  border: `1px solid ${colors.border}`,
  padding: '22px',
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  minWidth: 0,
}
const step: React.CSSProperties = {
  fontSize: font.sm, fontWeight: '700', color: colors.primary, margin: 0,
  letterSpacing: '0.08em', textTransform: 'uppercase',
}
const heading: React.CSSProperties = { fontSize: font.lg, fontWeight: '700', color: colors.textPrimary, margin: 0 }
const body: React.CSSProperties = { fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: '1.65' }

export default function LearnPractiseNext({ example, learn: LEARN }: {
  example: Rendered | null
  /** Resolved on the server: lib/homeContent.ts. */
  learn: HomeLearn | null
}) {
  const trap = example?.traps[0] ?? null
  const lessonHref = `${investigatePath(HOME_INVESTIGATION_SKILL)}?section=${HOME_LEARN_SECTION + 1}`

  return (
    <section style={{ padding: 'clamp(48px, 8vw, 80px) 24px', background: '#f8fafc' }}>
      <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
        <h2 style={{
          fontSize: 'clamp(24px, 4vw, 36px)', fontWeight: '800', textAlign: 'center' as const,
          color: colors.textPrimary, margin: '0 0 12px', letterSpacing: '-0.02em',
        }}>
          Learn it, practise it, know what&rsquo;s next
        </h2>
        <p style={{ ...body, textAlign: 'center' as const, maxWidth: '600px', margin: '0 auto 40px', fontSize: font.md }}>
          Every topic works the same way, from the first idea to exam questions.
        </p>

        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' as const, alignItems: 'stretch' }}>

          {/* ── Learn it ──────────────────────────────────────────────────── */}
          <div style={panel}>
            <p style={step}>1 · Learn it</p>
            <h3 style={heading}>Work the idea out for yourself</h3>
            <p style={body}>
              Interactive lessons ask you to predict first, then try values and see the rule appear.
            </p>
            {LEARN && (
              <Link
                href={lessonHref}
                onClick={() => trackEvent('home_learn_panel_clicked', { skill: HOME_INVESTIGATION_SKILL })}
                style={{ textDecoration: 'none', color: 'inherit', display: 'block', marginTop: 'auto' }}
              >
                <div style={{ border: `1px solid ${colors.border}`, borderRadius: radius.md, padding: '12px', background: colors.cardAlt }}>
                  <p style={{ fontSize: font.sm, fontWeight: '600', color: colors.textSecondary, margin: '0 0 8px' }}>
                    {`Straight-line graphs · ${LEARN.title}`}
                  </p>
                  <div style={{ maxWidth: '240px', margin: '0 auto', pointerEvents: 'none' }}>
                    <GridCanvas grid={LEARN.figure} value={[]} readOnly />
                  </div>
                  <p style={{ fontSize: font.base, fontWeight: '600', color: colors.textPrimary, margin: '10px 0 8px' }}>
                    {LEARN.prompt}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: '6px' }}>
                    {LEARN.options.map(o => (
                      <span key={o} style={{
                        border: `1px solid ${colors.borderStrong}`, borderRadius: radius.sm, background: '#fff',
                        padding: '4px 10px', fontSize: font.sm, color: colors.textPrimary,
                      }}>{o}</span>
                    ))}
                  </div>
                  <p style={{ fontSize: font.sm, fontWeight: '700', color: colors.primary, margin: '12px 0 0' }}>
                    Try this lesson →
                  </p>
                </div>
              </Link>
            )}
          </div>

          {/* ── Practise it ───────────────────────────────────────────────── */}
          <div style={panel}>
            <p style={step}>2 · Practise it</p>
            <h3 style={heading}>Feedback on the mistake you made</h3>
            <p style={body}>
              A wrong answer isn&rsquo;t just marked wrong. If it&rsquo;s a common slip, you&rsquo;re told which one.
            </p>
            {example && trap && (
              <div style={{ border: `1px solid ${colors.border}`, borderRadius: radius.md, padding: '12px', background: colors.cardAlt, marginTop: 'auto' }}>
                <div
                  style={{ fontSize: font.base, color: colors.textPrimary, lineHeight: '1.6' }}
                  className="question-html" dangerouslySetInnerHTML={{ __html: example.questionHtml }}
                />
                <p style={{ fontSize: font.sm, color: colors.textSecondary, margin: '10px 0 6px' }}>
                  {'Someone answers '}
                  <strong style={{ color: colors.dangerText }} dangerouslySetInnerHTML={{ __html: trap.answer }} />
                </p>
                <div
                  style={{
                    fontSize: font.sm, color: colors.textPrimary, lineHeight: '1.6',
                    background: colors.warningLight, border: `1px solid ${colors.warningBorder}`,
                    borderRadius: radius.sm, padding: '8px 10px',
                  }}
                  dangerouslySetInnerHTML={{ __html: trap.response }}
                />
              </div>
            )}
          </div>

          {/* ── Know what's next ──────────────────────────────────────────── */}
          <div style={panel}>
            <p style={step}>3 · Know what&rsquo;s next</p>
            <h3 style={heading}>A track through the whole course</h3>
            <p style={body}>
              Topics in a sensible order, a few new steps a day, and it remembers where you got to.
            </p>
            <div style={{ marginTop: 'auto' }}>
              <NextStop from="home" />
            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
