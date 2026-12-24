import type { GridLabel, RenderedAxis, RenderedGrid } from '../questions/gridDraw'
import { labelExtent, CELL } from '../questions/gridSvg'
import { colors } from '../styles'

// ─────────────────────────────────────────────────────────────────────────────
// The two charts of the simple-charts stop (2026-12-23): a pictogram, with
// whole, half and quarter symbols and its key, and a bar chart whose scale
// numbers only some of its lines, as a printed one does.
//
// Both are RenderedGrids, so GridCanvas draws them and the bar chart can be the
// very one a student draws on. They are at most seven squares wide: on a 375px
// phone that keeps the scale's numbers about 11px.
// ─────────────────────────────────────────────────────────────────────────────

const NS = 'vector-effect="non-scaling-stroke"'
const INK = `stroke="currentColor" stroke-width="1.3" stroke-opacity="0.85" ${NS}`
const PLAIN = `fill="${colors.primary}" fill-opacity="0.16" ${INK}`
const MARKED = `fill="${colors.primary}" fill-opacity="0.45" ${INK}`

const n = (v: number) => +v.toFixed(4)

// ─── Pictogram ───────────────────────────────────────────────────────────────

/** A symbol's radius, in squares. */
const R = 0.4
/** The most symbols a row can hold, part symbols included. */
export const PICTOGRAM_COLS = 6

export type PictogramRow = {
  name: string
  /** The row's symbols, counted in quarters: 14 is 3 and a half. Null: not drawn yet, a question mark. */
  quarters: number | null
}

/** A symbol, or the first 1, 2 or 3 quarters of one, from its top round to the left. */
function symbol(cx: number, cy: number, quarters: number, attrs: string): string {
  if (quarters === 4) return `<circle data-symbol="4" cx="${n(cx)}" cy="${n(cy)}" r="${R}" ${attrs}/>`
  const end = Math.PI / 2 + (quarters * Math.PI) / 2
  const edge = (a: number) => `${n(cx + R * Math.cos(a))} ${n(cy + R * Math.sin(a))}`
  return `<path data-symbol="${quarters}" d="M ${n(cx)} ${n(cy)} L ${edge(Math.PI / 2)} A ${R} ${R} 0 ${quarters > 2 ? 1 : 0} 1 ${edge(end)} Z" ${attrs}/>`
}

/** Symbols in words, for a screen reader: 3, 1/2, 2 and 1/4. */
function symbolsSaid(quarters: number): string {
  const [whole, part] = [Math.floor(quarters / 4), quarters % 4]
  const partText = ['', '1/4', '1/2', '3/4'][part]
  if (!part) return `${whole} ${whole === 1 ? 'symbol' : 'symbols'}`
  return whole ? `${whole} and ${partText} symbols` : `${partText} of a symbol`
}

/**
 * A pictogram. `mark` shades one row, and writes what its whole symbols and
 * its part symbol are worth on them once the working has found that out.
 */
export function pictogram(opts: {
  /** What 1 symbol stands for: 8 and 'people'. */
  key: number
  things: string
  rows: readonly PictogramRow[]
  mark?: { row: number; whole?: boolean; part?: boolean }
}): RenderedGrid {
  const { key, things, rows, mark } = opts
  const x: RenderedAxis = { min: 0, max: PICTOGRAM_COLS, step: 1, label: '' }
  const y: RenderedAxis = { min: 0, max: rows.length, step: 1, label: '' }
  const parts: string[] = []
  const labels: GridLabel[] = []
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colors.border}" stroke-width="1" ${NS}/>`

  rows.forEach((row, k) => {
    const cy = rows.length - k - 0.5
    parts.push(line(-1.35, cy + 0.5, PICTOGRAM_COLS, cy + 0.5))
    labels.push({ x: -0.7, y: cy, text: row.name, dy: 4 })
    if (row.quarters === null) {
      labels.push({ x: 0.5, y: cy, text: '?', dy: 4 })
      return
    }
    const on = mark?.row === k
    const whole = Math.floor(row.quarters / 4)
    const part = row.quarters % 4
    for (let s = 0; s < whole; s++) {
      parts.push(symbol(s + 0.5, cy, 4, on ? MARKED : PLAIN))
      if (on && mark.whole) labels.push({ x: s + 0.5, y: cy, text: String(key), dy: 4 })
    }
    if (part) {
      parts.push(symbol(whole + 0.5, cy, part, on ? MARKED : PLAIN))
      // Beside the part symbol, not on it: a quarter has no room for a number.
      if (on && mark.part) labels.push({ x: whole + 0.5 + (part === 2 ? 0.25 : 0.3), y: cy, text: String((key * part) / 4), dy: 4 })
    }
  })
  parts.push(line(-1.35, 0, PICTOGRAM_COLS, 0), line(0, 0, 0, rows.length))

  // The key, in a box under the rows: a whole symbol and what it stands for.
  const text = `= ${key} ${things}`
  const wide = labelExtent(text).width / CELL
  parts.push(
    `<rect x="-1.35" y="-1.1" width="${n(wide + 2.75)}" height="0.98" fill="none" stroke="${colors.textHint}" stroke-width="1" ${NS}/>`,
    symbol(0.5, -0.61, 4, PLAIN),
  )
  labels.push({ x: -0.7, y: -0.61, text: 'Key:', dy: 4 }, { x: n(1.1 + wide / 2), y: -0.61, text, dy: 4 })

  return {
    mode: 'points', x, y, background: parts.join(''), labels, showAxes: false, showGrid: false, elements: [], tolerance: 0, fitted: true,
    alt: `Pictogram. Key: 1 symbol is ${key} ${things}. `
      + rows.map(r => `${r.name}: ${r.quarters === null ? 'not drawn yet' : symbolsSaid(r.quarters)}.`).join(' '),
  }
}

// ─── Bar chart ───────────────────────────────────────────────────────────────

/** Squares up the side of every bar chart. */
export const CHART_SQUARES = 8
const BAR_WIDTH = 0.7

export type ChartScale = {
  /** What 1 square up the side is worth. */
  unit: number
  /** Squares between one number on the scale and the next. */
  every: number
}

export type ChartBar = {
  name: string
  /** Its height in squares. Null: the bar is missing. */
  squares: number | null
}

/** The left edge of bar k's column: one empty column stands before the first. */
export const barSlot = (k: number) => k + 1

/**
 * A bar chart. `square` shades one square of the scale with what it is worth;
 * `mark` shades bars, and writes each one's value above it.
 */
export function barChart(opts: {
  scale: ChartScale
  bars: readonly ChartBar[]
  /** The side's title: 'Ice creams sold'. */
  counts: string
  square?: boolean
  mark?: readonly number[]
}): RenderedGrid {
  const { scale: { unit, every }, bars, counts, mark = [] } = opts
  const x: RenderedAxis = { min: 0, max: bars.length + 2, step: 1, label: '', categories: ['', ...bars.map(b => b.name), ''] }
  const y: RenderedAxis = { min: 0, max: CHART_SQUARES * unit, step: unit, label: '', labelEvery: every }
  const parts: string[] = []
  // The side's title, up the page. A label rather than the axis's own, which sits hard against the figure's edge.
  const labels: GridLabel[] = [{ x: 0, y: (CHART_SQUARES * unit) / 2, text: counts, dx: -28, turn: true }]
  if (opts.square) {
    parts.push(`<rect data-square="1" x="0" y="0" width="1" height="${unit}" ${MARKED}/>`)
    labels.push({ x: 0.5, y: unit / 2, text: String(unit), dy: 4 })
  }
  bars.forEach((b, k) => {
    if (b.squares === null) return
    const on = mark.includes(k)
    parts.push(`<rect data-bar="${k}" x="${n(barSlot(k) + (1 - BAR_WIDTH) / 2)}" y="0" width="${BAR_WIDTH}" height="${b.squares * unit}" ${on ? MARKED : PLAIN}/>`)
    if (on) labels.push({ x: barSlot(k) + 0.5, y: b.squares * unit, text: String(b.squares * unit), dy: -4 })
  })
  const numbers = Array.from({ length: Math.floor(CHART_SQUARES / every) + 1 }, (_, k) => k * every * unit)
  return {
    mode: 'points', x, y, background: parts.join(''), labels, elements: [], tolerance: 0, fitted: true,
    alt: `Bar chart. The scale up the side, ${counts.toLowerCase()}, is numbered ${numbers.join(', ')}, with ${every} squares from each `
      + `number to the next. ${bars.map(b => `${b.name}: ${b.squares === null ? 'no bar yet' : `${b.squares} ${b.squares === 1 ? 'square' : 'squares'} high`}.`).join(' ')}`,
  }
}

/** The same chart, ready for its missing bar to be drawn up to `height`: marked by checkGridDraw, never a second checker. */
export function barToDraw(chart: RenderedGrid, bar: number, height: number): RenderedGrid {
  return { ...chart, mode: 'bars', barWidth: BAR_WIDTH, elements: [{ x: barSlot(bar), y: height, marks: 1 }] }
}
