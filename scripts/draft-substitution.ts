import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The substitution investigation's section checks
// (data/investigations/substitution.ts). The bank had four original questions
// on the skill, all published: d29cb0d6 (ax + b, section 1), 54a0901b (ax² + bx
// at a positive x), ac381b7b (ax² − bx at a negative x, section 3) and the
// taxi fare 0f10dbc9 (the handover). Drafted here:
//
//   A  section 1 — b + ax at x = c, the add written first
//   B  section 2 — pa − qb with a positive and b negative
//   D  section 4 — v = u + at, with a asked for
//
// Every number is worked out here, per value set, and written into the
// template as a list picked by the parameter s — so a negative can be shown
// with a real minus sign, and every trap response opens with the trap's own
// value exactly as the student would type it. Every set is checked below: no
// trap equals the answer, another trap, or a number in the question, and none
// uses a section's own numbers.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-substitution.ts            write JSON only
//   npx tsx scripts/draft-substitution.ts --insert   also insert A, B and D as drafts (any that exist are skipped)
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['substitution'],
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
  const s = String(+v.toFixed(2))
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

/** One value per set, picked by s: `{{[…][s]}}`. Numbers stay numbers, so an answer is marked as one. */
function pick(values: readonly (number | string)[]): string {
  return `{{[${values.map(v => (typeof v === 'number' ? String(+v.toFixed(2)) : `'${v}'`)).join(',')}][s]}}`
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
    for (const v of values) if (Math.abs(v * 100 - Math.round(v * 100)) > 1e-9) throw new Error(`${where}: ${v} runs on`)
    traps[k].forEach(t => {
      if (!t.response(k).startsWith(show(t.value))) throw new Error(`${where}: "${t.response(k)}" does not open with ${show(t.value)}`)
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

// ─── A: b + ax, the add written first ────────────────────────────────────────
// [a, b, x]: x is one digit, so ax read as two digits is a number. None of the
// section's own sets ([3,7,4], [4,6,5], [2,9,6], [5,8,3]).
const SA = [[3, 8, 5], [6, 4, 3], [2, 7, 8], [5, 9, 2], [4, 3, 7]] as const
const A_ANS = SA.map(([a, b, x]) => b + a * x)
const A_TRAPS: Trap[][] = SA.map(([a, b, x]) => {
  const lr = (b + a) * x
  const side = b + Number(`${a}${x}`)
  const added = a + b + x
  const stopped = a * x
  return [
    {
      value: lr,
      misconception: 'steps_in_wrong_order',
      response: () => `${show(lr)} works from left to right: ${b} + ${a} first, then × ${x}. In ${b} + ${a}x only the x `
        + `is multiplied by ${a}, and a multiply is done before an add.`,
    },
    {
      value: side,
      misconception: null,
      response: () => `${show(side)} reads ${a}x as ${a}${x}, the ${a} and the ${x} side by side. ${a}x means ${a} × x.`,
    },
    {
      value: added,
      misconception: 'added_instead_of_operating',
      response: () => `${show(added)} adds all three numbers. ${a}x is ${a} × x, not ${a} + x.`,
    },
    {
      value: stopped,
      misconception: 'omitted_a_final_step',
      response: () => `${show(stopped)} is ${a}x on its own. The ${b} is still to add.`,
    },
  ]
})
assertSets('A', SA, A_ANS, A_TRAPS)

const QA = {
  ...base,
  id: '5b1e7c3a-9d24-4f86-a0e1-3c8d2b6f4a17',
  parameters: { s: { type: 'integer', min: 0, max: SA.length - 1 } },
  difficulty: 1,
  question_template: `<p>Work out the value of ${pick(SA.map(s => s[1]))} + ${pick(SA.map(s => s[0]))}<em>x</em> `
    + `when <em>x</em> = ${pick(SA.map(s => s[2]))}.</p>`,
  answer_template: pick(A_ANS),
  explanation: say(k => {
    const [a, b, x] = SA[k]
    return `${a}<em>x</em> means ${a} × <em>x</em>, so with <em>x</em> = ${x} it is ${a} × ${x} = ${a * x}.<br>`
      + `Multiply before adding, though the add is written first: ${b} + ${a * x} = ${A_ANS[k]}.`
  }, SA.length),
  traps: trapRows(A_TRAPS),
}

// ─── B: pa − qb, b negative ──────────────────────────────────────────────────
// [p, q, a, b]. None of the section's own sets.
const SB = [[4, 5, 2, -3], [3, 2, 6, -5], [6, 4, 3, -2], [2, 7, 8, -3], [5, 3, 4, -6]] as const
const B_ANS = SB.map(([p, q, a, b]) => p * a - q * b)
const B_TRAPS: Trap[][] = SB.map(([p, q, a, b]) => {
  const dropped = p * a - q * Math.abs(b)
  const swapped = p * b - q * a
  const noBracket = p * a - q + b
  const lr = (p * a - q) * b
  const e = `${p}<em>a</em> − ${q}<em>b</em>`
  return [
    {
      value: dropped,
      misconception: 'sign_error',
      response: () => `${show(dropped)} takes away ${q * Math.abs(b)}, as if <em>b</em> were ${Math.abs(b)}. <em>b</em> is `
        + `${show(b)}, so ${q}<em>b</em> is negative, and taking away a negative makes the answer bigger.`,
    },
    {
      value: swapped,
      misconception: null,
      response: () => `${show(swapped)} puts ${show(b)} in place of <em>a</em> and ${a} in place of <em>b</em>. Each `
        + 'number goes with the letter it is given for.',
    },
    {
      value: noBracket,
      misconception: 'sign_error',
      response: () => `${show(noBracket)} writes the ${show(b)} straight in after the ${q}, as − ${q} − ${Math.abs(b)}: `
        + `two take-aways. ${q}<em>b</em> means ${q} × <em>b</em>, so the ${show(b)} goes in a bracket.`,
    },
    {
      value: lr,
      misconception: 'steps_in_wrong_order',
      response: () => `${show(lr)} works from left to right, so all of ${p * a} − ${q} is multiplied by `
        + `${show(b)}. In ${e} only the <em>b</em> is multiplied by ${q}.`,
    },
  ]
})
assertSets('B', SB, B_ANS, B_TRAPS)

const QB = {
  ...base,
  id: '8c2f4a6e-1b37-4d95-b8c0-7e5a9f2d1c64',
  parameters: { s: { type: 'integer', min: 0, max: SB.length - 1 } },
  difficulty: 2,
  question_template: `<p>Work out the value of ${pick(SB.map(s => s[0]))}<em>a</em> − ${pick(SB.map(s => s[1]))}<em>b</em> `
    + `when <em>a</em> = ${pick(SB.map(s => s[2]))} and <em>b</em> = ${say(k => show(SB[k][3]), SB.length)}.</p>`,
  answer_template: pick(B_ANS),
  explanation: say(k => {
    const [p, q, a, b] = SB[k]
    return `Put each number in place of its letter, with the negative in a bracket: ${p} × ${a} − ${q} × (${show(b)}).<br>`
      + `${p} × ${a} = ${p * a}, and ${q} × (${show(b)}) = ${show(q * b)}.<br>`
      + `Taking away ${show(q * b)} is the same as adding ${-q * b}: ${p * a} + ${-q * b} = ${B_ANS[k]}.`
  }, SB.length),
  traps: trapRows(B_TRAPS),
}

// ─── D: v = u + at, a asked for ──────────────────────────────────────────────
// [v, u, t]: t is 2, 4 or 5 so every trap stops by 2 places. None of the
// section's own sets ([30,2,4], [38,6,4], [29,5,4], [23,3,5]).
const SD = [[26, 2, 4], [33, 3, 5], [19, 3, 2], [45, 5, 4], [27, 7, 5]] as const
const D_ANS = SD.map(([v, u, t]) => (v - u) / t)
const D_TRAPS: Trap[][] = SD.map(([v, u, t]) => {
  const swapped = (u - v) / t
  const oneStep = v - u
  const addedU = (v + u) / t
  const order = v / t - u
  const divideOnly = v / t
  const timesT = (v - u) * t
  return [
    {
      value: swapped,
      misconception: null,
      response: () => `${show(swapped)} puts ${v} in place of <em>u</em> and ${u} in place of <em>v</em>. The question `
        + `gives <em>v</em> = ${v}.`,
    },
    {
      value: oneStep,
      misconception: 'stopped_at_an_intermediate',
      response: () => `${show(oneStep)} is <em>at</em>: the + ${u} has been undone, but not the × ${t}.`,
    },
    {
      value: addedU,
      misconception: 'sign_error',
      response: () => `${show(addedU)} adds ${u} on to ${v}. The formula adds <em>u</em>, so going back it is taken off.`,
    },
    {
      value: order,
      misconception: 'steps_in_wrong_order',
      response: () => `${show(order)} divides by ${t} first, then takes off ${u}. The + <em>u</em> comes last in the `
        + 'formula, so it is the first thing undone.',
    },
    {
      value: divideOnly,
      misconception: 'omitted_a_final_step',
      response: () => `${show(divideOnly)} divides ${v} by ${t} with the ${u} still in it.`,
    },
    {
      value: timesT,
      misconception: 'multiplied_instead_of_divided',
      response: () => `${show(timesT)} multiplies by ${t}. The formula multiplies <em>a</em> by <em>t</em>, so going `
        + 'back it is a divide.',
    },
  ]
})
assertSets('D', SD, D_ANS, D_TRAPS)

const QD = {
  ...base,
  id: '3e9d7b1f-6a52-4c08-9f3d-b4e1a7c2d590',
  parameters: { s: { type: 'integer', min: 0, max: SD.length - 1 } },
  difficulty: 2,
  question_template: '<p><em>v</em> = <em>u</em> + <em>at</em></p>'
    + `<p>Work out the value of <em>a</em> when <em>v</em> = ${pick(SD.map(s => s[0]))}, <em>u</em> = `
    + `${pick(SD.map(s => s[1]))} and <em>t</em> = ${pick(SD.map(s => s[2]))}.</p>`,
  answer_template: pick(D_ANS),
  explanation: say(k => {
    const [v, u, t] = SD[k]
    return `Put each number in place of its letter: ${v} = ${u} + <em>a</em> × ${t}.<br>`
      + `Take ${u} from both sides: ${v - u} = ${t}<em>a</em>.<br>`
      + `Divide both sides by ${t}: <em>a</em> = ${D_ANS[k]}.<br>`
      + `Check: ${u} + ${D_ANS[k]} × ${t} = ${v}.`
  }, SD.length),
  traps: trapRows(D_TRAPS),
}

const QUESTIONS = [QA, QB, QD]

async function main() {
  const out = 'scripts/_draft-substitution.json'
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
