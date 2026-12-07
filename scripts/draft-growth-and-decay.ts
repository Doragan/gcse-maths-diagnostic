import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The growth and decay investigation's checks (data/investigations/
// growthAndDecay.ts). The bank's single-part questions on the skill are both
// d4 powers (5336bd5e, d4f45fda), which suit section 3; the rest are
// multi-part or synthesis, which a section check cannot be. So three are
// drafted here, one per section that had none:
//
//   A  section 1 — compound interest for two years, a year at a time
//   B  section 2 — a value falling for two years, a year at a time
//   C  section 4 — the first whole year a falling value is below a target
//
// Multipliers throughout, as the investigation (user, 2026-12-07). Every trap
// response opens with the value it catches.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-growth-and-decay.ts            write JSON only
//   npx tsx scripts/draft-growth-and-decay.ts --insert   also insert A–C as drafts
// ─────────────────────────────────────────────────────────────────────────────

/** Money in a template: an expression rounded to the penny, shown with pence when it has any. */
const M = (e: string) => `{{round(${e}, 2) % 1 ? round(${e}, 2).toFixed(2) : round(${e}, 2)}}`
/** A trap's answer: the same expression, rounded to the penny. */
const A = (e: string) => `{{round(${e}, 2)}}`
/** A multiplier written as a decimal: 1 + r/100 → 1.05. */
const D = (e: string) => `{{round(${e}, 4)}}`

type Trap = { answer_template: string; response: string; misconception?: string }
/** A trap whose response opens with its own value, as money. */
const trap = (e: string, rest: string, misconception?: string): Trap => ({
  answer_template: A(e),
  response: `£${M(e)} ${rest}`,
  ...(misconception ? { misconception } : {}),
})

// ─── A: compound interest for two years ──────────────────────────────────────
// P = 100a, so P × (1 + r/100)² = a(100 + r)²/100 stops at the penny.
const P = '(100*a)'
const UP = '(1+r/100)'
const Y1 = `(${P}*${UP})`
const Y2 = `(${P}*${UP}*${UP})`

const QA = {
  id: '5633972e-7719-45b3-aa33-ef3056ad2068',
  skill_ids: ['growth_and_decay'],
  kind: 'mastery',
  is_published: false,
  parameters: {
    a: { type: 'integer', min: 10, max: 60 },
    r: { type: 'integer', min: 2, max: 12 },
  },
  requires_simplest: false,
  difficulty: 3,
  calculator: 'calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: `<p><strong>£{{${P}}}</strong> is invested in a savings account paying `
    + '<strong>{{r}}%</strong> compound interest per year.</p>'
    + '<p>Work out the value of the investment after <strong>2 years</strong>.</p>',
  answer_template: A(Y2),
  explanation: `Adding {{r}}% keeps all of the money and adds {{r}}% more: 100% + {{r}}% = {{100+r}}%, so each `
    + `year multiplies it by ${D(UP)}.<br>`
    + `Year 1: £{{${P}}} × ${D(UP)} = £${M(Y1)}<br>`
    + `Year 2: £${M(Y1)} × ${D(UP)} = <strong>£${M(Y2)}</strong><br>`
    + `The second year's interest, £${M(`${Y2}-${Y1}`)}, is more than the first year's, £${M(`${Y1}-${P}`)}, `
    + `because it is {{r}}% of £${M(Y1)}, not of £{{${P}}}.<br>`
    + `In one line: £{{${P}}} × ${D(UP)}<sup>2</sup> = £${M(Y2)}.`,
  traps: [
    trap(`(${P}*(1+2*r/100))`, `adds {{r}}% of £{{${P}}} in each year — simple interest, the same as {{2*r}}% `
      + `added once. But in the second year the {{r}}% is of £${M(Y1)}, which is more than £{{${P}}}.`,
      'simple_instead_of_compound'),
    trap(`(${Y2}-${P})`, `is the interest earned over the 2 years on its own. The question asks for the value of `
      + 'the investment, which is the money put in AND the interest.', 'change_found_but_not_applied'),
    trap(Y1, 'is the value after 1 year. There is a second year of interest still to add.',
      'stopped_one_step_early'),
    trap(`(${P}*2*${UP})`, `multiplies by ${D(UP)} + ${D(UP)} — the multipliers added. Two years is × ${D(UP)} `
      + `twice, one after the other: × ${D(UP)}<sup>2</sup>.`, 'power_confused_with_multiply'),
    trap(`(${P}+2*r)`, 'adds £{{r}} each year, as if {{r}}% were {{r}} pounds.', 'percent_treated_as_absolute'),
  ],
}

// ─── B: a value falling for two years ────────────────────────────────────────
// P = 1000a and r a multiple of 5, so P × (1 − r/100)² stops at the penny.
const C = '(1000*a)'
const DOWN = '(1-r/100)'
const C1 = `(${C}*${DOWN})`
const C2 = `(${C}*${DOWN}*${DOWN})`

const QB = {
  id: 'db65cf20-fe60-4953-8839-6dff53c7f059',
  skill_ids: ['growth_and_decay'],
  kind: 'mastery',
  is_published: false,
  parameters: {
    a: { type: 'integer', min: 6, max: 20 },
    // Never 50: there the part lost and the part kept are the same multiplier.
    r: { type: 'integer', min: 10, max: 30, constraints: [{ type: 'multiple_of', target: 5, target_type: 'value' }] },
  },
  requires_simplest: false,
  difficulty: 3,
  calculator: 'calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: `<p>A car is worth <strong>£{{${C}}}</strong>.</p>`
    + '<p>Its value falls by <strong>{{r}}%</strong> each year.</p>'
    + '<p>Work out the value of the car after <strong>2 years</strong>.</p>',
  answer_template: A(C2),
  explanation: `Losing {{r}}% keeps 100% − {{r}}% = {{100-r}}% of the value, so each year multiplies it by `
    + `${D(DOWN)}.<br>`
    + `Year 1: £{{${C}}} × ${D(DOWN)} = £${M(C1)}<br>`
    + `Year 2: £${M(C1)} × ${D(DOWN)} = <strong>£${M(C2)}</strong><br>`
    + `The second year's loss, £${M(`${C1}-${C2}`)}, is less than the first year's, £${M(`${C}-${C1}`)}, `
    + `because it is {{r}}% of £${M(C1)}, not of £{{${C}}}.<br>`
    + `In one line: £{{${C}}} × ${D(DOWN)}<sup>2</sup> = £${M(C2)}.`,
  traps: [
    trap(`(${C}*(r/100)*(r/100))`, `multiplies by ${D('r/100')} each year — but ${D('r/100')} is the {{r}}% that is `
      + `LOST. What is left each year is {{100-r}}%, so the multiplier is ${D(DOWN)}.`,
      'change_found_but_not_applied'),
    trap(`(${C}*(1-2*r/100))`, `takes {{r}}% of £{{${C}}} off in each year — the same amount twice. But in the `
      + `second year the {{r}}% is of £${M(C1)}, which is less than £{{${C}}}.`, 'simple_instead_of_compound'),
    trap(`(${C}-${C2})`, 'is how much value the car has LOST over the 2 years. The question asks what it is '
      + 'worth now.', 'answered_a_different_quantity'),
    trap(C1, 'is the value after 1 year. There is a second year of losing value still to work out.',
      'stopped_one_step_early'),
    trap(`(${C}*${UP}*${UP})`, `multiplies by ${D(UP)}, which makes the car worth MORE each year. Its value falls, `
      + `so the multiplier is ${D(DOWN)}.`, 'sign_error'),
  ],
}

// ─── C: the first whole year below a target ──────────────────────────────────
// Scenarios rather than free numbers, each chosen so the answer, the year before
// it, simple depreciation's year and the years until the machine has LOST £T
// are four different numbers — and the value in the year before, and the year
// of, is never within 2% of the target, where it would read as a rounding slip.
const SETS = [
  // [start, rate, target, first year below, simple's year, years to lose T]
  [8000, 12, 3000, 8, 6, 4],
  [12000, 15, 4000, 7, 5, 3],
  [15000, 12, 5000, 9, 6, 4],
  [18000, 20, 4000, 7, 4, 2],
  [20000, 15, 6000, 8, 5, 3],
  [24000, 15, 8000, 7, 5, 3],
  [18000, 25, 5000, 5, 3, 2],
  [30000, 15, 10000, 7, 5, 3],
] as const
const pick = (k: number) => `[${SETS.map(s => s[k]).join(',')}][s]`
const shown = (k: number) => `[${SETS.map(s => `'${s[k].toLocaleString('en-GB')}'`).join(',')}][s]`
const START = pick(0)
const RATE = pick(1)
const FIRST = pick(3)
const KEEP = `(1-${RATE}/100)`

const QC = {
  id: '5403a1b9-5cb7-4b91-a7ef-5b00bc120667',
  skill_ids: ['growth_and_decay'],
  kind: 'mastery',
  is_published: false,
  parameters: {
    s: { type: 'integer', min: 0, max: SETS.length - 1 },
  },
  requires_simplest: false,
  difficulty: 4,
  calculator: 'calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: `<p>A machine is bought for <strong>£{{${shown(0)}}}</strong>.</p>`
    + `<p>Its value falls by <strong>{{${RATE}}}%</strong> each year.</p>`
    + `<p>After how many whole years will the machine first be worth less than <strong>£{{${shown(2)}}}</strong>?</p>`,
  answer_template: `{{${FIRST}}}`,
  explanation: `Each year multiplies the value by ${D(KEEP)}, so after n years it is £{{${shown(0)}}} × `
    + `${D(KEEP)}<sup>n</sup>. Try numbers of years until it drops below £{{${shown(2)}}}:<br>`
    + `After {{${FIRST}-1}} years: £{{${shown(0)}}} × ${D(KEEP)}<sup>{{${FIRST}-1}}</sup> = `
    + `£${M(`${START}*Math.pow(${KEEP},${FIRST}-1)`)} — still more than £{{${shown(2)}}}.<br>`
    + `After {{${FIRST}}} years: £{{${shown(0)}}} × ${D(KEEP)}<sup>{{${FIRST}}}</sup> = `
    + `£${M(`${START}*Math.pow(${KEEP},${FIRST})`)} — less than £{{${shown(2)}}}.<br>`
    + `So it is first worth less than £{{${shown(2)}}} after <strong>{{${FIRST}}} years</strong>. Showing the `
    + 'value in both years is what earns the marks.',
  traps: [
    {
      answer_template: `{{${FIRST}-1}}`,
      response: `{{${FIRST}-1}} years is the last year the machine is still worth MORE than £{{${shown(2)}}}: `
        + `£${M(`${START}*Math.pow(${KEEP},${FIRST}-1)`)}. The question asks for the first year it is worth less.`,
      misconception: 'stopped_one_step_early',
    },
    {
      answer_template: `{{${pick(4)}}}`,
      response: `{{${pick(4)}}} years is when taking the same £{{(${START}*${RATE}/100).toLocaleString('en-GB')}} `
        + `off every year would get below £{{${shown(2)}}}. But each year's {{${RATE}}}% is of the value that `
        + 'year, which keeps shrinking, so it takes longer.',
      misconception: 'simple_instead_of_compound',
    },
    {
      answer_template: `{{${pick(5)}}}`,
      response: `{{${pick(5)}}} years is when the machine has LOST £{{${shown(2)}}} of its value. The question asks `
        + `when it is WORTH less than £{{${shown(2)}}}.`,
      misconception: 'answered_a_different_quantity',
    },
  ],
}

async function main() {
  const out = 'scripts/_draft-growth-and-decay.json'
  writeFileSync(out, JSON.stringify([QA, QB, QC], null, 2))
  console.log(`wrote 3 questions to ${out}`)

  if (process.argv.includes('--insert')) {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
    for (const q of [QA, QB, QC]) {
      if (q.is_published !== false) throw new Error('refusing to write a published question')
      const { data: existing, error: readErr } = await supabase
        .from('questions').select('id, is_published').eq('id', q.id).maybeSingle()
      if (readErr) throw readErr
      if (existing) {
        console.log(`  SKIPPED ${q.id} — row already exists${existing.is_published ? ' and is PUBLISHED' : ''}. Not overwriting it.`)
        continue
      }
      const { error: insErr } = await supabase.from('questions').insert(q)
      if (insErr) throw insErr
      console.log(`  inserted ${q.id}  d${q.difficulty}  [${q.skill_ids.join(',')}]  DRAFT`)
    }
    console.log('\nUnpublished. Publishing is yours.')
  }
}

main().catch(e => { console.error(e); process.exit(1) })
