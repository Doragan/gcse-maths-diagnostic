'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import GridCanvas from '../../../../components/practice/GridCanvas'
import { still, useReducedMotion } from '../../../../components/lesson/motion'
import BankQuestion from '../../../../components/practice/BankQuestion'
import FormulaTriangle from '../../../../components/practice/FormulaTriangle'
import BlockStep, { blankBlock, type BlockState } from './Blocks'
import BarBuilder, { blankBarBuild, type BarBuildState } from './BarBuilder'
import { skillsById } from '../../../../lib/skills/skillGraph'
import { slugToSkillId, skillPath, investigatePath } from '../../../../lib/skills/slug'
import { getInvestigation } from '../../../../data/investigations'
import { getBriefing } from '../../../../data/skillBriefings'
import { followOnFor } from '../../../../lib/skills/skillEntry'
import {
  resolveInvestigation, predictionCorrect, markTyped, concludeGate, rejectValue, addValue, showTry, triedValue, splitInputs, inputBase,
  sentenceState, stageComplete, stepNumbers, parseSectionEntry, sectionOpen, nextSection, parseBoardMode, boardScale, tableOrder,
  blockDone, optionalSections, sectionShows,
  type SectionEntry,
} from '../../../../lib/skills/investigation'
import { statedTier } from '../../../../lib/skills/tierPreference'
import type { Stage, ResolvedInvestigation } from '../../../../data/investigations/types'
import type { GridPoint } from '../../../../lib/questions/gridDraw'
import { trackEvent } from '../../../../lib/analytics'
import { useLeaveEvent } from '../../../../lib/engagement/useLeaveEvent'
import { getCachedStudentId, getSession } from '../../../../lib/auth'
import { previewShut } from '../../../../lib/skills/lessonPreview'
import LessonGate from './LessonGate'
import { recordInvestigationCompletion } from '../../../../lib/investigationCompletions'
import { colors, font, radius, primaryButton, secondaryButton } from '../../../../lib/styles'
import NextStop from '../../../../components/track/NextStop'
import FractionInput from '../../../../components/lesson/FractionInput'
import { prose } from '../../../../components/lesson/prose'
import { withLinks } from '../../../../components/lesson/withLinks'
import { numberBoxKeypad, numberKeypad, partNumbers } from '../../../../lib/skills/keypad'

/**
 * The response to the answer this student actually gave: the option they
 * picked, or the single response a grid placement gets.
 */
function wrongResponse(stage: Stage, picked: number | null): string {
  const on = stage.predict?.on
  if (!on) return ''
  if (on.kind === 'grid') return on.wrong
  if (on.kind === 'numbers') return ''
  return picked === null ? '' : on.wrong[picked] ?? ''
}

/**
 * Whether the student DRAWS here ("Draw your own", "Draw it") or tries a value
 * the page then pictures ("Try it yourself", "Try it"). A figure alone used to
 * decide it, which would have told a student typing a percentage to draw.
 */
function drawsIt(stage: Stage): boolean {
  return !!stage.control?.render && (stage.control.verb ?? 'draw') === 'draw'
}

// ─────────────────────────────────────────────────────────────────────────────
// An investigation — the concept layer (docs/audit/31).
//
// Predict, change one thing, watch the table fill, state the rule, meet the
// word for it. Every action is constrained enough to mark, and the page writes
// no mastery: the only row that reaches practice_attempts is the transfer
// question at the end, answered through the ordinary practice loop.
//
// Reachable from /skills and from the prompt after a wrong answer, and it
// works signed out, like the briefing it sits beneath.
// ─────────────────────────────────────────────────────────────────────────────

type StageState = {
  placed: GridPoint[]
  picked: number | null
  predicted: boolean
  predictRight: boolean
  /** A typed prediction's boxes, and the response to what was in them. */
  typedParts: string[]
  typedMarks: { right: boolean; text: string }[]
  drawn: number[]
  /** What is on the grid, for a control the student taps rather than types. */
  pickedPoints: GridPoint[]
  current: number
  /** The try shown before `current`, for a figure that compares with it (showTry). */
  before?: number
  entryError: string
  typed: string
  slots: Record<number, number>
  checks: Record<number, boolean>
  done: boolean
  /** The figure's step on show, for a control with `steps`; it carries over from one try to the next. */
  step: number
  /** What the student has done in each of the stage's blocks. */
  blocks: BlockState[]
  /** The step on show in a stage's build-up, and whether its last step has been reached. */
  buildStep: number
  built: boolean
  /** The bars the student builds after the build-up, where the stage has them. */
  barBuild: BarBuildState
}

const blankStage = (stage?: Stage): StageState => ({
  placed: [],
  picked: null,
  predicted: false,
  predictRight: false,
  typedParts: [],
  typedMarks: [],
  drawn: [],
  pickedPoints: [],
  current: 0,
  entryError: '',
  typed: '',
  slots: {},
  checks: {},
  done: false,
  step: 0,
  blocks: (stage?.blocks ?? []).map(blankBlock),
  buildStep: 0,
  built: false,
  barBuild: blankBarBuild(),
})

/** Which of a stage's checks have been attempted, in the shape stageComplete wants. */
const answeredMap = (st: StageState): Record<number, boolean> => st.checks

/** A block's state in the shape blockDone reads. */
const blockFacts = (b: BlockState) => ({
  at: b.at, found: b.found, reasoned: b.reasoned, answered: b.answer !== null, reached: b.reached,
})

/** The board's option letters: a class calls out B more easily than "the second one". */
const LETTERS = 'ABCDEFGH'

/**
 * What the student will be able to do by the end. Shown in the loaded view AND
 * while the page is still drawing their version, so the HTML a crawler (or a
 * reader with scripts off) is served says what this investigation is for,
 * instead of just a title and "Setting up your version…".
 */
/**
 * Back and forward through a figure's steps: the student goes at their own
 * pace, and over a step again — which an animation that plays once cannot do.
 * It sits under the figure at the figure's width: a bar of Back, the step
 * and Next at the figure's two edges, then the caption, left-aligned like the
 * rest of the page. A centred caption squeezed between the buttons, over a
 * left-aligned box to try, read as a mix of alignments (review, 2026-12-08).
 * The buttons come first so a longer caption never moves them mid-click.
 */
function Stepper({ at, captions, go }: { at: number; captions: readonly string[]; go: (k: number) => void }) {
  return (
    <div style={styles.stepper} role="group" aria-label="Steps in the picture">
      <div style={styles.stepButtons}>
        <button
          style={{ ...secondaryButton, width: 'auto', visibility: at === 0 ? 'hidden' : 'visible' }}
          onClick={() => go(at - 1)}
        >
          ← Back
        </button>
        <span style={styles.stepCount}>Step {at + 1} of {captions.length}</span>
        <button
          style={{ ...primaryButton, width: 'auto', visibility: at === captions.length - 1 ? 'hidden' : 'visible' }}
          onClick={() => go(at + 1)}
        >
          Next →
        </button>
      </div>
      <p style={styles.stepCaption} aria-live="polite">{prose(captions[at])}</p>
    </div>
  )
}

function OutcomesIntro({ outcomes }: { outcomes: { lead: string; points: readonly string[] } }) {
  return (
    <>
      <p style={styles.lede}>{prose(outcomes.lead)}</p>
      <p style={styles.outcomesHead}>By the end of this you will be able to:</p>
      <ul style={styles.outcomes}>
        {outcomes.points.map((o, i) => (
          <li key={i} style={styles.outcome}>{prose(o)}</li>
        ))}
      </ul>
    </>
  )
}

export default function InvestigatePage() {
  const router = useRouter()
  const params = useParams()
  const slug = typeof params.slug === 'string' ? params.slug : ''
  const skillId = slugToSkillId(slug)
  const skill = skillId ? skillsById[skillId] : null
  const investigation = skillId ? getInvestigation(skillId) : null

  /**
   * Drawn AFTER MOUNT, not during render.
   *
   * The draw calls Math.random, so doing it in render gives the server one set
   * of numbers and the client another — React then throws a hydration mismatch
   * and rebuilds the tree, and for one frame the student sees a different
   * question from the one they end up answering. Resolving in an effect makes
   * the server HTML parameter-free and the draw happen exactly once, on the
   * client, which is also where the rest of this journey already lives.
   */
  const [resolved, setResolved] = useState<ResolvedInvestigation | null>(null)
  const [states, setStates] = useState<StageState[]>([])
  /** Which section is on screen. */
  const [current, setCurrent] = useState(0)
  /**
   * The section this visit opened at directly, and the question that sent the
   * student, from ?section=&from= (docs/audit/33). Null for the normal start.
   */
  const [entry, setEntry] = useState<SectionEntry | null>(null)
  /**
   * Board mode, from ?board=1: a teacher putting a section in front of a class
   * (docs/audit/34, increment 1). Lettered options and a Reveal instead of a
   * pick, no section checks, projector scale, every section open.
   */
  const [board, setBoard] = useState(false)
  // A ref as well, for `track`, which effects call before state settles.
  const boardRef = useRef(false)
  // How long the page was seen, how far it was scrolled, whether anything was
  // touched: the first-screen question that start events alone could not answer.
  useLeaveEvent(
    'investigation_leave',
    () => ({ skill: skillId, board: boardRef.current }),
    Boolean(skill && investigation),
  )
  /**
   * How much bigger the board draws the page: as much as 1.35×, never more
   * than the window holds. A fixed 1.35× ran 1,026px wide and cut off the right
   * of every section in a window narrower than that (seen in review).
   */
  const [boardZoom, setBoardZoom] = useState(1)
  useEffect(() => {
    if (!board) return
    const fit = () => setBoardZoom(boardScale(window.innerWidth))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [board])
  /**
   * The student-journey events, which a class on the board must not add to:
   * a teacher driving a section for thirty pupils is not one student doing it,
   * and counted as one it would skew every figure docs/audit/32 reads.
   */
  const track: typeof trackEvent = (name, props) => {
    if (!boardRef.current) trackEvent(name, props)
  }
  /** The finished view, which "Finish" on the last section opens. */
  const finishRef = useRef<HTMLElement>(null)
  /**
   * Whether "Finish" has been pressed: the sections give way to a finished
   * view, and the page goes to it. Scrolling to a card under the button was
   * not enough — at the foot of the page there was nowhere to scroll, so the
   * button looked as if it did nothing (review, 2026-11-22). The pips still
   * lead back into any section.
   */
  const [finished, setFinished] = useState(false)
  /**
   * Whether this visit has already recorded investigation_finish. Once per
   * visit: a student who goes back into a section and presses Finish again
   * has not finished twice (docs/audit/32, increment 1).
   */
  const finishLogged = useRef(false)
  /**
   * The signed-in student, if there is one: Finish records the investigation
   * as done for them (docs/audit/32 D3). Null for anyone signed out or not a
   * student, who write nothing — the page works exactly as before for them.
   */
  const [studentId, setStudentId] = useState<string | null>(null)
  useEffect(() => { getCachedStudentId().then(setStudentId).catch(() => {}) }, [])
  /**
   * Whether nobody at all is signed in, for the preview (lib/skills/
   * lessonPreview.ts). Any session counts, teacher or student, so it is read
   * from the session and not from `studentId`. Null until known.
   */
  const [signedOut, setSignedOut] = useState<boolean | null>(null)
  /**
   * The tier the student has SAID they sit, or null (tierPreference.ts). A
   * Foundation student can finish without the Higher-only sections.
   */
  const [tier, setTier] = useState<'foundation' | 'higher' | null>(null)
  useEffect(() => { setTier(statedTier()) }, [])
  useEffect(() => {
    getSession().then(s => setSignedOut(!s)).catch(() => setSignedOut(false))
  }, [])
  /**
   * Whether the student has opened the top section again after it folded.
   * It folds once section 1 is complete (docs/audit/32, D2): the lead and the
   * outcomes do their work while a student decides whether to start, and
   * after that every later section opened under them.
   */
  const [introOpen, setIntroOpen] = useState(false)
  /**
   * Checks whose question could not load — a draft not yet published. Hidden
   * whole, note and all: a note over nothing read as a question that failed
   * (seen in review, 2026-11-30).
   */
  const [unavailable, setUnavailable] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    if (finished) finishRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [finished])
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!investigation) return
    const r = resolveInvestigation(investigation)
    setResolved(r)
    setStates(r.stages.map(blankStage))
    // Read here rather than with useSearchParams, which would need a Suspense
    // boundary: this effect already runs once, on the client, per draw.
    const b = parseBoardMode(window.location.search)
    boardRef.current = b
    setBoard(b)
    if (b) trackEvent('investigation_board_open', { skill: r.skillId, stages: r.stages.length })
    const e = parseSectionEntry(window.location.search, r.stages.length)
    setEntry(e)
    if (e) setCurrent(e.section)
    track('investigation_start', { skill: r.skillId, stages: r.stages.length })
    if (e) {
      track('investigation_section_entry', {
        skill: r.skillId, stage: e.section + 1, question: e.from, from: e.from ? 'question' : 'link',
      })
    }
    // Keyed on the skill, so a different investigation re-draws and the same
    // one never re-rolls under a student mid-way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [investigation?.skillId])

  if (skill && investigation && !resolved) {
    return (
      <main style={styles.page}>
        <div style={styles.wrap}>
          <p style={styles.eyebrow}>Investigation · {skill.topic}</p>
          <h1 style={styles.title}>{investigation.title}</h1>
          <OutcomesIntro outcomes={investigation.outcomes} />
          <p style={styles.lede}>Setting up your version…</p>
        </div>
      </main>
    )
  }

  if (!skill || !investigation || !resolved) {
    return (
      <main style={styles.page}>
        <div style={styles.wrap}>
          <p style={styles.h}>No investigation here yet</p>
          <p style={styles.lede}>
            This skill has no investigation written for it.
          </p>
          <button style={{ ...secondaryButton, width: 'auto' }} onClick={() => router.push('/skills')}>
            All skills
          </button>
        </div>
      </main>
    )
  }

  const update =(i: number, patch: Partial<StageState>) =>
    setStates(prev => prev.map((s, k) => (k === i ? { ...s, ...patch } : s)))

  // ── the student's moves ────────────────────────────────────────────────
  function checkGridPrediction(i: number, stage: Stage) {
    const st = states[i]
    if (st.predicted || st.placed.length === 0) return
    const right = predictionCorrect(stage, st.placed)
    update(i, { predicted: true, predictRight: right })
    track('investigation_predict', {
      skill: resolved!.skillId, stage: i + 1, kind: 'grid', correct: right,
    })
  }

  function checkChoicePrediction(i: number, stage: Stage) {
    const st = states[i]
    if (st.predicted || st.picked === null) return
    const on = stage.predict?.on
    const right = on?.kind === 'choice' && st.picked === on.correct
    update(i, { predicted: true, predictRight: right })
    track('investigation_predict', {
      skill: resolved!.skillId, stage: i + 1, kind: 'choice', correct: right,
    })
  }

  function checkTypedPrediction(i: number, stage: Stage) {
    const st = states[i]
    const on = stage.predict?.on
    if (st.predicted || on?.kind !== 'numbers') return
    const marked = markTyped(on.parts, st.typedParts)
    if (!marked) return
    update(i, { predicted: true, predictRight: marked.right, typedMarks: marked.parts })
    track('investigation_predict', {
      skill: resolved!.skillId, stage: i + 1, kind: 'numbers', correct: marked.right,
    })
  }

  /**
   * Points tapped on the line.
   *
   * Only points ON the line count: the x-coordinates become the same `drawn`
   * list a typed control fills, so the figure, the table and the coverage rule
   * need to know nothing about how the value arrived. A tap that misses is
   * refused with a reason rather than silently dropped.
   */
  function pickPoints(i: number, stage: Stage, pts: GridPoint[]) {
    const pick = stage.control?.pick
    if (!pick) return
    const onLine = pts.filter(pt => Math.abs(pick.m * pt.x + pick.c - pt.y) < 1e-9)
    const missed = pts.length > onLine.length
    update(i, {
      pickedPoints: onLine,
      drawn: onLine.map(pt => pt.x),
      current: Math.max(0, onLine.length - 1),
      before: undefined,
      entryError: missed ? pick.offLine : '',
    })
    if (!missed && onLine.length > st(i).drawn.length) {
      track('investigation_draw', {
        skill: resolved!.skillId, stage: i + 1, control: stage.control?.name,
        value: onLine[onLine.length - 1].x, nth: onLine.length,
      })
    }
  }

  const st = (i: number) => states[i]

  function draw(i: number, stage: Stage, raw: string) {
    const why = rejectValue(stage, raw)
    if (why) { update(i, { entryError: why }); return }
    const v = triedValue(stage, raw)
    const st = states[i]
    const next = addValue(st.drawn, v)
    const isNew = next.drawn.length > st.drawn.length
    update(i, {
      ...next,
      ...showTry(st.drawn, st.current, st.before, next.current),
      entryError: '',
      typed: '',
      // A stepped figure goes to its last step, where the value tried is
      // drawn: with the box below the steps, trying 7 pens while the picture
      // sat on step 1 — the whole price as one bar — changed nothing on
      // screen (seen in review, 2026-11-29). Back still steps over the rest.
      // Unless every step is worked from the value: then the new value is
      // stepped through from the start, like the first (reverse percentage).
      ...(stage.control?.steps
        ? { step: stage.control.restartSteps ? 0 : stage.control.steps.length - 1 }
        : {}),
    })
    if (isNew) {
      track('investigation_draw', {
        skill: resolved!.skillId, stage: i + 1, control: stage.control?.name, value: v,
        nth: next.drawn.length,
      })
    }
  }

  function pickSlot(i: number, stage: Stage, slot: number, option: number) {
    const st = states[i]
    const at = stage.conclude?.slots[slot]
    if (st.done || !at) return
    const slots = { ...st.slots, [slot]: option }
    const state = sentenceState(stage, slots)
    update(i, { slots, done: state.correct })
    track('investigation_conclude', {
      skill: resolved!.skillId,
      stage: i + 1,
      slot,
      correct: option === at.correct,
      misconception: at.misconception[option] || null,
    })
  }

  /**
   * A block's state changed. A section with no rule is finished by its last
   * block, as a section with one is finished by its rule.
   */
  function updateBlock(i: number, stage: Stage, b: number, patch: Partial<BlockState>) {
    setStates(prev => prev.map((st, k) => {
      if (k !== i) return st
      const blocks = st.blocks.map((bs, j) => (j === b ? { ...bs, ...patch } : bs))
      const all = (stage.blocks ?? []).every((blk, j) => blockDone(blk, blockFacts(blocks[j])))
      return { ...st, blocks, done: st.done || (!stage.conclude && all) }
    }))
  }

  /** A check has been attempted. Whether it was RIGHT is not what unlocks the
   * section — a student stuck on one must never be trapped on the page. */
  function markAnswered(i: number, c: number) {
    setStates(prev => prev.map((st, k) => (k === i
      ? { ...st, checks: { ...st.checks, [c]: true } }
      : st)))
  }

  // Each section complete on the rule that unlocks the next one.
  // On the board a section completes on its rule: the class has no checks to
  // answer, so waiting on them would leave every section shut.
  const complete = resolved.stages.map((s, i) => !!states[i]
    && (board ? states[i].done : stageComplete(s, states[i].done, answeredMap(states[i]))))
  // Folded once section 1 is complete — or from the start for a student who
  // came straight to one section: the outcomes are for the whole investigation.
  const introFolded = complete[0] || entry !== null || board
  // Sections this student need not do: Higher-only ones, for Foundation. Not
  // on the board, where a teacher chooses what the class sees.
  const optional = board ? [] : optionalSections(resolved.stages, tier)
  // EVERY section they need, not the last one: a student who arrived at the
  // last section directly has not finished by completing it.
  const allDone = complete.length > 0 && complete.every((c, k) => c || optional[k])
  /** The first optional section not yet done, offered once the rest are. */
  const extra = optional.findIndex((o, k) => o && !complete[k])

  // One section at a time. A "page" the student moves through rather than a
  // Next route: every number in the investigation is drawn once per visit, and
  // a route change would re-mount and re-draw them, so stage 2 would quietly
  // be about a different line from stage 1.
  const onScreen = Math.min(current, resolved.stages.length - 1)

  return (
    <main style={styles.page}>
      {/* Projector scale on the board: the whole page, figures and all, so the back row can read it. */}
      <div style={board ? { ...styles.wrap, zoom: boardZoom } : styles.wrap}>
        {board ? (
          // What the room sees is the section; this line is for the teacher.
          <p style={styles.boardNote}>
            On the board — the class answers by hand or on mini-whiteboards.{' '}
            <a href={investigatePath(resolved.skillId)} style={styles.boardLeave}>Leave board view</a>
          </p>
        ) : (
          <button
            style={{ ...secondaryButton, width: 'auto', alignSelf: 'flex-start' }}
            onClick={() => router.push(skillPath(resolved.skillId))}
          >
            {/* An investigation can come before its briefing (2026-12-03). */}
            {getBriefing(resolved.skillId) ? '← Briefing' : `← ${skill?.name ?? 'Back'}`}
          </button>
        )}

        {!board && investigation.underConstruction && (
          <div style={styles.construction} role="note">
            <strong style={styles.constructionHead}>Under construction</strong>
            {investigation.underConstruction}
          </div>
        )}

        <header>
          <p style={styles.eyebrow}>Investigation · {skill.topic}</p>
          <h1 style={styles.title}>{resolved.title}</h1>
          {/* Folded to one line once section 1 is complete, and opened again
              on a tap. The title stays: it says where the student is. */}
          {(!introFolded || introOpen) && (
            <div id="investigation-intro">
              <OutcomesIntro outcomes={investigation.outcomes} />
            </div>
          )}
          {introFolded && (
            <button
              type="button"
              aria-expanded={introOpen}
              aria-controls="investigation-intro"
              style={styles.introToggle}
              onClick={() => {
                if (!introOpen) track('investigation_intro_open', { skill: resolved.skillId })
                setIntroOpen(!introOpen)
              }}
            >
              {introOpen ? 'Hide this ▴' : 'What you\u2019ll be able to do ▾'}
            </button>
          )}
        </header>

        <nav style={styles.pips} aria-label="Progress">
          {resolved.stages.map((_, i) => {
            // Reachable on exactly the rule that "Next section" uses, so the
            // pips cannot become a way round a check. Going BACK is what this
            // is for: a student on section 3 who wants to re-read what c did
            // had only a Back button at the foot of a long section.
            // Every section, on the board: the teacher chooses what the class sees.
            // Shut by the signed-out preview: not reachable, and said why on hover.
            const shut = previewShut(i, { signedOut, board, entry })
            const reachable = !shut && (board || sectionOpen(i, i > 0 && complete[i - 1], entry))
            return (
              <button
                key={i}
                disabled={!reachable}
                onClick={() => { setFinished(false); setCurrent(i); window.scrollTo({ top: 0 }) }}
                aria-current={!finished && i === onScreen ? 'step' : undefined}
                aria-label={`Section ${i + 1}: ${resolved.stages[i].title}${states[i]?.done ? ', done' : ''}`}
                // The number alone says nothing about where it goes; the title
                // does, on hover.
                title={`${i + 1}. ${resolved.stages[i].title}${shut ? ' (free account needed)' : ''}`}
                style={{
                  ...styles.pip,
                  ...(!finished && i === onScreen ? styles.pipNow : {}),
                  ...(states[i]?.done ? styles.pipDone : {}),
                  cursor: reachable ? 'pointer' : 'not-allowed',
                  opacity: reachable ? 1 : 0.5,
                }}
              >
                {i + 1}
              </button>
            )
          })}
          <span style={styles.pipCount}>
            {finished ? 'Finished' : `Section ${onScreen + 1} of ${resolved.stages.length}`}
          </span>
        </nav>

        {resolved.stages.map((stage, i) => {
          const st = states[i]
          const step = stepNumbers(stage)
          const locked = !board && !sectionOpen(i, i > 0 && states[i - 1].done, entry)
          const shutHere = previewShut(i, { signedOut, board, entry })
          if (finished || i !== onScreen) return null
          // The section this visit came straight to, before the one ahead of
          // it is done: its opening may not lean on a section not yet seen.
          const cold = entry?.section === i && !(i > 0 && states[i - 1].done)
          const ask = cold && stage.coldAsk ? stage.coldAsk : stage.ask
          const predict = stage.predict
          // Everything after the prediction waits for it, and for any build-up
          // and bars of the student's own before it — or, with none, opens at once.
          const ready = (!stage.build || st.built) && (!stage.build?.yours || st.barBuild.right)
          const opened = ready && (!predict || st.predicted)
          const blocksDone = (stage.blocks ?? []).every((b, k) => blockDone(b, blockFacts(st.blocks[k])))
          return (
            <section key={i} style={{ ...styles.card, opacity: locked ? 0.5 : 1 }}>
              {/* A real heading, so a screen reader can move between stages. */}
              <h2 style={styles.stageN}>Stage {i + 1} · {stage.title}</h2>
              {!board && entry?.section === i && (
                <p style={styles.checkNote} role="note">
                  {entry.from
                    ? `This section is about the mistake in that question: ${stage.title.toLowerCase()}. `
                    : `You've come straight to this section: ${stage.title.toLowerCase()}. `}
                  The rest of the investigation is here if you want it, under the numbered buttons
                  above.
                </p>
              )}
              {stage.higher && <p style={styles.higherTag}>Higher tier only</p>}
              {stage.intro && <p style={styles.intro}>{prose(stage.intro)}</p>}
              <p style={styles.ask}>{withLinks(ask, stage.links)}</p>

              {/* The preview's own shut state first. A signed-out visitor cannot
                  normally reach a shut section (the pips and Next refuse it), so
                  this is the backstop, and it says what would open it. */}
              {shutHere ? (
                <LessonGate skillId={resolved.skillId} section={i} sectionTitle={stage.title} />
              ) : locked ? (
                <p style={styles.hint}>
                  Opens once you have stated the rule in stage {i}.
                </p>
              ) : (
                <>
                  {/* The picture built up a step at a time, before anything is
                      asked about it (review, 2026-12-01): where it comes from first. */}
                  {stage.build && (() => {
                    const steps = stage.build.steps
                    const at = Math.min(st.buildStep, steps.length - 1)
                    const grid = stage.build.render(at)
                    const go = (k: number) => update(i, { buildStep: k, built: st.built || k === steps.length - 1 })
                    return (
                      <>
                        <figure style={styles.figure}>
                          <GridCanvas key={`build:${i}:${at}`} grid={reduceMotion ? still(grid) : grid} value={[]} readOnly />
                        </figure>
                        <Stepper at={at} captions={steps} go={go} />
                      </>
                    )
                  })()}

                  {/* Then a pair of bars the student builds themselves, where the
                      stage has them (review, 2026-12-01). */}
                  {stage.build?.yours && st.built && (
                    <BarBuilder
                      spec={stage.build.yours}
                      state={st.barBuild}
                      update={patch => update(i, { barBuild: { ...st.barBuild, ...patch } })}
                      n={step.yours}
                      show={grid => (reduceMotion ? still(grid) : grid)}
                      prose={prose}
                      styles={styles}
                    />
                  )}

                  {/* 1 · predict — when the section opens with one, and once any
                      build-up has been stepped through, and their own bars built */}
                  {predict && ready && (<>
                  <p style={styles.phase}>{step.predict} · Predict</p>
                  <p style={styles.prompt}>{prose(predict.prompt)}</p>
                  {predict.given && (
                    <dl style={styles.given}>
                      {predict.given.map(g => (
                        <div key={g.name} style={styles.givenRow}>
                          <dt style={styles.givenName}>{g.name}</dt>
                          <dd style={styles.givenValue}>{prose(g.value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {predict.on.kind === 'grid' && !st.predicted && (
                    <>
                      <figure style={styles.figure}>
                        <GridCanvas
                          grid={predict.on.grid}
                          value={st.placed}
                          onChange={pts => update(i, { placed: pts })}
                        />
                      </figure>
                      <div style={styles.row}>
                        <button
                          style={{ ...primaryButton, width: 'auto' }}
                          disabled={st.placed.length === 0}
                          onClick={() => checkGridPrediction(i, stage)}
                        >
                          Check my prediction
                        </button>
                      </div>
                    </>
                  )}

                  {/* The reveal: their point and the real answer on the same
                      axes they predicted on. The step exists to be settled by
                      a picture, so taking the picture away the moment they
                      commit is the one thing it must not do. */}
                  {predict.on.kind === 'grid' && st.predicted && predict.reveal && (
                    <figure style={styles.figure}>
                      <GridCanvas
                        grid={predict.reveal}
                        value={st.placed}
                        readOnly
                        showCanonical
                      />
                    </figure>
                  )}

                  {predict.on.kind === 'choice' && (
                    <>
                      {stage.figure && (
                        // A stage that reads a line off the graph needs the
                        // graph on screen before its options mean anything.
                        <figure style={styles.figure}>
                          <GridCanvas grid={stage.figure} value={[]} readOnly />
                        </figure>
                      )}
                      {board ? (() => {
                        // The class calls out a letter; nobody here picks. Reveal
                        // marks the right option and puts each wrong one's reason
                        // under it — what the room argues about next.
                        const on = predict.on
                        return (
                          <>
                            <div style={styles.choices}>
                              {on.options.map((opt, k) => {
                                const shown = st.predicted
                                const right = k === on.correct
                                return (
                                  <div
                                    key={k}
                                    style={{
                                      ...styles.choice,
                                      cursor: 'default',
                                      borderColor: shown && right ? colors.successBorder : colors.border,
                                      background: shown && right ? colors.successLight : colors.card,
                                    }}
                                  >
                                    <strong style={styles.letter}>{LETTERS[k]}</strong>{opt}
                                    {shown && !right && on.wrong[k] && (
                                      <span style={styles.boardWhy}>{prose(on.wrong[k])}</span>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                            {!st.predicted && (
                              <div style={styles.row}>
                                <button
                                  style={{ ...primaryButton, width: 'auto' }}
                                  onClick={() => update(i, { picked: on.correct, predicted: true, predictRight: true })}
                                >
                                  Reveal the answer
                                </button>
                              </div>
                            )}
                          </>
                        )
                      })() : (
                      <>
                      <div style={styles.choices}>
                        {predict.on.options.map((opt, k) => (
                          <button
                            key={k}
                            style={{
                              ...styles.choice,
                              borderColor: st.picked === k ? colors.primary : colors.border,
                              background: st.picked === k ? colors.cardAlt : colors.card,
                            }}
                            disabled={st.predicted}
                            onClick={() => update(i, { picked: k })}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {!st.predicted && (
                        <div style={styles.row}>
                          <button
                            style={{ ...primaryButton, width: 'auto' }}
                            disabled={st.picked === null}
                            onClick={() => checkChoicePrediction(i, stage)}
                          >
                            Submit
                          </button>
                        </div>
                      )}
                      </>
                      )}
                    </>
                  )}

                  {/* Typed answers, one box per question: options would let the
                      student check each finished answer against common sense
                      rather than work one out. The board reveals instead. */}
                  {predict.on.kind === 'numbers' && (() => {
                    const parts = predict.on.parts
                    const typed = parts.map((_, k) => st.typedParts[k] ?? '')
                    const ready = markTyped(parts, typed) !== null
                    const submit = () => checkTypedPrediction(i, stage)
                    return (
                      <>
                        {stage.figure && (
                          // The machine the typed answer is about, as for a
                          // choice: function machines, section 2. Once answered, with
                          // the answer on it where the stage has one drawn.
                          <figure style={styles.figure}>
                            <GridCanvas grid={(st.predicted && predict.reveal) || stage.figure} value={[]} readOnly />
                          </figure>
                        )}
                        {parts.map((part, k) => (
                          <div key={k} style={styles.typedPart}>
                            <label htmlFor={`p-${i}-${k}`} style={styles.typedLabel}>{prose(part.label)}</label>
                            <span style={styles.row}>
                              <input
                                id={`p-${i}-${k}`}
                                type="text"
                                // A minus key if any box's answer or trap is below 0 (lib/skills/keypad.ts).
                                inputMode={numberKeypad(partNumbers(parts))}
                                autoComplete="off"
                                value={board && st.predicted ? String(part.answer) : typed[k]}
                                disabled={st.predicted || board}
                                onChange={e => update(i, { typedParts: typed.map((v, j) => (j === k ? e.target.value : v)) })}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') { e.preventDefault(); submit() }
                                }}
                                style={{ ...styles.numberInput, width: '96px' }}
                              />
                              {part.unit && <span style={styles.unit}>{part.unit}</span>}
                            </span>
                            {/* Each box answered under itself, not all in one paragraph. */}
                            {st.predicted && !board && st.typedMarks[k] && (
                              <p style={{
                                ...styles.typedMark,
                                color: st.typedMarks[k].right ? colors.successText : colors.primaryHover,
                                background: st.typedMarks[k].right ? colors.successLight : colors.cardAlt,
                                borderColor: st.typedMarks[k].right ? colors.successBorder : colors.border,
                              }}>
                                {prose(st.typedMarks[k].text)}
                              </p>
                            )}
                          </div>
                        ))}
                        {!st.predicted && (
                          <div style={styles.row}>
                            {board ? (
                              <button
                                style={{ ...primaryButton, width: 'auto' }}
                                onClick={() => update(i, { predicted: true, predictRight: true })}
                              >
                                Reveal the answers
                              </button>
                            ) : (
                              <button style={{ ...primaryButton, width: 'auto' }} disabled={!ready} onClick={submit}>
                                Submit
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )
                  })()}

                  {/* A typed prediction answers each box under it; the verdict
                      is only for the whole thing right, or the board's reveal. */}
                  {st.predicted && (predict.on.kind !== 'numbers' || st.predictRight) && (
                    <p style={{
                      ...styles.verdict,
                      color: st.predictRight ? colors.successText : colors.primaryHover,
                      background: st.predictRight ? colors.successLight : colors.cardAlt,
                      borderColor: st.predictRight ? colors.successBorder : colors.border,
                    }}>
                      <strong>
                        {board && predict.on.kind === 'choice'
                          ? `The answer is ${LETTERS[predict.on.correct]}. `
                          : board ? '' : st.predictRight ? 'Yes. ' : 'Not quite. '}
                      </strong>
                      {prose(st.predictRight ? predict.right : wrongResponse(stage, st.picked))}
                    </p>
                  )}

                  {/* The verdict says how they did; this says how to do it,
                      for right and wrong alike. A separate box rather than more
                      of the verdict, so the working is never buried in it and
                      each step gets its own line. */}
                  {st.predicted && (
                    <div style={styles.explain}>
                      <p style={styles.explainHead}>How to work it out</p>
                      {predict.explain.map((line, k) => (
                        <p key={k} style={styles.explainLine}>{prose(line)}</p>
                      ))}
                    </div>
                  )}
                  </>)}

                  {/* 2 · change it */}
                  {opened && stage.control && (
                    <>
                      {/* A control with no figure is tried, not drawn. */}
                      <p style={styles.phase}>
                        {step.draw} · {drawsIt(stage) ? 'Draw your own' : 'Try it yourself'}
                      </p>
                      <p style={styles.prompt}>{prose(stage.control.prompt)}</p>

                      {(() => {
                        // The box to try a value, and the pictures of it. A figure the
                        // student steps through comes FIRST, its box after: with steps to
                        // click through, a box above them read as the thing to do before
                        // the picture had been looked at (review, 2026-11-29).
                        const tryIt = (
                          <>
                              {stage.control.pick && (
                                <>
                                  <p style={styles.hint}>{prose(stage.control.hint)}</p>
                                  {st.entryError && <p role="alert" style={styles.error}>{st.entryError}</p>}
                                  <figure style={styles.figure}>
                                    <GridCanvas
                                      grid={stage.control.render!(st.drawn, st.current)}
                                      value={st.pickedPoints}
                                      maxPoints={stage.control.pick.maxPoints}
                                      onChange={pts => pickPoints(i, stage, pts)}
                                    />
                                  </figure>
                                </>
                              )}
        
                              {/* Several boxes, held in `typed` as "a:b:c" until tried:
                                  a ratio, with colons between, or — given an
                                  `inputUnit` — separate amounts, each named and with
                                  its unit, since two stocks are not a ratio. */}
                              {!stage.control.pick && stage.control.inputs && (() => {
                                const names = stage.control.inputs
                                const unit = stage.control.inputUnit
                                const layout = stage.control.inputLayout
                                // Wide enough for the domain's biggest number: 64px
                                // held one or two digits and clipped "1500".
                                const width = `${Math.max(64, 16 + 14 * String(stage.control.domain.max).length)}px`
                                const typed = names.map((_, k) => st.typed.split(':')[k] ?? '')
                                const setBox = (k: number, v: string) => typed.map((t, j) => (j === k ? v : t)).join(':')
                                const box = (k: number) => (
                                  <input
                                    key={k}
                                    id={`v-${i}-${k}`}
                                    aria-label={names[k]}
                                    type="number"
                                    // No pad without a minus where the domain goes below 0 (lib/skills/keypad.ts).
                                    inputMode={numberBoxKeypad(stage.control!.domain.min, 'numeric')}
                                    value={typed[k]}
                                    min={stage.control!.domain.min}
                                    max={stage.control!.domain.max}
                                    step={stage.control!.domain.step}
                                    onChange={e => update(i, { typed: setBox(k, e.target.value) })}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') { e.preventDefault(); draw(i, stage, st.typed) }
                                    }}
                                    style={{
                                      ...styles.numberInput, width,
                                      ...(layout ? { width: '56px' } : {}),
                                      ...(layout?.[k]?.raised ? styles.raisedInput : {}),
                                    }}
                                  />
                                )
                                const tryButton = (
                                  <button
                                    style={{ ...primaryButton, width: 'auto' }}
                                    onClick={() => draw(i, stage, st.typed)}
                                  >
                                    {drawsIt(stage) ? 'Draw it' : 'Try it'}
                                  </button>
                                )
                                if (layout) {
                                  // A line of maths with boxes in it: "[ ] × 10^[ ]".
                                  // Each raised box stays on the line with what
                                  // it is a power of, so a phone breaks between
                                  // two numbers and never inside one.
                                  const groups: number[][] = []
                                  names.forEach((_, k) => {
                                    // A fraction's bottom box is drawn with its top one.
                                    if (layout[k - 1]?.fraction) return
                                    if (layout[k]?.raised && groups.length) groups[groups.length - 1].push(k)
                                    else groups.push([k])
                                  })
                                  return (
                                    <div style={styles.row}>
                                      {groups.map(g => (
                                        <span key={g[0]} style={styles.mathBoxes}>
                                          {g.map(k => (
                                            <Fragment key={k}>
                                              {layout[k]?.before && <span aria-hidden="true" style={styles.mathText}>{layout[k].before}</span>}
                                              {layout[k]?.fraction ? (
                                                <FractionInput
                                                  label={layout[k].fraction}
                                                  value={{ top: typed[k], bottom: typed[k + 1] }}
                                                  onChange={v => update(i, {
                                                    typed: typed.map((t, j) => (j === k ? v.top : j === k + 1 ? v.bottom : t)).join(':'),
                                                  })}
                                                  onEnter={() => draw(i, stage, st.typed)}
                                                />
                                              ) : box(k)}
                                            </Fragment>
                                          ))}
                                        </span>
                                      ))}
                                      {tryButton}
                                    </div>
                                  )
                                }
                                if (unit) {
                                  return (
                                    <div style={styles.row}>
                                      {names.map((name, k) => (
                                        <span key={k} style={styles.row}>
                                          <label htmlFor={`v-${i}-${k}`} style={styles.varLabel}>{name} =</label>
                                          {box(k)}
                                          <span style={styles.unit}>{typeof unit === 'string' ? unit : unit[k]}</span>
                                        </span>
                                      ))}
                                      {tryButton}
                                    </div>
                                  )
                                }
                                return (
                                  <div style={styles.row}>
                                    <label htmlFor={`v-${i}-0`} style={styles.varLabel}>
                                      {names.join(' : ')} =
                                    </label>
                                    {names.flatMap((_, k) => (k === 0
                                      ? [box(k)]
                                      : [<span key={`c${k}`} aria-hidden="true" style={styles.varLabel}>:</span>, box(k)]))}
                                    {tryButton}
                                  </div>
                                )
                              })()}
                              {!stage.control.pick && !stage.control.inputs && (
                              <div style={styles.row}>
                                <label htmlFor={`v-${i}`} style={styles.varLabel}>
                                  {stage.control.name} =
                                </label>
                                <input
                                  id={`v-${i}`}
                                  type="number"
                                  // An iPhone's decimal pad has no minus: a domain below 0 asks for
                                  // the keyboard that has one, or a section needing a negative never
                                  // opens (lib/skills/keypad.ts).
                                  inputMode={numberBoxKeypad(stage.control.domain.min)}
                                  value={st.typed}
                                  min={stage.control.domain.min}
                                  max={stage.control.domain.max}
                                  step={stage.control.domain.step}
                                  onChange={e => update(i, { typed: e.target.value })}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') { e.preventDefault(); draw(i, stage, st.typed) }
                                  }}
                                  style={styles.numberInput}
                                />
                                <button
                                  style={{ ...primaryButton, width: 'auto' }}
                                  onClick={() => draw(i, stage, st.typed)}
                                >
                                  {drawsIt(stage) ? 'Draw it' : 'Try it'}
                                </button>
                              </div>
                              )}
                              {!stage.control.pick && (
                                <>
                                  <p style={styles.hint}>{prose(stage.control.hint)}</p>
                                  {st.entryError && <p style={styles.error}>{st.entryError}</p>}
                                </>
                              )}
        
                              {!stage.control.pick && st.drawn.length === 0 && stage.control.suggest && (
                                <div style={styles.chips}>
                                  <span style={styles.chipLabel}>stuck? try</span>
                                  {stage.control.suggest.map(v => (
                                    <button
                                      key={v}
                                      style={styles.chip}
                                      onClick={() => draw(i, stage, stage.control!.inputs
                                        ? splitInputs(v, stage.control!.inputs.length, inputBase(stage.control!)).join(':')
                                        : String(v))}
                                    >
                                      {stage.control!.inputs
                                        ? stage.control!.label(v)
                                        : <>{stage.control!.name} = {String(v).replace('-', '−')}</>}
                                    </button>
                                  ))}
                                </div>
                              )}
        
                              {st.drawn.length > 0 && (
                                <div style={styles.chips}>
                                  <span style={styles.chipLabel}>
                                    {drawsIt(stage) ? 'you have drawn' : 'you have tried'}
                                  </span>
                                  {st.drawn.map((v, k) => (
                                    <button
                                      key={v}
                                      style={{
                                        ...styles.chip,
                                        borderColor: k === st.current ? colors.primary : colors.border,
                                        color: k === st.current ? colors.primary : colors.textSecondary,
                                      }}
                                      onClick={() => update(i, showTry(st.drawn, st.current, st.before, k))}
                                    >
                                      {stage.control!.label(v)}
                                    </button>
                                  ))}
                                </div>
                              )}
        
                              {/* Above the figure, not under the table: it is an
                                  instruction about what to draw NEXT, and under the
                                  table it was read after the drawing was done. */}
                              {/* Not before the first value: every rule's first message
                                  asks for "a second" something, which reads as nonsense
                                  to a student who has not tried one yet. The rule stays
                                  shut either way — that is concludeGate's other job. */}
                              {st.drawn.length > 0 && concludeGate(stage, st.drawn) && (
                                <p style={styles.nudge}>{concludeGate(stage, st.drawn)}</p>
                              )}
        
                          </>
                        )
                        const pictures = (
                          <>
                              {/* A table-native investigation draws nothing: the
                                  numbers in the table ARE the observation. */}
                              {/* The scene and its graph, keyed alike so they are
                                  mounted in the same render: every animation starts
                                  at 0, so mounting together is what keeps the car on
                                  the road and the dot on the line in step. */}
                              {!stage.control.pick && stage.control.render && stage.control.scene && (
                                <figure style={styles.figure}>
                                  <GridCanvas
                                    key={`scene:${i}:${st.current}:${st.before ?? '-'}:${st.drawn[st.current] ?? '-'}`}
                                    grid={reduceMotion
                                      ? still(stage.control.scene(st.drawn, st.current, st.before))
                                      : stage.control.scene(st.drawn, st.current, st.before)}
                                    value={[]}
                                    readOnly
                                  />
                                </figure>
                              )}
                              {!stage.control.pick && stage.control.render && (() => {
                                const steps = stage.control.steps
                                // Clamped: a step past the end would draw nothing.
                                const step = steps ? Math.min(st.step, steps.length - 1) : undefined
                                return (
                                  <>
                                    {stage.control.figureHeading && (
                                      <p style={styles.figureHeading} aria-live="polite">
                                        {prose(stage.control.figureHeading(st.drawn, st.current))}
                                      </p>
                                    )}
                                    <figure style={styles.figure}>
                                      <GridCanvas
                                        // A fresh canvas for each value and step shown. A
                                        // figure's animations run on its own clock, which
                                        // starts when the canvas is created — so without
                                        // this, a bar tried second would already be
                                        // finished, and a step gone back to would not replay.
                                        key={`${i}:${st.current}:${st.before ?? '-'}:${st.drawn[st.current] ?? '-'}:${step ?? '-'}`}
                                        grid={reduceMotion
                                          ? still(stage.control.render(st.drawn, st.current, st.before, step))
                                          : stage.control.render(st.drawn, st.current, st.before, step)}
                                        value={[]}
                                        readOnly
                                      />
                                    </figure>
                                    {steps && step !== undefined && (
                                      <Stepper
                                        at={step}
                                        captions={stage.control.stepCaptions?.(st.drawn, st.current) ?? steps}
                                        go={k => update(i, { step: k })}
                                      />
                                    )}
                                  </>
                                )
                              })()}
                          </>
                        )
                        return stage.control.steps
                          // A rule between: the figure and its steps above, centred,
                          // and the boxes to try, at the page's edge, are two things
                          // (review, 2026-12-08).
                          ? <>{pictures}<div style={styles.tryAfterSteps}>{tryIt}</div></>
                          : <>{tryIt}{pictures}</>
                      })()}

                      {stage.observe && (
                        <div style={styles.tableWrap}>
                          <table style={styles.table}>
                            <thead>
                              <tr>
                                {stage.observe.headers.map(h => (
                                  <th key={h} style={stage.observe!.asWritten ? { ...styles.th, textTransform: 'none', letterSpacing: 'normal' } : styles.th}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {(stage.control!.rows
                                ? stage.control!.rows(st.drawn).length
                                : st.drawn.length) === 0 ? (
                                <tr>
                                  <td style={styles.tdEmpty} colSpan={stage.observe.headers.length}>
                                    {stage.control!.pick
                                      ? 'Nothing yet — tap two points on the line above.'
                                      : drawsIt(stage)
                                        ? 'Nothing yet — type a value above and draw it.'
                                        : 'Nothing yet — type a value above and try it.'}
                                  </td>
                                </tr>
                              ) : (stage.control!.rows
                                ? stage.control!.rows(st.drawn)
                                : tableOrder(stage.control!, st.drawn).map(v => stage.control!.row?.(v) ?? [])
                              ).map((cells, r) => (
                                <tr key={r}>
                                  {cells.map((cell, c) => (
                                    <td key={c} style={styles.td}>{cell}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {/* Under the table it summed up: what the tries settled,
                          once they have settled it. */}
                      {stage.control?.found && st.drawn.length > 0 && !concludeGate(stage, st.drawn) && (
                        <p style={styles.found} aria-live="polite">{prose(stage.control.found(st.drawn))}</p>
                      )}
                    </>
                  )}

                  {/* The section's other steps, one at a time: each opens when the one before it is done. */}
                  {opened && !concludeGate(stage, st.drawn) && (stage.blocks ?? []).map((block, b) => {
                    if (b > 0 && !blockDone(stage.blocks![b - 1], blockFacts(st.blocks[b - 1]))) return null
                    return (
                      <BlockStep
                        key={b}
                        block={block}
                        state={st.blocks[b]}
                        n={step.blocks[b]}
                        seed={`${resolved.skillId}|${JSON.stringify(resolved.params)}|${i}|${b}`}
                        update={patch => updateBlock(i, stage, b, patch)}
                        onMove={m => track('investigation_block', {
                          skill: resolved.skillId, stage: i + 1, block: b + 1, kind: block.kind,
                          step: m.step, correct: m.correct, misconception: m.misconception,
                        })}
                        prose={text => withLinks(text, stage.links)}
                        styles={styles}
                      />
                    )
                  })}

                  {/* 3 · conclude */}
                  {opened && blocksDone && (() => {
                    // Shown above the figure instead; here it only gates.
                    if (concludeGate(stage, st.drawn)) return null
                    const conclude = stage.conclude
                    const state = sentenceState(stage, st.slots)
                    return (
                      <>
                        {conclude && (<>
                        <p style={styles.phase}>{step.rule} · So what is the rule?</p>
                        <p style={styles.sentence}>
                          {conclude.sentence.map((chunk, k) => (
                            <span key={k}>
                              {prose(chunk)}
                              {k < conclude.slots.length && (
                                <select
                                  value={st.slots[k] ?? ''}
                                  disabled={st.done}
                                  onChange={e => pickSlot(i, stage, k, Number(e.target.value))}
                                  style={{
                                    ...styles.select,
                                    borderColor: st.slots[k] === undefined
                                      ? colors.primary
                                      : st.slots[k] === conclude.slots[k].correct
                                        ? colors.successBorder
                                        : colors.warningBorder,
                                  }}
                                >
                                  <option value="">choose…</option>
                                  {conclude.slots[k].options.map((opt, o) => (
                                    <option key={o} value={o}>{opt}</option>
                                  ))}
                                </select>
                              )}
                            </span>
                          ))}
                        </p>

                        {state.firstWrong > -1 && (
                          <p style={{
                            ...styles.verdict,
                            color: colors.warningText,
                            background: colors.warningLight,
                            borderColor: colors.warningBorder,
                          }}>
                            <strong>Look again. </strong>
                            {prose(conclude.slots[state.firstWrong]
                              .diagnosis[st.slots[state.firstWrong]])}
                          </p>
                        )}
                        </>)}

                        {st.done && (
                          <>
                            {conclude && (<>
                            <p style={{
                              ...styles.verdict,
                              color: colors.successText,
                              background: colors.successLight,
                              borderColor: colors.successBorder,
                              // A reason may be set out a point to a line: indices, section 4.
                              whiteSpace: 'pre-line',
                            }}>
                              <strong>That is it. </strong>{withLinks(conclude.because, stage.links)}
                            </p>
                            {conclude.algebraLead && (
                              <p style={styles.algebraLead}>{prose(conclude.algebraLead)}</p>
                            )}
                            {conclude.algebra && (
                              <p style={styles.algebra}>{prose(conclude.algebra)}</p>
                            )}
                            </>)}

                            {stage.naming && (
                              <div style={styles.naming}>
                                <p style={styles.namingTerm}>
                                  <span style={styles.namingLabel}>
                                    {stage.naming.label ?? 'Definition'}:
                                  </span>
                                  {/* One span: this row is a flex container, and
                                      without it "per" and an italic "cent"
                                      become two items with a gap between. */}
                                  <span>{prose(stage.naming.term)}</span>
                                </p>
                                <p style={styles.namingMeans}>{prose(stage.naming.means)}</p>
                                {stage.naming.triangle && <FormulaTriangle {...stage.naming.triangle} />}
                                {stage.naming.figure && (
                                  <figure style={styles.figure}>
                                    <GridCanvas grid={stage.naming.figure} value={[]} readOnly />
                                  </figure>
                                )}
                                <p style={styles.namingElse}>{prose(stage.naming.elsewhere)}</p>
                                <p style={styles.namingPaper}>
                                  <span style={styles.namingPaperLabel}>On the paper</span>
                                  {prose(stage.naming.onThePaper)}
                                </p>
                              </div>
                            )}

                            {stage.aside && (
                              <div style={styles.aside}>
                                <p style={styles.asideHead}>{prose(stage.aside.head)}</p>
                                <p style={styles.asideBody}>{prose(stage.aside.body)}</p>
                              </div>
                            )}

                            {/* 4 · the check. Questions from the bank, so a
                                wrong answer gets the author's own trap
                                explanation rather than a restatement. */}
                            {/* None on the board: the class answers by hand. */}
                            {!board && (stage.check ?? []).length > 0 && (
                              <>
                                {/* A section whose only check is a challenge
                                    gets no heading: "Check you have it" over
                                    nothing but an optional harder question
                                    reads as a question that failed to load. */}
                                {(stage.check ?? []).some(c => !c.challenge && !unavailable.has(c.questionId)) && (
                                  <p style={styles.phase}>{step.check} · Check you have it</p>
                                )}
                                {(stage.check ?? []).map((check, c) => (
                                  <div key={check.questionId} style={unavailable.has(check.questionId) ? { display: 'none' } : styles.check}>
                                    {check.challenge && (
                                      <p style={styles.challenge}>
                                        Challenge — harder than this section needs
                                      </p>
                                    )}
                                    {check.note && (
                                      <p style={styles.checkNote} role="note">{prose(check.note)}</p>
                                    )}
                                    <BankQuestion
                                      questionId={check.questionId}
                                      negativeAnswer={check.negativeAnswer}
                                      // Not the numbers this section just
                                      // worked, or the answer is on screen:
                                      // its question, each row of the
                                      // student's table, each block, the card
                                      // and the aside.
                                      avoidNumbersOf={[`${ask} ${check.avoidNumbersOf ?? ''}`, ...sectionShows(stage, st.drawn)]}
                                      // A check that cannot load must not
                                      // trap the student on the section.
                                      onUnavailable={() => {
                                        markAnswered(i, c)
                                        setUnavailable(prev => new Set(prev).add(check.questionId))
                                      }}
                                      onAnswered={o => {
                                        markAnswered(i, c)
                                        track('investigation_check', {
                                          skill: resolved!.skillId,
                                          stage: i + 1,
                                          check: c + 1,
                                          question: o.questionId,
                                          correct: o.correct,
                                          misconception: o.misconception,
                                        })
                                      }}
                                    />
                                  </div>
                                ))}
                              </>
                            )}
                          </>
                        )}
                      </>
                    )
                  })()}
                </>
              )}
              {!locked && !shutHere && (
                <div style={{ ...styles.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <button
                    style={{ ...secondaryButton, width: 'auto', visibility: onScreen === 0 ? 'hidden' : 'visible' }}
                    onClick={() => setCurrent(onScreen - 1)}
                  >
                    ← Back
                  </button>
                  {/* On EVERY section, the last included. It used to stop at the
                      second-to-last, which left "Back" as the only button at
                      the foot of the last section — the button a student
                      finishing up was most likely to click next. */}
                  {(() => {
                    const ready = board ? st.done : stageComplete(stage, st.done, answeredMap(st))
                    const target = nextSection(onScreen, complete.map((c, k) => (k === onScreen ? ready : c)), optional)
                    const last = target === 'finish'
                    // Sent here by a wrong answer: the way back to that
                    // question, on fresh numbers, is the point of the visit
                    // (docs/audit/33, D3), so it leads and the rest follows.
                    const retry = entry?.from && entry.section === i ? entry.from : null
                    // The end of the signed-out preview: once this section is
                    // done and the next is shut, the prompt to register takes
                    // the place of "Next section". Before it is done, the usual
                    // greyed button stays, so there is no prompt at the door.
                    const gateAt = ready && target !== 'finish'
                      && previewShut(target, { signedOut, board, entry }) ? target : null
                    const onward = last ? 'Finish →'
                      : retry ? 'Carry on with the investigation →'
                      : target === onScreen + 1 ? 'Next section →'
                      : `Back to section ${target + 1} →`
                    return (
                    <>
                    <span style={styles.row}>
                    {retry && ready && (
                      <a
                        href={`/practice/question/${retry}`}
                        onClick={() => track('investigation_retry', {
                          skill: resolved.skillId, stage: i + 1, question: retry,
                        })}
                        style={{ ...primaryButton, width: 'auto', textDecoration: 'none' }}
                      >
                        Try that question again →
                      </a>
                    )}
                    {gateAt === null && <button
                      // A disabled control that looks enabled reads as a
                      // broken button, not as a step still to finish.
                      style={{
                        ...(retry ? secondaryButton : primaryButton),
                        width: 'auto',
                        opacity: ready ? 1 : 0.45,
                        cursor: ready ? 'pointer' : 'not-allowed',
                      }}
                      title={ready ? undefined : 'Finish the rule and have a go at the check first'}
                      disabled={!ready}
                      onClick={() => {
                        if (target === 'finish') {
                          if (!finishLogged.current) {
                            finishLogged.current = true
                            track('investigation_finish', { skill: resolved.skillId })
                            if (studentId && !board) recordInvestigationCompletion(studentId, resolved.skillId)
                          }
                          setFinished(true)
                        } else {
                          setCurrent(target)
                          window.scrollTo({ top: 0 })
                        }
                        track('investigation_section_done', {
                          skill: resolved.skillId, stage: i + 1,
                          ...(entry?.section === i ? { from: entry.from ? 'question' : 'link' } : {}),
                        })
                      }}
                    >
                      {onward}
                    </button>}
                    </span>
                    {last && extra !== -1 && extra !== onScreen && (
                      <p style={styles.prompt}>
                        {`Section ${extra + 1}, ${resolved.stages[extra].title}, is on the Higher paper only, so you `
                          + 'can finish here. It stays open if you want to try it.'}
                      </p>
                    )}
                    {gateAt !== null && (
                      <LessonGate
                        skillId={resolved.skillId}
                        section={gateAt}
                        sectionTitle={resolved.stages[gateAt].title}
                      />
                    )}
                    </>
                    )
                  })()}
                </div>
              )}
            </section>
          )
        })}

        {allDone && finished && (
          <section ref={finishRef} style={{ ...styles.card, borderColor: colors.primary }}>
            <p style={styles.finishedHead}>You have finished {resolved.title}</p>
            {/* A Foundation student finished without a Higher-only section: it is still there for them. */}
            {extra !== -1 && (
              <p style={styles.prompt}>
                {`Section ${extra + 1}, ${resolved.stages[extra].title}, is on the Higher paper only. `}
                <button
                  style={{ ...secondaryButton, width: 'auto' }}
                  onClick={() => {
                    track('investigation_extra', { skill: resolved.skillId, stage: extra + 1 })
                    setFinished(false)
                    setCurrent(extra)
                    window.scrollTo({ top: 0 })
                  }}
                >
                  {`Try section ${extra + 1} →`}
                </button>
              </p>
            )}
            <p style={styles.outcomesHead}>You can now:</p>
            <ul style={styles.ticks}>
              {investigation.outcomes.points.map((o, i) => (
                <li key={i} style={styles.tick}>
                  <span aria-hidden="true" style={styles.tickMark}>✓</span>
                  <span>{prose(o)}</span>
                </li>
              ))}
            </ul>
            <p style={styles.h}>Now try it on real questions</p>
            <p style={styles.prompt}>
              Nothing in the investigation counted towards your progress. These do — they are
              marked the same way every other question is.
            </p>
            <div style={styles.row}>
              <button
                style={{ ...primaryButton, width: 'auto' }}
                onClick={() => {
                  track('investigation_transfer', {
                    skill: resolved.skillId,
                    questions: resolved.transferQuestionIds.length,
                  })
                  // An authored list where one exists; practice on the skill
                  // otherwise, which is the honest fallback rather than a dead
                  // button (docs/audit/31 §6).
                  router.push(resolved.transferQuestionIds.length
                    ? `/practice/question/${resolved.transferQuestionIds[0]}`
                    : '/practice')
                }}
              >
                Try some questions
              </button>
              {followOnFor(resolved.skillId) && (
                <button
                  style={{ ...secondaryButton, width: 'auto' }}
                  onClick={() => {
                    track('worked_example_prompt_click', { skill: resolved.skillId, from: 'investigation_finish' })
                    router.push(followOnFor(resolved.skillId)!)
                  }}
                >
                  See the steps worked through
                </button>
              )}
              {getBriefing(resolved.skillId) && (
                <button
                  style={{ ...secondaryButton, width: 'auto' }}
                  onClick={() => router.push(skillPath(resolved.skillId))}
                >
                  How to prepare for this in an exam
                </button>
              )}
            </div>
          </section>
        )}

        {/* The next skill on the student's course track (docs/audit/35).
            Not on the board: a class is not on one student's track. */}
        {allDone && finished && !board && (
          <NextStop from="investigation" after={resolved.skillId} />
        )}
      </div>
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  introToggle: {
    background: 'none', border: 'none', padding: 0, margin: '8px 0 0', cursor: 'pointer',
    fontSize: font.base, color: colors.primary, fontWeight: '600', textAlign: 'left',
  },
  outcomesHead: {
    fontSize: font.base, color: colors.textSecondary, margin: '10px 0 4px',
  },
  // NOT a flex column: flex items are not list-items, so the bullet markers
  // vanish and the list reads as four stray indented lines.
  // listStyleType is set explicitly: the global reset clears it on every ul,
  // so inheriting leaves four stray indented lines with no bullets.
  outcomes: {
    margin: 0, paddingLeft: '22px', listStyleType: 'disc',
  },
  outcome: {
    fontSize: font.base, color: colors.textSecondary, lineHeight: 1.5, marginBottom: '3px',
  },
  finishedHead: { fontSize: font.xl, fontWeight: '700', margin: 0, color: colors.textPrimary },
  ticks: { margin: '0 0 6px', padding: 0, listStyleType: 'none' },
  tick: {
    display: 'flex', gap: '8px', fontSize: font.base, color: colors.textPrimary,
    lineHeight: 1.5, marginBottom: '4px',
  },
  tickMark: { color: colors.successText, fontWeight: '700' },
  construction: {
    border: `1px solid ${colors.warningBorder}`,
    background: colors.warningLight,
    color: colors.warningText,
    borderRadius: radius.sm,
    padding: '12px 15px',
    fontSize: font.base,
    lineHeight: 1.55,
  },
  constructionHead: { display: 'block', marginBottom: '3px' },
  page: { minHeight: '100vh', background: colors.background, padding: '24px 16px 64px' },
  wrap: { maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' },
  boardNote: { fontSize: font.sm, color: colors.textSecondary, margin: 0 },
  // The figure's own width (styles.figure), centred with it: the figure, its
  // caption and its buttons read as one thing, apart from the box to try below.
  stepper: {
    width: '100%', maxWidth: '420px', alignSelf: 'center', boxSizing: 'border-box',
    display: 'flex', flexDirection: 'column', gap: '10px',
  },
  stepCaption: { margin: 0, fontSize: font.base, color: colors.textPrimary },
  stepCount: { fontSize: font.sm, color: colors.textSecondary },
  stepButtons: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' },
  // Over the figure, at its width like the stepper under it: which value it shows.
  figureHeading: {
    width: '100%', maxWidth: '420px', alignSelf: 'center', boxSizing: 'border-box',
    margin: 0, fontSize: font.base, fontWeight: '600', color: colors.textPrimary,
  },
  tryAfterSteps: {
    display: 'flex', flexDirection: 'column', gap: '12px',
    borderTop: `1px solid ${colors.border}`, paddingTop: '16px', marginTop: '4px',
  },
  boardLeave: { color: colors.primary, fontWeight: '600', textDecoration: 'none' },
  eyebrow: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.09em', textTransform: 'uppercase',
    color: colors.textHint, margin: 0,
  },
  title: { fontSize: font.xl, fontWeight: '750', margin: '6px 0 0', color: colors.textPrimary },
  // No width cap of its own. It used to stop at 36em inside a 760px page, which
  // wrapped the opening into twice the lines it needed above every stage.
  lede: { fontSize: font.base, color: colors.textSecondary, margin: '8px 0 0' },
  card: {
    background: colors.card, border: `1px solid ${colors.border}`, borderRadius: radius.lg,
    padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px',
  },
  h: { fontSize: font.lg, fontWeight: '700', margin: 0, color: colors.textPrimary },
  stageN: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.07em', textTransform: 'uppercase',
    color: colors.textHint, margin: 0,
  },
  // pre-line: a question may set its facts out a line each, as a paper does
  // (proportion section 3's two packs); a question without line breaks wraps
  // exactly as before.
  ask: { fontSize: font.lg, fontWeight: '650', margin: 0, color: colors.textPrimary, lineHeight: 1.35, whiteSpace: 'pre-line' },
  phase: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase',
    color: colors.primary, margin: '4px 0 0',
  },
  prompt: { fontSize: font.base, color: colors.textPrimary, margin: 0 },
  /** What a question gives, set out a line each: the names in a column, the values beside them. */
  given: {
    margin: 0, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px',
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, background: colors.card,
  },
  givenRow: { display: 'flex', gap: '12px', alignItems: 'baseline' },
  givenName: { flex: '0 0 84px', fontSize: font.base, color: colors.textSecondary },
  givenValue: { margin: 0, fontSize: font.lg, fontWeight: 700, color: colors.textPrimary },
  hint: { fontSize: font.sm, color: colors.textHint, margin: 0 },
  error: { fontSize: font.sm, color: colors.warningText, margin: 0 },
  row: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  // A grid renders at its container width with its height following the cell
  // ratio, so in a wide column a tall grid fills the screen and the student
  // scrolls past the question to reach it. Capped and centred instead.
  figure: { margin: 0, width: '100%', maxWidth: '420px', alignSelf: 'center' },
  pips: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' },
  pip: {
    width: '26px', height: '26px', borderRadius: '50%', display: 'inline-flex',
    alignItems: 'center', justifyContent: 'center', fontSize: font.sm, fontWeight: '700',
    background: colors.card, border: `1px solid ${colors.border}`, color: colors.textHint,
  },
  pipNow: { borderColor: colors.primary, color: colors.primary, background: colors.cardAlt },
  pipDone: { borderColor: colors.success, color: colors.successText, background: colors.successLight },
  pipCount: { fontSize: font.sm, color: colors.textHint, marginLeft: '4px' },
  check: {
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, padding: '14px 16px',
    display: 'flex', flexDirection: 'column', gap: '10px',
  },
  checkAsk: { fontSize: font.base, fontWeight: '600', margin: 0, color: colors.textPrimary },
  // Deliberately louder than a hint: it is the one instruction in the section
  // that changes what the student does next, and as grey small print under the
  // table it was missed.
  nudge: {
    margin: 0,
    padding: '12px 14px',
    fontSize: font.base,
    fontWeight: '600',
    color: colors.warningText,
    background: colors.warningLight,
    border: `1px solid ${colors.warningBorder}`,
    borderLeft: `4px solid ${colors.warning}`,
    borderRadius: radius.sm,
  },
  varLabel: { fontSize: font.lg, fontWeight: '700', fontStyle: 'italic', color: colors.textPrimary },
  unit: { fontSize: font.base, color: colors.textSecondary },
  typedPart: { display: 'flex', flexDirection: 'column', gap: '6px', margin: '0 0 14px' },
  typedLabel: { fontSize: font.base, color: colors.textPrimary, lineHeight: 1.5 },
  typedMark: {
    fontSize: font.base, lineHeight: 1.5, margin: '2px 0 0', padding: '10px 14px',
    border: '1px solid', borderRadius: '8px',
  },
  higherTag: {
    display: 'block', width: 'fit-content', margin: '0 0 10px', padding: '2px 10px', borderRadius: '999px',
    fontSize: font.sm, fontWeight: 600, color: colors.primaryHover, background: colors.cardAlt,
    border: `1px solid ${colors.border}`,
  },
  intro: { fontSize: font.base, color: colors.textSecondary, lineHeight: 1.6, margin: '0 0 10px' },
  numberInput: {
    width: '5.5rem', padding: '8px 10px', fontSize: font.base, fontFamily: 'inherit',
    border: `1px solid ${colors.primary}`, borderRadius: radius.sm,
    background: colors.card, color: colors.textPrimary,
  },
  /** A number in standard form as boxes, kept on one line, with room above for the raised one. */
  mathBoxes: { display: 'inline-flex', alignItems: 'flex-start', gap: '6px', whiteSpace: 'nowrap', paddingTop: '10px' },
  mathText: { alignSelf: 'center', fontSize: font.lg, color: colors.textPrimary },
  raisedInput: { width: '52px', minHeight: '36px', padding: '4px 6px', fontSize: font.sm, marginTop: '-10px', boxSizing: 'border-box' },
  choices: { display: 'flex', flexDirection: 'column', gap: '8px' },
  letter: { display: 'inline-block', minWidth: '1.6em', color: colors.primaryHover },
  boardWhy: { display: 'block', marginTop: '6px', fontSize: font.sm, color: colors.textSecondary, lineHeight: '1.5' },
  choice: {
    width: '100%', textAlign: 'left', padding: '10px 13px', fontSize: font.base,
    fontFamily: 'inherit', border: '1px solid', borderRadius: radius.sm, cursor: 'pointer',
    color: colors.textPrimary,
  },
  verdict: {
    fontSize: font.base, padding: '11px 13px', borderRadius: radius.sm,
    border: '1px solid', margin: 0, lineHeight: 1.5,
  },
  // Matches the "Why" box under a bank question's verdict, so the two read as
  // the same thing wherever a student meets them.
  explain: {
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, padding: '12px 14px',
    display: 'flex', flexDirection: 'column', gap: '4px',
  },
  explainHead: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase',
    color: colors.textHint, margin: '0 0 4px',
  },
  explainLine: { fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: 1.6 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'baseline' },
  chipLabel: { fontSize: font.sm, color: colors.textHint },
  chip: {
    padding: '5px 11px', fontSize: font.sm, fontFamily: 'inherit', fontStyle: 'italic',
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, background: colors.card,
    color: colors.textSecondary, cursor: 'pointer',
  },
  found: {
    margin: 0,
    padding: '12px 14px',
    fontSize: font.base,
    color: colors.successText,
    background: colors.successLight,
    border: `1px solid ${colors.successBorder}`,
    borderLeft: `4px solid ${colors.successBorder}`,
    borderRadius: radius.sm,
  },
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
  tdEmpty: { padding: '7px 0', color: colors.textHint, fontStyle: 'italic' },
  sentence: { fontSize: font.lg, lineHeight: 2.2, margin: 0, color: colors.textPrimary },
  select: {
    fontSize: font.base, fontFamily: 'inherit', padding: '4px 6px', margin: '0 2px',
    border: '1px solid', borderRadius: radius.sm, background: colors.card,
    color: colors.textPrimary, maxWidth: '100%',
  },
  naming: {
    border: `1px solid ${colors.border}`, borderTop: `3px solid ${colors.primary}`,
    borderRadius: radius.sm, padding: '15px 17px', display: 'flex', flexDirection: 'column',
    gap: '7px',
  },
  namingLabel: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase',
    color: colors.primary, marginRight: '10px',
  },
  namingTerm: {
    fontSize: font.lg, fontWeight: '700', margin: 0, color: colors.textPrimary,
    display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '2px',
  },
  // Monospace and indented: it is a line of working, and it reads as one.
  algebraLead: {
    fontSize: font.base, margin: '0 0 8px', color: colors.textSecondary, lineHeight: 1.55,
  },
  algebra: {
    margin: 0,
    padding: '10px 14px',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: font.base,
    color: colors.textPrimary,
    background: colors.cardAlt,
    border: `1px solid ${colors.border}`,
    borderRadius: radius.sm,
    overflowX: 'auto',
    // Authored over several lines, so it reads as working rather than as one
    // long run-on.
    whiteSpace: 'pre-line',
  },
  challenge: {
    margin: 0,
    fontSize: font.sm,
    fontWeight: '700',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: colors.warningText,
  },
  // Said before the question, in the page's own voice — not a warning, so not
  // in the warning colours; a quiet aside with a rule down its edge.
  checkNote: {
    margin: 0, padding: '8px 12px', fontSize: font.base, lineHeight: 1.55,
    color: colors.textSecondary, background: colors.cardAlt,
    borderLeft: `3px solid ${colors.primary}`, borderRadius: radius.sm,
  },
  namingMeans: { fontSize: font.base, fontWeight: '600', margin: 0, color: colors.textPrimary },
  namingElse: { fontSize: font.base, margin: 0, color: colors.textSecondary, lineHeight: 1.55 },
  namingPaper: {
    fontSize: font.base, fontStyle: 'italic', margin: 0, color: colors.textSecondary,
    borderTop: `1px solid ${colors.border}`, paddingTop: '9px',
  },
  namingPaperLabel: {
    fontStyle: 'normal', fontSize: font.sm, fontWeight: '700', letterSpacing: '0.08em',
    textTransform: 'uppercase', color: colors.textHint, marginRight: '8px',
  },
  aside: {
    border: `1px solid ${colors.border}`, borderLeft: `3px solid ${colors.textHint}`,
    borderRadius: radius.sm, padding: '13px 15px',
  },
  asideHead: { fontSize: font.base, fontWeight: '700', margin: '0 0 5px', color: colors.textPrimary },
  asideBody: { fontSize: font.base, margin: 0, color: colors.textSecondary, lineHeight: 1.55 },
}
