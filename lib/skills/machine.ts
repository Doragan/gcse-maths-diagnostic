import type { GridLabel, RenderedAxis, RenderedGrid } from '../questions/gridDraw'
import { CELL } from '../questions/gridSvg'
import { colors } from '../styles'
import { animate, fitLabel } from './investigationFigures'

// ─────────────────────────────────────────────────────────────────────────────
// Function machines: the operations, and the picture of a machine.
//
// The paper draws a machine as a row: the input, an arrow, a box holding one
// operation, an arrow, another box, an arrow, the output. This draws it the
// same way, with the number after each box written over the arrow it leaves
// on, so the student sees the number change box by box rather than only the
// two ends the paper prints.
//
// A machine run BACKWARDS is drawn as its own row: the arrows point left and
// each box holds the inverse of the box above it, so an undo sits directly
// under the box it undoes — and the order reverses without anyone saying so.
//
// Like the bar model, it is a RenderedGrid on plain paper: the boxes and arrows
// in `background`, the operations and numbers in `labels`, which fade in as
// the number reaches them.
// ─────────────────────────────────────────────────────────────────────────────

/** '²' squares the number, and is written "square" in its box (substitution, section 3). */
export type OpKind = '+' | '−' | '×' | '÷' | '²'

/** One box of a machine: an operation and its number. */
export type Op = { kind: OpKind; by: number }

/** A number with a real minus sign, to two places — and "…" where it does not stop there. */
export function fmt(v: number): string {
  const r = Math.round(v * 100) / 100
  const exact = Math.abs(v * 100 - Math.round(v * 100)) < 1e-9
  const s = exact ? String(+r.toFixed(2)) : `${v.toFixed(2)}…`
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

/** "× 3", the way a box is labelled. */
export const opText = (op: Op) => (op.kind === '²' ? 'square' : `${op.kind} ${fmt(op.by)}`)

export function apply(op: Op, v: number): number {
  switch (op.kind) {
    case '+': return v + op.by
    case '−': return v - op.by
    case '×': return v * op.by
    case '÷': return v / op.by
    case '²': return v * v
  }
}

/** The box that undoes this one. */
export function inverse(op: Op): Op {
  // A square has no one inverse: 16 came from 4 and from −4 alike.
  if (op.kind === '²') throw new Error('a square box cannot be undone to one number')
  const kind: Record<Exclude<OpKind, '²'>, OpKind> = { '+': '−', '−': '+', '×': '÷', '÷': '×' }
  return { kind: kind[op.kind], by: op.by }
}

/** Every number along the machine: the input, then what comes out of each box. */
export function run(ops: readonly Op[], input: number): number[] {
  const out = [input]
  for (const op of ops) out.push(apply(op, out[out.length - 1]))
  return out
}

/**
 * The machine run backwards from an output: each box undone, the last box
 * first. The numbers in the order they are found — output first, input last.
 */
export function runBack(ops: readonly Op[], output: number): number[] {
  return run([...ops].reverse().map(inverse), output)
}

/** The input that gives this output. */
export const inputFor = (ops: readonly Op[], output: number) => runBack(ops, output)[ops.length]

/**
 * What comes out when a letter goes in, as the paper writes it: × then + is
 * "3n + 2", + then × is "3(n + 2)". Every step's expression, input first.
 *
 * Only the operations this investigation uses — at most one multiply and one
 * add, in either order — since that is all the paper asks of the skill.
 */
export function expressions(ops: readonly Op[], letter = 'n'): string[] {
  const out = [letter]
  let e = letter
  /** The expression is a single term — "n" or "3n" — so a multiply needs no bracket. */
  let term = true
  for (const op of ops) {
    if (op.kind === '×') {
      e = term ? `${fmt(op.by)}${e}` : `${fmt(op.by)}(${e})`
    } else if (op.kind === '²') {
      // Squaring a single letter needs no bracket; anything bigger does.
      e = e === letter ? `${e}²` : `(${e})²`
    } else if (op.kind === '+' || op.kind === '−') {
      e = `${e} ${op.kind} ${fmt(op.by)}`
      term = false
    } else {
      throw new Error('expressions: a divide is not written here')
    }
    out.push(e)
  }
  return out
}

// ─── The figure ──────────────────────────────────────────────────────────────

/** One machine, as a row of the figure. */
export type MachineRow = {
  /** Over the row: "Machine A: × 3, then + 4". */
  heading?: string
  /** The boxes, left to right as drawn. One or two. */
  boxes: readonly string[]
  /**
   * The numbers along the row, left to right: one more than the boxes. '' leaves
   * a place empty, '?' marks the one being looked for.
   */
  values: readonly string[]
  /** The arrows point left, and the numbers arrive right to left. */
  back?: boolean
  /** A box the student is looking for: drawn dashed. */
  unknown?: readonly number[]
  /**
   * Boxes left out: no box, no label, and no arrow on its far side. A row that
   * works back only part of the way — through the last box, to the gap under a
   * missing first box — hides the box it does not reach.
   */
  hidden?: readonly number[]
  /**
   * Seconds before this row's number sets off. Absent: no animation, the
   * finished row — which is what a still figure, a print or reduced motion sees.
   */
  start?: number
}

/** Twelve squares across, the widest the page shows at full size. One square is one axis unit. */
export const MACHINE_WIDTH = 12
/** Lengths across, in squares: a box, an arrow at either end, and an arrow between two boxes. */
const BOX = 2
const END = 2
const MID = 4
/** Each row: a line for its heading, the boxes, and a line above them for the numbers. */
const BOX_H = 1.1
const ROW_H = 3.2
/** The gap between one place being reached and the next. */
export const BOX_EVERY = 0.6

/** Where a row's pieces sit across: each box's left edge, and each number's centre. */
export function machineLayout(boxes: number): { boxAt: number[]; valueAt: number[] } {
  if (boxes < 1 || boxes > 2) throw new Error(`a machine row holds one or two boxes, not ${boxes}`)
  const width = 2 * END + boxes * BOX + (boxes - 1) * MID
  let x = (MACHINE_WIDTH - width) / 2
  const valueAt = [x + END / 2]
  const boxAt: number[] = []
  x += END
  for (let k = 0; k < boxes; k++) {
    boxAt.push(x)
    x += BOX
    const gap = k === boxes - 1 ? END : MID
    valueAt.push(x + gap / 2)
    x += gap
  }
  return { boxAt, valueAt }
}

/** When each number along a row arrives, in the order the row is read (left to right). */
export function arrivals(row: MachineRow): (number | undefined)[] {
  const n = row.values.length
  if (row.start === undefined) return row.values.map(() => undefined)
  return row.values.map((_, k) => row.start! + BOX_EVERY * (row.back ? n - 1 - k : k))
}

const r4 = (v: number) => +v.toFixed(4)

export function machineGrid(rows: readonly MachineRow[]): RenderedGrid {
  const x: RenderedAxis = { min: 0, max: MACHINE_WIDTH, step: 1, label: '' }
  const height = Math.max(4, Math.ceil(rows.length * ROW_H))
  const y: RenderedAxis = { min: 0, max: height, step: 1, label: '' }
  const u = (vb: number) => r4(vb / CELL)
  const ink = `stroke="currentColor" stroke-width="${u(1.4)}"`
  const parts: string[] = []
  const labels: GridLabel[] = []

  rows.forEach((row, r) => {
    if (row.values.length !== row.boxes.length + 1) {
      throw new Error(`a row with ${row.boxes.length} boxes needs ${row.boxes.length + 1} numbers`)
    }
    const { boxAt, valueAt } = machineLayout(row.boxes.length)
    // Rows from the top down; y is up the page.
    const top = height - r * ROW_H - 0.3
    const boxY = top - 2.6
    const mid = boxY + BOX_H / 2
    const times = arrivals(row)

    if (row.heading) {
      labels.push({ x: fitLabel(MACHINE_WIDTH / 2, row.heading, x), y: top, text: row.heading, dy: 6 })
    }

    // The arrows: into the first box, between boxes, and out of the last.
    const last = row.boxes.length - 1
    const segments: [number, number][] = [[valueAt[0] - END / 2 + 0.15, boxAt[0] - 0.1]]
    for (let k = 0; k < last; k++) segments.push([boxAt[k] + BOX + 0.1, boxAt[k + 1] - 0.1])
    segments.push([boxAt[last] + BOX + 0.1, valueAt[last + 1] + END / 2 - 0.15])
    // A hidden end box takes its outer arrow with it; the arrow between boxes stays, ending at the gap.
    if (row.hidden?.includes(last) && last > 0) segments.pop()
    if (row.hidden?.includes(0)) segments.shift()
    for (const [a, b] of segments) {
      const [from, to] = row.back ? [b, a] : [a, b]
      const head = row.back ? 0.32 : -0.32
      parts.push(`<line x1="${r4(from)}" y1="${r4(mid)}" x2="${r4(to + head * 0.6)}" y2="${r4(mid)}" ${ink} stroke-opacity="0.75"/>`)
      parts.push(`<polygon points="${r4(to)},${r4(mid)} ${r4(to + head)},${r4(mid + 0.2)} ${r4(to + head)},${r4(mid - 0.2)}" `
        + 'fill="currentColor" fill-opacity="0.75"/>')
    }

    // The boxes. A box lights as the number reaches it.
    row.boxes.forEach((text, k) => {
      if (row.hidden?.includes(k)) return
      const dashed = row.unknown?.includes(k)
      const reach = row.back ? times[k + 1] : times[k]
      const fill = row.back ? colors.warning : colors.primary
      const anim = reach === undefined ? '' : animate('fill-opacity', [[0, 0], [reach + 0.2, 0], [reach + 0.45, 0.16]])
      parts.push(`<rect x="${r4(boxAt[k])}" y="${r4(boxY)}" width="${BOX}" height="${BOX_H}" rx="${u(4)}" `
        + `fill="${fill}" fill-opacity="${reach === undefined ? 0.1 : 0.16}" ${ink}`
        + `${dashed ? ` stroke-dasharray="${u(4)} ${u(3)}"` : ''}>${anim}</rect>`)
      labels.push({ x: r4(boxAt[k] + BOX / 2), y: r4(mid), text, dy: 5 })
    })

    // The numbers, over the arrows, each as the number reaches it.
    row.values.forEach((text, k) => {
      if (!text) return
      const at = times[k]
      labels.push({
        x: r4(fitLabel(valueAt[k], text, x)), y: r4(mid + BOX_H / 2), text, dy: -5,
        ...(at !== undefined ? { appear: r4(at) } : {}),
      })
    })
  })

  return {
    mode: 'points',
    x,
    y,
    background: parts.join(''),
    labels,
    showAxes: false,
    showGrid: false,
    elements: [],
    tolerance: 0.25,
  }
}

