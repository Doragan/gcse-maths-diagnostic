import type { CSSProperties, ReactNode } from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// The markup lesson prose gets, shared by the investigation page and the
// worked-example stop (app/skill/[slug]/example), which render the same blocks.
// Moved here unchanged from the investigation page, 2026-12-15.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The four pieces of markup investigation prose gets:
 *
 *   *word*     italics
 *   {P/100}    a stacked fraction, P over 100
 *   27^{⅔}     a power a superscript character cannot write, raised (2026-12-03)
 *   □          a number still to find, drawn as a box: the character itself
 *              comes out tiny in the page's font (review, 2026-12-31)
 *
 * Authored strings are plain text everywhere else, and should stay that way —
 * HTML in a data file is a door nobody needs open. But the copy sometimes has
 * to point at part of a word (the "cent" in percent is the whole lesson in that
 * word), and algebra reads far better as P over 100 than as "P ÷ 100". Neither
 * is applied to select options or table cells, which cannot hold markup; a test
 * keeps both out of those, and fails on a brace that is not a fraction.
 */
const MARKUP = /\^\{([^{}]+)\}|\*([^*]+)\*|\{([^{}/]+)\/([^{}/]+)\}|□/g

/** What stays on the same line as a superscript: the number or letter it is a power of. */
const SUP_BASE = /\(?[^\s(]*\)?$/

/**
 * What stays on the same line as a fraction. A browser may wrap just before a
 * stacked fraction, which left "multiplier 1 +" at the end of one line and the
 * fraction alone on the next. So the word and operator before it ("1 + ",
 * "(1 − (") and any closing bracket or punctuation after it ("),", "²") are
 * held together with it, and so is the whole number of a mixed number written
 * against its fraction: 1{2/3} once broke after the 1 at 375px.
 */
const GLUE_BEFORE = /(?:\S+ )?(?:[+−×÷=-] )?\(?\d*$/
const GLUE_AFTER = /^[)²,.;:]*/

export function prose(text: string, letters?: string): ReactNode {
  const out: ReactNode[] = []
  const plain = (t: string, at: number) => { if (t) out.push(...algebraLetters(t, letters, at)) }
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
      plain(before, last)
      out.push(<span key={at} style={s.nowrap}>{algebraLetters(base, letters, at)}<sup style={s.sup}>{m[1]}</sup></span>)
    } else if (m[2] !== undefined) {
      plain(before, last)
      out.push(<em key={at}>{m[2]}</em>)
    } else if (m[0] === '□') {
      // The comma after it stays on its line.
      const trail = text.slice(end).match(GLUE_AFTER)?.[0] ?? ''
      plain(before, last)
      out.push(<span key={at} style={s.nowrap}><span style={s.blank} role="img" aria-label="missing number" />{trail}</span>)
      end += trail.length
    } else {
      const lead = before.match(GLUE_BEFORE)?.[0] ?? ''
      const trail = text.slice(end).match(GLUE_AFTER)?.[0] ?? ''
      before = before.slice(0, before.length - lead.length)
      plain(before, last)
      out.push(
        <span key={at} style={s.nowrap}>
          {lead}<Frac num={m[3].trim()} den={m[4].trim()} />{trail}
        </span>,
      )
      end += trail.length
    }
    last = end
  }
  if (last === 0 && !letters) return text
  plain(text.slice(last), last)
  return out.length === 1 && typeof out[0] === 'string' ? out[0] : out
}

/**
 * The letters of algebra set in italic serif, as an exam paper sets them, so
 * that the letter x and the multiplication sign × can't be taken for each
 * other (review, 2026-12-18: "2 × 5 × x × x" read as a row of crosses).
 *
 * Only a page that names its letters gets this, and only a run made wholly of
 * them with no other letter either side: with letters "pqxy", the 12pq and the
 * x in 3x², x's and x² are algebra, and the x in "next" is not. So a page using
 * it never names a letter that is an English word on its own: "a" is one.
 */
export function algebraLetters(text: string, letters: string | undefined, key: number): ReactNode[] {
  if (!letters) return [text]
  const out: ReactNode[] = []
  let last = 0
  // Whole runs of letters, kept when every one of them is named. (Not a
  // lookbehind: see lib/noLookbehind.test.ts.)
  const named = new RegExp(`^[${letters}]+$`)
  for (const m of text.matchAll(/[A-Za-z]+/g)) {
    if (!named.test(m[0])) continue
    const at = m.index ?? 0
    if (at > last) out.push(text.slice(last, at))
    out.push(<var key={`${key}-${at}`} style={s.letter}>{m[0]}</var>)
    last = at + m[0].length
  }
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
  /** A number still to find: a box the height of the digits beside it, a little over. */
  blank: {
    display: 'inline-block', boxSizing: 'border-box', width: '1.05em', height: '1.15em',
    border: '1.5px solid currentColor', verticalAlign: '-0.22em', margin: '0 1px',
  },
  /**
   * A power written with ^{…}, raised. Larger than a superscript digit: what
   * goes in it is mostly a fraction character, ½ or ⅔, already small, and at
   * 0.72em it could barely be read (seen live, 2026-12-03).
   */
  sup: { fontSize: '0.9em', lineHeight: 0, verticalAlign: 'super' },
  /**
   * A letter of algebra. A serif italic, a little larger because its x is
   * shorter than the page's own: the curved x of a printed paper, nothing like ×.
   */
  letter: {
    fontFamily: "'Times New Roman', Times, Georgia, serif", fontStyle: 'italic',
    fontSize: '1.15em', lineHeight: 1, padding: '0 0.04em',
  },
}
