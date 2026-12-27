'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { courseFor, higherOnlySkillsFor } from '../../data/courses'
import { getQualification, DEFAULT_QUALIFICATION } from '../../lib/skills/qualificationPreference'
import type { Qualification } from '../../data/courses'
import { getStudentProfile, primeStudentIdCache } from '../../lib/auth'
import { studentMastery, placementGapIds, getWeightedSkillPool, getAccessibleSkillIds, getNeedsPracticeSkillIds } from '../../lib/skills/masteryEngine'
import { getPrerequisiteTree, prerequisiteTreeWithin } from '../../lib/skills/skillGraph'
import { isPaidStudent } from '../../lib/entitlements'
import { skills } from '../../data/skills'
import { usePublishedSkillIds, isPractisable } from '../../lib/skills/publishedSkills'
import { CALCULATOR_FILTER_LABELS, calculatorValuesFor, type CalculatorFilter } from '../../lib/questions/calculator'
import { getCalculatorFilter, setCalculatorFilter, calculatorFiltersFor } from '../../lib/questions/calculatorPreference'
import { peekStop, type PacePeek } from '../../lib/track/paceClient'
import { trackEvent } from '../../lib/analytics'

import {
  colors, font, radius,
  primaryButton, secondaryButton, pageContainer,
} from '../../lib/styles'
import { throwIfFailed } from '../../lib/loadFailure'
import { useErrorPage } from '../../lib/useErrorPage'

type Tier = 'foundation' | 'higher' | 'both'

/**
 * Practice targeting mode.
 *  - auto      → algorithm chooses (free: full pool; paid: weighted to weak skills)
 *  - skill     → drill one chosen skill                    (paid only)
 *  - topic     → drill one chosen topic                    (paid only)
 *  - weakspots → session built only from needs_practice    (paid only)
 */
type FocusMode = 'auto' | 'skill' | 'topic' | 'weakspots'

const FOCUS_OPTIONS: { id: FocusMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'skill', label: 'This skill' },
  { id: 'topic', label: 'This topic' },
  { id: 'weakspots', label: 'Weak spots' },
]

type StudentProfile = {
  id: string
  display_name: string
  subscription_tier: 'free' | 'paid'
  paid_until: string | null
}

export default function PracticePage() {
  const fail = useErrorPage()
  const [startError, setStartError] = useState(false)
  const router = useRouter()
  const [tier, setTier] = useState<Tier>('foundation')
  // Defaults to Mixed (matches getCalculatorFilter()'s own SSR fallback) and
  // is corrected from localStorage in the effect below. Reading localStorage
  // directly in the initializer would mismatch server-rendered HTML during
  // hydration, since the server never sees a stored value.
  const [calcFilter, setCalcFilterState] = useState<CalculatorFilter>('mixed')
  const [qualification, setQualificationState] = useState<Qualification>(DEFAULT_QUALIFICATION)
  // Whether that correction has happened yet. The count query waits for it:
  // counting under the default Mixed and then again under the stored filter
  // put two queries in flight at once, and the slower one won — which showed
  // the Mixed count beside a Calculator-selected toggle, intermittently and
  // depending purely on which response landed last.
  const [prefsReady, setPrefsReady] = useState(false)
  const [questionCount, setQuestionCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [student, setStudent] = useState<StudentProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [focusMode, setFocusMode] = useState<FocusMode>('auto')
  const [focusSkillId, setFocusSkillId] = useState<string>('')
  const [focusTopic, setFocusTopic] = useState<string>('')
  const published = usePublishedSkillIds()
  // Arrived via "Practise your gaps" on the placement results. Free for every
  // student; resolved against the student's map in startPractice.
  const [gapSession, setGapSession] = useState(false)
  // The daily pace for one chosen skill (docs/audit/35, D7), for a student
  // without paid access: what is left today, and whether Start was refused.
  // Keyed by skill, so a pace read for one skill is never shown beside another.
  const [pace, setPace] = useState<(PacePeek & { skill: string }) | null>(null)
  const [paceBlocked, setPaceBlocked] = useState(false)

  useEffect(() => {
    if (profileLoading || focusMode !== 'skill' || !focusSkillId) return
    if (student && isPaidStudent(student)) return
    let live = true
    peekStop(focusSkillId).then(p => {
      if (!live) return
      setPace({ ...p, skill: focusSkillId })
      // Shown, not clicked: Start is disabled once the day is spent, so this
      // is where a student meets the limit. A LOAD event (lib/email/dailyDigest).
      if (!p.allowed) trackEvent('track_pace_blocked', { skill: focusSkillId, signed_in: p.signedIn })
    })
    return () => { live = false }
  }, [focusMode, focusSkillId, student, profileLoading])

  useEffect(() => {
    getStudentProfile().then(p => {
      setStudent(p)
      setProfileLoading(false)

      // Seed the session student-id cache so the first question page skips its
      // own auth.getUser() + students fetch (it would otherwise be a cache miss
      // on first load). null = resolved-but-anonymous.
      primeStudentIdCache(p?.id ?? null)

      //   /practice?focus=gaps → the placement test's gaps (any signed-in student)
      // Tier 'both' for the same reason as the paid deep links below: a gap can
      // sit in either tier.
      if (p && typeof window !== 'undefined'
        && new URLSearchParams(window.location.search).get('focus') === 'gaps') {
        setTier('both')
        setGapSession(true)
      }

      // Deep links: pre-select a focus target.
      //   /practice?skillId=<id>   → drill that skill: anyone, signed out
      //                              included. Free students go at the
      //                              track's daily pace (docs/audit/35, D7),
      //                              checked in startPractice.
      //   /practice?focus=weakspots → weak-spot blitz (paid only)
      // Tier is forced to 'both' so the target is guaranteed to be in the pool
      // regardless of which tier it belongs to.
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search)
        const skillId = params.get('skillId')
        const focus = params.get('focus')
        if (skillId) {
          setTier('both')
          setFocusMode('skill')
          setFocusSkillId(skillId)
        } else if (focus === 'weakspots' && p && isPaidStudent(p)) {
          setTier('both')
          setFocusMode('weakspots')
        }
      }
    }).catch(fail)
  }, [fail])

  // Correct the calculator filter from localStorage after mount (see the
  // state declaration above for why this isn't done in the initializer).
  useEffect(() => {
    setQualificationState(getQualification())
    // getCalculatorFilter already drops a filter that does not apply to this
    // student's qualification, so this cannot land on Non-calculator for iGCSE.
    setCalcFilterState(getCalculatorFilter())
    setPrefsReady(true)
  }, [])

  useEffect(() => {
    if (!prefsReady) return
    loadQuestionCount().catch(fail)
  }, [tier, calcFilter, prefsReady, fail])

  // Warm the question-page route bundle while the student is still choosing
  // their tier/focus, so the Start → first-question navigation only waits on
  // data, not on loading the route's JS. The bundle is shared across all ids,
  // so prefetching any one published id warms it for whichever is picked.
  useEffect(() => {
    let cancelled = false
    supabase
      .from('questions')
      .select('id')
      .eq('is_published', true)
      .limit(1)
      .then(({ data }) => {
        if (!cancelled && data && data[0]) {
          router.prefetch(`/practice/question/${data[0].id}`)
        }
      })
    return () => { cancelled = true }
  }, [router])

  // Per-(tier, calculator-filter) count cache — flipping either toggle
  // shouldn't re-query (and re-flash "Loading…") for a combination we've
  // already counted this session.
  const countCache = useRef<Map<string, number>>(new Map())
  // The selection the displayed count belongs to. Two toggles now feed this
  // query, so a student flipping between them can have several uncached
  // counts in flight at once; without this, an earlier slow response could
  // land last and leave a count that contradicts the visible selection.
  const latestCountKey = useRef('')

  async function loadQuestionCount() {
    const cacheKey = `${tier}|${calcFilter}`
    latestCountKey.current = cacheKey
    const cached = countCache.current.get(cacheKey)
    if (cached !== undefined) {
      setQuestionCount(cached)
      setLoading(false)
      return
    }
    setLoading(true)
    const skillIds = getSkillIds(tier)
    let query = supabase
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('is_published', true)
      .overlaps('skill_ids', skillIds)
    const calcValues = calculatorValuesFor(calcFilter)
    if (calcValues) query = query.in('calculator', calcValues)
    const { count, error } = await query
    // Not cached as 0, which would leave the button dead until a reload.
    throwIfFailed(error)
    const c = count ?? 0
    // Cache regardless — the number is correct for ITS key, just possibly no
    // longer the one on screen. Only the display is gated.
    countCache.current.set(cacheKey, c)
    if (latestCountKey.current !== cacheKey) return
    setQuestionCount(c)
    setLoading(false)
  }

	// Scoped to the student's qualification, chosen on /skills. 'higher' is the
	// higher-ONLY pool here, which is what makes a Higher practice session drill
	// the content a Foundation candidate never sees; the Higher COURSE is the
	// whole paper and is the 'both' case.
	function getSkillIds(t: Tier): string[] {
	  const q = getQualification()
	  if (t === 'foundation') return courseFor(q, 'foundation').skills
	  if (t === 'higher') return higherOnlySkillsFor(q)
	  return courseFor(q, 'higher').skills
	}

  async function startPractice() {
    setStartError(false)
    sessionStorage.setItem('practice_tier', tier)
    // Clear any focus from a previous session; re-set below only if a focus
    // mode actually resolves a target. This is what keeps "Next question"
    // on-target for the whole session (read in the question page).
    sessionStorage.removeItem('practice_focus_skills')
    const allSkillIds = getSkillIds(tier)

    const isPaid = student ? isPaidStudent(student) : false

    // One chosen skill is a stop on the track (docs/audit/35, D7): free
    // students and signed-out visitors may start three new ones a day. Asked
    // here, on the way in; the start itself is recorded at the first answer.
    const skillFocus = focusMode === 'skill' && focusSkillId && allSkillIds.includes(focusSkillId)
      ? focusSkillId : null
    let skillFocusOpen = isPaid
    if (skillFocus && !isPaid) {
      const peek = await peekStop(skillFocus)
      setPace({ ...peek, skill: skillFocus })
      if (!peek.allowed) {
        setPaceBlocked(true)
        trackEvent('track_pace_blocked', { skill: skillFocus, signed_in: peek.signedIn })
        return
      }
      skillFocusOpen = true
    }

    let targetSkillIds = allSkillIds

    if (student) {
      // Fetch attempts for all logged-in students (free and paid).
      // Prerequisite filtering requires knowing what the student has and hasn't mastered,
      // so we need this data even for free users.
      const { data: attempts } = await supabase
        .from('practice_attempts')
        .select('skill_ids, correct, attempted_at, kind')
        .eq('student_id', student.id)

      // The same map the dashboard shows (placement priors + L2 prerequisite
      // credit), so what the dashboard calls a gap is what selection treats as one.
      const mastery = attempts && attempts.length > 0
        ? studentMastery(attempts, getPrerequisiteTree)
        : {}

      // Filter to skills where the full prerequisite chain is either mastered or
      // in_progress. This prevents students being shown questions well above their
      // current level (e.g. quadratic equations before basic algebra).
      //
      // Scoped to the pool the student is actually working from: a prerequisite
      // outside their course is not a prerequisite of their course, and
      // blocking on one would gate a skill behind a topic they are never
      // taught. Inert for the GCSE courses, which are closed under their own
      // prerequisites — see prerequisiteTreeWithin.
      const prereqsInPool = prerequisiteTreeWithin(allSkillIds)
      const accessible = getAccessibleSkillIds(mastery, allSkillIds, prereqsInPool)

      // Safety fallback: if all skills have unmet prerequisites (shouldn't happen
      // with a well-formed curriculum that has root skills), use the full tier pool.
      const pool = accessible.length > 0 ? accessible : allSkillIds

      let focusApplied = false

      // "Practise your gaps" — FREE for every student (docs/audit/17, decision
      // 1). It targets only the gaps the placement test found that practice
      // hasn't cleared yet, so it is self-limiting: each gap leaves the set once
      // the student gets it right in practice. The ongoing weak-spot blitz stays
      // paid.
      if (gapSession) {
        const gaps = placementGapIds(mastery).filter(id => allSkillIds.includes(id))
        if (gaps.length > 0) {
          targetSkillIds = gaps
          focusApplied = true
        }
      }

      // One chosen skill: paid, or free within the day's pace (checked above).
      if (!focusApplied && skillFocus && skillFocusOpen) {
        targetSkillIds = [skillFocus]
        focusApplied = true
      }

      // Paid focus override (topic / weak-spot blitz). Only paid users can
      // steer these; the UI locks them for free users, and this guard enforces
      // it here too. An invalid/empty selection leaves focusApplied false and
      // we fall through to the default behaviour below.
      if (!focusApplied && isPaid) {
        if (focusMode === 'topic' && focusTopic) {
          const topicSkills = skills
            .filter(s => s.topic === focusTopic && allSkillIds.includes(s.id))
            .map(s => s.id)
          if (topicSkills.length > 0) {
            // Deliberate choice: if prereqs aren't met (intersection with pool is
            // empty) we still honour the topic rather than silently overriding it.
            const inPool = topicSkills.filter(id => pool.includes(id))
            targetSkillIds = inPool.length > 0 ? inPool : topicSkills
            focusApplied = true
          }
        } else if (focusMode === 'weakspots') {
          const weak = getNeedsPracticeSkillIds(mastery, allSkillIds)
          if (weak.length > 0) {
            targetSkillIds = weak
            focusApplied = true
          }
          // No weak spots yet → fall through to weighted auto below.
        }
      }

      if (!focusApplied) {
        if (isPaid && attempts && attempts.length > 0) {
          // Paid auto: weighted selection — needs_practice skills appear 3× more
          // often than in_progress/untested, mastered skills are excluded until
          // everything else is done. Targeting stays within the accessible pool.
          const weightedPool = getWeightedSkillPool(mastery, pool)
          const pickedSkill = weightedPool[Math.floor(Math.random() * weightedPool.length)]
          targetSkillIds = [pickedSkill]
        } else {
          // Free: random question from the accessible pool
          targetSkillIds = pool
        }
      } else {
        // A focus mode resolved a concrete target set. Persist it so that
        // "Next question" on the question page stays on-target for the whole
        // session (skill → same skill, topic/weakspots → varies within the set).
        // Auto mode deliberately leaves this unset, so it falls back to the
        // tier-random behaviour on the question page.
        sessionStorage.setItem('practice_focus_skills', JSON.stringify(targetSkillIds))
      }
    }
    // Anonymous users: targetSkillIds remains allSkillIds — no attempt data,
    // so prerequisite filtering is not possible — unless they came to practise
    // one skill, within the same daily pace (counted in their own browser).
    else if (skillFocus && skillFocusOpen) {
      targetSkillIds = [skillFocus]
      sessionStorage.setItem('practice_focus_skills', JSON.stringify(targetSkillIds))
    }

    const calcValues = calculatorValuesFor(calcFilter)
    let mainQuery = supabase
      .from('questions')
      .select('id')
      .eq('is_published', true)
      .overlaps('skill_ids', targetSkillIds)
    if (calcValues) mainQuery = mainQuery.in('calculator', calcValues)
    const { data } = await mainQuery

    if (!data || data.length === 0) {
      // Fallback: if the accessible pool has no questions yet, use the full
      // tier pool — but keep the calculator filter. Dropping it here would
      // silently hand a non-calc student a calculator-only question the
      // moment their narrower pool (skill focus, weak spots, ...) runs dry,
      // which is worse than just having fewer questions to fall back on.
      let fallbackQuery = supabase
        .from('questions')
        .select('id')
        .eq('is_published', true)
        .overlaps('skill_ids', allSkillIds)
      if (calcValues) fallbackQuery = fallbackQuery.in('calculator', calcValues)
      const { data: fallback } = await fallbackQuery
      if (!fallback || fallback.length === 0) { setStartError(true); return }
      const random = fallback[Math.floor(Math.random() * fallback.length)]
      router.push(`/practice/question/${random.id}`)
      return
    }

    const random = data[Math.floor(Math.random() * data.length)]
    router.push(`/practice/question/${random.id}`)
  }

  function selectFocus(mode: FocusMode) {
    // Choosing any focus ends a gap session — it would otherwise take
    // precedence in startPractice over the focus the student just picked.
    setGapSession(false)
    setPaceBlocked(false)
    if (mode === 'auto') { setFocusMode('auto'); return }
    // One skill is open to everyone at the daily pace (D7); the rest is paid.
    if (!isPaid && mode !== 'skill') {
      // Show-but-locked: send free users to upgrade, anonymous users to login.
      // Pass which locked mode they reached for — the upgrade page opens by
      // naming it, instead of showing a generic pitch to someone who asked
      // for one specific thing.
      router.push(student ? `/student/upgrade?want=${mode}` : '/student')
      return
    }
    setFocusMode(mode)
  }

  if (profileLoading) {
    return (
      <main style={pageContainer}>
        <div style={styles.card}>
          <p style={{ color: colors.textSecondary, margin: 0 }}>Loading...</p>
        </div>
      </main>
    )
  }

  const isPaid = student ? isPaidStudent(student) : false

  // Skills/topics available in the chosen tier, for the focus pickers.
  const tierSkillIds = getSkillIds(tier)
  // Only skills with a published question: choosing one with none would start
  // a session with nothing in it.
  const tierSkills = skills.filter(s => tierSkillIds.includes(s.id) && isPractisable(s.id, published))
  const tierTopics = [...new Set(tierSkills.map(s => s.topic))]

  // The daily pace for the chosen skill, when it applies (not paid).
  const skillPace = !isPaid && focusMode === 'skill' && pace && pace.skill === focusSkillId ? pace : null
  const paceSpent = paceBlocked || (skillPace !== null && !skillPace.allowed)
  const focusSkillName = skills.find(s => s.id === focusSkillId)?.name ?? focusSkillId

  // Block Start when a focus mode is selected but its target isn't chosen yet.
  const focusIncomplete =
    (focusMode === 'skill' && !focusSkillId) ||
    (focusMode === 'topic' && !focusTopic)

  return (
    <main style={pageContainer}>
      <div style={styles.card}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ fontSize: font['3xl'], fontWeight: '600', margin: 0, color: colors.textPrimary }}>
              Mathsense Practice
            </h1>
            <p style={{ fontSize: font.base, color: colors.textSecondary, margin: '4px 0 0' }}>
              {student
                ? `Welcome back, ${student.display_name}`
                : 'Practise GCSE Maths questions with instant feedback.'}
            </p>
          </div>
          {student && (
            <button
              onClick={() => router.push('/student/dashboard')}
              style={{ ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base, flexShrink: 0 }}
            >
              Dashboard
            </button>
          )}
        </div>

        {/* Tier selector, with the calculator filter beneath it as a quiet
            refinement. Grouped in one block with a tighter internal gap than
            the card's, because they are not two questions of equal weight:
            tier defines the whole session, calculator only narrows which
            questions within it are eligible. Giving the second one the same
            full-width filled control made it read as an equally consequential
            choice, and pushed the actual Start button further down the card. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <p style={{ fontSize: font.base, fontWeight: '500', color: colors.textPrimary, margin: '0 0 8px' }}>
              Choose your level
            </p>
            <div style={styles.toggle}>
              {(['foundation', 'higher', 'both'] as Tier[]).map(t => (
                <button
                  key={t}
                  onClick={() => {
                    setTier(t)
                    // Clear focus targets that may no longer exist in the new tier.
                    setFocusSkillId('')
                    setFocusTopic('')
                  }}
                  style={{
                    ...styles.toggleButton,
                    background: tier === t ? colors.primary : 'transparent',
                    color: tier === t ? '#ffffff' : colors.textSecondary,
                  }}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div style={styles.calcRow}>
            <span style={styles.calcLabel}>Calculator</span>
            <div style={styles.calcGroup}>
              {calculatorFiltersFor(qualification).map(f => {
                const selected = calcFilter === f
                return (
                  <button
                    key={f}
                    onClick={() => {
                      setCalcFilterState(f)
                      setCalculatorFilter(f)
                      // Same reasoning as the tier toggle: a focus target that had
                      // questions under the old filter may have none under the new
                      // one (e.g. a 100%-calc skill under Non-calculator).
                      setFocusSkillId('')
                      setFocusTopic('')
                    }}
                    style={{
                      ...styles.calcButton,
                      background: selected ? '#eff6ff' : 'transparent',
                      color: selected ? colors.primary : colors.textHint,
                      fontWeight: selected ? '600' : '500',
                    }}
                  >
                    {CALCULATOR_FILTER_LABELS[f]}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Gap session banner — arrived from the placement results. Free. */}
        {student && gapSession && (
          <div style={{
            padding: '12px 14px',
            borderRadius: radius.md,
            background: colors.dangerLight,
            border: `1px solid ${colors.dangerBorder}`,
            display: 'flex',
            flexDirection: 'column' as const,
            gap: '6px',
          }}>
            <p style={{ fontSize: font.base, fontWeight: '600', color: colors.dangerText, margin: 0 }}>
              Practising the gaps from your placement test
            </p>
            <p style={{ fontSize: font.sm, color: colors.textSecondary, margin: 0, lineHeight: '1.5' }}>
              Each gap clears as soon as you get it right.
            </p>
            <button
              onClick={() => setGapSession(false)}
              style={{
                alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0,
                fontSize: font.sm, color: colors.primary, cursor: 'pointer', fontFamily: 'inherit',
                textDecoration: 'underline',
              }}
            >
              Practise everything instead
            </button>
          </div>
        )}

        {/* Signed out, arrived to practise one skill (a briefing's Practise
            button, the track): name it, and the pace it goes at. */}
        {!student && focusMode === 'skill' && focusSkillId && (
          <div style={styles.focusBanner}>
            <p style={{ fontSize: font.base, fontWeight: '600', color: colors.textPrimary, margin: 0 }}>
              Practising one skill: {focusSkillName}
            </p>
            {skillPace && skillPace.allowed && <PaceNote pace={skillPace} />}
            <button onClick={() => selectFocus('auto')} style={styles.linkButton}>
              Practise everything instead
            </button>
          </div>
        )}

        {/* Focus selector. Shown to logged-in users only. One skill is open to
            every student at the daily pace (docs/audit/35, D7); topic and weak
            spots are paid, and locked for free students. Hidden entirely for
            anonymous visitors so a cold ad visitor isn't met with a padlocked
            upsell grid before seeing a single question — they get a one-tap
            start instead. */}
        {student && (
          <div>
            <p style={{ fontSize: font.base, fontWeight: '500', color: colors.textPrimary, margin: '0 0 8px' }}>
              What do you want to focus on?
            </p>

            <div style={styles.focusGrid}>
              {FOCUS_OPTIONS.map(opt => {
                const selected = focusMode === opt.id
                const locked = !isPaid && opt.id !== 'auto' && opt.id !== 'skill'
                return (
                  <button
                    key={opt.id}
                    onClick={() => selectFocus(opt.id)}
                    style={{
                      ...styles.focusButton,
                      border: `1px solid ${selected ? colors.primary : colors.border}`,
                      background: selected ? '#eff6ff' : colors.card,
                      color: locked ? colors.textHint : colors.textPrimary,
                    }}
                  >
                    {locked && <span aria-hidden="true" style={{ marginRight: 5 }}>🔒</span>}
                    {opt.label}
                  </button>
                )
              })}
            </div>

            {/* Skill picker */}
            {focusMode === 'skill' && (
              <select
                value={focusSkillId}
                onChange={e => { setFocusSkillId(e.target.value); setPaceBlocked(false) }}
                style={styles.select}
              >
                <option value="">Choose a skill…</option>
                {tierTopics.map(topic => (
                  <optgroup key={topic} label={topic}>
                    {tierSkills.filter(s => s.topic === topic).map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}

            {skillPace && skillPace.allowed && <div style={{ marginTop: 8 }}><PaceNote pace={skillPace} /></div>}

            {/* Topic picker */}
            {isPaid && focusMode === 'topic' && (
              <select
                value={focusTopic}
                onChange={e => setFocusTopic(e.target.value)}
                style={styles.select}
              >
                <option value="">Choose a topic…</option>
                {tierTopics.map(topic => (
                  <option key={topic} value={topic}>{topic}</option>
                ))}
              </select>
            )}
          </div>
        )}

        <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0 }}>
          {loading ? 'Loading...' : `${questionCount} questions available`}
        </p>

        {/* Today's new skills are used (docs/audit/35, D7). Never a dead end:
            a skill already started stays open, and so does Auto. */}
        {paceSpent && focusMode === 'skill' && (
          <div style={styles.paceSpent} role="status">
            <p style={{ fontSize: font.base, fontWeight: '600', color: colors.textPrimary, margin: 0 }}>
              You&apos;ve started {skillPace?.limit ?? 3} new skills today
            </p>
            <p style={{ fontSize: font.sm, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
              {`${focusSkillName} opens tomorrow. Today you can carry on with a skill you’ve started, or practise on Auto, which has no limit.`}
            </p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button onClick={() => selectFocus('auto')} style={styles.linkButton}>
                Practise on Auto
              </button>
              {student ? (
                <a
                  href={`/student/upgrade?want=pace&skill=${encodeURIComponent(focusSkillId)}`}
                  onClick={() => trackEvent('track_pace_upgrade_click', { skill: focusSkillId })}
                  style={styles.linkButton}
                >
                  Go unlimited
                </a>
              ) : (
                <a href="/student" style={styles.linkButton}>
                  Sign in to carry on
                </a>
              )}
            </div>
          </div>
        )}

        <button
          onClick={() => startPractice().catch(() => setStartError(true))}
          disabled={loading || !questionCount || focusIncomplete || (paceSpent && focusMode === 'skill')}
          style={{
            ...primaryButton,
            opacity: loading || !questionCount || focusIncomplete || (paceSpent && focusMode === 'skill') ? 0.6 : 1,
          }}
        >
          Start practising
        </button>
        {startError && (
          <p role="alert" style={{ fontSize: font.sm, color: colors.dangerText, margin: 0, textAlign: 'center' as const }}>
            We couldn&apos;t find a question. Check your connection and try again.
          </p>
        )}

        {/* Context note */}
        {isPaid ? (
          <p style={{ fontSize: font.sm, color: colors.textHint, margin: 0, textAlign: 'center' as const }}>
            On Auto, questions target your weakest skills first — or use the focus options above to drill a specific skill, topic, or your weak spots.
          </p>
        ) : student ? (
          <p style={{ fontSize: font.sm, color: colors.textHint, margin: 0, textAlign: 'center' as const }}>
            Questions follow your learning path.{' '}
            <button
              onClick={() => router.push('/student/upgrade')}
              style={{ background: 'none', border: 'none', color: colors.primary, fontSize: font.sm, cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
            >
              Upgrade
            </button>
            {' '}to target your weak spots automatically.
          </p>
        ) : (
          <p style={{ fontSize: font.sm, color: colors.textHint, margin: 0, textAlign: 'center' as const }}>
            Questions are selected randomly.{' '}
            <a href="/student" style={{ color: colors.primary, textDecoration: 'underline' }}>
              Log in
            </a>
            {' '}to follow your learning path and save your progress.
          </p>
        )}

      </div>
    </main>
  )
}

/** One line on the daily pace for the chosen skill (docs/audit/35, D7). */
function PaceNote({ pace }: { pace: PacePeek }) {
  const text = pace.counts
    ? `Free students start ${pace.limit} new skills a day. This will be one of them: ${pace.remaining} left today.`
    : pace.remaining === null
      ? null
      : 'You’ve practised this skill before, so carrying on doesn’t use up a new one.'
  if (!text) return null
  return <p style={{ fontSize: font.sm, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>{text}</p>
}

const styles: Record<string, React.CSSProperties> = {
  focusBanner: {
    padding: '12px 14px', borderRadius: radius.md, background: colors.cardAlt,
    border: `1px solid ${colors.border}`, display: 'flex', flexDirection: 'column', gap: '6px',
  },
  paceSpent: {
    padding: '12px 14px', borderRadius: radius.md, background: colors.warningLight,
    border: `1px solid ${colors.warningBorder}`, display: 'flex', flexDirection: 'column', gap: '8px',
  },
  linkButton: {
    alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0,
    fontSize: font.sm, fontWeight: '600', color: colors.primary, cursor: 'pointer', fontFamily: 'inherit',
    textDecoration: 'underline',
  },
  card: {
    background: colors.card,
    borderRadius: radius.lg,
    padding: '32px 28px',
    width: '100%',
    maxWidth: '480px',
    border: `1px solid ${colors.border}`,
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  toggle: {
    display: 'flex',
    borderRadius: radius.md,
    overflow: 'hidden',
    border: `1px solid ${colors.borderStrong}`,
  },
  toggleButton: {
    flex: 1,
    padding: '10px',
    border: 'none',
    fontSize: font.base,
    fontWeight: '600',
    cursor: 'pointer',
    whiteSpace: 'nowrap' as const,
  },
  // Calculator filter — a quiet inline row, not a second full-width control.
  // Wraps to its own line on narrow screens rather than squashing the labels.
  calcRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap' as const,
    gap: '4px 10px',
  },
  calcLabel: {
    fontSize: font.sm,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  calcGroup: {
    display: 'flex',
    gap: '2px',
  },
  calcButton: {
    padding: '5px 10px',
    border: 'none',
    borderRadius: radius.full,
    fontSize: font.sm,
    cursor: 'pointer',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap' as const,
  },
  focusGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
  },
  focusButton: {
    padding: '10px',
    borderRadius: radius.md,
    fontSize: font.sm,
    fontWeight: '600',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  select: {
    width: '100%',
    marginTop: '10px',
    padding: '10px',
    borderRadius: radius.md,
    border: `1px solid ${colors.borderStrong}`,
    fontSize: font.base,
    fontFamily: 'inherit',
    background: colors.card,
    color: colors.textPrimary,
  },
}