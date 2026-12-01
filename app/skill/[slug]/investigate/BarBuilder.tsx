'use client'

import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { BarBuild, BuiltBars, BuiltSide } from '../../../../data/investigations/types'
import type { RenderedGrid } from '../../../../lib/questions/gridDraw'
import { colors, font, radius, primaryButton, secondaryButton } from '../../../../lib/styles'
import GridCanvas from '../../../../components/practice/GridCanvas'

// ─────────────────────────────────────────────────────────────────────────────
// The student builds an equation's bars themselves, after watching a pair built
// (data/investigations/types, `BarBuild`; review, 2026-12-01). Drawing bars
// freehand is fiddly on a phone, so each bar is SET instead: how many x
// pieces, and the number on the end. The figure redraws as they go; then the
// bars are checked, with what is wrong said in words.
//
// Each bar has two rows, each one thing: a counter for the x pieces, a box for
// the number. One row of four buttons per bar read as one control, the number
// box and its "add" button especially (review, 2026-12-01).
//
// The page holds the state, so going to another section and back keeps it.
// ─────────────────────────────────────────────────────────────────────────────

/** The most x pieces a bar takes: room for any equation here, and a mistake or two. */
const MOST_LETTERS = 9
/** The largest number: past any number in these equations. */
const LARGEST = 99

export type BarBuildState = {
  bars: BuiltBars
  /** What the last check found wrong, if anything. */
  wrong: string
  right: boolean
}

const emptySide: BuiltSide = { letters: 0, number: 0 }
export const blankBarBuild = (): BarBuildState => ({ bars: { top: emptySide, bottom: emptySide }, wrong: '', right: false })

type Props = {
  spec: BarBuild
  state: BarBuildState
  update: (patch: Partial<BarBuildState>) => void
  /** Its number among the section's steps. */
  n: number
  /** The figure as the page shows it: still, for a student who asked for less motion. */
  show: (grid: RenderedGrid) => RenderedGrid
  prose: (text: string) => ReactNode
  styles: Record<string, CSSProperties>
}

export default function BarBuilder({ spec, state, update, n, show, prose, styles }: Props) {
  const { bars } = state
  /** A change to a bar clears the last verdict: it was about other bars. */
  const set = (which: keyof BuiltBars, side: BuiltSide) => update({ bars: { ...bars, [which]: side }, wrong: '' })
  const empty = [bars.top, bars.bottom].every(b => b.letters === 0 && b.number === 0)

  return (
    <>
      <p style={styles.phase}>{n} · Your turn</p>
      <p style={styles.prompt}>{prose(spec.prompt)}</p>
      <figure style={styles.figure}>
        {/* A fresh canvas once right, so the stretch plays from its start. */}
        <GridCanvas key={state.right ? 'right' : 'building'} grid={show(spec.render(bars, state.right))} value={[]} readOnly />
      </figure>

      {!state.right && (
        <>
          <BarControls
            label="Top bar"
            side="the left side"
            letter={spec.letter}
            value={bars.top}
            onChange={v => set('top', v)}
          />
          <BarControls
            label="Bottom bar"
            side="the right side"
            letter={spec.letter}
            value={bars.bottom}
            onChange={v => set('bottom', v)}
          />
          <div style={styles.row}>
            <button
              style={{ ...primaryButton, width: 'auto' }}
              disabled={empty}
              onClick={() => {
                const wrong = spec.mark(bars)
                update(wrong === null ? { right: true, wrong: '' } : { wrong })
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

/** One bar: how many x pieces (a counter), and the number on the end (a box). */
function BarControls({ label, side, letter, value, onChange }: {
  label: string
  side: string
  letter: string
  value: BuiltSide
  onChange: (value: BuiltSide) => void
}) {
  const [typed, setTyped] = useState(value.number ? String(value.number) : '')
  const [error, setError] = useState('')
  const id = label.toLowerCase().replace(/\s+/g, '-')
  const type = (text: string) => {
    setTyped(text)
    const v = Number(text)
    if (text.trim() === '') {
      setError('')
      onChange({ ...value, number: 0 })
    } else if (Number.isInteger(v) && v >= 1 && v <= LARGEST) {
      setError('')
      onChange({ ...value, number: v })
    } else {
      setError(`A whole number from 1 to ${LARGEST}, or nothing.`)
      onChange({ ...value, number: 0 })
    }
  }
  return (
    <fieldset style={box.wrap}>
      <legend style={box.legend}>
        <strong>{label}</strong> <span style={box.side}>— {side}</span>
      </legend>
      <div style={box.line}>
        <span style={box.name} id={`${id}-letters`}><em>{letter}</em> pieces</span>
        <span style={box.counter} role="group" aria-labelledby={`${id}-letters`}>
          <button
            style={{ ...secondaryButton, ...box.step }}
            disabled={value.letters === 0}
            aria-label={`One fewer ${letter} piece on the ${label.toLowerCase()}`}
            onClick={() => onChange({ ...value, letters: value.letters - 1 })}
          >
            −
          </button>
          <span style={box.count} aria-live="polite">{value.letters}</span>
          <button
            style={{ ...secondaryButton, ...box.step }}
            disabled={value.letters >= MOST_LETTERS}
            aria-label={`One more ${letter} piece on the ${label.toLowerCase()}`}
            onClick={() => onChange({ ...value, letters: value.letters + 1 })}
          >
            +
          </button>
        </span>
      </div>
      <div style={box.line}>
        <label style={box.name} htmlFor={`${id}-number`}>number</label>
        <input
          id={`${id}-number`}
          type="number"
          inputMode="numeric"
          min={1}
          max={LARGEST}
          value={typed}
          placeholder="none"
          style={box.input}
          onChange={e => type(e.target.value)}
        />
      </div>
      {error && <p style={box.error} role="alert">{error}</p>}
    </fieldset>
  )
}

const box: Record<string, CSSProperties> = {
  wrap: {
    border: `1px solid ${colors.border}`, borderRadius: radius.md, padding: '6px 12px 10px', margin: '0 0 10px',
  },
  legend: { padding: '0 4px', fontSize: font.base },
  side: { color: colors.textSecondary },
  line: { display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' },
  /** The same width on both lines, so the counter and the box start in line. */
  name: { width: '72px', flexShrink: 0, fontSize: font.base, color: colors.textPrimary },
  counter: { display: 'inline-flex', alignItems: 'center', gap: '8px' },
  step: { width: '40px', height: '40px', padding: 0, fontSize: '18px', lineHeight: 1 },
  count: { minWidth: '24px', textAlign: 'center', fontSize: font.md, fontWeight: 600 },
  input: {
    width: '88px', height: '40px', padding: '0 10px', fontSize: font.base,
    border: `1px solid ${colors.borderStrong}`, borderRadius: radius.sm, boxSizing: 'border-box',
  },
  error: { margin: '6px 0 0', fontSize: font.sm, color: colors.warningText },
}
