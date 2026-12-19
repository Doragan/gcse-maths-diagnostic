import type { Block } from '../../data/investigations/types'
import { readNumber } from './investigation'
import { fmt, machineGrid, opText, run, type Op } from './machine'
import type { RenderedGrid } from '../questions/gridDraw'

// ─────────────────────────────────────────────────────────────────────────────
// The function machine a student builds for an expression (data/investigations/
// types, `Block` kind 'machine'): what each box does, then what comes out of
// each. Marked here, drawn in app/skill/[slug]/investigate/Blocks.tsx.
//
// Steps run 0 … 2n − 1 for n boxes: step k < n is box k's operation and
// number; step n + j is the number coming out of box j.
// ─────────────────────────────────────────────────────────────────────────────

export type MachineBlock = Extract<Block, { kind: 'machine' }>

/** What a box can do, in the order the list offers them. */
export const BOX_KINDS = ['+', '−', '×', '÷'] as const

export type Reply = { unread: string } | { right: boolean; why: string; misconception: string }

export const machineSteps = (b: MachineBlock) => b.ops.length * 2

/** The numbers along the machine: the input, then out of each box. */
export const machineValues = (b: MachineBlock) => run(b.ops, b.input)

const same = (a: Op, b: Op) => a.kind === b.kind && Math.abs(a.by - b.by) < 1e-9

/** Box k as the student built it: the operation picked and the number typed. */
export function boxResponse(b: MachineBlock, k: number, kind: string, typed: string): Reply {
  if (!(BOX_KINDS as readonly string[]).includes(kind)) return { unread: 'Choose what the box does first.' }
  const by = readNumber(typed)
  if (by === null) return { unread: 'Type the number that goes with it too.' }
  const op = { kind, by } as Op
  if (same(op, b.ops[k])) return { right: true, why: '', misconception: '' }
  const named = b.wrongBoxes[k].find(w => same(w.value, op))
  if (named) return { right: false, why: named.why, misconception: named.misconception }
  return { right: false, why: `${opText(op)} isn't it. ${b.otherBox[k]}`, misconception: '' }
}

/** The number coming out of box j, the boxes being right. */
export function valueResponse(b: MachineBlock, j: number, typed: string): Reply {
  const v = readNumber(typed)
  if (v === null) return { unread: 'Type the number that comes out.' }
  const values = machineValues(b)
  if (Math.abs(v - values[j + 1]) < 1e-9) return { right: true, why: '', misconception: '' }
  const named = b.wrongValues[j].find(w => Math.abs(w.value - v) < 1e-9)
  if (named) return { right: false, why: named.why, misconception: named.misconception }
  return { right: false, why: `${fmt(v)} isn't it. Put ${fmt(values[j])} through ${opText(b.ops[j])}.`, misconception: '' }
}

/**
 * The machine when `at` steps are done: the boxes found so far, the rest
 * dashed and blank; then, once every box is in, the numbers as they are
 * typed, and the whole row run through when the last one is in.
 */
export function machineFigure(b: MachineBlock, at: number, start = 0.3): RenderedGrid {
  const n = b.ops.length
  const values = machineValues(b).map(fmt)
  values[0] = `${b.letter} = ${values[0]}`
  const found = Math.min(at, n)
  const boxes = b.ops.map((op, k) => (k < found ? opText(op) : '?'))
  const unknown = b.ops.flatMap((_, k) => (k < found ? [] : [k]))
  if (at >= 2 * n) return machineGrid([{ boxes, values, start }])
  const out = at - n
  const shown = values.map((v, j) => (j === 0 || (j - 1 < out) ? v : j === n ? '?' : ''))
  return machineGrid([{ boxes, values: shown, ...(unknown.length ? { unknown } : {}) }])
}
