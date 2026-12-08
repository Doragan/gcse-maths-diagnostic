'use client'

import Link from 'next/link'
import SiteNav from '../../components/SiteNav'
import SiteFooter from '../../components/SiteFooter'
import { investigatedSkillIds } from '../../data/investigations'
import { briefedSkillIds } from '../../data/skillBriefings'
import { skillsById } from '../../lib/skills/skillGraph'
import { colors, font, radius } from '../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// About — what Mathsense is now.
//
// The old page said "We're starting with a diagnostic tool", and its list of
// where we were going (unlimited practice with feedback, regular skill checks,
// targeted tasks, feedback sheets) described things that had since shipped. It
// also offered a Ko-fi donation beside a paid subscription, which reads as a
// mixed message to a parent deciding whether to pay.
//
// Every count is read from the data, as the landing page does, so the page
// cannot drift out of date again as content is added.
// ─────────────────────────────────────────────────────────────────────────────

const SKILL_COUNT = Object.keys(skillsById).length
const LESSON_COUNT = investigatedSkillIds().length
const BRIEFING_COUNT = briefedSkillIds().length

const p: React.CSSProperties = { fontSize: font.md, lineHeight: 1.7, color: colors.textPrimary, margin: '0 0 14px' }
const h2: React.CSSProperties = { fontSize: font['2xl'], fontWeight: '700', letterSpacing: '-0.01em', margin: '40px 0 12px' }
const box: React.CSSProperties = {
  background: colors.card, border: `1px solid ${colors.border}`, borderRadius: radius.lg, padding: '18px 20px',
}
const link: React.CSSProperties = { color: colors.primary, fontWeight: '600' }

export default function AboutPage() {
  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', background: '#f8fafc', minHeight: '100dvh', color: colors.textPrimary }}>
      <SiteNav />

      <main style={{ maxWidth: '720px', margin: '0 auto', padding: '48px 24px 72px' }}>
        <h1 style={{ fontSize: font['3xl'], fontWeight: '800', letterSpacing: '-0.02em', margin: '0 0 14px' }}>
          About Mathsense
        </h1>
        <p style={{ ...p, fontSize: font.lg, color: colors.textSecondary }}>
          Mathsense is GCSE and International GCSE maths practice that knows the mistakes students
          actually make. Get a question wrong and it tells you which mistake it was, not just that
          the answer was wrong.
        </p>

        <h2 style={h2}>What&rsquo;s here</h2>
        <div style={{ display: 'grid', gap: '12px' }}>
          <div style={box}>
            <p style={{ ...p, fontWeight: '700', margin: '0 0 6px' }}>Practice that names the mistake</p>
            <p style={{ ...p, margin: 0, color: colors.textSecondary }}>
              Questions for Foundation and Higher, with a worked explanation after every answer.
              All {SKILL_COUNT} skills are tracked from &lsquo;not started&rsquo; to &lsquo;mastered&rsquo;.{' '}
              <Link href="/practice" style={link}>Start practising</Link>
            </p>
          </div>
          <div style={box}>
            <p style={{ ...p, fontWeight: '700', margin: '0 0 6px' }}>Lessons and exam briefings</p>
            <p style={{ ...p, margin: 0, color: colors.textSecondary }}>
              {LESSON_COUNT} interactive lessons where you predict, try values and find the rule yourself,
              and {BRIEFING_COUNT} exam briefings on how to spot a question and what it gets confused with.
              More are being written.{' '}
              <Link href="/skills" style={link}>See them all</Link>
            </p>
          </div>
          <div style={box}>
            <p style={{ ...p, fontWeight: '700', margin: '0 0 6px' }}>A track through the course</p>
            <p style={{ ...p, margin: 0, color: colors.textSecondary }}>
              Every skill in an order where each one comes after what it builds on, with the next one
              to do picked out for you.{' '}
              <Link href="/track" style={link}>See your track</Link>
            </p>
          </div>
          <div style={box}>
            <p style={{ ...p, fontWeight: '700', margin: '0 0 6px' }}>For teachers and tutors</p>
            <p style={{ ...p, margin: 0, color: colors.textSecondary }}>
              Run a lesson on the board with no pupil logins, turn a marked paper into feedback
              sheets, and see which skills each student has secured.{' '}
              <Link href="/for-teachers" style={link}>Find out more</Link>
            </p>
          </div>
        </div>

        <h2 style={h2}>Help shape it</h2>
        <p style={p}>
          Mathsense is being built with the teachers, tutors and students who use it. If something is
          wrong, confusing or missing, that is the most useful thing you can tell us.
        </p>
        <Link
          href="/contact?from=about"
          style={{
            display: 'inline-block', background: colors.primary, color: '#fff', padding: '12px 24px',
            borderRadius: radius.md, fontSize: font.base, fontWeight: '700', textDecoration: 'none',
          }}
        >
          Get in touch →
        </Link>
      </main>

      <SiteFooter />
    </div>
  )
}
