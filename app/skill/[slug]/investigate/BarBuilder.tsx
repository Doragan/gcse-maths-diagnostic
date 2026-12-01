'use client'

import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { BarBuild, BuiltBars, BuiltPiece } from '../../../../data/investigations/types'
import { colors, font, radius, primaryButton, secondaryButton } from '../../../../lib/styles'
import GridCanvas from '../../../../components/practice/GridCanvas'

// ─────────────────────────────────────────────────────────────────────────────
// The student builds an equation's bars themselves, after watching a pair built
// (data/investigations/types, `BarBuild`; review, 2026-12-01). Drawing bars
// freehand is fiddly on a phone, so they are built from pieces instead: an x
// piece or a number at a time, onto the top bar or the bottom, with the figure
// redrawn after each. Then checked, with what is wrong said in words.
//
// The page holds the state, so going to another section and back keeps it.
// ─────────────────────────────────────────────────────────────────────────────

/** The most pieces a bar takes: room for any sensible build, and a few mistakes. */
const MOST_PIECES = 10
/** The largest number piece: past any number in these equations. */
const LARGEST = 99

export type BarBuildState = {
  bars: BuiltBars
  /** What the last check found wrong, if anything. */
  wrong: string
  right: boolean
}

export const blankBarBuild = (): BarBuildState => ({ bars: { top: [], bottom: [] }, wrong: '', right: false })

type Props = {
  spec: BarBuild
  state: BarBuildState
  update: (patch: Partial<BarBuildState>) => void
  /** Its number among the section's steps. */
  n: number
  prose: (text: string) => ReactNode
  styles: Record<string, CSSProperties>
}

export default function BarBuilder({ spec, state, update, n, prose, styles }: Props) {
  const { bars } = state
  const grid = spec.render(bars)
  /** A change to the bars clears the last verdict: it was about other bars. */
  const set = (side: keyof BuiltBars, pieces: readonly BuiltPiece[]) =>
    update({ bars: { ...bars, [side]: pieces }, wrong: '' })

  return (
    <>
      <p style={styles.phase}>{n} · Your turn</p>
      <p style={styles.prompt}>{prose(spec.prompt)}</p>
      <figure style={styles.figure}>
        <GridCanvas grid={grid} value={[]} readOnly />
      </figure>

      {!state.right && (
        <>
          <BarRow
            label="Top bar"
            side="the left side"
            letter={spec.letter}
            pieces={bars.top}
            onChange={ps => set('top', ps)}
          />
          <BarRow
            label="Bottom bar"
            side="the right side"
            letter={spec.letter}
            pieces={bars.bottom}
            onChange={ps => set('bottom', ps)}
          />
          <div style={styles.row}>
            <button
              style={{ ...primaryButton, width: 'auto' }}
              disabled={bars.top.length === 0 && bars.bottom.length === 0}
              onClick={() => {
                const wrong = spec.mark(bars)
                // Right in any order — but then tidied into the order the
                // equation writes them, letters first: built x, 9, x, the bar
                // ended in an x piece, and the next question takes 2 off "the
                // end" (seen live, 2026-12-01).
                update(wrong === null
                  ? { right: true, wrong: '', bars: { top: tidy(bars.top), bottom: tidy(bars.bottom) } }
                  : { wrong })
              }}
            >
              Check my bars
            </button>
          </div>
        </>
      )}

      {state.wrong && (
        <p role="alert" style={{
          ...styles.verdict, color: colors.warningText, background: colors.warningLight, borderColor: colors.warningBorder,
        }}>
          <strong>Not quite. </strong>{prose(state.wrong)}
        </p>
      )}
      {state.right && (
        <p role="status" style={{
          ...styles.verdict, color: colors.successText, background: colors.successLight, borderColor: colors.successBorder,
        }}>
          <strong>Right. </strong>{prose(spec.right)}
        </p>
      )}
    </>
  )
}

/** A bar's pieces in the order an equation writes them: letters, then numbers, each kept in order. */
const tidy = (ps: readonly BuiltPiece[]): BuiltPiece[] =>
  [...ps.filter(p => p.kind === 'letter'), ...ps.filter(p => p.kind === 'number')]

/** One bar's controls: add an x piece, add a number, take the last piece off. */
function BarRow({ label, side, letter, pieces, onChange }: {
  label: string
  side: string
  letter: string
  pieces: readonly BuiltPiece[]
  onChange: (pieces: readonly BuiltPiece[]) => void
}) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const full = pieces.length >= MOST_PIECES
  const addNumber = () => {
    const v = Number(typed)
    if (typed.trim() === '' || !Number.isInteger(v) || v < 1 || v > LARGEST) {
      setError(`A whole number from 1 to ${LARGEST}.`)
      return
    }
    onChange([...pieces, { kind: 'number', value: v }])
    setTyped('')
    setError('')
  }
  return (
    <div style={row.wrap} role="group" aria-label={`${label}, ${side}`}>
      <p style={row.head}>
        <strong>{label}</strong> <span style={row.side}>— {side}</span>
      </p>
      <div style={row.controls}>
        <button
          style={{ ...secondaryButton, ...row.button }}
          disabled={full}
          onClick={() => onChange([...pieces, { kind: 'letter' }])}
        >
          + <em>{letter}</em> piece
        </button>
        <span style={row.numberGroup}>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={LARGEST}
            value={typed}
            aria-label={`Number to add to the ${label.toLowerCase()}`}
            placeholder="number"
            style={row.input}
            onChange={e => { setTyped(e.target.value); setError('') }}
            onKeyDown={e => { if (e.key === 'Enter') addNumber() }}
          />
          <button style={{ ...secondaryButton, ...row.button }} disabled={full} onClick={addNumber}>
            + add
          </button>
        </span>
        <button
          style={{ ...secondaryButton, ...row.button }}
          disabled={pieces.length === 0}
          onClick={() => onChange(pieces.slice(0, -1))}
        >
          Undo
        </button>
      </div>
      {error && <p style={row.error} role="alert">{error}</p>}
    </div>
  )
}

const row: Record<string, CSSProperties> = {
  wrap: {
    border: `1px solid ${colors.border}`, borderRadius: radius.md, padding: '10px 12px', margin: '0 0 10px',
  },
  head: { margin: '0 0 8px', fontSize: font.base },
  side: { color: colors.textSecondary },
  controls: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' },
  numberGroup: { display: 'inline-flex', gap: '6px', alignItems: 'center' },
  button: { width: 'auto', padding: '8px 12px' },
  input: {
    width: '84px', padding: '8px 10px', fontSize: font.base, border: `1px solid ${colors.border}`,
    borderRadius: radius.sm,
  },
  error: { margin: '6px 0 0', fontSize: font.sm, color: colors.warningText },
}
