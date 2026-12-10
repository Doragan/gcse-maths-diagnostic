import type { RenderedGrid, RenderedAxis, GridLabel } from '../questions/gridDraw'
import { CELL, PAD, labelExtent } from '../questions/gridSvg'
import { colors } from '../styles'
import { fadeIn, fmt } from './investigationFigures'

// ─────────────────────────────────────────────────────────────────────────────
// The area model: a rectangle cut into a grid of smaller rectangles.
//
// One picture behind four skills — the area of a rectangle or a compound
// shape, the grid method for multiplying (23 × 14), expanding double brackets
// and factorising a quadratic (and so algebraic fractions). The terms of one
// factor run along the top, one per column; the other's down the left, one per
// row; each region holds the product of its column and its row, and the whole
// is the sum of the regions.
//
// Like the bar model it is a RenderedGrid on plain paper: shapes in
// `background`, words in `labels`, so it rides the same canvas, harness and
// layering as every other investigation figure.
//
// Two ways to size it:
//
//   proportional  every length to scale, one scale both ways — a 23 × 14
//                 rectangle IS 23 by 14. For numbers, and for areas.
//   schematic     not to scale, because x has no length. Each term gets a
//                 weight (a letter term 3, a number 2, unless told otherwise)
//                 and any region too small for its words is widened. For
//                 algebra — and for numbers whose parts are too unequal to
//                 draw to scale (234 × 156's 4 would be a sliver).
//
// Both use one scale across and down, so the x along the top and the x down
// the side come out the same length: they are the same x.
// ─────────────────────────────────────────────────────────────────────────────

/** One term along an edge: a column's along the top, or a row's down the left. */
export type AreaTerm = {
  /** What is written on the edge: 'x', '3', '2x', '−4', '{1/2}'. */
  text: string
  /**
   * The term's length, in any units — only the ratios matter. Proportional
   * mode reads it from `text` when it is a plain number ('20', '−4'), and needs
   * it otherwise; schematic mode gives a letter term 3 and anything else 2.
   */
  size?: number
  /** Draw the edge blank: the side length is what the student is asked for. */
  hidden?: boolean
  /** Seconds after the figure appears that the edge label fades in. */
  appear?: number
}

/** How a region is drawn. Each is named by its label, never by colour alone. */
export type AreaFill = 'empty' | 'light' | 'shaded'

/** One region: the product of its column's term and its row's. */
export type AreaRegion = {
  /**
   * What is written in it. Omitted: the product of its column and row, when
   * both are simple terms ('3' × '2x' → '6x', 'x' × '−4' → '−4x'); blank when
   * they are not. Give it for anything else — a fraction, or a region the
   * lesson labels in its own words.
   */
  text?: string
  /** Leave the region's label blank: its product is what the student is asked for. */
  hidden?: boolean
  /**
   * Its colour, so like terms read as one family: the 3x and the 2x of
   * (x + 3)(x + 2) in the same tone. Implies a light fill when `fill` is not
   * given. Never the only difference — every region still carries its label.
   */
  tone?: string
  /** Default 'empty', or 'light' when it has a tone. 'shaded' for the region being talked about. */
  fill?: AreaFill
  /** Seconds after the figure appears that the region (its fill and its label) fades in. */
  appear?: number
  /** Seconds after the figure appears that its label fades in, when later than the region itself. */
  labelAppear?: number
}

export type AreaModel = {
  /** The terms along the top, left to right: one column each. */
  cols: readonly AreaTerm[]
  /** The terms down the left, top to bottom: one row each. */
  rows: readonly AreaTerm[]
  /** Region by region, `regions[row][col]`. Missing ones take the defaults. */
  regions?: readonly (readonly (AreaRegion | undefined)[] | undefined)[]
  scale: 'proportional' | 'schematic'
  /**
   * The most room the rectangle may take, in squares (28 viewBox units each).
   * Default 10 across and 7 down: wide enough to read, narrow enough that the
   * page never shrinks the figure — words and all — to fit.
   */
  fit?: { width: number; height: number }
  /**
   * Bring the regions in one at a time, row by row or column by column:
   * each fades in, with its product, `every` seconds after the one before,
   * starting at `start`. A region's own `appear` wins.
   */
  reveal?: { start?: number; every?: number; by?: 'row' | 'column' }
  /** More words on the figure, at axis coordinates — anything the lesson adds. */
  labels?: readonly GridLabel[]
}

/** Where everything is, in axis units (squares; y up). */
export type AreaLayout = {
  /** Column edges, left to right: cols.length + 1 of them. */
  xs: number[]
  /** Row edges, TOP to bottom (so decreasing): rows.length + 1 of them. */
  ys: number[]
  x: RenderedAxis
  y: RenderedAxis
}

// ─── Multiplying terms ───────────────────────────────────────────────────────

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const fromSuperscript = (s: string) => Number([...s].map(c => SUPERSCRIPT.indexOf(c)).join(''))
const toSuperscript = (n: number) => (n === 1 ? '' : [...String(n)].map(d => SUPERSCRIPT[+d]).join(''))

type Monomial = { coef: number; letters: Map<string, number> }

/** '−3x²' → { coef: −3, letters: x → 2 }. Null for anything else: a fraction, a bracket, a sum. */
function parseTerm(text: string): Monomial | null {
  const m = /^([+\-−]?)\s*(\d+(?:\.\d+)?)?((?:[a-zA-Z](?:[⁰¹²³⁴⁵⁶⁷⁸⁹]+|\^\d+)?)*)$/.exec(text.trim())
  if (!m || (!m[2] && !m[3])) return null
  const coef = (m[1] === '-' || m[1] === '−' ? -1 : 1) * (m[2] ? Number(m[2]) : 1)
  const letters = new Map<string, number>()
  for (const l of m[3].matchAll(/([a-zA-Z])([⁰¹²³⁴⁵⁶⁷⁸⁹]+|\^\d+)?/g)) {
    const p = !l[2] ? 1 : l[2][0] === '^' ? Number(l[2].slice(1)) : fromSuperscript(l[2])
    letters.set(l[1], (letters.get(l[1]) ?? 0) + p)
  }
  return { coef, letters }
}

/**
 * The product of two simple terms, written the way the papers write it:
 * 'x' × 'x' → 'x²', '3' × '2x' → '6x', 'x' × '−4' → '−4x', '−3' × '−4' →
 * '12'. Null when either is not a single term with a whole or decimal
 * coefficient — those regions the author labels.
 */
export function termProduct(a: string, b: string): string | null {
  const p = parseTerm(a)
  const q = parseTerm(b)
  if (!p || !q) return null
  const coef = +(p.coef * q.coef).toFixed(10)
  if (coef === 0) return '0'
  const letters = new Map(p.letters)
  for (const [l, n] of q.letters) letters.set(l, (letters.get(l) ?? 0) + n)
  const body = [...letters].filter(([, n]) => n !== 0).sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([l, n]) => l + toSuperscript(n)).join('')
  if (!body) return fmt(coef)
  return (coef === 1 ? '' : coef === -1 ? '−' : fmt(coef)) + body
}

// ─── Layout ──────────────────────────────────────────────────────────────────

/** Room around a region's label, in viewBox units: a label touching its lines reads as crammed. */
const ROOM_X = 10
const ROOM_Y = 8
/** Gap between an edge label and the edge it names, in viewBox units. */
const EDGE_GAP = 6

const labelHeight = (text: string) => {
  const e = labelExtent(text)
  return e.above + e.below
}

/** The term's length: given, read off a plain number, or a schematic weight. */
function termSize(t: AreaTerm, scale: AreaModel['scale']): number {
  if (t.size !== undefined) {
    if (!(t.size > 0)) throw new Error(`area model: "${t.text}" has size ${t.size}; a length must be positive`)
    return t.size
  }
  if (scale === 'schematic') return /[a-zA-Z]/.test(t.text) ? 3 : 2
  const n = Number(t.text.trim().replace('−', '-'))
  if (!Number.isFinite(n) || n === 0) {
    throw new Error(`area model: "${t.text}" has no length to draw to scale; give it a size, or draw it schematic`)
  }
  return Math.abs(n)
}

const regionOf = (m: AreaModel, r: number, c: number): AreaRegion => m.regions?.[r]?.[c] ?? {}

/** What a region says, or '' for a blank one. */
export function regionText(m: AreaModel, r: number, c: number): string {
  const region = regionOf(m, r, c)
  if (region.hidden) return ''
  return region.text ?? termProduct(m.cols[c].text, m.rows[r].text) ?? ''
}

const edgeText = (t: AreaTerm) => (t.hidden ? '' : t.text)

/**
 * Where every edge falls, in squares. Exported so a lesson can place its own
 * words against the regions, and so the tests can check the regions tile the
 * rectangle.
 */
export function areaModelLayout(m: AreaModel): AreaLayout {
  if (!m.cols.length || !m.rows.length) throw new Error('area model: needs at least one column and one row')
  const fit = m.fit ?? { width: 10, height: 7 }
  const colSize = m.cols.map(t => termSize(t, m.scale))
  const rowSize = m.rows.map(t => termSize(t, m.scale))
  // ONE scale across and down: x along the top is the same length as x down the side.
  const unit = Math.min(fit.width / sum(colSize), fit.height / sum(rowSize))
  let widths = colSize.map(s => s * unit)
  let heights = rowSize.map(s => s * unit)

  // What each column and row must hold, in squares.
  const needW = m.cols.map((t, c) => Math.max(
    labelExtent(edgeText(t)).width + EDGE_GAP,
    ...m.rows.map((_, r) => labelExtent(regionText(m, r, c)).width + ROOM_X),
  ) / CELL)
  const needH = m.rows.map((t, r) => Math.max(
    labelHeight(edgeText(t)) + 2,
    ...m.cols.map((_, c) => (regionText(m, r, c) ? labelHeight(regionText(m, r, c)) + ROOM_Y : 0)),
  ) / CELL)

  if (m.scale === 'schematic') {
    // Not to scale anyway, so a region too small for its words is widened.
    widths = widths.map((w, c) => Math.max(w, needW[c]))
    heights = heights.map((h, r) => Math.max(h, needH[r]))
  } else {
    // To scale means to scale: a region too small for its words is the
    // author's to fix, not something to quietly stretch.
    const tight: string[] = []
    widths.forEach((w, c) => { if (w < needW[c] - 1e-9) tight.push(`column "${m.cols[c].text}"`) })
    heights.forEach((h, r) => { if (h < needH[r] - 1e-9) tight.push(`row "${m.rows[r].text}"`) })
    if (tight.length) {
      throw new Error(`area model: ${tight.join(', ')} too narrow for its words at this size; `
        + 'make `fit` bigger, or draw it schematic')
    }
  }

  // Room for the row labels, beyond the canvas's own left padding.
  const rowLabelW = Math.max(0, ...m.rows.map(t => labelExtent(edgeText(t)).width)) + EDGE_GAP + 4
  const left = Math.max(0, Math.ceil((rowLabelW - PAD.left) / CELL))
  // And above, for the column labels.
  const colLabelH = Math.max(0, ...m.cols.map(t => (edgeText(t) ? labelHeight(edgeText(t)) : 0))) + EDGE_GAP + 2
  const top = Math.max(0, Math.ceil((colLabelH - PAD.top) / CELL))

  const w = sum(widths)
  const h = sum(heights)
  const xs = [left]
  for (const cw of widths) xs.push(xs[xs.length - 1] + cw)
  const yTop = Math.ceil(h) // the rectangle's top edge; any slack goes underneath
  const ys = [yTop]
  for (const rh of heights) ys.push(ys[ys.length - 1] - rh)
  return {
    xs,
    ys,
    x: { min: 0, max: Math.ceil(left + w - 1e-9), step: 1, label: '' },
    y: { min: 0, max: yTop + top, step: 1, label: '' },
  }
}

const sum = (xs: readonly number[]) => xs.reduce((s, v) => s + v, 0)
const r4 = (n: number) => +n.toFixed(4)

// ─── The figure ──────────────────────────────────────────────────────────────

export function areaModelGrid(m: AreaModel): RenderedGrid {
  // Edges rounded ONCE, so neighbouring regions share an edge exactly rather
  // than each rounding its own width — no hairline gaps between fills.
  const layout = areaModelLayout(m)
  const { x, y } = layout
  const xs = layout.xs.map(r4)
  const ys = layout.ys.map(r4)
  /** viewBox units → axis units (the steps are 1 square), so strokes match the bar model's. */
  const u = (vb: number) => r4(vb / CELL)

  // When each region arrives: its own `appear`, or its turn in the reveal.
  const order: [number, number][] = []
  if (m.reveal?.by === 'column') {
    m.cols.forEach((_, c) => m.rows.forEach((_, r) => order.push([r, c])))
  } else {
    m.rows.forEach((_, r) => m.cols.forEach((_, c) => order.push([r, c])))
  }
  const arrives = new Map<string, number>()
  if (m.reveal) {
    const start = m.reveal.start ?? 0.4
    const every = m.reveal.every ?? 0.7
    order.forEach(([r, c], i) => arrives.set(`${r},${c}`, start + i * every))
  }
  const appearOf = (r: number, c: number) => regionOf(m, r, c).appear ?? arrives.get(`${r},${c}`)

  const parts: string[] = []
  const labels: GridLabel[] = []

  // Fills first, so the lines go over their edges.
  m.rows.forEach((_, r) => m.cols.forEach((_, c) => {
    const region = regionOf(m, r, c)
    const fill = region.fill ?? (region.tone ? 'light' : 'empty')
    if (fill === 'empty') return
    const at = appearOf(r, c)
    const open = `<rect x="${r4(xs[c])}" y="${r4(ys[r + 1])}" width="${r4(xs[c + 1] - xs[c])}" `
      + `height="${r4(ys[r] - ys[r + 1])}" fill="${region.tone ?? colors.primary}" `
      + `fill-opacity="${fill === 'shaded' ? 0.45 : 0.16}" stroke="none"`
    parts.push(at !== undefined ? `${open}>${fadeIn(at)}</rect>` : `${open}/>`)
  }))

  // The cuts, then the outline over them: one stroke per edge, never two on top of each other.
  const x0 = xs[0]
  const x1 = xs[xs.length - 1]
  const yT = ys[0]
  const yB = ys[ys.length - 1]
  const cut = `stroke="currentColor" stroke-opacity="0.7" stroke-width="${u(1.1)}"`
  for (const cx of xs.slice(1, -1)) {
    parts.push(`<line x1="${r4(cx)}" y1="${r4(yB)}" x2="${r4(cx)}" y2="${r4(yT)}" ${cut}/>`)
  }
  for (const cy of ys.slice(1, -1)) {
    parts.push(`<line x1="${r4(x0)}" y1="${r4(cy)}" x2="${r4(x1)}" y2="${r4(cy)}" ${cut}/>`)
  }
  parts.push(`<rect x="${r4(x0)}" y="${r4(yB)}" width="${r4(x1 - x0)}" height="${r4(yT - yB)}" `
    + `fill="none" stroke="currentColor" stroke-opacity="0.9" stroke-width="${u(1.5)}"/>`)

  // Words. A label is drawn on its baseline, so each is nudged to sit centred
  // on — or just clear of — what it names, by its own measured height: a
  // stacked fraction reaches further than a line of text.
  const centre = (text: string) => {
    const e = labelExtent(text)
    return (e.above - e.below) / 2
  }
  m.cols.forEach((t, c) => {
    const text = edgeText(t)
    if (!text) return
    labels.push({
      x: r4((xs[c] + xs[c + 1]) / 2), y: r4(yT), text,
      dy: -(labelExtent(text).below + EDGE_GAP),
      ...(t.appear !== undefined ? { appear: t.appear } : {}),
    })
  })
  m.rows.forEach((t, r) => {
    const text = edgeText(t)
    if (!text) return
    labels.push({
      x: r4(x0), y: r4((ys[r] + ys[r + 1]) / 2), text,
      dx: -(labelExtent(text).width / 2 + EDGE_GAP), dy: centre(text),
      ...(t.appear !== undefined ? { appear: t.appear } : {}),
    })
  })
  m.rows.forEach((_, r) => m.cols.forEach((_, c) => {
    const text = regionText(m, r, c)
    if (!text) return
    const at = regionOf(m, r, c).labelAppear ?? appearOf(r, c)
    labels.push({
      x: r4((xs[c] + xs[c + 1]) / 2), y: r4((ys[r] + ys[r + 1]) / 2), text, dy: centre(text),
      ...(at !== undefined ? { appear: at } : {}),
    })
  }))

  return {
    mode: 'points',
    x,
    y,
    background: parts.join(''),
    labels: [...labels, ...(m.labels ?? [])],
    // Plain paper: squares behind it would read as a grid to count on — and
    // in schematic mode, as a claim that x is three squares long.
    showAxes: false,
    showGrid: false,
    elements: [],
    tolerance: 0.25,
  }
}
