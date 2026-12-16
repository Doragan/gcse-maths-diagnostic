import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The function machines investigation's section checks
// (data/investigations/functionMachines.ts). The bank had two original
// questions on the skill: fbac24d0 (a machine forwards, section 1's check) and
// 8e8c3a24 (forwards then backwards, in parts — the handover). Drafted here:
//
//   A  section 2 — the input from the output, through × a then − b
//   B  section 3 — the missing number in × ? then + b
//   C  section 4 — n through + b then × a: which expression comes out
//      (multiple choice, because the expression grader marks 3n + 6 wrong
//      against 3(n + 2), and the paper accepts both)
//
// Every trap response opens with the value it catches, and every value set is
// chosen so no trap equals the answer, another trap, or a number in the
// question. None uses a section's own numbers.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-function-machines.ts            write JSON only
//   npx tsx scripts/draft-function-machines.ts --insert   also insert A–D as drafts (any that exist are skipped)
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['function_machines'],
  kind: 'mastery',
  is_published: false,
  requires_simplest: false,
  calculator: 'non_calc',
}

/** One value per set, picked by the parameter s. */
const pickFrom = (sets: readonly (readonly number[])[]) => (k: number) => `[${sets.map(x => x[k]).join(',')}][s]`
/** A number to 2 dp with no trailing zeros, inside a template. */
const r2 = (e: string) => `round(${e}, 2)`

/**
 * The paper's machine: the input, two boxes, the output, with arrows between.
 * Each argument is template text, so `{{…}}` may go in any of them.
 */
function machineSvg(input: string, box1: string, box2: string, output: string): string {
  const t = (x: number, text: string, anchor = 'middle') =>
    `<text x="${x}" y="35" text-anchor="${anchor}" font-size="14" font-family="system-ui" fill="currentColor">${text}</text>`
  const arrow = (x1: number, x2: number) =>
    `<line x1="${x1}" y1="30" x2="${x2 - 6}" y2="30" stroke="currentColor" stroke-width="1.4"/>`
    + `<polygon points="${x2},30 ${x2 - 7},26 ${x2 - 7},34" fill="currentColor"/>`
  const box = (x: number) => `<rect x="${x}" y="13" width="70" height="34" rx="4" fill="none" stroke="currentColor" stroke-width="1.4"/>`
  return '<div style="text-align:center;margin:8px 0"><svg viewBox="0 0 340 60" style="width:100%;max-width:360px" aria-hidden="true">'
    + t(18, input) + arrow(36, 64) + box(64) + t(99, box1) + arrow(134, 170) + box(170) + t(205, box2)
    + arrow(240, 270) + t(305, output)
    + '</svg></div>'
}

// ─── A: the input from the output ────────────────────────────────────────────
// [a, b, x]: × a, then − b; output y = ax − b. a is 2, 4 or 5 so every
// division stops by 2 dp; a ≠ b; x is not a, b or y; the six traps are six
// different numbers, none of them x.
const SA = [[5, 3, 8], [4, 7, 9], [2, 9, 13], [5, 6, 7], [2, 5, 11]] as const
const a = pickFrom(SA)
const AA = a(0)
const AB = a(1)
const AX = a(2)
const AY = `(${AA}*${AX}-${AB})`

const QA = {
  ...base,
  id: 'f3a1c6e2-4b7d-4e9a-8c15-2d6b9e0a7f31',
  parameters: { s: { type: 'integer', min: 0, max: SA.length - 1 } },
  difficulty: 2,
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: machineSvg('?', `× {{${AA}}}`, `− {{${AB}}}`, `{{${AY}}}`)
    + `<p>This function machine multiplies by {{${AA}}}, then subtracts {{${AB}}}.</p>`
    + `<p>The output is <strong>{{${AY}}}</strong>. Work out the input.</p>`,
  answer_template: `{{${AX}}}`,
  explanation: `Work backwards from {{${AY}}}, undoing the last box first.<br>`
    + `Undo − {{${AB}}}: {{${AY}}} + {{${AB}}} = {{${AY}+${AB}}}.<br>`
    + `Undo × {{${AA}}}: {{${AY}+${AB}}} ÷ {{${AA}}} = {{${AX}}}.<br>`
    + `Check: {{${AX}}} × {{${AA}}} − {{${AB}}} = {{${AY}}}.`,
  traps: [
    {
      answer_template: `{{${AY}*${AA}-${AB}}}`,
      response: `{{${AY}*${AA}-${AB}}} is what comes out if {{${AY}}} goes in: the machine run forwards. The input `
        + 'is found by running it backwards.',
    },
    {
      answer_template: `{{(${AY}-${AB})*${AA}}}`,
      response: `{{(${AY}-${AB})*${AA}}} takes the boxes in reverse order but does each one again, − {{${AB}}} then `
        + `× {{${AA}}}. Going backwards, each box has to be undone.`,
    },
    {
      answer_template: `{{${r2(`${AY}/${AA}+${AB}`)}}}`,
      misconception: 'steps_in_wrong_order',
      response: `{{${r2(`${AY}/${AA}+${AB}`)}}} undoes both boxes, but in the machine's own order. The − {{${AB}}} `
        + 'was done last, so it is the first box to undo.',
    },
    {
      answer_template: `{{${r2(`(${AY}-${AB})/${AA}`)}}}`,
      misconception: 'sign_error',
      response: `{{${r2(`(${AY}-${AB})/${AA}`)}}} takes {{${AB}}} away again. The machine took {{${AB}}} away, so `
        + 'going backwards it is added back on.',
    },
    {
      answer_template: `{{${AY}+${AB}}}`,
      misconception: 'stopped_at_an_intermediate',
      response: `{{${AY}+${AB}}} is the number between the two boxes: only the − {{${AB}}} has been undone. The `
        + `× {{${AA}}} is still to undo.`,
    },
    {
      answer_template: `{{${r2(`${AY}/${AA}`)}}}`,
      misconception: 'omitted_a_final_step',
      response: `{{${r2(`${AY}/${AA}`)}}} undoes the × {{${AA}}} but not the − {{${AB}}}.`,
    },
  ],
}

// ─── B: the missing number ───────────────────────────────────────────────────
// [x, k, b]: x → × k → + b → y. x, k and b are three different numbers; k is
// not y; the six traps are six different numbers, none of them k.
const SB = [[4, 3, 5], [5, 4, 7], [2, 6, 9], [4, 7, 3], [5, 3, 8]] as const
const bb = pickFrom(SB)
const BX = bb(0)
const BK = bb(1)
const BB = bb(2)
const BY = `(${BX}*${BK}+${BB})`

const QB = {
  ...base,
  id: 'a7c4e1b9-2f6d-4a83-9e52-6b1d8f3c0e47',
  parameters: { s: { type: 'integer', min: 0, max: SB.length - 1 } },
  difficulty: 2,
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: machineSvg(`{{${BX}}}`, '× ?', `+ {{${BB}}}`, `{{${BY}}}`)
    + `<p>The input is <strong>{{${BX}}}</strong> and the output is <strong>{{${BY}}}</strong>.</p>`
    + '<p>Work out the missing number in the first box.</p>',
  answer_template: `{{${BK}}}`,
  explanation: `Work back from the output through the second box: {{${BY}}} − {{${BB}}} = {{${BY}-${BB}}}.<br>`
    + `So the first box turns {{${BX}}} into {{${BY}-${BB}}}: {{${BY}-${BB}}} ÷ {{${BX}}} = {{${BK}}}.<br>`
    + `Check: {{${BX}}} × {{${BK}}} + {{${BB}}} = {{${BY}}}.`,
  traps: [
    {
      answer_template: `{{${r2(`${BY}/${BX}`)}}}`,
      misconception: 'omitted_a_final_step',
      response: `{{${r2(`${BY}/${BX}`)}}} divides the output by {{${BX}}} with the + {{${BB}}} still in it. The `
        + `+ {{${BB}}} box comes after the missing one, so undo it first.`,
    },
    {
      answer_template: `{{${r2(`(${BY}+${BB})/${BX}`)}}}`,
      misconception: 'sign_error',
      response: `{{${r2(`(${BY}+${BB})/${BX}`)}}} adds the {{${BB}}} on again before dividing. The machine added `
        + `{{${BB}}}, so going back it is taken off.`,
    },
    {
      answer_template: `{{${BY}-${BB}}}`,
      misconception: 'stopped_at_an_intermediate',
      response: `{{${BY}-${BB}}} is the number that comes out of the missing box. The box multiplies {{${BX}}} `
        + 'by something to make it.',
    },
    {
      answer_template: `{{${r2(`${BX}/(${BY}-${BB})`)}}}`,
      misconception: 'divided_the_wrong_way_round',
      response: `{{${r2(`${BX}/(${BY}-${BB})`)}}} divides {{${BX}}} by {{${BY}-${BB}}}, the wrong way round. `
        + `{{${BX}}} times the missing number makes {{${BY}-${BB}}}.`,
    },
    {
      answer_template: `{{${BY}-${BB}-${BX}}}`,
      misconception: 'added_instead_of_operating',
      response: `{{${BY}-${BB}-${BX}}} is what would be ADDED to {{${BX}}} to make {{${BY}-${BB}}}. The box `
        + 'multiplies.',
    },
    {
      answer_template: `{{(${BY}-${BB})*${BX}}}`,
      misconception: 'multiplied_instead_of_divided',
      response: `{{(${BY}-${BB})*${BX}}} multiplies by {{${BX}}}. {{${BX}}} times the missing number makes `
        + `{{${BY}-${BB}}}, so divide by {{${BX}}} to find it.`,
    },
  ],
}

// ─── C: which expression comes out ───────────────────────────────────────────
// [a, b]: n → + b → × a. a ≠ b and ab ≠ a + b, so the four options are four
// different expressions; none is the expanded answer, a n + ab, which would
// also be right.
const SC = [[4, 3], [2, 5], [5, 2], [3, 7], [6, 4]] as const
const cc = pickFrom(SC)
const CA = cc(0)
const CB = cc(1)
const OPT = [
  `{{${CA}}}(n + {{${CB}}})`,
  `{{${CA}}}n + {{${CB}}}`,
  `n + {{${CA}*${CB}}}`,
  `n + {{${CA}+${CB}}}`,
]

const QC = {
  ...base,
  id: 'c2e8b4f6-9a1d-4c37-b5e0-8f2a6d1c9b53',
  parameters: { s: { type: 'integer', min: 0, max: SC.length - 1 } },
  difficulty: 2,
  question_type: 'multiple_choice',
  answer_type: 'exact',
  tolerance: null,
  mc_options: OPT,
  question_template: machineSvg('<tspan font-style="italic">n</tspan>', `+ {{${CB}}}`, `× {{${CA}}}`, '?')
    + `<p>The input to this function machine is <em>n</em>. It adds {{${CB}}}, then multiplies by {{${CA}}}.</p>`
    + '<p>Which expression is the output?</p>',
  answer_template: OPT[0],
  explanation: `The first box adds {{${CB}}}: n + {{${CB}}}.<br>`
    + `The second box multiplies all of that by {{${CA}}}, so it needs a bracket: {{${CA}}}(n + {{${CB}}}).<br>`
    + `Multiplied out, that is {{${CA}}}n + {{${CA}*${CB}}}, which is also right.`,
  traps: [
    {
      answer_template: OPT[1],
      misconception: 'steps_in_wrong_order',
      response: `${OPT[1]} multiplies n by {{${CA}}} first, then adds {{${CB}}}: the boxes the other way round. `
        + `Here the {{${CB}}} is added first, so it is multiplied too.`,
    },
    {
      answer_template: OPT[2],
      response: `${OPT[2]} multiplies only the {{${CB}}} by {{${CA}}}. The second box multiplies everything that `
        + `comes out of the first, n as well.`,
    },
    {
      answer_template: OPT[3],
      misconception: 'added_instead_of_operating',
      response: `${OPT[3]} adds {{${CA}}} where the second box multiplies by {{${CA}}}.`,
    },
  ],
}

// ─── D: the expression, typed, in any order ──────────────────────────────────
// Replaces C as section 4's check. C always added first, so its answer was
// always the one with the bracket, and a retry could be answered by its shape
// (review, 2026-12-16). Here the parameter o picks the machine's order, so the
// answer is sometimes a(n + b), sometimes an + b, and with − as well; and it is
// typed, which the equivalence grader (#398) now marks: a(n + b) also takes
// an + ab. [a, b]: a ≥ 2, a ≠ b.
const SD = [[3, 4], [5, 2], [4, 7], [2, 9], [6, 5]] as const
const dd = pickFrom(SD)
const DA = dd(0)
const DB = dd(1)
/** A JavaScript string expression from literal text and template values. */
const js = (...parts: (string | { v: string })[]) =>
  parts.map(p => (typeof p === 'string' ? JSON.stringify(p) : `(${p.v})`)).join(' + ')
const V = (e: string) => ({ v: e })
/** One of four, by the machine's order o: + then ×, × then +, − then ×, × then −. */
const byO = (xs: readonly string[]) => `{{[${xs.join(', ')}][o]}}`
const A_ = V(DA)
const B_ = V(DB)
const AB_ = V(`${DA}*${DB}`)
/** The four orders' expressions, with the minus as typed (-) or as printed (−). */
const forms = (m: string) => ({
  answer: [js(A_, '(n + ', B_, ')'), js(A_, 'n + ', B_), js(A_, `(n ${m} `, B_, ')'), js(A_, `n ${m} `, B_)],
  /** The boxes the other way round. */
  swapped: [js(A_, 'n + ', B_), js(A_, '(n + ', B_, ')'), js(A_, `n ${m} `, B_), js(A_, `(n ${m} `, B_, ')')],
  /** Only the first box done. */
  firstOnly: [js('n + ', B_), js(A_, 'n'), js(`n ${m} `, B_), js(A_, 'n')],
  /** Adding where a box multiplies. */
  added: [js('n + ', B_, ' + ', A_), js('n + ', A_, ' + ', B_), js(`n ${m} `, B_, ' + ', A_), js('n + ', A_, ` ${m} `, B_)],
})
const TYPED = forms('-')
const SHOWN = forms('−')
/** The trap's own expression as printed, opening its response. */
const shown = (k: 'swapped' | 'firstOnly' | 'added') => V(`[${SHOWN[k].join(', ')}][o]`)

const QD = {
  ...base,
  id: '7f1e08a3-24aa-4915-99a9-e6b82a60277e',
  parameters: {
    s: { type: 'integer', min: 0, max: SD.length - 1 },
    o: { type: 'integer', min: 0, max: 3 },
  },
  difficulty: 2,
  question_type: 'numeric',
  answer_type: 'expression',
  tolerance: null,
  question_template: machineSvg(
    '<tspan font-style="italic">n</tspan>',
    byO([js('+ ', B_), js('× ', A_), js('− ', B_), js('× ', A_)]),
    byO([js('× ', A_), js('+ ', B_), js('× ', A_), js('− ', B_)]),
    '?',
  )
    + '<p>The input to this function machine is <em>n</em>. '
    + byO([
      js('It adds ', B_, ', then multiplies by ', A_, '.'),
      js('It multiplies by ', A_, ', then adds ', B_, '.'),
      js('It takes away ', B_, ', then multiplies by ', A_, '.'),
      js('It multiplies by ', A_, ', then takes away ', B_, '.'),
    ])
    + '</p><p>Write an expression for the output.</p>',
  answer_template: byO(TYPED.answer),
  explanation: byO([
    js('The first box adds ', B_, ': n + ', B_, '.<br>The second box multiplies all of that by ', A_,
      ', so it needs a bracket: ', A_, '(n + ', B_, ').<br>Multiplied out, that is ', A_, 'n + ', AB_,
      ', which is also right.'),
    js('The first box multiplies n by ', A_, ': ', A_, 'n.<br>The second box adds ', B_, ' to that: ', A_, 'n + ', B_,
      '.<br>No bracket: only n was multiplied, before the ', B_, ' was added.'),
    js('The first box takes away ', B_, ': n − ', B_, '.<br>The second box multiplies all of that by ', A_,
      ', so it needs a bracket: ', A_, '(n − ', B_, ').<br>Multiplied out, that is ', A_, 'n − ', AB_,
      ', which is also right.'),
    js('The first box multiplies n by ', A_, ': ', A_, 'n.<br>The second box takes away ', B_, ': ', A_, 'n − ', B_,
      '.<br>No bracket: only n was multiplied, before the ', B_, ' was taken away.'),
  ]),
  traps: [
    {
      answer_template: byO(TYPED.swapped),
      misconception: 'steps_in_wrong_order',
      response: byO([
        js(shown('swapped'), ' multiplies n by ', A_, ' first, then adds ', B_,
          ': the boxes the other way round. Here the ', B_, ' is added first, so it is multiplied too.'),
        js(shown('swapped'), ' adds ', B_, ' first, then multiplies all of it: the boxes the '
          + 'other way round. Here n is multiplied by ', A_, ' before the ', B_, ' is added, so the ', B_,
          ' is not multiplied.'),
        js(shown('swapped'), ' multiplies n by ', A_, ' first, then takes away ', B_,
          ': the boxes the other way round. Here the ', B_, ' is taken away first, so it is multiplied too.'),
        js(shown('swapped'), ' takes away ', B_, ' first, then multiplies all of it: the boxes '
          + 'the other way round. Here n is multiplied by ', A_, ' before the ', B_, ' is taken away, so the ', B_,
          ' is not multiplied.'),
      ]),
    },
    {
      answer_template: byO(TYPED.firstOnly),
      misconception: 'omitted_a_final_step',
      response: byO([
        js(shown('firstOnly'), ' is what comes out of the first box. The second box multiplies '
          + 'all of it by ', A_, '.'),
        js(shown('firstOnly'), ' is what comes out of the first box. The second box adds ', B_,
          ' to it.'),
        js(shown('firstOnly'), ' is what comes out of the first box. The second box multiplies '
          + 'all of it by ', A_, '.'),
        js(shown('firstOnly'), ' is what comes out of the first box. The second box takes away ',
          B_, '.'),
      ]),
    },
    {
      answer_template: byO(TYPED.added),
      misconception: 'added_instead_of_operating',
      response: byO([
        js(shown('added'), ' adds ', A_, ' where the second box multiplies by ', A_, '.'),
        js(shown('added'), ' adds ', A_, ' where the first box multiplies by ', A_, '.'),
        js(shown('added'), ' adds ', A_, ' where the second box multiplies by ', A_, '.'),
        js(shown('added'), ' adds ', A_, ' where the first box multiplies by ', A_, '.'),
      ]),
    },
  ],
}

const QUESTIONS = [QA, QB, QC, QD]

async function main() {
  const out = 'scripts/_draft-function-machines.json'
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
