import type { GridLabel, RenderedAxis, RenderedGrid } from '../questions/gridDraw'
import { CELL, PAD } from '../questions/gridSvg'
import { colors } from '../styles'
import { fitLabel } from './investigationFigures'

// ─────────────────────────────────────────────────────────────────────────────
// The sequences lesson's pictures, all on plain paper.
//
//   termsRow       the terms in a row, an arrow from each to the next with what
//                  it does written over it — how a teacher marks a sequence up.
//   pairRow        two terms next to each other joined up and pointing at the
//                  one after them: the Fibonacci-type rule.
//   triangles      1, 3, 6, 10 dots in rows of 1, 2, 3 and 4.
//   growTriangle   one triangle, its newest row filled in.
//   pairsToSquares two triangles next to each other in the list, waiting to be
//                  added, beside the squares made by the pairs before them.
//   squares        1, 4, 9, 16 dots in squares; oneSquare, a bigger one.
//   spiral         squares with sides 1, 1, 2, 3, 5 and 8, and the curve through them.
//   patterns       Patterns 1 to 3 of a dot pattern.
//   patternRows    three sequences of pictures, one under the other, to choose from.
//   patternTable   each pattern's number over how many dots it has.
//   lineUp         places, a times table and the terms, one under the other:
//                  the nth term lesson's picture. Curly arrows along a row say
//                  what each number changes by, as a teacher marks it up.
//
// What is new in a picture is FILLED and what was there before is hollow, so
// nothing depends on colour. Triangles are drawn against a straight side, as
// on the squared grid the papers give for them.
// ─────────────────────────────────────────────────────────────────────────────

/** Eight squares across keeps labels readable on a phone (standard form, 2026-12-22). */
const WIDTH = 8
/** The middle of the picture. The canvas keeps room on the left for an axis these don't have. */
const MID = WIDTH / 2 - (PAD.left - PAD.right) / (2 * CELL)
/** Between the centres of two dots next to each other, and a dot's radius. */
export const GAP = 0.5
const R = 0.17

const axis = (max: number): RenderedAxis => ({ min: 0, max, step: 1, label: '' })
const r4 = (n: number) => +n.toFixed(4)
/** A term still to find: drawn as a box, since the character for one comes out tiny. */
const BLANK = '□'
const blanks = (labels: readonly GridLabel[]) => labels.filter(l => l.text === BLANK)
  .map(l => `<rect x="${r4(l.x - 0.28)}" y="${r4(l.y - 0.17)}" width="0.56" height="0.62" ${LINE} fill="none"/>`)
const LINE = `stroke="currentColor" stroke-width="${r4(1.4 / CELL)}"`

function plain(width: number, height: number, parts: readonly string[], labels: GridLabel[], alt: string): RenderedGrid {
  const x = axis(width)
  return {
    mode: 'points',
    x,
    y: axis(height),
    background: [...parts, ...blanks(labels)].join(''),
    labels: labels.filter(l => l.text !== BLANK).map(l => ({ ...l, x: r4(fitLabel(l.x, l.text, x)), y: r4(l.y) })),
    showAxes: false,
    showGrid: false,
    elements: [],
    tolerance: 0.25,
    alt,
  }
}

const dot = (x: number, y: number, filled: boolean) =>
  `<circle cx="${r4(x)}" cy="${r4(y)}" r="${R}" ${LINE} fill="${filled ? 'currentColor' : 'none'}"/>`

/** An arrowhead with its point at (x, y), pointing down, or up the page. */
const head = (x: number, y: number, up = false) => {
  const back = up ? -0.24 : 0.24
  return `<polygon points="${r4(x)},${r4(y)} ${r4(x - 0.13)},${r4(y + back)} ${r4(x + 0.13)},${r4(y + back)}" fill="currentColor"/>`
}

/** A jump from one place to the next: up, over, and down. */
const jump = (from: number, to: number, y: number, rise: number) =>
  `<path d="M ${r4(from)} ${r4(y)} C ${r4(from + 0.1)} ${r4(y + rise)} ${r4(to)} ${r4(y + rise)} ${r4(to)} ${r4(y + 0.2)}" ${LINE} fill="none" stroke-opacity="0.75"/>`
  + head(to, y)

/** The same jump underneath: down, along, and back up to the next. */
const jumpUnder = (from: number, to: number, y: number, rise: number) =>
  `<path d="M ${r4(from)} ${r4(y)} C ${r4(from + 0.1)} ${r4(y - rise)} ${r4(to)} ${r4(y - rise)} ${r4(to)} ${r4(y - 0.2)}" ${LINE} fill="none" stroke-opacity="0.75"/>`
  + head(to, y, true)

/** Between one term and the next: five of them fit a phone. */
const SPACE = 1.75

/** Terms in a row, `steps[k]` written over the arrow from term k to the next; '' leaves an arrow out. */
export function termsRow(terms: readonly string[], steps: readonly string[]): RenderedGrid {
  if (steps.length !== terms.length - 1) throw new Error(`${terms.length} terms need ${terms.length - 1} steps`)
  const at = (k: number) => MID + SPACE * (k - (terms.length - 1) / 2)
  return plain(
    WIDTH,
    2,
    steps.flatMap((s, k) => (s ? [jump(at(k) + 0.15, at(k + 1) - 0.15, 0.45, 0.95)] : [])),
    [
      ...terms.map((text, k) => ({ x: at(k), y: -0.3, text })),
      ...steps.flatMap((text, k) => (text ? [{ x: at(k) + SPACE / 2, y: 1.4, text }] : [])),
    ],
    `The sequence ${terms.join(', ')}${steps.some(Boolean) ? `, with ${steps.filter(Boolean).join(', ')} between the terms` : ''}.`,
  )
}

/** Terms in a row, terms `first` and the one after it added to give the next. */
export function pairRow(terms: readonly string[], first: number): RenderedGrid {
  const at = (k: number) => MID + 2 * (k - (terms.length - 1) / 2)
  const [a, b, c] = [at(first), at(first + 1), at(first + 2)]
  const mid = (a + b) / 2
  return plain(
    WIDTH,
    2,
    [
      `<path d="M ${r4(a)} 0.9 V 0.55 H ${r4(b)} V 0.9" ${LINE} fill="none"/>`,
      `<path d="M ${r4(mid)} 0.55 V -0.2 H ${r4(c)} V 0.7" ${LINE} fill="none"/>`,
      head(c, 0.9, true),
    ],
    [...terms.map((text, k) => ({ x: at(k), y: 1.2, text })), { x: mid, y: 1.2, text: '+' }],
    `The sequence ${terms.join(', ')}: ${terms[first]} and ${terms[first + 1]} are added to give ${terms[first + 2]}.`,
  )
}

/** One row of `lineUp`: its name on the left, then a value for each place. */
export type LineUpRow = { name: string; values: readonly string[] }

/**
 * Rows lined up by place, the places themselves on top with a line under them.
 * `change` is written beside an arrow from the last row but one to the last,
 * in every column: what takes the times table to the sequence.
 * `hops` are curly arrows from each number to the next, each with what it
 * changes by: `over` the row under the places, and `under` the last row. ''
 * keeps the room for them, so the picture doesn't jump when they arrive.
 */
export function lineUp(rows: readonly LineUpRow[], change?: string, hops: { over?: string; under?: string } = {}): RenderedGrid {
  if (rows.some(r => r.values.length !== rows[0].values.length)) throw new Error('every row needs a value for each place')
  const at = (k: number) => 1.1 + 1.95 * k
  const rowGap = 1.25
  const last = rows.length - 1
  const y = (r: number) => (hops.under === undefined ? 0.1 : 0.6) + rowGap * (last - r) + (r === 0 && hops.over !== undefined ? 1.05 : 0)
  const columns = rows[0].values.slice(1).map((_, k) => k)
  const changes = [
    ...(hops.over ? [{ text: hops.over, line: (k: number) => jump(at(k) + 0.15, at(k + 1) - 0.15, y(1) + 0.65, 0.8), label: y(1) + 1.45 }] : []),
    ...(hops.under ? [{ text: hops.under, line: (k: number) => jumpUnder(at(k) + 0.15, at(k + 1) - 0.15, y(last) - 0.2, 0.8), label: y(last) - 1.5 }] : []),
  ]
  return plain(
    WIDTH,
    Math.ceil(y(0) + 0.4),
    [
      `<path d="M -1.2 ${r4(y(0) - 0.35)} H ${r4(at(rows[0].values.length - 1) + 0.6)}" ${LINE} stroke-opacity="0.5" fill="none"/>`,
      ...(change === undefined ? [] : rows[0].values.flatMap((_, k) => [
        `<path d="M ${r4(at(k))} ${r4(y(last - 1) - 0.25)} V ${r4(y(last) + 0.75)}" ${LINE} fill="none"/>`,
        head(at(k), y(last) + 0.55),
      ])),
      ...changes.flatMap(h => columns.map(h.line)),
    ],
    [
      ...rows.flatMap((row, r) => [
        { x: -0.8, y: y(r), text: row.name },
        ...row.values.map((text, k) => ({ x: at(k), y: y(r), text })),
      ]),
      ...(change === undefined ? [] : rows[0].values.map((_, k) => ({ x: at(k) + 0.75, y: y(last) + 0.62, text: change }))),
      ...changes.flatMap(h => columns.map(k => ({ x: (at(k) + at(k + 1)) / 2, y: h.label, text: h.text }))),
    ],
    `${rows.map(r => `${r.name}: ${r.values.join(', ')}`).join('. ')}.${change === undefined ? '' : ` Each number in the last row is the one above it ${change}.`}${hops.under ? ` From each ${rows[last].name.toLowerCase()} to the next: ${hops.under}.` : ''}`,
  )
}

// ─── Triangles and squares ───────────────────────────────────────────────────

/** The nth triangular number. */
export const triangular = (n: number): number => (n * (n + 1)) / 2

/** Every dot of a triangle: rows of 1, 2, … n from the top, against its left side. */
const triangleAt = (n: number, x: number, y: number) =>
  Array.from({ length: n }, (_, r) => Array.from({ length: r + 1 }, (_, c) => ({ row: r + 1, x: x + c * GAP, y: y + (n - 1 - r) * GAP }))).flat()

/** The first `count` triangles side by side, each with how many dots it has. */
export function triangles(count: number): RenderedGrid {
  const parts: string[] = []
  const labels: GridLabel[] = []
  const between = 1
  const span = Array.from({ length: count }, (_, i) => i * GAP).reduce((s, w) => s + w, 0) + between * (count - 1)
  let x = MID - span / 2
  for (let n = 1; n <= count; n++) {
    for (const d of triangleAt(n, x, 1)) parts.push(dot(d.x, d.y, true))
    labels.push({ x: x + ((n - 1) * GAP) / 2, y: 0.2, text: String(triangular(n)) })
    x += (n - 1) * GAP + between
  }
  return plain(WIDTH, 3, parts, labels, `${count} triangles of dots, with ${Array.from({ length: count }, (_, i) => triangular(i + 1)).join(', ')} dots.`)
}

/** Triangle `n`: its bottom row filled and counted when it is `fresh`, the rest hollow. */
export function growTriangle(n: number, fresh: boolean): RenderedGrid {
  const left = MID - ((n - 1) * GAP) / 2
  const labels: GridLabel[] = [{ x: MID, y: 0, text: `${triangular(n)} dots` }]
  if (fresh) labels.push({ x: left + (n - 1) * GAP + 0.9, y: 0.65, text: `+ ${n}` })
  return plain(
    WIDTH,
    4,
    triangleAt(n, left, 0.8).map(d => dot(d.x, d.y, fresh && d.row === n)),
    labels,
    `A triangle of ${triangular(n)} dots in ${n} rows${fresh ? `, the new row having ${n}` : ''}.`,
  )
}

/** The nth triangle (filled) and the one before it (hollow, turned round), `apart` or fitted together into n rows of n. */
const pairAt = (n: number, x: number, y: number, apart: number) => [
  ...triangleAt(n, x, y).map(d => dot(d.x, d.y, true)),
  // The smaller one upside down, its rows of n − 1, n − 2, … 1 filling the top right.
  ...Array.from({ length: n - 1 }, (_, r) => Array.from({ length: n - 1 - r }, (_, c) =>
    dot(x + apart + (n - 1 - c) * GAP, y + (n - 1 - r) * GAP, false))).flat(),
]

/**
 * The first `made` squares, each from a triangle and the one before it, and then the next two triangles side by side
 * (`next`), so the picture is always of the sum being asked about, with the ones already done for company.
 */
export function pairsToSquares(made: number, next: boolean): RenderedGrid {
  const [bottom, below, between, apart] = [0.95, 0.2, 1, 1.3]
  const wide = (n: number) => (n - 1) * GAP
  const sides = Array.from({ length: made }, (_, k) => k + 2)
  const n = made + 2
  const widths = [...sides.map(wide), ...(next ? [wide(n) + apart] : [])]
  let x = MID - (widths.reduce((s, w) => s + w, 0) + between * (widths.length - 1)) / 2
  const parts: string[] = []
  const labels: GridLabel[] = []
  for (const side of sides) {
    parts.push(...pairAt(side, x, bottom, 0))
    labels.push({ x: x + wide(side) / 2, y: below, text: String(side * side) })
    x += wide(side) + between
  }
  if (next) {
    parts.push(...pairAt(n, x, bottom, apart))
    const [big, small] = [x + wide(n) / 2, x + apart + GAP + wide(n - 1) / 2]
    labels.push(
      { x: big, y: below, text: String(triangular(n)) },
      { x: (big + small) / 2, y: below, text: '+' },
      { x: small, y: below, text: String(triangular(n - 1)) },
    )
  }
  const alt = [
    ...sides.map(s => `Triangles of ${triangular(s - 1)} and ${triangular(s)} dots fitted together, ${s} rows of ${s}.`),
    ...(next ? [`Two triangles of dots, one of ${triangular(n)} and one of ${triangular(n - 1)}.`] : []),
  ]
  return plain(WIDTH, 3, parts, labels, alt.join(' '))
}

// ─── Square numbers ──────────────────────────────────────────────────────────

const squareAt = (n: number, x: number, y: number) =>
  Array.from({ length: n * n }, (_, i) => dot(x + (i % n) * GAP, y + Math.floor(i / n) * GAP, true))

/** The first `count` squares side by side, each with how many dots it has. */
export function squares(count: number): RenderedGrid {
  const parts: string[] = []
  const labels: GridLabel[] = []
  const between = 1
  const span = Array.from({ length: count }, (_, i) => i * GAP).reduce((s, w) => s + w, 0) + between * (count - 1)
  let x = MID - span / 2
  for (let n = 1; n <= count; n++) {
    parts.push(...squareAt(n, x, 1))
    labels.push({ x: x + ((n - 1) * GAP) / 2, y: 0.2, text: String(n * n) })
    x += (n - 1) * GAP + between
  }
  return plain(WIDTH, 3, parts, labels, `${count} squares of dots, with ${Array.from({ length: count }, (_, i) => (i + 1) ** 2).join(', ')} dots.`)
}

/** One square, `n` rows of `n`. */
export const oneSquare = (n: number): RenderedGrid => plain(
  WIDTH,
  4,
  squareAt(n, MID - ((n - 1) * GAP) / 2, 1),
  [{ x: MID, y: 0.2, text: `${n} × ${n}` }],
  `A square of dots, ${n} rows of ${n}.`,
)

// ─── The Fibonacci spiral ────────────────────────────────────────────────────

/** Each square against the long side of what is there, going round: right, up, left, down. */
export function spiralSquares(sides: readonly number[]): { x: number; y: number; side: number; way: 'right' | 'up' | 'left' | 'down' }[] {
  const ways = ['right', 'up', 'left', 'down'] as const
  const box = { x0: 0, y0: 0, x1: sides[0], y1: sides[0] }
  return sides.map((side, k) => {
    // The first is drawn as if it were the 'down' before the first 'right'.
    if (k === 0) return { x: 0, y: 0, side, way: 'down' as const }
    const way = ways[(k - 1) % 4]
    const at = {
      right: { x: box.x1, y: box.y0 }, up: { x: box.x0, y: box.y1 },
      left: { x: box.x0 - side, y: box.y0 }, down: { x: box.x0, y: box.y0 - side },
    }[way]
    box.x0 = Math.min(box.x0, at.x)
    box.y0 = Math.min(box.y0, at.y)
    box.x1 = Math.max(box.x1, at.x + side)
    box.y1 = Math.max(box.y1, at.y + side)
    return { ...at, side, way }
  })
}

/** Squares with sides 1, 1, 2, 3, 5 and 8, each side written in, and a quarter circle through each: a shell's spiral. */
export function spiral(): RenderedGrid {
  const all = spiralSquares([1, 1, 2, 3, 5, 8])
  const [left, bottom] = [Math.min(...all.map(s => s.x)), Math.min(...all.map(s => s.y))]
  const [wide, tall] = [Math.max(...all.map(s => s.x + s.side)) - left, Math.max(...all.map(s => s.y + s.side)) - bottom]
  const scale = 0.62
  const X = (v: number) => MID + (v - left - wide / 2) * scale
  const Y = (v: number) => 0.1 + (v - bottom) * scale
  // Where the curve comes in and goes out of a square, and the corner it goes round, as [right?, top?].
  const turn = {
    right: { from: [0, 0], to: [1, 1], round: [0, 1] }, up: { from: [1, 0], to: [0, 1], round: [0, 0] },
    left: { from: [1, 1], to: [0, 0], round: [1, 0] }, down: { from: [0, 1], to: [1, 0], round: [1, 1] },
  } as const
  const corner = (s: (typeof all)[number], [r, t]: readonly [number, number]) => [X(s.x + r * s.side), Y(s.y + t * s.side)]
  const start = corner(all[0], turn[all[0].way].from)
  const curve = all.map(s => {
    const [x, y] = corner(s, turn[s.way].to)
    return `A ${r4(s.side * scale)} ${r4(s.side * scale)} 0 0 1 ${r4(x)} ${r4(y)}`
  }).join(' ')
  return plain(
    WIDTH,
    Math.ceil(tall * scale + 0.1),
    [
      ...all.map(s => `<rect x="${r4(X(s.x))}" y="${r4(Y(s.y))}" width="${r4(s.side * scale)}" height="${r4(s.side * scale)}" `
        + `fill="${colors.primary}" fill-opacity="0.07" stroke="currentColor" stroke-opacity="0.45" stroke-width="${r4(1 / CELL)}"/>`),
      `<path d="M ${r4(start[0])} ${r4(start[1])} ${curve}" fill="none" stroke="${colors.primary}" stroke-width="${r4(2.6 / CELL)}" stroke-linecap="round"/>`,
    ],
    // Each side's length on the corner's side of the curve, clear of it.
    all.map(s => {
      const [r, t] = turn[s.way].round
      const inn = (c: number) => (c ? 0.62 : 0.38) * s.side
      return { x: X(s.x + inn(r)), y: Y(s.y + inn(t)) - 0.14, text: String(s.side) }
    }),
    'Six squares with sides 1, 1, 2, 3, 5 and 8 fitted together, and a curve through them that makes a spiral.',
  )
}

// ─── Patterns of dots ────────────────────────────────────────────────────────

/** Pattern 1's dots as columns `d` high, any short column first, then `more` whole columns: [height, new or not]. */
const columns = (a: number, d: number, more: number): { h: number; fresh: boolean }[] => [
  ...(a % d ? [{ h: a % d, fresh: false }] : []),
  ...Array.from({ length: Math.floor(a / d) }, () => ({ h: d, fresh: false })),
  ...Array.from({ length: more }, () => ({ h: d, fresh: true })),
]

const patternDots = (a: number, d: number, more: number, x: number, y: number) =>
  columns(a, d, more).flatMap(({ h, fresh }, c) => Array.from({ length: h }, (_, r) => dot(x + c * GAP, y + r * GAP, fresh)))

/** Patterns 1, 2 and 3: a dots, then d more each time. */
export function patterns(a: number, d: number): RenderedGrid {
  const cols = [0, 1, 2].map(more => columns(a, d, more).length)
  const between = 1.4
  const span = cols.reduce((s, c) => s + (c - 1) * GAP, 0) + 2 * between
  let x = MID - span / 2
  const parts: string[] = []
  const labels: GridLabel[] = []
  cols.forEach((c, k) => {
    parts.push(...patternDots(a, d, k, x, 0.95))
    labels.push({ x: x + ((c - 1) * GAP) / 2, y: 0.2, text: `Pattern ${k + 1}` })
    x += (c - 1) * GAP + between
  })
  return plain(WIDTH, d > 4 ? 4 : 3, parts, labels, `Patterns 1, 2 and 3 of a dot pattern, with ${a}, ${a + d} and ${a + 2 * d} dots.`)
}

/** Three sequences of pictures, one to a row, each [dots in the first, dots added]: which one goes with the numbers? */
export function patternRows(rows: readonly (readonly [number, number])[]): RenderedGrid {
  const rowGap = 2.3
  const parts: string[] = []
  const labels: GridLabel[] = []
  rows.forEach(([a, d], r) => {
    // Each row is centred on its name, however tall its pictures are, so that no two rows crowd each other.
    const middle = 1.05 + rowGap * (rows.length - 1 - r)
    const tall = Math.max(...columns(a, d, 2).map(c => c.h))
    labels.push({ x: -0.5, y: middle - 0.14, text: `Row ${'ABC'[r]}` })
    for (const k of [0, 1, 2]) parts.push(...patternDots(a, d, k, 1.2 + 2.2 * k, middle - ((tall - 1) * GAP) / 2))
  })
  return plain(WIDTH, Math.ceil(0.3 + rowGap * (rows.length - 1) + 1.7), parts, labels,
    `Three rows of pictures made of dots. ${rows.map(([a, d], r) => `Row ${'ABC'[r]}: ${a}, ${a + d} and ${a + 2 * d} dots.`).join(' ')}`)
}

/** Pattern 1, 2, 3 … over how many dots each has: the first `known` filled in, and a box for each one after. */
export function patternTable(dots: readonly number[], known: number): RenderedGrid {
  const at = (k: number) => 0.9 + 0.98 * k
  return plain(
    WIDTH,
    2,
    [`<path d="M -1.2 1 H ${r4(at(dots.length - 1) + 0.4)}" ${LINE} stroke-opacity="0.5" fill="none"/>`],
    [
      { x: -0.45, y: 1.3, text: 'Pattern' },
      { x: -0.45, y: 0.3, text: 'Dots' },
      ...dots.flatMap((d, k) => [
        { x: at(k), y: 1.3, text: String(k + 1) },
        { x: at(k), y: 0.3, text: k < known ? String(d) : BLANK },
      ]),
    ],
    `Patterns 1 to ${dots.length}, with ${dots.map((d, k) => (k < known ? d : 'unknown')).join(', ')} dots.`,
  )
}
