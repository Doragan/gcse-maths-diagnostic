import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The Adding and Subtracting Fractions lesson's section checks
// (data/investigations/addingFractions.ts). The bank had only two mastery
// questions on the skill, both d3 with unrelated denominators, so four are
// drafted here, worded as the printed papers word them ("Work out … Give your
// answer in its simplest form"):
//
//   A  section 1 — the same denominators, added (d1)
//   B  section 2 — one denominator a multiple of the other, taken away, in its
//      simplest form (d2)
//   C  section 2 — unrelated denominators, added (d3)
//   D  section 3 — the fraction left when two fractions of a whole are taken
//      away (d3)
//
// Every number is worked out here, per value set, and goes into the template
// as a list picked by the parameter s (as scripts/draft-nth-term.ts does).
// Every set is checked below: no trap is equal to the answer or to another
// trap, the answer is in its lowest terms, and each response opens with the
// trap's own value.
//
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-adding-fractions.ts            write JSON only
//   npx tsx scripts/draft-adding-fractions.ts --insert   also insert A–D as drafts (any that exist are skipped)
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['adding_and_subtracting_fractions'],
  kind: 'mastery',
  is_published: false,
  calculator: 'non_calc',
  // 'fraction' breaks a DB check constraint on question_type; the answer type carries it.
  question_type: 'numeric',
  answer_type: 'fraction',
  tolerance: null,
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b))
const lcm = (a: number, b: number) => (a * b) / gcd(a, b)
/** A fraction as the grader reads one: "5/6". */
const written = ([n, d]: readonly [number, number]) => `${n}/${d}`
/** The same fraction in its lowest terms, for comparing. */
const lowest = ([n, d]: readonly [number, number]) => { const g = gcd(n, d); return `${n / g}/${d / g}` }

type Frac = readonly [number, number]
const sets = (all: readonly unknown[]) => ({ s: { type: 'integer', min: 0, max: all.length - 1 } })

/** A list picked by s, inside an expression. */
const arr = (values: readonly (number | string)[]) =>
  `[${values.map(v => (typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "\\'")}'`)).join(',')}][s]`
/** One value per set: `{{[…][s]}}`. */
const pick = (values: readonly (number | string)[]) => `{{${arr(values)}}}`
/** A stacked fraction per set. */
const frac = (fs: readonly Frac[]) => `{{frac(${arr(fs.map(f => f[0]))}, ${arr(fs.map(f => f[1]))})}}`

type Trap = { value: Frac; misconception: string | null; response: string }

/**
 * Refuse a set whose traps equal the answer or each other (as values, since
 * the grader compares fractions by value), or whose answer is not in its
 * lowest terms.
 */
function assertSets(name: string, answers: readonly Frac[], traps: readonly (readonly Frac[])[]) {
  answers.forEach((answer, k) => {
    const where = `${name} set ${k}`
    if (lowest(answer) !== written(answer)) throw new Error(`${where}: ${written(answer)} is not in its lowest terms`)
    const values = traps.map(t => lowest(t[k]))
    if (new Set(values).size !== values.length) throw new Error(`${where}: two traps are the same: ${values}`)
    if (values.includes(lowest(answer))) throw new Error(`${where}: a trap is the answer`)
  })
}

/**
 * A trap row: the value per set, and a response that opens with that value
 * drawn as a fraction. `rest` is the same words for every set, with its own
 * per-set fractions already in.
 */
function trapRow(values: readonly Frac[], misconception: string | null, rest: string) {
  return {
    answer_template: pick(values.map(written)),
    ...(misconception ? { misconception } : {}),
    response: `${frac(values)} ${rest}`,
  }
}

/** What a piece is called: "sixths", "twelfths". */
const pieces = (d: number) => ({ 2: 'halves', 3: 'thirds', 4: 'quarters', 5: 'fifths', 6: 'sixths', 8: 'eighths', 9: 'ninths', 10: 'tenths', 12: 'twelfths' } as Record<number, string>)[d]
  ?? (() => { throw new Error(`no word for ${d}ths`) })()

const display = (body: string) => `<p style="font-size:20px;text-align:center">${body}</p>`

// ─── A: the same denominators, added ─────────────────────────────────────────
// [first top, second top, the denominator]. The sum is under the denominator
// and already in its lowest terms, and so is each fraction given.
const SA = [[2, 5, 11], [2, 5, 9], [1, 4, 7], [3, 2, 13], [5, 6, 13], [5, 3, 11]] as const
const A_ANS: Frac[] = SA.map(([a, b, n]) => [a + b, n])
const A_BOTH: Frac[] = SA.map(([a, b, n]) => [a + b, 2 * n])
const A_TIMES: Frac[] = SA.map(([a, b, n]) => [a * b, n * n])
assertSets('A', A_ANS, [A_BOTH, A_TIMES])
const aFirst = frac(SA.map(([a, , n]) => [a, n]))
const aSecond = frac(SA.map(([, b, n]) => [b, n]))

const QA = {
  ...base,
  id: '24e35ac8-83dd-4f8c-8a5e-30b83a0639a9',
  parameters: sets(SA),
  difficulty: 1,
  requires_simplest: false,
  question_template: `<p>Work out</p>${display(`${aFirst} + ${aSecond}`)}`,
  answer_template: pick(A_ANS.map(written)),
  explanation: `Both fractions are cut into the same size of piece: the bottom number says how big each piece is.<br>`
    + `So count the pieces: ${pick(SA.map(([a]) => a))} + ${pick(SA.map(([, b]) => b))} = ${pick(SA.map(([a, b]) => a + b))}, and the bottom stays the same.<br>`
    + `${aFirst} + ${aSecond} = <strong>${frac(A_ANS)}</strong>`,
  traps: [
    trapRow(A_BOTH, 'fraction_operation_confused', `is what you get by adding the bottoms as well as the tops. The bottom says what size the pieces are, `
      + `and adding two lots of the same piece does not change its size.`),
    trapRow(A_TIMES, 'fraction_operation_confused', 'is what you get by multiplying the two fractions. The question adds them.'),
  ],
}

// ─── B: one denominator a multiple of the other, taken away ──────────────────
// [first top, first bottom, second top, second bottom]. The second bottom goes
// into the first, and the answer always simplifies.
const SB = [[5, 6, 1, 3], [11, 12, 1, 4], [5, 6, 1, 2], [7, 12, 1, 3], [11, 12, 1, 6], [7, 10, 1, 5]] as const
const B_SAME: Frac[] = SB.map(([a, b, c, d]) => [(a * 1) - c * (b / d), b])
const B_ANS: Frac[] = B_SAME.map(f => { const g = gcd(f[0], f[1]); return [f[0] / g, f[1] / g] })
const B_BOTH: Frac[] = SB.map(([a, b, c, d]) => [a - c, b - d])
const B_TOP: Frac[] = SB.map(([a, b, c]) => [a - c, b])
assertSets('B', B_ANS, [B_BOTH, B_TOP])
const bFirst = frac(SB.map(([a, b]) => [a, b]))
const bSecond = frac(SB.map(([, , c, d]) => [c, d]))
const bSecondAs = frac(SB.map(([a, b, c, d]) => [c * (b / d), b]))

const QB = {
  ...base,
  id: 'f48bc2c2-32e6-4529-855f-b0d82d9851b4',
  parameters: sets(SB),
  difficulty: 2,
  requires_simplest: true,
  question_template: `<p>Work out</p>${display(`${bFirst} − ${bSecond}`)}<p>Give your answer in its simplest form.</p>`,
  answer_template: pick(B_ANS.map(written)),
  explanation: `${pick(SB.map(([, b, , d]) => d))} goes into ${pick(SB.map(([, b]) => b))}, so change ${bSecond} into ${pick(SB.map(([, b]) => pieces(b)))}. `
    + `Multiply its top and its bottom by ${pick(SB.map(([, b, , d]) => b / d))}: ${bSecond} = ${bSecondAs}.<br>`
    + `${bFirst} − ${bSecondAs} = ${frac(B_SAME)}<br>`
    + `${frac(B_SAME)} = <strong>${frac(B_ANS)}</strong> in its simplest form.`,
  traps: [
    trapRow(B_BOTH, 'fraction_operation_confused', `is what you get by taking away the tops and taking away the bottoms. It is more than the ${bFirst} `
      + `you started with, so it can't be right. The pieces are different sizes, and they can't be taken away until they are the same size.`),
    trapRow(B_TOP, 'fraction_operation_confused', `is what you get if ${bSecond} is changed to ${pick(SB.map(([, b]) => pieces(b)))} on the bottom only. `
      + `Multiply its top by the same number as its bottom.`),
  ],
}

// ─── C: unrelated denominators, added ────────────────────────────────────────
// [first top, first bottom, second top, second bottom]. The bottoms share no
// factor, the sum is under 1 and already in its lowest terms.
const SC = [[2, 3, 1, 5], [1, 4, 2, 7], [3, 5, 1, 4], [1, 6, 2, 5], [2, 7, 1, 3], [3, 8, 1, 3]] as const
const C_ANS: Frac[] = SC.map(([a, b, c, d]) => [a * d + c * b, b * d])
const C_BOTH: Frac[] = SC.map(([a, b, c, d]) => [a + c, b + d])
const C_TIMES: Frac[] = SC.map(([a, b, c, d]) => [a * c, b * d])
const C_BOTTOMS: Frac[] = SC.map(([a, b, c, d]) => [a + c, b * d])
assertSets('C', C_ANS, [C_BOTH, C_TIMES, C_BOTTOMS])
for (const [a, b, c, d] of SC) if (gcd(b, d) !== 1 || a * d + c * b >= b * d) throw new Error(`C: ${a}/${b} + ${c}/${d}`)
const cFirst = frac(SC.map(([a, b]) => [a, b]))
const cSecond = frac(SC.map(([, , c, d]) => [c, d]))
const cFirstAs = frac(SC.map(([a, b, , d]) => [a * d, b * d]))
const cSecondAs = frac(SC.map(([, b, c, d]) => [c * b, b * d]))
const cBigger = frac(SC.map(([a, b, c, d]) => (a * d > c * b ? [a, b] : [c, d])))
const cL = pick(SC.map(([, b, , d]) => b * d))

const QC = {
  ...base,
  id: 'a194aaf1-6b87-4317-9d14-22691d23d318',
  parameters: sets(SC),
  difficulty: 3,
  requires_simplest: false,
  question_template: `<p>Work out</p>${display(`${cFirst} + ${cSecond}`)}`,
  answer_template: pick(C_ANS.map(written)),
  explanation: `Make the bottoms the same first: ${cL} is in the ${pick(SC.map(([, b]) => b))} times table and the ${pick(SC.map(([, , , d]) => d))} times table.<br>`
    + `${cFirst} = ${cFirstAs} and ${cSecond} = ${cSecondAs}, multiplying each top by the same number as its bottom.<br>`
    + `${cFirstAs} + ${cSecondAs} = <strong>${frac(C_ANS)}</strong>`,
  traps: [
    trapRow(C_BOTH, 'fraction_operation_confused', `is what you get by adding the tops and adding the bottoms. It is less than ${cBigger} on its own, so it can't be `
      + `the two added together.`),
    trapRow(C_TIMES, 'fraction_operation_confused', 'is what you get by multiplying the two fractions. The question adds them.'),
    trapRow(C_BOTTOMS, 'fraction_operation_confused', `is what you get if the bottoms are changed to ${cL} and the tops are not. `
      + `Multiply each top by the same number as its bottom.`),
  ],
}

// ─── D: what is left of a whole ──────────────────────────────────────────────
// [walk top, walk bottom, bus top, bus bottom]. The rest cycle. The bottoms'
// lowest common multiple is not a number in the question.
const SD = [[1, 4, 2, 5], [1, 3, 2, 7], [1, 6, 3, 8], [2, 9, 1, 6], [1, 5, 3, 8], [3, 10, 1, 4]] as const
const D_L = SD.map(([, b, , d]) => lcm(b, d))
const D_WALK: Frac[] = SD.map(([a, b], k) => [a * (D_L[k] / b), D_L[k]])
const D_BUS: Frac[] = SD.map(([, , c, d], k) => [c * (D_L[k] / d), D_L[k]])
const D_ANS: Frac[] = SD.map((_, k) => [D_L[k] - D_WALK[k][0] - D_BUS[k][0], D_L[k]])
const D_NOT: Frac[] = SD.map((_, k) => [D_WALK[k][0] + D_BUS[k][0], D_L[k]])
const D_BOTH: Frac[] = SD.map(([a, b, c, d]) => [b + d - a - c, b + d])
assertSets('D', D_ANS, [D_NOT, D_BOTH])
const dWalk = frac(SD.map(([a, b]) => [a, b]))
const dBus = frac(SD.map(([, , c, d]) => [c, d]))

const QD = {
  ...base,
  id: '497df908-9486-4ead-a86d-59bc5be9aa72',
  parameters: sets(SD),
  difficulty: 3,
  requires_simplest: true,
  question_template: `<p>In a class, ${dWalk} of the students walk to school and ${dBus} of the students come by bus.</p>`
    + '<p>The rest of the students cycle.</p><p>What fraction of the students cycle?</p><p>Give your answer in its simplest form.</p>',
  answer_template: pick(D_ANS.map(written)),
  explanation: `The whole class is 1. Make the bottoms the same: ${pick(D_L)} is in both times tables.<br>`
    + `${dWalk} = ${frac(D_WALK)} and ${dBus} = ${frac(D_BUS)}, so ${frac(D_NOT)} walk or come by bus.<br>`
    + `The whole class is ${frac(D_L.map(l => [l, l]))}, so ${frac(D_L.map(l => [l, l]))} − ${frac(D_NOT)} = <strong>${frac(D_ANS)}</strong> cycle.`,
  traps: [
    trapRow(D_NOT, 'stopped_at_an_intermediate', 'is the fraction that walk or come by bus. The question asks about the rest: take it away from the whole class.'),
    trapRow(D_BOTH, 'fraction_operation_confused', `is what you get by adding the tops and the bottoms of ${dWalk} and ${dBus}, then taking it from 1. `
      + 'The bottoms have to be the same before the fractions can be added.'),
  ],
}

// Every fraction a question gives is in its lowest terms, and B's answer always needs simplifying.
const given: Frac[] = [
  ...SA.flatMap(([a, b, n]) => [[a, n], [b, n]] as Frac[]),
  ...[...SB, ...SC, ...SD].flatMap(([a, b, c, d]) => [[a, b], [c, d]] as Frac[]),
]
for (const g of given) if (lowest(g) !== written(g)) throw new Error(`${written(g)} is given, and is not in its lowest terms`)
B_SAME.forEach((f, k) => { if (lowest(f) === written(f)) throw new Error(`B set ${k}: ${written(f)} needs no simplifying`) })

const QUESTIONS = [QA, QB, QC, QD]

async function main() {
  const out = 'scripts/_draft-adding-fractions.json'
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
