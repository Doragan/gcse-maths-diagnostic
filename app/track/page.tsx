'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import SiteNav from '../../components/SiteNav'
import { masteredSet, useTrack, type TrackState } from '../../components/track/useTrack'
import { courseFor } from '../../data/courses'
import { hasBriefing } from '../../data/skillBriefings'
import { hasInvestigation } from '../../data/investigations'
import { hasWorkedExample } from '../../data/workedExamples'
import { trackEvent } from '../../lib/analytics'
import { skillsById } from '../../lib/skills/skillGraph'
import { skillPath } from '../../lib/skills/slug'
import { openingFor } from '../../lib/skills/skillEntry'
import { getQualification } from '../../lib/skills/qualificationPreference'
import { getTier, setTier as persistTier } from '../../lib/skills/tierPreference'
import type { Tier } from '../../lib/skills/examProfile'
import { colors, font, radius, primaryButton, SITE_NAV_HEIGHT } from '../../lib/styles'
import {
  missingPrerequisites, nextStop, placeOf, readyUnits, stopStatus, unitStrand, type StopStatus,
} from '../../lib/track/track'
import { peekToday } from '../../lib/track/paceClient'
import type { TrackUnit } from '../../data/tracks'

// ─────────────────────────────────────────────────────────────────────────────
// The track page (docs/audit/35, §4 increment 2): a course's units and their
// stops in text and ticks, one stop glowing as next, and the other units that
// are ready beside it (D2).
//
// - Status comes from the same mastery every other surface uses, so placement
//   ticks off what the student already knows and the glow starts after it.
// - Soft gates (D2): every stop is open. A stop whose prerequisites are not
//   mastered names them, and offers them first, when the student opens it.
// - Stops link to their opening (an investigation, else a worked example:
//   openingFor in lib/skills/skillEntry.ts) where there is one, else the skill
//   page; whatever those pages allow free and paid students is unchanged.
//
// Events: track_view (on load, so a LOAD event), track_stop_open (a stop
// expanded) and track_stop_start (a stop followed, with where from).
// ─────────────────────────────────────────────────────────────────────────────

const stopHref = (id: string) => openingFor(id)?.href ?? skillPath(id)
/** What the glowing stop's button says it starts with. */
const START_WITH = { investigation: 'Start with the investigation', workedExample: 'Start with the worked example' } as const
const startLabel = (id: string) => { const o = openingFor(id); return o ? START_WITH[o.kind] : 'Start' }
const nameOf = (id: string) => skillsById[id]?.name ?? id
const prerequisitesOf = (id: string) => skillsById[id]?.prerequisites ?? []
const strandOf = (unit: TrackUnit) => unitStrand(unit, id => skillsById[id]?.topic)

type StartFrom = 'next' | 'ready' | 'list' | 'prerequisite'

export default function TrackPage() {
  const [tier, setTierState] = useState<Tier>('foundation')
  const [version, setVersion] = useState(0)
  const [qualification, setQualification] = useState<string>('gcse')
  // The preferences live in localStorage, which the server render cannot read:
  // seeding them once on mount avoids a hydration mismatch, as /skills does.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setTierState(getTier()); setQualification(getQualification()) }, [])
  const track = useTrack(version)

  function changeTier(next: Tier) {
    if (next === tier) return
    persistTier(next)
    setTierState(next)
    setVersion(v => v + 1)
    trackEvent('track_course_change', { tier: next })
  }

  return (
    <>
      <SiteNav />
      <main style={styles.page}>
        <header>
          <h1 style={styles.title}>Your track</h1>
          <p style={styles.sub}>
            Every skill on your course, in an order where each one comes after what it builds on.
            Go in order, or start anywhere.
          </p>
        </header>

        {qualification === 'gcse' && (
          <div role="group" aria-label="Which paper are you sitting?" style={styles.toggle}>
            {(['foundation', 'higher'] as Tier[]).map(t => (
              <button
                key={t}
                onClick={() => changeTier(t)}
                aria-pressed={tier === t}
                style={{ ...styles.toggleButton, ...(tier === t ? styles.toggleOn : {}) }}
              >
                {t === 'foundation' ? 'Foundation' : 'Higher'}
              </button>
            ))}
          </div>
        )}

        {track === undefined
          ? <p style={styles.muted}>Loading your track…</p>
          : track ? <Track track={track} /> : <NoTrackYet />}
      </main>
    </>
  )
}

/** A course with no track (iGCSE today). */
function NoTrackYet() {
  const course = courseFor(getQualification(), getTier())
  return (
    <p style={styles.muted}>
      There isn&apos;t a track for {course.name} yet. Every skill is on the{' '}
      <Link href="/skills" style={styles.inlineLink}>skills page</Link> in the meantime.
    </p>
  )
}

function Track({ track }: { track: TrackState }) {
  const mastered = useMemo(() => masteredSet(track), [track])
  const courseSkills = useMemo(() => track.units.flatMap(u => u.skills), [track])
  const glowing = nextStop(track.units, { mastered, practisable: track.practisable })
  const ready = readyUnits(track.units, {
    mastered, glowing, courseSkills, prerequisitesOf, practisable: track.practisable, strandOf,
  })
  const total = courseSkills.length
  const done = courseSkills.filter(s => mastered.has(s)).length
  const glowPlace = glowing ? placeOf(track.units, glowing) : null

  const viewed = useRef(false)
  useEffect(() => {
    if (viewed.current) return
    viewed.current = true
    trackEvent('track_view', {
      course: track.courseId, signed_in: track.signedIn, mastered: done, total,
      next: glowing, ready: ready.length,
    })
  })

  // Today's pace for a free student (docs/audit/35, D7). Null for paid, and
  // while it loads: nothing is shown rather than a guess.
  const [pace, setPace] = useState<{ remaining: number | null; limit: number } | null>(null)
  useEffect(() => {
    let live = true
    peekToday().then(p => { if (live) setPace(p) })
    return () => { live = false }
  }, [track])

  const start = (skill: string, from: StartFrom) =>
    trackEvent('track_stop_start', { course: track.courseId, skill, from, next: skill === glowing })

  return (
    <>
      <p style={styles.progress}>
        <strong>{track.courseName}</strong> · {done} of {total} skills mastered
      </p>

      {pace && pace.remaining !== null && <PaceLine remaining={pace.remaining} limit={pace.limit} signedIn={track.signedIn} />}

      {glowing && glowPlace ? (
        <section style={styles.glow} aria-label="Your next stop">
          <p style={styles.glowLabel}>Next stop</p>
          <p style={styles.glowName}>{nameOf(glowing)}</p>
          <p style={styles.glowWhere}>Unit {glowPlace.unitIndex + 1}: {glowPlace.unit.name}</p>
          <a href={stopHref(glowing)} onClick={() => start(glowing, 'next')} style={styles.glowButton}>
            {startLabel(glowing)} →
          </a>
        </section>
      ) : (
        <section style={styles.glow}>
          <p style={styles.glowName}>You&apos;ve mastered every stop with questions so far.</p>
        </section>
      )}

      {!track.signedIn && done === 0 && (
        <p style={styles.muted}>
          Already know some of this?{' '}
          <Link href="/student/diagnostic" style={styles.inlineLink}>Take the 10-question placement test</Link>
          {' '}and the track starts where you are.
        </p>
      )}

      {ready.length > 0 && (
        <section aria-label="Or start one of these">
          <p style={styles.h}>Or start one of these</p>
          <ul style={styles.readyList}>
            {ready.map(r => (
              <li key={r.unit.id}>
                <a href={stopHref(r.stop)} onClick={() => start(r.stop, 'ready')} style={styles.readyItem}>
                  <span style={styles.readyName}>{nameOf(r.stop)}</span>
                  <span style={styles.readyUnit}>{`${strandOf(r.unit) ? `${strandOf(r.unit)} · ` : ''}Unit ${r.unitIndex + 1}: ${r.unit.name}`}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Units">
        <p style={styles.h}>All units</p>
        {track.units.map((unit, i) => {
          const unitDone = unit.skills.filter(s => mastered.has(s)).length
          return (
            <details key={unit.id} open={glowPlace?.unitIndex === i} style={styles.unit}>
              <summary style={styles.unitSummary}>
                <span style={styles.unitName}>
                  <span style={styles.unitNumber}>Unit {i + 1}</span> {unit.name}
                </span>
                <span style={styles.unitCount}>
                  {unitDone === unit.skills.length ? '✓ ' : ''}{unitDone} of {unit.skills.length}
                </span>
              </summary>
              <ol style={styles.stops}>
                {unit.skills.map(s => (
                  <Stop
                    key={s}
                    skill={s}
                    status={stopStatus(track.mastery[s])}
                    glowing={s === glowing}
                    practisable={track.practisable(s)}
                    missing={missingPrerequisites(s, courseSkills, mastered, prerequisitesOf, track.practisable)}
                    onOpen={missing => trackEvent('track_stop_open', {
                      course: track.courseId, skill: s, status: stopStatus(track.mastery[s]), missing,
                    })}
                    onStart={start}
                  />
                ))}
              </ol>
            </details>
          )
        })}
      </section>
    </>
  )
}

const MARK: Record<StopStatus, { glyph: string; label: string; color: string }> = {
  mastered:    { glyph: '✓', label: 'Mastered',    color: colors.successText },
  in_progress: { glyph: '◐', label: 'In progress', color: colors.warningText },
  not_started: { glyph: '○', label: 'Not started', color: colors.textHint },
}

/**
 * The day's pace, for a student without paid access (docs/audit/35, D7). When
 * it is spent the line says what is still open, and that new stops come back
 * tomorrow: the reason to return on day 2.
 */
function PaceLine({ remaining, limit, signedIn }: { remaining: number; limit: number; signedIn: boolean }) {
  if (remaining > 0) {
    return (
      <p style={styles.muted}>
        {`Free: ${limit} new stops a day, ${remaining} left today. Teaching is always open.`}
      </p>
    )
  }
  return (
    <p style={styles.paceSpent} role="status">
      {`You’ve started today’s ${limit} new stops. Carry on with the ones you’ve started, and new stops open again tomorrow. `}
      {signedIn
        ? <a href="/student/upgrade?want=pace" onClick={() => trackEvent('track_pace_upgrade_click', { from: 'track' })} style={styles.inlineLink}>Go unlimited</a>
        : <a href="/student" style={styles.inlineLink}>Sign in to carry on</a>}
    </p>
  )
}

function Stop({
  skill, status, glowing, practisable, missing, onOpen, onStart,
}: {
  skill: string
  status: StopStatus
  glowing: boolean
  practisable: boolean
  missing: string[]
  onOpen: (missing: number) => void
  onStart: (skill: string, from: StartFrom) => void
}) {
  const mark = MARK[status]
  const teaching = [hasInvestigation(skill) && 'investigation', hasWorkedExample(skill) && 'worked example', hasBriefing(skill) && 'briefing']
    .filter(Boolean).join(' · ')
  return (
    <li>
      <details
        style={{ ...styles.stop, ...(glowing ? styles.stopGlow : {}) }}
        onToggle={e => { if ((e.currentTarget as HTMLDetailsElement).open) onOpen(missing.length) }}
      >
        <summary style={styles.stopSummary}>
          <span aria-label={mark.label} title={mark.label} style={{ ...styles.mark, color: mark.color }}>
            {mark.glyph}
          </span>
          <span style={styles.stopName}>{nameOf(skill)}</span>
          {glowing && <span style={styles.nextBadge}>Next</span>}
          {teaching && <span style={styles.teaching}>{teaching}</span>}
        </summary>
        <div style={styles.stopBody}>
          {missing.length > 0 && (
            <p style={styles.gate}>
              {nameOf(skill)} builds on{' '}
              {missing.map((p, i) => (
                <span key={p}>
                  {i > 0 && (i === missing.length - 1 ? ' and ' : ', ')}
                  <a href={stopHref(p)} onClick={() => onStart(p, 'prerequisite')} style={styles.inlineLink}>
                    {nameOf(p)}
                  </a>
                </span>
              ))}
              , which you haven&apos;t mastered yet. You could start there.
            </p>
          )}
          {!practisable && (
            <p style={styles.muted}>Practice questions for this are on the way.</p>
          )}
          <a href={stopHref(skill)} onClick={() => onStart(skill, 'list')} style={styles.stopLink}>
            {missing.length > 0 ? `Go to ${nameOf(skill)} anyway` : `Go to ${nameOf(skill)}`} →
          </a>
        </div>
      </details>
    </li>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '640px', margin: '0 auto', padding: `calc(${SITE_NAV_HEIGHT} + 24px) 20px 64px`,
    display: 'flex', flexDirection: 'column', gap: '18px',
  },
  title: { fontSize: font['3xl'], fontWeight: '800', margin: '0 0 6px', color: colors.textPrimary },
  sub: { fontSize: font.md, color: colors.textSecondary, margin: 0, lineHeight: 1.5 },
  muted: { fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: 1.5 },
  paceSpent: {
    fontSize: font.base, color: colors.textPrimary, margin: 0, lineHeight: 1.5, padding: '10px 12px',
    background: colors.warningLight, border: `1px solid ${colors.warningBorder}`, borderRadius: radius.md,
  },
  inlineLink: { color: colors.primary, fontWeight: '600', textDecoration: 'none' },
  progress: { fontSize: font.base, color: colors.textSecondary, margin: 0 },
  h: { fontSize: font.base, fontWeight: '700', color: colors.textSecondary, margin: '0 0 8px' },

  toggle: { display: 'flex', gap: '6px' },
  toggleButton: {
    padding: '6px 14px', borderRadius: radius.full, border: `1px solid ${colors.borderStrong}`,
    background: colors.card, color: colors.textSecondary, fontSize: font.base, fontWeight: '600', cursor: 'pointer',
  },
  toggleOn: { background: colors.primary, border: `1px solid ${colors.primary}`, color: '#fff' },

  glow: {
    background: colors.card, borderRadius: radius.lg, padding: '18px 20px',
    border: `2px solid ${colors.primary}`, boxShadow: '0 0 0 6px rgba(37, 99, 235, 0.12)',
    display: 'flex', flexDirection: 'column', gap: '4px',
  },
  glowLabel: {
    margin: 0, fontSize: font.sm, fontWeight: '700', color: colors.primary,
    textTransform: 'uppercase', letterSpacing: '0.05em',
  },
  glowName: { margin: 0, fontSize: font['2xl'], fontWeight: '750', color: colors.textPrimary },
  glowWhere: { margin: '0 0 10px', fontSize: font.base, color: colors.textSecondary },
  glowButton: { ...primaryButton, display: 'block', textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' },

  readyList: { listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' },
  readyItem: {
    display: 'flex', flexDirection: 'column', gap: '2px', padding: '12px 14px', textDecoration: 'none',
    background: colors.card, border: `1px solid ${colors.border}`, borderRadius: radius.md,
  },
  readyName: { fontSize: font.md, fontWeight: '650', color: colors.primary },
  readyUnit: { fontSize: font.sm, color: colors.textSecondary },

  unit: {
    background: colors.card, border: `1px solid ${colors.border}`, borderRadius: radius.md,
    marginBottom: '8px', overflow: 'hidden',
  },
  unitSummary: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px',
    padding: '12px 14px', cursor: 'pointer', listStylePosition: 'inside',
  },
  unitName: { fontSize: font.md, fontWeight: '650', color: colors.textPrimary },
  unitNumber: { fontSize: font.sm, fontWeight: '600', color: colors.textHint, marginRight: '4px' },
  unitCount: { fontSize: font.sm, color: colors.textSecondary, whiteSpace: 'nowrap' },

  stops: { listStyle: 'none', margin: 0, padding: '0 8px 8px', display: 'flex', flexDirection: 'column', gap: '2px' },
  stop: { borderRadius: radius.sm },
  stopGlow: { background: 'rgba(37, 99, 235, 0.07)', outline: `1px solid ${colors.primary}` },
  stopSummary: {
    display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 8px', cursor: 'pointer',
    listStyle: 'none', flexWrap: 'wrap',
  },
  mark: { width: '18px', textAlign: 'center', fontSize: font.lg, fontWeight: '700', flexShrink: 0 },
  stopName: { fontSize: font.base, color: colors.textPrimary, fontWeight: '500' },
  nextBadge: {
    fontSize: '11px', fontWeight: '700', color: '#fff', background: colors.primary,
    borderRadius: radius.full, padding: '2px 8px',
  },
  teaching: { fontSize: '11px', color: colors.textHint, marginLeft: 'auto' },
  stopBody: { padding: '2px 8px 12px 36px', display: 'flex', flexDirection: 'column', gap: '8px' },
  gate: {
    margin: 0, fontSize: font.base, color: colors.warningText, background: colors.warningLight,
    border: `1px solid ${colors.warningBorder}`, borderRadius: radius.sm, padding: '8px 10px', lineHeight: 1.5,
  },
  stopLink: { fontSize: font.base, fontWeight: '600', color: colors.primary, textDecoration: 'none' },
}
