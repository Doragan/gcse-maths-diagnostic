import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// One question for the solving-equations investigation's section 2: "Solve
// x/a + b = c". The section's check was the taxi question, which is in words —
// and nothing in the investigation shows how to make an equation from a story
// first (review, 2026-12-01). The bank has no plain x/a + b = c; this is the
// one section 2 teaches: take the b off first, THEN multiply.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-linear-equations-divide.ts            write + verify only
//   npx tsx scripts/draft-linear-equations-divide.ts --insert   also insert as a draft
// ─────────────────────────────────────────────────────────────────────────────

const sel = { sel: { type: 'integer', min: 0, max: 5 } }

// [a, b, x] for x/a + b = c. x is a multiple of a² so every slip lands on a
// whole number a student would write: multiplying before taking b off
// (a × c − b), the sign slip (a(c + b)), dividing instead of multiplying
// ((c − b) ÷ a), and stopping at x/a. No answer or trap is a number in its own
// question, no two of them are equal, and none of the six is an equation the
// section itself shows.
const A = '[2,3,4,2,5,3][sel]'
const B = '[5,7,3,9,6,5][sel]'
const X = '[12,18,32,16,50,36][sel]'
const Q = `(${X}/${A})`
const C = `(${Q}+${B})`

const QUESTIONS = [
  {
    id: '318ac128-277e-445a-af52-efabef3ac653',
    skill_ids: ['solving_linear_equations'],
    kind: 'mastery',
    is_published: false,
    parameters: sel,
    requires_simplest: false,
    difficulty: 2,
    calculator: 'non_calc',
    question_type: 'numeric',
    answer_type: 'numeric',
    tolerance: 0,
    question_template: `<p>Solve <strong>{{frac("x", ${A})}} + {{${B}}} = {{${C}}}</strong></p>`,
    answer_template: `{{${X}}}`,
    explanation: `x was divided by {{${A}}}, and then {{${B}}} was added — so undo the adding first.<br>`
      + `Subtract {{${B}}} from both sides: {{frac("x", ${A})}} = {{${C}}} &#8722; {{${B}}} = {{${Q}}}.<br>`
      + `Multiply both sides by {{${A}}}: x = {{${Q}}} &#215; {{${A}}} = <strong>{{${X}}}</strong>.<br>`
      + `Check: {{${X}}} &#247; {{${A}}} + {{${B}}} = {{${C}}} &#10003;`,
    traps: [
      {
        answer_template: `{{${A}*${C}-${B}}}`,
        misconception: 'steps_in_wrong_order',
        response: `{{${A}*${C}-${B}}} multiplies by {{${A}}} first and takes the {{${B}}} off after. But the `
          + `{{${B}}} was added last, so it comes off first: {{frac("x", ${A})}} = {{${Q}}}, then `
          + `x = {{${Q}}} &#215; {{${A}}} = {{${X}}}.`,
      },
      {
        answer_template: `{{${A}*(${C}+${B})}}`,
        misconception: 'sign_error',
        response: `{{${A}*(${C}+${B})}} comes from {{frac("x", ${A})}} = {{${C}+${B}}}, which adds the {{${B}}}. `
          + `It was added to {{frac("x", ${A})}}, so take it off both sides: {{frac("x", ${A})}} = {{${Q}}}, `
          + `and x = {{${X}}}.`,
      },
      {
        answer_template: `{{${Q}/${A}}}`,
        response: `{{${Q}/${A}}} divides by {{${A}}} again. {{frac("x", ${A})}} is x divided by {{${A}}}, and a `
          + `divide is undone by a multiply: x = {{${Q}}} &#215; {{${A}}} = {{${X}}}.`,
      },
      {
        answer_template: `{{${Q}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${Q}}} is {{frac("x", ${A})}}, not x — one step short. Multiply both sides by {{${A}}}: `
          + `x = {{${Q}}} &#215; {{${A}}} = {{${X}}}.`,
      },
    ],
  },
]

async function main() {
  const out = 'scripts/_draft-linear-equations-divide.json'
  writeFileSync(out, JSON.stringify(QUESTIONS, null, 2))
  console.log(`wrote ${QUESTIONS.length} question to ${out}`)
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
