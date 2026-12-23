import type { GridLabel, RenderedAxis, RenderedGrid } from '../questions/gridDraw'
import { colors } from '../styles'
import { animate, fadeIn, fitLabel } from './investigationFigures'

// ─────────────────────────────────────────────────────────────────────────────
// The indices investigation's three pictures (data/investigations/indices.ts),
// each a background of shapes in axis coordinates with its words as labels:
//
//   tileGrid        — n tiles laid into the biggest square they fill, the rest
//                     started on the next square, whose empty places are dashed
//   cubeGrid        — a cube of small cubes, built a layer at a time
//   hundredthsGrid  — a 1 by 1 square ruled in hundredths, with side × side
//                     shaded from its corner
//
// Each figure keeps one frame whatever its value, so a bigger try LOOKS bigger.
// ─────────────────────────────────────────────────────────────────────────────

const r4 = (v: number) => +v.toFixed(4)

/** A number as the figures write it: no float noise. */
export const num = (v: number) => String(+v.toFixed(4))

const frame = (w: number, h: number): { x: RenderedAxis; y: RenderedAxis } => ({
  x: { min: 0, max: w, step: 1, label: '' },
  y: { min: 0, max: h, step: 1, label: '' },
})

const figure = (axes: { x: RenderedAxis; y: RenderedAxis }, parts: string[], labels: GridLabel[]): RenderedGrid => ({
  mode: 'points',
  ...axes,
  background: parts.join(''),
  labels,
  showAxes: false,
  showGrid: false,
  elements: [],
  tolerance: 0.25,
})

// ─── Tiles laid in a square ──────────────────────────────────────────────────

/** The tile figure's frame: 12 wide, so a 10 by 10 square and its next row fit. */
export const TILE_FRAME = { w: 12, h: 13 } as const
/** The axes the tile figure is drawn on, for its stage. */
export const tileAxes = () => frame(TILE_FRAME.w, TILE_FRAME.h)
/** The most tiles the figure lays out. */
export const TILE_MAX = 100

/** The side of the biggest square n tiles fill, and how many are left over. */
export function tileSquare(n: number): { side: number; left: number } {
  const side = Math.floor(Math.sqrt(n) + 1e-9)
  return { side, left: n - side * side }
}

/** Seconds between one square of tiles and the next as the figure grows, and between leftover tiles. */
export const STEP = 0.35
const PLACE = 0.12

/** Whether n tiles make a square on their own. */
export const isSquare = (n: number) => n >= 1 && tileSquare(n).left === 0

/**
 * n tiles, laid into the biggest square they fill: the square grows from its
 * corner, a whole square at a time — 1 by 1, 2 by 2, 3 by 3 — as the decimal
 * square grows (review, 2026-12-21: not row by row). Any left over start the
 * next square, one bigger: along its top first, then down its
 * right-hand side, with the places still empty drawn dashed — how far short
 * the tiles fall is part of the picture.
 */
export function tileGrid(n: number): RenderedGrid {
  if (!Number.isInteger(n) || n < 1 || n > TILE_MAX) throw new Error(`tileGrid takes 1 to ${TILE_MAX} tiles, not ${n}`)
  const { w, h } = TILE_FRAME
  const axes = frame(w, h)
  const { side: k, left } = tileSquare(n)
  const outer = left > 0 ? k + 1 : k
  const x0 = (w - outer) / 2
  const y0 = 2
  const gap = 0.08
  const parts: string[] = []
  const labels: GridLabel[] = []

  /** The tile at column c, row r (from the bottom), filled or an empty dashed place. */
  const tile = (c: number, r: number, filled: boolean, at: number) => {
    const x = r4(x0 + c + gap)
    const y = r4(y0 + r + gap)
    const s = r4(1 - 2 * gap)
    parts.push(filled
      ? `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="0.08" fill="${colors.primary}" fill-opacity="0.3" `
        + `stroke="currentColor" stroke-width="0.04">${fadeIn(at)}</rect>`
      : `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="0.08" fill="none" stroke="currentColor" `
        + `stroke-width="0.035" stroke-opacity="0.45" stroke-dasharray="0.12 0.1">${fadeIn(at)}</rect>`)
  }

  // The square, from its bottom-left corner: the tiles of the j by j square in at step j - 1.
  // Slow enough to see each square form (review, 2026-12-21: 0.12 s a step was too quick).
  for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) tile(c, r, true, Math.max(c, r) * STEP)
  // The next square: the top row first, then the right-hand column from the top down.
  if (left > 0) {
    const places: [number, number][] = []
    for (let c = 0; c < k; c++) places.push([c, k])
    for (let r = k; r >= 0; r--) places.push([k, r])
    const after = k * STEP + 0.2
    places.forEach(([c, r], j) => tile(c, r, j < left, j < left ? after + j * PLACE : after + left * PLACE + 0.2))
  }

  const mid = x0 + outer / 2
  const shownAt = k * STEP + (left > 0 ? 0.6 + left * PLACE : 0.2)
  if (left === 0) {
    const text = `${k} along each side`
    labels.push({ x: fitLabel(x0 + k / 2, text, axes.x), y: y0, text, dy: 16, appear: r4(shownAt) })
    const total = `${k} × ${k} = ${n}`
    labels.push({ x: fitLabel(mid, total, axes.x), y: y0 + outer, text: total, dy: -10, appear: r4(shownAt) })
  } else {
    const missing = outer * outer - n
    const under = `${k} × ${k} = ${k * k}, and ${left} more`
    labels.push({ x: fitLabel(mid, under, axes.x), y: y0, text: under, dy: 16, appear: r4(shownAt) })
    const over = `${missing} short of ${outer} × ${outer}: not a square`
    labels.push({ x: fitLabel(mid, over, axes.x), y: y0 + outer, text: over, dy: -10, appear: r4(shownAt) })
  }
  return figure(axes, parts, labels)
}

// ─── A cube of small cubes ───────────────────────────────────────────────────

/** The cube figure's frame. */
export const CUBE_FRAME = { w: 11, h: 12 } as const
/** The biggest cube the figure draws. */
export const CUBE_MAX = 5
/** One small cube's edge, in axis units, and how far back a unit of depth goes. */
const EDGE = 1.25
const BACK = 0.5

/**
 * A cube of small cubes, side by side by side, drawn in layers from the bottom,
 * each fading in after the one below: the front face, the right-hand face and,
 * on the top layer, the top, every small cube ruled in.
 */
export function cubeGrid(side: number): RenderedGrid {
  if (!Number.isInteger(side) || side < 1 || side > CUBE_MAX) throw new Error(`cubeGrid takes a side of 1 to ${CUBE_MAX}, not ${side}`)
  const { w, h } = CUBE_FRAME
  const axes = frame(w, h)
  const s = side * EDGE
  const d = side * EDGE * BACK
  const x0 = (w - s - d) / 2
  const y0 = 1.6
  const parts: string[] = []
  const labels: GridLabel[] = []
  const ink = 'stroke="currentColor" stroke-width="0.045" stroke-linejoin="round"'
  const thin = 'stroke="currentColor" stroke-width="0.025" stroke-opacity="0.7"'
  const pt = (x: number, y: number) => `${r4(x)},${r4(y)}`
  const LAYER = 0.35
  // Each face over an opaque card-coloured one, so a layer hides the lines of the layer below it.
  const face = (points: string, tint: number) => `<polygon points="${points}" fill="${colors.card}" stroke="none"/>`
    + `<polygon points="${points}" fill="${colors.primary}" fill-opacity="${tint}" ${ink}/>`

  for (let layer = 0; layer < side; layer++) {
    const lo = y0 + layer * EDGE
    const hi = lo + EDGE
    const g: string[] = []
    // Front face of this layer, its small cubes ruled.
    g.push(face(`${pt(x0, lo)} ${pt(x0 + s, lo)} ${pt(x0 + s, hi)} ${pt(x0, hi)}`, 0.22))
    for (let c = 1; c < side; c++) g.push(`<line x1="${r4(x0 + c * EDGE)}" y1="${r4(lo)}" x2="${r4(x0 + c * EDGE)}" y2="${r4(hi)}" ${thin}/>`)
    // Right-hand face of this layer.
    g.push(face(`${pt(x0 + s, lo)} ${pt(x0 + s + d, lo + d)} ${pt(x0 + s + d, hi + d)} ${pt(x0 + s, hi)}`, 0.4))
    for (let c = 1; c < side; c++) {
      const bx = x0 + s + (c * EDGE * BACK)
      g.push(`<line x1="${r4(bx)}" y1="${r4(lo + c * EDGE * BACK)}" x2="${r4(bx)}" y2="${r4(hi + c * EDGE * BACK)}" ${thin}/>`)
    }
    // The top of this layer: covered by the next one, so it is the cube's top only at the last.
    g.push(face(`${pt(x0, hi)} ${pt(x0 + s, hi)} ${pt(x0 + s + d, hi + d)} ${pt(x0 + d, hi + d)}`, 0.1))
    for (let c = 1; c < side; c++) {
      g.push(`<line x1="${r4(x0 + c * EDGE)}" y1="${r4(hi)}" x2="${r4(x0 + c * EDGE + d)}" y2="${r4(hi + d)}" ${thin}/>`)
      const back = c * EDGE * BACK
      g.push(`<line x1="${r4(x0 + back)}" y1="${r4(hi + back)}" x2="${r4(x0 + s + back)}" y2="${r4(hi + back)}" ${thin}/>`)
    }
    parts.push(`<g opacity="1">${fadeIn(layer * LAYER)}${g.join('')}</g>`)
  }

  const shownAt = r4(side * LAYER + 0.1)
  const long = `${side} long`
  labels.push({ x: fitLabel(x0 + s / 2, long, axes.x), y: y0, text: long, dy: 16, appear: shownAt })
  labels.push({ x: r4(x0), y: r4(y0 + s / 2), text: `${side} tall`, dx: -8, turn: true, appear: shownAt })
  // No total: the figure is shown while the student is working the total out.
  const count = side === 1 ? '1 small cube' : `${side} layers of ${side} × ${side} small cubes`
  labels.push({ x: fitLabel(w / 2, count, axes.x), y: r4(y0 + s + d), text: count, dy: -10, appear: shownAt })
  return figure(axes, parts, labels)
}

// ─── A square ruled in hundredths ────────────────────────────────────────────

/** The hundredths figure's frame, and how many axis units one unit of length is. */
export const HUNDREDTHS_FRAME = { w: 12, h: 13.5 } as const
const UNIT = 5
/** The axes the hundredths figure is drawn on, for its stage. */
export const hundredthsAxes = () => frame(HUNDREDTHS_FRAME.w, HUNDREDTHS_FRAME.h)
/** The line over the picture that says what each small square of it is worth. */
export const SMALL_SQUARE = 'Each small square is 1/100'
/** The longest side the figure draws. */
export const HUNDREDTHS_MAX = 2

/**
 * A 1 by 1 square ruled into 100 small squares, on a faint grid of tenths out
 * to 2, with a square of side `side` shaded from its bottom-left corner. Below
 * 1 the shaded square is a corner of the 1 by 1; above it, it runs past.
 */
export function hundredthsGrid(side: number): RenderedGrid {
  const tenths = Math.round(side * 10)
  // Written so NaN fails each test, rather than passing them all.
  if (!(Math.abs(side * 10 - tenths) <= 1e-6 && tenths >= 1 && side <= HUNDREDTHS_MAX)) {
    throw new Error(`hundredthsGrid takes a side of 0.1 to ${HUNDREDTHS_MAX} in tenths, not ${side}`)
  }
  const { w, h } = HUNDREDTHS_FRAME
  const axes = frame(w, h)
  const x0 = (w - HUNDREDTHS_MAX * UNIT) / 2
  const y0 = 1.5
  const step = UNIT / 10
  const span = HUNDREDTHS_MAX * UNIT
  const parts: string[] = []
  const labels: GridLabel[] = []

  // The faint grid of tenths, out to 2 each way.
  for (let j = 0; j <= HUNDREDTHS_MAX * 10; j++) {
    const at = r4(j * step)
    parts.push(`<line x1="${r4(x0 + at)}" y1="${r4(y0)}" x2="${r4(x0 + at)}" y2="${r4(y0 + span)}" stroke="currentColor" `
      + 'stroke-width="0.02" stroke-opacity="0.18"/>')
    parts.push(`<line x1="${r4(x0)}" y1="${r4(y0 + at)}" x2="${r4(x0 + span)}" y2="${r4(y0 + at)}" stroke="currentColor" `
      + 'stroke-width="0.02" stroke-opacity="0.18"/>')
  }
  // The shaded square, growing out from the corner.
  const s = r4(tenths * step)
  const grow = (attr: string) => animate(attr, [[0, 0], [0.9, s]])
  parts.push(`<rect x="${r4(x0)}" y="${r4(y0)}" width="${s}" height="${s}" fill="${colors.primary}" fill-opacity="0.38" `
    + `stroke="currentColor" stroke-width="0.05">${grow('width')}${grow('height')}</rect>`)
  // The 1 by 1 square, drawn over the shading so its edge stays visible.
  parts.push(`<rect x="${r4(x0)}" y="${r4(y0)}" width="${UNIT}" height="${UNIT}" fill="none" stroke="currentColor" `
    + 'stroke-width="0.09"/>')

  const sq = tenths * tenths
  const sideText = num(tenths / 10)
  labels.push({ x: fitLabel(x0 + s / 2, sideText, axes.x), y: y0, text: sideText, dy: 16, appear: 0.9 })
  labels.push({ x: r4(x0 + UNIT), y: r4(y0 + UNIT), text: '1 by 1', dx: 4, dy: -6 })
  const area = `${sideText} × ${sideText} = ${sq} hundredths = ${num(sq / 100)}`
  labels.push({ x: fitLabel(w / 2, area, axes.x), y: r4(y0 + span), text: area, dy: -10, appear: 0.9 })
  // What one small square stands for, on the picture from the start (review, 2026-12-23).
  labels.push({ x: fitLabel(w / 2, SMALL_SQUARE, axes.x), y: r4(y0 + span), text: SMALL_SQUARE, dy: -30 })
  return figure(axes, parts, labels)
}
