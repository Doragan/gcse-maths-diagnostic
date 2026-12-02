import type { GridLabel, RenderedAxis, RenderedGrid } from '../questions/gridDraw'
import { barModelGrid, fitLabel } from './investigationFigures'
import type { BarModel } from './investigationFigures'
import { evaluateSide } from './equationLines'
import { colors } from '../styles'

// ─────────────────────────────────────────────────────────────────────────────
// Any line of working, drawn as two bars — the solving-equations investigation
// in pictures, in every section (review, 2026-12-01).
//
// Each side of a line like "4x − 7 = 25" is read as (p lots of x) + q and
// drawn with the TRUE value of x: p blue x pieces, then q as an amber piece on
// the end. A dashed line marks where the top bar ends. On a true line both
// bars end there; on a line with a slip in it they do not, and that is the
// picture of the slip.
//
// Negatives are drawn in section 1's picture of taking away — a red dashed
// outline is an amount taken off (review, 2026-12-01):
//   4x − 7    four x pieces, the last 7 of them dashed: taken off;
//   −3x + 22  a bar of 22, its last three x's dashed: taken off;
//   −18, −3x  all taken off: a side below zero, drawn wholly dashed, which
//             only matches another side below zero by the same amount.
// So Beth's method in section 4 has pictures too — and they show why taking
// off the SMALLER x term is easier: hers are mostly dashed.
// ─────────────────────────────────────────────────────────────────────────────

const AX: RenderedAxis = { min: 0, max: 72, step: 6, label: '' }
const AY: RenderedAxis = { min: 0, max: 30, step: 6, label: '' }
const BAR_W = 60
const BAR_H = 5
const BAR_Y = [20, 7] as const

/** The colours section 1 uses for the kinds of piece. */
const UNKNOWN = colors.primary
const NUMBER = colors.warning
const TAKEN = colors.danger

/** One side of a line: p lots of the letter, plus q. */
export type LinearSide = { p: number; q: number }

const tidy = (v: number) => Math.round(v * 1e9) / 1e9
/** Whole, allowing for float noise: 1 ÷ 0.333333333 is 3. */
const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-6

/** A side of a line read as p lots of the letter, plus q. */
export function linearSide(text: string, letter: string): LinearSide {
  const q = evaluateSide(text, letter, 0)
  const raw = evaluateSide(text, letter, 1) - q
  // Snapped to exactly what it is — a whole number, or one share of x — so
  // the bars of a true line end together exactly: 1/3 rounded to 0.333333333
  // left x/3 + 4 a hair short of 9.
  const p = Math.abs(raw - Math.round(raw)) < 1e-6 ? Math.round(raw)
    : raw !== 0 && Math.abs(1 / raw - Math.round(1 / raw)) < 1e-6 ? 1 / Math.round(1 / raw)
      : tidy(raw)
  return { p, q: tidy(q) }
}

/**
 * Why a side cannot be drawn as a bar, or null when it can. Whole numbers of
 * x (either sign), or one piece that is x divided by a whole number.
 *
 * Negatives ARE drawn now (review, 2026-12-01), in section 1's picture of
 * taking away: a red dashed outline is an amount taken off. −3x + 22 is a bar
 * of 22 with three x's taken off its end; −18, or −3x, is all taken off — a
 * side below zero, drawn wholly dashed. With `x`, a side that is part number
 * and part taken away but comes to zero or less still has no picture: taking
 * off more than is there is no length to draw.
 */
function undrawable(side: LinearSide, x?: number): string | null {
  if (side.p !== 0 && !whole(side.p) && !whole(1 / side.p)) return 'a part of x that is not a whole share'
  if (side.p < 0 && !whole(side.p)) return 'a negative share of x'
  if (side.p === 0 && side.q === 0) return 'nothing on it'
  if (x !== undefined && mixed(side) && side.p * x + side.q <= 0) return 'more taken off than is there'
  return null
}

/** Part there and part taken away: x's and a number of opposite signs. */
const mixed = (s: LinearSide) => (s.p > 0 && s.q < 0) || (s.p < 0 && s.q > 0)
/** Wholly below zero: nothing on the bar but what is taken away. */
const below = (s: LinearSide) => s.p <= 0 && s.q <= 0

/** How long a side's bar is drawn, solid and dashed together. */
function gross(s: LinearSide, x: number): number {
  if (below(s)) return -s.p * x - s.q
  if (s.p < 0) return s.q
  return s.p * x + Math.max(0, s.q)
}

/** The sides of a line, or null if it is not one equation. */
function sides(line: string, letter: string): [LinearSide, LinearSide] | null {
  const parts = line.split('=')
  if (parts.length !== 2) return null
  return [linearSide(parts[0], letter), linearSide(parts[1], letter)]
}

/**
 * Why a line has no picture, or null if it can be drawn. Said to the student
 * in place of the bars. With the letter's value, a side that takes off more
 * than it has is caught too.
 */
export function barsMissing(line: string, letter: string, x?: number): string | null {
  const s = sides(line, letter)
  if (!s) return 'not one equation'
  return undrawable(s[0], x) ?? undrawable(s[1], x)
}

/**
 * The longest bar any of these lines draws, so a block's pictures share one
 * scale: a bar that grows when both sides are multiplied is seen to grow.
 */
export function barsLength(lines: readonly string[], letter: string, x: number): number {
  let most = 0
  for (const line of lines) {
    const s = sides(line, letter)
    if (!s || barsMissing(line, letter, x)) continue
    most = Math.max(most, gross(s[0], x), gross(s[1], x))
  }
  return most
}

type SideDrawing = {
  bar: BarModel
  labels: GridLabel[]
  /** Where the solid bar ends — or, for a side below zero, where its dashed one does. */
  end: number
  /** Whether the side is below zero. */
  below: boolean
  /** What the side is, said over it after "left side:", where the pieces cannot say it themselves. */
  head?: string
  /** Anything drawn with the side besides its bar: the bracket under a part-taken-off bar. */
  extra?: BarModel[]
}

/** The bars of one side, from the left edge, at `s` axis units a unit of the letter's value. */
function sideBar(side: LinearSide, x: number, y: number, s: number, letter: string): SideDrawing {
  const pieces: BarModel['pieces'][number][] = []
  const labels: GridLabel[] = []
  const mid = y + BAR_H / 2
  /** A label inside a piece, where it fits. */
  const inside = (from: number, to: number, text: string, room = 3) => {
    if (to - from >= room) labels.push({ x: (from + to) / 2, y: mid, text, dy: 4 })
  }
  /** What is taken off, named over the dashed part. */
  const over = (from: number, to: number, text: string) =>
    labels.push({ x: fitLabel((from + to) / 2, text, AX), y: y + BAR_H, text, dy: -6 })
  const taken = (from: number, to: number) => pieces.push({ from, to, fill: 'removed', tone: TAKEN })
  const xw = x * s

  if (below(side)) {
    // Below zero: every piece taken off, dashed — the x's, then the number.
    const n = Math.round(-side.p)
    for (let j = 0; j < n; j++) {
      taken(j * xw, (j + 1) * xw)
      inside(j * xw, (j + 1) * xw, letter)
    }
    const at = n * xw
    if (side.q < 0) {
      taken(at, at - side.q * s)
      inside(at, at - side.q * s, String(-side.q), 2.5)
    }
    const end = at - Math.min(0, side.q) * s
    over(0, end, `${termText(side, letter)}: below zero`)
    return { bar: { y, height: BAR_H, pieces }, labels, end, below: true }
  }

  if (side.p < 0) {
    // A number with x's taken off its end: −3x + 22 is 22, less three x's.
    const keep = side.q * s + side.p * xw
    pieces.push({ from: 0, to: keep, fill: 'shaded', tone: NUMBER })
    const n = Math.round(-side.p)
    for (let j = 0; j < n; j++) {
      taken(keep + j * xw, keep + (j + 1) * xw)
      inside(keep + j * xw, keep + (j + 1) * xw, letter)
    }
    // Named over the bar, not inside it: a 22 centred on the whole sat on top
    // of the dashed x's and read "x22" (seen live, 2026-12-02). And its total
    // underneath, on a bracket the length of the whole bar — solid and taken
    // off alike — so 22 is seen as all of it (review, 2026-12-02).
    const whole = side.q * s
    const bracketY = y - 1.6
    labels.push({ x: whole / 2, y: bracketY, text: String(side.q), dy: 12 })
    return {
      bar: { y, height: BAR_H, pieces }, labels, end: keep, below: false,
      head: `${side.q}, with ${xsText(-side.p, letter)} taken off`,
      extra: [{ y: bracketY, height: 0.6, pieces: [{ from: 0, to: whole, fill: 'empty' }] }],
    }
  }

  // The x pieces: whole ones, or one share of x.
  const share = side.p > 0 && !whole(side.p)
  const count = share ? 1 : Math.round(side.p)
  const each = share ? side.p * x : x
  const xs = count * each * s
  // Where the bar ends: past the x's by the number, or short of them by it.
  const cut = side.q < 0 ? Math.max(0, xs + side.q * s) : xs
  for (let j = 0; j < count; j++) {
    const lo = j * each * s
    const hi = (j + 1) * each * s
    // What is left of each x piece is solid; what is taken off it, dashed —
    // one outline per x piece, as section 1 marks taking off too much.
    if (lo < cut - 1e-9) pieces.push({ from: lo, to: Math.min(hi, cut), fill: 'light', tone: UNKNOWN })
    if (hi > cut + 1e-9) taken(Math.max(lo, cut), hi)
    // A label only on a whole piece, and only where it fits.
    if (hi <= cut + 1e-9) inside(lo, hi, share ? `{${letter}/${Math.round(1 / side.p)}}` : letter)
  }
  let end = cut
  if (side.q > 0) {
    pieces.push({ from: xs, to: xs + side.q * s, fill: 'shaded', tone: NUMBER })
    inside(xs, xs + side.q * s, String(side.q), 2.5)
    end = xs + side.q * s
  }
  // What is taken off said in the heading, as −3x + 22's is: a "−1" of its own
  // over the dashed part sat on top of "left side" over a short bar (x/6 − 1;
  // found by the label test, 2026-12-02).
  const head = side.q < 0
    ? `${share ? `{${letter}/${Math.round(1 / side.p)}}` : xsText(count, letter)}, with ${-side.q} taken off`
    : undefined
  return { bar: { y, height: BAR_H, pieces }, labels, end, below: false, ...(head ? { head } : {}) }
}

/** An x term as text: x, 3x. */
const xsText = (k: number, letter: string) => (k === 1 ? letter : `${k}${letter}`)
/** A side below zero as text: −3x, −18, −3x − 4. */
function termText(side: LinearSide, letter: string): string {
  const parts = [
    ...(side.p ? [`−${xsText(-side.p, letter)}`] : []),
    ...(side.q ? [`${side.p ? ' − ' : '−'}${-side.q}`] : []),
  ]
  return parts.join('')
}

/**
 * The line as two bars, with the letter worth `x`, drawn so that `length`
 * units of value fill the width (barsLength). Null when the line has no
 * picture (barsMissing says why).
 */
export function equationBars(line: string, letter: string, x: number, length: number): RenderedGrid | null {
  const s2 = sides(line, letter)
  if (!s2 || barsMissing(line, letter, x) || length <= 0) return null
  const s = BAR_W / length
  const left = sideBar(s2[0], x, BAR_Y[0], s, letter)
  const right = sideBar(s2[1], x, BAR_Y[1], s, letter)
  /** A side's name over its bar — centred on the whole bar when it says what the bar is. */
  const name = (d: SideDrawing, which: string, y: number): GridLabel[] => {
    if (d.below) return [] // A side below zero names itself over its bar instead.
    const text = d.head ? `${which}: ${d.head}` : which
    const across = d.head ? Math.max(...d.bar.pieces.map(p => p.to)) : d.end
    return [{ x: fitLabel(across / 2, text, AX), y: y + BAR_H, text, dy: -6 }]
  }
  const labels: GridLabel[] = [
    ...name(left, 'left side', BAR_Y[0]),
    ...name(right, 'right side', BAR_Y[1]),
    ...left.labels,
    ...right.labels,
  ]
  // Do they end together — and on the same side of zero? The dashed line says,
  // on every line; and a slip says so in words.
  const same = left.below === right.below && Math.abs(left.end - right.end) < 1e-6
  if (!same) {
    labels.push({ x: fitLabel(AX.max / 2, 'Not the same length — this line is not true', AX), y: BAR_Y[1], text: 'Not the same length — this line is not true', dy: 15 })
  } else if (left.below) {
    const words = 'Both sides below zero, by the same amount'
    labels.push({ x: fitLabel(AX.max / 2, words, AX), y: BAR_Y[1], text: words, dy: 15 })
  }
  return barModelGrid({
    x: AX,
    y: AY,
    bars: [left.bar, right.bar, ...(left.extra ?? []), ...(right.extra ?? [])],
    guides: [{ x: left.end, from: BAR_Y[1] - 1, to: BAR_Y[0] + BAR_H + 1 }],
    labels,
  })
}


/** Where each bar ends, in units of value: for a test of a line's picture. */
export function barEnds(line: string, letter: string, x: number): [number, number] | null {
  const s2 = sides(line, letter)
  if (!s2 || barsMissing(line, letter, x)) return null
  const end = (side: LinearSide) => side.p * x + side.q
  return [tidy(end(s2[0])), tidy(end(s2[1]))]
}
