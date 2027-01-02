'use client'

import type { CSSProperties, KeyboardEvent, Ref } from 'react'
import { colors, font, radius } from '../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// The fraction box: two boxes stacked over a fraction line, the top number
// (numerator) and the bottom number (denominator), so nobody has to type a /
// on a phone (simplifying fractions, 2027-01-02).
//
// Controlled and unmarked: what is in the boxes comes in as `value` and goes
// out through `onChange`, and marking is the page's (lib/skills/typedFraction.ts,
// markFraction). So a page can put two in one line, □/□ + □/□, and mark them
// as it likes.
//
// It sits inline in a line of working, between the words before and after it,
// and keeps to a phone's width: each box is narrow, and wide enough for three
// figures. Tab goes from the top box to the bottom one; Enter calls `onEnter`.
// ─────────────────────────────────────────────────────────────────────────────

export type FractionValue = { top: string; bottom: string }

export default function FractionInput({
  value, onChange, onEnter, label = 'The fraction', invalid, autoFocus, disabled, topRef, style,
}: {
  value: FractionValue
  onChange: (v: FractionValue) => void
  /** Enter in either box: usually Check. */
  onEnter?: () => void
  /** What the fraction is, for a screen reader: the boxes are "<label>, numerator" and "<label>, denominator". */
  label?: string
  /** Drawn as wrong. */
  invalid?: boolean
  autoFocus?: boolean
  disabled?: boolean
  /** The top box, for a page that moves the focus to it. */
  topRef?: Ref<HTMLInputElement>
  /** Laid over each box's own look: a page's number-box style, say. */
  style?: CSSProperties
}) {
  const enter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && onEnter) {
      e.preventDefault()
      onEnter()
    }
  }
  const box = (which: 'top' | 'bottom'): CSSProperties => ({
    ...s.box,
    ...style,
    ...s.size,
    ...(invalid ? { borderColor: colors.dangerBorder } : {}),
    ...(which === 'top' ? { marginBottom: '3px' } : { marginTop: '3px' }),
  })
  // Figures only: a phone's number pad, and anything else dropped as it is typed.
  const figures = (raw: string) => raw.replace(/[^\d]/g, '')
  return (
    <span role="group" aria-label={label} style={s.frac}>
      <input
        ref={topRef}
        aria-label={`${label}, numerator`}
        aria-invalid={invalid || undefined}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        value={value.top}
        onChange={e => onChange({ ...value, top: figures(e.target.value) })}
        onKeyDown={enter}
        style={box('top')}
      />
      <span aria-hidden="true" style={s.line} />
      <input
        aria-label={`${label}, denominator`}
        aria-invalid={invalid || undefined}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        value={value.bottom}
        onChange={e => onChange({ ...value, bottom: figures(e.target.value) })}
        onKeyDown={enter}
        style={box('bottom')}
      />
    </span>
  )
}

const s: Record<string, CSSProperties> = {
  frac: {
    display: 'inline-flex', flexDirection: 'column', alignItems: 'stretch',
    verticalAlign: 'middle', margin: '0 4px',
  },
  box: {
    padding: '6px 8px', fontSize: font.base, fontFamily: 'inherit',
    border: `1px solid ${colors.primary}`, borderRadius: radius.sm,
    background: colors.card, color: colors.textPrimary,
  },
  /** Three figures and a thumb's height, whatever the page's box is. */
  size: { width: '3.6rem', minHeight: '40px', boxSizing: 'border-box', textAlign: 'center' },
  /** The fraction line, between the boxes, the width of both. */
  line: { display: 'block', height: 0, borderTop: `2px solid ${colors.textPrimary}` },
}
