import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'
import { evaluateTemplate } from '../lib/questions/paramEngine'
import { checkAnswer } from '../lib/questions/answerChecker'

// Standard-form practice batch: the conversions back to ordinary numbers, ×, ÷,
// + and ordering that the 86-paper audit shows and the bank lacked.
//
//   npx tsx scripts/draft-standard-form-batch.ts --json batch.json   write + check
//   npx tsx scripts/verify-question.ts --file batch.json
//   npx tsx scripts/draft-standard-form-batch.ts --insert            INSERT ONLY
//
// Every row goes in unpublished. There is deliberately no update path: once a
// draft is in the DB it belongs to the reviewer. All 13 rows were inserted
// 2026-12-22 and are live; the text here matches them as of 2026-12-27, and
// --insert skips any question whose stem is already there.
//
// No answer has a whole-number front, and each stem shows how to type a power.
// Both date from before PR #435, when the 'exact' grader rejected 4.0 × 10^-3,
// 10^(-5) and 10⁻⁵. It accepts all three now, so new rows need not avoid them.
//
// Not trapped: "moon ÷ planet" on the mass question (4 ÷ 3 does not terminate,
// so there is no single value to match).

// ── exact decimals: digits × 10^exp, never floats ──────────────────────────
type Dec = { d: number; e: number }
const dec = (s: string): Dec => {
  const [i, f = ''] = s.split('.')
  return { d: parseInt(i + f, 10), e: -f.length }
}
const mul = (a: Dec, b: Dec): Dec => ({ d: a.d * b.d, e: a.e + b.e })
const shift = (a: Dec, n: number): Dec => ({ d: a.d, e: a.e + n })
const add = (a: Dec, b: Dec, sign = 1): Dec => {
  const e = Math.min(a.e, b.e)
  return { d: a.d * 10 ** (a.e - e) + sign * b.d * 10 ** (b.e - e), e }
}
/** a ÷ b where it terminates within 6 places; throws otherwise. */
const div = (a: Dec, b: Dec): Dec => {
  const n = a.d * 10 ** 6
  if (n % b.d) throw new Error(`${a.d}/${b.d} does not terminate`)
  return { d: n / b.d, e: a.e - b.e - 6 }
}
/** Plain decimal string, no grouping. */
const plain = (x: Dec): string => {
  let { d, e } = x
  while (d % 10 === 0 && d !== 0) { d /= 10; e++ }
  const s = String(d)
  if (e >= 0) return s + '0'.repeat(e)
  const k = -e
  return s.length > k ? `${s.slice(0, s.length - k)}.${s.slice(s.length - k)}` : `0.${'0'.repeat(k - s.length)}${s}`
}
const GAP = '\u00a0'
const group = (s: string, sep: string) => s.includes('.') || s.length < 5 ? (sep === ',' && s.length === 4 ? s.replace(/^(\d)/, '$1,') : s)
  : s.replace(/\B(?=(\d{3})+$)/g, sep)
/** For reading: 630 000. */
const big = (x: Dec) => group(plain(x), GAP)
const norm = (x: Dec): { m: Dec; p: number } => {
  let { d, e } = x
  while (d % 10 === 0) { d /= 10; e++ }
  const p = String(d).length - 1 + e
  return { m: { d, e: e - p }, p }
}
const pw = (n: number) => n < 0 ? `−${-n}` : String(n)
const sf = (m: Dec, p: number) => `${plain(m)} × 10<sup>${pw(p)}</sup>`
const nsf = (x: Dec) => { const n = norm(x); return sf(n.m, n.p) }

// ── template building: one array per differing piece, indexed by sel ────────
/** Turns per-draw strings into one template, sharing the text they have in common. */
function T(perDraw: string[]): string {
  const tok = (s: string) => s.match(/<[^>]+>|[\d.,\u00a0−]*\d|[^\d<−]+|−/g) ?? []
  const rows = perDraw.map(tok)
  if (rows.some(r => r.length !== rows[0].length)) {
    return `{{[${perDraw.map(s => `'${s.replace(/'/g, "\\'")}'`).join(',')}][sel]}}`
  }
  return rows[0].map((_, i) => {
    const col = rows.map(r => r[i])
    return col.every(c => c === col[0]) ? col[0]
      : `{{[${col.map(c => /^(0|[1-9]\d{0,8})(\.\d*[1-9])?$/.test(c) && !/^0\.0/.test(c) ? c : `'${c.replace(/'/g, "\\'")}'`).join(',')}][sel]}}`
  }).join('')
}

type Trap = { value: string; say: string; m: number; id: string | null }
type Draw = { stem: string; answer: string; explanation: string; traps: Trap[] }
type Spec = {
  name: string; difficulty: number; marks: number
  answer_type: 'exact' | 'numeric'
  calculator?: 'calc'
  draws: Draw[]
}

const FORM = 'answer_not_in_requested_form', FACTOR = 'converted_with_the_wrong_factor', SIGN = 'sign_error'
const ADDED = 'added_instead_of_operating', POWER = 'power_confused_with_multiply', UNLIKE = 'combined_unlike_terms'

const HINT = `<p style="font-size:0.9em;color:#555">Type a power with ^, like 5.5 × 10^8 or 5.5 × 10^-8.</p>`
const ASK = `<p>Give your answer in standard form.</p>`

/** The right value as an ordinary number, typed with and without commas. */
const ordinary = (x: Dec, ans: string, m: number): Trap[] => {
  const p = plain(x)
  const say = `${big(x)} is the right value, but it is an ordinary number, not standard form. Standard form is a number from 1 up to (but not including) 10, multiplied by a power of 10: <strong>${ans}</strong>.`
  const c = group(p, ',')
  return [{ value: p, say, m, id: FORM }, ...(c !== p ? [{ value: c, say, m, id: FORM }] : [])]
}
const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
/** The total is right, but going back into standard form is a factor of 10 out. */
const backOut = (S: Dec, m: number): Trap[] => {
  const { m: f, p } = norm(S), ans = sf(f, p)
  return [
    { value: sf(f, p + 1), m, id: FACTOR,
      say: `${sf(f, p + 1)} is ${big(shift(S, 1))}, which is ten times too big. The total is ${big(S)}. It has ${p + 1} digits, but the power counts how many places the decimal point moves from ${plain(f)}, and that is ${p}: <strong>${ans}</strong>.` },
    { value: sf(f, p - 1), m, id: FACTOR,
      say: `${sf(f, p - 1)} is ${big(shift(S, -1))}, which is ten times too small. The total is ${big(S)}. Getting from ${plain(f)} to ${big(S)} moves the decimal point ${p} places, not ${p - 1}: <strong>${ans}</strong>.` },
  ]
}
/** Front number right, power 1 out either way. */
const oneOut = (M: Dec, e: number, work: string, ans: string): Trap[] =>
  ([[e + 1, 'big'], [e - 1, 'small']] as const).map(([x, size]) => ({ value: sf(M, x), m: 1, id: FACTOR,
    say: `${sf(M, x)} is ten times too ${size}, because the power is 1 out. The power is ${work}, not ${pw(x)}. The answer is <strong>${ans}</strong>.` }))
const ORDER = 'subtracted_in_the_wrong_order', TIMES = 'multiplied_instead_of_divided'
/** Stops "2.4 × 10" splitting across two lines on a phone. */
const keep = (html: string) => html.replace(/ × 10(?!\d)/g, `${GAP}×${GAP}10`)
const tens = (n: number) => Array(n).fill('10').join(' × ')

// 1 ── standard form → ordinary, positive power ─────────────────────────────
const q1: Spec = {
  name: 'ordinary-from-positive-power', difficulty: 1, marks: 1, answer_type: 'numeric',
  draws: ([['6.3', 5], ['2.7', 4], ['8.1', 6], ['5.9', 3], ['9.4', 5], ['3.6', 4]] as const).map(([a, n]) => {
    const A = dec(a), x = shift(A, n), last = a.slice(-1), two = a.replace('.', ''), Q = sf(A, n)
    return {
      stem: `<p>Write <strong>${Q}</strong> as an ordinary number.</p>`,
      answer: plain(x),
      explanation: `10<sup>${n}</sup> means ${tens(n)}, so ${a} is multiplied by 10 again and again, ${n} times.<br>`
        + `Each × 10 makes the number ten times bigger, which moves the decimal point one place to the right. So it moves ${n} places to the right.<br>`
        + `The first move takes it past the ${last}, and zeros fill the other ${n - 1} places: ${Q} = <strong>${big(x)}</strong>.`,
      traps: [
        { value: plain(shift(x, 1)), m: 0, id: FACTOR,
          say: `${big(shift(x, 1))} is what you get if you write ${n} zeros after ${two}. The power tells you how many places the decimal point moves, not how many zeros to write. The first move takes it past the ${last}, so only ${n - 1} zeros are needed: <strong>${big(x)}</strong>.` },
        { value: plain(shift(x, -1)), m: 0, id: FACTOR,
          say: `${big(shift(x, -1))} is ${sf(A, n - 1)}, so the decimal point has moved ${n - 1} places instead of ${n}. One more × 10 gives <strong>${big(x)}</strong>.` },
        { value: plain(shift(A, -n)), m: 0, id: SIGN,
          say: `${plain(shift(A, -n))} is what you get if the decimal point moves ${n} places to the left instead of to the right. A positive power means multiplying by 10, so the number gets bigger than ${a}, not smaller: <strong>${big(x)}</strong>.` },
        { value: plain(mul(A, { d: 10 * n, e: 0 })), m: 0, id: POWER,
          say: `${plain(mul(A, { d: 10 * n, e: 0 }))} is what you get if 10<sup>${n}</sup> is worked out as 10 × ${n} = ${10 * n}. The power tells you how many 10s to multiply together: 10<sup>${n}</sup> = ${tens(n)} = ${big({ d: 1, e: n })}. So ${Q} = <strong>${big(x)}</strong>.` },
      ],
    }
  }),
}

// 2 ── standard form → ordinary, negative power ─────────────────────────────
const q2: Spec = {
  name: 'ordinary-from-negative-power', difficulty: 2, marks: 1, answer_type: 'exact',
  draws: ([['4.07', 4], ['5.2', 3], ['8.3', 5], ['3.06', 3], ['7.4', 4], ['6.15', 5]] as const).map(([a, n]) => {
    const A = dec(a), x = shift(A, -n), up = shift(A, n), first = a[0], Q = sf(A, -n)
    const wrongWay = `${big(up)} is what you get if the decimal point moves ${n} places to the right instead of to the left. A negative power means dividing by 10, so the number gets smaller than ${a}, not bigger: <strong>${plain(x)}</strong>.`
    return {
      stem: `<p>Write <strong>${Q}</strong> as an ordinary number.</p>`,
      answer: plain(x),
      explanation: `A negative power of 10 means dividing: × 10<sup>−${n}</sup> is the same as dividing by 10 again and again, ${n} times.<br>`
        + `Each ÷ 10 makes the number ten times smaller, which moves the decimal point one place to the left. So it moves ${n} places to the left.<br>`
        + `The first move takes it past the ${first}, and zeros fill the other ${n - 1} places: ${Q} = <strong>${plain(x)}</strong>.`,
      traps: [
        { value: plain(shift(x, -1)), m: 0, id: FACTOR,
          say: `${plain(shift(x, -1))} is what you get if you put ${n} zeros straight after the decimal point. The first of the ${n} moves to the left takes the point past the ${first}, so only ${n - 1} zeros are needed between the point and the ${first}: <strong>${plain(x)}</strong>.` },
        { value: plain(shift(x, 1)), m: 0, id: FACTOR,
          say: `${plain(shift(x, 1))} is ${sf(A, 1 - n)}, so the decimal point has moved ${n - 1} places instead of ${n}. One more ÷ 10 gives <strong>${plain(x)}</strong>.` },
        { value: plain(up), m: 0, id: SIGN, say: wrongWay },
        { value: group(plain(up), ','), m: 0, id: SIGN, say: wrongWay },
        { value: `−${plain(up)}`, m: 0, id: null,
          say: `−${big(up)} is what you get if the minus sign in the power is put in front of the number. The minus sign belongs to the power, and it means divide: × 10<sup>−${n}</sup> is ÷ ${big({ d: 1, e: n })}. The answer is a small positive number, <strong>${plain(x)}</strong>.` },
        { value: `−${plain(mul(A, { d: 10 * n, e: 0 }))}`, m: 0, id: POWER,
          say: `−${plain(mul(A, { d: 10 * n, e: 0 }))} is what you get if 10<sup>−${n}</sup> is worked out as 10 × (−${n}) = −${10 * n}. The power is not multiplied by the 10. A power of −${n} means dividing by 10, ${n} times, so the answer is a small positive number: <strong>${plain(x)}</strong>.` },
        { value: plain(mul(A, { d: 10 * n, e: 0 })), m: 0, id: POWER,
          say: `${plain(mul(A, { d: 10 * n, e: 0 }))} is what you get if 10<sup>−${n}</sup> is worked out as 10 × ${n} = ${10 * n}. The power is not multiplied by the 10. A power of −${n} means dividing by 10, ${n} times, so the answer is smaller than ${a}: <strong>${plain(x)}</strong>.` },
        { value: Q, m: 0, id: FORM,
          say: `${Q} is the number from the question, still in standard form. As an ordinary number it has no power of 10: move the decimal point ${n} places to the left to get <strong>${plain(x)}</strong>.` },
      ],
    }
  }),
}

// 3 ── multiply, front already between 1 and 10 ─────────────────────────────
const q3: Spec = {
  name: 'multiply', difficulty: 2, marks: 2, answer_type: 'exact',
  draws: ([['2.1', 5, '3', 4], ['1.4', 6, '2', 3], ['1.2', 3, '4', 5], ['3.2', 4, '3', 2], ['2.3', 7, '2', 4], ['1.3', 4, '6', 3]] as const).map(([a, p, b, q]) => {
    const A = dec(a), B = dec(b), M = mul(A, B), ans = sf(M, p + q)
    return {
      stem: `<p>Work out <strong>(${sf(A, p)}) × (${sf(B, q)})</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: keep(`Everything is multiplied, so it can be done in any order. Put the front numbers together and the powers of 10 together:<br>`
        + `(${sf(A, p)}) × (${sf(B, q)}) = ${a} × ${b} × 10<sup>${pw(p)}</sup> × 10<sup>${pw(q)}</sup><br>`
        + `Front numbers: ${a} × ${b} = ${plain(M)}.<br>`
        + `Powers of 10: 10<sup>${p}</sup> is ${WORD[p]} 10s multiplied together and 10<sup>${q}</sup> is ${WORD[q]} more, which makes ${WORD[p + q]} altogether. So the powers are added:<br>10<sup>${p}</sup> × 10<sup>${q}</sup> = 10<sup>${p} + ${q}</sup> = 10<sup>${p + q}</sup>.<br>`
        + `${plain(M)} is between 1 and 10, so the answer is already in standard form:<br><strong>${ans}</strong>.`),
      traps: [
        { value: sf(M, p * q), m: 1, id: POWER,
          say: `${sf(M, p * q)} is what you get if the powers are multiplied: ${p} × ${q} = ${p * q}. 10<sup>${p}</sup> is ${WORD[p]} 10s multiplied together and 10<sup>${q}</sup> is ${WORD[q]} more, so the powers are added: ${p} + ${q} = ${p + q}. The answer is <strong>${ans}</strong>.` },
        { value: sf(add(A, B), p + q), m: 1, id: ADDED,
          say: `${sf(add(A, B), p + q)} is what you get if the front numbers are added: ${a} + ${b} = ${plain(add(A, B))}. Only the powers are added. The front numbers are multiplied: ${a} × ${b} = ${plain(M)}, so the answer is <strong>${ans}</strong>.` },
        { value: sf(M, p - q), m: 1, id: null,
          say: `${sf(M, p - q)} is what you get if the powers are subtracted: ${p} − ${q} = ${pw(p - q)}. Subtracting is for dividing. 10<sup>${p}</sup> is ${WORD[p]} 10s multiplied together and 10<sup>${q}</sup> is ${WORD[q]} more, so the powers are added: ${p} + ${q} = ${p + q}. The answer is <strong>${ans}</strong>.` },
        ...oneOut(M, p + q, `${p} + ${q} = ${p + q}`, ans),
        ...ordinary(shift(M, p + q), ans, 1),
      ],
    }
  }),
}

// 4 ── multiply, front needs putting right ──────────────────────────────────
const q4: Spec = {
  name: 'multiply-then-normalise', difficulty: 3, marks: 2, answer_type: 'exact',
  draws: ([['4', 3, '6', 5], ['7', 4, '5', 6], ['8', 2, '7', 5], ['9', 6, '3', 4], ['6', 3, '8', 4], ['5', 7, '9', 2]] as const).map(([a, p, b, q]) => {
    const A = dec(a), B = dec(b), M = mul(A, B), s = p + q, m = shift(M, -1), ans = sf(m, s + 1), raw = sf(M, s)
    return {
      stem: `<p>Work out <strong>(${sf(A, p)}) × (${sf(B, q)})</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: keep(`Everything is multiplied, so it can be done in any order. Put the front numbers together and the powers of 10 together:<br>`
        + `(${sf(A, p)}) × (${sf(B, q)}) = ${a} × ${b} × 10<sup>${pw(p)}</sup> × 10<sup>${pw(q)}</sup><br>`
        + `Front numbers: ${a} × ${b} = ${plain(M)}.<br>`
        + `Powers of 10: when they are multiplied, the powers are added.<br>10<sup>${p}</sup> × 10<sup>${q}</sup> = 10<sup>${p} + ${q}</sup> = 10<sup>${s}</sup>.<br>`
        + `That gives ${raw}. It is the right value, but ${plain(M)} is not between 1 and 10, so it is not in standard form yet.<br>`
        + `${plain(M)} is ${plain(m)} × 10, and that extra 10 joins the power:<br>${raw} = ${plain(m)} × 10 × 10<sup>${s}</sup> = <strong>${ans}</strong>.`),
      traps: [
        { value: raw, m: 1, id: FORM,
          say: `${raw} is the right value, but it is not in standard form, because ${plain(M)} is not between 1 and 10. Write ${plain(M)} as ${plain(m)} × 10 and let that extra 10 join the power: <strong>${ans}</strong>.` },
        { value: sf(m, s), m: 1, id: FACTOR,
          say: `${sf(m, s)} is what you get if ${plain(M)} is changed to ${plain(m)} and the power stays at ${s}. ${plain(m)} is ten times smaller than ${plain(M)}, so the power of 10 has to be ten times bigger to keep the same value: ${raw} = <strong>${ans}</strong>.` },
        { value: sf(m, s - 1), m: 1, id: FACTOR,
          say: `${sf(m, s - 1)} is what you get if ${plain(M)} is changed to ${plain(m)} and the power goes down by 1. The front number has got ten times smaller, so the power has to go up by 1 to balance it: ${raw} = <strong>${ans}</strong>.` },
        { value: sf(m, s + 2), m: 1, id: FACTOR,
          say: `${sf(m, s + 2)} is ten times too big. Multiplying the front numbers and adding the powers gives ${raw}. Writing ${plain(M)} as ${plain(m)} × 10 brings in one extra 10, so the power goes up by 1, not 2: ${s} + 1 = ${s + 1}, giving <strong>${ans}</strong>.` },
        ...([[m, p * q + 1], [M, p * q]] as const).map(([f, e]) => ({ value: sf(f, e), m: 1, id: POWER,
          say: `${sf(f, e)} is what you get if the powers are multiplied: ${p} × ${q} = ${p * q}. When powers of 10 are multiplied together, the powers are added: ${p} + ${q} = ${s}. That gives ${raw} = <strong>${ans}</strong>.` })),
        ...([[m, p - q + 1], [M, p - q]] as const).map(([f, e]) => ({ value: sf(f, e), m: 1, id: null,
          say: `${sf(f, e)} is what you get if the powers are subtracted: ${p} − ${q} = ${pw(p - q)}. Subtracting is for dividing. When powers of 10 are multiplied together, the powers are added: ${p} + ${q} = ${s}. That gives ${raw} = <strong>${ans}</strong>.` })),
        ...[nsf(shift(add(A, B), s)), sf(add(A, B), s)].map(v => ({ value: v, m: 1, id: ADDED,
          say: `${v} is what you get if the front numbers are added: ${a} + ${b} = ${plain(add(A, B))}. Only the powers are added. The front numbers are multiplied: ${a} × ${b} = ${plain(M)}. That gives ${raw} = <strong>${ans}</strong>.` })),
        ...ordinary(shift(M, s), ans, 1),
      ],
    }
  }),
}

// 5 ── multiply two small numbers, then normalise a negative power ──────────
const q5: Spec = {
  name: 'multiply-negative-powers', difficulty: 4, marks: 2, answer_type: 'exact',
  draws: ([['3', 4, '8', 3], ['6', 5, '7', 2], ['9', 3, '4', 6], ['5', 2, '3', 5], ['7', 6, '9', 2], ['8', 3, '4', 5]] as const).map(([a, p, b, q]) => {
    const A = dec(a), B = dec(b), M = mul(A, B), s = p + q, m = shift(M, -1), ans = sf(m, 1 - s), raw = sf(M, -s)
    const small = `Both numbers in the question are smaller than 1 (${plain(shift(A, -p))} and ${plain(shift(B, -q))}), so multiplying them gives an even smaller number, which needs a negative power`
    return {
      stem: `<p>Work out <strong>(${sf(A, -p)}) × (${sf(B, -q)})</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: keep(`Everything is multiplied, so it can be done in any order. Put the front numbers together and the powers of 10 together:<br>`
        + `(${sf(A, -p)}) × (${sf(B, -q)}) = ${a} × ${b} × 10<sup>${pw(-p)}</sup> × 10<sup>${pw(-q)}</sup><br>`
        + `Front numbers: ${a} × ${b} = ${plain(M)}.<br>`
        + `Powers of 10: when they are multiplied, the powers are added.<br>10<sup>−${p}</sup> × 10<sup>−${q}</sup> = 10<sup>−${p} + (−${q})</sup> = 10<sup>−${s}</sup>.<br>`
        + `That gives ${raw}. ${plain(M)} is not between 1 and 10, so it is not in standard form yet. ${plain(M)} is ${plain(m)} × 10, and that extra 10 adds 1 to the power.<br>`
        + `One more than −${s} is −${s - 1}, so the answer is:<br>${raw} = <strong>${ans}</strong>.`),
      traps: [
        { value: raw, m: 1, id: FORM,
          say: `${raw} is the right value, but it is not in standard form, because ${plain(M)} is not between 1 and 10. Write ${plain(M)} as ${plain(m)} × 10. The extra 10 adds 1 to the power, and −${s} + 1 = −${s - 1}: <strong>${ans}</strong>.` },
        { value: sf(m, -s - 1), m: 1, id: FACTOR,
          say: `${sf(m, -s - 1)} is what you get if the power goes from −${s} to −${s + 1}, which makes the number smaller. Changing ${plain(M)} to ${plain(m)} has already made the front number ten times smaller, so the power has to go up to balance it: −${s} + 1 = −${s - 1}, giving <strong>${ans}</strong>.` },
        { value: sf(m, -s), m: 1, id: FACTOR,
          say: `${sf(m, -s)} is what you get if ${plain(M)} is changed to ${plain(m)} and the power stays at −${s}. ${plain(m)} is ten times smaller than ${plain(M)}, so the power has to go up by 1 to keep the same value: −${s} + 1 = −${s - 1}, giving <strong>${ans}</strong>.` },
        { value: sf(m, 2 - s), m: 1, id: FACTOR,
          say: `${sf(m, 2 - s)} is ten times too big. Multiplying the front numbers and adding the powers gives ${raw}. Writing ${plain(M)} as ${plain(m)} × 10 brings in one extra 10, so the power goes up by 1, not 2: −${s} + 1 = −${s - 1}, giving <strong>${ans}</strong>.` },
        { value: sf(m, s - 1), m: 1, id: SIGN,
          say: `${sf(m, s - 1)} cannot be right, because it is a large number. ${small}: <strong>${ans}</strong>.` },
        { value: sf(m, s + 1), m: 0, id: SIGN,
          say: `${sf(m, s + 1)} is what you get if the minus signs are left out of the powers, giving ${sf(M, s)}. ${small}: ${raw} = <strong>${ans}</strong>.` },
        ...([[m, p * q + 1], [M, p * q]] as const).map(([f, e]) => ({ value: sf(f, e), m: 1, id: POWER,
          say: `${sf(f, e)} is what you get if the powers are multiplied: −${p} × (−${q}) = ${p * q}. When powers of 10 are multiplied together, the powers are added: −${p} + (−${q}) = −${s}. That gives ${raw} = <strong>${ans}</strong>.` })),
        ...([[m, q - p + 1], [M, q - p]] as const).map(([f, e]) => ({ value: sf(f, e), m: 1, id: null,
          say: `${sf(f, e)} is what you get if the powers are subtracted: −${p} − (−${q}) = ${pw(q - p)}. Subtracting is for dividing. When powers of 10 are multiplied together, the powers are added: −${p} + (−${q}) = −${s}. That gives ${raw} = <strong>${ans}</strong>.` })),
        ...[nsf(shift(add(A, B), -s)), sf(add(A, B), -s)].map(v => ({ value: v, m: 1, id: ADDED,
          say: `${v} is what you get if the front numbers are added: ${a} + ${b} = ${plain(add(A, B))}. Only the powers are added. The front numbers are multiplied: ${a} × ${b} = ${plain(M)}. That gives ${raw} = <strong>${ans}</strong>.` })),
        ...ordinary(shift(M, -s), ans, 1),
      ],
    }
  }),
}

// 6 ── divide ───────────────────────────────────────────────────────────────
const q6: Spec = {
  name: 'divide', calculator: 'calc', difficulty: 2, marks: 2, answer_type: 'exact',
  draws: ([['8.4', 9, '2', 3], ['9.6', 8, '3', 2], ['6.9', 12, '3', 4], ['7.2', 10, '2', 5], ['6.4', 6, '4', 2], ['7.5', 8, '5', 4]] as const).map(([a, p, b, q]) => {
    const A = dec(a), B = dec(b), M = div(A, B), ans = sf(M, p - q), D = add(A, B, -1)
    return {
      stem: `<p>Work out <strong>(${sf(A, p)}) ÷ (${sf(B, q)})</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: keep(`The front numbers and the powers of 10 can be divided separately:<br>`
        + `(${sf(A, p)}) ÷ (${sf(B, q)})<br>= (${a} ÷ ${b}) × (10<sup>${pw(p)}</sup> ÷ 10<sup>${pw(q)}</sup>)<br>`
        + `Front numbers: ${a} ÷ ${b} = ${plain(M)}.<br>`
        + `Powers of 10: 10<sup>${p}</sup> is ${WORD[p]} 10s multiplied together. Dividing by 10<sup>${q}</sup> cancels ${WORD[q]} of them, so the powers are subtracted:<br>10<sup>${p}</sup> ÷ 10<sup>${q}</sup> = 10<sup>${p} − ${q}</sup> = 10<sup>${p - q}</sup>.<br>`
        + `${plain(M)} is between 1 and 10, so the answer is already in standard form:<br><strong>${ans}</strong>.`),
      traps: [
        { value: sf(M, p / q), m: 1, id: POWER,
          say: `${sf(M, p / q)} is what you get if the powers are divided: ${p} ÷ ${q} = ${p / q}. 10<sup>${p}</sup> is ${WORD[p]} 10s multiplied together, and dividing by 10<sup>${q}</sup> cancels ${WORD[q]} of them, so the powers are subtracted: ${p} − ${q} = ${p - q}. The answer is <strong>${ans}</strong>.` },
        { value: sf(M, p + q), m: 1, id: ADDED,
          say: `${sf(M, p + q)} is what you get if the powers are added: ${p} + ${q} = ${p + q}. Adding is for multiplying. Dividing by 10<sup>${q}</sup> makes the number smaller, so the powers are subtracted: ${p} − ${q} = ${p - q}. The answer is <strong>${ans}</strong>.` },
        { value: sf(D, p - q), m: 1, id: null,
          say: `${sf(D, p - q)} is what you get if the front numbers are subtracted: ${a} − ${b} = ${plain(D)}. Only the powers are subtracted. The front numbers are divided: ${a} ÷ ${b} = ${plain(M)}, so the answer is <strong>${ans}</strong>.` },
        { value: sf(M, q - p), m: 1, id: ORDER,
          say: `${sf(M, q - p)} is what you get if the powers are subtracted the other way round: ${q} − ${p} = ${pw(q - p)}. It is the first power take away the second: ${p} − ${q} = ${p - q}. The answer is <strong>${ans}</strong>.` },
        ...oneOut(M, p - q, `${p} − ${q} = ${p - q}`, ans),
        ...[nsf(shift(mul(A, B), p + q)), sf(mul(A, B), p + q)].map(v => ({ value: v, m: 0, id: TIMES,
          say: `${v} is what you get if the two numbers are multiplied: ${a} × ${b} = ${plain(mul(A, B))} and ${p} + ${q} = ${p + q}. The question asks you to divide, so divide the front numbers and subtract the powers: ${a} ÷ ${b} = ${plain(M)} and ${p} − ${q} = ${p - q}. The answer is <strong>${ans}</strong>.` })),
        ...ordinary(shift(M, p - q), ans, 1),
      ],
    }
  }),
}

// 7 ── divide with negative powers ──────────────────────────────────────────
const q7: Spec = {
  name: 'divide-negative-powers', calculator: 'calc', difficulty: 3, marks: 2, answer_type: 'exact',
  draws: ([['6.3', 2, '3', 7], ['8.6', 6, '2', 2], ['9.2', 3, '4', 8], ['7.8', 9, '6', 4], ['9.6', 4, '8', 6], ['5.6', 5, '4', 2]] as const).map(([a, p, b, q]) => {
    const A = dec(a), B = dec(b), M = div(A, B), r = q - p, ans = sf(M, r), x = shift(M, r)
    const work = `−${p} − (−${q}) = −${p} + ${q} = ${pw(r)}`
    return {
      stem: `<p>Work out <strong>(${sf(A, -p)}) ÷ (${sf(B, -q)})</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: keep(`The front numbers and the powers of 10 can be divided separately:<br>`
        + `(${sf(A, -p)}) ÷ (${sf(B, -q)})<br>= (${a} ÷ ${b}) × (10<sup>${pw(-p)}</sup> ÷ 10<sup>${pw(-q)}</sup>)<br>`
        + `Front numbers: ${a} ÷ ${b} = ${plain(M)}.<br>`
        + `Powers of 10: when they are divided, the powers are subtracted, first take away second.<br>10<sup>−${p}</sup> ÷ 10<sup>−${q}</sup> = 10<sup>−${p} − (−${q})</sup>.<br>`
        + `Subtracting a negative number is the same as adding:<br>${work}.<br>So this part is 10<sup>${pw(r)}</sup>.<br>`
        + `The answer is <strong>${ans}</strong>.`),
      traps: [
        { value: sf(M, -p - q), m: 1, id: ADDED,
          say: `${sf(M, -p - q)} is what you get if the powers are added: −${p} + (−${q}) = −${p + q}. Dividing means subtracting the powers, and subtracting a negative number is the same as adding: ${work}. The answer is <strong>${ans}</strong>.` },
        { value: sf(M, -r), m: 1, id: SIGN,
          say: `${sf(M, -r)} is what you get if the powers are subtracted the other way round: −${q} − (−${p}) = ${pw(-r)}. It is the first power take away the second: ${work}. The answer is <strong>${ans}</strong>.` },
        { value: sf(M, p + q), m: 1, id: SIGN,
          say: `${sf(M, p + q)} is what you get if both minus signs are lost, giving ${p} + ${q} = ${p + q}. Only the second power changes sign, because it is the one being subtracted: ${work}. The answer is <strong>${ans}</strong>.` },
        { value: sf(M, p * q), m: 1, id: POWER,
          say: `${sf(M, p * q)} is what you get if the powers are multiplied: −${p} × (−${q}) = ${p * q}. When powers of 10 are divided, the powers are subtracted: ${work}. The answer is <strong>${ans}</strong>.` },
        ...([[r + 1, 'big'], [r - 1, 'small']] as const).map(([e, size]) => ({ value: sf(M, e), m: 1, id: FACTOR,
          say: `${sf(M, e)} is ten times too ${size}, because the power is 1 out. The power is ${work}, not ${pw(e)}. The answer is <strong>${ans}</strong>.` })),
        { value: sf(add(A, B, -1), r), m: 1, id: null,
          say: `${sf(add(A, B, -1), r)} is what you get if the front numbers are subtracted: ${a} − ${b} = ${plain(add(A, B, -1))}. Only the powers are subtracted. The front numbers are divided: ${a} ÷ ${b} = ${plain(M)}, so the answer is <strong>${ans}</strong>.` },
        ...[nsf(shift(mul(A, B), -p - q)), sf(mul(A, B), -p - q)].map(v => ({ value: v, m: 0, id: 'multiplied_instead_of_divided',
          say: `${v} is what you get if the two numbers are multiplied: ${a} × ${b} = ${plain(mul(A, B))} and −${p} + (−${q}) = −${p + q}. The question asks you to divide, so divide the front numbers and subtract the powers: ${a} ÷ ${b} = ${plain(M)} and ${work}. The answer is <strong>${ans}</strong>.` })),
        ...ordinary(x, ans, 1).slice(0, 1),
      ],
    }
  }),
}

// 8 ── divide in context, front below 1 ─────────────────────────────────────
const q8: Spec = {
  name: 'divide-then-normalise-masses', calculator: 'calc', difficulty: 4, marks: 2, answer_type: 'exact',
  draws: ([['3', 24, '4', 20], ['1.8', 24, '4', 19], ['1.2', 25, '8', 21], ['1.3', 26, '2', 22], ['2.8', 25, '8', 20], ['3.4', 24, '4', 19]] as const).map(([a, p, b, q]) => {
    const A = dec(a), B = dec(b), M = div(A, B), s = p - q, m = shift(M, 1), ans = sf(m, s - 1), raw = sf(M, s)
    const prod = shift(mul(A, B), p + q)
    return {
      stem: `<p>A planet has a mass of <strong>${sf(A, p)} kg</strong>.</p><p>One of its moons has a mass of <strong>${sf(B, q)} kg</strong>.</p>`
        + `<p>Work out how many of these moons would have the same total mass as the planet.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: keep(`To find how many moons match the planet, divide the planet’s mass by the moon’s mass.<br>`
        + `The front numbers and the powers of 10 can be divided separately:<br>`
        + `(${sf(A, p)}) ÷ (${sf(B, q)})<br>= (${a} ÷ ${b}) × (10<sup>${pw(p)}</sup> ÷ 10<sup>${pw(q)}</sup>)<br>`
        + `Front numbers: ${a} ÷ ${b} = ${plain(M)}.<br>`
        + `Powers of 10: when they are divided, the powers are subtracted.<br>10<sup>${p}</sup> ÷ 10<sup>${q}</sup> = 10<sup>${p} − ${q}</sup> = 10<sup>${s}</sup>.<br>`
        + `That gives ${raw}. ${plain(M)} is less than 1, so it is not in standard form yet. ${plain(m)} is ten times bigger than ${plain(M)}, so the power goes down by 1 to balance it:<br><strong>${ans}</strong>.`),
      traps: [
        { value: raw, m: 1, id: FORM,
          say: `${raw} is the right value, but it is not in standard form, because ${plain(M)} is less than 1. Make the front number ten times bigger, ${plain(m)}, and take 1 off the power to balance it: <strong>${ans}</strong>.` },
        { value: sf(m, s), m: 1, id: FACTOR,
          say: `${sf(m, s)} is what you get if ${plain(M)} is changed to ${plain(m)} and the power stays at ${s}. ${plain(m)} is ten times bigger than ${plain(M)}, so the power has to go down by 1 to keep the same value: ${raw} = <strong>${ans}</strong>.` },
        { value: sf(m, s + 1), m: 1, id: FACTOR,
          say: `${sf(m, s + 1)} is what you get if ${plain(M)} is changed to ${plain(m)} and the power goes up by 1. The front number has got ten times bigger, so the power has to go down by 1 to balance it: ${raw} = <strong>${ans}</strong>.` },
        { value: sf(m, s - 2), m: 1, id: FACTOR,
          say: `${sf(m, s - 2)} is ten times too small. Dividing the front numbers and subtracting the powers gives ${raw}. Changing ${plain(M)} to ${plain(m)} makes the front number ten times bigger, so take 1 off the power, not 2: ${s} − 1 = ${s - 1}, giving <strong>${ans}</strong>.` },
        { value: sf(m, p + q - 1), m: 1, id: ADDED,
          say: `${sf(m, p + q - 1)} is what you get if the powers are added: ${p} + ${q} = ${p + q}. Adding is for multiplying. Dividing means subtracting the powers: ${p} − ${q} = ${s}, so the answer is ${raw} = <strong>${ans}</strong>.` },
        { value: nsf(prod), m: 0, id: 'multiplied_instead_of_divided',
          say: `${nsf(prod)} is what you get if the two masses are multiplied. To find how many moons match the planet, see how many times the moon’s mass goes into the planet’s mass, which is a division: (${sf(A, p)}) ÷ (${sf(B, q)}) = ${raw} = <strong>${ans}</strong>.` },
        { value: sf(M, p + q), m: 1, id: ADDED,
          say: `${sf(M, p + q)} is what you get if the powers are added: ${p} + ${q} = ${p + q}. Adding is for multiplying. Dividing means subtracting the powers: ${p} − ${q} = ${s}, so the answer is ${raw} = <strong>${ans}</strong>.` },
        ...([[m, -s - 1], [M, -s]] as const).map(([f, e]) => ({ value: sf(f, e), m: 1, id: ORDER,
          say: `${sf(f, e)} cannot be right, because it is less than 1 and the planet is much heavier than one moon. The powers have been subtracted the other way round: ${q} − ${p} = −${s}. It is the planet’s power take away the moon’s: ${p} − ${q} = ${s}, so the answer is ${raw} = <strong>${ans}</strong>.` })),
        { value: `−${sf(add(B, A, -1), s)}`, m: 1, id: null,
          say: `−${sf(add(B, A, -1), s)} cannot be right, because the number of moons cannot be negative. The front numbers have been subtracted: ${a} − ${b} = −${plain(add(B, A, -1))}. Only the powers are subtracted. The front numbers are divided: ${a} ÷ ${b} = ${plain(M)}, which gives ${raw} = <strong>${ans}</strong>.` },
        { value: sf(add(B, A, -1), s), m: 1, id: null,
          say: `${sf(add(B, A, -1), s)} is what you get if the front numbers are subtracted: ${b} − ${a} = ${plain(add(B, A, -1))}. Only the powers are subtracted. The front numbers are divided: ${a} ÷ ${b} = ${plain(M)}, which gives ${raw} = <strong>${ans}</strong>.` },
        ...ordinary(shift(M, s), ans, 1),
      ],
    }
  }),
}

// 9 ── add, powers one apart ────────────────────────────────────────────────
const q9: Spec = {
  name: 'add-different-powers', difficulty: 3, marks: 2, answer_type: 'exact',
  draws: ([['4.2', 5, '3'], ['6.1', 7, '2'], ['2.6', 4, '7'], ['5.3', 6, '4'], ['7.4', 8, '2'], ['1.8', 6, '6']] as const).map(([a, p, b]) => {
    const q = p - 1, A = dec(a), B = dec(b), b1 = shift(B, -1), S = add(A, b1), F = add(A, B), ans = sf(S, p)
    const W = add(A, shift(B, 1))
    const same = `${sf(B, q)} = ${sf(b1, p)}`
    return {
      stem: `<p>Work out <strong>(${sf(A, p)}) + (${sf(B, q)})</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: `The front numbers can only be added when both powers of 10 are the same, because until then they count different things.<br>`
        + `10<sup>${p}</sup> is ten times bigger than 10<sup>${q}</sup>, so it takes a front number ten times smaller: ${same}.<br>`
        + `Now both are counting 10<sup>${p}</sup>: ${a} + ${plain(b1)} = ${plain(S)}, so the answer is <strong>${ans}</strong>.<br>`
        + `<br><strong>Another way: change both to ordinary numbers first</strong><br>`
        + `${sf(A, p)} = ${big(shift(A, p))} and ${sf(B, q)} = ${big(shift(B, q))}.<br>`
        + `${big(shift(A, p))} + ${big(shift(B, q))} = ${big(shift(S, p))}.<br>`
        + `Now change back to standard form. Getting from ${plain(S)} to ${big(shift(S, p))} moves the decimal point ${p} places to the right, so the answer is <strong>${ans}</strong>.`,
      traps: [
        { value: sf(F, p), m: 0, id: UNLIKE,
          say: `${sf(F, p)} is what you get if the front numbers are added as they stand: ${a} + ${b} = ${plain(F)}. The ${a} counts 10<sup>${p}</sup> and the ${b} counts 10<sup>${q}</sup>, so they cannot be added yet. Make the powers match first: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving <strong>${ans}</strong>.` },
        { value: sf(F, p + q), m: 0, id: UNLIKE,
          say: `${sf(F, p + q)} is what you get if the front numbers are added and the powers are added. Adding powers is for multiplying. To add, make the powers match first: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving <strong>${ans}</strong>.` },
        { value: sf(F, q), m: 0, id: UNLIKE,
          say: `${sf(F, q)} cannot be right, because it is smaller than ${sf(A, p)}, which is one of the numbers being added. The front numbers cannot be added until the powers match: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving <strong>${ans}</strong>.` },
        ...[nsf(shift(W, p)), sf(W, p)].map(v => ({ value: v, m: 0, id: FACTOR,
          say: `${v} is what you get if ${sf(B, q)} is changed to ${sf(shift(B, 1), p)}. The power has gone up by 1, so the front number has to get ten times smaller, not bigger: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving <strong>${ans}</strong>.` })),
        { value: nsf(shift(add(shift(A, 1), b1), p)), m: 0, id: FACTOR,
          say: `${nsf(shift(add(shift(A, 1), b1), p))} is what you get if ${sf(A, p)} is written as ${big(shift(A, p + 1))}, which is ten times too big. The decimal point moves ${p} places to the right, so it is ${big(shift(A, p))}. Then ${big(shift(A, p))} + ${big(shift(B, q))} = ${big(shift(S, p))} = <strong>${ans}</strong>.` },
        { value: nsf(shift(add(A, shift(B, -2)), p)), m: 0, id: FACTOR,
          say: `${nsf(shift(add(A, shift(B, -2)), p))} is what you get if ${sf(B, q)} is changed to ${sf(shift(B, -2), p)}, which is ten times too small. The power has only gone up by 1, so the front number is divided by 10 just once: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving <strong>${ans}</strong>.` },
        ...backOut(shift(S, p), 1),
        ...ordinary(shift(S, p), ans, 1),
      ],
    }
  }),
}

// 10 ── add an ordinary number to one in standard form ──────────────────────
const q10: Spec = {
  name: 'add-ordinary-and-standard', difficulty: 3, marks: 2, answer_type: 'exact',
  draws: ([['5.4', 5, '3.8'], ['2.3', 6, '4.5'], ['6.1', 4, '2.7'], ['1.6', 6, '7.2'], ['4.7', 5, '1.9'], ['3.2', 7, '5.4']] as const).map(([a, p, b]) => {
    const q = p - 1, A = dec(a), B = dec(b), x = shift(A, p), y = shift(B, q), S = add(x, y), ans = nsf(S), F = add(A, B)
    const hi = add(shift(x, 1), y), lo = add(shift(x, -1), y)
    return {
      stem: `<p>Work out <strong>${sf(A, p)} + ${big(y)}</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: `The two numbers are written in different forms, so write them the same way before adding.<br>`
        + `${sf(A, p)} = ${big(x)}, because the decimal point moves ${p} places to the right.<br>`
        + `${big(x)} + ${big(y)} = ${big(S)}.<br>`
        + `Back in standard form, the front number is ${plain(norm(S).m)}. Getting from ${plain(norm(S).m)} to ${big(S)} moves the decimal point ${p} places to the right: <strong>${ans}</strong>.`,
      traps: [
        { value: sf(F, p), m: 0, id: UNLIKE,
          say: `${sf(F, p)} is what you get if the digits ${a} and ${b} are added without looking at their size. ${big(y)} is ${sf(B, q)}, not ${sf(B, p)}. Write both as ordinary numbers: ${big(x)} + ${big(y)} = ${big(S)} = <strong>${ans}</strong>.` },
        { value: nsf(hi), m: 1, id: FACTOR,
          say: `${nsf(hi)} is what you get if ${sf(A, p)} is written as ${big(shift(x, 1))}, which has one zero too many. The decimal point moves ${p} places to the right, so it is ${big(x)}. Then ${big(x)} + ${big(y)} = ${big(S)} = <strong>${ans}</strong>.` },
        { value: nsf(lo), m: 0, id: null,
          say: `${nsf(lo)} cannot be right, because it is ${big(lo)}, which is smaller than ${sf(A, p)}, one of the numbers being added. The decimal point in ${a} moves ${p} places to the right, so ${sf(A, p)} is ${big(x)}. Then ${big(x)} + ${big(y)} = ${big(S)} = <strong>${ans}</strong>.` },
        ...backOut(S, 1),
        ...ordinary(S, ans, 1),
      ],
    }
  }),
}

// 11 ── add with negative powers, and the front goes past 10 ────────────────
const q11: Spec = {
  name: 'add-negative-powers-carry', difficulty: 4, marks: 3, answer_type: 'exact',
  draws: ([['9.6', 3, '7'], ['9.4', 5, '8'], ['9.8', 4, '6'], ['9.7', 3, '9'], ['9.9', 6, '8'], ['9.3', 4, '8']] as const).map(([a, p, b]) => {
    const q = p + 1, A = dec(a), B = dec(b), b1 = shift(B, -1), S = add(A, b1), m = shift(S, -1), F = add(A, B)
    const ans = sf(m, 1 - p), raw = sf(S, -p), W = add(A, shift(B, 1))
    const same = `${sf(B, -q)} = ${sf(b1, -p)}`
    return {
      stem: `<p>Work out <strong>(${sf(A, -p)}) + (${sf(B, -q)})</strong>.</p>${ASK}${HINT}`,
      answer: ans,
      explanation: `The powers have to match before the front numbers can be added.<br>`
        + `10<sup>−${p}</sup> is ten times bigger than 10<sup>−${q}</sup>, so it takes a front number ten times smaller: ${same}.<br>`
        + `${a} + ${plain(b1)} = ${plain(S)}, which gives ${raw}.<br>`
        + `${plain(S)} is more than 10, so it is not in standard form yet. ${plain(S)} is ${plain(m)} × 10, and that extra 10 adds 1 to the power: −${p} + 1 = −${p - 1}. The answer is <strong>${ans}</strong>.<br>`
        + `<br><strong>Another way: change both to ordinary numbers first</strong><br>`
        + `${sf(A, -p)} = ${plain(shift(A, -p))} and ${sf(B, -q)} = ${plain(shift(B, -q))}.<br>`
        + `${plain(shift(A, -p))} + ${plain(shift(B, -q))} = ${plain(shift(S, -p))}.<br>`
        + `Now change back to standard form. Getting from ${plain(m)} to ${plain(shift(S, -p))} moves the decimal point ${p - 1} places to the left, which makes the number smaller, so the power is −${p - 1}. The answer is <strong>${ans}</strong>.`,
      traps: [
        { value: raw, m: 2, id: FORM,
          say: `${raw} is the right value, but it is not in standard form, because ${plain(S)} is more than 10. Write ${plain(S)} as ${plain(m)} × 10. The extra 10 adds 1 to the power, and −${p} + 1 = −${p - 1}: <strong>${ans}</strong>.` },
        { value: sf(m, -p - 1), m: 2, id: FACTOR,
          say: `${sf(m, -p - 1)} is what you get if the power goes from −${p} to −${p + 1}, which makes the number smaller. Changing ${plain(S)} to ${plain(m)} has already made the front number ten times smaller, so the power has to go up to balance it: −${p} + 1 = −${p - 1}, giving <strong>${ans}</strong>.` },
        { value: sf(m, -p), m: 2, id: FACTOR,
          say: `${sf(m, -p)} is what you get if ${plain(S)} is changed to ${plain(m)} and the power stays at −${p}. ${plain(m)} is ten times smaller than ${plain(S)}, so the power has to go up by 1 to keep the same value: −${p} + 1 = −${p - 1}, giving <strong>${ans}</strong>.` },
        ...[nsf(shift(F, -p)), sf(F, -p)].map(v => ({ value: v, m: 0, id: UNLIKE,
          say: `${v} is what you get if the front numbers are added as they stand: ${a} + ${b} = ${plain(F)}. The ${a} counts 10<sup>−${p}</sup> and the ${b} counts 10<sup>−${q}</sup>, so they cannot be added yet. Make the powers match first: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving ${raw} = <strong>${ans}</strong>.` })),
        ...[nsf(shift(W, -p)), sf(W, -p)].map(v => ({ value: v, m: 0, id: FACTOR,
          say: `${v} is what you get if ${sf(B, -q)} is changed to ${sf(shift(B, 1), -p)}. 10<sup>−${p}</sup> is bigger than 10<sup>−${q}</sup>, so the front number has to get ten times smaller, not bigger: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving ${raw} = <strong>${ans}</strong>.` })),
        { value: sf(m, 2 - p), m: 2, id: FACTOR,
          say: `${sf(m, 2 - p)} is ten times too big. Adding gives ${raw}. Writing ${plain(S)} as ${plain(m)} × 10 brings in one extra 10, so the power goes up by 1, not 2: −${p} + 1 = −${p - 1}, giving <strong>${ans}</strong>.` },
        { value: nsf(shift(add(shift(A, 1), b1), -p)), m: 0, id: FACTOR,
          say: `${nsf(shift(add(shift(A, 1), b1), -p))} is what you get if ${sf(A, -p)} is written as ${plain(shift(A, 1 - p))}, which is ten times too big. The decimal point moves ${p} places to the left, so it is ${plain(shift(A, -p))}. Then ${plain(shift(A, -p))} + ${plain(shift(B, -q))} = ${plain(shift(S, -p))} = <strong>${ans}</strong>.` },
        { value: nsf(shift(add(A, shift(B, -2)), -p)), m: 0, id: FACTOR,
          say: `${nsf(shift(add(A, shift(B, -2)), -p))} is what you get if ${sf(B, -q)} is changed to ${sf(shift(B, -2), -p)}, which is ten times too small. The power has only gone up by 1, so the front number is divided by 10 just once: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving ${raw} = <strong>${ans}</strong>.` },
        ...[nsf(shift(add(A, B), -p - q)), sf(add(A, B), -p - q)].map(v => ({ value: v, m: 0, id: UNLIKE,
          say: `${v} is what you get if the front numbers are added and the powers are added: ${a} + ${b} = ${plain(add(A, B))} and −${p} + (−${q}) = −${p + q}. Adding powers is for multiplying. To add the numbers, make the powers match first: ${same}. Then ${a} + ${plain(b1)} = ${plain(S)}, giving ${raw} = <strong>${ans}</strong>.` })),
        { value: sf(m, p - 1), m: 2, id: SIGN,
          say: `${sf(m, p - 1)} cannot be right, because it is more than 100, and both numbers being added are much smaller than 1. The power needs its minus sign: <strong>${ans}</strong>.` },
        ...ordinary(shift(S, -p), ans, 2),
      ],
    }
  }),
}

// ── ordering ───────────────────────────────────────────────────────────────
type Item = { L: string; front: number; p: number; show: string; val: number }
const L4 = ['A', 'B', 'C', 'D']
const by = (xs: Item[], f: (i: Item) => number) => [...xs].sort((x, y) => f(x) - f(y)).map(i => i.L).join(', ')
const list = (xs: Item[]) => `<p style="font-size:1.1em;line-height:1.9">${xs.map(i => `<strong>${i.L}</strong> &nbsp; ${i.show}`).join('<br>')}</p>`
const ORDER_HINT = `<p style="font-size:0.9em;color:#555">Type the four letters, separated by commas.</p>`

const q12: Spec = {
  name: 'order-positive-and-negative-powers', difficulty: 3, marks: 1, answer_type: 'exact',
  draws: ([
    [[3.1, -2], [2.7, 3], [8.4, -5], [5.6, 6]],
    [[6.2, 4], [7.5, -3], [1.8, 5], [4.9, -6]],
    [[2.3, -4], [9.1, -7], [6.8, 2], [1.4, 5]],
    [[7.7, -6], [3.5, 7], [4.1, -3], [4.4, 2]],
    [[2.9, -3], [1.6, 6], [6.7, -5], [8.3, 2]],
    [[9.4, 3], [5.8, -2], [2.6, 4], [7.1, -6]],
  ] as [number, number][][]).map(d => {
    const xs = d.map(([f, p], i): Item => ({ L: L4[i], front: f, p, show: sf(dec(String(f)), p), val: f * 10 ** p }))
    const ans = by(xs, i => i.val)
    const s = [...xs].sort((x, y) => x.val - y.val)
    const [n1, n2, p1, p2] = s
    const negRev = [n2, n1, p1, p2].map(i => i.L).join(', ')
    const abs = by(xs, i => Math.abs(i.p)), front = by(xs, i => i.front), rev = [...s].reverse().map(i => i.L).join(', ')
    const pows = s.map(i => pw(i.p)).join(', ')
    return {
      stem: `<p>Write these numbers in order of size, starting with the <strong>smallest</strong>.</p>${list(xs)}${ORDER_HINT}`,
      answer: ans,
      explanation: `Look at the powers first. Every front number is between 1 and 10, so it can never make up for a lower power of 10.<br>`
        + `The lower the power, the smaller the number, and a negative power means the number is less than 1.<br>`
        + `The powers from lowest to highest are ${pows}. (−${-n1.p} is lower than −${-n2.p}: ${sf(dec(String(n1.front)), n1.p)} has been divided by 10 more times.)<br>`
        + `In order: <strong>${ans}</strong>.`,
      traps: [
        { value: negRev, m: 0, id: null,
          say: `${negRev} is what you get if 10<sup>−${-n1.p}</sup> is taken to be bigger than 10<sup>−${-n2.p}</sup>. A negative power means dividing by 10 that many times, so −${-n1.p} makes the smaller number: ${n1.L} is ${plain(shift(dec(String(n1.front)), n1.p))} and ${n2.L} is ${plain(shift(dec(String(n2.front)), n2.p))}. In order: <strong>${ans}</strong>.` },
        { value: abs, m: 0, id: SIGN,
          say: `${abs} is what you get if the minus signs in the powers are ignored. A negative power makes a number less than 1, so ${n1.L} and ${n2.L} are both smaller than ${p1.L} and ${p2.L}. The powers in order are ${pows}, which gives <strong>${ans}</strong>.` },
        { value: front, m: 0, id: 'compared_unlike_quantities',
          say: `${front} is the order of the front numbers on their own. The power matters more: ${p2.L} is ${big(shift(dec(String(p2.front)), p2.p))}, but ${n1.L} is only ${plain(shift(dec(String(n1.front)), n1.p))}. The powers in order are ${pows}, which gives <strong>${ans}</strong>.` },
        { value: rev, m: 0, id: null,
          say: `${rev} is the right order backwards, starting with the largest. Starting with the smallest gives <strong>${ans}</strong>.` },
      ],
    }
  }),
}

// 13 ── ordering when powers tie and one number is ordinary ─────────────────
// w = f × 10^-n, z = the digits of w with a 0 slipped in (same power),
// o = w ten times bigger, written as an ordinary decimal, t = one power lower.
const q13: Spec = {
  name: 'order-equal-powers-and-a-decimal', difficulty: 4, marks: 2, answer_type: 'exact',
  draws: ([
    ['4.5', 3, '3.6', 'wozt'], ['6.8', 4, '5.7', 'tzow'], ['3.7', 3, '2.9', 'zwto'],
    ['7.2', 4, '6.4', 'otwz'], ['5.9', 3, '4.3', 'wtzo'], ['8.3', 4, '7.6', 'ztow'],
  ] as const).map(([f, n, tf, order]) => {
    const w = dec(f), z = dec(`${f[0]}.0${f[2]}`), t = dec(tf), zs = `${f[0]}.0${f[2]}`
    const V: Record<string, { x: Dec; show: string }> = {
      w: { x: shift(w, -n), show: sf(w, -n) }, z: { x: shift(z, -n), show: sf(z, -n) },
      o: { x: shift(w, 1 - n), show: plain(shift(w, 1 - n)) }, t: { x: shift(t, -n - 1), show: sf(t, -n - 1) },
    }
    const lab = (k: string) => L4[(order as string).indexOf(k)]
    const seq = (ks: string) => ks.split('').map(lab).join(', ')
    const ans = seq('tzwo')
    const P = (k: string) => plain(V[k].x)
    return {
      stem: `<p>Write these numbers in order of size, starting with the <strong>smallest</strong>.</p>`
        + `<p style="font-size:1.1em;line-height:1.9">${order.split('').map((k, i) => `<strong>${L4[i]}</strong> &nbsp; ${V[k].show}`).join('<br>')}</p>${ORDER_HINT}`,
      answer: ans,
      explanation: `Put all four in the same form before comparing. In standard form, ${P('o')} is ${sf(w, 1 - n)}.<br>`
        + `The power decides first. The lowest power is −${n + 1}, so ${lab('t')} is the smallest, and the highest power is −${n - 1}, so ${lab('o')} is the largest.<br>`
        + `${lab('z')} and ${lab('w')} have the same power, so compare their front numbers: ${zs} is less than ${f}.<br>`
        + `In order: <strong>${ans}</strong>. As ordinary numbers these are ${P('t')}, ${P('z')}, ${P('w')} and ${P('o')}.`,
      traps: [
        { value: seq('twzo'), m: 1, id: null,
          say: `${seq('twzo')} is what you get if ${f} is taken to be less than ${zs}. More digits do not make a decimal bigger: ${f} has ${f[2]} tenths and ${zs} has 0 tenths, so ${zs} is smaller and ${lab('z')} comes before ${lab('w')}. In order: <strong>${ans}</strong>.` },
        { value: seq('ozwt'), m: 0, id: null,
          say: `${seq('ozwt')} is what you get if 10<sup>−${n + 1}</sup> is taken to be the biggest power. A negative power means dividing by 10 that many times, so −${n + 1} makes the smallest number: ${lab('t')} is ${P('t')}. ${lab('o')} is ${P('o')}, the largest. In order: <strong>${ans}</strong>.` },
        { value: seq('otzw'), m: 0, id: 'compared_unlike_quantities',
          say: `${seq('otzw')} is the order of the front numbers with the powers left out, and with ${P('o')} compared as it stands. Put them all in the same form first: ${lab('t')} is ${P('t')}, ${lab('z')} is ${P('z')}, ${lab('w')} is ${P('w')} and ${lab('o')} is ${P('o')}. In order: <strong>${ans}</strong>.` },
        { value: seq('owzt'), m: 1, id: null,
          say: `${seq('owzt')} is the right order backwards, starting with the largest. Starting with the smallest gives <strong>${ans}</strong>.` },
      ],
    }
  }),
}

const specs = [q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, q11, q12, q13]

function row(s: Spec) {
  const D = s.draws
  return {
    skill_ids: ['standard_form'], difficulty: s.difficulty, marks: s.marks, kind: 'mastery',
    calculator: s.calculator ?? 'non_calc', question_type: s.answer_type, answer_type: s.answer_type,
    tolerance: s.answer_type === 'numeric' ? 0 : null,
    requires_simplest: s.answer_type === 'exact',
    question_template: T(D.map(d => d.stem)),
    parameters: { sel: { type: 'integer', min: 0, max: D.length - 1 } },
    answer_template: T(D.map(d => d.answer)),
    traps: D[0].traps.map((t0, i) => {
      if (D.some(d => d.traps.length !== D[0].traps.length || d.traps[i].m !== t0.m || d.traps[i].id !== t0.id)) throw new Error(`${s.name}: ragged traps`)
      return {
        answer_template: T(D.map(d => d.traps[i].value)), response: T(D.map(d => d.traps[i].say)),
        method_marks: t0.m, ...(t0.id ? { misconception: t0.id } : {}),
      }
    }),
    explanation: T(D.map(d => d.explanation)),
    image: false, is_published: false,
  }
}

const text = (h: string) => h.replace(/<sup>/g, '^').replace(/<br>/g, '\n      ').replace(/<\/p>/g, '\n      ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')

function check(show: boolean) {
  const bad: string[] = []
  for (const s of specs) {
    const r = row(s)
    s.draws.forEach((d, sel) => {
      const ev = (t: string) => evaluateTemplate(t, { sel }), at = `${s.name} sel=${sel}`
      const same = (what: string, tpl: string, want: string) => { if (ev(tpl) !== want) bad.push(`${at} ${what}: rendered "${ev(tpl)}" want "${want}"`) }
      same('stem', r.question_template, d.stem); same('answer', r.answer_template, d.answer); same('explanation', r.explanation, d.explanation)
      const traps = r.traps.map((t, i) => {
        same(`trap ${i}`, t.answer_template, d.traps[i].value); same(`response ${i}`, t.response, d.traps[i].say)
        return { answer: ev(t.answer_template), response: ev(t.response), method_marks: t.method_marks, misconception: (t as any).misconception ?? null }
      })
      const ans = ev(r.answer_template)
      const g = (x: string) => checkAnswer(x, ans, s.answer_type, r.tolerance, traps, r.requires_simplest, r.answer_template)
      const typed = (v: string, x = 'x') => v.replace(/<sup>/, '^').replace(/<\/sup>/, '').replace(/−/g, '-').replace(/ × /, ` ${x} `)
      for (const form of [ans, typed(ans), typed(ans, '×'), typed(ans, '*'), typed(ans).replace(/ /g, '')]) if (!g(form).correct) bad.push(`${at}: right answer typed "${form}" rejected`)
      if (/^\d+$/.test(ans)) for (const f of [group(ans, ','), group(ans, ' ')]) if (!g(f).correct) bad.push(`${at}: "${f}" rejected`)
      traps.forEach((t, i) => {
        const res = g(typed(t.answer))
        const first = traps.findIndex(o => o.answer === t.answer)
        if (first < i && !res.correct && res.trap?.response === traps[first].response) console.log(`note ${at}: trap ${i} "${typed(t.answer)}" is answered by trap ${first}`)
        else if (res.correct || res.trap?.response !== t.response) bad.push(`${at}: trap ${i} "${typed(t.answer)}" gave ${res.correct ? 'CORRECT' : JSON.stringify(res.trap?.response ?? res.message).slice(0, 80)}`)
        const lead = t.response.replace(/\u00a0/g, '')
        if (!lead.startsWith(`${t.answer.replace(/,(?=\d)/g, '')} is `) && !lead.startsWith(`${t.answer} is `) && !lead.startsWith(`${t.answer} cannot`)) bad.push(`${at}: trap ${i} opens "${t.response.slice(0, 40)}"`)
        if (t.method_marks >= s.marks) bad.push(`${at}: trap ${i} method marks`)
        if (t.answer.startsWith('5.5 × 10')) bad.push(`${at}: trap ${i} is the typing example`)
      })
      if (ans.startsWith('5.5 × 10')) bad.push(`${at}: answer is the typing example`)
      if (['A, B, C, D', 'D, C, B, A'].includes(ans)) bad.push(`${at}: letters already in order`)
      if (s.answer_type === 'exact' && ans.includes('×') && !/^\d\.\d*[1-9] /.test(ans)) bad.push(`${at}: answer front ${ans}`)
    })
    if (show) for (const sel of [0, 1]) {
      const d = s.draws[sel]
      console.log(`\n=== ${s.name} d${s.difficulty} [${s.marks}] sel=${sel}\n      ${text(d.stem)}\n   ANS ${text(d.answer)}\n   EXP ${text(d.explanation)}`)
      if (sel === 0) d.traps.forEach(t => console.log(`   TRAP ${text(t.value)} (${t.m}, ${t.id})\n      ${text(t.say)}`))
    }
    else console.log(s.name, s.draws.map(d => text(d.answer)).join(' | '))
  }
  if (bad.length) { console.error('\nPROBLEMS\n' + bad.join('\n')); process.exit(1) }
  console.log('\nall wording and grader checks passed')
}

async function main() {
  check(process.argv.includes('--show'))
  const j = process.argv.indexOf('--json')
  if (j !== -1) { writeFileSync(process.argv[j + 1], JSON.stringify(specs.map(row), null, 2)); return }
  if (!process.argv.includes('--insert')) return
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: old, error: e0 } = await db.from('questions').select('question_template').contains('skill_ids', ['standard_form']).is('source_paper', null)
  if (e0) throw e0
  const have = new Set(old!.map(o => o.question_template))
  const todo = specs.filter(s => !have.has(row(s).question_template))
  if (!todo.length) { console.log('nothing to insert: every row is already there'); return }
  for (const s of todo) {
    const { data, error } = await db.from('questions').insert(row(s)).select('id, is_published').single()
    if (error) throw error
    console.log(`${data.id}  published=${data.is_published}  d${s.difficulty}  ${s.name}`)
  }
}
main().catch(e => { console.error(e); process.exit(1) })
