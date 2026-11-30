import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// Proportion section 2's second check: the recipe run backwards. The papers
// ask it ("reverse a recipe scaling to recover the number of people", in the
// coded corpus) and nothing in the bank did.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-proportion-reverse.ts            write + verify only
//   npx tsx scripts/draft-proportion-reverse.ts --insert   also insert as a draft
// ─────────────────────────────────────────────────────────────────────────────

// [people the recipe is for, its flour in g, Jo's flour in g]. One person's
// flour is a whole number of grams and Jo's is a whole number of people, so
// the route through one person is clean every time; the last set goes DOWN.
// None shares a recipe with the section's other check (a653ffa7), or the
// answer to one of its questions.
const N = '[4,6,5,8,4,10][sel]'
const F = '[320,300,350,560,220,700][sel]'
const G = '[800,500,1050,840,330,280][sel]'
const ONE = `(${F}/${N})`
const ANS = `(${G}/${ONE})`
const r2 = (x: string) => `{{Math.round(${x}*100)/100}}`

const QUESTIONS = [
  {
    id: '5f25e590-4ab3-4f49-8cb4-43c7cbcc31c1',
    skill_ids: ['proportion'],
    kind: 'mastery',
    is_published: false,
    parameters: { sel: { type: 'integer', min: 0, max: 5 } },
    requires_simplest: false,
    difficulty: 2,
    calculator: 'non_calc',
    question_type: 'numeric',
    answer_type: 'numeric',
    tolerance: 0,
    question_template: `<p>A recipe for <strong>{{${N}}} people</strong> uses <strong>{{${F}}} g</strong> of flour.</p>`
      + `<p>Jo makes the same recipe for a different number of people, and uses <strong>{{${G}}} g</strong> of flour.</p>`
      + '<p>How many people is Jo making it for?</p>',
    answer_template: `{{${ANS}}}`,
    explanation: `One person needs {{${F}}} &#247; {{${N}}} = {{${ONE}}} g of flour.<br>`
      + `{{${G}}} g is enough for {{${G}}} &#247; {{${ONE}}} = <strong>{{${ANS}}}</strong> people.<br>`
      + `Check: {{${ANS}}} people &#215; {{${ONE}}} g = {{${G}}} g &#10003;`,
    traps: [
      {
        answer_template: r2(`${G}/${F}`),
        misconception: 'stopped_at_an_intermediate',
        response: `${r2(`${G}/${F}`)} is how many times the recipe Jo is making — {{${G}}} &#247; {{${F}}}. `
          + `The recipe is for {{${N}}} people, so multiply: {{${ANS}}} people.`,
      },
      {
        answer_template: r2(`${F}*${N}/${G}`),
        misconception: 'divided_the_wrong_way_round',
        response: `${r2(`${F}*${N}/${G}`)} is {{${N}}} &#215; {{${F}}} &#247; {{${G}}} — the two amounts of flour `
          + `the wrong way round. Jo's {{${G}}} g is {{${G}}} &#247; {{${ONE}}} = {{${ANS}}} people's worth.`,
      },
      {
        answer_template: `{{${ONE}}}`,
        misconception: 'stopped_at_an_intermediate',
        response: `{{${ONE}}} is ONE person's flour in grams — the right thing to find first. {{${G}}} g feeds `
          + `{{${G}}} &#247; {{${ONE}}} = {{${ANS}}} people.`,
      },
      {
        answer_template: r2(`${G}/${N}`),
        response: `${r2(`${G}/${N}`)} shares Jo's {{${G}}} g between the recipe's {{${N}}} people. But the `
          + `people are what you are finding: one person needs {{${ONE}}} g, so {{${G}}} g feeds {{${ANS}}}.`,
      },
    ],
  },
]

async function main() {
  const out = 'scripts/_draft-proportion-reverse.json'
  writeFileSync(out, JSON.stringify(QUESTIONS, null, 2))
  console.log(`wrote ${QUESTIONS.length} question to ${out}`)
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

main().catch(e => { console.error(e); process.exit(1) })
