import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// Three questions for the negative and fractional indices investigation
// (data/investigations/fractionalAndNegativeIndices.ts). The bank had three
// published questions on the skill — a^(−b), a^(½), a^(⅓) — and they are
// sections 1 and 2's checks. Nothing asked for a power like ⅔, a negative one,
// or the fraction base the exam favours.
//
//   0. "Write 10^(−n) as a decimal" — section 1's check (added 2026-12-04,
//      when powers of 10 became the first section)
//   1. "Evaluate a^(m/n)"        — section 4's check
//   2. "Evaluate a^(−m/n)"       — section 5's check
//   3. "Evaluate (p/q)^(−m/n)"   — handed over at the end
//
// The three numbered 1–3 are published; --insert skips any row that exists.
//
// Every trap response opens with the student's own value; every misreading of
// the power has a trap (review lessons 11 and 12). No root of 2 is ever
// squared: 2² = 2 × 2 would make the doubling trap the right answer.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-fractional-indices.ts            write + verify only
//   npx tsx scripts/draft-fractional-indices.ts --insert   also insert as drafts
// ─────────────────────────────────────────────────────────────────────────────

const sel = { sel: { type: 'integer', min: 0, max: 5 } }
const pick = (xs: readonly (number | string)[]) => `[${xs.map(x => (typeof x === 'string' ? `"${x}"` : x)).join(',')}][sel]`

// ── 1. a^(m/n) ───────────────────────────────────────────────────────────────
// [a, m, n]: a × m/n whole, so the multiplying trap is a number a student
// writes; the root never 2 where it is squared.
const S1 = [[27, 2, 3], [16, 3, 4], [216, 2, 3], [36, 3, 2], [100, 3, 2], [27, 4, 3]] as const
const A1 = pick(S1.map(s => s[0]))
const M1 = pick(S1.map(s => s[1]))
const N1 = pick(S1.map(s => s[2]))
const R1 = pick(S1.map(([a, , n]) => Math.round(a ** (1 / n))))
const V1 = pick(S1.map(([a, m, n]) => Math.round(a ** (m / n))))
const power1 = `{{${A1}}}<sup>{{${M1}}}/{{${N1}}}</sup>`

// ── 2. a^(−m/n) ──────────────────────────────────────────────────────────────
const S2 = [[64, 2, 3], [27, 2, 3], [16, 3, 4], [25, 3, 2], [125, 2, 3], [9, 3, 2]] as const
const A2 = pick(S2.map(s => s[0]))
const M2 = pick(S2.map(s => s[1]))
const N2 = pick(S2.map(s => s[2]))
const R2 = pick(S2.map(([a, , n]) => Math.round(a ** (1 / n))))
const V2 = pick(S2.map(([a, m, n]) => Math.round(a ** (m / n))))
const power2 = `{{${A2}}}<sup>&#8722;{{${M2}}}/{{${N2}}}</sup>`

// ── 3. (p/q)^(−m/n) ──────────────────────────────────────────────────────────
// [p, q, m, n]: the answer is (q/p)^(m/n), every part whole.
const S3 = [[27, 8, 2, 3], [16, 81, 3, 4], [25, 4, 1, 2], [9, 16, 1, 2], [8, 125, 2, 3], [64, 27, 2, 3]] as const
const fr = (n: number, d: number) => `${n}/${d}`
const pw = (p: number, q: number, m: number, n: number) =>
  [Math.round(p ** (1 / n)) ** m, Math.round(q ** (1 / n)) ** m] as const
const P3 = pick(S3.map(s => s[0]))
const Q3 = pick(S3.map(s => s[1]))
const M3 = pick(S3.map(s => s[2]))
const N3 = pick(S3.map(s => s[3]))
const ANS3 = pick(S3.map(([p, q, m, n]) => { const [top, bottom] = pw(q, p, m, n); return fr(top, bottom) }))
const NOFLIP3 = pick(S3.map(([p, q, m, n]) => { const [top, bottom] = pw(p, q, m, n); return fr(top, bottom) }))
const NEG3 = pick(S3.map(([p, q, m, n]) => { const [top, bottom] = pw(q, p, m, n); return `-${fr(top, bottom)}` }))
const FLIP3 = pick(S3.map(([p, q]) => fr(q, p)))
const ROOT_NAME: Record<number, string> = { 2: 'square root', 3: 'cube root', 4: 'fourth root' }
/**
 * The root and power, worked on the flipped fraction — said per set, because a
 * power of ½ is a root and nothing more, and "a root and a power" was false for
 * it (review lesson 8: true for every set).
 */
const WORK3 = pick(S3.map(([p, q, m, n]) => {
  const [rq, rp] = [Math.round(q ** (1 / n)), Math.round(p ** (1 / n))]
  const [top, bottom] = pw(q, p, m, n)
  return m === 1
    ? `A power of 1/${n} is the ${ROOT_NAME[n]}, of the top and the bottom: ${rq}/${rp}.`
    : `Root first, the ${ROOT_NAME[n]} of the top and the bottom: ${rq}/${rp}. Then the power ${m}: ${top}/${bottom}.`
}))
const power3 = `({{frac(${P3}, ${Q3})}})<sup>&#8722;{{${M3}}}/{{${N3}}}</sup>`

// ── Explanations broken down, and the fraction the wrong way round ───────────
// Review, 2026-12-04: the explanations a line at a time, every root and power
// shown as the multiplication it is; and a trap for the power's fraction
// turned upside down (27^(3/2) for 27^(2/3)). That value is usually
// irrational, and a trap only fires on what the student actually types — so
// each gets the forms a student would: on the numeric question its 2 dp and
// 1 dp roundings (tolerance 0 matches only those), on the fraction questions
// a fraction (matched within 0.001) and a decimal (matched exactly).

/** Per-set text, quoted safely for a template expression: HTML in it uses single quotes. */
const pickText = (xs: readonly string[]) => `[${xs.map(x => JSON.stringify(x)).join(',')}][sel]`
const MINUS = '&#8722;'
const TIMES = ' &#215; '
const sup = (s: string | number) => `<sup>${s}</sup>`
/** A stacked fraction, as the bank's frac() draws one — single quotes, so it can sit in pickText. */
const fracH = (n: string | number, d: string | number) =>
  `<span style='display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;`
  + `margin:0 3px;font-size:0.9em;line-height:1.3;'><span style='border-bottom:1px solid currentColor;`
  + `padding:0 4px;text-align:center;'>${n}</span><span style='padding:0 4px;text-align:center;'>${d}</span></span>`
const ROOT_OF: Record<number, string> = { 2: 'square root', 3: 'cube root', 4: 'fourth root', 5: 'fifth root' }
const POWER_OF: Record<number, string> = { 1: 'power 1', 2: 'square', 3: 'cube', 4: 'fourth power' }
/** r × r × r, n of them. */
const times = (r: number, n: number) => Array.from({ length: n }, () => r).join(TIMES)
/** One root-then-power, as lines: the root and why, then the power as a multiplication. */
const rootThenPower = (a: number, m: number, n: number) => {
  const r = Math.round(a ** (1 / n))
  const lines = [`The ${ROOT_OF[n]} of ${a} is ${r}, because ${times(r, n)} = ${a}.`]
  if (m > 1) lines.push(`Then the ${POWER_OF[m]}: ${r}${sup(m)} = ${times(r, m)} = ${r ** m}.`)
  return lines
}

/** A value as typed: no trailing zeros. */
const typed = (v: number) => String(Number(v.toPrecision(12)))
/** Two different roundings a student might type, neither one of `avoid`. */
function twoForms(v: number, avoid: readonly number[], small = Math.abs(v) < 1): [number, number] {
  const dp = (k: number) => Number(v.toFixed(k))
  const sf = (k: number) => Number(v.toPrecision(k))
  const cands = small ? [sf(3), sf(2), sf(4)] : [dp(2), dp(1), dp(0), sf(3), dp(3)]
  const out: number[] = []
  for (const c of cands) {
    if (out.includes(c) || avoid.some(a => Math.abs(a - c) < 1e-9)) continue
    out.push(c)
    if (out.length === 2) break
  }
  if (out.length < 2) throw new Error(`no two forms for ${v}`)
  return [out[0], out[1]]
}
const isWhole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9

// 1. a^(m/n): explanation, and the swap a^(n/m) at two roundings.
const EXPL1 = pickText(S1.map(([a, m, n]) => [
  `The power is a fraction, ${m}/${n}. The bottom, ${n}, means the ${ROOT_OF[n]}; the top, ${m}, means the ${POWER_OF[m]}.`,
  `Take the root first, while the number is small.`,
  ...rootThenPower(a, m, n),
  `So ${a}${sup(`${m}/${n}`)} = <strong>${Math.round(a ** (m / n))}</strong>.`,
].join('<br>')))
const SWAP1 = S1.map(([a, m, n]) => {
  const v = Math.round(a ** (m / n))
  const r = Math.round(a ** (1 / n))
  return twoForms(a ** (n / m), [v, a * m / n, r, a ** m, r * m])
})
const SWAP1_2 = pickText(SWAP1.map(f => typed(f[0])))
const SWAP1_1 = pickText(SWAP1.map(f => typed(f[1])))
const swap1Response = (form: string) => `{{${form}}} comes from {{${A1}}}<sup>{{${N1}}}/{{${M1}}}</sup>: the fraction in `
  + `the power turned upside down. The bottom of the fraction is the root and the top is the power, so in `
  + `{{${A1}}}<sup>{{${M1}}}/{{${N1}}}</sup> the {{${N1}}} is the root: {{${A1}}}<sup>1/{{${N1}}}</sup> = `
  + `{{${R1}}}, then {{${R1}}}<sup>{{${M1}}}</sup> = {{${V1}}}.`

// 2. a^(−m/n): explanation, and the swap a^(−n/m) as a fraction and a decimal.
const EXPL2 = pickText(S2.map(([a, m, n]) => {
  const v = Math.round(a ** (m / n))
  // Fraction notation, not divide signs (review, 2026-12-04): 1 over the power
  // is written as the fraction it is.
  return [
    `The minus in the power means 1 over: ${a}${sup(`${MINUS}${m}/${n}`)} = ${fracH(1, `${a}${sup(`${m}/${n}`)}`)}.`,
    `Now ${a}${sup(`${m}/${n}`)}. The bottom of the fraction, ${n}, means the ${ROOT_OF[n]}; the top, ${m}, means the ${POWER_OF[m]}. Root first.`,
    ...rootThenPower(a, m, n),
    `So ${a}${sup(`${m}/${n}`)} = ${v}, and ${a}${sup(`${MINUS}${m}/${n}`)} = <strong>${fracH(1, v)}</strong>.`,
  ].join('<br>')
}))
const SWAP2 = S2.map(([a, m, n]) => {
  const big = a ** (n / m)
  const others = [1 / Math.round(a ** (m / n)), Math.round(a ** (m / n)), -Math.round(a ** (m / n)),
    -1 / Math.round(a ** (m / n)), 1 / Math.round(a ** (1 / n))]
  // A fraction: exact where the swap is whole, else 1 over it to 1 dp — and a decimal.
  const fraction = isWhole(big) ? `1/${Math.round(big)}` : `1/${typed(Number(big.toFixed(1)))}`
  const decimal = typed(Number((1 / big).toPrecision(2)))
  for (const o of others) {
    if (Math.abs(1 / big - o) <= 0.001) throw new Error(`a^(-n/m) = ${1 / big} is within 0.001 of another trap ${o}`)
  }
  return [fraction, decimal] as const
})
const SWAP2_F = pickText(SWAP2.map(s => s[0]))
const SWAP2_D = pickText(SWAP2.map(s => s[1]))
const swap2Response = (form: string) => `{{${form}}} comes from {{${A2}}}<sup>&#8722;{{${N2}}}/{{${M2}}}</sup>: the `
  + `fraction in the power turned upside down. The bottom of the fraction is the root and the top is the power: `
  + `{{${A2}}}<sup>1/{{${N2}}}</sup> = {{${R2}}}, then {{${R2}}}<sup>{{${M2}}}</sup> = {{${V2}}}, so the answer is 1/{{${V2}}}.`

// 3. (p/q)^(−m/n): explanation, and the swap (q/p)^(n/m) in the forms a student types.
const EXPL3 = pickText(S3.map(([p, q, m, n]) => {
  const [top, bottom] = pw(q, p, m, n)
  const part = (x: number) => (m === 1
    ? `${x}${sup(`1/${n}`)}: the ${ROOT_OF[n]} of ${x} is ${Math.round(x ** (1 / n))}, because ${times(Math.round(x ** (1 / n)), n)} = ${x}.`
    : `${x}${sup(`${m}/${n}`)}: the ${ROOT_OF[n]} of ${x} is ${Math.round(x ** (1 / n))}, because `
      + `${times(Math.round(x ** (1 / n)), n)} = ${x}; then ${Math.round(x ** (1 / n))}${sup(m)} = `
      + `${times(Math.round(x ** (1 / n)), m)} = ${Math.round(x ** (m / n))}.`)
  return [
    `The minus in the power means 1 over, and 1 over a fraction turns it upside down: `
      + `(${fracH(p, q)})${sup(`${MINUS}${m}/${n}`)} = (${fracH(q, p)})${sup(`${m}/${n}`)}.`,
    `The power works on the top and the bottom separately.`,
    `Top, ${part(q)}`,
    `Bottom, ${part(p)}`,
    `So the answer is <strong>${top}/${bottom}</strong>.`,
  ].join('<br>')
}))
const SWAP3 = S3.map(([p, q, m, n]) => {
  const [top, bottom] = pw(q, p, m, n)
  const answer = top / bottom
  const w = (q / p) ** (n / m)
  // Whole top and bottom when the swap is rational (a power of ½ swapped is a square).
  const wt = (q) ** (n / m)
  const wb = (p) ** (n / m)
  const others = [answer, -answer, ...[pw(p, q, m, n)].map(([t, b]) => t / b), p / q === 0 ? 0 : q / p]
  if (isWhole(wt) && isWhole(wb)) {
    const fraction = `${Math.round(wt)}/${Math.round(wb)}`
    const exact = Math.round(wt) / Math.round(wb)
    // And a decimal the student types. Where the fraction stops, the exact
    // decimal is caught by the fraction trap already (0.0256 is 16/625, and
    // the harness found that trap could never show), so a rounding of it.
    const stops = typed(exact).length <= 8
    return [fraction, stops ? typed(Number(exact.toPrecision(2))) : typed(Number(exact.toFixed(2)))] as const
  }
  const [f1, f2] = twoForms(w, others)
  return [typed(f1), typed(f2)] as const
})
const SWAP3_1 = pickText(SWAP3.map(s => s[0]))
const SWAP3_2 = pickText(SWAP3.map(s => s[1]))
/** The power turned upside down, as a student would write it: 2, not 2/1. */
const SWPOW3 = pickText(S3.map(([, , m, n]) => (m === 1 ? String(n) : `${n}/${m}`)))
const swap3Response = (form: string) => `{{${form}}} comes from turning the fraction in the power upside down `
  + `as well as the base: the power {{${SWPOW3}}} instead of {{${M3}}}/{{${N3}}}. The bottom of the power is `
  + `the root and the top is the power, so the answer is {{${ANS3}}}.`

// ── 4. 10^(−n) as a decimal ─────────────────────────────────────────────────
// Section 1's check (2026-12-04), written when the investigation took the
// reviewer's way in: powers of 10 on a place-value chart first. n from 2, so
// −10ⁿ and −10n are never the same number (they are both −10 at n = 1).
const S4 = [2, 3, 4, 2, 3, 4] as const
const PLACE: Record<number, string> = {
  2: 'hundredths', 3: 'thousandths', 4: 'ten-thousandths', 5: 'hundred-thousandths', 6: 'millionths',
}
const NTH: Record<number, string> = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th', 6: '6th' }
/** 10^(−n) written out: 0.001. */
const dec = (n: number) => `0.${'0'.repeat(n - 1)}1`
const N4 = pick(S4)
const BIG4 = pick(S4.map(n => 10 ** n))
const ANS4 = pickText(S4.map(dec))
const FAR4 = pickText(S4.map(n => dec(n + 1)))
const NEAR4 = pickText(S4.map(n => dec(n - 1)))
const SUP4 = pickText(S4.map(n => sup(`${MINUS}${n}`)))
const NTH4 = pickText(S4.map(n => NTH[n]))
const EXPL4 = pickText(S4.map(n => [
  `The minus in the power means 1 over: 10${sup(`${MINUS}${n}`)} = ${fracH(1, `10${sup(n)}`)} = ${fracH(1, 10 ** n)}.`,
  `10${sup(n)} = ${times(10, n)} = ${10 ** n}.`,
  `${fracH(1, 10 ** n)} is a 1 in the ${PLACE[n]} column, the ${NTH[n]} place after the decimal point.`,
  `So 10${sup(`${MINUS}${n}`)} = <strong>${dec(n)}</strong>.`,
].join('<br>')))
const power4 = `10{{${SUP4}}}`

const QUESTIONS = [
  {
    id: '1debd2c5-0983-4eb7-b0f8-e092455a26cd',
    skill_ids: ['fractional_and_negative_indices'],
    kind: 'mastery',
    is_published: false,
    parameters: sel,
    requires_simplest: false,
    difficulty: 2,
    calculator: 'non_calc',
    question_type: 'numeric',
    answer_type: 'numeric',
    // 1/100 is the right value, and numeric would take it: the question asks
    // for the decimal (review, 2026-12-04; 20261204_question_decimal_form.sql).
    requires_fraction_form: 'decimal',
    tolerance: 0,
    question_template: `<p>Write <strong>${power4}</strong> as a decimal.</p>`,
    answer_template: `{{${ANS4}}}`,
    explanation: `{{${EXPL4}}}`,
    traps: [
      {
        answer_template: `-{{${BIG4}}}`,
        misconception: 'sign_error',
        response: `&#8722;{{${BIG4}}} makes the answer negative, as if the minus belonged in front of `
          + `10<sup>{{${N4}}}</sup>. The minus in a power means 1 over: 1/{{${BIG4}}} = {{${ANS4}}}, `
          + `a small positive number.`,
      },
      {
        answer_template: `-{{10*${N4}}}`,
        misconception: 'power_confused_with_multiply',
        response: `&#8722;{{10*${N4}}} is 10 × &#8722;{{${N4}}}: the power used as a multiplier. The power `
          + `says how many 10s, and the minus says 1 over them: 1/{{${BIG4}}} = {{${ANS4}}}.`,
      },
      {
        answer_template: `{{${BIG4}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${BIG4}}} is 10<sup>{{${N4}}}</sup>, with the minus left out. A negative power is `
          + `1 over the positive one: 1/{{${BIG4}}} = {{${ANS4}}}.`,
      },
      {
        answer_template: `{{${FAR4}}}`,
        response: `{{${FAR4}}} has one zero too many: the 1 is a place too far from the point. `
          + `1/{{${BIG4}}} puts the 1 in the {{${NTH4}}} place after the point, so {{${ANS4}}}.`,
      },
      {
        answer_template: `{{${NEAR4}}}`,
        response: `{{${NEAR4}}} has one zero too few: the 1 is a place too near the point. `
          + `1/{{${BIG4}}} puts the 1 in the {{${NTH4}}} place after the point, so {{${ANS4}}}.`,
      },
    ],
  },
  {
    id: 'b6a3e0f2-5c1d-4a8e-9f27-3d4c8b1e6a05',
    skill_ids: ['fractional_and_negative_indices'],
    kind: 'mastery',
    is_published: false,
    parameters: sel,
    requires_simplest: false,
    difficulty: 3,
    calculator: 'non_calc',
    question_type: 'numeric',
    answer_type: 'numeric',
    tolerance: 0,
    question_template: `<p>Work out the value of <strong>${power1}</strong></p>`,
    answer_template: `{{${V1}}}`,
    explanation: `{{${EXPL1}}}`,
    traps: [
      { answer_template: `{{${SWAP1_2}}}`, response: swap1Response(SWAP1_2) },
      { answer_template: `{{${SWAP1_1}}}`, response: swap1Response(SWAP1_1) },
      {
        answer_template: `{{${A1}*${M1}/${N1}}}`,
        misconception: 'power_confused_with_multiply',
        response: `{{${A1}*${M1}/${N1}}} is {{${A1}}} multiplied by {{${M1}}}/{{${N1}}}. A fractional power is `
          + `not a multiplier: the {{${N1}}} is a root and the {{${M1}}} a power, so `
          + `{{${A1}}}<sup>1/{{${N1}}}</sup> = {{${R1}}}, and {{${R1}}}<sup>{{${M1}}}</sup> = {{${V1}}}.`,
      },
      {
        answer_template: `{{${R1}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${R1}}} is {{${A1}}}<sup>1/{{${N1}}}</sup>, the root — one step short. Then the power: `
          + `{{${R1}}}<sup>{{${M1}}}</sup> = {{${V1}}}.`,
      },
      {
        answer_template: `{{${A1}**${M1}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${A1}**${M1}}} is {{${A1}}}<sup>{{${M1}}}</sup>: the power without the root. The `
          + `{{${N1}}} underneath is a root too — and taking it first keeps the numbers small: `
          + `{{${R1}}}<sup>{{${M1}}}</sup> = {{${V1}}}.`,
      },
      {
        answer_template: `{{${R1}*${M1}}}`,
        misconception: 'power_confused_with_multiply',
        response: `{{${R1}*${M1}}} is {{${R1}}} × {{${M1}}}: the root multiplied by {{${M1}}} rather than `
          + `raised to the power {{${M1}}}. {{${R1}}}<sup>{{${M1}}}</sup> = {{${V1}}}.`,
      },
    ],
  },
  {
    id: 'c7e1d9a4-2b6f-4f3e-8a15-6e9b2d4c7f18',
    skill_ids: ['fractional_and_negative_indices'],
    kind: 'mastery',
    is_published: false,
    parameters: sel,
    requires_simplest: false,
    difficulty: 4,
    calculator: 'non_calc',
    // 'fraction' is an answer type, not a question type: the table refuses it.
    question_type: 'numeric',
    answer_type: 'fraction',
    tolerance: 0,
    question_template: `<p>Work out the value of <strong>${power2}</strong>. Give your answer as a fraction.</p>`,
    answer_template: `1/{{${V2}}}`,
    explanation: `{{${EXPL2}}}`,
    traps: [
      { answer_template: `{{${SWAP2_F}}}`, response: swap2Response(SWAP2_F) },
      { answer_template: `{{${SWAP2_D}}}`, response: swap2Response(SWAP2_D) },
      {
        answer_template: `{{${V2}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${V2}}} is {{${A2}}}<sup>{{${M2}}}/{{${N2}}}</sup>, with the minus left out. A negative `
          + `power is 1 over the positive power: 1/{{${V2}}}.`,
      },
      {
        answer_template: `-{{${V2}}}`,
        misconception: 'sign_error',
        response: `&#8722;{{${V2}}} makes the answer negative. The minus in a power means 1 over, and never `
          + `makes the answer negative: 1/{{${V2}}}.`,
      },
      {
        answer_template: `-1/{{${V2}}}`,
        misconception: 'sign_error',
        response: `&#8722;1/{{${V2}}} has the 1 over right, and a minus as well. The minus in the power is `
          + `used up by the 1 over: the answer is 1/{{${V2}}}, a positive number.`,
      },
      {
        answer_template: `1/{{${R2}}}`,
        misconception: 'omitted_a_final_step',
        response: `1/{{${R2}}} takes the root, {{${R2}}}, and stops. The top of the power, {{${M2}}}, still `
          + `has to be done: {{${R2}}}<sup>{{${M2}}}</sup> = {{${V2}}}, so the answer is 1/{{${V2}}}.`,
      },
    ],
  },
  {
    id: 'd2f8b5c3-7a4e-4b9d-a6c1-8f3e5d2b9a47',
    skill_ids: ['fractional_and_negative_indices'],
    kind: 'mastery',
    is_published: false,
    parameters: sel,
    requires_simplest: false,
    difficulty: 4,
    calculator: 'non_calc',
    // 'fraction' is an answer type, not a question type: the table refuses it.
    question_type: 'numeric',
    answer_type: 'fraction',
    tolerance: 0,
    question_template: `<p>Work out the value of <strong>${power3}</strong>. Give your answer as a fraction.</p>`,
    answer_template: `{{${ANS3}}}`,
    explanation: `{{${EXPL3}}}`,
    traps: [
      { answer_template: `{{${SWAP3_1}}}`, response: swap3Response(SWAP3_1) },
      { answer_template: `{{${SWAP3_2}}}`, response: swap3Response(SWAP3_2) },
      {
        answer_template: `{{${NOFLIP3}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${NOFLIP3}}} leaves the fraction the right way up, as if the minus were not there. A `
          + `negative power is 1 over, so the fraction turns upside down first: the answer is {{${ANS3}}}.`,
      },
      {
        answer_template: `{{${NEG3}}}`,
        misconception: 'sign_error',
        response: `{{${NEG3}}} makes the answer negative. The minus in a power turns the fraction upside `
          + `down, and never makes it negative: {{${ANS3}}}.`,
      },
      {
        answer_template: `{{${FLIP3}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${FLIP3}}} turns the fraction upside down and stops. The power {{${M3}}}/{{${N3}}} is `
          + `still to do, on the top and the bottom: {{${ANS3}}}.`,
      },
    ],
  },
]

async function main() {
  const out = 'scripts/_draft-fractional-indices.json'
  writeFileSync(out, JSON.stringify(QUESTIONS, null, 2))
  console.log(`wrote ${QUESTIONS.length} questions to ${out}`)
  if (!process.argv.includes('--insert')) {
    console.log('not written — verify with the harness, then pass --insert')
    return
  }
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
  for (const q of QUESTIONS) {
    if (q.is_published !== false) throw new Error('refusing to write a published question')
    const { data: existing, error: readErr } = await supabase
      .from('questions').select('id, is_published').eq('id', q.id).maybeSingle()
    if (readErr) throw readErr
    if (existing) {
      console.log(`  SKIPPED ${q.id} — row already exists`
        + `${existing.is_published ? ' and is PUBLISHED' : ''}. Not overwriting it.`)
      continue
    }
    const { error } = await supabase.from('questions').insert(q)
    if (error) throw error
    console.log(`  inserted ${q.id}  d${q.difficulty}  [${q.skill_ids.join(',')}]  DRAFT`)
  }
  console.log('\nUnpublished. Publishing is yours.')
}

main().catch(e => { console.error(e); process.exit(1) })
