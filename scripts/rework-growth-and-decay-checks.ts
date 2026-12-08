import './env'
import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// Reworks the two older growth and decay questions that the investigation uses
// as section 3's checks (data/investigations/growthAndDecay.ts):
//
//   5336bd5e  £P at r% compound interest for n years
//   d4f45fda  a car worth £P depreciating at r% a year for n years
//
// The user asked (2026-12-08) to UNPUBLISH both and make them suitable: their
// two or three traps did not open with the value the student typed (review
// lesson 11), most misreadings had no trap at all (lesson 12), and the
// explanations were one line. The question text, parameters and answer stay as
// they are; only traps, explanation and is_published change.
//
// The rows are the user's, so this is a TARGETED update: it re-reads each row
// and refuses to write if its question, answer or parameters differ from what
// this was written against (they would have edited it since).
//
//   npx tsx scripts/rework-growth-and-decay-checks.ts            write JSON only
//   npx tsx scripts/rework-growth-and-decay-checks.ts --update   also update both rows
// ─────────────────────────────────────────────────────────────────────────────

/** Money in a template: an expression rounded to the penny, shown with pence when it has any. */
const M = (e: string) => `{{round(${e}, 2) % 1 ? round(${e}, 2).toFixed(2) : round(${e}, 2)}}`
/** A trap's answer: the same expression, rounded to the penny. */
const A = (e: string) => `{{round(${e}, 2)}}`
/** A multiplier written as a decimal: 1 + r/100 → 1.05. */
const D = (e: string) => `{{round(${e}, 4)}}`
/**
 * "£5624.3245… = " when rounding to the penny drops something, and nothing
 * when the value already stops at the penny (a "…" after an exact value lies).
 */
const UNROUNDED = (e: string) =>
  `{{Math.abs(${e}*100 - Math.round(${e}*100)) > 1e-6 ? '£' + (${e}).toFixed(4) + '… = ' : ''}}`
/** "1 year" / "3 years" for an expression. */
const YEARS = (e: string) => `{{${e}}} year{{${e} == 1 ? '' : 's'}}`

type Trap = { answer_template: string; response: string; misconception?: string; method_marks: number }
/** A trap whose response opens with its own value, as money. */
const trap = (e: string, rest: string, misconception?: string): Trap => ({
  answer_template: A(e),
  response: `£${M(e)} ${rest}`,
  method_marks: 0,
  ...(misconception ? { misconception } : {}),
})

const P = '(a*1000)'

// ─── 5336bd5e: compound interest for n years ─────────────────────────────────
const UP = '(1+r/100)'
const V = `(${P}*Math.pow(${UP},n))`

const COMPOUND = {
  id: '5336bd5e-7fa8-4fa8-9a67-387b9b684d0a',
  is_published: false,
  explanation: `Adding {{r}}% keeps all of the money and adds {{r}}% more: 100% + {{r}}% = {{100+r}}%, so each year `
    + `multiplies the value by ${D(UP)}.<br>`
    + `Over {{n}} years it is multiplied by ${D(UP)} again and again, {{n}} times: that is ${D(UP)}<sup>{{n}}</sup>.<br>`
    + `£{{${P}}} × ${D(UP)}<sup>{{n}}</sup> = ${UNROUNDED(V)}<strong>£${M(V)}</strong> to the nearest penny.<br>`
    + `Simple interest would give only £${M(`${P}*(1+r*n/100)`)}: after the first year, each year's {{r}}% is of `
    + `a bigger amount than £{{${P}}}.`,
  traps: [
    trap(`(${P}*(1+r*n/100))`, `adds {{r}}% of £{{${P}}} in each of the {{n}} years — simple interest, the same as `
      + `{{r*n}}% added once. But each year's {{r}}% is of the value at the start of THAT year, which keeps `
      + 'growing.', 'simple_instead_of_compound'),
    trap(`(${V}-${P})`, `is the interest on its own. The question asks what the investment is worth: the `
      + `£{{${P}}} put in AND the interest.`, 'change_found_but_not_applied'),
    trap(`(${P}*r*n/100)`, `is {{r}}% of £{{${P}}}, {{n}} times over — simple interest's interest, on its own. `
      + `The £{{${P}}} is still in the account, and each year's {{r}}% is of a growing amount.`,
      'simple_instead_of_compound'),
    trap(`(${P}*Math.pow(${UP},n-1))`, `is the value after ${YEARS('n-1')}. There is one more year of interest `
      + `still to add: × ${D(UP)} once more.`, 'stopped_one_step_early'),
    trap(`(${P}*${UP}*n)`, `multiplies by ${D(UP)} × {{n}}. Over {{n}} years it is × ${D(UP)} again and `
      + `again, {{n}} times: × ${D(UP)}<sup>{{n}}</sup>.`, 'power_confused_with_multiply'),
    trap(`(${P}*Math.pow(1+r/10,n))`, `uses ${D('(1+r/10)')} as the multiplier, which adds {{10*r}}% a year. `
      + `{{r}}% is {{r}} hundredths, ${D('(r/100)')}, so the multiplier is ${D(UP)}.`),
    trap(`(${P}+r*n)`, 'adds £{{r}} each year, as if {{r}}% were {{r}} pounds. A percentage is a part of the '
      + 'amount, so it has to be worked out.', 'percent_treated_as_absolute'),
    trap(`Math.round(${V})`, `is rounded to the nearest pound. The question asks for the nearest penny: `
      + `£${M(V)}.`, 'answer_not_in_requested_form'),
  ],
}

// ─── d4f45fda: depreciation for n years ──────────────────────────────────────
const DOWN = '(1-r/100)'
const W = `(${P}*Math.pow(${DOWN},n))`

const DEPRECIATION = {
  id: 'd4f45fda-7ebc-4059-9352-c5460ce823d5',
  is_published: false,
  explanation: `Losing {{r}}% keeps 100% − {{r}}% = {{100-r}}% of the value, so each year multiplies it by `
    + `${D(DOWN)}.<br>`
    + `Over {{n}} years it is multiplied by ${D(DOWN)} again and again, {{n}} times: that is ${D(DOWN)}<sup>{{n}}</sup>.<br>`
    + `£{{${P}}} × ${D(DOWN)}<sup>{{n}}</sup> = ${UNROUNDED(W)}<strong>£${M(W)}</strong> to the nearest `
    + 'penny.<br>'
    + `Taking the same £{{${P}*r/100}} off every year would leave £${M(`${P}*(1-r*n/100)`)}: after the first year, `
    + `each year's {{r}}% is of a smaller value than £{{${P}}}, so less comes off.`,
  traps: [
    trap(`(${P}*(1-r*n/100))`, `takes {{r}}% of £{{${P}}} off in each of the {{n}} years — the same amount every `
      + `year. But each year's {{r}}% is of the value at the start of THAT year, which keeps shrinking, so less `
      + 'comes off each time.', 'simple_instead_of_compound'),
    trap(`(${P}-${W})`, 'is how much value the car has LOST. The question asks what it is worth after the '
      + `{{n}} years.`, 'answered_a_different_quantity'),
    trap(`(${P}*r*n/100)`, `is {{r}}% of £{{${P}}}, {{n}} times over — the same amount lost every year, and the `
      + 'amount LOST rather than what the car is worth.', 'simple_instead_of_compound'),
    trap(`(${P}*Math.pow(r/100,n))`, `multiplies by ${D('(r/100)')} each year — but ${D('(r/100)')} is the {{r}}% `
      + `that is LOST. What is left each year is {{100-r}}%, so the multiplier is ${D(DOWN)}.`,
      'change_found_but_not_applied'),
    trap(`(${P}*Math.pow(${UP},n))`, `multiplies by ${D(UP)}, which makes the car worth MORE each year. Its value `
      + `falls, so the multiplier is ${D(DOWN)}.`, 'sign_error'),
    trap(`(${P}*Math.pow(${DOWN},n-1))`, `is the value after ${YEARS('n-1')}. There is one more year of losing `
      + `value still to work out: × ${D(DOWN)} once more.`, 'stopped_one_step_early'),
    trap(`(${P}*${DOWN}*n)`, `multiplies by ${D(DOWN)} × {{n}}, which leaves the car worth more than it cost. Over `
      + `{{n}} years it is × ${D(DOWN)} again and again, {{n}} times: × ${D(DOWN)}<sup>{{n}}</sup>.`,
      'power_confused_with_multiply'),
    trap(`Math.round(${W})`, `is rounded to the nearest pound. The question asks for the nearest penny: `
      + `£${M(W)}.`, 'answer_not_in_requested_form'),
  ],
}

/** What the rows held when this was written — refuse to update if any has changed. */
const EXPECTED: Record<string, { question_template: string; answer_template: string; parameters: unknown }> = {}

async function main() {
  const rows = JSON.parse(readFileSync(process.argv.find(a => a.endsWith('.json') && a.includes('rows')) ?? 'missing', 'utf8')) as any[]
  for (const r of rows) EXPECTED[r.id] = { question_template: r.question_template, answer_template: r.answer_template, parameters: r.parameters }

  // Whole rows for the harness: the live row with the new fields laid over it.
  const full = [COMPOUND, DEPRECIATION].map(q => {
    const row = rows.find(r => r.id === q.id)
    if (!row) throw new Error(`no snapshot of ${q.id}`)
    const { created_at, updated_at, ...rest } = row
    return { ...rest, ...q }
  })
  const out = 'scripts/_rework-growth-and-decay.json'
  writeFileSync(out, JSON.stringify(full, null, 2))
  console.log(`wrote 2 questions to ${out}`)

  if (!process.argv.includes('--update')) return
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  for (const q of [COMPOUND, DEPRECIATION]) {
    const { data: live, error } = await supabase
      .from('questions').select('question_template, answer_template, parameters').eq('id', q.id).single()
    if (error) throw error
    const was = EXPECTED[q.id]
    if (live.question_template !== was.question_template || live.answer_template !== was.answer_template
      || JSON.stringify(live.parameters) !== JSON.stringify(was.parameters)) {
      console.log(`  SKIPPED ${q.id} — it has changed since it was read. Not overwriting it.`)
      continue
    }
    const { error: upErr } = await supabase.from('questions')
      .update({ is_published: false, traps: q.traps, explanation: q.explanation }).eq('id', q.id)
    if (upErr) throw upErr
    console.log(`  updated ${q.id}: UNPUBLISHED, ${q.traps.length} traps, new explanation`)
  }
}

main().catch(e => { console.error(e); process.exit(1) })
