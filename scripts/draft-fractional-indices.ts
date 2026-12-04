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
//   1. "Evaluate a^(m/n)"        — section 3's check
//   2. "Evaluate a^(−m/n)"       — section 4's check
//   3. "Evaluate (p/q)^(−m/n)"   — handed over at the end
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

const QUESTIONS = [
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
    explanation: `The bottom of the power, {{${N1}}}, is a root; the top, {{${M1}}}, is a power.<br>`
      + `Root first: {{${A1}}}<sup>1/{{${N1}}}</sup> = {{${R1}}}.<br>`
      + `Then the power: {{${R1}}}<sup>{{${M1}}}</sup> = <strong>{{${V1}}}</strong>.`,
    traps: [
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
    explanation: `A negative power is 1 over the positive power: ${power2} = 1 &#247; `
      + `{{${A2}}}<sup>{{${M2}}}/{{${N2}}}</sup>.<br>`
      + `Root first: {{${A2}}}<sup>1/{{${N2}}}</sup> = {{${R2}}}, and {{${R2}}}<sup>{{${M2}}}</sup> = {{${V2}}}.<br>`
      + `So the answer is <strong>1/{{${V2}}}</strong>.`,
    traps: [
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
    explanation: `The minus means 1 over, which turns the fraction upside down: ${power3} = `
      + `({{frac(${Q3}, ${P3})}})<sup>{{${M3}}}/{{${N3}}}</sup>.<br>`
      + `{{${WORK3}}}<br>`
      + `So the answer is <strong>{{${ANS3}}}</strong>.`,
    traps: [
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
