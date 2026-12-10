import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The inverse proportion investigation's checks and handover
// (data/investigations/inverseProportion.ts). The bank had two original
// questions on the skill, both published and both used as checks (7fcbc0e9 for
// section 1, d4fac2d4 for section 4). Drafted here:
//
//   A  section 2 — how many workers are needed to finish by a deadline (round UP)
//   B  section 3 — which of four situations is inverse proportion (multiple choice)
//   C  section 3 — some workers are slower: more, less or the same time? (multiple choice)
//   D  section 4 — x is multiplied by n: what happens to y? (multiple choice)
//   E  the handover — workers leave part-way through the job (d4)
//
// Every trap response opens with the value it catches. None of the questions
// names the method it checks, or uses a section's own numbers.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-inverse-proportion.ts            write JSON only
//   npx tsx scripts/draft-inverse-proportion.ts --insert   also insert A–E as drafts
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['inverse_proportion'],
  kind: 'mastery',
  is_published: false,
  requires_simplest: false,
}

/** One value per set, picked by the parameter s. */
const pickFrom = (sets: readonly (readonly number[])[]) => (k: number) => `[${sets.map(x => x[k]).join(',')}][s]`
/** A number to 2 dp with no trailing zeros, inside a template. */
const r2 = (e: string) => `round(${e}, 2)`

// ─── A: workers for a deadline ───────────────────────────────────────────────
// [workers, days, deadline]. Workers needed never whole and always under .5
// past a whole number, so rounding to the nearest rounds DOWN and is wrong; the
// exact number never stops at 1 dp, so its 2 dp and 1 dp traps differ; no
// answer or trap equals a number in the question.
const SA = [[8, 10, 13], [4, 14, 9], [9, 4, 7], [6, 10, 14], [6, 15, 11], [5, 13, 9]] as const
const a = pickFrom(SA)
const AN = a(0)
const AD = a(1)
const AT = a(2)
const AK = `(${AN}*${AD})`
const AX = `(${AK}/${AT})`
const AUP = `Math.ceil(${AX})`
const ADOWN = `Math.floor(${AX})`
/** Direct proportion: the workers scaled WITH the days. */
const ADIRECT = `(${AN}*${AT}/${AD})`

const QA = {
  ...base,
  id: '10d8d4b8-00f8-4297-97d0-ba710fa6c6ac',
  parameters: { s: { type: 'integer', min: 0, max: SA.length - 1 } },
  difficulty: 3,
  calculator: 'calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: `<p>It takes <strong>{{${AN}}} workers</strong> <strong>{{${AD}}} days</strong> to build a wall.</p>`
    + `<p>The wall has to be built in <strong>{{${AT}}} days</strong>.</p>`
    + '<p>Working at the same rate, how many workers are needed?</p>',
  answer_template: `{{${AUP}}}`,
  explanation: `The wall is {{${AN}}} × {{${AD}}} = {{${AK}}} worker-days of work.<br>`
    + `To finish in {{${AT}}} days: {{${AK}}} ÷ {{${AT}}} = {{${r2(AX)}}} workers.<br>`
    + `{{${ADOWN}}} workers would take {{${AK}}} ÷ {{${ADOWN}}} = {{${r2(`${AK}/${ADOWN}`)}}} days, longer than `
    + `{{${AT}}} days, so round up: <strong>{{${AUP}}} workers</strong>.`,
  traps: [
    {
      answer_template: `{{${ADOWN}}}`,
      response: `{{${ADOWN}}} workers is {{${r2(AX)}}} rounded to the nearest whole number. But {{${ADOWN}}} workers `
        + `would each take {{${r2(`${AK}/${ADOWN}`)}}} days, longer than {{${AT}}}. To finish in time it takes one `
        + `more: {{${AUP}}}.`,
    },
    ...[2, 1].map(dp => ({
      answer_template: `{{round(${AX}, ${dp})}}`,
      response: `{{round(${AX}, ${dp})}} is the number of workers who would finish exactly on time. But nobody can `
        + `send part of a worker, and {{${ADOWN}}} would be too few, so it takes {{${AUP}}}.`,
    })),
    {
      answer_template: `{{${AK}}}`,
      misconception: 'stopped_at_an_intermediate',
      response: `{{${AK}}} is the size of the job in worker-days, {{${AN}}} × {{${AD}}}. It still has to be shared `
        + `over the {{${AT}}} days.`,
    },
    {
      answer_template: `{{${r2(`${AT}/${AK}`)}}}`,
      misconception: 'divided_the_wrong_way_round',
      response: `{{${r2(`${AT}/${AK}`)}}} is the days divided by the job — less than one worker. It is the job that is `
        + 'shared out over the days.',
    },
    ...[`Math.ceil(${ADIRECT})`, r2(ADIRECT)].map(e => ({
      answer_template: `{{${e}}}`,
      misconception: 'direct_instead_of_inverse',
      response: `{{${e}}} scales the workers in step with the days. But {{${AT} < ${AD} ? 'fewer days need MORE `
        + `workers, not fewer' : 'more days need FEWER workers, not more'}}: the same wall is shared among them.`,
    })),
  ],
}

// ─── B: which is inverse proportion? ─────────────────────────────────────────
// Four situations a set: one inverse, two direct, one neither. The direct ones
// and the "neither" are what the papers' tick-boxes offer.
const SB = [
  ['The number of people painting a fence and the time it takes them',
    'The number of pens you buy and how much they cost',
    'The number of hours worked and the pay, at a fixed rate an hour',
    'A child’s age and their height'],
  ['The number of taps filling a bath and the time it takes to fill',
    'The number of litres of petrol bought and the cost',
    'The number of cakes baked and the flour needed',
    'A person’s shoe size and their height'],
  ['The speed of a car and the time it takes to drive the same journey',
    'The number of tickets sold and the money taken',
    'The distance a car drives at a steady speed and the time it takes',
    'The temperature outside and the number of people at the beach'],
  ['The number of workers building a wall and the days it takes them',
    'The number of bags of sugar and their total weight',
    'The number of people at a party and the pizza needed',
    'A runner’s age and their best time for 100 m'],
] as const
const b = (k: number) => `{{${JSON.stringify(SB.map(x => x[k]))}[s]}}`

const QB = {
  ...base,
  id: '90641907-9071-42b3-83b2-0e481c49bf01',
  parameters: { s: { type: 'integer', min: 0, max: SB.length - 1 } },
  difficulty: 2,
  calculator: 'non_calc',
  question_type: 'multiple_choice',
  answer_type: 'exact',
  tolerance: null,
  mc_options: [b(0), b(1), b(2), b(3)],
  question_template: '<p>Which of these is an example of <strong>inverse proportion</strong>?</p>',
  answer_template: b(0),
  explanation: `${b(0)}: double one and the other halves — what is shared out is fixed, so the two multiply to `
    + `the same number.<br>${b(1)}: both go up together, so that is direct proportion.<br>${b(2)}: direct proportion too.<br>`
    + `${b(3)}: not proportion at all.`,
  traps: [
    {
      answer_template: b(1),
      misconception: 'direct_instead_of_inverse',
      response: `${b(1)}: these grow together — twice the one, twice the other. That is direct proportion. In `
        + 'inverse proportion one goes up as the other goes down.',
    },
    {
      answer_template: b(2),
      misconception: 'direct_instead_of_inverse',
      response: `${b(2)}: these grow together — twice the one, twice the other. That is direct proportion. In `
        + 'inverse proportion one goes up as the other goes down.',
    },
    {
      answer_template: b(3),
      response: `${b(3)}: these are linked loosely, if at all, and doubling one does not double or halve the other. `
        + 'That is not proportion of either kind.',
    },
  ],
}

// ─── C: some workers are slower ──────────────────────────────────────────────
// [workers, days, workers wanted]: the time Sam works out is whole.
const SC = [[6, 10, 4], [4, 12, 6], [5, 6, 3], [3, 20, 5], [8, 9, 6]] as const
const c = pickFrom(SC)
const CT = `(${c(0)}*${c(1)}/${c(2)})`

const QC = {
  ...base,
  id: 'b44795f3-39c5-49fd-9f48-cb61c64b5173',
  parameters: { s: { type: 'integer', min: 0, max: SC.length - 1 } },
  difficulty: 2,
  calculator: 'non_calc',
  question_type: 'multiple_choice',
  answer_type: 'exact',
  tolerance: null,
  mc_options: [
    `More than {{${CT}}} days`,
    `Less than {{${CT}}} days`,
    `Exactly {{${CT}}} days`,
    'It is not possible to say',
  ],
  question_template: `<p>It takes <strong>{{${c(0)}}} workers</strong> <strong>{{${c(1)}}} days</strong> to build a `
    + 'wall.</p>'
    + `<p>Sam works out that <strong>{{${c(2)}}} workers</strong> would take <strong>{{${CT}}} days</strong>, assuming `
    + 'they all work at the same rate.</p>'
    + `<p>In fact, some of the {{${c(2)}}} workers work more slowly than the others.</p>`
    + `<p>How long will the {{${c(2)}}} workers take to build the wall?</p>`,
  answer_template: `More than {{${CT}}} days`,
  explanation: `Sam's {{${CT}}} days assumes every worker does a full share each day. Some do less, so the same wall `
    + `takes them longer: <strong>more than {{${CT}}} days</strong>.`,
  traps: [
    {
      answer_template: `Less than {{${CT}}} days`,
      response: `Less than {{${CT}}} days would need the workers to go FASTER. Slower workers get less of the wall `
        + 'built each day, so the job takes longer.',
    },
    {
      answer_template: `Exactly {{${CT}}} days`,
      response: `Exactly {{${CT}}} days is what Sam worked out, assuming everyone works at the same rate. That `
        + 'assumption no longer holds: some are slower, so it takes longer.',
    },
    {
      answer_template: 'It is not possible to say',
      response: 'It is not possible to say exactly HOW much longer — but it is possible to say which way. Slower '
        + `workers build less each day, so it takes more than {{${CT}}} days.`,
    },
  ],
}

// ─── D: x multiplied by n ────────────────────────────────────────────────────
const QD = {
  ...base,
  id: '5ce5574c-85d8-46c7-a2a7-635a41084d4f',
  parameters: { n: { type: 'integer', min: 2, max: 5 } },
  difficulty: 3,
  calculator: 'non_calc',
  question_type: 'multiple_choice',
  answer_type: 'exact',
  tolerance: null,
  mc_options: [
    'y is divided by {{n}}',
    'y is multiplied by {{n}}',
    'y goes down by {{n}}',
    'y is divided by {{n*n}}',
  ],
  question_template: '<p>y is inversely proportional to x.</p>'
    + '<p>x is multiplied by <strong>{{n}}</strong>.</p>'
    + '<p>What happens to y?</p>',
  answer_template: 'y is divided by {{n}}',
  explanation: 'Inversely proportional means x × y always gives the same number, k.<br>'
    + 'If x is {{n}} times as big, y must be {{n}} times as small for the product to stay k: '
    + '<strong>y is divided by {{n}}</strong>.<br>'
    + 'For example, with k = 12: x = 1 gives y = 12, and x = {{n}} gives y = 12 ÷ {{n}}.',
  traps: [
    {
      answer_template: 'y is multiplied by {{n}}',
      misconception: 'direct_instead_of_inverse',
      response: 'y is multiplied by {{n}} when y is DIRECTLY proportional to x, and both grow together. Here one '
        + 'goes up as the other goes down.',
    },
    {
      answer_template: 'y goes down by {{n}}',
      misconception: 'added_instead_of_operating',
      response: 'y goes down by {{n}} takes the same amount off whatever y was. But x × y must stay the same, so '
        + 'y has to be divided, not reduced by a fixed amount.',
    },
    {
      answer_template: 'y is divided by {{n*n}}',
      response: 'y is divided by {{n*n}} when y is inversely proportional to x², the SQUARE of x. Here it is x '
        + 'itself, so y is divided by {{n}}.',
    },
  ],
}

// ─── E: workers who leave part-way (the handover) ────────────────────────────
// [workers, days, days worked together, workers who leave]. The days still to
// go are whole; no answer or trap equals a number in the question or its working; and the
// workers who leave are never as many as those left, so reading one as the
// other gives its own wrong answer.
const SE = [[10, 12, 3, 4], [5, 14, 6, 3], [8, 13, 4, 5], [12, 9, 2, 8], [12, 10, 4, 8]] as const
const e = pickFrom(SE)
const EN = e(0)
const ED = e(1)
const EA = e(2)
const EL = e(3)
const ELEFT = `(${EN}-${EL})`
const EREST = `(${EN}*(${ED}-${EA}))`
const EANS = `(${EREST}/${ELEFT})`

const QE = {
  ...base,
  id: '2c9cceb0-6698-4a58-82dc-d4d963cf8897',
  parameters: { s: { type: 'integer', min: 0, max: SE.length - 1 } },
  difficulty: 4,
  calculator: 'calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: `<p><strong>{{${EN}}} workers</strong> can build a wall in <strong>{{${ED}}} days</strong>.</p>`
    + `<p>They work together for <strong>{{${EA}}} days</strong>. Then <strong>{{${EL}}}</strong> of the workers `
    + 'leave.</p>'
    + '<p>Working at the same rate, how many more days will the rest of the workers take to finish the wall?</p>',
  answer_template: `{{${EANS}}}`,
  explanation: `The wall is {{${EN}}} × {{${ED}}} = {{${EN}*${ED}}} worker-days of work.<br>`
    + `In {{${EA}}} days, {{${EN}}} workers do {{${EN}}} × {{${EA}}} = {{${EN}*${EA}}} worker-days, leaving `
    + `{{${EREST}}}.<br>`
    + `{{${ELEFT}}} workers are left to share it: {{${EREST}}} ÷ {{${ELEFT}}} = <strong>{{${EANS}}} days</strong>.`,
  traps: [
    {
      answer_template: `{{${r2(`${EN}*${ED}/${ELEFT}`)}}}`,
      response: `{{${r2(`${EN}*${ED}/${ELEFT}`)}}} days is the WHOLE wall built by the {{${ELEFT}}} workers left. `
        + `But {{${EA}}} days of it were already done by all {{${EN}}}: only the rest is still to share.`,
    },
    {
      answer_template: `{{${EA}+${EANS}}}`,
      response: `{{${EA}+${EANS}}} days counts the {{${EA}}} days before the workers left as well. The question asks `
        + 'how many MORE days.',
    },
    {
      answer_template: `{{${ED}-${EA}}}`,
      response: `{{${ED}-${EA}}} days is how long the rest would take if all {{${EN}}} workers stayed. With `
        + `{{${EL}}} gone, the same work is shared among fewer, so it takes longer.`,
    },
    {
      answer_template: `{{${r2(`(${ED}-${EA})*${ELEFT}/${EN}`)}}}`,
      misconception: 'direct_instead_of_inverse',
      response: `{{${r2(`(${ED}-${EA})*${ELEFT}/${EN}`)}}} days is FEWER days for fewer workers, as if the time went `
        + 'down with the workers. Fewer people sharing the same work take longer.',
    },
    {
      answer_template: `{{${r2(`${EREST}/${EL}`)}}}`,
      response: `{{${r2(`${EREST}/${EL}`)}}} days shares the work left among {{${EL}}} workers — the number who LEFT. `
        + `{{${ELEFT}}} workers are left to do it.`,
    },
    {
      answer_template: `{{${EREST}}}`,
      misconception: 'stopped_at_an_intermediate',
      response: `{{${EREST}}} is the work still to do, in worker-days. It still has to be shared among the `
        + `{{${ELEFT}}} workers left.`,
    },
  ],
}

const QUESTIONS = [QA, QB, QC, QD, QE]

async function main() {
  const out = 'scripts/_draft-inverse-proportion.json'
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
