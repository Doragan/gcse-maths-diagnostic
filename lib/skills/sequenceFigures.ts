import type { GridLabel, RenderedAxis, RenderedGrid } from '../questions/gridDraw'
import { CELL, PAD } from '../questions/gridSvg'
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
//   pairToSquare   two triangles next to each other in the list, apart, then
//                  together as a square.
//   stones         ten stepping stones in a row.
//   patterns       Patterns 1 to 3 of a dot pattern; patternTen, its tenth.
//   lineUp         places, a times table and the terms, one under the other:
//                  the nth term lesson's picture.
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
 */
export function lineUp(rows: readonly LineUpRow[], change?: string): RenderedGrid {
  if (rows.some(r => r.values.length !== rows[0].values.length)) throw new Error('every row needs a value for each place')
  const at = (k: number) => 1.1 + 1.95 * k
  const rowGap = 1.25
  const y = (r: number) => 0.1 + rowGap * (rows.length - 1 - r)
  const last = rows.length - 1
  return plain(
    WIDTH,
    Math.ceil(y(0) + 0.4),
    [
      `<path d="M -1.2 ${r4(y(0) - 0.35)} H ${r4(at(rows[0].values.length - 1) + 0.6)}" ${LINE} stroke-opacity="0.5" fill="none"/>`,
      ...(change === undefined ? [] : rows[0].values.flatMap((_, k) => [
        `<path d="M ${r4(at(k))} ${r4(y(last - 1) - 0.25)} V ${r4(y(last) + 0.75)}" ${LINE} fill="none"/>`,
        head(at(k), y(last) + 0.55),
      ])),
    ],
    [
      ...rows.flatMap((row, r) => [
        { x: -0.8, y: y(r), text: row.name },
        ...row.values.map((text, k) => ({ x: at(k), y: y(r), text })),
      ]),
      ...(change === undefined ? [] : rows[0].values.map((_, k) => ({ x: at(k) + 0.75, y: y(last) + 0.62, text: change }))),
    ],
    `${rows.map(r => `${r.name}: ${r.values.join(', ')}`).join('. ')}.${change === undefined ? '' : ` Each number in the last row is the one above it ${change}.`}`,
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

/** The nth triangle (filled) and the one before it (hollow, turned round): `together` they make n rows of n. */
export function pairToSquare(n: number, together: boolean): RenderedGrid {
  const apart = together ? 0 : 1.3
  const wide = (n - 1) * GAP + apart
  const left = MID - wide / 2
  const bottom = 0.95
  const big = triangleAt(n, left, bottom)
  // The smaller one upside down, its rows of n − 1, n − 2, … 1 filling the top right.
  const small = Array.from({ length: n - 1 }, (_, r) => Array.from({ length: n - 1 - r }, (_, c) => ({
    x: left + apart + (n - 1 - c) * GAP, y: bottom + (n - 1 - r) * GAP,
  }))).flat()
  const [t, s] = [triangular(n), triangular(n - 1)]
  return plain(
    WIDTH,
    3,
    [...big.map(d => dot(d.x, d.y, true)), ...small.map(d => dot(d.x, d.y, false))],
    together
      ? [{ x: MID, y: 0.2, text: `${s} + ${t}` }]
      : [{ x: left, y: 0.2, text: String(t) }, { x: left + wide, y: 0.2, text: String(s) }],
    together ? `Triangles of ${s} and ${t} dots fitted together, ${n} rows of ${n}.` : `Two triangles of dots, one of ${s} and one of ${t}.`,
  )
}

// ─── Steps between places ────────────────────────────────────────────────────

/** Ten stepping stones in a row. The jumps between them are the question, so they are not drawn. */
export function stones(): RenderedGrid {
  const ks = Array.from({ length: 10 }, (_, i) => i + 1)
  return plain(
    10,
    2,
    ks.map(k => `<ellipse cx="${k - 0.5}" cy="1" rx="0.38" ry="0.32" ${LINE} fill="none"/>`),
    ks.map(k => ({ x: k - 0.5, y: 1, dy: 4, text: String(k) })),
    'Ten stepping stones in a row, numbered 1 to 10.',
  )
}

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

/** Pattern 10: Pattern 1's dots hollow, and the nine lots of d added since filled. */
export function patternTen(a: number, d: number): RenderedGrid {
  const cols = columns(a, d, 9)
  const old = cols.filter(c => !c.fresh).length
  const left = MID - ((cols.length - 1) * GAP) / 2
  return plain(
    WIDTH,
    d > 4 ? 4 : 3,
    patternDots(a, d, 9, left, 0.95),
    [
      { x: left + ((old - 1) * GAP) / 2, y: 0.2, text: `${a}` },
      { x: left + (old + 4) * GAP, y: 0.2, text: `9 lots of ${d}` },
    ],
    `Pattern 10: the ${a} dots of Pattern 1, and nine lots of ${d} added to them.`,
  )
}
