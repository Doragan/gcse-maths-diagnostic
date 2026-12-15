import type { CSSProperties, ReactNode } from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// The markup lesson prose gets, shared by the investigation page and the
// worked-example stop (app/skill/[slug]/example), which render the same blocks.
// Moved here unchanged from the investigation page, 2026-12-15.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The three pieces of markup investigation prose gets:
 *
 *   *word*     italics
 *   {P/100}    a stacked fraction, P over 100
 *   27^{⅔}     a power a superscript character cannot write, raised (2026-12-03)
 *
 * Authored strings are plain text everywhere else, and should stay that way —
 * HTML in a data file is a door nobody needs open. But the copy sometimes has
 * to point at part of a word (the "cent" in percent is the whole lesson in that
 * word), and algebra reads far better as P over 100 than as "P ÷ 100". Neither
 * is applied to select options or table cells, which cannot hold markup; a test
 * keeps both out of those, and fails on a brace that is not a fraction.
 */
const MARKUP = /\^\{([^{}]+)\}|\*([^*]+)\*|\{([^{}/]+)\/([^{}/]+)\}/g

/** What stays on the same line as a superscript: the number or letter it is a power of. */
const SUP_BASE = /\(?[^\s(]*\)?$/

/**
 * What stays on the same line as a fraction. A browser may wrap just before a
 * stacked fraction, which left "multiplier 1 +" at the end of one line and the
 * fraction alone on the next. So the word and operator before it ("1 + ",
 * "(1 − (") and any closing bracket or punctuation after it ("),", "²") are
 * held together with it.
 */
const GLUE_BEFORE = /(?:\S+ )?(?:[+−×÷=-] )?\(?$/
const GLUE_AFTER = /^[)²,.;:]*/

export function prose(text: string): ReactNode {
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(MARKUP)) {
    const at = m.index ?? 0
    let end = at + m[0].length
    let before = text.slice(last, at)
    if (m[1] !== undefined) {
      // A power that a superscript character cannot write — 27^{⅔}, 16^{−½} —
      // kept on the line with the number it is a power of.
      const base = before.match(SUP_BASE)?.[0] ?? ''
      before = before.slice(0, before.length - base.length)
      if (before) out.push(before)
      out.push(<span key={at} style={s.nowrap}>{base}<sup style={s.sup}>{m[1]}</sup></span>)
    } else if (m[2] !== undefined) {
      if (before) out.push(before)
      out.push(<em key={at}>{m[2]}</em>)
    } else {
      const lead = before.match(GLUE_BEFORE)?.[0] ?? ''
      const trail = text.slice(end).match(GLUE_AFTER)?.[0] ?? ''
      before = before.slice(0, before.length - lead.length)
      if (before) out.push(before)
      out.push(
        <span key={at} style={s.nowrap}>
          {lead}<Frac num={m[3].trim()} den={m[4].trim()} />{trail}
        </span>,
      )
      end += trail.length
    }
    last = end
  }
  if (last === 0) return text
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** A stacked fraction, the same shape as the bank's frac() helper draws. */
function Frac({ num, den }: { num: string; den: string }) {
  return (
    <span style={s.frac} role="math" aria-label={`${num} over ${den}`}>
      <span style={s.fracNum} aria-hidden="true">{num}</span>
      <span style={s.fracDen} aria-hidden="true">{den}</span>
    </span>
  )
}

const s: Record<string, CSSProperties> = {
  frac: {
    display: 'inline-flex', flexDirection: 'column', alignItems: 'center',
    verticalAlign: 'middle', margin: '0 3px', fontSize: '0.9em', lineHeight: 1.3,
  },
  fracNum: { borderBottom: '1px solid currentColor', padding: '0 4px', textAlign: 'center' },
  fracDen: { padding: '0 4px', textAlign: 'center' },
  nowrap: { whiteSpace: 'nowrap' },
  /**
   * A power written with ^{…}, raised. Larger than a superscript digit: what
   * goes in it is mostly a fraction character, ½ or ⅔, already small, and at
   * 0.72em it could barely be read (seen live, 2026-12-03).
   */
  sup: { fontSize: '0.9em', lineHeight: 0, verticalAlign: 'super' },
}
