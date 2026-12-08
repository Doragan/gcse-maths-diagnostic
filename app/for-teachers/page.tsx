'use client'

import Link from 'next/link'
import SiteNav from '../../components/SiteNav'
import SiteFooter from '../../components/SiteFooter'
import { dashboardPath, useAccountNav } from '../../lib/useAccountNav'
import { trackEvent } from '../../lib/analytics'
import { TUTOR_PLAN } from '../../lib/tutorPlan'
import { colors, font, radius } from '../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// For teachers & tutors (site presentation review, step 2; 2026-12-08).
//
// Rewritten around TWO ways of working, side by side: a class teacher and a
// one-to-one tutor. The previous page led with the join-code class diagnostic,
// which has had nothing submitted since April and now lives out of the way at
// /dashboard/assessments, and never said what anything costs.
//
// Rules this copy keeps (memory: project_tutor_pricing_and_naming):
//  - The price is read from lib/tutorPlan.ts, the same table the checkout and
//    the webhook use, so this page cannot drift from what a tutor is charged.
//  - Interactive lessons are something STUDENTS work through. They are not
//    sold as teaching on the board.
//  - No parent-pays link, and no class prediction poll (not live).
//  - Schools are provisioned by hand, not self-serve: "get in touch".
//  - No verdicts on students (docs/audit/12 decision 2): nothing here says a
//    student is "struggling" or "needs support". The old mock dashboard, with
//    its red "Needs support" chips, went for that reason.
// ─────────────────────────────────────────────────────────────────────────────

const eyebrow = {
  fontSize: font.sm, fontWeight: '700', color: colors.primary, margin: '0 0 12px',
  letterSpacing: '0.08em', textTransform: 'uppercase' as const,
}
const h2 = {
  fontSize: 'clamp(22px, 3.5vw, 32px)', fontWeight: '800', color: colors.textPrimary,
  margin: '0 0 14px', letterSpacing: '-0.02em', lineHeight: '1.2',
}
const lead = { fontSize: font.md, color: colors.textSecondary, margin: 0, lineHeight: '1.7' }
const primaryLink = {
  background: colors.primary, color: '#fff', padding: '13px 28px', borderRadius: radius.md,
  fontSize: font.lg, fontWeight: '800', textDecoration: 'none', display: 'inline-block',
}
const secondaryLink = {
  background: '#fff', border: `2px solid ${colors.borderStrong}`, color: colors.textPrimary,
  padding: '11px 24px', borderRadius: radius.md, fontSize: font.base, fontWeight: '700',
  textDecoration: 'none', display: 'inline-block',
}

type Point = { title: string; body: string; href?: string; linkText?: string; event?: string }

const CLASS_POINTS: Point[] = [
  {
    title: 'A live session with no pupil logins',
    body: 'Pupils join on any device with a code and a first name. You pick the skills, they answer, and you see the class’s answers as they come in, including the common mistakes. It deletes itself at the end of the school day.',
  },
  {
    title: 'Homework that marks itself',
    body: 'Set questions on chosen skills to a class. Every answer is marked straight away, with feedback on the specific mistake, and you see which questions the class got wrong and why.',
  },
  {
    title: 'Feedback sheets from a marked paper',
    body: 'Type in the marks from a past paper and download a one-page sheet for each pupil: what went well, what to work on, and questions to practise.',
  },
  {
    title: 'The class, skill by skill',
    body: 'Mastery across every GCSE topic for each pupil with an account, and the mistakes the class is making most.',
  },
]

const TUTOR_POINTS: Point[] = [
  {
    title: 'Each student on one page',
    body: 'Their mastery across the course, topic by topic, what they practised this week and when they were last active. Open it before a session and you know where to start.',
  },
  {
    title: 'Work between sessions',
    body: 'Set questions on the skills you covered together (a class can be a single student), so the practice carries on after the session, and see how it went before you next meet.',
  },
  {
    title: 'A track they follow on their own',
    body: 'Students work through interactive lessons and practice in order, a few new steps a day, so there is always a next thing to do.',
  },
  {
    title: `Cover them for ${TUTOR_PLAN.price} a ${TUTOR_PLAN.period}`,
    body: `Optional. Up to ${TUTOR_PLAN.coveredSeats} of your students get the full student plan, so nobody has to pay for it separately. Cancel any time.`,
  },
]

function PointList({ points }: { points: Point[] }) {
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column' as const, gap: '18px' }}>
      {points.map(p => (
        <li key={p.title}>
          <h3 style={{ fontSize: font.md, fontWeight: '700', color: colors.textPrimary, margin: '0 0 4px' }}>{p.title}</h3>
          <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: '1.65' }}>{p.body}</p>
        </li>
      ))}
    </ul>
  )
}

export default function ForTeachersPage() {
  const account = useAccountNav()
  const signedIn = account.state === 'signedIn'
  const myDashboard = account.state === 'signedIn' ? dashboardPath(account.role) : '/auth'

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', background: '#f8fafc', minHeight: '100dvh' }}>

      <SiteNav audience="teacher" />

      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <section style={{
        padding: 'clamp(48px, 9vw, 88px) 24px',
        background: '#ffffff',
        borderBottom: `1px solid ${colors.border}`,
      }}>
        <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center' as const }}>
          <p style={{ ...eyebrow, margin: '0 0 14px' }}>For teachers &amp; tutors</p>
          <h1 style={{ fontSize: 'clamp(30px, 5vw, 48px)', fontWeight: '800', color: colors.textPrimary, margin: '0 0 20px', lineHeight: '1.1', letterSpacing: '-0.03em' }}>
            See where each student is, and give them the right next question.
          </h1>
          <p style={{ fontSize: 'clamp(15px, 2.5vw, 18px)', color: colors.textSecondary, margin: '0 0 12px', lineHeight: '1.7' }}>
            GCSE maths practice that marks every answer and explains every mistake, with a
            dashboard that shows you each student’s progress, skill by skill.
          </p>
          <p style={{ fontSize: font.md, color: colors.textPrimary, fontWeight: '600', margin: '0 0 32px', lineHeight: '1.6' }}>
            {`Free for teachers and tutors. ${TUTOR_PLAN.price} a ${TUTOR_PLAN.period} covers up to ${TUTOR_PLAN.coveredSeats} of your students.`}
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' as const }}>
            <Link
              href={signedIn ? myDashboard : '/auth?mode=signup'}
              onClick={() => trackEvent('teacher_hero_signup_clicked')}
              style={primaryLink}
            >
              {signedIn ? 'My dashboard →' : 'Create a free teacher account →'}
            </Link>
          </div>
          <p style={{ fontSize: font.base, color: colors.textSecondary, margin: '22px 0 0', lineHeight: 1.6 }}>
            <Link href="/demo" onClick={() => trackEvent('teacher_hero_tour_clicked')} style={{ color: colors.primary, fontWeight: '600' }}>
              Take the 10-minute tour
            </Link>
            {' or read the '}
            <Link href="/guide" onClick={() => trackEvent('teacher_hero_guide_clicked')} style={{ color: colors.primary, fontWeight: '600' }}>
              15-minute quick start
            </Link>
            .
          </p>
        </div>
      </section>

      {/* ── Two ways of working ──────────────────────────────────────────────
          Side by side, so a class teacher and a tutor each find their own
          column without reading the other's. Stacks on a phone (flex-wrap). */}
      <section style={{ padding: 'clamp(48px, 8vw, 80px) 24px' }}>
        <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
          <h2 style={{ ...h2, textAlign: 'center' as const, margin: '0 0 36px' }}>
            However you teach
          </h2>
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' as const, alignItems: 'stretch' }}>
            {[
              { id: 'class', label: 'Teaching a class', intro: 'For a lesson, homework and the paper you have just marked.', points: CLASS_POINTS },
              { id: 'tutor', label: 'Tutoring one to one', intro: 'For keeping track of each student between sessions.', points: TUTOR_POINTS },
            ].map(col => (
              <div key={col.id} style={{
                flex: '1 1 380px',
                background: '#ffffff',
                borderRadius: radius.lg,
                border: `1px solid ${colors.border}`,
                padding: 'clamp(22px, 4vw, 32px)',
              }}>
                <p style={eyebrow}>{col.label}</p>
                <p style={{ fontSize: font.base, color: colors.textSecondary, margin: '0 0 22px', lineHeight: '1.6' }}>{col.intro}</p>
                <PointList points={col.points} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Free marking tool ───────────────────────────────────────────────────
          The only thing on this page a teacher can USE with no account, no
          class and no setup, so it keeps its own panel.

          The copy says what the tool does NOT do (nothing is saved, and only a
          few papers are loaded) on purpose. A teacher who clicks through
          expecting their own November mock and finds three AQA Foundation papers
          bounces and does not come back; one who was told first might still try
          it on a past paper. ───────────────────────────────────────────────── */}
      <section style={{ padding: '0 24px clamp(48px, 8vw, 80px)' }}>
        <div style={{
          maxWidth: '1000px', margin: '0 auto', boxSizing: 'border-box' as const,
          background: '#ffffff', borderRadius: radius.lg,
          border: `2px solid ${colors.primary}`,
          padding: 'clamp(24px, 4vw, 36px)',
        }}>
          <p style={eyebrow}>Free, no account needed</p>
          <h2 style={{ ...h2, fontSize: 'clamp(22px, 3.5vw, 30px)' }}>
            Already marked a paper? Turn it into feedback sheets.
          </h2>
          <p style={{ ...lead, margin: '0 0 10px', maxWidth: '640px' }}>
            Enter the marks you already have (type them in or paste a CSV) and download
            a sheet for every student: what went well, what to work on, and questions to
            practise. One page each, ready to hand out. No sign-up, and no limit on how
            many papers you do.
          </p>
          <p style={{ fontSize: font.base, color: colors.textHint, margin: '0 0 24px', lineHeight: '1.65', maxWidth: '640px' }}>
            Nothing is saved, so there is nothing to cancel. AQA Foundation papers to
            begin with, with more being added. An account is what lets you keep the
            marks and compare one paper with the next.
          </p>
          <Link href="/mark" onClick={() => trackEvent('teacher_free_marking_clicked')} style={primaryLink}>
            Mark a paper →
          </Link>
        </div>
      </section>

      {/* ── What students do ─────────────────────────────────────────────────── */}
      <section style={{ padding: 'clamp(48px, 8vw, 80px) 24px', background: '#ffffff', borderTop: `1px solid ${colors.border}` }}>
        <div style={{ maxWidth: '720px', margin: '0 auto', textAlign: 'center' as const }}>
          <p style={eyebrow}>What your students do</p>
          <h2 style={h2}>Practice they can get on with alone</h2>
          <p style={{ ...lead, margin: '0 0 28px' }}>
            Every answer is marked on the spot, and a wrong one gets feedback on the mistake
            behind it, not just the right answer. Interactive lessons walk them through a topic
            a step at a time, and the learning track lines up what to do next. Their mastery
            builds skill by skill, and you see it on your dashboard.
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' as const }}>
            <Link href="/skills" onClick={() => trackEvent('teacher_skills_clicked')} style={secondaryLink}>
              Browse the skills and lessons
            </Link>
            <Link href="/demo/dashboard/student" onClick={() => trackEvent('teacher_student_demo_clicked')} style={secondaryLink}>
              See a student’s dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* ── What it costs ────────────────────────────────────────────────────── */}
      <section style={{ padding: 'clamp(48px, 8vw, 80px) 24px', borderTop: `1px solid ${colors.border}` }}>
        <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
          <h2 style={{ ...h2, textAlign: 'center' as const, margin: '0 0 32px' }}>What it costs</h2>
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' as const, alignItems: 'stretch' }}>
            {[
              {
                id: 'free',
                label: 'For you',
                price: 'Free',
                body: 'Every teacher tool: classes, live sessions, homework, feedback sheets and each student’s progress. No trial, no card.',
              },
              {
                id: 'tutor',
                label: 'For your students',
                price: `${TUTOR_PLAN.price} a ${TUTOR_PLAN.period}`,
                body: `Optional. Up to ${TUTOR_PLAN.coveredSeats} of your students get the full student plan: practice on any skill or whole topic, weak-spot sessions, progress over time, no daily limit on the learning track, and unlimited mini-exams. Start it from your dashboard; cancel any time.`,
              },
              {
                id: 'school',
                label: 'For a school',
                price: 'Talk to us',
                body: 'Covering a department or a whole year group is set up with you directly.',
              },
            ].map(tier => (
              <div key={tier.id} style={{
                flex: '1 1 260px',
                background: '#ffffff',
                borderRadius: radius.lg,
                border: `1px solid ${tier.id === 'tutor' ? colors.primary : colors.border}`,
                padding: '24px',
              }}>
                <p style={{ ...eyebrow, margin: '0 0 6px' }}>{tier.label}</p>
                <p style={{ fontSize: font['2xl'], fontWeight: '800', color: colors.textPrimary, margin: '0 0 10px' }}>{tier.price}</p>
                <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: '1.65' }}>{tier.body}</p>
                {tier.id === 'school' && (
                  <p style={{ margin: '14px 0 0' }}>
                    <Link href="/contact?from=for_teachers_school" onClick={() => trackEvent('teacher_contact_clicked')} style={{ color: colors.primary, fontWeight: '600' }}>
                      Get in touch
                    </Link>
                  </p>
                )}
              </div>
            ))}
          </div>
          <p style={{ fontSize: font.sm, color: colors.textHint, textAlign: 'center' as const, margin: '18px 0 0', lineHeight: '1.6' }}>
            {`The first ${TUTOR_PLAN.coveredSeats} students to join your classes are covered. Anyone can still join after that; they use the free plan.`}
          </p>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────────── */}
      <section style={{
        padding: 'clamp(48px, 8vw, 80px) 24px',
        background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
        textAlign: 'center' as const,
      }}>
        <div style={{ maxWidth: '560px', margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(24px, 4vw, 36px)', fontWeight: '800', color: '#ffffff', margin: '0 0 16px', letterSpacing: '-0.02em' }}>
            {signedIn ? 'Pick up where you left off' : 'Try it with your own students'}
          </h2>
          <p style={{ fontSize: font.md, color: 'rgba(255,255,255,0.85)', margin: '0 0 32px', lineHeight: '1.65' }}>
            {signedIn
              ? 'Your dashboard has everything above. Questions about a school? Get in touch.'
              : 'A free account takes a minute. Or take the tour first, with a sample class.'}
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' as const }}>
            <Link
              href={signedIn ? myDashboard : '/auth?mode=signup'}
              onClick={() => trackEvent('teacher_bottom_signup_clicked')}
              style={{ ...primaryLink, background: '#ffffff', color: colors.primary }}
            >
              {signedIn ? 'My dashboard' : 'Create a free account'}
            </Link>
            <Link
              href={signedIn ? '/contact?from=for_teachers_bottom' : '/demo'}
              onClick={() => trackEvent(signedIn ? 'teacher_bottom_contact_clicked' : 'teacher_demo_tour_clicked')}
              style={{
                ...primaryLink, background: 'transparent', color: '#ffffff', fontWeight: '700',
                border: '2px solid rgba(255,255,255,0.5)',
              }}
            >
              {signedIn ? 'Get in touch' : 'Take the tour'}
            </Link>
          </div>
          {!signedIn && (
            <p style={{ fontSize: font.base, color: 'rgba(255,255,255,0.85)', margin: '22px 0 0' }}>
              Already have an account?{' '}
              <Link href="/auth" style={{ color: '#ffffff', fontWeight: '700' }}>Log in</Link>
            </p>
          )}
        </div>
      </section>

      <SiteFooter />

    </div>
  )
}
