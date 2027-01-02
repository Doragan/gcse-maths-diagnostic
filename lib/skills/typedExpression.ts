import type { SolveStep, TypeExpressionAsk } from '../../data/investigations/types'
import { checkAnswer, normalise } from '../questions/answerChecker'
import { sameAlgebraicValue } from '../questions/expressionEquivalence'
import { typedResponse, typedSum } from './investigation'
import { clockReply } from './clockTime'
import { groupedNumber, standardFormReply } from './standardForm'
import { fractionReply } from './typedFraction'
import { ruleReply } from './typedRule'

// ─────────────────────────────────────────────────────────────────────────────
// Marking what was typed at a solution's 'type' step — a number, or an
// algebraic expression (simplifying expressions, 2026-12-16).
//
// An expression is marked by the bank's own grader (checkAnswer, 'expression',
// simplest form required), so the page and practice agree on what is right:
// `12ba`, `12 × a × b` and `6x^2` are, `6xx` and `3a + 2b + a` are not. The
// step's named wrong answers go to it as traps, so the grader's equivalence
// matching finds them however they are written: `5ba` is answered as `5ab`.
//
// Three things the grader only says no to get their own words here:
//   - equal to the answer but not simplified (`3a + 2b + a`, `6xx`);
//   - a number after a letter (`ba12`, `6x2`), which can be read two ways;
//   - (numbers) a sum typed out, or not a number at all.
// None of them may give the answer away, and the second and third are not
// counted as a try: they are about how to write it, not the maths.
// ─────────────────────────────────────────────────────────────────────────────

/** What to say to what was typed at a step. */
export type TypedReply = {
  right: boolean
  /** '' when right. Opens with what the student typed. */
  why: string
  misconception: string
  /**
   * A real try, for the page's events and the "Show me" count. False for an
   * answer only written in a way that cannot be read.
   */
  counted: boolean
}

/** Whether the box needs a ² key beside it: the answer has a square in it, and a phone has no ^ to hand. */
export function wantsSquareKey(ask: SolveStep['ask']): boolean {
  return ask?.kind === 'type' && ask.expression === true && /²|\^2/.test(ask.answer)
}

/**
 * What the student typed, as a response can say it back: a real minus and
 * times sign, and none of the page's markup characters (prose() reads *x* as
 * italics and {a/b} as a fraction).
 */
export function shownAs(typed: string): string {
  return typed.trim().replace(/\*/g, '×').replace(/-/g, '−').replace(/[{}]/g, '').replace(/\s+/g, ' ')
}

/** The terms of what was typed, signs and spaces dropped: `3a + 2b - a` → 3a, 2b, a. */
const termsOf = (typed: string) => typed.replace(/\s/g, '').split(/[+\-−]/).filter(Boolean)

/**
 * A number written after a letter, which the grader will not guess at: `ba12`
 * (12ab, number last) or `6x2` (6x², the power without its ^). Null when every
 * term is written number first.
 */
export function numberAfterLetter(typed: string, squareKey: boolean): string | null {
  const terms = termsOf(typed).filter(t => /[a-z]\d/i.test(t))
  if (terms.length === 0) return null
  // A single 2 or 3 straight after a letter, at the end, is a power without its ^.
  if (terms.some(t => /[a-z][23]$/i.test(t))) {
    return `${shownAs(typed)} has a number straight after a letter, which reads as multiplying by it. `
      + `Write a power with ^${squareKey ? ', or with the ² key beside the box' : ''}.`
  }
  return `${shownAs(typed)} has its number after the letters. Write the number first, then the letters.`
}

/** A letter multiplied by itself inside one term: `6xx`, `10aab`, `2x × x`. */
const letterTwiceInATerm = (typed: string) =>
  termsOf(typed).some(t => {
    const letters = t.toLowerCase().match(/[a-z]/g) ?? []
    return new Set(letters).size < letters.length
  })

/** The reply to an expression typed at an expression step. Empty input is the caller's to refuse. */
export function expressionReply(ask: TypeExpressionAsk, move: string, typed: string): TypedReply {
  const traps = (ask.wrong ?? []).map(w => ({ answer: w.value, response: w.why, misconception: w.misconception || null }))
  const r = checkAnswer(typed, ask.answer, 'expression', null, traps, true)
  if (r.correct) return { right: true, why: '', misconception: '', counted: true }
  // A named wrong answer, however it is written. The grader's own message is
  // never shown: some of them name the answer ("Did you mean 6x^2?").
  if (r.trap?.response) return { right: false, why: r.trap.response, misconception: r.trap.misconception ?? '', counted: true }
  const notation = numberAfterLetter(typed, wantsSquareKey(ask))
  if (notation) return { right: false, why: notation, misconception: '', counted: false }
  if (sameAlgebraicValue(normalise(typed), normalise(ask.answer))) {
    // A bracket, as 2(5x + 3y) for a perimeter: its like terms are collected,
    // so "collect the like terms" was untrue (review, 2026-12-24).
    if (/[()]/.test(typed)) {
      return {
        right: false,
        why: `${shownAs(typed)} has the right value, but the question wants it without brackets: multiply the bracket out.`,
        misconception: '',
        counted: true,
      }
    }
    return {
      right: false,
      why: `${shownAs(typed)} has the right value, but it is not simplified yet. `
        + (letterTwiceInATerm(typed)
          ? 'A letter multiplied by itself is written as a power: x × x is x².'
          : 'Collect the like terms, so each kind of term is written once.'),
      misconception: '',
      counted: true,
    }
  }
  return { right: false, why: `${move}.`, misconception: '', counted: true }
}

/**
 * The reply to what was typed at a 'type' step, or null for an empty box or a
 * step that is not typed. Numbers keep the investigations' replies exactly (and
 * now read 52 000 and 52,000 too); a clock time is marked by
 * lib/skills/clockTime.ts, standard form by lib/skills/standardForm.ts, and a
 * fraction by lib/skills/typedFraction.ts.
 */
export function typedReply(step: SolveStep, raw: string): TypedReply | null {
  const typed = raw.trim()
  if (step.ask?.kind === 'rule') return typed === '' ? null : ruleReply(step.ask, typed)
  if (step.ask?.kind !== 'type' || typed === '') return null
  if (step.ask.expression) return expressionReply(step.ask, step.move, typed)
  if (step.ask.clock) return clockReply(step.ask, step.move, typed)
  if (step.ask.standardForm) return standardFormReply(step.ask, step.move, raw)
  if (step.ask.fraction) return fractionReply(step.ask, step.move, raw)
  // A whole number typed with its thousands grouped, 52 000 or 52,000, as the
  // page writes them and as practice accepts them. It used to be told it was
  // not a number (standard form, 2026-12-20). Anything Number() reads is read
  // as before.
  const v = groupedNumber(typed) ?? Number(typed.replace(/−/g, '-'))
  if (!Number.isFinite(v)) {
    // A sum typed out — 11+7 — is the line before, not its answer. The box
    // was a number box, which threw the "+" away and left Check greyed out,
    // so nothing happened at all (review, 2026-12-01). Now it says so.
    return {
      right: false,
      why: typedSum(typed) ? `Work out ${typed}, and type the single number it comes to.` : `${typed} is not a number.`,
      misconception: '',
      counted: false,
    }
  }
  return { ...typedResponse(step, v), counted: true }
}
