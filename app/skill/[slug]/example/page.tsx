'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import SiteNav from '../../../../components/SiteNav'
import BlockStep, { blankBlock, type BlockMove, type BlockState } from '../investigate/Blocks'
import { prose } from '../../../../components/lesson/prose'
import { skillsById } from '../../../../lib/skills/skillGraph'
import { slugToSkillId, skillPath } from '../../../../lib/skills/slug'
import { getWorkedExample, type ResolvedWorkedExample } from '../../../../data/workedExamples'
import { hasBriefing } from '../../../../data/skillBriefings'
import { blockDone } from '../../../../lib/skills/investigation'
import { openSteps, partPlan, resolveWorkedExample } from '../../../../lib/skills/workedExample'
import { trackEvent } from '../../../../lib/analytics'
import { useLeaveEvent } from '../../../../lib/engagement/useLeaveEvent'
import { colors, font, radius, primaryButton, SITE_NAV_HEIGHT } from '../../../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// A worked-example stop (docs/audit/35, D3 and §4): the opening for a
// procedure skill on the learning track.
//
// One page, no sections: what is coming first, then worked examples, a faded
// one, and last the question on its own, each part opening once the one
// before it is done. Then practice, where the skill is mastered by the same
// rule as everywhere else.
// Nothing here counts towards mastery and nothing is written to the database.
//
// The briefing is for revising (D3), so it is a quiet "before the exam" link at
// the end, never part of the stop.
//
// Events: worked_example_open (on load, so a LOAD event), worked_example_move
// (each answer in a step, right or wrong, with its misconception),
// worked_example_finish (once per visit), worked_example_practice_click and
// worked_example_briefing_click, and worked_example_leave.
// ─────────────────────────────────────────────────────────────────────────────

export default function WorkedExamplePage() {
  const params = useParams()
  const slug = typeof params.slug === 'string' ? params.slug : ''
  const skillId = slugToSkillId(slug)
  const skill = skillId ? skillsById[skillId] : null
  const workedExample = skillId ? getWorkedExample(skillId) : null

  // Drawn after mount, as the investigation's numbers are: a draw during
  // render gives the server one set of numbers and the client another.
  const [resolved, setResolved] = useState<ResolvedWorkedExample | null>(null)
  const [states, setStates] = useState<BlockState[]>([])
  const finishLogged = useRef(false)
  const endRef = useRef<HTMLElement>(null)

  useLeaveEvent('worked_example_leave', () => ({ skill: skillId }), Boolean(workedExample))

  useEffect(() => {
    if (!workedExample) return
    const r = resolveWorkedExample(workedExample)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResolved(r)
    setStates(r.blocks.map(blankBlock))
    trackEvent('worked_example_open', { skill: r.skillId, steps: r.blocks.length })
  }, [workedExample])

  const done = resolved
    ? resolved.blocks.map((b, i) => {
      const s = states[i]
      return s ? blockDone(b, { at: s.at, found: s.found, reasoned: s.reasoned, answered: s.answer !== null }) : false
    })
    : []
  const allDone = done.length > 0 && done.every(Boolean)

  useEffect(() => {
    if (!allDone || finishLogged.current || !resolved) return
    finishLogged.current = true
    trackEvent('worked_example_finish', { skill: resolved.skillId })
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [allDone, resolved])

  if (!skillId || !skill || !workedExample) {
    return (
      <>
        <SiteNav />
        <main style={styles.page}>
          <div style={styles.wrap}>
            <h1 style={styles.title}>No worked example here</h1>
            <p style={styles.lead}>There isn&apos;t a worked example for this skill yet.</p>
            {skillId && <a href={skillPath(skillId)} style={styles.link}>Go to the skill →</a>}
          </div>
        </main>
      </>
    )
  }

  const open = openSteps(done)

  function update(i: number, patch: Partial<BlockState>) {
    setStates(prev => prev.map((s, k) => (k === i ? { ...s, ...patch } : s)))
  }

  function onMove(i: number, move: BlockMove) {
    if (!resolved) return
    trackEvent('worked_example_move', {
      skill: resolved.skillId, block: i + 1, step: move.step, correct: move.correct,
      ...(move.misconception ? { misconception: move.misconception } : {}),
    })
  }

  return (
    <>
      <SiteNav />
      <main style={styles.page}>
        <div style={styles.wrap}>
          {workedExample.underConstruction && (
            <div style={styles.construction} role="note">
              <strong style={styles.constructionHead}>Under construction</strong>
              {workedExample.underConstruction}
            </div>
          )}

          <header>
            <p style={styles.eyebrow}>Worked example · {skill.topic}</p>
            <h1 style={styles.title}>{workedExample.title}</h1>
            <p style={styles.lead}>{prose(workedExample.lead)}</p>
          </header>

          {/* What the page is for, before it starts (review, 2026-12-15: it
              began straight on the first example). The parts come from the
              blocks themselves, so the list can't drift from the page. */}
          {resolved && (
            <section style={styles.plan} aria-label="How this page works">
              <p style={styles.planHead}>How this page works</p>
              <p style={styles.prompt}>
                {'You see the method worked through, then do more of it yourself each time. By the '
                  + 'last part it is just the question, as it would be in the exam. Nothing here is marked.'}
              </p>
              <ol style={styles.planList}>
                {partPlan(resolved.blocks).map((part, i) => (
                  <li key={i} style={styles.planItem}>
                    <strong>{part.label}</strong>{`: ${part.what}`}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {resolved && resolved.blocks.slice(0, open).map((block, i) => (
            <section key={i} style={styles.card} aria-label={`Part ${i + 1}: ${block.label}`}>
              {states[i] && (
                <BlockStep
                  block={block}
                  state={states[i]}
                  n={i + 1}
                  seed={`${resolved.skillId}|${JSON.stringify(resolved.params)}|${i}`}
                  update={patch => update(i, patch)}
                  onMove={move => onMove(i, move)}
                  prose={prose}
                  styles={styles}
                  stepWord="step"
                />
              )}
            </section>
          ))}

          {resolved && !allDone && open < resolved.blocks.length && (
            <p style={styles.hint}>
              {`Part ${open} of ${resolved.blocks.length}. The next part opens when this one is done.`}
            </p>
          )}

          {resolved && allDone && (
            <section ref={endRef} style={{ ...styles.card, ...styles.end }} aria-label="Now practise it">
              <p style={styles.endHead}>Now practise it</p>
              <p style={styles.prompt}>
                {`Questions on ${skill.name.toLowerCase()}, with fresh numbers each time. `
                  + 'Nothing on this page counted towards your progress: the questions do.'}
              </p>
              <div style={styles.row}>
                <a
                  href={`/practice?skillId=${resolved.skillId}`}
                  onClick={() => trackEvent('worked_example_practice_click', { skill: resolved.skillId })}
                  style={{ ...primaryButton, width: 'auto', display: 'inline-block', textDecoration: 'none' }}
                >
                  {`Practise ${skill.name.toLowerCase()} →`}
                </a>
              </div>
              {/* Quiet, and last: the briefing is for revising (doc 35, D3). */}
              {hasBriefing(resolved.skillId) && (
                <p style={styles.hint}>
                  Before the exam:{' '}
                  <a
                    href={skillPath(resolved.skillId)}
                    onClick={() => trackEvent('worked_example_briefing_click', { skill: resolved.skillId })}
                    style={styles.link}
                  >
                    {`exam tips for ${skill.name.toLowerCase()}`}
                  </a>
                </p>
              )}
            </section>
          )}
        </div>
      </main>
    </>
  )
}

// The keys Blocks.tsx reads (phase, prompt, row, numberInput, choices, choice,
// verdict, explain…, hint, table…) have the investigation page's values, so a
// block looks the same in both places.
const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh', background: colors.background,
    padding: `calc(${SITE_NAV_HEIGHT} + 24px) 16px 64px`,
  },
  wrap: { maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' },
  construction: {
    border: `1px solid ${colors.warningBorder}`, background: colors.warningLight, color: colors.warningText,
    borderRadius: radius.sm, padding: '12px 15px', fontSize: font.base, lineHeight: 1.55,
  },
  constructionHead: { display: 'block', marginBottom: '3px' },
  eyebrow: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase',
    color: colors.primary, margin: 0,
  },
  title: { fontSize: font.xl, fontWeight: '750', margin: '6px 0 0', color: colors.textPrimary },
  lead: { fontSize: font.base, color: colors.textSecondary, margin: '8px 0 0', lineHeight: 1.55 },
  card: {
    background: colors.card, border: `1px solid ${colors.border}`, borderRadius: radius.lg,
    padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px',
  },
  end: { borderColor: colors.primary },
  plan: {
    border: `1px solid ${colors.border}`, background: colors.cardAlt, borderRadius: radius.lg,
    padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '8px',
  },
  planHead: { fontSize: font.base, fontWeight: '700', margin: 0, color: colors.textPrimary },
  planList: {
    // The site's reset strips list markers; the order is the point here.
    margin: 0, paddingLeft: '22px', listStyle: 'decimal', display: 'flex', flexDirection: 'column', gap: '3px',
    fontSize: font.base, color: colors.textSecondary, lineHeight: 1.5,
  },
  planItem: { paddingLeft: '2px' },
  endHead: { fontSize: font.xl, fontWeight: '700', margin: 0, color: colors.textPrimary },
  link: { color: colors.primary, fontWeight: '600', textDecoration: 'none' },
  phase: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase',
    color: colors.primary, margin: '4px 0 0',
  },
  prompt: { fontSize: font.base, color: colors.textPrimary, margin: 0 },
  hint: { fontSize: font.sm, color: colors.textHint, margin: 0 },
  row: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  numberInput: {
    width: '5.5rem', padding: '8px 10px', fontSize: font.base, fontFamily: 'inherit',
    border: `1px solid ${colors.primary}`, borderRadius: radius.sm,
    background: colors.card, color: colors.textPrimary,
  },
  choices: { display: 'flex', flexDirection: 'column', gap: '8px' },
  choice: {
    width: '100%', textAlign: 'left', padding: '10px 13px', fontSize: font.base,
    fontFamily: 'inherit', border: '1px solid', borderRadius: radius.sm, cursor: 'pointer',
    color: colors.textPrimary,
  },
  verdict: {
    fontSize: font.base, padding: '11px 13px', borderRadius: radius.sm,
    border: '1px solid', margin: 0, lineHeight: 1.5,
  },
  explain: {
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, padding: '12px 14px',
    display: 'flex', flexDirection: 'column', gap: '4px',
  },
  explainHead: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase',
    color: colors.textHint, margin: '0 0 4px',
  },
  explainLine: { fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: 1.6 },
  tableWrap: { overflowX: 'auto' },
  table: { borderCollapse: 'collapse', fontSize: font.base, minWidth: '100%' },
  th: {
    textAlign: 'left', padding: '7px 16px 7px 0', fontSize: font.sm, fontWeight: '650',
    letterSpacing: '0.05em', textTransform: 'uppercase', color: colors.textHint,
    borderBottom: `1px solid ${colors.border}`, whiteSpace: 'nowrap',
  },
  td: {
    padding: '7px 16px 7px 0', borderBottom: `1px solid ${colors.border}`,
    fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: colors.textPrimary,
  },
}
