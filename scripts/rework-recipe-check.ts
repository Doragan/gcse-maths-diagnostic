import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// Proportion section 2's check, a653ffa7 — "A recipe for a people uses x g of
// flour. How much flour is needed for b people?" — given value sets a paper
// would print (review, 2026-11-30).
//
// It drew three independent ranges: people 2–6, grams a person 20–80, people
// wanted 8–20. So it asked for 15 people from a recipe for 2 using 106 g —
// 53 g a person, a multiplier of 7.5 — and never for FEWER people, which is
// half of what the section teaches. Now six authored sets: amounts in tens,
// multipliers that stop (1.5, 2.5, 0.75, 0.4, 1.6, 2.5), two of them below 1,
// and none a set the section itself shows.
//
// The row is PUBLISHED and the reviewer's, so this only writes with --apply,
// and then only the fields below, and only if the row has not changed since
// it was read.
//
//   npx tsx scripts/rework-recipe-check.ts            write the new version + verify only
//   npx tsx scripts/rework-recipe-check.ts --apply    also update the live row
// ─────────────────────────────────────────────────────────────────────────────

const ID = 'a653ffa7-038e-434e-90a5-d692e9fa8675'

// [people the recipe is for, grams of flour, people wanted].
const A = '[4,4,8,10,5,2][sel]'
const T = '[360,350,480,600,400,180][sel]'
const B = '[6,10,6,4,8,5][sel]'
const K = `(${B}/${A})`
const ANS = `(${T}*${B}/${A})`
const PER = `(${T}/${A})`
const MORE = `(${B}>${A})`
const GAP = `Math.abs(${B}-${A})`

const fields = {
  parameters: { sel: { type: 'integer', min: 0, max: 5 } },
  question_template: `<p>A recipe for <strong>{{${A}}} people</strong> uses <strong>{{${T}}} g</strong> of flour.</p>`
    + `<p>How much flour is needed for <strong>{{${B}}} people</strong>?</p>`,
  answer_template: `{{${ANS}}} g`,
  explanation: `The multiplier is the new number of people &#247; the old: {{${B}}} &#247; {{${A}}} = {{${K}}}.<br>`
    + `So the flour is {{${T}}} &#215; {{${K}}} = <strong>{{${ANS}}} g</strong>.<br>`
    + `Or find one person's share first: {{${T}}} &#247; {{${A}}} = {{${PER}}} g, `
    + `and {{${B}}} people need {{${B}}} &#215; {{${PER}}} = {{${ANS}}} g.`,
  traps: [
    {
      answer_template: `{{${T}+${B}-${A}}}`,
      method_marks: 0,
      misconception: 'added_instead_of_operating',
      response: `{{${T}+${B}-${A}}} g {{${MORE} ? 'adds' : 'takes off'}} {{${GAP}}} g for the {{${GAP}}} `
        + `{{${MORE} ? 'extra' : 'fewer'}} people, as if each person were a gram. The flour changes by `
        + `as many TIMES as the people do: {{${B}}} &#247; {{${A}}} = {{${K}}}, so {{${T}}} &#215; {{${K}}} = {{${ANS}}} g.`,
    },
    {
      answer_template: `{{${T}*${A}/${B}}}`,
      method_marks: 0,
      misconception: 'divided_the_wrong_way_round',
      response: `{{${T}*${A}/${B}}} g multiplies by {{${A}}} and divides by {{${B}}} — the numbers of people the `
        + `wrong way round. The multiplier is new &#247; old, {{${B}}} &#247; {{${A}}} = {{${K}}}: `
        + `{{${T}}} &#215; {{${K}}} = {{${ANS}}} g.`,
    },
    {
      answer_template: `{{${PER}}}`,
      method_marks: 1,
      response: `{{${PER}}} g is ONE person's share — the right thing to find first, if you go that way. `
        + `{{${B}}} people need {{${B}}} times it: {{${ANS}}} g.`,
    },
    {
      answer_template: `{{${T}*${B}}}`,
      method_marks: 0,
      misconception: 'multiplied_instead_of_divided',
      response: `{{${T}*${B}}} g is the whole {{${T}}} g for EACH of {{${B}}} people. That {{${T}}} g feeds all `
        + `{{${A}}} of them: one person's share is {{${PER}}} g, so {{${B}}} people need {{${ANS}}} g.`,
    },
    {
      answer_template: `{{${PER}*${GAP}}}`,
      method_marks: 0,
      misconception: 'omitted_a_final_step',
      response: `{{${PER}*${GAP}}} g is the flour for the {{${GAP}}} people {{${MORE} ? 'joining' : 'not coming'}} — `
        + `{{${GAP}}} &#215; {{${PER}}} g. {{${MORE} ? 'Add it to' : 'Take it off'}} the recipe's {{${T}}} g: `
        + `{{${ANS}}} g. Or multiply by {{${B}}} &#247; {{${A}}} = {{${K}}} in one step.`,
    },
    {
      answer_template: `{{${K}}}`,
      method_marks: 1,
      misconception: 'stopped_at_an_intermediate',
      response: `{{${K}}} is the multiplier — {{${B}}} &#247; {{${A}}}, the right thing to find. The flour is `
        + `{{${T}}} g times it: {{${ANS}}} g.`,
    },
  ],
}

async function main() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: row, error } = await supabase.from('questions').select('*').eq('id', ID).single()
  if (error) throw error
  const out = 'scripts/_rework-recipe-check.json'
  writeFileSync(out, JSON.stringify([{ ...row, ...fields }], null, 2))
  console.log(`wrote the new version to ${out} (read at updated_at ${row.updated_at})`)
  if (!process.argv.includes('--apply')) {
    console.log('not applied — verify with the harness, then pass --apply')
    return
  }
  const { data: done, error: upErr } = await supabase
    .from('questions').update(fields).eq('id', ID).eq('updated_at', row.updated_at).select('id')
  if (upErr) throw upErr
  if (!done?.length) throw new Error('the row changed since it was read — not applied')
  console.log(`updated ${ID}: ${Object.keys(fields).join(', ')}`)
}

main().catch(e => { console.error(e); process.exit(1) })
