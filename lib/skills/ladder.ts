import type { Block } from '../../data/investigations/types'
import { readNumber, typedSum } from './investigation'

// ─────────────────────────────────────────────────────────────────────────────
// The ladder (data/investigations/types, `Block` kind 'ladder'): the powers of
// one base, a row each, typed by the student — up from the row on screen, then
// what takes a row up and what takes it down, said in their own words, then
// on down past the first power.
//
// Everything here is pure: what the steps are, what a row's number is, and the
// response to whatever was typed. The page (investigate/Blocks.tsx) only draws.
// ─────────────────────────────────────────────────────────────────────────────

export type Ladder = Extract<Block, { kind: 'ladder' }>

/** One thing the student does, in order: a row to type, or a rule to say. */
export type LadderStep = { kind: 'row'; n: number } | { kind: 'rule'; dir: 'up' | 'down' }

export type LadderReply = { right: boolean; why: string; misconception: string }

/** The rules a ladder asks for: both, unless it says which. */
export const ladderRules = (b: Ladder): readonly ('up' | 'down')[] => b.rules ?? ['up', 'down']

/** The up rows, the rule up, the rule down (or only the ones asked), then the down rows. */
export const ladderSteps = (b: Ladder): LadderStep[] => [
  ...b.up.map(n => ({ kind: 'row' as const, n })),
  ...(['up', 'down'] as const).filter(dir => ladderRules(b).includes(dir)).map(dir => ({ kind: 'rule' as const, dir })),
  ...b.down.map(n => ({ kind: 'row' as const, n })),
]

const SUP: Readonly<Record<string, string>> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻',
}
/** bⁿ as the page writes it: 10⁻². */
export const powerName = (base: number, n: number) => `${base}${String(n).split('').map(c => SUP[c] ?? c).join('')}`

/** bⁿ as a number. Exact for the whole powers; 1/bⁿ for the negative ones. */
export const powerValue = (base: number, n: number) => (n >= 0 ? base ** n : 1 / base ** -n)

/** A number as the ladder shows it: no float noise, a real minus. */
export const show = (v: number) => String(+v.toFixed(6)).replace('-', '−')

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))

/**
 * The working beside a row, before its number: b × b × b for a positive power
 * — b¹ is one b on its own, even when it is reached coming down, so the
 * multiplications run unbroken from the top to b¹ (review, 2026-12-04) — and
 * the row above ÷ b from b⁰ down, where there is nothing left to multiply.
 */
export function rowWorking(b: Ladder, n: number): string {
  if (n >= 1) return Array.from({ length: n }, () => String(b.base)).join(' × ')
  return `${valueText(b, n + 1)} ÷ ${b.base}`
}

/**
 * bⁿ as the working writes it: whole for a positive power; below 1, a decimal
 * for 10 (0.01) and a fraction for any other base ({1/9}) — 1/3 never stops
 * as a decimal, and a fraction is what the paper asks for.
 */
export function valueText(b: Ladder, n: number): string {
  if (n >= 0 || b.base === 10) return show(powerValue(b.base, n))
  return `{1/${b.base ** -n}}`
}

/**
 * A row's number as the ladder shows it once it is in. A negative power of 10
 * shows the fraction too — 0.01 = {1/100}; any other base is a fraction already.
 */
export function rowValue(b: Ladder, n: number): string {
  const v = valueText(b, n)
  return n < 0 && b.base === 10 ? `${v} = {1/${b.base ** -n}}` : v
}

/** Whether a row's box wants a fraction: a negative power of any base but 10. */
export const wantsFraction = (b: Ladder, n: number) => n < 0 && b.base !== 10

/** A fraction typed as a number, 1/10: not a sum still to work out. */
const SIMPLE_FRACTION = /^\s*\d+\s*\/\s*\d+\s*$/

/** "two 10s", not "2 10s". */
const COUNT: Readonly<Record<number, string>> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' }

/** The integer m with bᵐ = v, if there is one in reach. */
function powerOf(base: number, v: number): number | null {
  for (let m = -8; m <= 8; m++) if (close(v, powerValue(base, m))) return m
  return null
}

/**
 * What a student typed in a row's box, as a number. Thousands may be written
 * with commas or spaces (10,000); a fraction is fine (1/10).
 */
export const readRow = (raw: string) => readNumber(raw.replace(/(\d)[,\s](?=\d{3}\b)/g, '$1'))

/**
 * The response to a row typed. Null when nothing readable was typed — the page
 * says what to type instead. Never gives the number: only the working, which
 * is already on screen.
 */
export function ladderRowResponse(b: Ladder, n: number, raw: string): LadderReply | { unread: string } {
  // A fraction is a number here (1/10 for 10⁻¹); any other sum — the working
  // typed back, 1 ÷ 10 — is not yet worked out.
  if (typedSum(raw) && !SIMPLE_FRACTION.test(raw)) return { unread: 'Work it out, and type the number it makes.' }
  const value = readRow(raw)
  if (value === null) return { unread: 'Type a number: a whole number, a decimal, or a fraction with / for the line.' }
  const { base } = b
  const want = powerValue(base, n)
  const right = (why = '') => ({ right: true, why, misconception: '' })
  const wrong = (why: string, misconception = '') => ({ right: false, why, misconception })
  if (close(value, want)) return right()
  const name = powerName(base, n)

  if (n >= 1) {
    const working = rowWorking(b, n)
    if (n === 1) {
      const m = powerOf(base, value)
      return wrong(`${m === null ? '' : `That's ${powerName(base, m)}. `}${name} is one ${base} on its own, with nothing to multiply it by.`)
    }
    if (n >= 2 && close(value, base * n)) {
      return wrong(`That's ${base} × ${n}. ${name} is ${COUNT[n] ?? n} ${base}s multiplied together: ${working}.`,
        'power_confused_with_multiply')
    }
    const m = powerOf(base, value)
    if (m !== null) return wrong(`That's ${powerName(base, m)}. Count the ${base}s: ${working}.`)
    return wrong(`Multiply it out a step at a time: ${working}.`)
  }

  const prev = powerValue(base, n + 1)
  const division = rowWorking(b, n)
  // 0.33 for {1/3}: the right number, rounded. Asked again as a fraction.
  if (wantsFraction(b, n) && Math.abs(value - want) < 0.02 * want) {
    return { unread: 'That is close, but rounded. Type it as a fraction, with / for the line, so it is exact.' }
  }
  if (close(value, prev - base)) {
    return wrong(`That's ${valueText(b, n + 1)} − ${base}. Going down a row divides by ${base}: ${division}.`,
      'added_instead_of_operating')
  }
  if (n < 0 && close(value, -(base ** -n))) {
    return wrong(`That's −${base ** -n}, as if the minus in the power made the number negative. `
      + `It is still one row down: ${division}, and that is above 0.`, 'sign_error')
  }
  if (n < 0 && close(value, -want)) {
    return wrong(`The rows are getting smaller, but not below 0: ${division} is a small positive number.`,
      'sign_error')
  }
  if (n !== 0 && close(value, base * n)) {
    return wrong(`That's ${base} × ${show(n)}. A power isn't a multiplication: one row down is ${division}.`,
      'power_confused_with_multiply')
  }
  if (value < 0) {
    return wrong(`Dividing a positive number makes it smaller, never negative: ${division} is above 0.`, 'sign_error')
  }
  if (value === 0) {
    return wrong(`${division} isn't 0. Dividing makes a number smaller, but something is always left.`)
  }
  const m = powerOf(base, value)
  if (m === n + 1) return wrong(`That's the row above again. Divide it by ${base}: ${division}.`)
  if (m !== null && m < n) {
    return wrong(`That's divided by ${base} ${n + 1 - m === 2 ? 'twice' : `${n + 1 - m} times`}. `
      + `One row down is just once: ${division}.`)
  }
  return wrong(`Divide the row above by ${base}: ${division}.`)
}

// ─── The rule, in the student's own words ────────────────────────────────────

export type Op = '×' | '÷' | '+' | '−'

/**
 * What a student wrote for "what do you do to go up (or down) a row", read
 * into one of:
 *   - a calculation: an operation and its number (null when no number given);
 *   - "put a 0 on the end" or "take a 0 off" — the shortcut, not a calculation;
 *   - "the decimal point / digits move" — what happens, not the calculation;
 *   - "the power goes up" — about the power, not the number;
 *   - more than one operation at once.
 * Null for anything else.
 */
export type ReadRule =
  | { kind: 'op'; op: Op; k: number | null }
  | { kind: 'zeroOn' }
  | { kind: 'zeroOff' }
  | { kind: 'digits' }
  | { kind: 'power' }
  | { kind: 'mixed' }

const WORD_NUMBERS: Readonly<Record<string, number>> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  hundred: 100, thousand: 1000,
}

/** "a third", "one quarter", "two thirds": the words, how many of them, and what they are parts of. */
const PART_WORDS: Readonly<Record<string, number>> = {
  half: 2, halve: 2, third: 3, quarter: 4, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  hundredth: 100,
}
const PART = new RegExp(`(?:\\b(\\d+|${Object.keys(WORD_NUMBERS).join('|')})\\s+)?\\b(${Object.keys(PART_WORDS).join('|')})s?\\b`)

/**
 * A fraction said in words. "halve it" and "it halves" are the verb, read as
 * an operation; "in halves" is not.
 */
function readPart(t: string): { n: number; den: number; at: number } | null {
  const m = PART.exec(t)
  if (!m || (m[2] === 'halve' && !/\b(in|into) halves\b/.test(t))) return null
  return { n: m[1] === undefined ? 1 : WORD_NUMBERS[m[1]] ?? Number(m[1]), den: PART_WORDS[m[2]], at: m.index }
}

export function readRule(raw: string): ReadRule | null {
  const t = raw.toLowerCase()
    .replace(/[‐‑‒–—−]/g, '-')
    // An x beside a number, or alone, is a times sign: x10, 10 x, "x by ten".
    .replace(/(^|[\s\d])x(?=[\s\d.]|$)/g, '$1×')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return null
  const numbers: string[] = t.match(/\d*\.?\d+/g) ?? []

  // Each operation, and where it is first written: the number it goes with is
  // the one after it ("100 × 10 = 1000" multiplies by 10, not 100).
  const OPS: readonly [Op, RegExp][] = [
    ['×', /×|\*|\btimes\b|\bmultipl|\bproduct\b|\bdoubl|\btripl|\btrebl|\bquadrupl/],
    ['÷', /÷|\bdivid|\bsplit|\bshare|\bhalv/],
    ['+', /\+|\badd|\bplus\b|\bincreas/],
    // "take" alone is not a minus: "take the number and times it by 10".
    ['−', /\bminus\b|\bsubtract|\btake (away|off)\b|\btakeaway\b|\bdecreas|\bdeduct|(^|\s)-\s*\d/],
  ]
  // "in halves" says what the pieces are, not what to do. Blanked out at the same
  // length, so the positions still fit t. (Not a lookbehind: see noLookbehind.test.ts.)
  const said = t.replace(/\b(in|into) halv/g, '$1 ____')
  const found = OPS.map(([op, re]) => ({ op, at: re.exec(said) })).filter(f => f.at !== null)
  const scaling = found.filter(f => f.op === '×' || f.op === '÷')

  // The shortcut — unless a calculation that does it is written too ("× 10
  // adds a 0" is the rule). First, because "add a 0" would read as + 0.
  const zero = numbers.includes('0') || /\b(zero(e?s)?|noughts?)\b/.test(t)
  if (zero && scaling.length === 0) {
    if (/\b(remove|take|takes|taking|knock|cross|delete|lose|drop|chop|rid|less|fewer|off)\b/.test(t)) return { kind: 'zeroOff' }
    if (/\b(add|adds|adding|put|puts|stick|another|extra|more|end|on|onto|gains?)\b/.test(t)) return { kind: 'zeroOn' }
  }
  // Said alongside a multiplication, "adds a 0" describes it; it is not a second operation.
  const ops = zero && scaling.length > 0 ? scaling : found
  // "10 times smaller" is how plenty of people say ÷ 10.
  if (ops.length === 1 && ops[0].op === '×' && /\b(smaller|less)\b/.test(t)) ops[0] = { ...ops[0], op: '÷' }
  // A slash with no number before it divides: "/10". With one, it is a fraction (× 1/10).
  const fraction = /(\d*\.?\d+)\s*\/\s*(\d*\.?\d+)/.exec(t)
  const slash = /(^|[^\d\s])\s*\/\s*\d|^\/\s*\d/.exec(t)
  if (ops.length === 0 && slash) ops.push({ op: '÷', at: slash })
  const part = readPart(t)
  if (ops.length === 0 && numbers.length > 0 && !part) {
    const more = /\b(more|bigger|larger)\b/.exec(t)
    const less = /\b(less|fewer)\b/.exec(t)
    if (more) ops.push({ op: '+', at: more })
    else if (less) ops.push({ op: '−', at: less })
  }

  const talksPower = /\b(power|powers|index|indices|exponent)\b/.test(t)
  const talksDigits = /\b(decimal|point|digits?|places?|columns?)\b/.test(t)
    && /\b(move|moves|moving|moved|shift|shifts|slide|slides|along|left|right|across)\b/.test(t)
  // A calculation that multiplies or divides is the answer, whatever else is said.
  if (scaling.length === 0 && talksPower) return { kind: 'power' }
  if (scaling.length === 0 && talksDigits) return { kind: 'digits' }
  // "Third it", "a third of the number above" (review, 2026-12-22). A third
  // smaller, or a third off, leaves two thirds: asked again as a calculation.
  if (ops.length === 0 && part) {
    if (/\b(smaller|less|fewer|lower|off|bigger|larger|more)\b/.test(t)) return null
    return part.n === 1 ? { kind: 'op', op: '÷', k: part.den } : { kind: 'op', op: '×', k: part.n / part.den }
  }
  if (ops.length === 0) return null
  if (new Set(ops.map(o => o.op)).size > 1) return { kind: 'mixed' }
  const { op, at } = ops[0]
  // "Take away a third" is not a number to take away.
  if (part && (op === '+' || op === '−')) return null

  let k: number | null = null
  // The fraction belongs to the sign before it, if no other number comes between.
  if (part && part.at > at!.index && !/\d/.test(t.slice(at!.index, part.at))) {
    // Split into thirds, divided in half: ÷ 3, ÷ 2. But × a third, and ÷ by a third.
    const shared = op === '÷' && !/\bby\b|÷/.test(t.slice(at!.index, part.at))
    k = shared ? part.den / part.n : part.n / part.den
  } else if (fraction) {
    const den = Number(fraction[2])
    k = den === 0 ? null : Number(fraction[1]) / den
  } else if (numbers.length > 0) {
    const after = t.slice(at!.index).match(/\d*\.?\d+/)
    k = Number(after ? after[0] : numbers[0])
  } else {
    const word = Object.keys(WORD_NUMBERS).find(w => new RegExp(`\\b${w}\\b`).test(t))
    if (word) k = WORD_NUMBERS[word]
    else if (/\bdoubl|\bhalv/.test(t)) k = 2
    else if (/\btripl|\btrebl/.test(t)) k = 3
    else if (/\bquadrupl/.test(t)) k = 4
  }
  return { kind: 'op', op, k }
}

/** The two rows the responses use: the lowest typed and the one above it, or the top two. */
function pair(b: Ladder, dir: 'up' | 'down') {
  const lo = Math.min(...b.up)
  const hi = Math.max(...b.up)
  return dir === 'up'
    ? { from: powerValue(b.base, lo), to: powerValue(b.base, lo + 1), next: powerValue(b.base, lo + 2) }
    : { from: powerValue(b.base, hi), to: powerValue(b.base, hi - 1), next: powerValue(b.base, hi - 2) }
}

/** The number in a student's rule, said back: 0.1 as it is, but a third as {1/3}, not 0.333333. */
function showK(k: number): string {
  if (close(Number(show(k).replace('−', '-')), k)) return show(k)
  const den = Array.from({ length: 99 }, (_, i) => i + 2).find(d => close(k * d, Math.round(k * d)))
  return den ? `{${Math.round(k * den)}/${den}}` : show(k)
}

const apply = (op: Op, from: number, k: number) =>
  op === '×' ? from * k : op === '÷' ? from / k : op === '+' ? from + k : from - k

/** The rule, as the ladder labels it once found: × 10 going up, ÷ 10 going down. */
export const ruleLabel = (b: Ladder, dir: 'up' | 'down') => `${dir === 'up' ? '×' : '÷'} ${b.base}`

/** What the "Show me" button says, after two tries. */
export function ruleAnswer(b: Ladder, dir: 'up' | 'down'): string {
  const { from, to } = pair(b, dir)
  return dir === 'up'
    ? `Going up a row multiplies by ${b.base}: ${show(from)} × ${b.base} = ${show(to)}.`
    : `Going down a row divides by ${b.base}, which undoes going up: ${show(from)} ÷ ${b.base} = ${show(to)}.`
}

/**
 * The response to the rule as written. Right: going up is × b (or ÷ 1/b),
 * going down ÷ b (or × 1/b). Everything else is named for what it does to two
 * rows already on screen — never a number the student has yet to find.
 */
export function ruleResponse(b: Ladder, dir: 'up' | 'down', raw: string): LadderReply {
  const read = readRule(raw)
  const wrong = (why: string, misconception = '') => ({ right: false, why, misconception })
  const { base } = b
  const { from, to, next } = pair(b, dir)
  const up = dir === 'up'
  const way = up ? 'up' : 'down'
  const move = `${show(from)} to ${show(to)}`
  const wrongWay = up
    ? `That makes the number smaller, but going up a row it gets bigger: ${move}.`
    : `That makes the number bigger, but going down a row it gets smaller: ${move}.`
  if (read === null) return wrong('Write it as a calculation: a sign (×, ÷, + or −) and a number. Words are fine too.')
  switch (read.kind) {
    case 'mixed': return wrong(`One calculation, just for going ${way} a row.`)
    case 'zeroOn':
      return up
        ? wrong('Putting a 0 on the end works for these rows, but it is a shortcut, not a calculation — and it '
          + 'stops working for decimals, where a 0 on the end changes nothing. Which calculation puts the 0 on?')
        : wrong(wrongWay)
    case 'zeroOff':
      return up
        ? wrong(wrongWay)
        : wrong('Taking a 0 off works for these rows, but it is a shortcut, not a calculation — and it stops '
          + 'working once a row has no 0 left to take off. Which calculation takes the 0 off?')
    case 'digits':
      return wrong('Yes, that is what happens to the digits. Which calculation does that to them? Write it with '
        + 'a sign (×, ÷, + or −) and a number.')
    case 'power':
      return wrong(`That is what happens to the power: it goes ${way} by 1. What do you do to the number itself, `
        + `to get from ${move}?`)
  }
  const { op, k } = read
  const verb = { '×': 'Multiply', '÷': 'Divide', '+': 'Add', '−': 'Take away' }[op]
  if (k === null) return wrong(`${verb} by how much? Put the number in too.`)
  if (k === 0) {
    return wrong(op === '×' ? '× 0 makes every row 0.' : op === '÷' ? 'Nothing can be divided by 0.' : `${op} 0 changes nothing.`)
  }
  const scale = up ? base : 1 / base
  if ((op === '×' && close(k, scale)) || (op === '÷' && close(k, 1 / scale))) return { right: true, why: '', misconception: '' }

  const got = apply(op, from, k)
  // Right for these two rows but not the next: a jump, not the rule.
  if (close(got, to)) {
    return wrong(`${op} ${showK(k)} takes ${show(from)} to ${show(to)}, but not ${show(to)} to ${show(next)}. `
      + 'It has to be one calculation that works for every row.', op === '+' || op === '−' ? 'added_instead_of_operating' : '')
  }
  // The other rule, the wrong way round.
  if ((op === '×' && close(k, 1 / scale)) || (op === '÷' && close(k, scale))) {
    return wrong(up
      ? `${op} ${showK(k)} is going down a row. Going up, the number gets bigger: ${move}.`
      : `${op} ${showK(k)} is going up a row. Going down has to undo it: ${move}.`)
  }
  if (up ? got < from : got > from) return wrong(wrongWay)
  return wrong(`${op} ${showK(k)} would take ${show(from)} to ${show(got)}, not ${show(to)}.`,
    op === '+' || op === '−' ? 'added_instead_of_operating' : '')
}

// ─── A row split into equal steps ────────────────────────────────────────────

export type Split = Extract<Block, { kind: 'split' }>

/** The number each step multiplies by: the square or cube root of the base. */
export const splitRoot = (b: Split) => Math.round(b.base ** (1 / b.parts))

/** The power j/parts as the page writes it: 9^{½}, 8^{⅔}. Plain text for a label: "8 to the power 2/3". */
const FRACTION: Readonly<Record<string, string>> = { '1/2': '½', '1/3': '⅓', '2/3': '⅔' }
export const splitName = (b: Split, j: number) => `${b.base}^{${FRACTION[`${j}/${b.parts}`]}}`
export const splitLabel = (b: Split, j: number) => `${b.base} to the power ${j}/${b.parts}`

/** The row j steps up from 1: rootʲ. */
export const splitValue = (b: Split, j: number) => splitRoot(b) ** j

const TIMES: Readonly<Record<number, string>> = { 2: 'twice', 3: 'three times' }

/** The working beside row j, once the step is known: the row below × the root. */
export const splitWorking = (b: Split, j: number) => `${splitValue(b, j - 1)} × ${splitRoot(b)}`

/**
 * The response to the number typed for each step. Never gives it: a wrong one
 * is told where it lands — "× 4 twice takes 1 to 16, not 9" — and which way to go.
 */
export function splitStepResponse(b: Split, raw: string): LadderReply | { unread: string } {
  if (typedSum(raw) && !SIMPLE_FRACTION.test(raw)) return { unread: 'Type the number each step multiplies by, on its own.' }
  const k = readNumber(raw)
  if (k === null) return { unread: 'Type a number.' }
  const { base, parts } = b
  const wrong = (why: string, misconception = '') => ({ right: false, why, misconception })
  if (close(k, splitRoot(b))) return { right: true, why: '', misconception: '' }
  const times = TIMES[parts]
  const lands = k ** parts
  if (close(k, base)) {
    return wrong(`× ${base} is the whole row in one go. It has to be ${parts} equal steps: × the same number ${times}.`)
  }
  // 8 ÷ 3 typed as 8/3 or rounded, 2.67: the same slip.
  if (Math.abs(k - base / parts) < 0.01 * (base / parts)) {
    return wrong(`${show(k)} is ${base} ÷ ${parts}: the row shared out as if the steps added. × ${show(k)} ${times} `
      + `takes 1 to ${show(lands)}, not ${base}.`, 'power_confused_with_multiply')
  }
  if (k <= 1) return wrong(`× ${show(k)} never gets above 1. Going up from 1 to ${base}, each step has to make it bigger.`)
  // Bigger than the whole row's × base: 27 for 9 (review, 2026-12-05).
  if (k > base) {
    return wrong(`× ${show(k)} is more than the whole row: one step of it already climbs past ${base}¹ = ${base}. `
      + `Each step is only part of the × ${base}, so it is a smaller number.`)
  }
  return wrong(`× ${show(k)} ${times} takes 1 to ${show(lands)}, not ${base}. `
    + (lands < base ? 'Try a bigger number.' : 'Try a smaller number.'))
}

/** What "Show me" says, after two tries at the step. */
export function splitStepAnswer(b: Split): string {
  const r = splitRoot(b)
  return `Each step multiplies by ${r}: ${Array.from({ length: b.parts }, () => r).join(' × ')} = ${b.base}.`
}

/** The response to row j typed. Never gives the number: only the working, already on screen. */
export function splitRowResponse(b: Split, j: number, raw: string): LadderReply | { unread: string } {
  if (typedSum(raw)) return { unread: 'Work it out, and type the number it makes.' }
  const v = readNumber(raw)
  if (v === null) return { unread: 'Type a number.' }
  const wrong = (why: string, misconception = '') => ({ right: false, why, misconception })
  if (close(v, splitValue(b, j))) return { right: true, why: '', misconception: '' }
  if (close(v, (b.base * j) / b.parts)) {
    return wrong(`That's ${j === 1 ? '' : `${j} `}${b.parts === 2 ? 'half' : 'third'}${j > 1 ? 's' : ''} of ${b.base}: `
      + `the power taken as a multiplier. Each step multiplies: ${splitWorking(b, j)}.`, 'power_confused_with_multiply')
  }
  // The steps climbed from the top row, b¹, not the bottom: 9 × 3 = 27 for
  // 9^½ — a row above the whole of this one (review, 2026-12-05).
  if (close(v, b.base * splitValue(b, j))) {
    return wrong(`${show(v)} is ${b.base} × ${splitValue(b, j)}: climbing up from ${b.base}¹, the top row, which lands `
      + `above it. ${splitName(b, j)} sits below ${b.base}¹ = ${b.base}, so climb from the bottom row, ${b.base}⁰ = 1.`)
  }
  return wrong(`Multiply the row below by ${splitRoot(b)}: ${splitWorking(b, j)}.`)
}

// ─── Naming the step ─────────────────────────────────────────────────────────

const ROOT_NAME: Readonly<Record<number, string>> = { 2: 'square root', 3: 'cube root' }

/** A fraction a student may call the step, as the response names it, and how many make the whole. */
const FRACTION_WORDS: readonly (readonly [RegExp, string, number])[] = [
  [/half|halve/, 'half', 2], [/third/, 'a third', 3], [/quarter|fourth/, 'a quarter', 4],
  [/fifth/, 'a fifth', 5], [/sixth/, 'a sixth', 6], [/eighth/, 'an eighth', 8], [/ninth/, 'a ninth', 9],
  [/tenth/, 'a tenth', 10],
]

/** The step's name, in the student's words: square root for two steps, cube root for three. */
export const splitRootName = (b: Split) => ROOT_NAME[b.parts]

/**
 * The response to what the student calls the step, in their own words
 * (review, 2026-12-05: the name came only in the rule at the end of the
 * section). Never says the name it is asking for.
 */
export function splitNameResponse(b: Split, raw: string): LadderReply | { unread: string } {
  const t = raw.toLowerCase().replace(/[^a-z√∛]+/g, ' ').trim()
  if (!t) return { unread: 'Type its name, in words.' }
  const r = splitRoot(b)
  const { base, parts } = b
  const wrong = (why: string, misconception = '') => ({ right: false, why, misconception })
  const many = Array.from({ length: parts }, () => r).join(' × ')
  const square = /squ?are?\s*root|sq\s*rt|sqrt|√/.test(t)
  const cube = /cube?d?\s*root|cbrt|∛/.test(t)
  if (parts === 2 ? square && !cube : cube && !square) return { right: true, why: '', misconception: '' }
  if (square || cube) {
    return wrong(`That is the root for ${square ? 'two' : 'three'} of a number multiplying. Here it takes `
      + `${parts === 2 ? 'two' : 'three'}: ${many} = ${base}.`)
  }
  if (/\broot\b/.test(t)) return wrong(`A root, yes, but which one? ${many} = ${base}: ${COUNT[parts]} of ${r} multiply.`)
  // Any fraction named, which can happen to be right: 3 is a third of 9, 4 a
  // quarter of 16 (review, 2026-12-05).
  const fraction = FRACTION_WORDS.find(([word]) => word.test(t))
  if (fraction) {
    const [, part, share] = fraction
    const fits = close(r * share, base)
    return wrong(`${r} ${fits ? 'is' : 'is not'} ${part} of ${base}${fits ? ', as it happens, but that is not why' : ''}: `
      + `${COUNT[parts]} ${r}s multiply to make ${base}, they do not add.`, 'power_confused_with_multiply')
  }
  if (/multiple/.test(t)) {
    return wrong(`That is the other way round: ${base} is a multiple of ${r}. This name is for the number where ${many} = ${base}.`)
  }
  if (/squ|cub/.test(t)) {
    return wrong(`${r} ${parts === 2 ? 'squared' : 'cubed'} is ${base}: that goes from ${r} up to ${base}. `
      + `Coming back down, from ${base} to ${r}, has a name of its own.`)
  }
  if (/factor|divisor|divides/.test(t)) {
    return wrong(`${r} is a factor of ${base}, but so is 1. This is the one where ${many} = ${base}.`)
  }
  if (/power|index|indices|exponent/.test(t)) {
    return wrong(`The ${parts === 2 ? '½' : '⅓'} is the power. This asks what ${r} is to ${base}, where ${many} = ${base}.`)
  }
  return wrong(`${many} = ${base}, and there is a name for ${r} that says so. Think of what ${many} is called.`)
}

/** What "Show me" says, after two tries at the name. */
export function splitNameAnswer(b: Split): string {
  const r = splitRoot(b)
  return `${r} is the ${splitRootName(b)} of ${b.base}: ${Array.from({ length: b.parts }, () => r).join(' × ')} = ${b.base}, `
    + `written ${b.parts === 2 ? '√' : '∛'}${b.base} = ${r}.`
}
