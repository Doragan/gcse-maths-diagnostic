import type { Investigation, Params, Stage } from './types'
import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { barModelGrid, fitLabel, labelHalfWidth } from '../../lib/skills/investigationFigures'
import type { BarFill, BarModel } from '../../lib/skills/investigationFigures'
import { baseFor, joinInputs, splitInputs } from '../../lib/skills/investigation'

// ─────────────────────────────────────────────────────────────────────────────
// Proportion — the fifth investigation.
//
// Chosen (2026-11-26) by docs/audit/32 D6's three tests: exam marks (172 over
// the 86 coded papers, second only to solving linear equations among skills
// with nothing yet), how many students meet it in practice (57, the most of
// any candidate, a third of their answers wrong), and its place in the graph — it
// sits next to ratio, so the Ratio and Proportion stretch of a track gets two
// investigations rather than one.
//
// On the papers, proportion is almost never asked by name (the briefing,
// data/skillBriefings/proportion.ts). It is the unitary method wearing four
// costumes, and each section is one of them, from the traps the coded papers
// set:
//
//   1. Going through one — 4 pens cost £6, so 7 pens cost? Not £9: the extra
//      3 pens are not £3. Find one, then multiply.
//   2. Scaling a recipe — one multiplier, new ÷ old, for every ingredient,
//      and below 1 when the recipe shrinks. Not an egg per extra person.
//   3. Best buys — compare the price of ONE, never the price of the packs.
//   4. The most you can make — the ingredient that runs out first decides,
//      and only whole batches count, so round down.
//
// Inverse and algebraic (y = kx) proportion are their own skills
// (inverse_proportion, direct_proportion), so neither is a section here.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/**
 * "a pens cost £(ac). How much would b pens cost?" (d1, numeric). Section 1
 * exactly; its traps are the count added on as pounds, the total multiplied
 * by b, and stopping at the price of one.
 */
const Q_PENS = 'f7e179b6-8dbe-4e55-9d08-d42bc35781be'
/**
 * "A recipe for a people uses x g of flour. How much flour for b people?"
 * (d2, numeric). Section 2's recipe. Six authored sets since review
 * (2026-11-30, scripts/rework-recipe-check.ts) — it drew random ranges and
 * asked for 15 people from 106 g for 2 — with multipliers that stop, two of
 * them below 1. Traps: the difference in people added as grams, the division
 * the wrong way round, one person's share, the whole amount each, only the
 * extra (or missing) people's flour, and the multiplier itself.
 */
const Q_RECIPE = 'a653ffa7-038e-434e-90a5-d692e9fa8675'
/**
 * "A recipe for n people uses F g of flour. Jo uses G g. How many people is Jo making
 * it for?" (d2, numeric) — written for section 2 at review (2026-11-30), the
 * recipe run backwards (scripts/draft-proportion-reverse.ts). A draft until the
 * reviewer publishes it; an unpublished check simply does not show.
 */
const Q_HOW_MANY_PEOPLE = '5f25e590-4ab3-4f49-8cb4-43c7cbcc31c1'
/**
 * "Sam needs exactly N kitchen rolls. Pack A: a rolls for £x. Pack B: b rolls
 * for £y. Sam buys only the better-value pack. How much does Sam pay?" (d3,
 * numeric) — written for section 3 (scripts/draft-proportion.ts).
 *
 * It once asked for "the price of one roll in that pack", which named the
 * method the section checks (review, 2026-11-27). Now any way of comparing
 * reaches the answer, and naming the pack alone does not. Its seven traps are
 * the worse pack's total; one pack of either; either pack bought as many times
 * as the other would take; and a pack for every roll, of either.
 */
const Q_BEST_BUY = '4dc5016f-c058-4a7e-ba28-020012571dd7'
/**
 * "A shop sells batteries in two packs. Pack A: a for £x. Pack B: b for £y.
 * Which pack is better value for money?" (d2, multiple choice: Pack A, Pack B,
 * They are the same value) — written at review (2026-11-29) as section 3's
 * REGULAR question, before the Sam one asks it differently. A draft until the
 * reviewer publishes it; an unpublished check simply does not show.
 */
const Q_WHICH_PACK = '0eab4684-98ff-42dd-952b-1043661b6f02'
/**
 * "One batch uses f g of oats and b g of butter. Priya has F g and B g. What
 * is the greatest number of whole batches she can make?" (d2, numeric) —
 * written for section 4. Its traps are the other ingredient's batches, rounding
 * up, and — added at review (2026-11-27) — the other ingredient rounded up,
 * and either ingredient's batches left unrounded (to 1 dp and to 2 dp).
 */
const Q_BATCHES = 'b5a1cec5-2d8e-443a-9742-8dab8db7d69e'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Money, with pence only when there are any. */
function money(n: number): string {
  const r = Math.round(n * 100) / 100
  return Number.isInteger(r) ? `£${r}` : `£${r.toFixed(2)}`
}
/**
 * A price in pence, to a tenth of a penny where it does not come out whole —
 * but only under £1. Above that "148.8p" no longer fits an item's box, and a
 * tenth of a penny never decides anything there: every pack A is under 90p.
 */
function pence(p: number): string {
  if (p >= 99.95) return `${Math.round(p)}p`
  return `${+(Math.round(p * 10) / 10).toFixed(1)}p`
}
/** A pack price in pence as a shelf shows it, to the penny: "£3.00", not "£3". */
const packPrice = (p: number) => '£' + (p / 100).toFixed(2)
const exact = (x: number) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9
/** A number to two places, with "…" when it does not stop there. */
function dec(x: number): string {
  return exact(x) ? String(+x.toFixed(2)) : `${x.toFixed(2)}…`
}
const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many)
/** Grams, with the thousands comma a paper prints: "1,100 g". */
const grams = (n: number) => `${n.toLocaleString('en-GB')} g`

// ─── Rows of items ───────────────────────────────────────────────────────────
//
// Sections 1 and 3 draw what is being bought: one box per item, with what one
// item costs written in every box. The boxes are all the same size, which is
// the whole idea — and the row for the number you want is visibly made of the
// same boxes as the row you were told about.
//
// A row is named ABOVE its boxes rather than in the margin: "4 pens cost £6"
// is too long for the margin ratio's "Amy" fits in. Names are centred over
// their rows, because labels are drawn centred and text placed by an
// ESTIMATED width lands off where it was aimed (it was tried: every name sat
// indented from its row).

/** 12 squares, 336 viewBox units: the widest the page shows at full size. */
const AX: RenderedAxis = { min: 0, max: 72, step: 6, label: '' }
const AY: RenderedAxis = { min: 0, max: 30, step: 6, label: '' }
const rowAxes = { x: AX, y: AY }
/** One item's width in axis units: 33.6 viewBox units, room for "£1.50" or "52.5p". */
const BOX = 7.2
const ROW_H = 5
/** The most items a row holds with its total still written after it. */
const ROW_MAX = 8
/** Bottom of the first row and of the second; the working fills what is under it. */
const ROW_Y = [20, 7] as const

type Row = {
  count: number
  /** What one item costs, written in every box. */
  each: string
  /** Named above the row. */
  head: string
  /** Written after the row, when it is the row being worked out. */
  total?: string
  fill: BarFill
  /**
   * Built box by box when the figure appears: the row grows from the left,
   * each box's price fading in as the edge reaches it, then the total. The
   * other tutorials' figures all move; this is the one move proportion makes
   * the point with — every extra item adds the price of one (review lessons,
   * 2026-11-29).
   */
  build?: boolean
  /**
   * One bar for the whole price, with the price in its middle and no boxes:
   * what the student was told, before anything is worked out.
   */
  whole?: boolean
  /**
   * The whole price splitting into a box each, from this many seconds after
   * the figure appears: the dividers fade in, then each box's price in turn —
   * £6 becoming four £1.50s (review, 2026-11-29).
   */
  splitAt?: number
}

/** When the built row starts, and how long each box takes to arrive, in seconds. */
export const BUILD_START = 0.3
export const BUILD_STEP = 0.3

/** When box `j` of a built row is reached by its growing edge, and when the row is done. */
const boxAt = (j: number) => BUILD_START + BUILD_STEP * (j + 0.5)
const builtBy = (count: number) => BUILD_START + BUILD_STEP * count

/** When section 1's split starts, in seconds: long enough to see the whole bar first. */
export const SPLIT_AT = 0.5

/** A split's timing: the dividers at `at`, then box `j`'s price, then the line saying what it was. */
const splitBoxAt = (at: number, j: number) => at + 0.35 + 0.25 * j
const splitBy = (at: number, count: number) => splitBoxAt(at, count - 1) + 0.25

function itemRows(rows: readonly Row[], working: readonly string[]): RenderedGrid {
  const bars: BarModel[] = []
  rows.forEach((r, k) => {
    const width = r.count * BOX
    bars.push({
      y: ROW_Y[k],
      height: ROW_H,
      pieces: [{
        from: 0,
        to: width,
        fill: r.fill,
        // Linear growth, so the edge reaches box j at boxAt(j): its divider
        // appears then (barModelGrid times dividers on a growing piece), and
        // so does its price, below.
        ...(r.build ? { grow: { from: 0, start: BUILD_START, end: builtBy(r.count) } } : {}),
      }],
      // A whole bar has no boxes; a splitting one gets them from the overlay below.
      dividers: r.whole || r.splitAt !== undefined ? [] : Array.from({ length: r.count + 1 }, (_, j) => j * BOX),
    })
    if (r.splitAt !== undefined) {
      // The cuts arrive on their own, over the bar already there: an outline
      // that lies on the bar's own, carrying the dividers, faded in at splitAt.
      bars.push({
        y: ROW_Y[k],
        height: ROW_H,
        pieces: [{ from: 0, to: width, fill: 'empty' }],
        dividers: Array.from({ length: r.count + 1 }, (_, j) => j * BOX),
        appear: r.splitAt,
      })
    }
  })
  const labels: GridLabel[] = []
  // The animated row's working line is about the row, so it waits for it too.
  const built = rows.find(r => r.build)
  const split = rows.find(r => r.splitAt !== undefined)
  rows.forEach((r, k) => {
    const mid = ROW_Y[k] + ROW_H / 2
    labels.push({ x: fitLabel((r.count * BOX) / 2, r.head, AX), y: ROW_Y[k] + ROW_H, text: r.head, dy: -6 })
    if (r.whole) {
      labels.push({ x: (r.count * BOX) / 2, y: mid, text: r.total ?? r.each, dy: 4 })
      return
    }
    for (let j = 0; j < r.count; j++) {
      const appear = r.build ? boxAt(j) : r.splitAt !== undefined ? splitBoxAt(r.splitAt, j) : undefined
      labels.push({ x: (j + 0.5) * BOX, y: mid, text: r.each, dy: 4, ...(appear !== undefined ? { appear } : {}) })
    }
    if (r.total) {
      labels.push({
        x: r.count * BOX, y: mid, text: r.total, dx: labelHalfWidth(r.total) + 8, dy: 4,
        ...(r.build ? { appear: builtBy(r.count) } : {}),
      })
    }
  })
  const last = built ? builtBy(built.count) : split ? splitBy(split.splitAt!, split.count) : undefined
  working.forEach((w, k) => labels.push({
    x: fitLabel(AX.max / 2, w, AX), y: ROW_Y[1], text: w, dy: k === 0 ? 15 : 29,
    ...(last !== undefined && k === working.length - 1 ? { appear: last } : {}),
  }))
  return barModelGrid({ x: AX, y: AY, bars, labels })
}

// ─── Stage 1: going through one ──────────────────────────────────────────────
//
// Every student can price ONE pen times seven. The step they skip is getting
// to one from four: told 4 pens cost £6, the commonest answer for 7 pens is
// £9 — three more pens, three more pounds — because the gap in the count is
// carried across as a gap in the money.
//
// The student changes how many pens they want. The row they were told about
// stays put, and the row they want is built of the same boxes, so every extra
// pen visibly adds the price of one pen, never £1.

/** [pens given, price of one pen in pounds, pens wanted]. Every option distinct. */
const S1 = [[4, 1.5, 7], [5, 1.2, 8], [3, 2.5, 5], [6, 0.8, 8]] as const

function stageOne(p: Params): Stage {
  const [n, each, m] = S1[p.s1]
  const total = n * each
  const pens = (k: number) => `${k} ${plural(k, 'pen')}`
  return {
    title: 'Going through one',
    ask: `${n} pens cost ${money(total)}. How much do ${m} pens cost?`,
    axes: rowAxes,
    predict: {
      prompt: `${m} pens cost…`,
      on: {
        kind: 'choice',
        options: [money(m * each), money(total + (m - n)), money(each)],
        correct: 0,
        // What the picked answer WAS, opening with it — the working is in
        // `explain`, shown straight after, and saying it here too printed it
        // twice (review lessons, 2026-11-27).
        wrong: [
          '',
          `${money(total + (m - n))} adds ${money(m - n)} for the ${m - n} extra pens, as if each pen `
            // "Not £1", never "more than £1": one set's pens are 80p (seen live).
            + `cost £1. They are ${money(each)} each here, so every extra pen adds ${money(each)}.`,
          `${money(each)} is ONE pen — the right thing to find first. ${m} pens cost ${m} times it.`,
        ],
      },
      right: `${money(m * each)} — ${m} pens at ${money(each)} each.`,
      explain: [
        `One pen costs ${money(total)} ÷ ${n} = ${money(each)}.`,
        `${m} pens cost ${m} × ${money(each)} = ${money(m * each)}.`,
      ],
    },
    control: {
      name: 'pens',
      verb: 'try',
      // Going through one, in the order it is done, for the student to step
      // through and back over (review, 2026-11-29): the price they were given
      // as one bar; that bar cut into a price each; then the pens they want,
      // built of the same boxes. Without a step, the last.
      steps: [
        `${n} pens cost ${money(total)}`,
        `Split ${money(total)} into ${n}: one pen each`,
        'Then as many pens as you want',
      ],
      render: (drawn, current, _before, step = 2) => {
        const v = drawn[current] ?? m
        const given = { count: n, each: money(each), head: `${n} pens cost ${money(total)}`, fill: 'shaded' as const }
        const onePen = `One pen: ${money(total)} ÷ ${n} = ${money(each)}`
        if (step === 0) return itemRows([{ ...given, whole: true, total: money(total) }], [])
        if (step === 1) return itemRows([{ ...given, splitAt: SPLIT_AT }], [onePen])
        return itemRows([
          given,
          { count: v, each: money(each), head: pens(v), total: money(v * each), fill: 'light', build: true },
        ], [
          onePen,
          `${pens(v)}: ${v} × ${money(each)} = ${money(v * each)}`,
        ])
      },
      prompt: `Keep the ${n} pens for ${money(total)}, and change how many pens you want. Step `
        + `through the picture to see ${money(total)} split into one pen each, then watch what each `
        + 'extra pen adds to the cost.',
      hint: `Any whole number from 1 to ${ROW_MAX}.`,
      domain: { min: 1, max: ROW_MAX, step: 1 },
      suggest: [1, 2 * n <= ROW_MAX && 2 * n !== m ? 2 * n : 2],
      label: v => pens(v),
      row: v => [String(v), money(v * each), money(each)],
      coverage: drawn => (new Set(drawn).size < 2
        ? 'Try a second number of pens, so you can see what one more pen adds.'
        : null),
    },
    observe: { headers: ['pens', 'cost', 'cost ÷ pens'] },
    conclude: {
      sentence: ['To find the cost of any number, first find the cost of one: ', ', then ', '.'],
      slots: [
        {
          // The division, and the same division the wrong way round — the slip
          // made once a student knows to divide (review, 2026-11-29). The
          // sentence names "the cost of one", so the blank is only which way.
          options: ['the cost ÷ the number of pens', 'the number of pens ÷ the cost'],
          correct: 0,
          diagnosis: [
            '',
            `${n} ÷ ${money(total)} is how many pens £1 buys — ${(n / total).toFixed(2)} of a pen — `
            + `not what one pen costs. Put the cost first: ${money(total)} ÷ ${n} = ${money(each)}.`,
          ],
          misconception: ['', 'divided_the_wrong_way_round'],
        },
        {
          options: ['multiply it by how many you want', 'add on the number of extra ones'],
          correct: 0,
          diagnosis: [
            '',
            `Adding the extra pens as pounds treats every pen as £1. Each pen adds ${money(each)} `
            + `here — the "cost ÷ pens" column is the same on every row.`,
          ],
          misconception: ['', 'added_instead_of_operating'],
        },
      ],
      because: 'Every pen costs the same, so the cost is the price of one pen counted as many times '
        + 'as there are pens. Twice the pens is twice the cost; one more pen is one more of that '
        + 'price. Getting to one first turns any question like this into a single multiplication.',
    },
    naming: {
      term: 'the unitary method',
      // "On every row" pointed at the table without saying so (review,
      // 2026-11-29): name the column, and what it showed.
      means: 'Going through ONE: finding what one item costs, then multiplying by how many you '
        + `want. It is the "cost ÷ pens" column in your table: ${money(each)} a pen, however many `
        + 'pens you tried.',
      elsewhere: 'Unit means one. It comes from the Latin unus, one — the same word that became un '
        + 'in French and uno in Spanish and Italian, and gave English unite, unique and universe. '
        + 'Supermarket shelf labels do it for you: "£1.20 per kg" is the unitary method printed '
        + 'under the price.',
      onThePaper: 'The question won\'t usually use the word "proportion", or name the method: '
        + '"8 identical pens cost £3.60. Work out the cost of 14 pens." The method mark is for the '
        + 'cost of one.',
    },
    check: [
      {
        questionId: Q_PENS,
        because: 'The section exactly: a number of items, their cost, and the cost of another '
          + 'number. Its traps are the count added on as pounds, the total multiplied, and '
          + 'stopping at one.',
      },
    ],
  }
}

// ─── Stage 2: scaling a recipe ───────────────────────────────────────────────
//
// Rebuilt at review (2026-11-30). It used to vary the number of people and
// scale every ingredient for the student, with a table and then a picture —
// but section 1's "go through one" already solves every recipe, so all it
// taught was a quicker way, and the student watched rather than did. The
// additive mistake it was about never appeared outside a wrong option.
//
// Now the mistake comes first, and the reason with it:
//
//   1. Two cooks scale the same recipe: Sam adds the extra people to every
//      amount, Ali multiplies. Whose cake tastes like the original? Only
//      Ali's keeps the recipe's MIX — the flour to every egg — which is what
//      "in proportion" means.
//   2. The student fills in a ratio table: the recipe, and one new column, in
//      three marked steps — how many people it is for, the multiplier from
//      the recipe to it, then every amount. (It was a build-any-route table
//      until review, 2026-11-30, which found that too open.) Going through
//      one person is shown after, landing on the same column.
//
// Then the rule, and two checks: the recipe scaled, and — run backwards —
// how many people an amount feeds (docs: the papers ask both).

/**
 * [people, flour g, milk ml, eggs, people wanted]. Every amount divides by the
 * people to a number that stops, so every column a student can build does
 * (one person's eggs is 0.5 or 0.25, never 0.333…). The eggs are fewer than
 * the people added, so Sam's way always more than doubles them, and never
 * equal to that number or the people wanted, which would read as one number.
 *
 * Every multiplier stops — ×2.5, ×2, ×1.5, ×3 — and every one of Ali's
 * amounts is whole (review, 2026-11-30). A recipe for 6 scaled to 10 was
 * ×1.666…: messier to read, and in the table no number a student could type
 * reached 10 in one step, so each try was refused and the section seemed
 * stuck.
 */
const S2 = [[4, 300, 200, 2, 10], [6, 360, 240, 3, 12], [8, 400, 200, 2, 12], [5, 400, 250, 2, 15]] as const
/**
 * Per S2 recipe, the people the backwards column turns out to be for (review,
 * 2026-12-01): its flour is given, and the student finds the people. Never the
 * recipe's number or the question's, the multiplier always stops (×1.5, ×1.5,
 * ×1.25, ×1.6), and the flour is a whole number of grams.
 */
const S2_BACK = [6, 9, 10, 8] as const

function stageTwo(p: Params): Stage {
  const [n, flour, milk, eggs, m] = S2[p.s2]
  const k = m / n
  const gap = m - n
  // The multiplier as a sum when it does not stop: "× 10 ÷ 6", not "× 1.67".
  const by = exact(k) ? `× ${dec(k)}` : `× ${m} ÷ ${n}`
  const perEgg = flour / eggs
  const samPerEgg = (flour + gap) / (eggs + gap)
  const about = (x: number) => (exact(x) ? String(+x.toFixed(2)) : `about ${Math.round(x)}`)
  return {
    title: 'Scaling a recipe',
    ask: `A recipe for ${n} people uses ${grams(flour)} of flour, ${milk} ml of milk and ${eggs} eggs.\n`
      + `How much of each is needed for ${m} people?`,
    blocks: [
      {
        kind: 'compare',
        label: 'Two cooks',
        intro: `Sam and Ali both make the recipe for ${m} people. Read what each one did.`,
        start: `For ${n} people: ${grams(flour)} of flour, ${milk} ml of milk, ${eggs} eggs`,
        methods: [
          {
            name: `Sam: there are ${gap} more people than the recipe is for, so Sam adds ${gap} to every amount.`,
            lines: [
              { move: `${flour} + ${gap}`, line: `flour: ${grams(flour + gap)}` },
              { move: `${milk} + ${gap}`, line: `milk: ${milk + gap} ml` },
              { move: `${eggs} + ${gap}`, line: `eggs: ${eggs + gap}` },
            ],
          },
          {
            // In words, not just the sum (review, 2026-11-30): how many times
            // as many people, and so how many times as much of everything.
            // The multiplier named in the bold line (review, 2026-11-30). Every
            // S2 multiplier stops, and a test holds that.
            name: `Ali: ${m} people is ${m} ÷ ${n} = ${dec(k)} times as many as ${n}, so Ali multiplies every `
              + `amount by ${dec(k)}.`,
            lines: [
              { move: `${flour} ${by}`, line: `flour: ${grams(flour * k)}` },
              { move: `${milk} ${by}`, line: `milk: ${milk * k} ml` },
              { move: `${eggs} ${by}`, line: `eggs: ${eggs * k}` },
            ],
          },
        ],
        question: {
          prompt: `Whose cake for ${m} people will taste like the original?`,
          options: ['Ali\'s', 'Sam\'s', 'Both — each made enough for the extra people'],
          correct: 0,
          wrong: [
            '',
            `Sam's has ${eggs + gap} eggs to ${grams(flour + gap)} of flour: ${about(samPerEgg)} g of flour an `
              + `egg, where the recipe has ${perEgg} g. Far more egg for its flour — it would taste of egg.`,
            `Both make enough, but only Ali's keeps the recipe's mix: ${perEgg} g of flour to every egg. `
              + `Sam's has ${about(samPerEgg)} g an egg.`,
          ],
          misconception: ['', 'added_instead_of_operating', 'added_instead_of_operating'],
        },
        explain: [
          `The recipe has ${flour} ÷ ${eggs} = ${perEgg} g of flour for every egg.`,
          `Ali's has ${flour * k} ÷ ${eggs * k} = ${perEgg} g an egg: the same mix, just more of it.`,
          // "is about", not "= about" (seen live): an equals sign promises exactly.
          `Sam's has ${flour + gap} ÷ ${eggs + gap} ${exact(samPerEgg) ? '=' : 'is'} ${about(samPerEgg)} g an egg. `
            + `Adding ${gap} to everything more than doubles the eggs, but barely changes ${grams(flour)} of flour.`,
        ],
      },
      {
        kind: 'ratioTable',
        label: 'Your turn',
        // One new column, always from the recipe, in three marked steps:
        // the people first, then the multiplier, then the amounts (review,
        // 2026-11-30). It used to let the student build columns by any route
        // from any column, and the choice of starting column, and of what to
        // multiply by before saying where they were going, made it unclear.
        intro: `Make the recipe for ${m} people, in a ratio table. The recipe is the first column; fill in the `
          + 'new one a step at a time. Then make a column for a number of people you choose, and last, '
          + 'work backwards from an amount of flour to the number of people.',
        rows: [
          { name: 'people', unit: '' },
          { name: 'flour', unit: 'g' },
          { name: 'milk', unit: 'ml' },
          { name: 'eggs', unit: '' },
        ],
        start: [n, flour, milk, eggs],
        target: m,
        // Then the student's own number (review, 2026-11-30): the same three
        // steps, for a group they chose, so the method is theirs, not the
        // question's. A multiplier that does not stop is typed as a division.
        own: { max: 30 },
        // Last, the table read backwards: the flour for some number of people,
        // and the student works out how many (review, 2026-12-01) — what the
        // section's second check then asks.
        back: { row: 1, amount: (flour * S2_BACK[p.s2]) / n },
        after: [
          `Going through one person works too: ${flour} ÷ ${n} = ${flour / n} g of flour each, and ${m} people `
            + `need ${m} × ${flour / n} = ${flour * k} g — with ${eggs} ÷ ${n} = ${eggs / n} of an egg each on the way.`,
          `Either way, every row is multiplied by the same number, ${dec(k)}, so the mix stays the same.`,
        ],
      },
    ],
    conclude: {
      sentence: [
        'To scale a recipe, ',
        ' every amount by the same number: ',
        '.',
      ],
      slots: [
        {
          options: ['multiply', 'add the same amount to'],
          correct: 0,
          diagnosis: [
            '',
            `That was Sam's way: adding ${gap} turned ${eggs} eggs into ${eggs + gap}, but ${grams(flour)} of `
              + `flour into only ${grams(flour + gap)}.`,
          ],
          misconception: ['', 'added_instead_of_operating'],
        },
        {
          options: ['the new number of people ÷ the old', 'the old number of people ÷ the new'],
          correct: 0,
          diagnosis: [
            '',
            `${n} ÷ ${m} = ${dec(n / m)} would take ${n} people to ${dec((n * n) / m)}, not to ${m}. The multiplier `
              + `takes the recipe's ${n} to the ${m} you want: ${m} ÷ ${n}.`,
          ],
          misconception: ['', 'divided_the_wrong_way_round'],
        },
      ],
      because: `A recipe is a mix — ${perEgg} g of flour to every egg, whoever it is for. Multiplying everything `
        + 'by the same number keeps the mix; adding the same amount to everything changes it, and so '
        + 'changes the cake.',
    },
    naming: {
      term: 'a ratio table',
      means: 'The table you just filled in: one recipe, written out for two numbers of people, both columns '
        + 'the same mix.',
      elsewhere: '*Ratio* is Latin for a reckoning, and the root of *ration*: a fixed share for each person.',
      onThePaper: 'Papers print one with gaps and say "complete the table". Find the multiplier from the row '
        + 'you know, and use it on every other row.',
    },
    check: [
      {
        questionId: Q_RECIPE,
        because: 'A recipe scaled up or down to a new number of people — section 2 exactly.',
      },
      {
        questionId: Q_HOW_MANY_PEOPLE,
        note: 'This one runs backwards: you know the flour, and need the number of people.',
        because: 'The same table read the other way: from an amount to the people it feeds.',
      },
    ],
  }
}

// ─── Stage 3: best buys ──────────────────────────────────────────────────────
//
// Two packs at two prices: which is better value? The traps are the cheaper
// pack (comparing the packs' prices, which are for different numbers of
// things) and the bigger pack. Neither is the comparison: the price of ONE.
//
// The student changes how many rolls are in pack B, at the same price. The
// pack's price never moves, and the better buy still flips — so the price of
// a pack cannot be what decides it.

/** [rolls in A, A's price in pence, rolls in B, B's price in pence]. */
// Never a tie (review, 2026-11-30): 3 rolls for £2.40 against 5 for £4.00 was
// 80p a roll in both, so the section's first question had "the same" as its
// answer — an exception that muddied everything after it. Now 5 for £4.20.
// No size of pack B the student can try ties either; a test holds both.
const S3 = [[4, 300, 6, 420], [5, 400, 7, 595], [3, 240, 5, 420], [6, 450, 4, 280]] as const

/** Which pack is better value, from the price of one in each. */
function better(a: number, pa: number, b: number, pb: number): 'A' | 'B' | null {
  const d = pa / a - pb / b
  return Math.abs(d) < 1e-9 ? null : d > 0 ? 'B' : 'A'
}

function stageThree(p: Params): Stage {
  const [a, pa, b, pb] = S3[p.s3]
  const answer = better(a, pa, b, pb)
  const options = ['Pack A', 'Pack B', 'They are the same value']
  const correct = answer === 'A' ? 0 : answer === 'B' ? 1 : 2
  const oneA = pence(pa / a)
  const oneB = pence(pb / b)
  return {
    title: 'Best buys',
    // Set out a line a pack, with the shop around it, as the section's check
    // question is: run together in one sentence it read abruptly (review,
    // 2026-11-29).
    ask: 'A shop sells kitchen rolls in two packs.\n'
      + `Pack A: ${a} rolls for ${packPrice(pa)}\n`
      + `Pack B: ${b} rolls for ${packPrice(pb)}\n`
      + 'Which pack is better value for money?',
    axes: rowAxes,
    predict: {
      prompt: 'The better value is…',
      on: {
        kind: 'choice',
        options,
        correct,
        // What the picked answer WAS, never the working — that follows in
        // `explain`, and saying it here too printed it twice (seen live).
        // A pack picked wrongly is either the cheaper pack, with fewer rolls,
        // or the dearer one with more: one with both would simply be better.
        wrong: options.map((_, i) => {
          if (i === correct) return ''
          if (i === 2) return 'A roll costs a different amount in each pack, so one of them is better value.'
          const pick = i === 0 ? 'A' : 'B'
          const [mine, theirs] = i === 0 ? [a, b] : [b, a]
          return (i === 0 ? pa < pb : pb < pa)
            ? `Pack ${pick} is the cheaper PACK, but it holds ${mine} rolls to the other's ${theirs}. `
              + 'Two prices for different numbers of rolls cannot be compared as they are.'
            : `Pack ${pick} has more rolls, but more rolls cost more too. Which is better value `
              + 'depends on what ONE roll costs in each.'
        }),
      },
      right: answer ? `Pack ${answer} — ${answer === 'A' ? oneA : oneB} a roll against `
        + `${answer === 'A' ? oneB : oneA}.` : `The same — ${oneA} a roll in both.`,
      explain: [
        `One roll costs ${packPrice(pa)} ÷ ${a} = ${oneA} in A, and ${packPrice(pb)} ÷ ${b} `
          + `= ${oneB} in B.`,
        answer ? `A roll is cheaper in pack ${answer}, so pack ${answer} is better value.`
          : 'A roll costs the same in both, so neither is better value.',
      ],
    },
    control: {
      name: 'rolls in pack B',
      verb: 'try',
      render: (drawn, current) => {
        const v = drawn[current] ?? b
        const win = better(a, pa, v, pb)
        return itemRows([
          { count: a, each: pence(pa / a), head: `Pack A: ${a} rolls for ${packPrice(pa)}`, fill: 'shaded' },
          { count: v, each: pence(pb / v), head: `Pack B: ${v} ${plural(v, 'roll')} for ${packPrice(pb)}`, fill: 'light', build: true },
        ], [
          `One roll: ${pence(pa / a)} in A, ${pence(pb / v)} in B`,
          win ? `Pack ${win} is better value` : 'The same value',
        ])
      },
      prompt: `Keep pack B at ${packPrice(pb)}, and change how many rolls are in it. Watch the `
        + 'price of one roll, and which pack is better value.',
      hint: `Any whole number from 1 to ${ROW_MAX}.`,
      domain: { min: 1, max: ROW_MAX, step: 1 },
      suggest: [ROW_MAX, 2],
      label: v => `${v} ${plural(v, 'roll')}`,
      row: v => {
        const win = better(a, pa, v, pb)
        return [String(v), pence(pa / a), pence(pb / v), win ? `pack ${win}` : 'the same']
      },
      coverage: drawn => {
        const wins = new Set(drawn.map(v => better(a, pa, v, pb)))
        return wins.has('A') && wins.has('B')
          ? null
          : `Find a size of pack B that makes pack ${wins.has('A') ? 'B' : 'A'} the better buy.`
      },
    },
    observe: { headers: ['rolls in B', 'one roll in A', 'one roll in B', 'better value'] },
    conclude: {
      sentence: ['To find the better buy, work out ', ' in each pack. The better buy is the one where ', '.'],
      slots: [
        {
          options: ['the price of one item', 'the price of the pack'],
          correct: 0,
          diagnosis: [
            '',
            `Pack B's price never changed in your table, and the better buy still changed. Two packs `
            + 'hold different numbers of things, so their prices are not comparable until you '
            + 'bring each down to one.',
          ],
          misconception: ['', 'compared_unlike_quantities'],
        },
        {
          options: ['one item costs less', 'the pack has more in it'],
          correct: 0,
          diagnosis: [
            '',
            'More in the pack costs more too. Whether it is better value depends on what each one '
            + 'costs, and a bigger pack can cost more per item.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'Value for money is what you pay for each thing you get. A pack price is for a '
        + 'different number of things in each pack, so it cannot be compared; the price of one '
        + 'can. Dividing the other way — how many rolls per pound — works too, and then the bigger '
        + 'number wins.',
    },
    naming: {
      term: 'the unit price',
      means: 'The price of one item, or of one kilogram or one litre — the "one roll" columns in '
        + 'your table. Comparing unit prices is how a best buy is decided.',
      elsewhere: 'Shops have to print it: the small "per 100 g" or "per kg" figure on a shelf label '
        + 'is the unit price, there so that different pack sizes can be compared.',
      onThePaper: '"Which pack is better value for money? You must show your working." The marks '
        + 'are for the two comparable figures, not for naming the pack — a choice with no working '
        + 'scores nothing.',
    },
    check: [
      {
        questionId: Q_WHICH_PACK,
        because: 'The section as asked: two packs, which is better value. Its traps are the worse '
          + 'pack (comparing the packs\' prices) and "the same value".',
      },
      {
        questionId: Q_BEST_BUY,
        // Kept, second, as the same idea asked the way papers sometimes do
        // (review, 2026-11-29); the note says so, so it does not read as a
        // different question sprung on them.
        note: 'This one is asked a little differently, as papers sometimes do: you are told what '
          + 'Sam needs, and asked what Sam pays for the better-value pack.',
        because: 'The section asked differently: a decision about which is better value, without '
          + 'being told to compare the price of one. Its traps are the worse pack\'s total, one pack '
          + 'of either, and the wrong number of packs of either.',
      },
    ],
  }
}

// ─── Stage 4: the most you can make ──────────────────────────────────────────
//
// A recipe needs some of every ingredient, and you have a stock of each. How
// many whole batches can you make? Two traps, both on the papers: working
// from the ingredient you have most of, and rounding 3.6 batches to 4. The
// first ingredient to run out decides, and a batch you cannot finish is not a
// batch.
//
// Table only. The student changes BOTH stocks, flour and butter, in tens of
// grams (review lessons, 2026-11-27: one quantity in 50s was the preset steps
// and the single knob the earlier tutorials' reviews took out). The table
// shows each ingredient's batches side by side, so they make one run out
// first, then the other. Tens, not single grams: two boxes of 1,500 values
// would be 2.25 million pairs for the tests to walk; tens are 22,500.

/** [flour per batch, butter per batch, flour in stock, butter in stock], all grams. */
const S4 = [[200, 150, 1000, 500], [250, 100, 1500, 450], [300, 125, 1100, 900], [150, 200, 800, 1500]] as const
const STOCK = { min: 10, max: 1500, step: 10 }
const STOCK_BASE = baseFor(STOCK.max)

function stageFour(p: Params): Stage {
  const [fl, bu, F, B] = S4[p.s4]
  const batches = (f: number, b: number) => ({ flour: f / fl, butter: b / bu })
  const whole = (f: number, b: number) => Math.floor(Math.min(f / fl, b / bu))
  /** The ingredient that runs out first; flour on a tie, when both do at once. */
  const short = (f: number, b: number): 'flour' | 'butter' => (b / bu < f / fl ? 'butter' : 'flour')
  const stocks = (v: number) => splitInputs(v, 2, STOCK_BASE) as [number, number]
  const answer = whole(F, B)
  const other = Math.floor(Math.max(F / fl, B / bu))
  const runsOut = short(F, B)
  const lasts = runsOut === 'butter' ? 'flour' : 'butter'
  // Stocks where the ingredient Sam has LESS of is not the one that runs out:
  // enough of the lighter-per-batch one for 6 batches, which is less in grams
  // than 5 batches of the other. The rule's wrong option is "the ingredient
  // you have least of" (review, 2026-11-30), and in three of the four
  // scenarios the question's own numbers agree with it — so the section has
  // to show a case where it is wrong, as a suggestion and in the diagnosis.
  const light: 'flour' | 'butter' = fl < bu ? 'flour' : 'butter'
  const heavy = light === 'flour' ? 'butter' : 'flour'
  const per = { flour: fl, butter: bu }
  const lessStock = { [light]: per[light] * 6, [heavy]: per[heavy] * 5 } as Record<'flour' | 'butter', number>
  return {
    title: 'The most you can make',
    ask: `One batch of biscuits uses ${grams(fl)} of flour and ${grams(bu)} of butter. Sam has `
      + `${grams(F)} of flour and ${grams(B)} of butter. How many whole batches can Sam make?`,
    predict: {
      prompt: 'Sam can make…',
      on: {
        kind: 'choice',
        options: [`${answer} batches`, `${other} batches`, `${answer + 1} batches`],
        correct: 0,
        // What the picked answer WAS, opening with it; the working follows in
        // `explain` (review lessons, 2026-11-27).
        wrong: [
          '',
          `${other} batches is what the ${lasts} would make on its own. But every batch needs both, `
            + `and the ${runsOut} runs out first.`,
          `${answer + 1} batches rounds up. The last batch would be short of ${runsOut}, so it `
            + 'cannot be made.',
        ],
      },
      right: `${answer} batches — the ${runsOut} runs out first.`,
      // Every line ends on a word: "= 3.67…." printed a doubled stop.
      explain: [
        `The flour makes ${F} ÷ ${fl} = ${dec(batches(F, B).flour)} batches.`,
        `The butter makes ${B} ÷ ${bu} = ${dec(batches(F, B).butter)} batches.`,
        `The ${runsOut} runs out first, so Sam can make ${answer} whole batches.`,
      ],
    },
    control: {
      name: 'what Sam has',
      inputs: ['flour', 'butter'],
      inputUnit: 'g',
      prompt: 'Change how much flour and how much butter Sam has. Watch which ingredient decides '
        + 'how many batches — and what happens to a batch there is not quite enough for.',
      hint: 'Any amounts from 10 g to 1,500 g, in tens.',
      domain: STOCK,
      // One where the butter runs out first, one where the flour does, in
      // every scenario, and at least one batch from each: 1,500 g of flour
      // against 300 g of butter, and 300 g of flour against 1,500 g of butter.
      // (100 g of butter made 0 batches where a batch takes 125 g — seen live.)
      // And a third: less of one ingredient that still is NOT the one to run out.
      suggest: [
        joinInputs([1500, 300], STOCK_BASE),
        joinInputs([300, 1500], STOCK_BASE),
        joinInputs([lessStock.flour, lessStock.butter], STOCK_BASE),
      ],
      label: v => {
        const [f, b] = stocks(v)
        return `${grams(f)} flour, ${grams(b)} butter`
      },
      row: v => {
        const [f, b] = stocks(v)
        return [grams(f), grams(b), dec(f / fl), dec(b / bu), String(whole(f, b))]
      },
      coverage: drawn => {
        const first = new Set(drawn.map(v => short(...stocks(v))))
        if (first.size === 2) return null
        return first.has('butter')
          ? 'Now make the flour run out first.'
          : 'Now make the butter run out first.'
      },
    },
    observe: {
      // Short, in the working's own words ("The flour makes 5.33… batches"):
      // the long ones made the table 640px wide on a 302px phone column.
      headers: ['flour', 'butter', 'flour makes', 'butter makes', 'whole batches'],
    },
    conclude: {
      sentence: ['The most you can make is decided by ', ', and you can only make ', '.'],
      slots: [
        {
          // "least of", not "most of" (review, 2026-11-30): the tempting
          // wrong idea, and often true of the numbers — which is why the
          // diagnosis has to show it failing, in this recipe's amounts.
          options: ['the ingredient that runs out first', 'the ingredient you have least of'],
          correct: 0,
          diagnosis: [
            '',
            'Having less of an ingredient does not make it run out first: it depends on how much each '
              + `batch takes. With ${grams(lessStock.flour)} of flour and ${grams(lessStock.butter)} of `
              + `butter, there is less ${light} — but it makes 6 batches, and the ${heavy} only 5. The `
              + `${heavy} runs out first.`,
          ],
          // Untagged: compared_unlike_quantities would fit, but it is what
          // routes a best-buy mistake to section 3, and only because no other
          // section claims it (docs/audit/33).
          misconception: ['', ''],
        },
        {
          options: ['whole batches, so round down', 'the nearest whole batch, so round as usual'],
          correct: 0,
          diagnosis: [
            '',
            '3.8 batches of butter makes 3 batches: the fourth would be short. Here the question '
            + 'decides which way to round, and it is always down.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'Each batch takes its share of every ingredient, so you can keep going only while '
        + 'all of them last. Work out how many batches each one would make on its own; the '
        + 'smallest is the answer, rounded down, because a batch you cannot finish is not a batch.',
    },
    check: [
      {
        questionId: Q_BATCHES,
        because: 'The section exactly: two ingredients, two stocks, and the greatest number of '
          + 'whole batches. Its traps are the other ingredient\'s batches, rounding up (either '
          + 'ingredient), and the batches left unrounded.',
      },
    ],
  }
}

export const proportionInvestigation: Investigation = {
  skillId: 'proportion',
  title: 'Proportion',
  invite: 'you change the numbers in a shop and a kitchen yourself and work out the rule, rather '
    + 'than being told it.',
  outcomes: {
    lead: 'Two amounts are in proportion when they grow together: twice the pens, twice the '
      + 'cost. It is on every Foundation paper, almost never by name — as a recipe, a best buy or '
      + 'a price list — and nearly every one comes down to finding what ONE is worth.',
    // One measurable verb each (lib/skills/bloom.ts): calculate, use, compare,
    // find — and explain, the rule section 1 has the student put into words.
    points: [
      'calculate the cost of any number of items from the cost of a few',
      'use one multiplier to scale every ingredient in a recipe, up or down',
      'compare two packs to decide which is better value',
      'find the greatest number of batches you can make from what you have',
      'explain why 7 pens do not cost £3 more than 4 pens costing £6',
    ],
  },
  underConstruction: 'This one is new and still being worked on. The maths is right, but the '
    + 'wording and the questions at the end of each section may still change.',
  parameters: {
    // One authored scenario per section, by index, so every number divides
    // exactly and the space stays small enough for the tests to walk.
    values: {
      s1: [0, 1, 2, 3],
      s2: [0, 1, 2, 3],
      s3: [0, 1, 2, 3],
      s4: [0, 1, 2, 3],
    },
  },
  build: p => [stageOne(p), stageTwo(p), stageThree(p), stageFour(p)],
  /**
   * The handover: proportion inside something else, as the papers set it once
   * it stops being asked plainly — a best buy with a percentage off, and a
   * machine's rate with a unit to convert.
   */
  transferQuestionIds: [
    '7a289a0d-e649-49d5-9777-b379d8971de0',  // best buy, then a percentage discount (d4)
    '1c9336cc-b9e4-4e1f-a6f6-f02626063b6a',  // a filling rate, scaled and converted (d4)
  ],
  /**
   * The sections that teach this skill's other published questions
   * (docs/audit/33, D1). The checks map themselves.
   */
  questionSections: {
    // Best buys between two shops.
    'e83de5b6-b512-4054-a861-b758cc4a247f': 3,
    '7a289a0d-e649-49d5-9777-b379d8971de0': 3,
    // Most crowded: comparing per km², a unit price in another coat.
    'd755a649-bb08-459b-9460-9ed169efffdc': 3,
    // Bottles every few minutes, for hours: through one, then multiply.
    '1c9336cc-b9e4-4e1f-a6f6-f02626063b6a': 1,
  },
}
