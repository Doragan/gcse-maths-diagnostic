import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The indices investigation's section checks (data/investigations/indices.ts).
// The bank had six original questions on the skill, all published, and only
// two a section can use as a check: 5636b618 (aᵇ with b = 2 or 3, section 1)
// and c3c59e29 (√(a² − b²), section 5). e5a4987d is multi-part, so it is the
// handover. Drafted here:
//
//   A  section 1 — aᵇ with a bigger power, 4 to 8
//   B  section 2 — the square root of a three-digit square number
//   C  section 3 — the cube root of a cube number
//   D  section 4 — a one-place decimal squared
//
// Every number is worked out here, per value set, and written into the
// template as a list picked by the parameter s, so every trap response opens
// with the trap's own value exactly as the student would type it. Every set is
// checked below: no trap equals the answer, another trap, or a number in the
// question, and each response opens "<value> is".
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-indices.ts            write JSON only
//   npx tsx scripts/draft-indices.ts --insert   also insert A–D as drafts (any that exist are skipped)
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['indices'],
  kind: 'mastery',
  is_published: false,
  requires_simplest: false,
  calculator: 'non_calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
}

/** A number as the page shows it: a real minus sign, and no more places than it needs. */
const show = (v: number) => {
  const s = String(+v.toFixed(4))
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

/** One value per set, picked by s: `{{[…][s]}}`. Numbers stay numbers, so an answer is marked as one. */
function pick(values: readonly (number | string)[]): string {
  return `{{[${values.map(v => (typeof v === 'number' ? String(+v.toFixed(4)) : `'${v.replace(/'/g, "\\'")}'`)).join(',')}][s]}}`
}

/** Text per set, picked by s. */
const say = (f: (k: number) => string, sets: number) => pick(Array.from({ length: sets }, (_, k) => f(k)))

type Trap = { value: number; misconception: string | null; response: (k: number) => string }

/** Refuse a set whose traps collide with the answer, each other, or a number in the question. */
function assertSets(name: string, givens: readonly (readonly number[])[], answers: number[], traps: Trap[][]) {
  givens.forEach((g, k) => {
    const values = traps[k].map(t => t.value)
    const where = `${name} set ${k} [${g.join(', ')}]`
    if (new Set(values).size !== values.length) throw new Error(`${where}: two traps are the same number: ${values}`)
    if (values.includes(answers[k])) throw new Error(`${where}: a trap is the answer`)
    for (const v of [answers[k], ...values]) {
      if (g.includes(v)) throw new Error(`${where}: ${v} is a number in the question`)
    }
    for (const v of [answers[k], ...values]) {
      if (Math.abs(v * 1e4 - Math.round(v * 1e4)) > 1e-6) throw new Error(`${where}: ${v} runs on past 4 places`)
    }
    traps[k].forEach(t => {
      const r = t.response(k)
      // The value is never the subject of the slip's verb: "13.5 is what you get…".
      if (!r.startsWith(`${show(t.value)} is `)) throw new Error(`${where}: "${r}" does not open "${show(t.value)} is "`)
    })
  })
}

/** The traps as rows: each answer and response a list over the sets. */
function trapRows(traps: Trap[][]) {
  const n = traps.length
  return traps[0].map((first, j) => ({
    answer_template: pick(traps.map(set => set[j].value)),
    ...(first.misconception ? { misconception: first.misconception } : {}),
    response: say(k => traps[k][j].response(k), n),
  }))
}

const times = (a: number, b: number) => Array.from({ length: b }, () => String(a)).join(' × ')
const sqrtOf = (n: number | string) => `<math xmlns="http://www.w3.org/1998/Math/MathML"><msqrt><mn>${n}</mn></msqrt></math>`
const cbrtOf = (n: number | string) =>
  `<math xmlns="http://www.w3.org/1998/Math/MathML"><mroot><mn>${n}</mn><mn>3</mn></mroot></math>`

// ─── A: aᵇ, a bigger power ───────────────────────────────────────────────────
// [a, b]. b is 4 or more, past 5636b618's squares and cubes. No set has a = b,
// where bᵃ IS aᵇ, and none is the section's own 2⁵, 2³, 3⁴ or 2⁶.
const SA = [[2, 7], [3, 5], [5, 4], [2, 8], [4, 5], [10, 4]] as const
const A_ANS = SA.map(([a, b]) => a ** b)
const A_TRAPS: Trap[][] = SA.map(([a, b]) => {
  const multiplied = a * b
  const swapped = b ** a
  const short = a ** (b - 1)
  const over = a ** (b + 1)
  const added = a + b
  return [
    {
      value: multiplied,
      misconception: 'power_confused_with_multiply',
      response: () => `${show(multiplied)} is ${a} × ${b}. The ${b} is a power: it says how many ${a}s multiply `
        + `together, ${times(a, b)}.`,
    },
    {
      value: swapped,
      misconception: null,
      response: () => `${show(swapped)} is ${b}<sup>${a}</sup>, the two numbers swapped round. ${a}<sup>${b}</sup> is `
        + `${b} lots of ${a} multiplied, not ${a} lots of ${b}.`,
    },
    {
      value: short,
      misconception: 'stopped_one_step_early',
      response: () => `${show(short)} is ${a}<sup>${b - 1}</sup>, one ${a} short. The power counts the ${a}s, not `
        + `the × signs between them: ${b} of them multiply.`,
    },
    {
      value: over,
      misconception: null,
      response: () => `${show(over)} is ${a}<sup>${b + 1}</sup>, one ${a} too many. The first ${a} is one of the `
        + `${b}, not an extra one: ${times(a, b)}.`,
    },
    {
      value: added,
      misconception: 'added_instead_of_operating',
      response: () => `${show(added)} is ${a} + ${b}. A power does not add: it multiplies ${a} by itself, ${times(a, b)}.`,
    },
  ]
})
assertSets('A', SA, A_ANS, A_TRAPS)

const QA = {
  ...base,
  id: 'af8ebb07-d041-44de-8af6-aecb5a87224e',
  parameters: { s: { type: 'integer', min: 0, max: SA.length - 1 } },
  difficulty: 2,
  question_template: `<p>Work out ${pick(SA.map(s => s[0]))}<sup>${pick(SA.map(s => s[1]))}</sup></p>`,
  answer_template: pick(A_ANS),
  explanation: say(k => {
    const [a, b] = SA[k]
    let run = a
    const steps = [String(a)]
    for (let j = 1; j < b; j++) { run *= a; steps.push(String(run)) }
    return `${a}<sup>${b}</sup> is ${b} of the number ${a} multiplied together: ${times(a, b)}.<br>`
      + `A step at a time: ${steps.join(', ')}. So ${a}<sup>${b}</sup> = ${A_ANS[k]}.`
  }, SA.length),
  traps: trapRows(A_TRAPS),
}

// ─── B: √n, a three-digit square ─────────────────────────────────────────────
// None of the section's own tile counts (all 100 or under).
const SB = [144, 169, 196, 225, 256, 324, 400] as const
const B_ANS = SB.map(n => Math.sqrt(n))
const B_TRAPS: Trap[][] = SB.map(n => {
  const r = Math.sqrt(n)
  return [
    {
      value: n / 2,
      misconception: 'power_confused_with_multiply',
      response: () => `${show(n / 2)} is half of ${n}. ${show(n / 2)} × ${show(n / 2)} is far more than ${n}: a square `
        + `root is the number that multiplies by itself to make ${n}, not half of it.`,
    },
    {
      value: -r,
      misconception: null,
      response: () => `${show(-r)} is a number that squares to ${n} as well, as (${show(-r)}) × (${show(-r)}) = ${n}. `
        + `But the √ sign on its own means the positive square root.`,
    },
    {
      value: n * n,
      misconception: 'rooted_instead_of_squared',
      response: () => `${show(n * n)} is ${n} squared, ${n} × ${n}. A square root goes the other way, back to the `
        + `number that was squared to make ${n}.`,
    },
    {
      value: n / 4,
      misconception: null,
      response: () => `${show(n / 4)} is a quarter of ${n}. A square root is not a share of the number: it is the `
        + `number that multiplies by itself to make ${n}.`,
    },
  ]
})
assertSets('B', SB.map(n => [n]), B_ANS, B_TRAPS)

const QB = {
  ...base,
  id: 'c9a59ac7-1228-45b3-ab73-aad3eb2338f7',
  parameters: { s: { type: 'integer', min: 0, max: SB.length - 1 } },
  difficulty: 2,
  question_template: `<p>Work out ${sqrtOf(pick(SB))}</p>`,
  answer_template: pick(B_ANS),
  explanation: say(k => {
    const n = SB[k]
    const r = B_ANS[k]
    return `A square root asks which number multiplied by itself makes ${n}.<br>`
      + `${r} × ${r} = ${n}, so the square root of ${n} is ${r}.`
  }, SB.length),
  traps: trapRows(B_TRAPS),
}

// ─── C: ∛n ───────────────────────────────────────────────────────────────────
// Cubes whose third is a whole number, so "divide by 3" is a number a student
// would type in full: 27, 216, 729 and 1728 are the cubes of 3, 6, 9 and 12.
const SC = [27, 216, 729, 1728] as const
const C_ANS = SC.map(n => Math.round(Math.cbrt(n)))
const C_TRAPS: Trap[][] = SC.map(n => {
  const r = Math.round(Math.cbrt(n))
  return [
    {
      value: n / 3,
      misconception: 'power_confused_with_multiply',
      response: () => `${show(n / 3)} is ${n} ÷ 3. A cube root is not a third: it is the number that makes ${n} when `
        + `three of it are multiplied together, and ${show(n / 3)} × ${show(n / 3)} × ${show(n / 3)} is far more than ${n}.`,
    },
    {
      value: n / 2,
      misconception: null,
      response: () => `${show(n / 2)} is half of ${n}. A cube root is the number that makes ${n} when three of it `
        + `are multiplied together.`,
    },
    {
      value: n * 3,
      misconception: 'power_confused_with_multiply',
      response: () => `${show(n * 3)} is ${n} × 3. A cube root goes back down from ${n}, to the number three of which `
        + `multiply to make it.`,
    },
    {
      value: n ** 2,
      misconception: 'rooted_instead_of_squared',
      response: () => `${show(n ** 2)} is ${n} squared. A cube root makes the number smaller: it is the number three `
        + `of which multiply to make ${n}.`,
    },
  ]
})
assertSets('C', SC.map(n => [n]), C_ANS, C_TRAPS)

const QC = {
  ...base,
  id: '3f128812-06db-4d25-98ff-77237a93ab5f',
  parameters: { s: { type: 'integer', min: 0, max: SC.length - 1 } },
  difficulty: 3,
  question_template: `<p>Work out ${cbrtOf(pick(SC))}</p>`,
  answer_template: pick(C_ANS),
  explanation: say(k => {
    const n = SC[k]
    const r = C_ANS[k]
    return `A cube root asks which number makes ${n} when three of it are multiplied together.<br>`
      + `${r} × ${r} = ${r * r}, and ${r * r} × ${r} = ${n}, so the cube root of ${n} is ${r}.`
  }, SC.length),
  traps: trapRows(C_TRAPS),
}

// ─── D: 0.a² ─────────────────────────────────────────────────────────────────
// [a] for 0.a. Never 0.2: 2 × 2 = 2 + 2, so 0.2² doubled and 0.2² with the point
// one place out are both 0.4. Never 0.1, where the digit squared is itself.
const SD = [3, 4, 6, 7, 8, 9] as const
const r2 = (v: number) => +v.toFixed(4)
const D_ANS = SD.map(a => r2((a * a) / 100))
const D_TRAPS: Trap[][] = SD.map(a => {
  const x = `0.${a}`
  const sq = a * a
  return [
    {
      value: r2(sq / 10),
      misconception: null,
      response: () => `${show(sq / 10)} is ${sq} tenths: ${a} × ${a} = ${sq}, with the point put back only one place. `
        + `0.${a} × 0.${a} is ${a} tenths of ${a} tenths, which makes hundredths: two places.`,
    },
    {
      value: r2((2 * a) / 10),
      misconception: 'power_confused_with_multiply',
      response: () => `${show((2 * a) / 10)} is ${x} × 2. Squaring multiplies ${x} by itself, ${x} × ${x}.`,
    },
    {
      value: sq,
      misconception: null,
      response: () => `${show(sq)} is ${a} × ${a}, with the decimal point left out. ${x} is less than 1, and so is `
        + `${x} × ${x}.`,
    },
    {
      value: r2(sq / 1000),
      misconception: null,
      response: () => `${show(sq / 1000)} is ${sq} thousandths, one place too far. Tenths times tenths make `
        + `hundredths: two places.`,
    },
  ]
})
assertSets('D', SD.map(a => [a / 10, a]), D_ANS, D_TRAPS)

const QD = {
  ...base,
  id: 'eeba9e77-689f-41ff-8a0a-6e45d313baec',
  parameters: { s: { type: 'integer', min: 0, max: SD.length - 1 } },
  difficulty: 2,
  question_template: `<p>Work out 0.${pick(SD)}<sup>2</sup></p>`,
  answer_template: pick(D_ANS),
  explanation: say(k => {
    const a = SD[k]
    return `0.${a}<sup>2</sup> = 0.${a} × 0.${a}.<br>`
      + `${a} × ${a} = ${a * a}, and tenths times tenths are hundredths, so 0.${a} × 0.${a} = ${D_ANS[k]}.<br>`
      + `It is less than 0.${a}: squaring a number between 0 and 1 makes it smaller.`
  }, SD.length),
  traps: trapRows(D_TRAPS),
}

const QUESTIONS = [QA, QB, QC, QD]

async function main() {
  const out = 'scripts/_draft-indices.json'
  writeFileSync(out, JSON.stringify(QUESTIONS, null, 2))
  console.log(`wrote ${QUESTIONS.length} questions to ${out}`)
  if (!process.argv.includes('--insert')) {
    console.log('not written — verify with the harness, then pass --insert')
    return
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  for (const q of QUESTIONS) {
    if (q.is_published !== false) throw new Error('refusing to write a published question')
    const { data: existing, error: readErr } = await supabase
      .from('questions').select('id, is_published').eq('id', q.id).maybeSingle()
    if (readErr) throw readErr
    if (existing) {
      console.log(`  SKIPPED ${q.id} — row already exists${existing.is_published ? ' and is PUBLISHED' : ''}. Not overwriting it.`)
      continue
    }
    const { error } = await supabase.from('questions').insert(q)
    if (error) throw error
    console.log(`  inserted ${q.id}  d${q.difficulty}  [${q.skill_ids.join(',')}]  DRAFT`)
  }
  console.log('\nUnpublished. Publishing is yours.')
}

main().catch(err => { console.error(err); process.exit(1) })
