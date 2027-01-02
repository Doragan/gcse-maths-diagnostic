import type { NamedWrong, TypeFractionAsk } from '../../data/investigations/types'
import type { TypedReply } from './typedExpression'

// ─────────────────────────────────────────────────────────────────────────────
// Marking a fraction typed into the fraction box (simplifying fractions,
// 2027-01-02). Every coded paper part on simplifying fractions takes a
// fraction for its answer, and most give a mark for an equal fraction that is
// not fully simplified, and the second mark only for the simplest form. The
// number box cannot tell those apart: it reads 3/4 as not a number, and read
// as 0.75 it would take 6/8 as well.
//
// The box is two boxes stacked over a fraction line, the top number
// (numerator) and the bottom number (denominator), so nobody types a /. The
// page holds the two as one string with a line break between them
// (`fractionBoxes`), which a text box can never contain. A reply also reads
// the fraction written out, 3/4, so a step's own named answers can be put
// through it as they are written.
//
// Whole numbers only, compared as whole numbers, never as decimals. Improper
// fractions are read as typed: 7/6 is 7/6.
//
// What a student might type, and what each one gets:
//   - a named wrong fraction, matched exactly as written (10/16 is not 5/8):
//     its own reply. Before anything else, so an author can name an equal
//     fraction with its own words;
//   - the answer: right;
//   - an equal fraction, not in its lowest terms, where the step wants the
//     simplest form: told it is the right size, not yet simplified, and that a
//     number bigger than 1 still goes into both — never which number. A try:
//     a paper gives the second mark only for the simplest form. Where the step
//     does not want the simplest form, it is right;
//   - any other fraction: the move;
//   - a box left empty, something that is not a whole number, a bottom number
//     of 0: told how to fill the boxes, and NOT counted as a try.
// None of these may give the answer away.
//
// markFraction is the marking alone, for any page (the adding fractions lesson
// uses it too); fractionReply is a worked-example step's reply built on it.
// ─────────────────────────────────────────────────────────────────────────────

/** What is in each box. */
export type FractionBoxes = { top: string; bottom: string }

/** The two boxes, held by the page as one string. */
export const fractionBoxes = (top: string, bottom: string): string => `${top}\n${bottom}`

/**
 * What was typed, as the two boxes: from the page's string, or from a fraction
 * written out, 3/4, as a step names its answers.
 */
export function splitFraction(typed: string): FractionBoxes {
  if (typed.includes('\n')) {
    const [top, bottom = ''] = typed.split('\n')
    return { top: top.trim(), bottom: bottom.trim() }
  }
  const slash = typed.indexOf('/')
  if (slash >= 0) return { top: typed.slice(0, slash).trim(), bottom: typed.slice(slash + 1).trim() }
  return { top: typed.trim(), bottom: '' }
}

/** A fraction as two whole numbers, the bottom one above 0. */
export type Fraction = { n: number; d: number }

/** A whole number as typed: figures only. */
const whole = (raw: string): number | null => (/^\d{1,9}$/.test(raw.trim()) ? Number(raw.trim()) : null)

/** The two boxes as a fraction, or null if either is empty, not a whole number, or the bottom is 0. */
export function readFraction(top: string, bottom: string): Fraction | null {
  const n = whole(top)
  const d = whole(bottom)
  return n === null || d === null || d === 0 ? null : { n, d }
}

/** A fraction written out, 3/4, as a step names it: null if it is not one. */
export const parseFraction = (written: string): Fraction | null => {
  const b = splitFraction(written)
  return readFraction(b.top, b.bottom)
}

/** The highest common factor of two whole numbers. */
export function hcf(a: number, b: number): number {
  let [x, y] = [Math.abs(a), Math.abs(b)]
  while (y) [x, y] = [y, x % y]
  return x
}

/** Whether a fraction is in its lowest terms: nothing but 1 goes into both numbers. */
export const lowestTerms = (f: Fraction): boolean => hcf(f.n, f.d) === 1

/** The same size: a/b = c/d exactly when a × d = c × b. */
export const sameSize = (a: Fraction, b: Fraction): boolean => a.n * b.d === b.n * a.d

/** The same numbers: 6/8 is not 3/4. */
export const sameAsWritten = (a: Fraction, b: Fraction): boolean => a.n === b.n && a.d === b.d

/** A fraction as the page writes it in its braces: 3/4 (shown stacked as {3/4}). */
export const fractionText = (f: Fraction): string => `${f.n}/${f.d}`

/** What the boxes were found to hold. */
export type FractionMark =
  /** A box empty, not a whole number, or a bottom number of 0: `why` says how to fill them. Not a try. */
  | { kind: 'unread'; why: string }
  | { kind: 'right' }
  /** A named wrong fraction, as written. */
  | { kind: 'named'; why: string; misconception: string }
  /** The right size, not in its lowest terms, where the simplest form is wanted. */
  | { kind: 'unsimplified'; typed: Fraction }
  | { kind: 'other'; typed: Fraction }

/**
 * Marks two boxes against the answer, written out: '3/4'. `wrong` is matched
 * exactly as written first; `simplest` (default true) takes only the answer's
 * own numbers as right, and calls an equal fraction unsimplified.
 */
export function markFraction(
  answer: string,
  typed: FractionBoxes,
  opts: { wrong?: readonly NamedWrong<string>[]; simplest?: boolean } = {},
): FractionMark {
  const top = typed.top.trim()
  const bottom = typed.bottom.trim()
  if (top === '') return { kind: 'unread', why: 'Type the top number (numerator) in the top box.' }
  if (bottom === '') return { kind: 'unread', why: 'Type the bottom number (denominator) in the bottom box.' }
  for (const box of [top, bottom]) {
    if (whole(box) === null) {
      return { kind: 'unread', why: `${box.replace(/-/g, '−')} can't be read as a whole number. Type a whole number in each box.` }
    }
  }
  const f = readFraction(top, bottom)
  if (!f) return { kind: 'unread', why: 'The bottom number can\'t be 0: nothing can be split into 0 equal parts.' }
  const named = (opts.wrong ?? []).find(w => { const r = parseFraction(w.value); return r !== null && sameAsWritten(r, f) })
  if (named) return { kind: 'named', why: named.why, misconception: named.misconception }
  const want = parseFraction(answer)
  if (!want) return { kind: 'other', typed: f }
  const simplest = opts.simplest ?? true
  if (sameAsWritten(f, want)) return { kind: 'right' }
  if (sameSize(f, want)) return simplest ? { kind: 'unsimplified', typed: f } : { kind: 'right' }
  return { kind: 'other', typed: f }
}

/**
 * The reply to an equal fraction not yet simplified: the right size, and a
 * number bigger than 1 still goes into both. Never which number, which is the
 * step the question is asking for.
 */
export const unsimplifiedWhy = (f: Fraction): string =>
  `{${fractionText(f)}} is the right size, but it isn't in its simplest form yet: a number bigger than 1 `
  + `still goes into both ${f.n} and ${f.d}.`

/** The reply to what was typed at a fraction step. Empty boxes are the caller's to refuse. */
export function fractionReply(ask: TypeFractionAsk, move: string, typed: string): TypedReply {
  const m = markFraction(ask.answer, splitFraction(typed), { wrong: ask.wrong, simplest: ask.simplest })
  switch (m.kind) {
    case 'unread': return { right: false, why: m.why, misconception: '', counted: false }
    case 'right': return { right: true, why: '', misconception: '', counted: true }
    case 'named': return { right: false, why: m.why, misconception: m.misconception, counted: true }
    case 'unsimplified':
      return { right: false, why: unsimplifiedWhy(m.typed), misconception: 'answer_not_in_requested_form', counted: true }
    case 'other': return { right: false, why: `${move}.`, misconception: '', counted: true }
  }
}
