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
// the end — or, where q is negative, the last |q| of the x pieces marked red,
// taken away. A dashed line marks where the left bar ends. On a true line both
// bars end there; on a line with a slip in it they do not, and that is the
// picture of the slip.
//
// A side with a negative number of x's cannot be a bar at all, so a line with
// one has no picture — which is section 4's reason for taking off the SMALLER
// x term.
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
 * x, or one piece that is x divided by a whole number; anything negative is
 * not a length.
 */
function undrawable(side: LinearSide): string | null {
  if (side.p < 0) return 'a negative number of x\'s'
  if (side.p > 0 && !whole(side.p) && !whole(1 / side.p)) return 'a part of x that is not a whole share'
  if (side.p === 0 && side.q <= 0) return 'a length of zero or less'
  return null
}

/** How long a side's bar is drawn, x pieces and all, before anything is taken away. */
const gross = (s: LinearSide, x: number) => s.p * x + Math.max(0, s.q)

/** The sides of a line, or null if it is not one equation. */
function sides(line: string, letter: string): [LinearSide, LinearSide] | null {
  const parts = line.split('=')
  if (parts.length !== 2) return null
  return [linearSide(parts[0], letter), linearSide(parts[1], letter)]
}

/**
 * Why a line has no picture, or null if it can be drawn. Said to the student
 * in place of the bars.
 */
export function barsMissing(line: string, letter: string): string | null {
  const s = sides(line, letter)
  if (!s) return 'not one equation'
  return undrawable(s[0]) ?? undrawable(s[1])
}

/**
 * The longest bar any of these lines draws, so a block's pictures share one
 * scale: a bar that grows when both sides are multiplied is seen to grow.
 */
export function barsLength(lines: readonly string[], letter: string, x: number): number {
  let most = 0
  for (const line of lines) {
    const s = sides(line, letter)
    if (!s || barsMissing(line, letter)) continue
    most = Math.max(most, gross(s[0], x), gross(s[1], x))
  }
  return most
}

/** The bars of one side, from the left edge, at `s` axis units a unit of the letter's value. */
function sideBar(side: LinearSide, x: number, y: number, s: number, letter: string): { bar: BarModel; labels: GridLabel[]; end: number } {
  const pieces: BarModel['pieces'][number][] = []
  const labels: GridLabel[] = []
  const mid = y + BAR_H / 2
  // The x pieces: whole ones, or one share of x.
  const share = side.p > 0 && !whole(side.p)
  const count = share ? 1 : Math.round(side.p)
  const each = share ? side.p * x : x
  for (let j = 0; j < count; j++) {
    pieces.push({ from: j * each * s, to: (j + 1) * each * s, fill: 'light', tone: UNKNOWN })
    // A label only where it fits: x pieces can be narrow when there are many.
    if (each * s >= 3) labels.push({ x: (j + 0.5) * each * s, y: mid, text: share ? `{${letter}/${Math.round(1 / side.p)}}` : letter, dy: 4 })
  }
  const xs = count * each * s
  let end = xs
  if (side.q > 0) {
    pieces.push({ from: xs, to: xs + side.q * s, fill: 'shaded', tone: NUMBER })
    if (side.q * s >= 2.5) labels.push({ x: xs + (side.q / 2) * s, y: mid, text: String(side.q), dy: 4 })
    end = xs + side.q * s
  } else if (side.q < 0) {
    // Taken away: the last |q| of the bar, marked, and the bar ends before it.
    const from = Math.max(0, xs + side.q * s)
    pieces.push({ from, to: xs, fill: 'shaded', tone: TAKEN })
    labels.push({ x: fitLabel((from + xs) / 2, `−${-side.q}`, AX), y: y + BAR_H, text: `−${-side.q}`, dy: -6 })
    end = from
  }
  return { bar: { y, height: BAR_H, pieces }, labels, end }
}

/**
 * The line as two bars, with the letter worth `x`, drawn so that `length`
 * units of value fill the width (barsLength). Null when the line has no
 * picture (barsMissing says why).
 */
export function equationBars(line: string, letter: string, x: number, length: number): RenderedGrid | null {
  const s2 = sides(line, letter)
  if (!s2 || barsMissing(line, letter) || length <= 0) return null
  const s = BAR_W / length
  const left = sideBar(s2[0], x, BAR_Y[0], s, letter)
  const right = sideBar(s2[1], x, BAR_Y[1], s, letter)
  const labels: GridLabel[] = [
    { x: fitLabel(left.end / 2, 'left side', AX), y: BAR_Y[0] + BAR_H, text: 'left side', dy: -6 },
    { x: fitLabel(right.end / 2, 'right side', AX), y: BAR_Y[1] + BAR_H, text: 'right side', dy: -6 },
    ...left.labels,
    ...right.labels,
  ]
  // Do they end together? The dashed line says, on every line; and a slip says so in words.
  const same = Math.abs(left.end - right.end) < 1e-6
  if (!same) {
    labels.push({ x: fitLabel(AX.max / 2, 'Not the same length — this line is not true', AX), y: BAR_Y[1], text: 'Not the same length — this line is not true', dy: 15 })
  }
  return barModelGrid({
    x: AX,
    y: AY,
    bars: [left.bar, right.bar],
    guides: [{ x: left.end, from: BAR_Y[1] - 1, to: BAR_Y[0] + BAR_H + 1 }],
    labels,
  })
}

/** Where each bar ends, in units of value: for a test of a line's picture. */
export function barEnds(line: string, letter: string, x: number): [number, number] | null {
  const s2 = sides(line, letter)
  if (!s2 || barsMissing(line, letter)) return null
  const end = (side: LinearSide) => side.p * x + side.q
  return [tidy(end(s2[0])), tidy(end(s2[1]))]
}
