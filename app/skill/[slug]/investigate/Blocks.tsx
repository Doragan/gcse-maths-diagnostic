'use client'

import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Block, WorkingLine } from '../../../../data/investigations/types'
import { lineOptions, typedResponse, makeColumn, tableCellResponse, type TableMove } from '../../../../lib/skills/investigation'
import { colors, font, radius, primaryButton } from '../../../../lib/styles'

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
  /** Ratio table: its columns so far, the given one first. */
  columns: TableColumn[]
  /** Ratio table: the move being set up for the next column. */
  move: { from: number; op: TableMove['op']; by: string }
  /** Ratio table: a column has reached the target. */
  reached: boolean
}

/** One column of a ratio table: every row's value, how it was made, and what the student typed. */
export type TableColumn = {
  values: number[]
  how: string
  move?: TableMove
  typed: string[]
  locked: boolean
  /** Per row, from the last check: right, wrong, or not checked since it was typed. */
  marks?: (boolean | null)[]
}

/**
 * A block before the student has done anything. A faded example opens with its
 * given lines already in — "the first line is done for you" — and only a worked
 * example, where every line is given, is revealed one line at a time.
 */
export const blankBlock = (block: Block): BlockState => ({
  at: block.kind === 'solve' && block.steps.some(s => s.ask) ? block.steps.findIndex(s => s.ask) : 0,
  tried: [], said: '', typed: '', found: false, reasoned: false, answer: null,
  columns: block.kind === 'ratioTable'
    ? [{ values: [...block.start], how: 'given', typed: block.start.map(String), locked: true }]
    : [],
  move: { from: 0, op: '÷', by: '' },
  reached: false,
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
}

export default function BlockStep({ block, state, n, seed, update, onMove, prose, styles }: Props) {
  return (
    <>
      <p style={styles.phase}>{n} · {block.label}</p>
      {/* pre-line: an intro may set out steps a line each (the ratio table's). */}
      <p style={{ ...styles.prompt, whiteSpace: 'pre-line' }}>{prose(block.intro)}</p>
      {block.kind === 'solve' && <Solve {...{ block, state, seed, update, onMove, prose, styles }} />}
      {block.kind === 'mistake' && <Mistake {...{ block, state, update, onMove, prose, styles }} />}
      {block.kind === 'compare' && <Compare {...{ block, state, update, onMove, prose, styles }} />}
      {block.kind === 'ratioTable' && <RatioTable {...{ block, state, update, onMove, prose, styles }} />}
    </>
  )
}

/** A cell's number as the table shows it. */
const show = (v: number) => String(+v.toFixed(6))

function RatioTable({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'ratioTable' }> }) {
  const cols = state.columns
  const values = cols.map(c => c.values)
  const pending = cols.findIndex(c => !c.locked)
  const first = block.rows[0].name
  const label = (k: number) => `${show(cols[k].values[0])} ${first}`

  function make() {
    const by = Number(state.move.by)
    if (state.move.op !== '+' && state.move.by.trim() === '') {
      update({ said: `Type the number to ${state.move.op === '×' ? 'multiply' : 'divide'} by.` })
      return
    }
    const move: TableMove = { from: state.move.from, op: state.move.op, by }
    const made = makeColumn(block, values, move)
    if ('refused' in made) { update({ said: made.refused }); return }
    update({
      said: '',
      columns: [...cols, { values: made.values, how: made.how, move, typed: made.values.map((v, r) => (r === 0 ? show(v) : '')), locked: false }],
      move: { ...state.move, by: '' },
    })
  }

  function check() {
    const col = cols[pending]
    if (!col.move) return
    const rows = col.typed.map((t, r) => ({ t: t.trim(), r })).filter(x => x.r > 0)
    if (rows.some(x => x.t === '' || !Number.isFinite(Number(x.t)))) { update({ said: 'Type a number in every box of the new column.' }); return }
    const replies = rows.map(x => tableCellResponse(block, values.slice(0, pending), col.move!, col.values, x.r, Number(x.t)))
    const wrong = replies.find(r => !r.right)
    onMove({ step: pending, correct: !wrong, misconception: wrong?.misconception || null })
    // Every box marked, right and wrong, so the student sees which to fix
    // (review, 2026-11-30); the first wrong one's reason is said below.
    const marks = col.values.map((_, r) => (r === 0 ? null : replies[r - 1].right))
    const reached = !wrong && Math.abs(col.values[0] - block.target) < 1e-9
    update({
      said: wrong ? `${wrong.why}${replies.filter(r => !r.right).length > 1 ? ' Then look again at the other red boxes.' : ''}` : '',
      reached: state.reached || reached,
      columns: cols.map((c, k) => (k === pending ? { ...c, marks, locked: !wrong } : c)),
    })
  }

  // Typing in a box clears its mark: it has not been checked since.
  const typeIn = (r: number, v: string) => update({
    columns: cols.map((c, k) => (k === pending
      ? { ...c, typed: c.typed.map((t, j) => (j === r ? v : t)), marks: c.marks?.map((m, j) => (j === r ? null : m)) }
      : c)),
  })
  /**
   * A box's colours from its mark: green right, red wrong, plain unchecked.
   * Always a full set, in longhand: the box's style is a `border` shorthand,
   * and a colour that comes and goes on top of one makes React warn.
   */
  const marked = (m: boolean | null | undefined): CSSProperties => ({
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: m === true ? colors.successBorder : m === false ? colors.danger : colors.primary,
    background: m === true ? colors.successLight : m === false ? colors.dangerLight : colors.card,
  })

  return (
    <>
      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r}>
                {/* Not uppercased like a column header: "FLOUR (G)" reads as grams written wrong. */}
                <th scope="row" style={{ ...styles.th, textAlign: 'left', whiteSpace: 'nowrap', textTransform: 'none', letterSpacing: 0 }}>
                  {row.name}{row.unit ? ` (${row.unit})` : ''}
                </th>
                {cols.map((c, k) => (
                  <td key={k} style={{
                    ...styles.td,
                    fontWeight: r === 0 ? 700 : 400,
                    // The student's own boxes stay green once a column is right.
                    background: c.locked && (c.marks?.[r] === true || Math.abs(c.values[0] - block.target) < 1e-9)
                      ? colors.successLight : undefined,
                  }}>
                    {c.locked || r === 0 ? show(c.values[r]) : (
                      <input
                        aria-label={`${row.name} for ${show(c.values[0])} ${first}`}
                        aria-invalid={c.marks?.[r] === false || undefined}
                        type="number"
                        inputMode="decimal"
                        value={c.typed[r]}
                        onChange={e => typeIn(r, e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); check() } }}
                        style={{ ...styles.numberInput, border: undefined, width: '84px', ...marked(c.marks?.[r]) }}
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" style={{ ...styles.th, textAlign: 'left', textTransform: 'none', letterSpacing: 0 }}>how</th>
              {cols.map((c, k) => <td key={k} style={{ ...styles.td, color: colors.textSecondary }}>{c.how}</td>)}
            </tr>
          </tbody>
        </table>
      </div>

      {pending > -1 && (
        <div style={styles.row}>
          <button style={{ ...primaryButton, width: 'auto' }} onClick={check}>Check the column</button>
        </div>
      )}

      {pending === -1 && !state.reached && (
        // A sentence the student completes, not a row of bare controls: "New
        // column from [8 people] [×] [1.5]" was not clear, especially to a
        // child (review, 2026-11-30).
        <div style={own.movePanel}>
          <p style={{ ...styles.prompt, margin: 0, fontWeight: 600, width: '100%' }}>Make a new column:</p>
          <span style={styles.prompt}>Take the column for</span>
          <select
            aria-label="The column to start from"
            value={state.move.from}
            onChange={e => update({ move: { ...state.move, from: Number(e.target.value) } })}
            style={styles.select}
          >
            {cols.map((_, k) => <option key={k} value={k}>{label(k)}</option>)}
          </select>
          <span style={styles.prompt}>and</span>
          <select
            aria-label="What to do to it"
            value={state.move.op}
            onChange={e => update({ move: { ...state.move, op: e.target.value as TableMove['op'], by: e.target.value === '+' ? '0' : '' } })}
            style={styles.select}
          >
            <option value="×">multiply it by</option>
            <option value="÷">divide it by</option>
            {cols.length > 1 && <option value="+">add the column for</option>}
          </select>
          {state.move.op === '+' ? (
            <select
              aria-label="The column to add"
              value={state.move.by}
              onChange={e => update({ move: { ...state.move, by: e.target.value } })}
              style={styles.select}
            >
              {cols.map((_, k) => <option key={k} value={k}>{label(k)}</option>)}
            </select>
          ) : (
            <input
              aria-label={state.move.op === '×' ? 'The number to multiply by' : 'The number to divide by'}
              type="number"
              inputMode="decimal"
              step="any"
              value={state.move.by}
              onChange={e => update({ move: { ...state.move, by: e.target.value } })}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); make() } }}
              style={{ ...styles.numberInput, width: '72px' }}
            />
          )}
          <button style={{ ...primaryButton, width: 'auto' }} onClick={make}>Add this column</button>
        </div>
      )}

      {state.said && <NotThat text={state.said} prose={prose} styles={styles} />}

      {state.reached && (
        <div style={styles.explain}>
          <p style={styles.explainHead}>Other routes to the same column</p>
          {block.after.map((line, k) => <p key={k} style={styles.explainLine}>{prose(line)}</p>)}
        </div>
      )}
    </>
  )
}

/** A line of working with its move beside it — or, for the equation given, no move. */
function Line({ line, move, prose, emphasis }: {
  line: string
  move?: string
  prose: Props['prose']
  emphasis?: 'slip' | 'given'
}) {
  return (
    <div style={{
      ...own.line,
      ...(emphasis === 'slip' ? { background: colors.warningLight, borderColor: colors.warningBorder } : {}),
    }}>
      <span style={{ ...own.equation, fontWeight: emphasis === 'given' ? 700 : 600 }}>{prose(line)}</span>
      {move && <span style={own.move}>{prose(move)}</span>}
    </div>
  )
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

function Solve({ block, state, seed, update, onMove, prose, styles }: Omit<Props, 'n'> & { block: Extract<Block, { kind: 'solve' }> }) {
  const step = block.steps[state.at]
  const done = state.at >= block.steps.length
  const advance = () => update({ at: state.at + 1, tried: [], said: '', typed: '' })

  function submitTyped() {
    if (!step || step.ask?.kind !== 'type' || state.typed.trim() === '') return
    const v = Number(state.typed.trim())
    if (!Number.isFinite(v)) { update({ said: `${state.typed.trim()} is not a number.` }); return }
    const r = typedResponse(step, v)
    onMove({ step: state.at + 1, correct: r.right, misconception: r.misconception || null })
    if (r.right) advance()
    else update({ said: r.why })
  }

  return (
    <>
      <div style={own.working}>
        <Line line={block.start} prose={prose} emphasis="given" />
        {block.steps.slice(0, state.at).map((s, k) => <Line key={k} line={s.line} move={s.move} prose={prose} />)}
        {step?.ask?.kind === 'type' && (
          <div style={own.line}>
            <span style={{ ...own.equation, fontWeight: 600 }}>
              {prose(step.ask.before)}
              <input
                aria-label="The missing number"
                type="number"
                inputMode="decimal"
                value={state.typed}
                onChange={e => update({ typed: e.target.value })}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submitTyped() } }}
                style={{ ...styles.numberInput, width: '84px' }}
              />
              {prose(step.ask.after)}
            </span>
          </div>
        )}
      </div>

      {step && !step.ask && (
        <div style={styles.row}>
          <button style={{ ...primaryButton, width: 'auto' }} onClick={advance}>Show the next line</button>
        </div>
      )}

      {step?.ask?.kind === 'choose' && (
        <>
          <p style={styles.prompt}>Which line comes next?</p>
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
                  {prose(o.line)}
                </button>
              )
            })}
          </div>
        </>
      )}

      {step?.ask?.kind === 'type' && (
        <div style={styles.row}>
          <button style={{ ...primaryButton, width: 'auto' }} disabled={state.typed.trim() === ''} onClick={submitTyped}>
            Check
          </button>
        </div>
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

function Mistake({ block, state, update, onMove, prose, styles }: Omit<Props, 'n' | 'seed'> & { block: Extract<Block, { kind: 'mistake' }> }) {
  const r = block.reason
  return (
    <>
      <div style={own.working}>
        <Line line={block.start} prose={prose} emphasis="given" />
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
      {!state.found && <p style={styles.hint}>Tap the line.</p>}
      {!state.found && state.said && <NotThat text={state.said} prose={prose} styles={styles} />}

      {state.found && (
        <>
          <p style={{
            ...styles.verdict, color: colors.successText, background: colors.successLight, borderColor: colors.successBorder,
          }}>
            <strong>Yes — that line. </strong>Every line after it follows from it, which is why the slip is easy to miss.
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
  return (
    <>
      <div style={own.working}>
        <Line line={block.start} prose={prose} emphasis="given" />
      </div>
      <div style={own.methods}>
        {block.methods.map((m, k) => (
          <div key={k} style={own.method}>
            <p style={own.methodName}>{prose(m.name)}</p>
            {m.lines.map((l, j) => <Line key={j} line={l.line} move={l.move} prose={prose} />)}
          </div>
        ))}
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
  methods: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  method: {
    flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: '4px',
    border: `1px solid ${colors.border}`, borderRadius: radius.sm, padding: '10px 12px',
  },
  movePanel: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  methodName: { fontSize: font.base, fontWeight: 700, margin: '0 0 2px', color: colors.textPrimary },
}
