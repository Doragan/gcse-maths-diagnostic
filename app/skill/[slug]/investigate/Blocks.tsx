'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import type { Block, WorkingLine } from '../../../../data/investigations/types'
import {
  lineOptions, readNumber, tableTargetResponse, tableMultiplierResponse, tableCellResponse,
  tableOwnTargetResponse, multiplierText, tableBackMultiplierResponse, tableBackPeopleResponse,
} from '../../../../lib/skills/investigation'
import { typedReply, wantsSquareKey } from '../../../../lib/skills/typedExpression'
import { boxes } from '../../../../lib/skills/standardForm'
import { fractionBoxes, splitFraction } from '../../../../lib/skills/typedFraction'
import FractionInput from '../../../../components/lesson/FractionInput'
import { drawReply } from '../../../../lib/skills/barDrawing'
import { figureWidth } from '../../../../lib/skills/figureWidth'
import type { GridPoint, RenderedGrid } from '../../../../lib/questions/gridDraw'
import { colors, font, radius, primaryButton, secondaryButton, SITE_NAV_HEIGHT } from '../../../../lib/styles'
import GridCanvas from '../../../../components/practice/GridCanvas'
import { still, useReducedMotion } from '../../../../components/lesson/motion'
import { equationBars, barsLength, barsMissing } from '../../../../lib/skills/equationBars'
import { solutionOf } from '../../../../lib/skills/equationLines'
import {
  ladderSteps, ladderRowResponse, ruleResponse, ruleAnswer, ruleLabel, rowWorking, rowValue, powerName,
  ladderRules, wantsFraction,
  splitRoot, splitName, splitLabel, splitValue, splitStepResponse, splitStepAnswer, splitRowResponse,
  splitNameResponse, splitNameAnswer,
} from '../../../../lib/skills/ladder'
import {
  BOX_KINDS, boxResponse, valueResponse, machineFigure, machineSteps,
} from '../../../../lib/skills/machineBlock'
import {
  STEP_KINDS, patternStep, patternSteps, rowResponse, rowsShown, stepResponse,
} from '../../../../lib/skills/patternBlock'
import { fmt, opText } from '../../../../lib/skills/machine'
import { blockNumbers, ladderKeypad, numberKeypad } from '../../../../lib/skills/keypad'

// ─────────────────────────────────────────────────────────────────────────────
// The other kinds of step a section can be made of (data/investigations/types,
// `Block`): a solution line by line, a solution with a slip to find, and two
// solutions side by side. Each is marked, like every step on the page.
//
// The page holds the state, so going to another section and back keeps it;
// this draws one block and reports what the student did.
// ─────────────────────────────────────────────────────────────────────────────

/** What the student has done in one block. */
export type BlockState = {
  /** Solve: how many lines are in. */
  at: number
  /** Options already picked and found wrong, at the step or question in hand. */
  tried: number[]
  /** What to say about the last wrong move, if anything. */
  said: string
  typed: string
  /** Mistake: the slip's line found. */
  found: boolean
  /** Mistake: the reason for it picked right. */
  reasoned: boolean
  /** Compare: the option picked, once answered. */
  answer: number | null
  /** Ratio table: the new column, a step at a time. */
  table: TableState
  /** Ratio table: the student's own column, where the block has one. */
  table2: TableState
  /** Ratio table: the column read backwards, where the block has one. */
  table3: TableState
  /** Ratio table: the new column is right, every row of it. Ladder: the last row is in. */
  reached: boolean
  /** Ladder: wrong tries at the step in hand — two, and "Show me" is offered. */
  misses: number
  /** Ladder: the live box's mark, red until it is changed. */
  mark: boolean | null
  /** Ladder: a rule shown rather than found, said until the next check. */
  note: string
  /**
   * Ladder: the note is a rule the student found, said as a "Yes." — without
   * it a right rule only drew two small arrows between the rows, and read as
   * no answer at all (indices review, 2026-12-21).
   */
  noteRight: boolean
  /** Machine: the operation picked for the box in hand, '' until one is. */
  op: string
  /** Solve: the bar drawn at a 'draw' step, before it is checked. */
  drawn: GridPoint[]
}

/** The ratio table's new column as the student fills it in. */
export type TableState = {
  /** 0: how many people; 1: the multiplier; 2: the other rows; 3: done. */
  phase: 0 | 1 | 2 | 3
  /** What was typed for the first row, and whether the last check found it right. */
  target: string
  targetMark: boolean | null
  /** What was typed for the multiplier, and its mark. */
  k: string
  kMark: boolean | null
  /** Per row, what was typed and its mark (row 0 unused: it is `target`). */
  cells: string[]
  marks: (boolean | null)[]
}

/** A ratio table's new column before anything is typed in it. */
const blankColumn = (block: Block): TableState => ({
  phase: 0, target: '', targetMark: null, k: '', kMark: null,
  cells: block.kind === 'ratioTable' ? block.start.map(() => '') : [],
  marks: block.kind === 'ratioTable' ? block.start.map(() => null) : [],
})

/**
 * A block before the student has done anything. A faded example opens with its
 * given lines already in — "the first line is done for you" — and only a worked
 * example, where every line is given, is revealed one line at a time.
 */
export const blankBlock = (block: Block): BlockState => ({
  at: block.kind === 'solve' && block.steps.some(s => s.ask) ? block.steps.findIndex(s => s.ask) : 0,
  tried: [], said: '', typed: '', found: false, reasoned: false, answer: null,
  table: blankColumn(block),
  table2: blankColumn(block),
  table3: blankColumn(block),
  reached: false,
  misses: 0,
  mark: null,
  note: '',
  noteRight: false,
  op: '',
  drawn: [],
})

/** One move, for the page's events: which step, whether it was right, and the tag it carries. */
export type BlockMove = { step: number; correct: boolean; misconception: string | null }

type Props = {
  block: Block
  state: BlockState
  /** The step's number in the section, before its label. */
  n: number
  /** Fixes the order of a choose step's lines for this draw. */
  seed: string
  update: (patch: Partial<BlockState>) => void
  onMove: (move: BlockMove) => void
  prose: (text: string) => ReactNode
  styles: Record<string, CSSProperties>
  /**
   * What a line of a solution is called: "Show the next step", "Which step
   * comes next?" on the worked-example page (review, 2026-12-15); the
   * investigations keep "line".
   */
  stepWord?: 'line' | 'step'
}

export default function BlockStep({ block, state, n, seed, update, onMove, prose, styles, stepWord }: Props) {
  return (
    <>
      <p style={styles.phase}>{n} · {block.label}</p>
      {/* pre-line: an intro may set out steps a line each (the ratio table's). */}
      <p style={{ ...styles.prompt, whiteSpace: 'pre-line' }}>{prose(block.intro)}</p>
      {block.kind === 'solve' && <Solve {...{ block, state, seed, update, onMove, prose, styles, stepWord }} />}
      {block.kind === 'mistake' && <Mistake {...{ block, state, update, onMove, prose, styles, stepWord }} />}
      {block.kind === 'compare' && <Compare {...{ block, state, update, onMove, prose, styles }} />}
      {block.kind === 'ratioTable' && <RatioTable {...{ block, state, update, onMove, prose, styles }} />}
      {block.kind === 'ladder' && <LadderBlock {...{ block, state, update, onMove, prose, styles }} />}
      {block.kind === 'split' && <SplitBlock {...{ block, state, update, onMove, prose, styles }} />}
      {block.kind === 'machine' && <MachineBuild {...{ block, state, update, onMove, prose, styles }} />}
      {block.kind === 'pattern' && <PatternTable {...{ block, state, update, onMove, prose, styles }} />}
    </>
  )
}

/** A cell's number as the table shows it. */
const show = (v: number) => String(+v.toFixed(6))

/**
 * The ratio table: the given column, then a new column for the number the
 * question asks about, then — where the block has `own` — a column for a
 * number the student chooses. Each new column is filled in the same three
 * steps: how many people, the multiplier, every other row, each marked green
 * or red before the next opens.
 */
function RatioTable({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'ratioTable' }> }) {
  const [n] = block.start
  const first = block.rows[0].name
  /**
   * The new columns, in order: the question's, the student's own, and one
   * read backwards — an amount given, the people found.
   */
  type ColKind = 'question' | 'own' | 'back'
  type Col = { key: 'table' | 'table2' | 'table3'; st: TableState; kind: ColKind; own: boolean }
  const cols: Col[] = [
    { key: 'table', st: state.table, kind: 'question', own: false },
    ...(block.own ? [{ key: 'table2' as const, st: state.table2, kind: 'own' as const, own: true }] : []),
    ...(block.back ? [{ key: 'table3' as const, st: state.table3, kind: 'back' as const, own: false }] : []),
  ]
  /** The column being filled in now: the first not finished. */
  const live = cols.find(c => c.st.phase < 3) ?? null
  /** The first row a column is for, once that step is right. */
  const backPeople = block.back ? (n * block.back.amount) / block.start[block.back.row] : 0
  const forOf = (c: Col) => (c.kind === 'own' ? Number(readNumber(c.st.target)) : c.kind === 'back' ? backPeople : block.target)
  const setCol = (key: Col['key'], patch: Partial<TableState>, more: Partial<BlockState> = {}) =>
    update({ ...more, [key]: { ...state[key], ...patch } })
  /** Steps are numbered on from the column before: 1–3, 4–6, then two more. */
  const stepBase = (c: Col) => cols.slice(0, cols.indexOf(c)).reduce((s, x) => s + (x.kind === 'back' ? 2 : 3), 0)
  const isLast = (c: Col) => c === cols[cols.length - 1]

  // The backwards column: the multiplier first (phase 0), then the people (1).
  function checkBackMultiplier(c: Col) {
    const v = readNumber(c.st.k)
    if (v === null) { update({ said: 'Type a number: a decimal, or a division with ÷ or /.' }); return }
    const r = tableBackMultiplierResponse(block, v)
    onMove({ step: stepBase(c) + 1, correct: r.right, misconception: r.misconception || null })
    setCol(c.key, { kMark: r.right, phase: r.right ? 1 : 0 }, { said: r.why })
  }
  function checkBackPeople(c: Col) {
    const v = readNumber(c.st.target)
    if (v === null) { update({ said: `Type a number of ${first}.` }); return }
    const r = tableBackPeopleResponse(block, v)
    onMove({ step: stepBase(c) + 2, correct: r.right, misconception: r.misconception || null })
    setCol(c.key, { targetMark: r.right, phase: r.right ? 3 : 1 }, {
      said: r.why,
      reached: state.reached || (r.right && isLast(c)),
    })
  }

  function checkTarget(c: Col) {
    const v = readNumber(c.st.target)
    if (v === null) { update({ said: `Type a number of ${first}.` }); return }
    const r = c.own ? tableOwnTargetResponse(block, v) : tableTargetResponse(block, v)
    onMove({ step: stepBase(c) + 1, correct: r.right, misconception: r.misconception || null })
    setCol(c.key, { targetMark: r.right, phase: r.right ? 1 : 0 }, { said: r.why })
  }

  function checkMultiplier(c: Col) {
    const v = readNumber(c.st.k)
    // No example numbers: "like 12 ÷ 8" is the answer on one of the recipes.
    if (v === null) { update({ said: 'Type a number: a decimal, or a division with ÷ or /.' }); return }
    const r = tableMultiplierResponse(block, v, forOf(c))
    onMove({ step: stepBase(c) + 2, correct: r.right, misconception: r.misconception || null })
    setCol(c.key, { kMark: r.right, phase: r.right ? 2 : 1 }, { said: r.why })
  }

  function checkCells(c: Col) {
    const values = c.st.cells.map(readNumber)
    if (values.some((v, r) => r > 0 && v === null)) { update({ said: 'Type a number in every box of the new column.' }); return }
    const replies = values.map((v, r) => (r === 0 ? null : tableCellResponse(block, r, v!, forOf(c))))
    const wrong = replies.find(r => r && !r.right) ?? null
    onMove({ step: stepBase(c) + 3, correct: !wrong, misconception: wrong?.misconception || null })
    const others = replies.filter(r => r && !r.right).length > 1 ? ' Then look again at the other red boxes.' : ''
    // The block is done when its last column is.
    setCol(c.key, { marks: replies.map(r => (r ? r.right : null)), phase: wrong ? 2 : 3 }, {
      said: wrong ? `${wrong.why}${others}` : '',
      reached: state.reached || (!wrong && isLast(c)),
    })
  }

  /** A box's colours from its mark: green right, red wrong, plain unchecked. Longhand: see `own.line`. */
  const marked = (m: boolean | null | undefined): CSSProperties => ({
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: m === true ? colors.successBorder : m === false ? colors.danger : colors.primary,
    background: m === true ? colors.successLight : m === false ? colors.dangerLight : colors.card,
  })
  const box = (value: string, onChange: (v: string) => void, onEnter: () => void, label: string, mark: boolean | null | undefined, width = '64px') => (
    <input
      aria-label={label}
      aria-invalid={mark === false || undefined}
      inputMode="decimal"
      value={value}
      onChange={e => onChange(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onEnter() } }}
      style={{ ...styles.numberInput, border: undefined, width, ...marked(mark) }}
    />
  )
  const right = { background: colors.successLight }
  // Compact, so four columns fit a phone without scrolling sideways (2026-12-01): a
  // column that opened off the right-hand edge hid the box to fill in.
  const head = { ...styles.th, textTransform: 'none' as const, letterSpacing: 0, padding: '6px 10px 6px 0' }
  const td = { ...styles.td, padding: '6px 10px 6px 0' }
  // A column shows once the one before it is finished.
  const shown = cols.filter((c, j) => j === 0 || cols[j - 1].st.phase === 3)
  // On a phone the table scrolls sideways in its box, and each new column
  // opens off the right-hand edge: bring it into view (seen at 375px, 2026-12-01).
  const wrapRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = wrapRef.current
    if (el && el.scrollWidth > el.clientWidth) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
  }, [shown.length])

  const headOf = (c: Col) => (c.kind === 'own' ? 'yours' : c.kind === 'back' ? 'backwards' : 'new')
  /** The column's full name, for its boxes' labels: the heading is kept short to fit a phone. */
  const nameOf = (c: Col) => (c.kind === 'own' ? 'your column' : c.kind === 'back' ? 'working backwards' : 'the new column')

  /** One new column's cell in row `r` (or the multiplier row, r = -1). */
  function cellOf(c: Col, r: number) {
    const st = c.st
    const m = forOf(c)
    const label = nameOf(c)
    if (c.kind === 'back') {
      // Given: one amount. Found: the multiplier (phase 0), then the people (1).
      const back = block.back!
      if (r === back.row) return show(back.amount)
      if (r === -1) {
        return st.phase === 0
          ? <span style={own.times}>× {box(st.k, v => setCol(c.key, { k: v, kMark: null }), () => checkBackMultiplier(c), 'The multiplier for working backwards', st.kMark, '72px')}</span>
          : `× ${multiplierText(back.amount, block.start[back.row])}`
      }
      if (r === 0) {
        return st.phase === 0
          ? ''
          : st.phase === 1
            ? box(st.target, v => setCol(c.key, { target: v, targetMark: null }), () => checkBackPeople(c), `${first} for working backwards`, st.targetMark)
            : show(m)
      }
      return ''
    }
    if (r === -1) {
      return st.phase === 1
        ? <span style={own.times}>× {box(st.k, v => setCol(c.key, { k: v, kMark: null }), () => checkMultiplier(c), `The multiplier for ${label}`, st.kMark, '72px')}</span>
        : st.phase > 1 ? `× ${multiplierText(m, n)}` : ''
    }
    if (r === 0) {
      return st.phase === 0
        ? box(st.target, v => setCol(c.key, { target: v, targetMark: null }), () => checkTarget(c), `${first} for ${label}`, st.targetMark)
        : show(m)
    }
    if (st.phase < 2) return ''
    if (st.phase === 3) return show((block.start[r] * m) / n)
    return box(st.cells[r], v => setCol(c.key, { cells: st.cells.map((x, j) => (j === r ? v : x)), marks: st.marks.map((x, j) => (j === r ? null : x)) }),
      () => checkCells(c), `${block.rows[r].name} for ${label}`, st.marks[r])
  }
  const doneStyle = (c: Col, r: number) => {
    if (c.kind === 'back') {
      // The amount given is not the student's, so it is never marked.
      if (r === block.back!.row) return {}
      return r === -1 ? (c.st.phase > 0 ? right : {}) : r === 0 ? (c.st.phase === 3 ? right : {}) : {}
    }
    return r === 0 ? (c.st.phase > 0 ? right : {}) : r === -1 ? (c.st.phase > 1 ? right : {}) : (c.st.phase > 2 ? right : {})
  }

  /** What to do now, for the live column. */
  function prompt(c: Col): string {
    const b = stepBase(c)
    const m = forOf(c)
    if (c.kind === 'back') {
      const back = block.back!
      const { name, unit } = block.rows[back.row]
      const amount = `${show(back.amount)}${unit ? ` ${unit}` : ''}`
      return c.st.phase === 0
        ? `${b + 1}. Last, work backwards: this column has ${amount} of ${name}. What has the recipe's ${name} `
          + 'been multiplied by?'
        : `${b + 2}. So how many ${first} is this column for?`
    }
    if (c.st.phase === 0) {
      return c.own
        ? `${b + 1}. Now a column of your own: choose any number of ${first} from 1 to ${block.own!.max}.`
        : `${b + 1}. How many ${first} is the new column for?`
    }
    if (c.st.phase === 1) return `${b + 2}. What do you multiply the recipe by, to get from ${show(n)} ${first} to ${show(m)}?`
    return `${b + 3}. Multiply each amount in the recipe by ${multiplierText(m, n)}, and fill in ${c.own ? 'your' : 'the new'} column.`
  }

  return (
    <>
      <div ref={wrapRef} style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={head} />
              <th style={head}>recipe</th>
              {shown.map(c => <th key={c.key} style={head}>{headOf(c)}</th>)}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r}>
                {/* Not uppercased like a column header: "FLOUR (G)" reads as grams written wrong. */}
                <th scope="row" style={{ ...head, textAlign: 'left', whiteSpace: 'nowrap' }}>
                  {row.name}{row.unit ? ` (${row.unit})` : ''}
                </th>
                <td style={{ ...td, fontWeight: r === 0 ? 700 : 400 }}>{show(block.start[r])}</td>
                {shown.map(c => (
                  <td key={c.key} style={{ ...td, fontWeight: r === 0 ? 700 : 400, ...doneStyle(c, r) }}>{cellOf(c, r)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" style={{ ...head, textAlign: 'left' }}>multiplied by</th>
              <td style={td} />
              {shown.map(c => <td key={c.key} style={{ ...td, ...doneStyle(c, -1) }}>{cellOf(c, -1)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>

      {live && (
        <>
          <p style={{ ...styles.prompt, fontWeight: 600 }}>{prompt(live)}</p>
          {(live.kind === 'back' ? live.st.phase === 0 : live.st.phase === 1) && (
            <p style={styles.hint}>A decimal, or a division typed with ÷ or /.</p>
          )}
          <div style={styles.row}>
            <button
              style={{ ...primaryButton, width: 'auto' }}
              onClick={() => (live.kind === 'back'
                ? (live.st.phase === 0 ? checkBackMultiplier(live) : checkBackPeople(live))
                : live.st.phase === 0 ? checkTarget(live) : live.st.phase === 1 ? checkMultiplier(live) : checkCells(live))}
            >
              Check
            </button>
          </div>
        </>
      )}

      {state.said && <NotThat text={state.said} prose={prose} styles={styles} />}

      {state.reached && (
        <div style={styles.explain}>
          <p style={styles.explainHead}>Other ways to the same column</p>
          {block.after.map((line, j) => <p key={j} style={styles.explainLine}>{prose(line)}</p>)}
        </div>
      )}
    </>
  )
}

/**
 * The ladder: the powers of one base, a row each, highest at the top. It opens
 * with one row to work out; each row typed brings the next. Then what takes a
 * row up, then down, in the student's own words — once found, it is written
 * between the rows — and on down past the first power, a row at a time.
 *
 * Plain rows of numbers, not a grid of digits: the grid's columns confused more
 * than they showed, and no grid holds the powers of 2 (review, 2026-12-04).
 */
function LadderBlock({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'ladder' }> }) {
  const steps = ladderSteps(block)
  const { at } = state
  const step = steps[at] ?? null
  const done = steps.slice(0, at)
  const rowsIn = done.flatMap(s => (s.kind === 'row' ? [s.n] : []))
  const live = step?.kind === 'row' ? step.n : null
  const rows = [...rowsIn, ...(live === null ? [] : [live])].sort((a, b) => b - a)
  const found = (dir: 'up' | 'down') => done.some(s => s.kind === 'rule' && s.dir === dir)
  const upFound = found('up')
  const downFound = found('down')
  const lowestUp = Math.min(...block.up)

  const { inputRef, controlsRef } = useStepFocus(at, state.said)

  const next = (patch: Partial<BlockState> = {}) => update({
    at: at + 1, typed: '', said: '', mark: null, misses: 0, note: '', noteRight: false,
    reached: at + 1 >= steps.length, ...patch,
  })

  function check() {
    if (!step) return
    if (!state.typed.trim()) {
      update({ said: step.kind === 'row' ? 'Type the number first.' : 'Write what you do first: in words, or as a calculation.' })
      return
    }
    if (step.kind === 'row') {
      const r = ladderRowResponse(block, step.n, state.typed)
      if ('unread' in r) { update({ said: r.unread, note: '' }); return }
      onMove({ step: at + 1, correct: r.right, misconception: r.misconception || null })
      if (r.right) next()
      else update({ said: r.why, mark: false, misses: state.misses + 1, note: '' })
      return
    }
    const r = ruleResponse(block, step.dir, state.typed)
    onMove({ step: at + 1, correct: r.right, misconception: r.misconception || null })
    if (r.right) next({ note: ruleAnswer(block, step.dir), noteRight: true })
    else update({ said: r.why, mark: false, misses: state.misses + 1, note: '' })
  }

  /** What to do now. */
  function prompt(): string {
    if (!step) return ''
    if (step.kind === 'rule') {
      return step.dir === 'up'
        ? 'What do you do to the number in a row to get the number in the row above it?'
        : ladderRules(block).includes('up')
          ? 'And what do you do to get the number in the row below?'
          : 'What do you do to the number in a row to get the number in the row below it?'
    }
    const name = powerName(block.base, step.n)
    if (at === 0) return `Work out ${name}, and type the number.`
    if (block.up.includes(step.n)) return `Now the row above: ${name}.`
    if (step.n === block.down[0]) return `Now carry on down the ladder, below ${powerName(block.base, lowestUp)}: work out ${name}.`
    return `Keep going down: ${name}.`
  }

  const marked = (m: boolean | null): CSSProperties => ({
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: m === false ? colors.danger : colors.primary,
    background: m === false ? colors.dangerLight : colors.card,
  })
  const onKey = (e: { key: string; preventDefault: () => void }) => { if (e.key === 'Enter') { e.preventDefault(); check() } }
  const typing = (v: string) => update({ typed: v, mark: null })

  return (
    <>
      <div style={lad.ladder}>
        {rows.map((n, j) => (
          <div key={n}>
            {/* Between two rows, the rule once it is found: up × b, down ÷ b. */}
            {j > 0 && (upFound || downFound) && (
              <p style={lad.link}>
                {upFound && <span>↑ {ruleLabel(block, 'up')}</span>}
                {downFound && <span>↓ {ruleLabel(block, 'down')}</span>}
              </p>
            )}
            <div style={{ ...lad.row, ...(n === live ? lad.live : {}) }}>
              <span style={lad.power}>{powerName(block.base, n)}</span>
              <span style={lad.working}>= {prose(rowWorking(block, n))} =</span>
              {n === live ? (
                <input
                  ref={inputRef}
                  aria-label={`${powerName(block.base, n)} as a number`}
                  aria-invalid={state.mark === false || undefined}
                  // A negative power's row wants more than a phone's number pad: a
                  // fraction needs its /, and a student who writes the power's minus
                  // into the number (10⁻² as −100) needs a minus (lib/skills/keypad.ts).
                  inputMode={ladderKeypad(n)}
                  autoComplete="off"
                  value={state.typed}
                  onChange={e => typing(e.target.value)}
                  onKeyDown={onKey}
                  style={{ ...styles.numberInput, border: undefined, width: '6.5rem', ...marked(state.mark) }}
                />
              ) : (
                <span style={lad.value}>{prose(rowValue(block, n))}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* One box, so it can be kept in view: the card's own gap, repeated inside. */}
      <div ref={controlsRef} style={lad.controls}>
      {/* Above the next question, so it answers the one just checked before the next is asked. */}
      {state.note && state.noteRight && (
        <p style={{
          ...styles.verdict, color: colors.successText, background: colors.successLight, borderColor: colors.successBorder,
        }}>
          <strong>Yes. </strong>{prose(state.note)}
        </p>
      )}
      {step && (
        <>
          <p style={{ ...styles.prompt, fontWeight: 600 }}>{prompt()}</p>
          {step.kind === 'row' && wantsFraction(block, step.n) && (
            <p style={styles.hint}>A fraction, with / for the line.</p>
          )}
          {step.kind === 'rule' && (
            <>
              <p style={styles.hint}>In words, or as a calculation.</p>
              <input
                ref={inputRef}
                aria-label={step.dir === 'up' ? 'What you do to go up a row' : 'What you do to go down a row'}
                aria-invalid={state.mark === false || undefined}
                type="text"
                autoComplete="off"
                value={state.typed}
                onChange={e => typing(e.target.value)}
                onKeyDown={onKey}
                style={{ ...styles.numberInput, border: undefined, width: '100%', maxWidth: '340px', boxSizing: 'border-box', ...marked(state.mark) }}
              />
            </>
          )}
          <div style={styles.row}>
            <button style={{ ...primaryButton, width: 'auto' }} onClick={check}>Check</button>
            {step.kind === 'rule' && state.misses >= 2 && (
              <button
                style={{ ...secondaryButton, width: 'auto' }}
                onClick={() => next({ note: ruleAnswer(block, step.dir) })}
              >
                Show me
              </button>
            )}
          </div>
        </>
      )}

      {state.said && <NotThat text={state.said} prose={prose} styles={styles} />}
      {state.note && !state.noteRight && (
        <div style={styles.explain}>
          <p style={styles.explainLine}>{prose(state.note)}</p>
        </div>
      )}
      </div>
    </>
  )
}

/**
 * One row of a ladder, b⁰ = 1 up to b¹ = b, split into equal steps: the student
 * finds what each step multiplies by, then types the rows in between, b^½ or
 * b^⅓ and b^⅔ — drawn as the ladder is, so it reads as the same thing.
 */
function SplitBlock({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'split' }> }) {
  const { at } = state
  const { base, parts } = block
  const r = splitRoot(block)
  /** 0: the step; 1 … parts − 1: the rows between; parts: its name, in words; parts + 1: done. */
  const stepFound = at >= 1
  const live = at >= 1 && at < parts ? at : null
  const naming = at === parts
  const { inputRef, controlsRef } = useStepFocus(at, state.said)

  const next = (patch: Partial<BlockState> = {}) => update({
    at: at + 1, typed: '', said: '', mark: null, misses: 0, note: '', reached: at + 1 > parts, ...patch,
  })
  function check() {
    if (at > parts) return
    if (!state.typed.trim()) { update({ said: naming ? 'Type its name first.' : 'Type the number first.' }); return }
    const r2 = at === 0 ? splitStepResponse(block, state.typed)
      : naming ? splitNameResponse(block, state.typed)
        : splitRowResponse(block, at, state.typed)
    if ('unread' in r2) { update({ said: r2.unread, note: '' }); return }
    onMove({ step: at + 1, correct: r2.right, misconception: r2.misconception || null })
    if (r2.right) next()
    else update({ said: r2.why, mark: false, misses: state.misses + 1, note: '' })
  }
  const marked = (m: boolean | null): CSSProperties => ({
    borderWidth: '1px', borderStyle: 'solid',
    borderColor: m === false ? colors.danger : colors.primary,
    background: m === false ? colors.dangerLight : colors.card,
  })
  const box = (label: string, words = false) => (
    <input
      ref={inputRef}
      aria-label={label}
      aria-invalid={state.mark === false || undefined}
      inputMode={words ? 'text' : 'decimal'}
      autoComplete="off"
      value={state.typed}
      onChange={e => update({ typed: e.target.value, mark: null })}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); check() } }}
      style={{ ...styles.numberInput, border: undefined, width: words ? '9rem' : '5rem', ...marked(state.mark) }}
    />
  )

  // Top to bottom: b¹, the rows between, b⁰. Each step is drawn from the
  // start, "× ?" until it is found, beside a bracket for the whole row's
  // "× b" — so what is asked is on the ladder, not only in words (review,
  // 2026-12-04: "Split the row" alone did not say what a step was). The rows
  // carry no working, as b¹ and b⁰ carry none (review, 2026-12-05).
  const between = Array.from({ length: parts - 1 }, (_, k) => parts - 1 - k)
  const link = <p style={lad.link}><span>↑ × {stepFound ? r : '?'}</span></p>
  const times = parts === 2 ? 'twice' : 'three times'
  const showMe = at === 0 ? splitStepAnswer(block) : naming ? splitNameAnswer(block) : null
  return (
    <>
      <div style={{ ...lad.ladder, flexDirection: 'row', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: '0 1 auto', minWidth: 0 }}>
        <div style={lad.row}>
          <span style={lad.power}>{powerName(base, 1)}</span>
          <span style={lad.working}>=</span>
          <span style={lad.value}>{base}</span>
        </div>
        {between.map(j => (
          <div key={j}>
            {link}
            <div style={{ ...lad.row, ...(j === live ? lad.live : {}) }}>
              <span style={lad.power}>{prose(splitName(block, j))}</span>
              <span style={lad.working}>{!stepFound || j > at ? '= ?' : '='}</span>
              {stepFound && j <= at && (
                j === live ? box(`${splitLabel(block, j)} as a number`) : <span style={lad.value}>{splitValue(block, j)}</span>
              )}
            </div>
          </div>
        ))}
        {link}
        <div style={lad.row}>
          <span style={lad.power}>{powerName(base, 0)}</span>
          <span style={lad.working}>=</span>
          <span style={lad.value}>1</span>
        </div>
        </div>
        {/* From the middle of the bottom row to the middle of the top. */}
        <div style={lad.whole} aria-label={`The whole row in one go: × ${base}`}>
          <span style={lad.bracket} />
          <span>↑ × {base}</span>
        </div>
      </div>

      <div ref={controlsRef} style={lad.controls}>
        {at === 0 && (
          <>
            {/* The question in the reviewer's words (2026-12-05): the box is the ? on the ladder. */}
            <p style={{ ...styles.prompt, fontWeight: 600 }}>
              What is the missing number in the diagram above? What number do you multiply by {times} that is
              the same as multiplying by {base} once?
            </p>
            <span style={own.times}>? = {box('The missing number: what each step multiplies by')}</span>
          </>
        )}
        {live !== null && (
          <p style={{ ...styles.prompt, fontWeight: 600 }}>
            {live > 1 ? 'And the next row up: ' : parts === 2 ? 'Now the row in between: ' : 'Now the rows in between, from the bottom: '}
            {prose(splitName(block, live))}.
          </p>
        )}
        {naming && (
          <>
            <p style={{ ...styles.prompt, fontWeight: 600 }}>
              {Array.from({ length: parts }, () => r).join(' × ')} = {base}. There is a name for {r}, compared
              with {base}. What is it?
            </p>
            <span style={own.times}>{r} is the {box(`What ${r} is called, compared with ${base}`, true)} of {base}.</span>
          </>
        )}
        {at <= parts && (
          <div style={styles.row}>
            <button style={{ ...primaryButton, width: 'auto' }} onClick={check}>Check</button>
            {showMe && state.misses >= 2 && (
              <button style={{ ...secondaryButton, width: 'auto' }} onClick={() => next({ note: showMe })}>
                Show me
              </button>
            )}
          </div>
        )}
        {state.said && <NotThat text={state.said} prose={prose} styles={styles} />}
        {state.note && (
          <div style={styles.explain}>
            <p style={styles.explainLine}>{prose(state.note)}</p>
          </div>
        )}
        {state.reached && (
          <div style={styles.explain}>
            <p style={styles.explainLine}>{prose(block.after)}</p>
          </div>
        )}
      </div>
    </>
  )
}

/**
 * A pattern carried on past 0: one letter down a row at a time, each row
 * worked by the student, then the change between rows, then the rest of the
 * rows (substitution, review 2026-12-19). Marked in lib/skills/patternBlock.ts.
 */
function PatternTable({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'pattern' }> }) {
  const { at } = state
  const steps = patternSteps(block)
  const step = patternStep(block, at)
  // A minus key wherever a row, or a wrong row worth naming, goes below 0 (lib/skills/keypad.ts).
  const keypad = numberKeypad(blockNumbers(block))
  const shown = rowsShown(block, at)
  const live = step?.kind === 'row' ? step.row : null
  const stepFound = at > block.stepAfter
  const { inputRef, controlsRef } = useStepFocus(at, state.said)
  const name = (r: number) => (block.letter ? `${block.letter} = ${fmt(block.rows[r].value)}` : block.rows[r].line)

  function check() {
    if (!step) return
    const r = step.kind === 'row' ? rowResponse(block, step.row, state.typed) : stepResponse(block, state.op, state.typed)
    if ('unread' in r) { update({ said: r.unread }); return }
    onMove({ step: at + 1, correct: r.right, misconception: r.misconception || null })
    if (r.right) update({ at: at + 1, typed: '', op: '', said: '', mark: null, reached: at + 1 >= steps })
    else update({ said: r.why, mark: false })
  }
  function prompt(): string {
    if (!step) return ''
    if (step.kind === 'step') return block.step.prompt
    if (step.row === 0) return `Work out the first row, ${name(0)}.`
    if (step.row < block.stepAfter) return `Now the next row down, ${name(step.row)}.`
    if (step.row === block.stepAfter) return `Now carry on down the table: ${name(step.row)}.`
    return `Keep going: ${name(step.row)}.`
  }
  const marked: CSSProperties = {
    borderWidth: '1px', borderStyle: 'solid',
    borderColor: state.mark === false ? colors.danger : colors.primary,
    background: state.mark === false ? colors.dangerLight : colors.card,
  }
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); check() } }

  return (
    <>
      <div style={own.working}>
        <Line line={block.start} prose={prose} emphasis="given" />
      </div>
      <div style={lad.ladder}>
        {block.rows.slice(0, shown).map((row, r) => (
          <div key={row.value}>
            {/* Between two worked rows, the change once it is found: never above the live row, which it would answer. */}
            {r > 0 && stepFound && r !== live && <p style={lad.link}><span>↓ {opText(block.step.op)}</span></p>}
            <div style={{ ...lad.row, ...(r === live ? lad.live : {}) }}>
              {block.letter && <span style={{ ...lad.power, minWidth: '4.2em' }}>{prose(name(r))}</span>}
              <span style={lad.working}>{prose(row.line)} =</span>
              {r === live ? (
                <input
                  ref={inputRef}
                  aria-label={block.letter ? `The value when ${name(r)}` : `${row.line}, as a number`}
                  aria-invalid={state.mark === false || undefined}
                  inputMode={keypad}
                  autoComplete="off"
                  value={state.typed}
                  onChange={e => update({ typed: e.target.value, mark: null })}
                  onKeyDown={enter}
                  style={{ ...styles.numberInput, border: undefined, width: '5rem', ...marked }}
                />
              ) : (
                <span style={lad.value}>{fmt(row.answer)}</span>
              )}
            </div>
          </div>
        ))}
      </div>
      <div ref={controlsRef} style={lad.controls}>
        {step && <p style={{ ...styles.prompt, fontWeight: 600 }}>{prose(prompt())}</p>}
        {step?.kind === 'step' && (
          <span style={own.times}>
            <select
              aria-label="Up or down"
              value={state.op}
              onChange={e => update({ op: e.target.value, mark: null })}
              style={{ ...styles.select, ...marked }}
            >
              <option value="">choose…</option>
              {STEP_KINDS.map(k => <option key={k} value={k}>{k}</option>)}
            </select>
            <input
              ref={inputRef}
              aria-label="By how much"
              inputMode="decimal"
              autoComplete="off"
              value={state.typed}
              onChange={e => update({ typed: e.target.value, mark: null })}
              onKeyDown={enter}
              style={{ ...styles.numberInput, border: undefined, width: '5rem', ...marked }}
            />
          </span>
        )}
        {step && (
          <div style={styles.row}>
            <button style={{ ...primaryButton, width: 'auto' }} onClick={check}>Check</button>
          </div>
        )}
        {state.said && <NotThat text={state.said} prose={prose} styles={styles} />}
        {state.reached && (
          <div style={styles.explain}>
            <p style={styles.explainLine}>{prose(block.after)}</p>
          </div>
        )}
      </div>
    </>
  )
}

/**
 * A function machine the student builds for an expression, then runs: each
 * box's operation and number, then what comes out of each box (substitution,
 * review 2026-12-18). Marked in lib/skills/machineBlock.ts.
 */
function MachineBuild({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'machine' }> }) {
  const { at } = state
  const n = block.ops.length
  const steps = machineSteps(block)
  const building = at < n
  // A minus key wherever a number out of a box can go below 0 (lib/skills/keypad.ts).
  const keypad = numberKeypad(blockNumbers(block))
  const { inputRef, controlsRef } = useStepFocus(at, state.said)
  const ordinal = (k: number) => (n === 1 ? 'the box' : ['the first box', 'the second box'][k])

  function check() {
    if (at >= steps) return
    const r = building ? boxResponse(block, at, state.op, state.typed) : valueResponse(block, at - n, state.typed)
    if ('unread' in r) { update({ said: r.unread }); return }
    onMove({ step: at + 1, correct: r.right, misconception: r.misconception || null })
    if (r.right) update({ at: at + 1, typed: '', op: '', said: '', mark: null, reached: at + 1 >= steps })
    else update({ said: r.why, mark: false })
  }
  const marked: CSSProperties = {
    borderWidth: '1px', borderStyle: 'solid',
    borderColor: state.mark === false ? colors.danger : colors.primary,
    background: state.mark === false ? colors.dangerLight : colors.card,
  }
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); check() } }

  return (
    <>
      <div style={own.working}>
        <Line line={block.start} prose={prose} emphasis="given" />
        <figure style={own.figure}>
          <GridCanvas grid={machineFigure(block, at)} value={[]} readOnly />
        </figure>
      </div>
      <div ref={controlsRef} style={lad.controls}>
        {building && (
          <>
            <p style={{ ...styles.prompt, fontWeight: 600 }}>
              {at === 0 ? `What does ${ordinal(0)} do?` : `And ${ordinal(at)}?`}
            </p>
            <span style={own.times}>
              <select
                aria-label={`What ${ordinal(at)} does`}
                value={state.op}
                onChange={e => update({ op: e.target.value, mark: null })}
                style={{ ...styles.select, ...marked }}
              >
                <option value="">choose…</option>
                {BOX_KINDS.map(k => <option key={k} value={k}>{k}</option>)}
              </select>
              <input
                ref={inputRef}
                aria-label={`The number ${ordinal(at)} uses`}
                inputMode="decimal"
                autoComplete="off"
                value={state.typed}
                onChange={e => update({ typed: e.target.value, mark: null })}
                onKeyDown={enter}
                style={{ ...styles.numberInput, border: undefined, width: '5rem', ...marked }}
              />
            </span>
          </>
        )}
        {!building && at < steps && (
          <>
            <p style={{ ...styles.prompt, fontWeight: 600 }}>
              {at === n ? `What number comes out of ${ordinal(0)}?` : `And out of ${ordinal(at - n)}?`}
            </p>
            <input
              ref={inputRef}
              aria-label={`The number out of ${ordinal(at - n)}`}
              inputMode={keypad}
              autoComplete="off"
              value={state.typed}
              onChange={e => update({ typed: e.target.value, mark: null })}
              onKeyDown={enter}
              style={{ ...styles.numberInput, border: undefined, width: '5rem', ...marked }}
            />
          </>
        )}
        {at < steps && (
          <div style={styles.row}>
            <button style={{ ...primaryButton, width: 'auto' }} onClick={check}>Check</button>
          </div>
        )}
        {state.said && <NotThat text={state.said} prose={prose} styles={styles} />}
        {state.reached && (
          <div style={styles.explain}>
            <p style={styles.explainLine}>{prose(block.after)}</p>
          </div>
        )}
      </div>
    </>
  )
}

/**
 * Each new box takes the focus, so typing carries on — but not on arrival,
 * which would scroll the page past the section's opening. And as the rows
 * grow past the screen's edge, keep what to do now, the Check button and any
 * response in view (seen in the browser, 2026-12-04).
 */
function useStepFocus(at: number, said: string) {
  const inputRef = useRef<HTMLInputElement>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (at > 0) inputRef.current?.focus({ preventScroll: true })
  }, [at])
  useEffect(() => {
    if (at > 0 || said) controlsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [at, said])
  return { inputRef, controlsRef }
}

const lad: Record<string, CSSProperties> = {
  controls: { display: 'flex', flexDirection: 'column', gap: '12px', scrollMarginBottom: '16px' },
  ladder: {
    display: 'flex', flexDirection: 'column',
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, padding: '8px 12px', background: colors.card,
  },
  row: {
    display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
    // Longhand: the live row changes only the colour (see `own.line`).
    borderWidth: '1px', borderStyle: 'solid', borderColor: 'transparent', borderRadius: radius.sm,
    padding: '4px 8px', minHeight: '44px', fontVariantNumeric: 'tabular-nums',
  },
  live: { borderColor: colors.primary, background: colors.cardAlt },
  power: { fontSize: font.lg, fontWeight: 700, color: colors.textPrimary, minWidth: '2.6em' },
  working: { fontSize: font.base, color: colors.textSecondary },
  value: { fontSize: font.lg, fontWeight: 700, color: colors.textPrimary },
  /** The rule between two rows: small, and set in under the powers. */
  link: {
    display: 'flex', gap: '16px', margin: 0, padding: '0 8px 0 3.2em',
    fontSize: font.sm, color: colors.primaryHover, lineHeight: 1.4,
  },
  /** Beside a split row: the whole row's × b, bracketed from b⁰ to b¹. */
  whole: {
    display: 'flex', alignItems: 'center', gap: '6px', margin: '26px 0 26px 4px',
    fontSize: font.sm, color: colors.primaryHover, whiteSpace: 'nowrap',
  },
  bracket: {
    alignSelf: 'stretch', width: '8px',
    borderWidth: '2px 2px 2px 0', borderStyle: 'solid', borderColor: colors.primaryHover,
    borderRadius: `0 ${radius.sm} ${radius.sm} 0`,
  },
}

/** A line of working with its move beside it — or, for the equation given, no move. */
function Line({ line, move, prose, emphasis, explained }: {
  line: string
  move?: string
  prose: Props['prose']
  /** The move is a teacher's explanation: under the line, at reading size. */
  explained?: boolean
  /** given: the question. slip: Jo's wrong line. drawn: the line the picture has just drawn. */
  emphasis?: 'slip' | 'given' | 'drawn'
}) {
  return (
    <div style={{
      ...own.line,
      ...(emphasis === 'slip' ? { background: colors.warningLight, borderColor: colors.warningBorder } : {}),
      ...(emphasis === 'drawn' ? own.drawn : {}),
    }}>
      <span style={{ ...own.equation, fontWeight: emphasis === 'given' ? 700 : 600 }}>{prose(line)}</span>
      {move && <span style={explained ? own.explained : own.move}>{prose(move)}</span>}
    </div>
  )
}

/**
 * A line of working as two bars (lib/skills/equationBars.ts), at the letter's
 * true value and on the block's one scale, captioned with the line it draws.
 * A line that cannot be a bar says why, in place of a picture.
 */
function LineBars({ line, letter, x, length, prose, styles }: {
  line: string
  letter: string
  x: number
  length: number
  prose: Props['prose']
  styles: Props['styles']
}) {
  const missing = barsMissing(line, letter, x)
  if (missing) {
    return (
      <p style={styles.hint}>
        No picture for {prose(line)}: it has {missing}, and a bar can&apos;t be that.
      </p>
    )
  }
  const grid = equationBars(line, letter, x, length)
  if (!grid) return null
  return (
    <figure style={own.bars}>
      <GridCanvas grid={grid} value={[]} readOnly />
      <figcaption style={own.barsCaption}>{prose(line)}</figcaption>
    </figure>
  )
}

/** What a block with bars needs to draw them: the letter, its value, and one length for all its lines. */
function barsFor(block: { bars?: { letter: string }; start: string }, lines: readonly string[]) {
  if (!block.bars) return null
  const { letter } = block.bars
  const x = solutionOf(block.start, letter)
  if (x === null) return null
  return { letter, x, length: barsLength([block.start, ...lines], letter, x) }
}

/** A wrong move's response, which never scolds: what that move did instead. */
function NotThat({ text, prose, styles }: { text: string; prose: Props['prose']; styles: Props['styles'] }) {
  return (
    <p role="alert" style={{
      ...styles.verdict, color: colors.warningText, background: colors.warningLight, borderColor: colors.warningBorder,
    }}>
      <strong>Not quite. </strong>{prose(text)}
    </p>
  )
}

/**
 * A picture inside the working: a figure moving on with it, or the question's own chart.
 *
 * Keyed on what is drawn, so a picture that changes is a new one and its
 * animation plays: redrawn in place, it keeps the first picture's clock, on
 * which every animation is already over.
 */
function Picture({ grid }: { grid: RenderedGrid }) {
  const reduceMotion = useReducedMotion()
  return (
    <figure style={{ ...own.figure, margin: '2px auto 4px', maxWidth: `${figureWidth(grid)}px` }}>
      <GridCanvas key={grid.background} grid={reduceMotion ? still(grid) : grid} value={[]} readOnly />
    </figure>
  )
}

function Solve({ block, state, seed, update, onMove, prose, styles, stepWord = 'line' }: Omit<Props, 'n'> & { block: Extract<Block, { kind: 'solve' }> }) {
  const step = block.steps[state.at]
  const done = state.at >= block.steps.length
  const advance = () => update({ at: state.at + 1, tried: [], said: '', typed: '', misses: 0, drawn: [] })
  // A minus key when any number step, or a wrong one worth naming, is below 0:
  // decided for the whole block, so the keyboard never singles a step out (lib/skills/keypad.ts).
  const keypad = numberKeypad(blockNumbers(block))

  const typedRef = useRef<HTMLInputElement>(null)

  function submitTyped() {
    if (!step) return
    // A number or an expression, marked in lib/skills/typedExpression.ts. An
    // answer that cannot be read (a sum typed out, a number after a letter)
    // is said so, and is not counted as a try.
    const r = typedReply(step, state.typed)
    if (!r) return
    if (!r.counted) {
      update({ said: r.why })
      return
    }
    onMove({ step: state.at + 1, correct: r.right, misconception: r.misconception || null })
    if (r.right) advance()
    else update({ said: r.why, misses: state.misses + 1 })
  }

  // A bar drawn on the chart, marked in lib/skills/barDrawing.ts. Nothing drawn
  // is said so, and is not counted as a try.
  const draw = step?.ask?.kind === 'draw' ? step.ask : null
  function submitDrawn() {
    if (!step || !draw) return
    const r = drawReply(draw, step.move, state.drawn)
    if (r.counted) onMove({ step: state.at + 1, correct: r.right, misconception: r.misconception || null })
    if (r.right) advance()
    else update({ said: r.why, misses: state.misses + (r.counted ? 1 : 0) })
  }
  // The chart to draw on is above the lines that worked its bar out, which on
  // a phone may have pushed it off the top.
  const drawRef = useRef<HTMLElement>(null)
  const drawing = draw !== null
  useEffect(() => {
    if (drawing) drawRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [drawing])

  /** The ² key: a phone has no ^ to hand, so the square goes in where the cursor is. */
  function typeSquare() {
    const el = typedRef.current
    const at = el?.selectionStart ?? state.typed.length
    const to = el?.selectionEnd ?? at
    update({ typed: `${state.typed.slice(0, at)}²${state.typed.slice(to)}` })
    // Back to the box at once, so Enter still checks; the cursor goes after
    // the ² once React has put the new value in.
    el?.focus()
    setTimeout(() => el?.setSelectionRange(at + 1, at + 1), 0)
  }

  const expression = step?.ask?.kind === 'type' && step.ask.expression === true
  // A time on the 24-hour clock needs a colon, which a phone's number pad does
  // not have: a text keyboard, and "hh:mm" in the box to say how to write it.
  const clock = step?.ask?.kind === 'type' && step.ask.clock === true
  // A sequence's rule in the student's own words, as on the powers ladder.
  const rule = step?.ask?.kind === 'rule' ? step.ask : null
  const words = expression || clock
  // Standard form is two boxes, "□ × 10^□", held in `typed` as one string
  // (lib/skills/standardForm.ts, boxes): nobody has to type × or a raised
  // figure on a phone.
  const standardForm = step?.ask?.kind === 'type' && step.ask.standardForm === true
  const [sfFirst, sfPower = ''] = state.typed.split('\n')
  // A fraction is two boxes stacked over a line, held in `typed` the same way
  // (lib/skills/typedFraction.ts, fractionBoxes): nobody has to type a /.
  const fraction = step?.ask?.kind === 'type' && step.ask.fraction === true
  const enterChecks = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); submitTyped() } }

  return (
    <>
      {/* The latest line in, as bars: the picture moves on with the working.
          ABOVE the working, not under it: under it, every line added pushed
          the picture — and the choices under it — down the page, so what the
          student was looking at jumped at every step (review, 2026-12-01).
          Here it stays put, and the choices sit under the newest line. */}
      {(() => {
        const b = barsFor(block, block.steps.map(s => s.line))
        if (!b) return null
        const latest = state.at > 0 ? block.steps[state.at - 1].line : block.start
        return <LineBars line={latest} {...b} prose={prose} styles={styles} />
      })()}
      <div style={own.working}>
        {/* Two examples in one part, each under its own heading: run together,
            the second read as more working on the first (review, 2026-12-18). */}
        {block.steps.some(s => s.opens !== undefined) && <p style={own.exampleLabel}>Example 1</p>}
        <Line line={block.start} prose={prose} emphasis="given" />
        {/* The picture INSIDE the working, between the question and its lines,
            and the line it has just drawn marked in the shading's blue: above
            the card, the picture and the working read as two things, and it
            took a moment to see they were one process (review, 2026-12-15).
            Under the question it stays put while the lines grow below it. */}
        {block.figure && !draw && <Picture grid={block.figure(Math.min(state.at, block.steps.length))} />}
        {block.chart && <Picture grid={block.chart} />}
        {/* The bar is drawn on the chart itself, where the picture was. */}
        {draw && (
          <figure ref={drawRef} style={{ ...own.figure, ...own.drawOn, maxWidth: `${figureWidth(draw.grid)}px` }}>
            <GridCanvas grid={draw.grid} value={state.drawn} onChange={drawn => update({ drawn })} readsScale />
          </figure>
        )}
        {block.steps.slice(0, state.at).map((s, k) => (
          <Fragment key={k}>
            {s.opens !== undefined && (
              <div style={own.exampleBreak}>
                <p style={own.exampleLabel}>{`Example ${1 + block.steps.slice(0, k + 1).filter(x => x.opens !== undefined).length}`}</p>
                <Line line={s.opens} prose={prose} emphasis="given" />
                {s.opensFigure && <Picture grid={s.opensFigure(state.at)} />}
              </div>
            )}
            <Line
              line={s.line}
              move={s.move}
              prose={prose}
              emphasis={block.figure && k === state.at - 1 ? 'drawn' : undefined}
              explained={block.explained}
            />
          </Fragment>
        ))}
        {step?.ask?.kind === 'type' && (
          <div style={own.line}>
            <span style={{ ...own.equation, fontWeight: 600 }}>
              {prose(step.ask.before)}
              {fraction ? (
                <FractionInput
                  topRef={typedRef}
                  label="The missing fraction"
                  value={splitFraction(state.typed)}
                  onChange={v => update({ typed: fractionBoxes(v.top, v.bottom) })}
                  onEnter={submitTyped}
                />
              ) : standardForm ? (
                <span style={own.sfBoxes}>
                  <input
                    ref={typedRef}
                    aria-label="The number before × 10"
                    type="text"
                    inputMode="decimal"
                    value={sfFirst}
                    onChange={e => update({ typed: boxes(e.target.value, sfPower) })}
                    onKeyDown={enterChecks}
                    style={{ ...styles.numberInput, width: '72px' }}
                  />
                  <span aria-hidden="true" style={own.sfTimes}>× 10</span>
                  {/* Raised, where the power goes. A text keyboard, because a
                      phone's number pad has no minus sign. */}
                  <input
                    aria-label="The power of 10"
                    type="text"
                    inputMode="text"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={sfPower}
                    onChange={e => update({ typed: boxes(sfFirst, e.target.value) })}
                    onKeyDown={enterChecks}
                    style={{ ...styles.numberInput, ...own.sfPower }}
                  />
                </span>
              ) : (
                <input
                  ref={typedRef}
                  aria-label={expression ? 'The missing expression' : clock ? 'The missing time' : 'The missing number'}
                  type="text"
                  inputMode={words ? 'text' : keypad}
                  autoCapitalize={words ? 'off' : undefined}
                  autoCorrect={words ? 'off' : undefined}
                  spellCheck={words ? false : undefined}
                  placeholder={clock ? 'hh:mm' : undefined}
                  value={state.typed}
                  onChange={e => update({ typed: e.target.value })}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submitTyped() } }}
                  style={{ ...styles.numberInput, width: expression ? '150px' : clock ? '96px' : '84px' }}
                />
              )}
              {wantsSquareKey(step.ask) && (
                <button type="button" aria-label="Type a square, ²" aria-describedby="square-key-hint" onClick={typeSquare} style={own.squareKey}>
                  <span aria-hidden="true" style={own.squareBox}>□</span>²
                </button>
              )}
              {prose(step.ask.after)}
            </span>
          </div>
        )}
        {rule && (
          <div style={own.line}>
            <span style={{ ...own.equation, fontWeight: 600 }}>
              {prose(rule.before)}
              <input
                ref={typedRef}
                aria-label="The rule"
                type="text"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={state.typed}
                onChange={e => update({ typed: e.target.value })}
                onKeyDown={enterChecks}
                style={{ ...styles.numberInput, width: '210px', maxWidth: '100%' }}
              />
            </span>
          </div>
        )}
        {/* What the key is for, said beside it: a button on a lesson page is
            unusual, and one labelled x² looked as if it would add an x² (review,
            2026-12-18). */}
        {step?.ask?.kind === 'type' && wantsSquareKey(step.ask) && (
          <p id="square-key-hint" style={own.squareHint}>
            {'For a square, type the letter, then press □², which puts in a ². Or type ^2.'}
          </p>
        )}
      </div>

      {step && !step.ask && (
        <div style={styles.row}>
          <button style={{ ...primaryButton, width: 'auto' }} onClick={advance}>{`Show the next ${stepWord}`}</button>
        </div>
      )}

      {step?.ask?.kind === 'choose' && (
        <>
          <p style={styles.prompt}>{step.ask.prompt ? prose(step.ask.prompt) : `Which ${stepWord} comes next?`}</p>
          <div style={styles.choices}>
            {lineOptions(step, `${seed}|${state.at}`).map((o, k) => {
              const tried = state.tried.includes(k)
              return (
                <button
                  key={k}
                  disabled={tried}
                  style={{
                    ...styles.choice,
                    ...own.equation,
                    opacity: tried ? 0.5 : 1,
                    cursor: tried ? 'not-allowed' : 'pointer',
                    background: colors.card,
                    borderColor: colors.border,
                  }}
                  onClick={() => {
                    onMove({ step: state.at + 1, correct: o.right, misconception: o.misconception || null })
                    if (o.right) advance()
                    else update({ tried: [...state.tried, k], said: o.why })
                  }}
                >
                  {prose(o.label ?? o.line)}
                </button>
              )
            })}
          </div>
        </>
      )}

      {(step?.ask?.kind === 'type' || rule) && (
        <div style={styles.row}>
          <button style={{ ...primaryButton, width: 'auto' }} disabled={state.typed.trim() === ''} onClick={submitTyped}>
            Check
          </button>
          {block.showMe && state.misses >= 2 && (
            <button style={{ ...secondaryButton, width: 'auto' }} onClick={advance}>Show me</button>
          )}
        </div>
      )}

      {draw && (
        <>
          <p style={styles.prompt}>{prose(draw.prompt)}</p>
          <div style={styles.row}>
            <button style={{ ...primaryButton, width: 'auto' }} onClick={submitDrawn}>Check</button>
            {block.showMe && state.misses >= 2 && (
              <button style={{ ...secondaryButton, width: 'auto' }} onClick={advance}>Show me</button>
            )}
          </div>
        </>
      )}

      {state.said && !done && <NotThat text={state.said} prose={prose} styles={styles} />}

      {done && block.after && (
        <p style={{
          ...styles.verdict, color: colors.successText, background: colors.successLight, borderColor: colors.successBorder,
        }}>
          {prose(block.after)}
        </p>
      )}
    </>
  )
}

function Mistake({ block, state, update, onMove, prose, styles, stepWord = 'line' }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'mistake' }> }) {
  const r = block.reason
  return (
    <>
      <div style={own.working}>
        <Line line={block.start} prose={prose} emphasis="given" />
        {block.chart && <Picture grid={block.chart} />}
        {block.lines.map((l: WorkingLine, k) => (
          state.found ? (
            <Line key={k} line={l.line} move={l.move} prose={prose} emphasis={k === block.wrongAt ? 'slip' : undefined} />
          ) : (
            // Every line of working is a button until the slip is found: the
            // student says WHERE before being asked why.
            <button
              key={k}
              style={{ ...own.line, ...own.pickable }}
              onClick={() => {
                const right = k === block.wrongAt
                onMove({ step: 1, correct: right, misconception: null })
                update(right ? { found: true, said: '', tried: [] } : { said: block.notHere[k] })
              }}
            >
              <span style={{ ...own.equation, fontWeight: 600 }}>{prose(l.line)}</span>
              <span style={own.move}>{prose(l.move)}</span>
            </button>
          )
        ))}
      </div>
      {/* The equation as bars; once the slip is found, the slip's own line —
          whose bars no longer match, which is the picture of what went wrong. */}
      {(() => {
        const b = barsFor(block, block.lines.map(l => l.line))
        if (!b) return null
        return <LineBars line={state.found ? block.lines[block.wrongAt].line : block.start} {...b} prose={prose} styles={styles} />
      })()}
      {!state.found && <p style={styles.hint}>{`Tap the ${stepWord}.`}</p>}
      {!state.found && state.said && <NotThat text={state.said} prose={prose} styles={styles} />}

      {state.found && (
        <>
          <p style={{
            ...styles.verdict, color: colors.successText, background: colors.successLight, borderColor: colors.successBorder,
          }}>
            {/* "Every line after it follows from it" is only true of a slip
                with lines after it: Jo's 5ab is the last step (simplifying
                expressions, 2026-12-17). */}
            <strong>{`Yes — that ${stepWord}. `}</strong>
            {block.wrongAt < block.lines.length - 1
              && `Every ${stepWord} after it follows from it, which is why the slip is easy to miss.`}
          </p>
          <p style={styles.prompt}>{prose(r.prompt)}</p>
          <div style={styles.choices}>
            {r.options.map((opt, k) => {
              const tried = state.tried.includes(k)
              const right = k === r.correct
              const picked = state.reasoned && right
              return (
                <button
                  key={k}
                  disabled={tried || state.reasoned}
                  style={{
                    ...styles.choice,
                    opacity: tried ? 0.5 : 1,
                    borderColor: picked ? colors.successBorder : colors.border,
                    background: picked ? colors.successLight : colors.card,
                    cursor: tried || state.reasoned ? 'default' : 'pointer',
                  }}
                  onClick={() => {
                    onMove({ step: 2, correct: right, misconception: r.misconception[k] || null })
                    update(right ? { reasoned: true, said: '' } : { tried: [...state.tried, k], said: r.wrong[k] })
                  }}
                >
                  {prose(opt)}
                </button>
              )
            })}
          </div>
          {!state.reasoned && state.said && <NotThat text={state.said} prose={prose} styles={styles} />}
          {state.reasoned && (
            <div style={styles.explain}>
              <p style={styles.explainHead}>Put right</p>
              {block.fix.map((line, k) => <p key={k} style={styles.explainLine}>{prose(line)}</p>)}
            </div>
          )}
        </>
      )}
    </>
  )
}

function Compare({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'compare' }> }) {
  const q = block.question
  const answered = state.answer !== null
  const right = state.answer === q.correct
  // Chosen before answering, and kept: the question is one go, like a prediction.
  const [picked, setPicked] = useState<number | null>(null)
  // Per method, the line drawn as bars: its first, until the student taps
  // another — so every line can be seen, Beth's negatives too (review, 2026-12-01).
  const [shown, setShown] = useState<number[]>(() => block.methods.map(() => 0))
  return (
    <>
      <div style={own.working}>
        <Line line={block.start} prose={prose} emphasis="given" />
      </div>
      {/* The equation as bars, then each method's lines as bars, one at a time — or why it has none. */}
      {(() => {
        const b = barsFor(block, block.methods.flatMap(m => m.lines.map(l => l.line)))
        return b && <LineBars line={block.start} {...b} prose={prose} styles={styles} />
      })()}
      <div style={own.methods}>
        {block.methods.map((m, k) => {
          const b = barsFor(block, block.methods.flatMap(x => x.lines.map(l => l.line)))
          const at = Math.min(shown[k] ?? 0, m.lines.length - 1)
          return (
            // Three share a row where there is room, or the last sits alone and wide, as if it were the odd one out.
            <div key={k} style={block.methods.length > 2 ? { ...own.method, flex: '1 1 150px' } : own.method}>
              <p style={own.methodName}>{prose(m.name)}</p>
              {m.lines.map((l, j) => (b
                ? (
                  <button
                    key={j}
                    type="button"
                    aria-pressed={j === at}
                    aria-label={`Show ${l.line} as bars`}
                    onClick={() => setShown(s => s.map((v, i) => (i === k ? j : v)))}
                    style={{
                      ...own.lineButton,
                      borderColor: j === at ? colors.primary : 'transparent',
                      background: j === at ? colors.cardAlt : 'transparent',
                    }}
                  >
                    <Line line={l.line} move={l.move} prose={prose} />
                  </button>
                )
                : <Line key={j} line={l.line} move={l.move} prose={prose} />))}
              {b && m.lines[at] && (
                <>
                  <LineBars line={m.lines[at].line} {...b} prose={prose} styles={styles} />
                  <p style={{ ...styles.hint, textAlign: 'center', margin: '4px 0 0' }}>Tap a line to see it as bars.</p>
                </>
              )}
            </div>
          )
        })}
      </div>
      <p style={styles.prompt}>{prose(q.prompt)}</p>
      <div style={styles.choices}>
        {q.options.map((opt, k) => {
          const chosen = (answered ? state.answer : picked) === k
          return (
            <button
              key={k}
              disabled={answered}
              style={{
                ...styles.choice,
                borderColor: chosen ? colors.primary : colors.border,
                background: chosen ? colors.cardAlt : colors.card,
              }}
              onClick={() => setPicked(k)}
            >
              {prose(opt)}
            </button>
          )
        })}
      </div>
      {!answered && (
        <div style={styles.row}>
          <button
            style={{ ...primaryButton, width: 'auto' }}
            disabled={picked === null}
            onClick={() => {
              if (picked === null) return
              onMove({ step: 1, correct: picked === q.correct, misconception: q.misconception[picked] || null })
              update({ answer: picked })
            }}
          >
            Submit
          </button>
        </div>
      )}
      {answered && (
        <>
          <p style={{
            ...styles.verdict,
            color: right ? colors.successText : colors.primaryHover,
            background: right ? colors.successLight : colors.cardAlt,
            borderColor: right ? colors.successBorder : colors.border,
          }}>
            <strong>{right ? 'Yes.' : 'Not quite. '}</strong>
            {!right && prose(q.wrong[state.answer!])}
          </p>
          <div style={styles.explain}>
            <p style={styles.explainHead}>Why</p>
            {block.explain.map((line, k) => <p key={k} style={styles.explainLine}>{prose(line)}</p>)}
          </div>
        </>
      )}
    </>
  )
}

const own: Record<string, CSSProperties> = {
  working: {
    display: 'flex', flexDirection: 'column', gap: '6px',
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, padding: '10px 12px',
    background: colors.card,
  },
  line: {
    display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap',
    // Longhand, because the slip and a pickable line change only the colour: a
    // shorthand border with a colour that comes and goes makes React warn.
    borderWidth: '1px', borderStyle: 'solid', borderColor: 'transparent', borderRadius: radius.sm, padding: '4px 8px',
    font: 'inherit', textAlign: 'left', background: 'transparent', color: colors.textPrimary,
  },
  pickable: { borderColor: colors.border, background: colors.cardAlt, cursor: 'pointer', width: '100%' },
  equation: { fontSize: font.lg, color: colors.textPrimary, fontVariantNumeric: 'tabular-nums' },
  move: { fontSize: font.sm, color: colors.textSecondary },
  /** A move that explains its line: the whole width under it, at reading size. */
  explained: { flexBasis: '100%', fontSize: font.base, color: colors.textSecondary, lineHeight: 1.55 },
  methods: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  method: {
    flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: '4px',
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, padding: '10px 12px',
  },
  /** A line of a compared method, tapped to show it as bars. */
  lineButton: {
    display: 'block', width: '100%', padding: 0, margin: 0, textAlign: 'left', cursor: 'pointer',
    border: '1px solid transparent', borderRadius: radius.sm, font: 'inherit', color: 'inherit',
  },
  times: { display: 'inline-flex', gap: '4px', alignItems: 'center', whiteSpace: 'nowrap' },
  bars: { margin: 0, width: '100%', maxWidth: '420px', alignSelf: 'center' },
  /** A solve block's own figure, inside the working card. */
  figure: { margin: '2px 0 4px', width: '100%', maxWidth: '400px', alignSelf: 'center' },
  /** The chart a bar is drawn on: clear of the site's fixed bar when it is scrolled to. */
  drawOn: { scrollMarginTop: `calc(${SITE_NAV_HEIGHT} + 12px)` },
  /** The line the figure has just drawn: the bar model's shaded blue, lightly. */
  drawn: { background: '#eff6ff', borderColor: '#bfdbfe' },
  /**
   * Tall enough for a stacked fraction whatever the line: a caption that grew
   * for x/4 and shrank back changed the figure's height between steps, and
   * everything under it moved (review, 2026-12-01).
   */
  barsCaption: {
    fontSize: font.sm, color: colors.textSecondary, minHeight: '32px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  movePanel: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  /** The two boxes of standard form, kept on one line: □ × 10^□. Room at the top for the raised
   *  power, so it never overlaps the line above when the boxes wrap onto their own line on a phone;
   *  the typed number sits on the line's baseline. */
  sfBoxes: {
    display: 'inline-flex', alignItems: 'flex-start', gap: '6px', whiteSpace: 'nowrap', verticalAlign: 'baseline', paddingTop: '10px',
  },
  sfTimes: { alignSelf: 'center' },
  /** The power: a small box raised to where a power is written, still big enough to tap. */
  sfPower: { width: '52px', minHeight: '36px', padding: '4px 6px', fontSize: font.sm, marginTop: '-10px', boxSizing: 'border-box' },
  /** Beside an expression box whose answer has a square: tap for ². Big enough for a thumb. */
  squareKey: {
    marginLeft: '6px', minWidth: '44px', minHeight: '40px', padding: '0 10px',
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, background: colors.cardAlt,
    // □², the calculator's square key: a ² alone was a speck at the page's size,
    // and a plain-looking 2 when made big enough to see (review, 2026-12-18).
    color: colors.textPrimary, fontSize: font.xl, fontWeight: 600, cursor: 'pointer', verticalAlign: 'middle',
  },
  /** The box on the square key: whatever is being squared. */
  squareBox: { color: colors.textHint, fontWeight: 400 },
  /** "Example 1", "Example 2": over each question when a part holds two. */
  exampleLabel: {
    // In line with the lines under it: a line is padded 8px inside a 1px border.
    margin: '0 0 2px', padding: '0 9px', fontSize: font.sm, fontWeight: 700, letterSpacing: '0.06em',
    textTransform: 'uppercase', color: colors.textSecondary,
  },
  /** Where a second example starts: a rule and some room, so it reads as a new question. */
  exampleBreak: { borderTop: `1px solid ${colors.border}`, marginTop: '14px', paddingTop: '14px' },
  /** Under the box with the ² key: what the key is for. */
  squareHint: { fontSize: font.sm, color: colors.textSecondary, margin: '6px 0 0' },
  methodName: { fontSize: font.base, fontWeight: 700, margin: '0 0 2px', color: colors.textPrimary },
}
