import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// Simplifying fractions: three drafts for the bank beside the worked example
// (data/workedExamples/simplifyingFractions.ts). The bank had three questions
// of ours on the skill, all difficulty 2: two bare, and the white chocolates.
// What the papers ask that it did not have:
//
//   A  d1 — a fraction with one common factor to divide out
//   B  d2 — pence as a fraction of pounds: the units first (AQA's coded
//           mixed_units_pence_and_pounds), then simplify
//   C  d3 — bigger numbers, whose highest common factor takes more finding
//
// An equal fraction not fully simplified is answered by the grader itself
// (answer_type 'fraction' with requires_simplest: "the right value, but give
// your answer in its simplest form"), before any trap is looked at, so no
// trap here names one. Each trap's response opens with its own value.
//
// Every number is worked out here, per value set, and written into the
// template as a list picked by the parameter s. Every set is checked below:
// no trap is the answer's size or another trap's, and every answer is in its
// lowest terms.
//
// Verify with the harness first, and INSERT only — a row that already exists
// is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-simplifying-fractions.ts            write JSON only
//   npx tsx scripts/draft-simplifying-fractions.ts --insert   also insert A–C as drafts (any that exist are skipped)
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['simplifying_fractions'],
  kind: 'mastery',
  is_published: false,
  requires_simplest: true,
  calculator: 'non_calc',
  question_type: 'numeric',
  answer_type: 'fraction',
  tolerance: null,
}

const hcf = (a: number, b: number): number => (b ? hcf(b, a % b) : a)
type F = [number, number]
const lowest = ([n, d]: F): F => [n / hcf(n, d), d / hcf(n, d)]
/** As the student types it: 3/4, or a whole number on its own. */
const typed = ([n, d]: F) => (d === 1 ? String(n) : `${n}/${d}`)
/**
 * A fraction in a set's text, marked for say() to turn into one picked value:
 * stacked, or a whole number on its own, as the chocolates question's traps do.
 */
const shown = ([n, d]: F) => `⟦${typed([n, d])}⟧`
/** The template expression that shows a picked fraction stacked, or a whole number as it is. */
const STACK = "((v) => v.includes('/') ? frac(v.split('/')[0], v.split('/')[1]) : v)"

/** One value per set, picked by s. */
const pick = (values: readonly (number | string)[]) =>
  `{{[${values.map(v => (typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "\\'")}'`)).join(',')}][s]}}`

/**
 * Text per set, picked by s. A set's fractions are marked ⟦3/4⟧ (shown), and
 * each becomes one picked value, stacked where it is a fraction; the words
 * between them one picked list, or plain where every set says the same.
 */
function say(f: (k: number) => string, sets: number): string {
  const parts = Array.from({ length: sets }, (_, k) => f(k).split(/⟦([^⟧]+)⟧/))
  const len = parts[0].length
  if (parts.some(p => p.length !== len)) throw new Error('every set must have its fractions in the same places')
  return parts[0].map((_, j) => {
    const values = parts.map(p => p[j])
    if (j % 2 === 1) return `{{${STACK}(${pick(values).slice(2, -2)})}}`
    return values.every(w => w === values[0]) ? values[0] : pick(values)
  }).join('')
}

type Trap = { value: F; misconception: string | null; response: string }

/** Refuse a set whose traps are the answer's size, each other's, or whose answer is not in its lowest terms. */
function assertSets(name: string, answers: F[], traps: Trap[][]) {
  answers.forEach((a, k) => {
    const where = `${name} set ${k}`
    if (hcf(a[0], a[1]) !== 1) throw new Error(`${where}: answer ${typed(a)} is not in its lowest terms`)
    const size = (f: F) => f[0] / f[1]
    const sizes = traps[k].map(t => size(t.value))
    if (new Set(sizes).size !== sizes.length) throw new Error(`${where}: two traps are the same size`)
    if (sizes.includes(size(a))) throw new Error(`${where}: a trap is the answer's size`)
    traps[k].forEach(t => {
      if (!t.response.startsWith(`${shown(t.value)} is `)) throw new Error(`${where}: "${t.response}" does not open with its value`)
    })
  })
}

/** The traps as rows: each answer and response a list over the sets. */
function trapRows(traps: Trap[][]) {
  const n = traps.length
  return traps[0].map((first, j) => ({
    answer_template: pick(traps.map(set => typed(set[j].value))),
    ...(first.misconception ? { misconception: first.misconception } : {}),
    response: say(k => traps[k][j].response, n),
  }))
}

const sets = (all: readonly unknown[]) => ({ s: { type: 'integer', min: 0, max: all.length - 1 } })

// ─── A: one common factor ────────────────────────────────────────────────────
// [n, d]: the factor is 2, 3 or 5, and dividing by it once is the whole job.
const SA: F[] = [[6, 8], [10, 15], [4, 10], [9, 12], [6, 14]]
const A_ANS = SA.map(lowest)
const A_TRAPS: Trap[][] = SA.map(([n, d]) => {
  const k = hcf(n, d)
  return [
    {
      value: lowest([d, n]),
      misconception: null,
      response: `${shown(lowest([d, n]))} is upside down. ${shown([n, d])} is less than 1, so its simplest form is too: keep ${n} on top and ${d} on the bottom.`,
    },
    {
      value: [n / k, d],
      misconception: null,
      response: `${shown([n / k, d])} is what you get dividing only the top by ${k}. Divide the bottom by ${k} as well, or the fraction changes size.`,
    },
    {
      value: [n - k, d - k],
      misconception: null,
      response: `${shown([n - k, d - k])} is ${k} taken away from the top and the bottom. Taking away changes the size of a fraction: divide both by ${k} instead.`,
    },
  ]
})
assertSets('A', A_ANS, A_TRAPS)

const QA = {
  ...base,
  id: '90351d75-5739-4a78-9b94-b969c90448d6',
  parameters: sets(SA),
  difficulty: 1,
  question_template: `<p>Write {{frac(${pick(SA.map(f => f[0])).slice(2, -2)}, ${pick(SA.map(f => f[1])).slice(2, -2)})}} in its simplest form.</p>`,
  answer_template: pick(A_ANS.map(typed)),
  explanation: say(k => {
    const [n, d] = SA[k]
    const c = hcf(n, d)
    const [p, q] = A_ANS[k]
    return `${c} goes into both ${n} and ${d}. Divide the top and the bottom by ${c}: ${shown([n, d])} = ${shown([p, q])}.<br>`
      + `Nothing but 1 goes into both ${p} and ${q}, so this is the simplest form.`
  }, SA.length),
  traps: trapRows(A_TRAPS),
}

// ─── B: pence as a fraction of pounds ────────────────────────────────────────
// [pence, pounds], never £1, where 100 would be right by accident.
const SB: F[] = [[40, 2], [75, 3], [60, 5], [90, 2], [45, 3]]
const B_ANS = SB.map(([p, L]) => lowest([p, 100 * L]))
const B_TRAPS: Trap[][] = SB.map(([p, L]) => [
  {
    value: lowest([p, L]),
    misconception: 'unit_not_converted',
    response: `${shown(lowest([p, L]))} is ${p} over ${L}, with the pence and the pounds left as they are. Put both in pence first: £${L} is ${100 * L}p.`,
  },
  {
    value: lowest([p, 100]),
    misconception: 'converted_with_the_wrong_factor',
    response: `${shown(lowest([p, 100]))} is ${p}p out of 100p, which is £1. The question is about £${L}, which is ${100 * L}p.`,
  },
  {
    value: lowest([100 * L, p]),
    misconception: null,
    response: `${shown(lowest([100 * L, p]))} is upside down: it is more than 1, and ${p}p is less than £${L}. The part goes on top and the whole on the bottom.`,
  },
])
assertSets('B', B_ANS, B_TRAPS)

const QB = {
  ...base,
  id: '6421f99b-126a-47e9-9cf1-883cd62877c1',
  parameters: sets(SB),
  difficulty: 2,
  question_template: `<p>Write ${pick(SB.map(f => f[0]))}p as a fraction of £${pick(SB.map(f => f[1]))}.</p><p>Give your answer in its simplest form.</p>`,
  answer_template: pick(B_ANS.map(typed)),
  explanation: say(k => {
    const [p, L] = SB[k]
    const c = hcf(p, 100 * L)
    const [x, y] = B_ANS[k]
    return `Put both amounts in pence first: £${L} = ${100 * L}p.<br>`
      + `So the fraction is ${shown([p, 100 * L])}.<br>`
      + `${c} goes into both ${p} and ${100 * L}: ${shown([p, 100 * L])} = ${shown([x, y])}.`
  }, SB.length),
  traps: trapRows(B_TRAPS),
}

// ─── C: bigger numbers ───────────────────────────────────────────────────────
// [n, d], with a highest common factor of 12 to 18: halving alone never finishes it.
const SC: F[] = [[48, 84], [36, 90], [60, 84], [54, 72], [45, 75]]
const C_ANS = SC.map(lowest)
const C_TRAPS: Trap[][] = SC.map(([n, d]) => {
  const k = hcf(n, d)
  return [
    {
      value: lowest([d, n]),
      misconception: null,
      response: `${shown(lowest([d, n]))} is upside down. ${shown([n, d])} is less than 1, so its simplest form is too: keep the ${n} on top.`,
    },
    {
      value: [n / k, d],
      misconception: null,
      response: `${shown([n / k, d])} is what you get dividing only the top by ${k}. Whatever you divide the top by, divide the bottom by too, or the fraction changes size.`,
    },
    {
      value: [n - k, d - k],
      misconception: null,
      response: `${shown([n - k, d - k])} is what you get taking ${k} away from the top and the bottom. Taking away changes the size of a fraction: divide both by ${k} instead.`,
    },
  ]
})
assertSets('C', C_ANS, C_TRAPS)

const QC = {
  ...base,
  id: 'a2557f27-a2e1-436c-a2bc-6633eb295b52',
  parameters: sets(SC),
  difficulty: 3,
  question_template: `<p>Write {{frac(${pick(SC.map(f => f[0])).slice(2, -2)}, ${pick(SC.map(f => f[1])).slice(2, -2)})}} in its simplest form.</p>`,
  answer_template: pick(C_ANS.map(typed)),
  explanation: say(k => {
    const [n, d] = SC[k]
    const c = hcf(n, d)
    const [p, q] = C_ANS[k]
    return `The biggest number that goes into both ${n} and ${d} is ${c}.<br>`
      + `Divide the top and the bottom by ${c}: ${shown([n, d])} = ${shown([p, q])}.<br>`
      + `Smaller steps work too (halve first, then keep going), as long as you stop only when nothing but 1 goes into both ${p} and ${q}.`
  }, SC.length),
  traps: trapRows(C_TRAPS),
}

const QUESTIONS = [QA, QB, QC]

async function main() {
  const out = 'scripts/_draft-simplifying-fractions.json'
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
