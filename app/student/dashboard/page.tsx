'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { signOut, getUser, primeStudentIdCache } from '../../../lib/auth'
import { supabase } from '../../../lib/supabase'
import { trackEvent } from '../../../lib/analytics'
import { studentMastery, placementGapIds, type MasteryStatus, type SkillMastery } from '../../../lib/skills/masteryEngine'
import { skillsById, getPrerequisiteTree } from '../../../lib/skills/skillGraph'
import { buildProgressSeries, type ProgressSeries } from '../../../lib/skills/progressSeries'
import { computeWeeklyGoal, daysToGoal, WEEKLY_GOAL, type WeeklyGoalProgress } from '../../../lib/skills/weeklyGoal'
import { skills } from '../../../data/skills'
import { fetchPublishedSkillIds, isPractisable } from '../../../lib/skills/publishedSkills'
import { isPaidStudent } from '../../../lib/entitlements'
import { fetchMyClassGrant } from '../../../lib/classGrant'
import { finishedInvestigations } from '../../../lib/investigationCompletions'
import { investigatePath } from '../../../lib/skills/slug'
import FeedbackWidget from '../../../components/FeedbackWidget'
import ProgressChart from '../../../components/ProgressChart'
import CourseSetupCard from '../../../components/CourseSetupCard'
import ResumeLesson from '../../../components/track/ResumeLesson'
import { applyAccountCourse } from '../../../lib/skills/accountCourse'
import { shouldAskForCourse } from '../../../lib/skills/courseSetup'
import {
  colors, font, radius, card,
  primaryButton, secondaryButton, sectionTitle,
} from '../../../lib/styles'
import { throwIfFailed } from '../../../lib/loadFailure'
import { useErrorPage } from '../../../lib/useErrorPage'

// ── Types ─────────────────────────────────────────────────────────────────────

type StudentProfile = {
  id: string
  display_name: string
  subscription_tier: 'free' | 'paid'
  paid_until: string | null
  /** Set only for monthly subscribers — used to gate the "Manage subscription" link. */
  stripe_customer_id: string | null
  /** Set only while a recurring subscription exists — the gate on "Manage subscription". */
  stripe_subscription_id: string | null
  /** The course they are sitting, or null when never asked. 20261016_student_course.sql. */
  course_id: string | null
  /** The class arm of the entitlement union — see lib/classGrant.ts. */
  activeClassMembership?: boolean
}

type ExtendedStatus = MasteryStatus | 'not_started'
type SkillWithMastery = { skillId: string; mastery: SkillMastery | null }
type TopicGroup = { topic: string; skills: SkillWithMastery[] }

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_STYLE: Record<ExtendedStatus, { label: string; bg: string; color: string; border: string }> = {
  needs_practice: { label: 'Needs practice', bg: colors.dangerLight,  color: colors.dangerText,  border: colors.dangerBorder },
  in_progress:    { label: 'In progress',    bg: colors.warningLight, color: colors.warningText, border: colors.warningBorder },
  mastered:       { label: 'Mastered',       bg: colors.successLight, color: colors.successText, border: colors.successBorder },
  not_started:    { label: 'Not started',    bg: colors.cardAlt,      color: colors.textHint,    border: colors.border },
}

const TOPIC_COLORS: Record<string, string> = {
  'Number':               '#7c3aed',
  'Algebra':              colors.primary,
  'Shape and Space':      '#ea580c',
  'Ratio and Proportion': '#0891b2',
  'Probability and Data': colors.success,
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function StudentDashboardPage() {
  const fail = useErrorPage()
  const router = useRouter()
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  // Whether to ask which exam they are sitting. Resolved once the profile is
  // in, so the card never flashes at a student who already has a course.
  const [askCourse, setAskCourse] = useState(false)
  const [topicGroups, setTopicGroups] = useState<TopicGroup[]>([])
  const [totalAttempts, setTotalAttempts] = useState(0)
  const [correctAttempts, setCorrectAttempts] = useState(0)
  const [masteredCount, setMasteredCount] = useState(0)
  const [needsPracticeCount, setNeedsPracticeCount] = useState(0)
  const [weakSpots, setWeakSpots] = useState<{ id: string; name: string }[]>([])
  // Placement-test gaps not yet cleared by practice — practisable free.
  const [placementGaps, setPlacementGaps] = useState(0)
  const [progressSeries, setProgressSeries] = useState<ProgressSeries | null>(null)
  const [weekly, setWeekly] = useState<WeeklyGoalProgress | null>(null)
  const [hideUntested, setHideUntested] = useState(false)
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [pendingAssignments, setPendingAssignments] = useState(0)
  /**
   * Investigations finished, most recent first (docs/audit/32 D3). Skill ids,
   * named through skillsById rather than the investigation registry, which
   * carries every investigation's whole content and would load it all here.
   */
  const [finishedInv, setFinishedInv] = useState<string[]>([])
  // Practice-reminder email opt-in (lives in auth user_metadata). Read once on
  // load, toggled here — the off-switch matching the signup checkbox + the
  // unsubscribe link.
  const [emailReminders, setEmailReminders] = useState(false)
  const [savingReminders, setSavingReminders] = useState(false)

  useEffect(() => {
    (async () => {
      // Resolve the auth user once, then fetch the profile and the attempts in
      // parallel. They're independent — practice_attempts keys on the auth uid,
      // which is also the students PK — so there's no need to await the profile
      // before starting the attempts query (turns 3 sequential round trips into 2).
      const user = await getUser()
      if (!user) { router.push('/student'); return }
      setEmailReminders(Boolean(user.user_metadata?.email_reminders))

      // Started now and awaited when the topic map is built, so it runs
      // alongside the profile and attempts rather than after them.
      const publishedIds = fetchPublishedSkillIds()

      // This page reads the students row directly rather than through
      // getStudentProfile(), so it has to fetch the class grant itself. Same
      // batch, no extra latency: the RPC identifies the caller and depends on
      // nothing else here.
      // Started now and set when it lands: nothing below waits on it.
      finishedInvestigations(user.id).then(setFinishedInv)

      const [{ data: p, error: profileError }, { data: attempts, error: attemptsError }, activeClassMembership] = await Promise.all([
        supabase.from('students').select('*').eq('id', user.id).single(),
        supabase
          .from('practice_attempts')
          .select('skill_ids, correct, attempted_at, kind')
          .eq('student_id', user.id),
        fetchMyClassGrant(),
      ])

      throwIfFailed(profileError)
      // Showing none would look as though their work had been lost.
      throwIfFailed(attemptsError)
      if (!p) { router.push('/student'); return }
      setProfile({ ...p, activeClassMembership })
      // This page reads the students row directly rather than through
      // getStudentProfile(), which is where an account course is normally
      // pushed into the per-browser preferences. So it has to do it here too,
      // or a student who lands on the dashboard first keeps whatever course
      // that browser last had until they open a page that does go through it.
      applyAccountCourse(p)
      setAskCourse(shouldAskForCourse(p.course_id))
      // Seed the session student-id cache so a later dashboard → practice →
      // question hop skips its own auth.getUser() + students fetch.
      primeStudentIdCache(p.id)

      if (attempts && attempts.length > 0) {
        setTotalAttempts(attempts.length)
        setCorrectAttempts(attempts.filter((a: any) => a.correct).length)
        setWeekly(computeWeeklyGoal(attempts))
        setProgressSeries(buildProgressSeries(attempts, getPrerequisiteTree))

        // THE student map: practice with L2 prerequisite credit, plus the
        // placement test's priors. The placement results screen and practice
        // selection use the same function, so all three agree (docs/audit/17).
        const augmented = studentMastery(attempts, getPrerequisiteTree)

        setMasteredCount(Object.values(augmented).filter(m => m.status === 'mastered').length)
        setNeedsPracticeCount(Object.values(augmented).filter(m => m.status === 'needs_practice').length)
        setWeakSpots(
          Object.values(augmented)
            .filter(m => m.status === 'needs_practice')
            .map(m => ({ id: m.skillId, name: skillsById[m.skillId]?.name ?? m.skillId }))
        )
        setPlacementGaps(placementGapIds(augmented).length)

        // Build groups from ALL skills (not just attempted), preserving skills.ts
        // order — less any skill with no published question to practise yet.
        const published = await publishedIds
        const groupMap: Record<string, SkillWithMastery[]> = {}
        for (const skill of skills) {
          if (!isPractisable(skill.id, published)) continue
          if (!groupMap[skill.topic]) groupMap[skill.topic] = []
          groupMap[skill.topic].push({ skillId: skill.id, mastery: augmented[skill.id] ?? null })
        }
        setTopicGroups(Object.entries(groupMap).map(([topic, skillList]) => ({ topic, skills: skillList })))
      }

      // Pending assignments badge — count targeted assignments with 0 attempts.
      // Silently ignored if the assignments table doesn't exist yet.
      try {
        const [{ data: asgns }, { data: aa }] = await Promise.all([
          supabase.from('assignments').select('id'),
          supabase.from('assignment_attempts').select('assignment_id').eq('student_id', user.id),
        ])
        if (asgns) {
          const startedIds = new Set((aa ?? []).map((a: any) => a.assignment_id as string))
          setPendingAssignments(asgns.filter((a: any) => !startedIds.has(a.id as string)).length)
        }
      } catch { /* assignments table not yet created — skip */ }

      setLoading(false)
    })().catch(fail)
  }, [fail])

  function toggleTopic(topic: string) {
    setExpandedTopics(prev => {
      const next = new Set(prev)
      if (next.has(topic)) next.delete(topic)
      else next.add(topic)
      return next
    })
  }

  async function handleSignOut() {
    await signOut()
    router.push('/student')
  }

  // Flip the practice-reminder opt-in. Stored in the auth user's metadata — the
  // same flag the re-engagement cron reads and the unsubscribe link clears.
  async function toggleEmailReminders() {
    const next = !emailReminders
    setSavingReminders(true)
    setEmailReminders(next) // optimistic
    const { error } = await supabase.auth.updateUser({ data: { email_reminders: next } })
    if (error) {
      setEmailReminders(!next) // revert on failure
    } else {
      trackEvent('email_reminders_toggled', { on: next })
    }
    setSavingReminders(false)
  }

  if (loading) {
    return (
      <main style={styles.page}>
        <p style={{ color: colors.textSecondary }}>Loading...</p>
      </main>
    )
  }

  if (!profile) return null

  const isPaid = isPaidStudent(profile)

  // One skill: open to every student, deep-linked into the Practice page
  // pre-targeted. Free students go at the track's daily pace (docs/audit/35,
  // D7), which the Practice page checks and explains. Weak spots stay paid:
  // free users are routed to upgrade.
  function drillSkill(skillId: string) {
    trackEvent('dashboard_practice_skill_clicked', { skill_id: skillId, paid: isPaid })
    router.push(`/practice?skillId=${encodeURIComponent(skillId)}`)
  }
  function blitzWeakSpots() {
    if (!isPaid) {
      trackEvent('dashboard_weakspots_locked_clicked', { paid: false })
      router.push('/student/upgrade')
      return
    }
    trackEvent('dashboard_weakspots_clicked', { paid: true })
    router.push('/practice?focus=weakspots')
  }

  // Opens the Stripe billing portal (update card / cancel) for monthly subscribers.
  async function manageSubscription() {
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/stripe/portal', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${session?.access_token}` },
    })
    const data = await res.json()
    if (data.url) {
      window.location.href = data.url
    } else {
      alert(data.error ?? 'Could not open the billing portal. Please try again.')
    }
  }

  const accuracy = totalAttempts > 0
    ? Math.round((correctAttempts / totalAttempts) * 100)
    : null

  // `weekly` stays null until the attempts land (and for a student with none at
  // all), so the card reads as a fresh week rather than blank.
  const weeklyAnswered = weekly?.answered ?? 0
  const weeklyStreak = weekly?.streak ?? 0
  const weeklyMet = weekly?.met ?? false
  // Days still to practise on. Only ever surfaced when the COUNT is already
  // there: otherwise "1 more day" would compete with the questions number and
  // say two things at once in a 60px column.
  const weeklyDaysToGo = weekly ? daysToGoal(weekly) : 0
  const weeklyCountDone = weeklyAnswered >= (weekly?.goal ?? WEEKLY_GOAL)

  const hasAttempts = totalAttempts > 0

  // ── First-time / empty state ─────────────────────────────────────────────
  if (!hasAttempts) {
    return (
      <main style={styles.page}>

        {/* Minimal header */}
        <div style={styles.header}>
          <h1 style={{ fontSize: font['2xl'], fontWeight: '600', margin: 0, color: colors.textPrimary }}>
            Mathsense
          </h1>
          <div className="dash-nav" style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => router.push('/student/classes')}
              style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
            >
              My classes
            </button>
            <AssignmentsButton count={pendingAssignments} onClick={() => router.push('/student/assignments')} />
            <button
              onClick={() => router.push('/account')}
              style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
            >
              Account
            </button>
            <button
              onClick={handleSignOut}
              style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
            >
              Sign out
            </button>
          </div>
        </div>

        {/* Which exam they are sitting — shown until the account has a course
            or they decline. Above the CTA on this branch deliberately: a
            student who has not practised yet is about to pick a placement test
            or a practice session, and both are scoped by the answer. */}
        {askCourse && (
          <CourseSetupCard studentId={profile.id} onDone={() => setAskCourse(false)} />
        )}

        {/* Back to the lesson whose preview they signed up from, if they did. */}
        <ResumeLesson />

        {/* Welcome + CTA card */}
        <div style={styles.welcomeCard}>
          <div style={styles.welcomeInner}>
            <div>
              <h2 style={{ fontSize: font['2xl'], fontWeight: '600', color: colors.textPrimary, margin: '0 0 8px' }}>
                Welcome, {profile.display_name}
              </h2>
              <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: '1.6' }}>
                Answer practice questions and Mathsense will track which skills you have
                mastered and which ones need more work.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={() => { trackEvent('dashboard_placement_test_clicked', { paid: isPaid }); router.push('/student/diagnostic') }}
                style={primaryButton}
              >
                Take a placement test
              </button>
              <button
                onClick={() => { trackEvent('dashboard_practice_without_test_clicked', { paid: isPaid }); router.push('/practice') }}
                style={secondaryButton}
              >
                Start practising without a test
              </button>
              <p style={{ fontSize: font.sm, color: colors.textHint, margin: 0, lineHeight: '1.5' }}>
                The placement test takes 5–10 minutes and gives Mathsense a
                starting picture of your strengths and gaps. You can also skip it
                and let your profile build up through practice.
              </p>
            </div>
          </div>
        </div>

        {/* What you will see */}
        <div style={card}>
          <h2 style={{ ...sectionTitle, marginBottom: '16px' }}>What you will see here</h2>
          <div style={styles.featureGrid}>
            <Feature
              label="Questions answered"
              description="A running count of every question you have attempted."
            />
            <Feature
              label="Accuracy"
              description="Your percentage of correct answers overall."
            />
            <Feature
              label="Skill mastery"
              description="Each skill marked Needs practice, In progress, or Mastered based on your recent answers."
            />
            <Feature
              label="Targeted practice"
              description="Upgrade to let Mathsense automatically focus on your weakest skills."
            />
          </div>
        </div>

        {/* General feedback */}
        <FeedbackWidget context="student_dashboard" userId={profile.id} />

      </main>
    )
  }

  // ── Returning student with data ──────────────────────────────────────────
  return (
    <main style={styles.page}>

      {/* Header */}
      <div style={styles.header}>
        <h1 style={{ fontSize: font['2xl'], fontWeight: '600', margin: 0, color: colors.textPrimary }}>
          Mathsense
        </h1>
        <div className="dash-nav" style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => { trackEvent('dashboard_practice_nav_clicked', { paid: isPaid }); router.push('/practice') }}
            style={{ ...primaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
          >
            Practice
          </button>
          <button
            onClick={() => { trackEvent('dashboard_skills_nav_clicked', { paid: isPaid }); router.push('/skills') }}
            style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
          >
            Skills
          </button>
          <button
            onClick={() => { trackEvent('dashboard_miniexam_nav_clicked', { paid: isPaid }); router.push('/student/exam') }}
            style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
          >
            Mini-exam
          </button>
          <button
            onClick={() => router.push('/student/classes')}
            style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
          >
            Classes
          </button>
          <AssignmentsButton count={pendingAssignments} onClick={() => router.push('/student/assignments')} />
          {/* The only student-side route to /account. Without it a student could
              not change their password or close their own account, on an account
              they own. */}
          <button
            onClick={() => router.push('/account')}
            style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
          >
            Account
          </button>
          <button
            onClick={handleSignOut}
            style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
          >
            Sign out
          </button>
        </div>
      </div>

      <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0 }}>
        Welcome back, <strong>{profile.display_name}</strong>
      </p>

      {/* Same card for a returning student, below the greeting rather than
          above it: they came here to see their progress, not to fill in a form. */}
      {askCourse && (
        <CourseSetupCard studentId={profile.id} onDone={() => setAskCourse(false)} />
      )}

      {/* Back to the lesson whose preview they logged in from, if they did. */}
      <ResumeLesson />

      {/* Weak spots — paid: one-tap blitz of needs_practice skills.
          Free: same card, shown locked (blurred list) as an upgrade nudge. */}
      {needsPracticeCount > 0 && (
        <div style={card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
            <h2 style={{ ...sectionTitle, margin: 0 }}>Weak spots</h2>
            {!isPaid && <LockBadge />}
          </div>
          <p style={{ fontSize: font.sm, color: colors.textHint, margin: '2px 0 12px' }}>
            {needsPracticeCount} skill{needsPracticeCount !== 1 ? 's' : ''} need{needsPracticeCount === 1 ? 's' : ''} practice
            {isPaid ? '. Practise them all in one session.' : '. Upgrade to drill them in one targeted session.'}
          </p>
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px',
            ...(isPaid ? {} : { filter: 'blur(4px)', userSelect: 'none' as const, pointerEvents: 'none' as const }),
          }}>
            {weakSpots.slice(0, 8).map(w => (
              <span key={w.id} style={styles.chip}>{w.name}</span>
            ))}
          </div>
          {/* Placement gaps are practisable free (docs/audit/17, decision 1);
              the ongoing weak-spot blitz stays paid. */}
          {!isPaid && placementGaps > 0 && (
            <button
              onClick={() => {
                trackEvent('dashboard_placement_gaps_clicked', { gaps: placementGaps, paid: false })
                router.push('/practice?focus=gaps')
              }}
              style={{ ...primaryButton, marginBottom: '8px' }}
            >
              Practise your {placementGaps} placement gap{placementGaps !== 1 ? 's' : ''} (free)
            </button>
          )}
          <button
            onClick={blitzWeakSpots}
            style={!isPaid && placementGaps > 0 ? secondaryButton : primaryButton}
          >
            {isPaid ? 'Blitz weak spots' : '🔒 Upgrade to blitz these'}
          </button>
        </div>
      )}

      {/* Stats */}
      <div style={card}>
        <h2 style={sectionTitle}>Overview</h2>
        <div style={styles.statsGrid}>
          <Stat label="Questions" value={totalAttempts.toString()} />
          <Stat label="Accuracy" value={accuracy !== null ? `${accuracy}%` : '—'} />
          <Stat
            label="Mastered"
            value={masteredCount.toString()}
            color={masteredCount > 0 ? colors.successText : undefined}
          />
          {/*
            The weekly goal doubles as the streak: the value is this week's
            progress, the label is the run of weeks behind it. A student with no
            attempts sees "0/10" rather than a dash — a target to hit reads as an
            invitation in a way an empty counter does not.

            Label kept terse because this grid is four fixed columns — 60px each
            on a 375px phone, which is already the limit for "Questions". Measured:
            "🔥 3 weeks" holds one line like its neighbours, where "🔥 3-week
            streak" wrapped to three.
          */}
          <Stat
            label={
              // A student who did the whole count in one sitting is NOT done —
              // the goal is 10 across 2 days. Without this the card would show
              // "12/10" in a neutral colour and explain nothing.
              weeklyCountDone && weeklyDaysToGo > 0
                ? `${weeklyDaysToGo} more day${weeklyDaysToGo === 1 ? '' : 's'}`
                : weeklyStreak > 0 ? `🔥 ${weeklyStreak} week${weeklyStreak === 1 ? '' : 's'}` : 'This week'
            }
            value={`${weeklyAnswered}/${WEEKLY_GOAL}`}
            color={
              weeklyMet ? colors.successText
              : weeklyStreak > 0 ? colors.warningText
              : undefined
            }
          />
        </div>
      </div>

      {/* Skills by topic */}
      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
          <h2 style={{ ...sectionTitle, margin: 0 }}>Skills</h2>
          <button
            onClick={() => setHideUntested(h => !h)}
            style={{
              fontSize: font.sm,
              color: colors.primary,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '0',
              fontFamily: 'inherit',
              fontWeight: '500',
            }}
          >
            {hideUntested ? 'Show all skills' : 'Hide untested'}
          </button>
        </div>
        <p style={{ fontSize: font.sm, color: colors.textHint, margin: '2px 0 14px' }}>
          Mastered = 4 correct in last 5 attempts. Tap a topic to expand.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {topicGroups.map(group => {
            const color = TOPIC_COLORS[group.topic] ?? colors.primary
            const isExpanded = expandedTopics.has(group.topic)
            const masteredInTopic = group.skills.filter(s => s.mastery?.status === 'mastered').length
            const needsWorkInTopic = group.skills.filter(s => s.mastery?.status === 'needs_practice').length
            const attemptedInTopic = group.skills.filter(s => s.mastery !== null).length
            const totalInTopic = group.skills.length

            const visibleSkills = hideUntested
              ? group.skills.filter(s => s.mastery !== null)
              : group.skills

            if (hideUntested && visibleSkills.length === 0) return null

            return (
              <div key={group.topic} style={{
                borderRadius: radius.md,
                border: `1px solid ${isExpanded ? color + '50' : colors.border}`,
                overflow: 'hidden',
              }}>

                {/* Accordion header */}
                <button
                  onClick={() => {
                    trackEvent('dashboard_skills_topic_toggled', { topic: group.topic, expanded: !isExpanded, paid: isPaid })
                    toggleTopic(group.topic)
                  }}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    background: isExpanded ? color + '08' : colors.card,
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    textAlign: 'left' as const,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  {/* Colour accent bar */}
                  <div style={{ width: 4, height: 28, borderRadius: 2, background: color, flexShrink: 0 }} />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: font.md, fontWeight: '700', color }}>{group.topic}</div>
                    <div style={{ fontSize: font.sm, color: colors.textHint, marginTop: '1px' }}>
                      {attemptedInTopic === 0
                        ? `${totalInTopic} skills — not started`
                        : needsWorkInTopic > 0
                          ? `${masteredInTopic}/${totalInTopic} mastered · ${needsWorkInTopic} need work`
                          : `${masteredInTopic}/${totalInTopic} mastered`
                      }
                    </div>
                  </div>

                  {/* Mini progress bar + chevron */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <div style={{ width: 56, height: 5, background: colors.cardAlt, borderRadius: radius.full, overflow: 'hidden' }}>
                      <div style={{
                        height: '100%',
                        borderRadius: radius.full,
                        width: `${Math.round(masteredInTopic / totalInTopic * 100)}%`,
                        background: color,
                      }} />
                    </div>
                    <span style={{ fontSize: font.sm, color: colors.textHint, width: '10px' }}>
                      {isExpanded ? '▾' : '▸'}
                    </span>
                  </div>
                </button>

                {/* Expanded skill list */}
                {isExpanded && (
                  <div style={{ padding: '4px 10px 10px', background: color + '04' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      {visibleSkills.map(({ skillId, mastery }) => {
                        const skill = skillsById[skillId]
                        if (!skill) return null
                        const status: ExtendedStatus = mastery?.status ?? 'not_started'
                        const s = STATUS_STYLE[status]
                        return (
                          <div key={skillId} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px 10px',
                            borderRadius: radius.md,
                            background: colors.card,
                            border: `1px solid ${colors.border}`,
                            gap: '10px',
                          }}>
                            <span style={{ fontSize: font.base, color: colors.textPrimary, flex: 1 }}>
                              {skill.name}
                              {/* Say where a starting status came from, so a
                                  Mastered or Needs practice the student hasn't
                                  practised yet isn't a mystery. */}
                              {mastery?.source === 'placement' && (
                                <span style={{ display: 'block', fontSize: '11px', color: colors.textHint, marginTop: '1px' }}>
                                  From your placement test
                                </span>
                              )}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                              {/* Dots show a practice window; a placement prior has none. */}
                              {mastery && !mastery.inferred && !mastery.source && mastery.recentAttempts > 0 && (
                                <ProgressDots
                                  correct={mastery.recentCorrect}
                                  mastered={mastery.status === 'mastered'}
                                />
                              )}
                              <span style={{
                                fontSize: '11px',
                                fontWeight: '600',
                                padding: '2px 8px',
                                borderRadius: radius.full,
                                background: s.bg,
                                color: s.color,
                                border: `1px solid ${s.border}`,
                                whiteSpace: 'nowrap' as const,
                              }}>
                                {s.label}
                              </span>
                              <button
                                onClick={() => drillSkill(skillId)}
                                title={`Practise ${skill.name}`}
                                aria-label={`Practise ${skill.name}`}
                                style={styles.drillButton}
                              >
                                ▶
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Investigations finished. Only when there are some: an empty list
          would advertise a thing to collect, which they are not. */}
      {finishedInv.length > 0 && (
        <div style={card}>
          <h2 style={{ ...sectionTitle, margin: '0 0 4px' }}>Investigations you’ve finished</h2>
          <p style={{ fontSize: font.sm, color: colors.textHint, margin: '0 0 12px' }}>
            Rules you worked out for yourself. Open one again any time.
          </p>
          <ul style={{ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {finishedInv.map(id => (
              <li key={id}>
                <a
                  href={investigatePath(id)}
                  style={{ fontSize: font.base, color: colors.primary, fontWeight: 600, textDecoration: 'none' }}
                >
                  <span aria-hidden="true" style={{ color: colors.successText, marginRight: '6px' }}>✓</span>
                  {skillsById[id]?.name ?? id}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Progress-over-time — every student gets the mastered-skills line.
          Premium adds the cumulative accuracy line and activity bars. */}
      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
          <h2 style={{ ...sectionTitle, margin: 0 }}>Progress over time</h2>
          {!isPaid && <LockBadge />}
        </div>

        {progressSeries ? (
          <>
            <p style={{ fontSize: font.sm, color: colors.textHint, margin: '0 0 14px' }}>
              {isPaid
                ? 'How your mastered skills, accuracy and activity have changed over time.'
                : 'How your mastered skills have grown over time.'}
            </p>
            <ProgressChart
              series={progressSeries}
              showAccuracy={isPaid}
              showActivity={isPaid}
            />
            {!isPaid && (
              <button
                onClick={() => { trackEvent('dashboard_progress_unlock_clicked', { paid: false }); router.push('/student/upgrade') }}
                style={{ ...primaryButton, marginTop: '16px' }}
              >
                🔒 Unlock accuracy &amp; activity trends
              </button>
            )}
          </>
        ) : (
          <p style={{ fontSize: font.sm, color: colors.textHint, margin: '6px 0 0' }}>
            Your progress chart appears once you&apos;ve practised on a couple of
            different days. Keep going!
          </p>
        )}
      </div>

      {/* Manage subscription — recurring subscribers only.
          Gated on stripe_subscription_id, not stripe_customer_id. It used to be
          the customer id, which worked only because the exam pass stored none;
          now that a one-off purchase records its customer (so the buyer can be
          traced back to Stripe at all), that test would offer a portal with
          nothing in it. The subscription id is the thing that actually means
          "something recurring exists", and the webhook nulls it on cancel. */}
      {/* Paying personally AND covered by a class (docs/audit/36, B6): both
          stand, per the union rule. Tell them, and never cancel for them. */}
      {profile.stripe_subscription_id && profile.activeClassMembership && (
        <p style={{ fontSize: font.sm, color: colors.textSecondary, textAlign: 'center' as const, margin: '4px 0 0', lineHeight: '1.6' }}>
          A class you&apos;re in also covers the full plan, so you could cancel your own
          subscription. Nothing changes unless you do.
        </p>
      )}
      {/* Not gated on isPaid: after a failed payment the account looks unpaid,
          and that is exactly when the card needs updating. */}
      {profile.stripe_subscription_id && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '4px' }}>
          <button
            onClick={manageSubscription}
            style={{
              background: 'none',
              border: 'none',
              color: colors.textSecondary,
              fontSize: font.sm,
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: 0,
              fontFamily: 'inherit',
            }}
          >
            Manage subscription
          </button>
        </div>
      )}

      {/* Email-reminder preference — opt-in/out of practice-reminder emails */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px',
        padding: '12px 16px',
        borderRadius: radius.md,
        border: `1px solid ${colors.border}`,
        background: colors.cardAlt,
      }}>
        <div>
          <p style={{ fontSize: font.base, color: colors.textPrimary, margin: 0, fontWeight: '500' }}>
            Practice-reminder emails
          </p>
          <p style={{ fontSize: font.sm, color: colors.textHint, margin: '2px 0 0' }}>
            {emailReminders
              ? 'On — we’ll occasionally nudge you to keep practising.'
              : 'Off — we won’t email you reminders.'}
          </p>
        </div>
        <button
          onClick={toggleEmailReminders}
          disabled={savingReminders}
          aria-pressed={emailReminders}
          style={{
            ...secondaryButton,
            width: 'auto',
            padding: '8px 16px',
            fontSize: font.base,
            opacity: savingReminders ? 0.6 : 1,
            color: emailReminders ? colors.dangerText : colors.primary,
            borderColor: emailReminders ? colors.dangerBorder : colors.primary,
          }}
        >
          {emailReminders ? 'Turn off' : 'Turn on'}
        </button>
      </div>

      {/* General feedback */}
      <FeedbackWidget context="student_dashboard" userId={profile.id} />

      {/* Dev-only reset — never visible in production */}
      {process.env.NODE_ENV === 'development' && profile && (
        <div style={{
          marginTop: '8px',
          padding: '12px 16px',
          borderRadius: radius.md,
          border: `1px dashed ${colors.border}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}>
          <span style={{ fontSize: font.sm, color: colors.textHint }}>
            🛠 Dev only
          </span>
          <button
            onClick={async () => {
              if (!confirm('Delete all practice attempts for this account?')) return
              const res = await fetch('/api/dev/reset-progress', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId: profile.id }),
              })
              if (!res.ok) {
                const { error } = await res.json()
                alert(`Reset failed: ${error}`)
                return
              }
              window.location.reload()
            }}
            style={{
              fontSize: font.sm,
              color: colors.dangerText,
              background: colors.dangerLight,
              border: `1px solid ${colors.dangerBorder}`,
              borderRadius: radius.sm,
              padding: '4px 12px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontWeight: '600',
            }}
          >
            Reset progress
          </button>
        </div>
      )}

    </main>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

/**
 * Five squares showing how many of the last 5 attempts were correct.
 * Green when mastered (≥4/5), blue otherwise.
 */
function ProgressDots({ correct, mastered }: { correct: number; mastered: boolean }) {
  const fill = mastered ? colors.success : colors.primary
  const fillBorder = mastered ? colors.successBorder : colors.primary
  return (
    <div style={{ display: 'flex', gap: '2px' }} title={`${correct}/5 correct`}>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} style={{
          width: 7,
          height: 7,
          borderRadius: 1,
          background: i < correct ? fill : colors.cardAlt,
          border: `1px solid ${i < correct ? fillBorder : colors.border}`,
        }} />
      ))}
    </div>
  )
}

function LockBadge() {
  return (
    <span style={{
      fontSize: '11px',
      fontWeight: '700',
      padding: '2px 8px',
      borderRadius: radius.full,
      background: colors.cardAlt,
      color: colors.textHint,
      whiteSpace: 'nowrap' as const,
    }}>
      🔒 Premium
    </span>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '12px' }}>
      <span style={{ fontSize: font['2xl'], fontWeight: '700', color: color ?? colors.textPrimary }}>
        {value}
      </span>
      <span style={{ fontSize: font.sm, color: colors.textHint }}>
        {label}
      </span>
    </div>
  )
}

function AssignmentsButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={onClick}
        style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }}
      >
        Assignments
      </button>
      {count > 0 && (
        <span style={{
          position: 'absolute',
          top: '-7px',
          right: '-7px',
          background: colors.danger,
          color: '#fff',
          fontSize: '10px',
          fontWeight: '700',
          borderRadius: '9999px',
          minWidth: '18px',
          height: '18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 4px',
          lineHeight: '1',
          pointerEvents: 'none',
        }}>
          {count}
        </span>
      )}
    </div>
  )
}

function Feature({ label, description }: { label: string; description: string }) {
  return (
    <div style={{
      padding: '14px 16px',
      borderRadius: radius.md,
      background: colors.cardAlt,
      border: `1px solid ${colors.border}`,
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
    }}>
      <span style={{ fontSize: font.base, fontWeight: '600', color: colors.textPrimary }}>
        {label}
      </span>
      <span style={{ fontSize: font.sm, color: colors.textSecondary, lineHeight: '1.5' }}>
        {description}
      </span>
    </div>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '640px',
    margin: '0 auto',
    padding: '24px 20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: '10px',
  },
  welcomeCard: {
    background: colors.card,
    borderRadius: radius.lg,
    border: `1px solid ${colors.border}`,
    padding: '28px',
  },
  welcomeInner: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  featureGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
  },
  chip: {
    fontSize: font.sm,
    fontWeight: '600',
    padding: '4px 10px',
    borderRadius: radius.full,
    background: colors.dangerLight,
    color: colors.dangerText,
    border: `1px solid ${colors.dangerBorder}`,
    whiteSpace: 'nowrap' as const,
  },
  drillButton: {
    fontSize: '12px',
    lineHeight: 1,
    // 44px is the smallest comfortable tap. The margin stops it making rows taller.
    width: 44,
    height: 44,
    margin: '-6px -4px -6px 0',
    borderRadius: radius.sm,
    border: `1px solid ${colors.border}`,
    background: colors.card,
    color: colors.textSecondary,
    cursor: 'pointer',
    fontFamily: 'inherit',
    flexShrink: 0,
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr 1fr',
    gap: '16px',
  },
}
