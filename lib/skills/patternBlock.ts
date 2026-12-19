import type { Block } from '../../data/investigations/types'
import { readNumber } from './investigation'
import { fmt, opText, type Op } from './machine'
import type { Reply } from './machineBlock'

// ─────────────────────────────────────────────────────────────────────────────
// A pattern carried on past where it is comfortable (data/investigations/types,
// `Block` kind 'pattern'): one letter goes down a row at a time, the student
// works out each row, and partway down says how the answer changes from one
// row to the next. The rows after that carry the same change on — for
// substitution, through 0 and into negative numbers, which is WHY taking away
// a negative number is like adding (review, 2026-12-19). Marked here, drawn in
// app/skill/[slug]/investigate/Blocks.tsx.
//
// Steps run 0 … rows: the first `stepAfter` rows, then the change between rows,
// then the rest of the rows.
// ─────────────────────────────────────────────────────────────────────────────

export type PatternBlock = Extract<Block, { kind: 'pattern' }>

/** What the change between rows can be, in the order the list offers them. */
export const STEP_KINDS = ['+', '−'] as const

export const patternSteps = (b: PatternBlock) => b.rows.length + 1

/** What step `at` asks for: a row (by its index), or the change between rows. */
export function patternStep(b: PatternBlock, at: number): { kind: 'row'; row: number } | { kind: 'step' } | null {
  if (at < 0 || at >= patternSteps(b)) return null
  if (at < b.stepAfter) return { kind: 'row', row: at }
  if (at === b.stepAfter) return { kind: 'step' }
  return { kind: 'row', row: at - 1 }
}

/** The rows on screen when `at` steps are done: every row worked, and the live one. */
export function rowsShown(b: PatternBlock, at: number): number {
  const s = patternStep(b, at)
  if (s === null) return b.rows.length
  return s.kind === 'row' ? s.row + 1 : b.stepAfter
}

/** The change between rows, as a signed number: + 3 is 3, − 3 is −3. */
export const signed = (op: Op) => (op.kind === '−' ? -op.by : op.by)

/** Row r's answer as typed. */
export function rowResponse(b: PatternBlock, r: number, typed: string): Reply {
  const v = readNumber(typed)
  if (v === null) return { unread: 'Type the number first.' }
  const row = b.rows[r]
  if (Math.abs(v - row.answer) < 1e-9) return { right: true, why: '', misconception: '' }
  const named = row.wrong.find(w => Math.abs(w.value - v) < 1e-9)
  if (named) return { right: false, why: named.why, misconception: named.misconception }
  const past = r >= b.stepAfter ? ', or carry the pattern on' : ''
  return { right: false, why: `${fmt(v)} isn't it. Work out ${row.line}${past}.`, misconception: '' }
}

/** The change between rows, as the student built it: + or −, and a number. */
export function stepResponse(b: PatternBlock, kind: string, typed: string): Reply {
  if (!(STEP_KINDS as readonly string[]).includes(kind)) return { unread: 'Choose + or − first.' }
  const by = readNumber(typed)
  if (by === null) return { unread: 'Type the number that goes with it too.' }
  const op = { kind, by } as Op
  if (signed(op) === signed(b.step.op)) return { right: true, why: '', misconception: '' }
  const named = b.step.wrong.find(w => signed(w.value) === signed(op))
  if (named) return { right: false, why: named.why, misconception: named.misconception }
  return { right: false, why: `${opText(op)} isn't it. ${b.step.other}`, misconception: '' }
}
