import type { Block, TypedPart } from '../../data/investigations/types'
import { machineValues } from './machineBlock'

// ─────────────────────────────────────────────────────────────────────────────
// Which on-screen keyboard a lesson's number box asks a phone for.
//
// inputMode="decimal" gives an iPhone a pad of digits and a decimal point with
// NO minus key. A box that can hold a negative has to ask for something else,
// or a student on an iPhone cannot type the answer at all, and a section that
// only opens once a negative is tried never opens: function machines §2,
// straight lines §1 and §2, the substitution §3 tables (lesson review,
// 2026-12-24). Android's decimal pad has a minus, but the page cannot tell the
// two apart, so the rule is the same everywhere.
//
//   • A text box asks for the text keyboard, whose 123 layer has the minus —
//     as standard form's power box already did (Blocks.tsx).
//   • A type="number" box asks for nothing, which gives an iPhone the numbers-
//     and-punctuation keyboard, minus included.
//
// A box can hold a negative when anything it might be given is one: an answer,
// or a wrong answer worth naming, since a trap nobody can type never fires
// ("−100 is what you get if the minus in the power made the number negative").
// Decided per BLOCK, not per box, so the keyboard changing between two rows
// never says which answer is the negative one.
// ─────────────────────────────────────────────────────────────────────────────

/** True when any of these numbers is below zero. */
export function takesNegative(values: Iterable<number>): boolean {
  for (const v of values) if (v < 0) return true
  return false
}

/** The inputMode for a TEXT box that takes these numbers. */
export const numberKeypad = (values: Iterable<number>): 'decimal' | 'text' =>
  (takesNegative(values) ? 'text' : 'decimal')

/**
 * The inputMode for a type="number" box whose values run from `min`: its usual
 * pad, or none at all below zero, which on an iPhone is the keyboard with a
 * minus ("text" would open its letters).
 */
export const numberBoxKeypad = (min: number, pad: 'decimal' | 'numeric' = 'decimal'): 'decimal' | 'numeric' | undefined =>
  (min < 0 ? undefined : pad)

/**
 * Every number a typed box in this block might be given, answers and named
 * wrong answers both: a worked example's number steps, a pattern's rows, what
 * comes out of a machine's boxes. Not a ladder, whose rows are decided one at
 * a time (ladderKeypad), and not a box whose sign is chosen beside it — a
 * machine's or pattern's "+ / −" with its number.
 */
export function blockNumbers(block: Block): number[] {
  switch (block.kind) {
    case 'solve':
      return block.steps.flatMap(s => (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm
        && !s.ask.fraction
        ? [s.ask.answer, ...(s.ask.wrong ?? []).map(w => w.value)]
        : []))
    case 'pattern':
      return block.rows.flatMap(r => [r.answer, ...r.wrong.map(w => w.value)])
    case 'machine':
      return [...machineValues(block), ...block.wrongValues.flat().map(w => w.value)]
    default:
      return []
  }
}

/** Every number a typed prediction's boxes might be given. */
export const partNumbers = (parts: readonly TypedPart[]): number[] =>
  parts.flatMap(p => [p.answer, ...p.traps.map(t => t.value)])

/**
 * A ladder row's keyboard. Every row's answer is above zero, but a negative
 * power's row is where a student writes the power's minus into the number —
 * 10⁻² as −100 — which lib/skills/ladder.ts answers by name, so those rows get
 * the minus. They want the text keyboard anyway when the answer is a fraction
 * (any base but 10), whose / the number pad lacks.
 */
export const ladderKeypad = (power: number): 'decimal' | 'text' => (power < 0 ? 'text' : 'decimal')
