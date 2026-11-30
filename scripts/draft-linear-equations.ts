import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// One question for the solving-equations investigation's section 3, which the
// bank has nothing for: a published "Solve ax − b = c". Every single-skill
// question on the skill ADDS the number to the x term, so the sign slip the
// section is about — a take-away moved across still a take-away — could not
// be caught anywhere.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-linear-equations.ts            write + verify only
//   npx tsx scripts/draft-linear-equations.ts --insert   also insert as a draft
// ─────────────────────────────────────────────────────────────────────────────

const sel = { sel: { type: 'integer', min: 0, max: 5 } }

// [a, b, x] for ax − b = c. a divides b, so both slips land on whole numbers
// a student would write: the sign slip, (c − b) ÷ a, and dividing only the
// x term, c ÷ a + b. No trap equals the answer or another trap, c is
// positive, and none of the six is an equation the section itself shows.
const A = '[3,4,5,2,6,3][sel]'
const B = '[6,8,10,8,12,9][sel]'
const X = '[7,5,6,9,5,8][sel]'
const C = `(${A}*${X}-${B})`

const QUESTIONS = [
  {
    id: '04369be6-719e-4442-8834-e520f3a30aca',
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
    question_template: `<p>Solve <strong>{{${A}}}x &#8722; {{${B}}} = {{${C}}}</strong></p>`,
    answer_template: `{{${X}}}`,
    explanation: `Add {{${B}}} to both sides: {{${A}}}x = {{${C}}} + {{${B}}} = {{${A}*${X}}}.<br>`
      + `Divide both sides by {{${A}}}: x = {{${A}*${X}}} &#247; {{${A}}} = <strong>{{${X}}}</strong>.<br>`
      + `Check: {{${A}}} &#215; {{${X}}} &#8722; {{${B}}} = {{${C}}} &#10003;`,
    traps: [
      {
        answer_template: `{{(${C}-${B})/${A}}}`,
        misconception: 'sign_error',
        response: `{{(${C}-${B})/${A}}} comes from {{${A}}}x = {{${C}-${B}}}, which takes the {{${B}}} away `
          + `from {{${C}}}. But {{${B}}} was taken away from {{${A}}}x, so add it to both sides: `
          + `{{${A}}}x = {{${A}*${X}}}, and x = {{${X}}}.`,
      },
      {
        answer_template: `{{${C}/${A}+${B}}}`,
        response: `{{${C}/${A}+${B}}} comes from dividing only the {{${A}}}x by {{${A}}}, which gives `
          + `x &#8722; {{${B}}} = {{${C}/${A}}}. Every term has to be divided — or add the {{${B}}} first: `
          + `{{${A}}}x = {{${A}*${X}}}, so x = {{${X}}}.`,
      },
      {
        answer_template: `{{${A}*${X}}}`,
        misconception: 'omitted_a_final_step',
        response: `{{${A}*${X}}} is {{${A}}}x, not x — one step short. Divide both sides by {{${A}}}: `
          + `x = {{${A}*${X}}} &#247; {{${A}}} = {{${X}}}.`,
      },
    ],
  },
]

async function main() {
  const out = 'scripts/_draft-linear-equations.json'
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
