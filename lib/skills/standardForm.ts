import type { TypeStandardFormAsk } from '../../data/investigations/types'
import type { TypedReply } from './typedExpression'

// ─────────────────────────────────────────────────────────────────────────────
// Marking what was typed at a solution's standard-form step (standard form,
// 2026-12-20). Several coded Foundation parts take an answer in standard form
// and need a checker that knows the notation: 3.2 × 10⁵ is right, 32 × 10⁴ has
// the right value and is not standard form, and 3.2 × 10⁴ is wrong.
//
// The box is two boxes, "□ × 10^□": the number, then a small raised one for
// the power, so nobody has to type × or a superscript on a phone. The page
// holds the two as one string, the number and the power with a line break
// between them (`boxes`), which a text box can never contain. A reply can also
// read the whole thing written out, 3.2 × 10^5, so the step's own named
// answers can be put through it as they are written.
//
// Values are compared exactly, as decimal digits and a power of ten, never as
// floating point: 0.1 + 0.2 is not 0.3 in a float, 1.1 × 3 is
// 3.3000000000000003, and a power of 10 from Math.pow need not be exact at all.
//
// What a student might type, and what each one gets:
//   - the answer, in standard form (3.70 for 3.7 as well): right;
//   - a named wrong answer, as written or, when what was typed is in standard
//     form, with the same value (1.89 × 10¹⁵ for a named 18.9 × 10¹⁴): its own
//     reply;
//   - the right value, not in standard form (32 × 10⁴): told it is the right
//     value but the first number must be at least 1 and less than 10. It counts
//     as a try: the question asked for standard form, and a paper gives the
//     mark only for that;
//   - a wrong value with a first number outside 1 to 10 (37 × 10⁻⁴): told it
//     is not standard form, without saying whether the value is right. A try;
//   - any other wrong answer: the move;
//   - a box left empty, a number that cannot be read, a power that is not a
//     whole number: told how to fill the boxes, and NOT counted as a try. It is
//     about how to write it, not the maths.
// None of these may give the answer away.
// ─────────────────────────────────────────────────────────────────────────────

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻',
}
export const FROM_SUPERSCRIPT: Record<string, string> = Object.fromEntries(Object.entries(SUPERSCRIPT).map(([k, v]) => [v, k]))

/** A power written raised: 7 → ⁷, −4 → ⁻⁴. */
export function sup(n: number): string {
  return String(n).split('').map(c => SUPERSCRIPT[c]).join('')
}

/** A number in standard form as the page writes it: 3.4 × 10⁷. */
export const sfText = (first: string, power: number): string => `${first} × 10${sup(power)}`

/**
 * A decimal held exactly: `digits` × 10^`exp`, with no zeros at either end of
 * the digits (0 is the digits '0', exp 0). 3.40 is ('34', −1); 52 000 is ('52', 3).
 */
export type Exact = { negative: boolean; digits: string; exp: number }

/**
 * A number as typed, held exactly: a sign, figures, and a point if it has one.
 * A real minus (−) or a dash reads as a minus. Null for anything else: no
 * spaces, commas or letters inside it.
 */
export function readDecimal(raw: string): Exact | null {
  const m = /^([-−–]?)(\d*)(?:\.(\d*))?$/.exec(raw.trim())
  if (!m || (m[2] === '' && (m[3] ?? '') === '')) return null
  const whole = m[2]
  const frac = m[3] ?? ''
  return exact(m[1] !== '', `${whole}${frac}`, frac.length === 0 ? 0 : -frac.length)
}

/** Digits and a power of ten, trimmed of the zeros at both ends so one value is held one way. */
function exact(negative: boolean, digits: string, exp: number): Exact {
  let d = digits.replace(/^0+/, '')
  let e = exp
  while (d.endsWith('0')) {
    d = d.slice(0, -1)
    e++
  }
  if (d === '') return { negative: false, digits: '0', exp: 0 }
  return { negative, digits: d, exp: e }
}

/** The value times 10 to a power: moving the point, which is exact. */
export const timesTen = (x: Exact, power: number): Exact => (x.digits === '0' ? x : { ...x, exp: x.exp + power })

export const sameValue = (a: Exact, b: Exact): boolean =>
  a.negative === b.negative && a.digits === b.digits && a.exp === b.exp

/** Whether a number may be the first number of standard form: at least 1 and less than 10, either sign. */
export function inRange(x: Exact): boolean {
  if (x.digits === '0') return false
  // The value's first figure is in the units place exactly when the point
  // falls straight after it.
  return x.digits.length - 1 + x.exp === 0
}

/**
 * A value written as an ordinary number, figures grouped in threes with a
 * space that never breaks from 10 000 up, as the page writes them: 34 000 000,
 * 5200, 0.00061.
 */
export function ordinaryText(x: Exact): string {
  const sign = x.negative ? '−' : ''
  if (x.exp >= 0) {
    const whole = x.digits + '0'.repeat(x.exp)
    return sign + grouped(whole)
  }
  const places = -x.exp
  const padded = x.digits.padStart(places + 1, '0')
  return `${sign}${grouped(padded.slice(0, -places))}.${padded.slice(-places)}`
}

/**
 * The gap between groups of three figures: a space that never breaks, so 4 900 000
 * is never split across two lines of a phone's narrow card (seen on the page,
 * 2026-12-20: "4 900" at the end of one line and "000" on the next).
 */
export const GAP = '\u00a0'

/** Figures of a whole number in threes, from 10 000 up: 52000 → 52 000, 5200 → 5200. */
function grouped(whole: string): string {
  if (whole.length < 5) return whole
  return whole.replace(/\B(?=(\d{3})+$)/g, GAP)
}

/** A number as the page writes it: 52 000, 5200, 0.00052. */
export const numberText = (n: number): string => ordinaryText(readDecimal(String(n)) ?? exact(false, '0', 0))

/**
 * A whole number typed with its thousands grouped, as the page writes them:
 * 52 000 (with a space of either kind), or 52,000. Null if it is not that. The
 * groups must be threes, and the gaps all one kind, so
 * 1,5 (a decimal comma) and 52 00 are not read as thousands.
 */
export function groupedNumber(raw: string): number | null {
  const m = /^([-−]?)(\d{1,3}(?:([ ,\u00a0\u202f])\d{3})(?:\3\d{3})*)(\.\d+)?$/.exec(raw.trim())
  if (!m) return null
  return Number(`${m[1] ? '-' : ''}${m[2].replace(/[ ,\u00a0\u202f]/g, '')}${m[4] ?? ''}`)
}

// ─── The two boxes ───────────────────────────────────────────────────────────

/** The number box and the power box, held by the page as one string. */
export const boxes = (first: string, power: string): string => `${first}\n${power}`

/** What is in each box. */
export type Boxes = { first: string; power: string }

/**
 * Something written out in standard form: 3.2 × 10⁵, 3.2 x 10^5, 3.2*10^-5,
 * 3.2 × 10^{−5}. The first number and the power as written, or null.
 */
function writtenOut(raw: string): Boxes | null {
  const s = raw.trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/g, c => FROM_SUPERSCRIPT[c])
  // The superscripts are now plain figures straight after the 10.
  const m = /^(\S+?)\s*[×x*X]\s*10\s*(?:\^\s*\{?\s*([-−–]?\s*\d+)\s*\}?|([-−–]?\d+))$/.exec(s)
  if (!m) return null
  return { first: m[1], power: (m[2] ?? m[3]).replace(/\s/g, '') }
}

/**
 * What was typed, as the number box and the power box: from the page's two
 * boxes, or from standard form written out. Written all in the first box with
 * the power box empty, it is read as written: a keyboard can type it that way.
 */
export function readBoxes(typed: string): Boxes {
  if (typed.includes('\n')) {
    const [first, power] = typed.split('\n')
    const b = { first: first.trim(), power: (power ?? '').trim() }
    if (b.power === '') return writtenOut(b.first) ?? b
    return b
  }
  return writtenOut(typed) ?? { first: typed.trim(), power: '' }
}

/** The power typed in the small box, as a whole number, or null. */
export function readPower(raw: string): number | null {
  const m = /^([-−–+]?)(\d{1,3})$/.exec(raw.trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/g, c => FROM_SUPERSCRIPT[c]))
  if (!m) return null
  const n = Number(m[2])
  return m[1] && m[1] !== '+' && n !== 0 ? -n : n
}

/** A number in standard form read exactly, from boxes or written out, or null if either part cannot be read. */
export type StandardFormRead = { first: Exact; power: number; value: Exact }
export function readStandardForm(typed: string): StandardFormRead | null {
  const b = readBoxes(typed)
  const first = readDecimal(b.first)
  const power = readPower(b.power)
  if (!first || power === null) return null
  return { first, power, value: timesTen(first, power) }
}

/** What the student typed, as a reply can say it back: 32 × 10⁴, with a real minus. */
export function said(typed: string): string {
  const b = readBoxes(typed)
  const power = readPower(b.power)
  const first = b.first.replace(/[-–]/g, '−')
  return power === null ? first : sfText(first, power)
}

/** Whether two reads are the same number written the same way: 3.70 × 10⁴ is 3.7 × 10⁴, 37 × 10³ is not. */
const sameAsWritten = (a: StandardFormRead, b: StandardFormRead) => sameValue(a.first, b.first) && a.power === b.power

/** The reply to what was typed at a standard-form step. Empty boxes are the caller's to refuse. */
export function standardFormReply(ask: TypeStandardFormAsk, move: string, typed: string): TypedReply {
  const b = readBoxes(typed)
  const notCounted = (why: string): TypedReply => ({ right: false, why, misconception: '', counted: false })
  if (b.first === '') return notCounted('Type the number that goes before × 10 in the first box.')
  const first = readDecimal(b.first)
  if (!first) {
    return notCounted(`${b.first.replace(/-/g, '−')} can't be read as a number. Type just the number that goes before × 10 in the first box.`)
  }
  if (b.power === '') return notCounted('Type the power of 10 in the small raised box after × 10.')
  const power = readPower(b.power)
  if (power === null) {
    return notCounted(`${b.power.replace(/-/g, '−')} can't be read as a power of 10. Type a whole number in the small raised box, `
      + 'with a minus in front if the power is negative.')
  }
  const read: StandardFormRead = { first, power, value: timesTen(first, power) }
  const answer = readStandardForm(ask.answer)
  if (answer && sameValue(read.value, answer.value) && inRange(first)) return { right: true, why: '', misconception: '', counted: true }
  const shown = said(typed)
  if (answer && sameValue(read.value, answer.value)) {
    // A step can say why its own answer is not in standard form yet: 14 × 10⁶
    // after adding 5 and 9 is ten pieces and more, so the power goes up. The
    // slip is the same one, so it is named here and not by the step.
    const own = (ask.wrong ?? []).find(w => { const r = readStandardForm(w.value); return r !== null && sameAsWritten(r, read) })
    if (own) return { right: false, why: own.why, misconception: 'answer_not_in_requested_form', counted: true }
    return {
      right: false,
      why: `${shown} has the right value, but it is not in standard form yet: the first number must be at least 1 and less than 10.`,
      misconception: 'answer_not_in_requested_form',
      counted: true,
    }
  }
  // As written, or by value when what was typed is in standard form: a named
  // 18.9 × 10¹⁴ (the speed multiplied in) is the same slip as 1.89 × 10¹⁵, put
  // right into standard form afterwards. Not by value otherwise: 37 × 10⁻⁵ has
  // the value of "counted the zeros", 3.7 × 10⁻⁴, but counted right and was
  // never put into standard form.
  const named = (ask.wrong ?? []).find(w => {
    const r = readStandardForm(w.value)
    return r !== null && (sameAsWritten(r, read) || (inRange(first) && sameValue(r.value, read.value)))
  })
  if (named) {
    // Opened with it as the student typed it: 3.70 × 10⁴ is answered "3.70 × 10⁴ is…".
    const why = named.why.startsWith(`${named.value} `) ? `${shown}${named.why.slice(named.value.length)}` : named.why
    return { right: false, why, misconception: named.misconception, counted: true }
  }
  if (!inRange(first)) {
    return {
      right: false,
      why: `${shown} is not in standard form: the first number must be at least 1 and less than 10.`,
      misconception: '',
      counted: true,
    }
  }
  return { right: false, why: `${move}.`, misconception: '', counted: true }
}
