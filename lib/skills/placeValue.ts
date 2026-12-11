import type { RenderedGrid, RenderedAxis, GridLabel } from '../questions/gridDraw'
import { CELL, PAD, labelExtent } from '../questions/gridSvg'
import { colors } from '../styles'
import { animate, fadeIn } from './investigationFigures'

// ─────────────────────────────────────────────────────────────────────────────
// The place-value strip: a row of columns, one per power of ten, a decimal
// point that never moves, and digits in the columns.
//
// The picture behind multiplying and dividing by 10, 100, 1000, standard form
// and converting units. What it shows is that nothing is calculated: × 100
// slides every digit two columns to the left, ÷ 1000 three to the right, and
// the point stays where it is. The zeros a shift creates (3.4 × 100 = 340) or
// strands (5600 ÷ 1000 = 5.600 = 5.6) are the ones students drop or add
// wrongly, so they are drawn apart from the other digits.
//
// Like the area model it is a RenderedGrid on plain paper: the strip itself in
// `background`, the column headings and the operation in `labels`. The digits
// and units are the exception — they slide and fade OUT, which a label cannot
// do (it can only fade in), so they are drawn as text in `background`, flipped
// back upright inside the canvas's y-up group. Their finished state is still
// their own attributes, so print, the PNG harness and reduced motion (which
// strips every `<animate/>`) see the digits where they end up.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How the columns are headed:
 *   words     Thousands, Hundreds, Tens, Ones, Tenths, Hundredths …
 *   short     Th H T O t h th — compact, for a wide range
 *   numerals  1000 100 10 1 0.1 0.01 0.001
 *   powers    10³ 10² 10¹ 10⁰ 10⁻¹ 10⁻² 10⁻³ — for standard form
 * or one heading per column, highest power first ('{1/10}' draws a stacked fraction).
 */
export type PlaceHeadings = 'words' | 'short' | 'numerals' | 'powers' | readonly string[]

/** How one digit is drawn. */
export type PlaceDigit = {
  /** An empty answer box where the digit would be: the digit is what the student is asked for. */
  blank?: boolean
  /** Shaded and bold: the digit being talked about. It travels with its digit in a shift. */
  highlight?: boolean
  /**
   * Draw it as a placeholder zero, or not. By default every zero that holds a
   * place is one — inside the number, between it and the point, or the 0 of
   * 0.45 — and a zero after the last non-zero decimal digit is not.
   */
  placeholder?: boolean
}

export type PlaceShift = {
  /**
   * How many columns every digit moves: left for positive (× 10^by), right
   * for negative (÷ 10^−by). The point does not move.
   */
  by: number
  /** What is happening, written beside the arrow: '× 100', '÷ 1000', 'cm → m'. */
  label?: string
  /** The unit after the shift, when it changes: 'm' after 'cm'. */
  unit?: string
  /** Seconds after the figure appears that the arrow and label come in. The digits set off just after. Default 0.6. */
  at?: number
  /**
   * Keep the number as it was in a strip of its own above, and shift a copy
   * below: before and after on one figure, for converting units.
   */
  stacked?: boolean
}

export type PlaceValueStrip = {
  /** The highest and lowest powers of ten with a column: { high: 3, low: -3 } is thousands to thousandths. */
  columns: { high: number; low: number }
  headings: PlaceHeadings
  /** The number as written, digits and at most one point: '3.4', '5600', '0.045'. Commas and spaces are ignored. */
  number: string
  /** Its unit, written after the strip: 'cm'. */
  unit?: string
  /**
   * Digit by digit, keyed by the power of ten of the column it ENDS in — the
   * column it is drawn in when there is no shift. Missing ones take the defaults.
   */
  digits?: Readonly<Record<number, PlaceDigit>>
  shift?: PlaceShift
  /** More words on the figure, at axis coordinates. */
  labels?: readonly GridLabel[]
}

// ─── Digits ──────────────────────────────────────────────────────────────────

/** Power of ten → digit. */
export type PlaceDigits = Map<number, number>

/** '0.045' → { 0: 0, −1: 0, −2: 4, −3: 5 }: the digits as written, by power of ten. */
export function parsePlaceNumber(text: string): PlaceDigits {
  const s = text.replace(/[,\s]/g, '')
  if (!/^\d+(\.\d+)?$/.test(s)) {
    throw new Error(`place-value strip: "${text}" is not a number to put in columns; write digits and at most one point, like 0.5 or 5600`)
  }
  const [whole, frac = ''] = s.split('.')
  const out: PlaceDigits = new Map()
  ;[...whole].forEach((d, i) => out.set(whole.length - 1 - i, Number(d)))
  ;[...frac].forEach((d, i) => out.set(-1 - i, Number(d)))
  return out
}

/**
 * The columns a number fills once it is written properly: from its first
 * non-zero digit, or the ones if that is after the point, down to its last
 * non-zero digit, or the ones if that is before it. Null for zero itself.
 */
function writtenRange(ds: PlaceDigits): { hi: number; lo: number } | null {
  const nonzero = [...ds].filter(([, d]) => d !== 0).map(([p]) => p)
  if (!nonzero.length) return null
  return { hi: Math.max(0, ...nonzero), lo: Math.min(0, ...nonzero) }
}

/** The number a set of digits says, written properly: { 2: 3, 1: 4 } → '340'. */
export function placeText(ds: PlaceDigits): string {
  const r = writtenRange(ds)
  if (!r) return '0'
  let s = ''
  for (let p = r.hi; p >= r.lo; p--) s += (p === -1 ? '.' : '') + (ds.get(p) ?? 0)
  return s
}

/** One digit in the shifting strip, from where it starts to where it ends. */
export type MovingDigit = {
  digit: number
  /** The column it starts in (the power of ten). */
  from: number
  /** The column it ends in. Equal to `from` for a digit the shift creates. */
  to: number
  /**
   *   kept     in the number before and after
   *   created  a zero the shift adds, faded in once the digits have moved (340's 0)
   *   dropped  a zero the shift strands, faded out (5.600's last two 0s, or 045's 0)
   */
  fate: 'kept' | 'created' | 'dropped'
  placeholder: boolean
}

/**
 * Every digit of the strip and what happens to it, worked out from the number
 * and the shift. Exported so a lesson can ask about one, and for the tests.
 */
export function placeDigits(m: PlaceValueStrip): MovingDigit[] {
  const before = parsePlaceNumber(m.number)
  const by = m.shift?.by ?? 0
  const moved: PlaceDigits = new Map([...before].map(([p, d]) => [p + by, d]))
  const r = writtenRange(moved) ?? { hi: 0, lo: 0 }
  const rBefore = writtenRange(before) ?? { hi: 0, lo: 0 }
  const out: MovingDigit[] = []
  const inside = (p: number, range: { hi: number; lo: number }) => p <= range.hi && p >= range.lo
  for (const [p, d] of before) {
    const to = p + by
    // Without a shift nothing is dropped: the number stays as written, 1.50 and all.
    const fate = !m.shift || inside(to, r) ? 'kept' : 'dropped'
    // A zero that is dropped keeps the look it had before it set off.
    const holds = inside(to, r) || (fate === 'dropped' && inside(p, rBefore))
    out.push({ digit: d, from: p, to, fate, placeholder: d === 0 && holds })
  }
  for (let p = r.hi; p >= r.lo; p--) {
    if (!moved.has(p)) out.push({ digit: 0, from: p, to: p, fate: 'created', placeholder: true })
  }
  for (const d of out) {
    const own = d.fate === 'dropped' ? undefined : m.digits?.[d.to]?.placeholder
    if (own !== undefined) d.placeholder = d.digit === 0 && own
  }
  return out.sort((a, b) => b.to - a.to)
}

// ─── Headings ────────────────────────────────────────────────────────────────

const WORDS: Record<number, string> = {
  6: 'Millions', 5: 'Hundred thousands', 4: 'Ten thousands', 3: 'Thousands', 2: 'Hundreds', 1: 'Tens', 0: 'Ones',
  [-1]: 'Tenths', [-2]: 'Hundredths', [-3]: 'Thousandths', [-4]: 'Ten-thousandths', [-5]: 'Hundred-thousandths', [-6]: 'Millionths',
}
const SHORT: Record<number, string> = {
  6: 'M', 5: 'HTh', 4: 'TTh', 3: 'Th', 2: 'H', 1: 'T', 0: 'O', [-1]: 't', [-2]: 'h', [-3]: 'th',
}
const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** 10^p as the papers write it: 1000, 10,000, 0.01. */
export function powerNumeral(p: number): string {
  if (p < 0) return `0.${'0'.repeat(-p - 1)}1`
  const n = `1${'0'.repeat(p)}`
  return p < 4 ? n : n.replace(/\B(?=(\d{3})+$)/g, ',')
}

/** '10³', '10⁻²'. */
export function powerOfTen(p: number): string {
  return `10${p < 0 ? '⁻' : ''}${[...String(Math.abs(p))].map(d => SUPERSCRIPT[+d]).join('')}`
}

/** Each column's heading, highest power first. */
export function placeHeadings(m: PlaceValueStrip): string[] {
  const { high, low } = m.columns
  const powers = Array.from({ length: high - low + 1 }, (_, i) => high - i)
  const h = m.headings
  if (typeof h !== 'string') {
    if (h.length !== powers.length) {
      throw new Error(`place-value strip: ${h.length} headings for ${powers.length} columns`)
    }
    return [...h]
  }
  const named = (table: Record<number, string>) => powers.map(p => {
    if (!(p in table)) throw new Error(`place-value strip: no ${h} heading for 10^${p}; use numerals or powers, or give the headings`)
    return table[p]
  })
  if (h === 'words') return named(WORDS)
  if (h === 'short') return named(SHORT)
  if (h === 'numerals') return powers.map(powerNumeral)
  return powers.map(powerOfTen)
}

// ─── Layout ──────────────────────────────────────────────────────────────────

/** The digits' font, in viewBox units: bigger than a label's, because the digits are the point. */
const DIGIT_FONT = 17
/** A digit's width: system fonts set digits all one width, about 0.56 em. */
const DIGIT_W = DIGIT_FONT * 0.56
/** The unit's font, and its widest letter. */
const UNIT_FONT = 13
const UNIT_CHAR_W = UNIT_FONT * 0.62
/** How tall a strip is, in squares. */
const ROW = 1.5
/** Gap between a heading and the strip, and between the strip and its unit, in viewBox units. */
const GAP = 6
/** The arrow's head, in viewBox units. */
const HEAD = 6

/** Where everything is, in axis units (squares; y up). */
export type PlaceLayout = {
  /** Column edges, left to right — highest power first: columns + 1 of them. */
  xs: number[]
  /** The strips, top first: one, or two when stacked. Each spans y0 (bottom) to y1 (top). */
  strips: { y0: number; y1: number }[]
  /** Where the point sits: the line between the ones and the tenths. */
  pointX: number
  /** The arrow's height, when there is a shift. */
  arrowY: number | null
  x: RenderedAxis
  y: RenderedAxis
}

const unitWidth = (u: string | undefined) => (u ? u.length * UNIT_CHAR_W : 0)

export function placeValueLayout(m: PlaceValueStrip): PlaceLayout {
  const { high, low } = m.columns
  if (!Number.isInteger(high) || !Number.isInteger(low) || low > 0 || high < 0) {
    throw new Error('place-value strip: the columns must run from a whole power ≥ 0 down to one ≤ 0, so the ones are in it')
  }
  const by = m.shift?.by ?? 0
  if (!Number.isInteger(by)) throw new Error(`place-value strip: a shift of ${by} columns; it must be whole`)
  for (const d of placeDigits(m)) {
    for (const p of [d.from, d.to]) {
      if (p > high || p < low) {
        throw new Error(`place-value strip: the ${d.digit} of ${m.number} needs the 10^${p} column; widen the columns`)
      }
    }
  }
  const headings = placeHeadings(m)
  // Every column the same width: a shift of one column is one step, wherever it is.
  const cw = Math.max(1.25, (DIGIT_W + 14) / CELL, ...headings.map(h => (labelExtent(h).width + 8) / CELL))
  const n = high - low + 1
  const xs = Array.from({ length: n + 1 }, (_, i) => i * cw)
  const pointX = xs[high + 1]
  const stacked = !!m.shift?.stacked
  const hasArrow = !!m.shift

  // Bottom up: the arrow under a lone strip; between them when stacked.
  const strips: { y0: number; y1: number }[] = []
  let arrowY: number | null = null
  // The canvas's own bottom padding is room enough under the lowest thing.
  if (stacked) {
    strips.push({ y0: 0, y1: ROW })
    arrowY = ROW + 0.8
    strips.unshift({ y0: arrowY + 0.8, y1: arrowY + 0.8 + ROW })
  } else {
    const y0 = hasArrow ? 0.9 : 0
    if (hasArrow) arrowY = 0.2
    strips.push({ y0, y1: y0 + ROW })
  }

  // Room for the headings above, and for the unit and the operation to the right.
  const headH = Math.max(...headings.map(h => {
    const e = labelExtent(h)
    return e.above + e.below
  })) + GAP + 2
  const top = strips[0].y1 + Math.max(0, headH - PAD.top) / CELL
  const units = Math.max(unitWidth(m.unit), unitWidth(m.shift?.unit))
  let right = xs[n] + (units ? (units + GAP + 4 - PAD.right) / CELL : 0)
  if (m.shift?.label && arrowY !== null) {
    const [, b] = arrowEnds(m, xs)
    right = Math.max(right, b + (labelExtent(m.shift.label).width + GAP + 4 - PAD.right) / CELL)
  }
  return {
    xs,
    strips,
    pointX,
    arrowY,
    x: { min: 0, max: Math.ceil(right - 1e-9), step: 1, label: '' },
    y: { min: 0, max: Math.ceil(top - 1e-9), step: 1, label: '' },
  }
}

/** A column's centre, by its power of ten. */
export function columnCentre(m: PlaceValueStrip, xs: readonly number[], p: number): number {
  const i = m.columns.high - p
  return (xs[i] + xs[i + 1]) / 2
}

/**
 * The arrow runs under the leading digit, from where it starts to where it
 * ends: the length of the shift, in columns. [left, right], in squares.
 */
function arrowEnds(m: PlaceValueStrip, xs: readonly number[]): [number, number] {
  const lead = placeDigits(m).filter(d => d.fate !== 'created').sort((a, b) => b.from - a.from)
  const nonzero = lead.find(d => d.digit !== 0) ?? lead[0]
  const a = columnCentre(m, xs, nonzero.from)
  const b = columnCentre(m, xs, nonzero.to)
  return a <= b ? [a, b] : [b, a]
}

/** When the shift happens, in seconds after the figure appears. */
export type PlaceTimeline = {
  /** The arrow and the operation come in. */
  appear: number
  /** The digits set off. */
  move: number
  /** They arrive; created zeros fade in, dropped ones out, and a new unit takes over. */
  settle: number
}

export function placeTimeline(m: PlaceValueStrip): PlaceTimeline | null {
  if (!m.shift) return null
  const appear = m.shift.at ?? 0.6
  const move = appear + 0.4
  return { appear, move, settle: move + 0.3 + 0.25 * Math.abs(m.shift.by) }
}

const r4 = (n: number) => +n.toFixed(4)

// ─── The figure ──────────────────────────────────────────────────────────────

export function placeValueGrid(m: PlaceValueStrip): RenderedGrid {
  const layout = placeValueLayout(m)
  const { x, y, strips, arrowY } = layout
  const xs = layout.xs.map(r4)
  const pointX = r4(layout.pointX)
  const u = (vb: number) => r4(vb / CELL)
  const time = placeTimeline(m)
  const headings = placeHeadings(m)
  const parts: string[] = []
  const labels: GridLabel[] = []
  const x0 = xs[0]
  const x1 = xs[xs.length - 1]

  // The strips: the cuts between columns, the line the point sits on a little
  // heavier, the outline over them, and the point itself — none of it moves.
  for (const s of strips) {
    for (const cx of xs.slice(1, -1)) {
      if (cx === pointX) continue
      parts.push(`<line x1="${cx}" y1="${r4(s.y0)}" x2="${cx}" y2="${r4(s.y1)}" stroke="currentColor" stroke-opacity="0.45" stroke-width="${u(1)}"/>`)
    }
    if (pointX < x1) {
      parts.push(`<line x1="${pointX}" y1="${r4(s.y0)}" x2="${pointX}" y2="${r4(s.y1)}" stroke="currentColor" stroke-opacity="0.9" stroke-width="${u(1.5)}"/>`)
    }
    parts.push(`<rect x="${x0}" y="${r4(s.y0)}" width="${r4(x1 - x0)}" height="${r4(s.y1 - s.y0)}" `
      + `fill="none" stroke="currentColor" stroke-opacity="0.9" stroke-width="${u(1.5)}"/>`)
    // On the line, level with the digits' baseline: where the point is written.
    const baseline = (s.y0 + s.y1) / 2 - u(DIGIT_FONT * 0.35)
    parts.push(`<circle cx="${pointX}" cy="${r4(baseline + u(3))}" r="${u(3)}" fill="${colors.textPrimary}" stroke="#ffffff" stroke-width="${u(1.2)}"/>`)
  }

  // The headings, over the top strip.
  headings.forEach((text, i) => {
    labels.push({ x: r4((xs[i] + xs[i + 1]) / 2), y: r4(strips[0].y1), text, dy: -(labelExtent(text).below + GAP) })
  })

  // Digits, as upright text in a group flipped back from the canvas's y-up
  // axes. Each strip's group sits at its left edge and row centre, in viewBox
  // units, so a digit's x is its column centre and a shift animates that x.
  const centreVb = (p: number) => r4((columnCentre(m, layout.xs, p) - layout.xs[0]) * CELL)
  const stripGroup = (s: { y0: number; y1: number }, body: string) =>
    `<g transform="translate(${x0} ${r4((s.y0 + s.y1) / 2)}) scale(${r4(1 / CELL)} ${r4(-1 / CELL)})" stroke="none">${body}</g>`
  const slide = (attr: string, from: number, to: number) => (time && from !== to
    ? animate(attr, [[0, from], [time.move, from], [time.settle, to]])
    : '')

  const digitSvg = (d: MovingDigit, own: PlaceDigit, moving: boolean): string => {
    const fx = moving ? centreVb(d.from) : centreVb(d.to)
    const tx = centreVb(d.to)
    const box = (w: number, h: number) => [r4(tx - w / 2), r4(fx - w / 2), r4(-h / 2), r4(w), r4(h)] as const
    const inner: string[] = []
    if (own.highlight || d.placeholder || own.blank) {
      const [bx, bfx, by, w, h] = own.blank ? box(DIGIT_W + 10, DIGIT_FONT + 8) : box(DIGIT_W + 12, DIGIT_FONT + 12)
      const style = own.blank
        ? `fill="#ffffff" stroke="${colors.textSecondary}" stroke-width="1.2" stroke-dasharray="3 2"`
        : own.highlight
          ? `fill="${colors.primary}" fill-opacity="0.22" stroke="${colors.primary}" stroke-width="1.2"`
          : `fill="${colors.warning}" fill-opacity="0.2" stroke="${colors.warning}" stroke-width="1" stroke-dasharray="2 1.5"`
      inner.push(`<rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="3" ${style}>${slide('x', bfx, bx)}</rect>`)
    }
    if (!own.blank) {
      const ink = d.placeholder && !own.highlight ? colors.warningText : colors.textPrimary
      inner.push(`<text x="${tx}" y="${r4(DIGIT_FONT * 0.35)}" text-anchor="middle" font-size="${DIGIT_FONT}" `
        + `${own.highlight ? 'font-weight="bold" ' : ''}fill="${ink}" data-power="${d.to}">${d.digit}${slide('x', fx, tx)}</text>`)
    }
    const fate = !moving || !time ? null : d.fate === 'created' ? 'in' : d.fate === 'dropped' ? 'out' : null
    return fading(fate, inner.join(''))
  }

  /**
   * One digit or unit in a group of its own, fading in or out as the digits
   * land. One that fades out is opacity 0 in its own attributes: gone, in the
   * finished picture.
   */
  const fading = (fate: 'in' | 'out' | null, body: string) => {
    if (fate === 'in' && time) return `<g>${fadeIn(time.settle)}${body}</g>`
    if (fate === 'out' && time) {
      return `<g opacity="0">${animate('opacity', [[0, 1], [time.settle, 1], [time.settle + 0.25, 0]])}${body}</g>`
    }
    return `<g>${body}</g>`
  }

  const digits = placeDigits(m)
  const unitAt = (text: string, fate: 'in' | 'out' | null = null) => fading(fate,
    `<text x="${r4((x1 - x0) * CELL + GAP + 2)}" y="${r4(UNIT_FONT * 0.35)}" font-size="${UNIT_FONT}" `
    + `fill="${colors.textPrimary}">${escXml(text)}</text>`)
  const lower = strips[strips.length - 1]
  if (m.shift?.stacked) {
    // Above: the number as it was, standing still.
    const before = digits.filter(d => d.fate !== 'created')
      .map(d => digitSvg({ ...d, to: d.from, fate: 'kept', placeholder: beforePlaceholder(m, d) }, {}, false))
    if (m.unit) before.push(unitAt(m.unit))
    parts.push(stripGroup(strips[0], before.join('')))
  }
  const after = digits.map(d => digitSvg(d, d.fate === 'dropped' ? {} : m.digits?.[d.to] ?? {}, true))
  const endUnit = m.shift?.unit ?? m.unit
  if (m.shift?.unit && m.unit && !m.shift.stacked) {
    // One strip, two units: the old one gives way to the new as the digits land.
    after.push(unitAt(m.unit, 'out'), unitAt(m.shift.unit, 'in'))
  } else if (endUnit) {
    // Stacked, the new unit arrives with the digits; the old one stays on the strip above.
    after.push(unitAt(endUnit, m.shift?.stacked && m.shift.unit ? 'in' : null))
  }
  parts.push(stripGroup(lower, after.join('')))

  // The arrow, under the leading digit, the way it goes, with the operation beside it.
  if (m.shift && time && arrowY !== null) {
    const [a, b] = arrowEnds(m, layout.xs).map(r4)
    const left = m.shift.by > 0
    const fade = fadeIn(time.appear)
    if (a !== b) {
      const tip = left ? a : b
      const back = left ? r4(tip + u(HEAD * 1.4)) : r4(tip - u(HEAD * 1.4))
      const ink = `stroke="${colors.primary}" stroke-width="${u(1.8)}"`
      parts.push(`<g>${fade}<line x1="${left ? back : a}" y1="${r4(arrowY)}" x2="${left ? b : back}" y2="${r4(arrowY)}" ${ink}/>`
        + `<polygon points="${tip},${r4(arrowY)} ${back},${r4(arrowY + u(HEAD))} ${back},${r4(arrowY - u(HEAD))}" `
        + `fill="${colors.primary}" stroke="none"/></g>`)
    }
    if (m.shift.label) {
      const text = m.shift.label
      const e = labelExtent(text)
      labels.push({
        x: r4(a === b ? (x0 + x1) / 2 : b), y: r4(arrowY), text,
        dx: a === b ? 0 : e.width / 2 + GAP + (left ? 0 : 2),
        dy: (e.above - e.below) / 2,
        appear: time.appear,
      })
    }
  }

  return {
    mode: 'points',
    x,
    y,
    background: parts.join(''),
    labels: [...labels, ...(m.labels ?? [])],
    showAxes: false,
    showGrid: false,
    elements: [],
    tolerance: 0.25,
  }
}

/** Whether a digit was a placeholder in the number as first written. */
function beforePlaceholder(m: PlaceValueStrip, d: MovingDigit): boolean {
  if (d.digit !== 0) return false
  const r = writtenRange(parsePlaceNumber(m.number)) ?? { hi: 0, lo: 0 }
  return d.from <= r.hi && d.from >= r.lo
}

function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
