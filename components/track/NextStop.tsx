'use client'
import { useEffect, useRef } from 'react'
import { trackEvent } from '../../lib/analytics'
import { skillsById } from '../../lib/skills/skillGraph'
import { skillPath } from '../../lib/skills/slug'
import { openingFor } from '../../lib/skills/skillEntry'
import { colors, font, radius } from '../../lib/styles'
import { nextStop, placeOf } from '../../lib/track/track'
import { masteredSet, useTrack } from './useTrack'

// ─────────────────────────────────────────────────────────────────────────────
// "Next stop" (docs/audit/35, §4 increment 1): at the end of an investigation,
// a briefing or a practice session, the next skill on the student's course
// track, by name. A named next thing is the reason to come back (§1, §5).
//
// Two events, read together as clicks over showings (§5):
//   next_stop_shown  — once per mount, when half the card is on screen. It can
//                      fire with no action from the visitor (a short page), so
//                      it is a LOAD event (lib/email/dailyDigest.ts).
//   next_stop_click  — the student followed it.
// ─────────────────────────────────────────────────────────────────────────────

export type NextStopFrom = 'investigation' | 'briefing' | 'practice' | 'home'

export default function NextStop({
  from,
  after,
  alsoMastered = [],
}: {
  from: NextStopFrom
  /** The skill just done, when there is one. */
  after?: string | null
  /** Mastered this session but perhaps not yet in what was fetched. */
  alsoMastered?: string[]
}) {
  const track = useTrack()
  const ref = useRef<HTMLElement>(null)
  const shown = useRef(false)

  const mastered = track ? masteredSet(track) : null
  for (const id of alsoMastered) mastered?.add(id)
  const next = track && mastered ? nextStop(track.units, { after, mastered, practisable: track.practisable }) : null
  const place = track && next ? placeOf(track.units, next) : null

  const props = track && next ? {
    from, skill: after ?? null, next, course: track.courseId, signed_in: track.signedIn,
  } : null
  const key = props ? `${props.from}|${props.skill}|${props.next}` : null

  useEffect(() => {
    const el = ref.current
    if (!el || !props || shown.current) return
    const io = new IntersectionObserver(entries => {
      if (shown.current || !entries.some(e => e.isIntersecting)) return
      shown.current = true
      trackEvent('next_stop_shown', props)
      io.disconnect()
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
    // `key` stands for `props`, which is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  if (!track || !next || !place || !props) return null
  const name = skillsById[next]?.name ?? next
  // The stop's opening, as the track page links it.
  const href = openingFor(next)?.href ?? skillPath(next)

  return (
    <section ref={ref} style={styles.card} aria-label="Next on your track">
      <p style={styles.label}>Next on your track</p>
      <a href={href} onClick={() => trackEvent('next_stop_click', props)} style={styles.link}>
        <span>{name}</span>
        <span aria-hidden="true">→</span>
      </a>
      <p style={styles.where}>
        {track.courseName} · Unit {place.unitIndex + 1} of {track.units.length}: {place.unit.name}
      </p>
      <a
        href="/track"
        onClick={() => trackEvent('next_stop_track_click', props)}
        style={styles.whole}
      >
        See your whole track
      </a>
    </section>
  )
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: colors.card,
    border: `1px solid ${colors.border}`,
    borderLeft: `4px solid ${colors.primary}`,
    borderRadius: radius.lg,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    textAlign: 'left',
  },
  label: {
    margin: 0, fontSize: font.sm, fontWeight: '600', color: colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: '0.04em',
  },
  link: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
    fontSize: font.lg, fontWeight: '650', color: colors.primary, textDecoration: 'none',
  },
  where: { margin: 0, fontSize: font.sm, color: colors.textSecondary },
  whole: { fontSize: font.sm, fontWeight: '600', color: colors.primary, textDecoration: 'none' },
}
