import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The reverse percentage investigation's checks (data/investigations/
// reversePercentage.ts). The bank had two published reverse_percentage
// questions, so three are drafted here, one per section that had none:
//
//   A  section 1 — a sale, then the same percentage put back on (forward, so
//      it is tagged percentage_change, where it also maps to section 4)
//   B  section 3 — the price before a rise, with a trap for each misreading
//   C  section 4 — the price before a rise AND a fall (Higher)
//
// And the two published questions get their traps brought up to the review
// lessons (approved 2026-12-06): every response opens with the value it
// catches, and the misreadings they missed get a trap each. Only `traps`
// changes, and only if the row's traps are still the ones this was written
// against — anything else means the row has been edited since.
//
// Same rules as the other draft scripts: verify with the harness first, and
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-reverse-percentage.ts                  write JSON only
//   npx tsx scripts/draft-reverse-percentage.ts --insert         also insert A–C as drafts
//   npx tsx scripts/draft-reverse-percentage.ts --update-traps   also replace the two rows' traps
//   npx tsx scripts/draft-reverse-percentage.ts --update-sofa    also replace C's explanation, if
//                                                                the row is untouched since insert
// ─────────────────────────────────────────────────────────────────────────────

/** Money in a template: an expression rounded to the penny, shown with pence when it has any. */
const M = (e: string) => `{{round(${e}, 2) % 1 ? round(${e}, 2).toFixed(2) : round(${e}, 2)}}`
/** A trap's answer: the same expression, rounded to the penny. */
const A = (e: string) => `{{round(${e}, 2)}}`
/** A multiplier written as a decimal: 1 + p/100 → 1.15. */
const D = (e: string) => `{{round(${e}, 4)}}`

type Trap = { answer_template: string; response: string; misconception?: string }
/** A trap whose response opens with its own value, as money. */
const trap = (e: string, rest: string, misconception?: string): Trap => ({
  answer_template: A(e),
  response: `£${M(e)} ${rest}`,
  ...(misconception ? { misconception } : {}),
})

// ─── A: a sale, then the same percentage back on ─────────────────────────────
// a is a multiple of 20 and p of 5, so every amount is exact to the penny:
// what comes off and what goes back on, a × p × (100 ∓ p) / 10000, are whole pence.
const a = 'a'
const p = 'p'
const SALE = `(${a}*(100-${p})/100)`
const OFF = `(${a}*${p}/100)`
const BACK_ON = `(${SALE}*${p}/100)`
const NOW = `(${SALE}*(100+${p})/100)`

const QA = {
  id: 'e46897e7-f5c7-4b64-b7bf-a5a20df538ba',
  skill_ids: ['percentage_change'],
  kind: 'mastery',
  is_published: false,
  parameters: {
    a: { type: 'integer', min: 80, max: 400, constraints: [{ type: 'multiple_of', target: 20, target_type: 'value' }] },
    p: { type: 'integer', min: 10, max: 40, constraints: [{ type: 'multiple_of', target: 5, target_type: 'value' }] },
  },
  requires_simplest: false,
  difficulty: 3,
  calculator: 'non_calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: '<p>A bike costs <strong>£{{a}}</strong>.</p>'
    + '<p>In a sale, its price is reduced by <strong>{{p}}%</strong>.</p>'
    + '<p>After the sale, the shop increases the sale price by <strong>{{p}}%</strong>.</p>'
    + '<p>How much does the bike cost now?</p>',
  answer_template: A(NOW),
  explanation: `Down {{p}}%: {{p}}% of £{{a}} is £${M(OFF)}, so the sale price is £${M(SALE)}.<br>`
    + `Up {{p}}%: this time it is {{p}}% of £${M(SALE)}, which is £${M(BACK_ON)}.<br>`
    + `£${M(SALE)} + £${M(BACK_ON)} = <strong>£${M(NOW)}</strong>.<br>`
    + `It does not get back to £{{a}}: the {{p}}% put back on is a percentage of the sale price, which is `
    + 'smaller than the price it came off.',
  traps: [
    trap(a, `is where the bike started — as if putting {{p}}% back on undoes taking {{p}}% off. It does not: `
      + `the {{p}}% put back on is {{p}}% of the sale price, which is smaller than £{{a}}, so less goes back on `
      + 'than came off.', 'percentage_from_the_wrong_base'),
    trap(SALE, 'is the sale price, which is the right first step. After the sale, {{p}}% of it goes back on.',
      'omitted_a_final_step'),
    trap(BACK_ON, 'is the amount put back on after the sale — the increase on its own, not what the bike costs now.',
      'change_found_but_not_applied'),
    trap(`(${a}*(100+${p})/100)`, `is {{p}}% added on to the ORIGINAL price, £{{a}}. The sale came first, so the `
      + 'increase is on the sale price.', 'answered_a_different_quantity'),
    trap(`(${a}-${NOW})`, `is how much LESS the bike costs now than it did at the start — the question asks for `
      + 'what it costs now.', 'answered_a_different_quantity'),
  ],
}

// ─── B: the price before a rise ──────────────────────────────────────────────
// The price before is 20m, and p is a multiple of 5, so the price after is a
// whole number of pounds.
const OLD = '(20*m)'
const NEW = `(20*m*(100+p)/100)`

const QB = {
  id: 'e04a7bbd-fc07-46ef-a4e4-5136aa7f07b6',
  skill_ids: ['reverse_percentage'],
  kind: 'mastery',
  is_published: false,
  parameters: {
    // Never 5: a price before of £100 lets taking £p off land on the answer.
    m: { type: 'integer', min: 4, max: 30, constraints: [{ type: 'neq', target: 5, target_type: 'value' }] },
    p: { type: 'integer', min: 5, max: 40, constraints: [{ type: 'multiple_of', target: 5, target_type: 'value' }] },
  },
  requires_simplest: false,
  difficulty: 3,
  calculator: 'calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: '<p>The price of a train season ticket goes up by <strong>{{p}}%</strong>.</p>'
    + `<p>It now costs <strong>£${M(NEW)}</strong>.</p>`
    + '<p>Work out the price of the season ticket before the increase.</p>',
  answer_template: `{{${OLD}}}`,
  explanation: `After a {{p}}% increase, £${M(NEW)} is 100% + {{p}}% = {{100+p}}% of the price before.<br>`
    + `1% = £${M(NEW)} ÷ {{100+p}} = £${M(`${OLD}/100`)}<br>`
    + `100% = £${M(`${OLD}/100`)} × 100 = <strong>£{{${OLD}}}</strong><br>`
    + `In one step: £${M(NEW)} ÷ ${D('1+p/100')} = £{{${OLD}}}.<br>`
    + `Check: £{{${OLD}}} × ${D('1+p/100')} = £${M(NEW)} ✓`,
  traps: [
    trap(`(${NEW}*(100-p)/100)`, `takes {{p}}% of the NEW price off. But the {{p}}% was {{p}}% of the price `
      + `before, which is less than £${M(NEW)} — so {{p}}% of £${M(NEW)} takes off too much.`,
      'percentage_from_the_wrong_base'),
    trap(`(${NEW}/((100-p)/100))`, `divides by ${D('1-p/100')}, the multiplier for a {{p}}% DECREASE. The price `
      + 'went up, so that takes it further up, not back.'),
    trap(`(${NEW}/p)`, `divides by {{p}}, the percentage itself. {{p}}% is not a multiplier: the price after is `
      + '{{100+p}}% of the price before.'),
    trap(`(${NEW}*100/p)`, `treats £${M(NEW)} as {{p}}% of the price before. It is the whole new price — `
      + 'the price before AND the increase.', 'part_used_as_whole'),
    trap(`(${NEW}*(100+p)/100)`, `adds another {{p}}% on, which goes forwards from the new price. The question `
      + 'goes backwards, to the price before.', 'multiplied_instead_of_divided'),
    trap(`(${NEW}-${OLD})`, 'is the increase — how much the price went up by, not the price before it.',
      'answered_a_different_quantity'),
    trap(`(${NEW}-p)`, `takes £{{p}} off, as if {{p}}% were {{p}} pounds.`, 'percent_treated_as_absolute'),
  ],
}

// ─── C: the price before a rise and then a fall (Higher) ─────────────────────
// Pairs [rise, fall] chosen so the two never cancel (no 25 then 20): an
// answer equal to the price given would let "they cancel" score. The price
// before is a multiple of 100, so the price after is exact to the penny.
const PAIRS = [[20, 10], [10, 20], [25, 10], [30, 20], [50, 20], [40, 25], [20, 25], [10, 25]]
const RISE = `[${PAIRS.map(x => x[0]).join(',')}][k]`
const FALL = `[${PAIRS.map(x => x[1]).join(',')}][k]`
const ORIG = '(100*n)'
const AFTER = `(100*n*(100+${RISE})*(100-${FALL})/10000)`
const MID = `(100*n*(100+${RISE})/100)`

const QC = {
  id: 'b0cea533-4483-4f15-9e89-c975db615673',
  skill_ids: ['reverse_percentage'],
  kind: 'mastery',
  is_published: false,
  parameters: {
    k: { type: 'integer', min: 0, max: PAIRS.length - 1 },
    n: { type: 'integer', min: 3, max: 12 },
  },
  requires_simplest: false,
  difficulty: 4,
  calculator: 'calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
  question_template: `<p>The price of a sofa is increased by <strong>{{${RISE}}}%</strong>.</p>`
    + `<p>Later, the new price is reduced by <strong>{{${FALL}}}%</strong>.</p>`
    + `<p>The sofa now costs <strong>£${M(AFTER)}</strong>.</p>`
    + '<p>Work out the price of the sofa before the increase.</p>',
  answer_template: `{{${ORIG}}}`,
  // One change at a time, the last one first (the reviewer, 2026-12-06): the
  // combined multiplier is a side note at the end, not the method.
  explanation: 'Undo the changes one at a time, starting with the last one.<br>'
    + `The reduction multiplied the price by ${D(`1-${FALL}/100`)}, so before it the sofa cost `
    + `£${M(AFTER)} ÷ ${D(`1-${FALL}/100`)} = £${M(MID)}.<br>`
    + `The increase multiplied the price by ${D(`1+${RISE}/100`)}, so before it the sofa cost `
    + `£${M(MID)} ÷ ${D(`1+${RISE}/100`)} = <strong>£{{${ORIG}}}</strong>.<br>`
    + `Check: £{{${ORIG}}} × ${D(`1+${RISE}/100`)} = £${M(MID)}, and £${M(MID)} × ${D(`1-${FALL}/100`)} = £${M(AFTER)} ✓<br>`
    + `With a calculator, the two divisions can also be done as one: £${M(AFTER)} ÷ `
    + `(${D(`1+${RISE}/100`)} × ${D(`1-${FALL}/100`)}) = £${M(AFTER)} ÷ ${D(`(1+${RISE}/100)*(1-${FALL}/100)`)}.`,
  traps: [
    trap(`(${AFTER}/(1+(${RISE}-${FALL})/100))`, `treats the two changes as one change of {{${RISE}}}% − {{${FALL}}}%. `
      + `But the {{${FALL}}}% came off the price AFTER the increase, which is bigger than the price before — so `
      + 'the two percentages are of different amounts, and cannot be added.', 'percentage_from_the_wrong_base'),
    trap(`(${AFTER}*(100+${FALL})/100*(100-${RISE})/100)`, `puts {{${FALL}}}% back on and then takes {{${RISE}}}% off. `
      + 'Each of those is a percentage of the wrong amount: the changes were percentages of the prices before '
      + 'them, not of the prices after.', 'percentage_from_the_wrong_base'),
    trap(`(${AFTER}/(1-${FALL}/100))`, `undoes the reduction, which takes you back to the price after the `
      + 'increase. The increase still has to be undone.', 'omitted_a_final_step'),
    trap(`(${AFTER}/(1+${RISE}/100))`, `undoes the increase but not the reduction. Both changes happened, so both `
      + 'have to be undone.', 'omitted_a_final_step'),
    trap(`(${AFTER}*(1+${RISE}/100)*(1-${FALL}/100))`, `applies both changes again, which goes forwards from the `
      + 'price now. The question goes backwards, to the price before both.', 'multiplied_instead_of_divided'),
  ],
}

// ─── The two published questions: their traps, brought up to the lessons ─────

/** df3e167c — a coat in a sale, the original price. No trap for £p added back on: at m = 5 it is the answer. */
const PCT = '[10,20,25,30,40][i]'
const S = `(20*m*(100-${PCT})/100)`
const COAT_TRAPS: Trap[] = [
  trap(`(${S}*(100+${PCT})/100)`, `adds {{${PCT}}}% of the SALE price back on. But the {{${PCT}}}% came off the `
    + `ORIGINAL price, which is bigger than £${M(S)} — so {{${PCT}}}% of the sale price is less than the amount `
    + 'that was taken off.', 'percentage_from_the_wrong_base'),
  trap(`(${S}*(100-${PCT})/100)`, `takes {{${PCT}}}% off again — but £${M(S)} is already the reduced price. `
    + 'The question goes backwards, to the price before the sale.', 'multiplied_instead_of_divided'),
  trap(`(${S}*100/${PCT})`, `treats £${M(S)} as the {{${PCT}}}% taken off. It is what is LEFT after the cut: `
    + `{{100-${PCT}}}% of the original.`, 'part_used_as_whole'),
  trap(`(${S}/(1+${PCT}/100))`, `divides by ${D(`1+${PCT}/100`)}, the multiplier for a {{${PCT}}}% INCREASE. The `
    + 'price went down in the sale, so that takes it further down, not back.'),
  trap(`(${S}/${PCT})`, `divides by {{${PCT}}}, the percentage itself. {{${PCT}}}% is not a multiplier: the sale `
    + `price is {{100-${PCT}}}% of the original.`),
]

/**
 * 4481278a — the price before a b% increase, any price c. No trap for c
 * treated as b% of the price — at b = 50 it renders the same as dividing by the
 * decrease multiplier — and none for £b taken off, which is the answer's
 * neighbour at c = 100. The parameters are the reviewer's to change.
 */
const PRICE_TRAPS: Trap[] = [
  trap('(c - c * b / 100)', 'takes {{b}}% of the NEW price off. But the {{b}}% was {{b}}% of the original price, '
    + 'which is less than £{{c}} — so {{b}}% of £{{c}} takes off too much.', 'percentage_from_the_wrong_base'),
  // The reviewer's tag, kept.
  trap('(c + c * b / 100)', 'adds another {{b}}% on, which goes forwards from the new price. The question goes '
    + 'backwards, to the original.', 'added_instead_of_operating'),
  trap('(c / (1 - b / 100))', `divides by ${D('1-b/100')}, the multiplier for a {{b}}% DECREASE. The price went `
    + 'up, so that takes it further up, not back.'),
  trap('(c / b)', 'divides by {{b}}, the percentage itself. {{b}}% is not a multiplier: the new price is '
    + '{{100+b}}% of the original.'),
]

/** The traps each row had when this was written: anything else and the row is left alone. */
const WAS: Record<string, number> = {
  'df3e167c-8d4a-4d1e-a492-1365a2b34a63': 2,
  '4481278a-14a9-479b-892b-703af0d87e97': 2,
}
const NEW_TRAPS: Record<string, Trap[]> = {
  'df3e167c-8d4a-4d1e-a492-1365a2b34a63': COAT_TRAPS,
  '4481278a-14a9-479b-892b-703af0d87e97': PRICE_TRAPS,
}

async function main() {
  const out = 'scripts/_draft-reverse-percentage.json'
  writeFileSync(out, JSON.stringify([QA, QB, QC], null, 2))
  console.log(`wrote 3 questions to ${out}`)
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  // The two published rows with their new traps, for the harness to check
  // before anything is written.
  const { data: rows, error } = await supabase.from('questions').select('*').in('id', Object.keys(NEW_TRAPS))
  if (error) throw error
  const updated = rows!.map(r => ({ ...r, traps: NEW_TRAPS[r.id] }))
  writeFileSync('scripts/_retrap-reverse-percentage.json', JSON.stringify(updated, null, 2))
  console.log(`wrote ${updated.length} rows with their new traps to scripts/_retrap-reverse-percentage.json`)

  if (process.argv.includes('--insert')) {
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

  if (process.argv.includes('--update-traps')) {
    for (const r of rows!) {
      if ((r.traps ?? []).length !== WAS[r.id]) {
        console.log(`  SKIPPED ${r.id} — its traps have changed since this was written. Not touching it.`)
        continue
      }
      const { error: upErr } = await supabase.from('questions').update({ traps: NEW_TRAPS[r.id] }).eq('id', r.id)
      if (upErr) throw upErr
      console.log(`  ${r.id}: traps ${WAS[r.id]} → ${NEW_TRAPS[r.id].length} (nothing else changed)`)
    }
  }

  // C's explanation, rewritten to undo one change at a time. Only the
  // explanation, and only if nobody has edited the row since it was inserted.
  if (process.argv.includes('--update-sofa')) {
    const { data: r, error: readErr } = await supabase
      .from('questions').select('id, is_published, created_at, updated_at').eq('id', QC.id).single()
    if (readErr) throw readErr
    if (r.is_published || r.updated_at !== r.created_at) {
      console.log(`  SKIPPED ${QC.id} — edited or published since it was inserted. Not touching it.`)
    } else {
      const { error: upErr } = await supabase.from('questions').update({ explanation: QC.explanation })
        .eq('id', QC.id).eq('updated_at', r.updated_at)
      if (upErr) throw upErr
      console.log(`  ${QC.id}: explanation replaced (nothing else changed)`)
    }
  }
}

main().catch(e => { console.error(e); process.exit(1) })
