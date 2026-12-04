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

/** The up rows, the rule up, the rule down, then the down rows. */
export const ladderSteps = (b: Ladder): LadderStep[] => [
  ...b.up.map(n => ({ kind: 'row' as const, n })),
  { kind: 'rule', dir: 'up' },
  { kind: 'rule', dir: 'down' },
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
  return `${show(powerValue(b.base, n + 1))} ÷ ${b.base}`
}

/**
 * A row's number as the ladder shows it once it is in: the decimal, and for a
 * negative power the fraction too — 0.01 = {1/100}.
 */
export function rowValue(b: Ladder, n: number): string {
  const v = show(powerValue(b.base, n))
  return n < 0 ? `${v} = {1/${b.base ** -n}}` : v
}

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
  if (typedSum(raw) && !/^\s*\d+\s*\/\s*\d+\s*$/.test(raw)) return { unread: 'Work it out, and type the number it makes.' }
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
  const division = `${show(prev)} ÷ ${base}`
  if (close(value, prev - base)) {
    return wrong(`That's ${show(prev)} − ${base}. Going down a row divides by ${base}: ${division}.`,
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
    ['×', /×|\*|\btimes\b|\bmultipl|\bproduct\b|\bdoubl|\btripl/],
    ['÷', /÷|\bdivid|\bsplit|\bshare|\bhalv|\bhalf\b/],
    ['+', /\+|\badd|\bplus\b|\bincreas/],
    // "take" alone is not a minus: "take the number and times it by 10".
    ['−', /\bminus\b|\bsubtract|\btake (away|off)\b|\btakeaway\b|\bdecreas|\bdeduct|(^|\s)-\s*\d/],
  ]
  const found = OPS.map(([op, re]) => ({ op, at: re.exec(t) })).filter(f => f.at !== null)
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
  if (ops.length === 0 && numbers.length > 0) {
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
  if (ops.length === 0) return null
  if (new Set(ops.map(o => o.op)).size > 1) return { kind: 'mixed' }
  const { op, at } = ops[0]

  let k: number | null = null
  if (fraction) {
    const den = Number(fraction[2])
    k = den === 0 ? null : Number(fraction[1]) / den
  } else if (numbers.length > 0) {
    const after = t.slice(at!.index).match(/\d*\.?\d+/)
    k = Number(after ? after[0] : numbers[0])
  } else {
    const word = Object.keys(WORD_NUMBERS).find(w => new RegExp(`\\b${w}\\b`).test(t))
    if (word) k = WORD_NUMBERS[word]
    else if (/\bdoubl|\bhalv|\bhalf\b/.test(t)) k = 2
    else if (/\btripl/.test(t)) k = 3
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
    return wrong(`${op} ${show(k)} takes ${show(from)} to ${show(to)}, but not ${show(to)} to ${show(next)}. `
      + 'It has to be one calculation that works for every row.', op === '+' || op === '−' ? 'added_instead_of_operating' : '')
  }
  // The other rule, the wrong way round.
  if ((op === '×' && close(k, 1 / scale)) || (op === '÷' && close(k, scale))) {
    return wrong(up
      ? `${op} ${show(k)} is going down a row. Going up, the number gets bigger: ${move}.`
      : `${op} ${show(k)} is going up a row. Going down has to undo it: ${move}.`)
  }
  if (up ? got < from : got > from) return wrong(wrongWay)
  return wrong(`${op} ${show(k)} would take ${show(from)} to ${show(got)}, not ${show(to)}.`,
    op === '+' || op === '−' ? 'added_instead_of_operating' : '')
}
