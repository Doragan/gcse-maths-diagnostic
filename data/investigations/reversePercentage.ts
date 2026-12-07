import type { Investigation, Params, Stage, Block } from './types'
import type { GridLabel, RenderedGrid } from '../../lib/questions/gridDraw'
import { CELL } from '../../lib/questions/gridSvg'
import { barModelGrid, fitLabel, labelHalfWidth } from '../../lib/skills/investigationFigures'
import { baseFor, joinInputs, splitInputs } from '../../lib/skills/investigation'
import { colors } from '../../lib/styles'
import {
  AX_WHOLE, GROW, PAUSE, above, below, dec, money, tenths,
} from './percentageChange'

// ─────────────────────────────────────────────────────────────────────────────
// Working back from a percentage change — the eighth investigation, and the
// sequel to percentage change (doc 35 §6: "20% off the sale price does not get
// back to the original").
//
// Percentage change ends on going up and then down by the same percentage, and
// not coming back. This one opens on the same effect the other way round — a
// sale, then the same percentage put back on — and asks the question that
// effect raises: so how DO you get back? The answer is the whole skill. A
// percentage change is a multiplication of the amount BEFORE it, so undoing it
// divides by the same multiplier. Taking the percentage of the amount AFTER it
// is the move almost everyone reaches for, and it is wrong for the same reason
// the round trip falls short: it is a percentage of the wrong amount.
//
// It stands alone: someone arriving from search, or straight at a section from
// a wrong answer, meets the effect again in its own numbers.
//
// Sections 1 to 3 draw the paper's picture, the bar model, with percentage
// change's helpers; section 3 adds a table, and section 4 is one, because what
// they compare is two ROUTES back for the same numbers, row by row.
// ─────────────────────────────────────────────────────────────────────────────

/** Money, marked "about" when the pence do not stop: a route that misses rarely lands on a penny. */
const about = (n: number) => (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? money(n) : `≈ ${money(n)}`)

// ─── Figures ─────────────────────────────────────────────────────────────────

/** Two bars on one scale, the lower one under the upper, room for a label line between. */
const AY_TWO = { min: 0, max: 60, step: 10, label: '' }
/** One bar, with room under it for three lines of working. */
const AY_SALE = { min: 0, max: 40, step: 10, label: '' }

/**
 * A label moved left until all of it is clear of the dashed line at 100,
 * which runs down through the gap between section 1's bars. Centred on a thin
 * piece at the end of a bar, it straddled the line, and the line cut through
 * it.
 */
export const GUIDE_GAP = 6
const leftOfGuide = (l: GridLabel): GridLabel => {
  const clear = 100 - ((labelHalfWidth(l.text) + GUIDE_GAP) * AX_WHOLE.step) / CELL
  return { ...l, x: Math.min(l.x, clear) }
}

/**
 * Section 1: down by v% in a sale, then up by v% of the SALE price.
 *
 * The top bar is the original, shrinking to the sale price. The bottom bar is
 * the sale price with v% of IT put back on — and its tenths are tenths of the
 * smaller sale price, so they are visibly shorter than the top bar's. The
 * dashed line marks where the original ended, and the bottom bar stops short
 * of it. Percentage change's last figure, the other way round.
 */
export function downThenUpBars(start: number, v: number | undefined): RenderedGrid {
  if (v === undefined) {
    return barModelGrid({
      x: AX_WHOLE,
      y: AY_TWO,
      bars: [{ y: 40, height: 10, pieces: [{ from: 0, to: 100, fill: 'light' }], dividers: tenths(100) }],
      labels: [above(50, 50, `100% = ${money(start)}`, AX_WHOLE)],
    })
  }
  const sale = 100 - v
  const back = (sale * (100 + v)) / 100
  const shrunk = PAUSE + GROW
  const second = shrunk + PAUSE
  const grown = second + 0.25 + GROW
  const pounds = (x: number) => (start * x) / 100
  const labels: GridLabel[] = [
    above(50, 50, `down ${v}%: ${money(start)} → ${money(pounds(sale))}`, AX_WHOLE),
    { ...leftOfGuide(below(100 - v / 2, 40, `−${money(pounds(v))}`, AX_WHOLE)), appear: shrunk },
    { ...leftOfGuide(above(sale + (back - sale) / 2, 20, `+${money(pounds(back - sale))}`, AX_WHOLE)), appear: grown },
    { ...below(back / 2, 10, `up ${v}%: ${money(pounds(sale))} → ${money(pounds(back))}`, AX_WHOLE), appear: grown },
    // What it falls short by, right-aligned under the gap it names.
    { ...below(100, 10, `${money(pounds(100 - back))} short of ${money(start)}`, AX_WHOLE, 2), appear: grown },
  ]
  return barModelGrid({
    x: AX_WHOLE,
    y: AY_TWO,
    bars: [
      {
        y: 40,
        height: 10,
        pieces: [
          // The original shrinks to the sale price, then the part taken off
          // shows where it was.
          { from: 0, to: sale, fill: 'shaded', grow: { from: 100, start: PAUSE, end: shrunk } },
          { from: sale, to: 100, fill: 'removed', appear: shrunk },
        ],
        dividers: tenths(100),
      },
      {
        // In order: the sale first, THEN the rise, one change after the other.
        y: 10,
        height: 10,
        appear: second,
        pieces: [
          { from: 0, to: sale, fill: 'light' },
          { from: sale, to: back, fill: 'shaded', grow: { from: 0, start: second + 0.25, end: grown } },
        ],
        // Tenths of the SALE price, carried on into the part put back: v% of
        // it is v/10 of these shorter tenths.
        dividers: Array.from({ length: 21 }, (_, k) => (k * sale) / 10),
      },
    ],
    // From the bottom of the lower bar to the top of the upper one.
    guides: [{ x: 100, from: 10, to: 50 }],
    labels,
  })
}

/**
 * Section 2: worked BACK from the sale price, the way the question has to be
 * (review, 2026-12-06 — the figure used to act out the cut first, which only
 * showed what a reduction looks like).
 *
 * The bar starts as the sale price alone: left% of an original nobody knows
 * yet. Then it is cut into its `left` equal parts and the last turns amber —
 * 1%, the sale price ÷ left — and the bar grows from that 1% back to 100%, so the original arrives last, as it does in the
 * working. The part that grows back says what it is worth once it is there.
 *
 * Last, the section's trap on the same numbers: the percentage of the SALE
 * price added back, which falls short of the original by the same reasoning
 * as section 1 (review lesson 3: a try-it shows its own section's trap).
 */
export function saleBar(original: number, v: number | undefined): RenderedGrid {
  if (v === undefined) {
    return barModelGrid({
      x: AX_WHOLE,
      y: AY_SALE,
      bars: [{ y: 20, height: 10, pieces: [{ from: 0, to: 100, fill: 'removed' }], dividers: tenths(100) }],
      labels: [above(50, 30, '100% = the original price — not known yet', AX_WHOLE)],
    })
  }
  const left = 100 - v
  const sale = (original * left) / 100
  const known = PAUSE
  const onePct = known + 0.8
  const build = onePct + 0.8
  const whole = build + GROW * 1.5
  // At v = 1 it is a penny short; `about` says so when the pence do not stop.
  const addedBack = `adding ${v}% of ${money(sale)} back: ${about((sale * (100 + v)) / 100)}, not ${money(original)}`
  return barModelGrid({
    x: AX_WHOLE,
    y: AY_SALE,
    bars: [{
      y: 20,
      height: 10,
      pieces: [
        // 1% of the original, at the end of the sale price where the bar
        // will grow from it: blue until it is found, then amber. The blue
        // steps aside as the amber arrives, or the two overlap as orange.
        { from: 0, to: left - 1, fill: 'shaded' },
        { from: left - 1, to: left, fill: 'shaded', vanish: onePct - 0.3 },
        { from: left - 1, to: left, fill: 'shaded', tone: colors.warning, appear: onePct, snap: true },
        // Back up to 100%: the rest of the original, built from the 1%.
        { from: left, to: 100, fill: 'light', grow: { from: 0, start: build, end: whole } },
      ],
      dividers: tenths(100),
    }, {
      // The sale price cut into its `left` equal parts as 1% is found: the
      // "÷ 55" drawn, so the amber part reads as one of them. Too fine to
      // count, which is the point — it is the division, not a tally.
      y: 20,
      height: 10,
      pieces: [{ from: 0, to: left, fill: 'empty' }],
      dividers: Array.from({ length: left - 1 }, (_, k) => k + 1),
      appear: onePct,
    }],
    labels: [
      { ...below(left / 2, 20, `${left}% = ${money(sale)}`, AX_WHOLE), appear: known },
      // Not at 99% off, where what is left IS 1%, and the line above already says it.
      ...(left === 1 ? [] : [{ ...below(left - 0.5, 20, `1% = ${money(sale)} ÷ ${left} = ${money(original / 100)}`, AX_WHOLE, 2), appear: onePct }]),
      { ...above(50, 30, `100% = 100 × ${money(original / 100)} = ${money(original)}`, AX_WHOLE), appear: whole },
      { ...below(100 - v / 2, 20, `${v}% = ${money((original * v) / 100)}`, AX_WHOLE), appear: whole },
      // A third line, under the working.
      { x: fitLabel(50, addedBack, AX_WHOLE), y: 20, text: addedBack, dy: 43, appear: whole + 0.6 },
    ],
  })
}

/** Section 3's axes: room for a rise of up to 100%, so the new price can reach 200%. */
const AX_RISE = { min: 0, max: 200, step: 20, label: '' }
/** Two bars, a line of working between them and two under the lower one. */
const AY_RISE = { min: 0, max: 100, step: 20, label: '' }
/** Where section 3's bars sit: the new price on top, the price before under it. */
const RISE_TOP = 60
const RISE_LOW = 20

/** Every 10% strictly inside a bar `length` long, whether or not it ends on one. */
const tensUpTo = (length: number) => Array.from({ length: Math.ceil(length / 10) - 1 }, (_, k) => (k + 1) * 10)

/**
 * Section 3: section 2's working, for a rise, as two bars (review, 2026-12-07).
 *
 * On top, the new price: all of it, (100 + v)%, marked in tens right to its
 * end, with a firm edge where 100% stops and the rise begins. Under it, the
 * price before, built from 1% as section 2 built the original: the line
 * between the bars finds 1%, and the lower bar grows to 100% under the part of
 * the top bar it matches. Last, the section's trap on the same numbers: v% of
 * the NEW price taken off, which takes off too much.
 *
 * The first try (2026-12-06) was one bar cut into 1% parts, with the rise
 * dropping away: 1% at this scale is a hairline, and the label under the whole
 * bar read as the 100%.
 */
export function riseBar(before: number, v: number | undefined): RenderedGrid {
  if (v === undefined) {
    return barModelGrid({
      x: AX_RISE,
      y: AY_RISE,
      bars: [{ y: RISE_LOW, height: 20, pieces: [{ from: 0, to: 100, fill: 'removed' }], dividers: tenths(100) }],
      labels: [above(50, RISE_LOW + 20, '100% = the price before — not known yet', AX_RISE)],
    })
  }
  const all = 100 + v
  const now = (before * all) / 100
  const known = PAUSE
  const onePct = known + 0.8
  const build = onePct + 0.8
  const whole = build + GROW * 1.5
  const takenOff = `taking ${v}% of ${money(now)} off: ${about((now * (100 - v)) / 100)}, not ${money(before)}`
  return barModelGrid({
    x: AX_RISE,
    y: AY_RISE,
    bars: [{
      // The new price. Two pieces, so the edge between them — where 100%
      // stops — is drawn in full ink, not as one more faint tenth.
      y: RISE_TOP,
      height: 20,
      pieces: [{ from: 0, to: 100, fill: 'light' }, { from: 100, to: all, fill: 'light' }],
      dividers: tensUpTo(all),
    }, {
      // The price before, grown from nothing once 1% is known.
      y: RISE_LOW,
      height: 20,
      pieces: [{ from: 0, to: 100, fill: 'shaded', grow: { from: 0, start: build, end: whole } }],
      dividers: tenths(100),
    }],
    labels: [
      // Over the whole top bar, and saying it is the whole of it.
      { ...above(all / 2, RISE_TOP + 20, `new price: ${all}% = ${money(now)}`, AX_RISE), appear: known },
      { ...below(all / 2, RISE_TOP, `1% = ${money(now)} ÷ ${all} = ${money(before / 100)}`, AX_RISE), appear: onePct },
      { ...below(50, RISE_LOW, `100% = 100 × ${money(before / 100)} = ${money(before)}`, AX_RISE), appear: whole },
      { ...below(100, RISE_LOW, takenOff, AX_RISE, 2), appear: whole + 0.6 },
    ],
  })
}

// ─── Section checks ──────────────────────────────────────────────────────────

/**
 * "A bike costs £a. In a sale, its price is reduced by p%. After the sale, the
 * shop increases the sale price by p%. How much does the bike cost now?" (d3,
 * percentage_change — a forward question, so not tagged with this skill)
 *
 * Section 1 exactly, in its own order. Its first trap is the section's
 * misconception: back to £a.
 */
const Q_SALE_THEN_BACK = 'e46897e7-f5c7-4b64-b7bf-a5a20df538ba'
/**
 * "In a sale, all prices are reduced by p%. A coat costs £s in the sale. Work
 * out the original price of the coat." (d3) Its traps: p% of the sale price
 * added back, p% taken off again, the sale price read as the part taken off,
 * the increase multiplier, and the percentage as a divisor.
 */
const Q_COAT = 'df3e167c-8d4a-4d1e-a492-1365a2b34a63'
/**
 * "The price of a train season ticket goes up by p%. It now costs £n. Work out
 * the price before the increase." (d3) A trap for every way back that is not
 * dividing by the multiplier, the three this section names among them.
 */
const Q_SEASON_TICKET = 'e04a7bbd-fc07-46ef-a4e4-5136aa7f07b6'
/**
 * "The price of a sofa is increased by a%. Later, the new price is reduced by
 * b%. The sofa now costs £f. Work out the price before the increase." (d4)
 * Pairs that never cancel, so "they cancel" never scores.
 */
const Q_SOFA = 'b0cea533-4483-4f15-9e89-c975db615673'

// ─── The numbers, per section ────────────────────────────────────────────────
//
// Scenarios rather than free parameters, so the whole space is 4 × 4 × 4 × 3
// draws that the tests can walk. Every amount is exact to the penny.

/**
 * Section 1: [price, percentage]. A multiple of 100, so the round trip, start
 * × (1 − (P/100)²), is whole pence for ANY percentage the student types.
 */
const S1 = [[200, 20], [300, 10], [400, 25], [500, 20]] as const
/**
 * Section 2: [original, percentage off]. Never an original of 100 − P: then
 * 1% of it is the multiplier — 80p and × 0.8 at £80 and 20% off — and the two
 * read as one number. Never 50%, where the sale price read as the part taken
 * off lands on the answer.
 */
const S2 = [[120, 15], [60, 25], [140, 30], [180, 40]] as const
/**
 * Section 3: [price before, rise, Sam's price before, Sam's rise]. Sam's
 * question is a different one from the section's, so the mistake block is not
 * a second look at numbers already worked. Sam's rise is never 50%, where
 * "find 50%, not 50%" would be one of the reasons offered, and Sam's slip is
 * never worth £(100 − rise): at £300 and 25%, "find 75%" sat beside "£75".
 */
const S3 = [[80, 20, 150, 40], [60, 50, 160, 25], [120, 25, 50, 20], [240, 20, 150, 40]] as const
/**
 * Section 4: [rise, fall, price before], chosen so that adding the two
 * percentages also lands on whole pounds — it reads as a real answer, as it
 * does to a student who makes the mistake, rather than as a slip.
 */
const S4 = [[20, 10, 550], [10, 20, 450], [50, 20, 650]] as const

// ─── Stage 1: putting the sale back on ───────────────────────────────────────

function stageSaleThenBack(p: Params): Stage {
  const [start, q] = S1[p.s1]
  const sale = (start * (100 - q)) / 100
  const backOn = (sale * q) / 100
  const back = sale + backOn
  return {
    title: 'Putting the sale back on',
    // The SALE price goes up, not the original: said in so many words, since
    // "puts the price back up" read as the original's price (review, 2026-12-06).
    ask: `A bike costs ${money(start)}. In a sale, its price comes down by ${q}%. After the sale, the `
      + `shop increases the sale price by ${q}%. Where does the price end up?`,
    predict: {
      prompt: `After ${q}% off, and then the sale price up by ${q}%, the bike costs…`,
      on: {
        kind: 'choice',
        options: [`less than ${money(start)}`, `exactly ${money(start)}`, `more than ${money(start)}`],
        correct: 0,
        wrong: [
          '',
          'Almost everybody says that — it feels as if putting the percentage back on should undo '
            + `taking it off. It does not: the bike ends on ${money(back)}.`,
          `It goes back up, but not past where it started: the bike ends on ${money(back)}.`,
        ],
      },
      right: `It ends on ${money(back)}, below where it started — and most people say ${money(start)}.`,
      // The working AND the reason, in this draw's money; the sentence asks
      // for the reason in general.
      explain: [
        `Down ${q}%: ${q}% of ${money(start)} is ${money(start - sale)}, so the sale price is ${money(sale)}.`,
        `Up ${q}%: now it is ${q}% of ${money(sale)}, which is ${money(backOn)} — so the price goes back `
          + `up to ${money(back)}.`,
        `${q}% of ${money(sale)} is less than ${q}% of ${money(start)}, because ${money(sale)} is the smaller `
          + `amount. Less goes back on than came off, so the bike ends ${money(start - back)} short.`,
      ],
    },
    axes: { x: AX_WHOLE, y: AY_TWO },
    control: {
      name: 'percentage',
      // The page pictures the value tried; the student is not drawing.
      verb: 'try',
      render: (drawn, current) => downThenUpBars(start, drawn[current]),
      prompt: 'Pick a percentage. The price comes down by that in the sale, then the sale price goes up '
        + 'by the same percentage — does it ever get back?',
      // Any whole percentage up to 100, as in percentage change: 100% off then
      // 100% back on leaves nothing, because there is nothing to take 100% OF.
      hint: 'Any whole percentage from 1 to 100.',
      domain: { min: 1, max: 100, step: 1 },
      suggest: [10, 50],
      label: v => `down ${v}% then up ${v}%`,
      coverage: drawn => {
        if (new Set(drawn).size < 2) return 'One bar could be a fluke. Try another percentage.'
        if (!drawn.some(v => v >= 40)) return 'Now try a big one — 40% or more — and see whether the gap stays small.'
        return null
      },
    },
    conclude: {
      sentence: [
        'Putting the same percentage back on leaves the price ',
        ', because the percentage put back on is worked out on ',
        '.',
      ],
      slots: [
        {
          options: ['below where it started', 'back where it started', 'above where it started'],
          correct: 0,
          diagnosis: [
            '',
            'The lower bar shows it: it stops short of the dashed line, every time, for every '
            + 'percentage you tried. Putting the percentage back on never quite undoes taking it off.',
            'Every lower bar you made stops short of the dashed line, never past it.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base', ''],
        },
        {
          options: ['the sale price, which is smaller', 'the price it started at'],
          correct: 0,
          diagnosis: [
            '',
            'The percentage put back on is a percentage of the price AFTER the sale — the shorter '
            + 'bar. The same percentage of a smaller amount is less money, so less goes back on than '
            + 'came off.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base'],
        },
      ],
      because: 'Taking a percentage off and putting the same percentage back on are not the same amount '
        + 'of money. The cut is worked out on the original price, and the rise on the sale price, '
        + 'which is smaller — so less goes back on than came off. To get back to the original, you '
        + 'need what the sale price is a percentage OF.',
    },
    // No naming card: "the original" needed no defining, and "an inverse" did
    // not quite fit (review, 2026-12-06).
    check: [
      {
        questionId: Q_SALE_THEN_BACK,
        because: 'This section exactly: down by a percentage in a sale, then back up by the same '
          + 'one. Its first trap is the section\'s misconception — back where it started — and the '
          + 'others are the sale price, the amount put back on, and the percentage added to the '
          + 'original price instead.',
      },
    ],
  }
}

// ─── Stage 2: what the sale price is a percentage of ─────────────────────────

function stageSalePrice(p: Params): Stage {
  const [original, q] = S2[p.s2]
  const left = 100 - q
  const sale = (original * left) / 100
  return {
    title: 'Back from a sale price',
    ask: `In a sale, a jacket costs ${money(sale)}. The sale took ${q}% off its original price. What `
      + 'was the original price?',
    predict: {
      prompt: 'The original price was…',
      on: {
        kind: 'choice',
        options: [money(original), money((sale * (100 + q)) / 100), money((sale * 100) / q)],
        correct: 0,
        wrong: [
          '',
          `${money((sale * (100 + q)) / 100)} adds ${q}% of the SALE price back on. But the ${q}% came off `
            + 'the original price, which is bigger — so it is not enough to get back.',
          `${money((sale * 100) / q)} treats ${money(sale)} as the ${q}% that came off. ${money(sale)} is `
            + 'what was LEFT after the sale.',
        ],
      },
      right: `${money(original)} — the sale price is ${left}% of it.`,
      explain: [
        `Taking ${q}% off leaves ${left}% of the original, so ${money(sale)} is ${left}% of the original price.`,
        `1% of the original is ${money(sale)} ÷ ${left} = ${money(original / 100)}.`,
        `100% is 100 × ${money(original / 100)} = ${money(original)}.`,
      ],
    },
    axes: { x: AX_WHOLE, y: AY_SALE },
    control: {
      name: 'discount',
      verb: 'try',
      render: (drawn, current) => saleBar(original, drawn[current]),
      prompt: 'The same jacket in other sales. Pick a percentage off, and watch the bar start from the '
        + 'sale price, find 1% of the original, and build back up to 100%.',
      // Not 100: a jacket given away has a sale price of nothing, and nothing
      // is 0% of every price — there is no 1% to find.
      hint: 'Any whole percentage from 1 to 99.',
      domain: { min: 1, max: 99, step: 1 },
      suggest: [10, 45],
      label: v => `${v}% off`,
      coverage: drawn => (new Set(drawn).size < 2
        ? 'Try a second discount — one bar shows you nothing about what stays the same.'
        : null),
    },
    conclude: {
      sentence: ['The sale price is ', ' of the original, so to find the original you ', '.'],
      slots: [
        {
          options: ['100% − the percentage off', 'the percentage off', '100%'],
          correct: 0,
          diagnosis: [
            '',
            'That is the part that came OFF — the dashed end of the bar. The sale price is the part '
            + 'that is left, the shaded part.',
            'The original is 100%. The sale price is what is left once the percentage has come off, '
            + 'so it is less than 100% of the original.',
          ],
          misconception: ['', 'part_used_as_whole', ''],
        },
        {
          options: [
            'divide by that percentage to find 1%, then multiply by 100',
            'add the percentage off back on to the sale price',
          ],
          correct: 0,
          diagnosis: [
            '',
            'Adding it back on falls short: the percentage off was of the original, and the sale price '
            + 'is smaller. Under the bar, the sale price is divided by its OWN percentage, the part left.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base'],
        },
      ],
      because: 'The original is 100%, and the sale price is what is left of it after the cut. Once you '
        + 'know what percentage of the original you have, dividing by that percentage gives 1% of the '
        + 'original — the same 1% whatever the discount, because the original has not changed — and 100 '
        + 'of those is the original.',
    },
    naming: {
      term: 'a reverse percentage',
      means: 'Working back from an amount AFTER a percentage change to the amount before it — what you '
        + 'have just done with the jacket, from its sale price to its original price.',
      elsewhere: 'Shops do it to check a discount, and accountants to take the VAT back out of a bill: '
        + 'a total with 20% VAT in it is 120% of the price before.',
      onThePaper: 'In a sale, a jacket costs £68. This is 15% less than its usual price. Work out its '
        + 'usual price.',
    },
    check: [
      {
        questionId: Q_COAT,
        because: 'A sale price back to the original, straight — this section\'s question in another '
          + 'shop. Its traps include both wrong answers the section rules out: the percentage of the '
          + 'sale price added back on, and the sale price read as the part taken off.',
      },
    ],
  }
}

// ─── Stage 3: undoing a rise in one step ─────────────────────────────────────

function stageUndoRise(p: Params): Stage {
  const [old, q, samOld, r] = S3[p.s3]
  const m = 1 + q / 100
  const now = old * m
  const samNow = samOld * (1 + r / 100)
  const samPart = (samNow * r) / 100
  const samAnswer = samNow - samPart
  const sam: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Sam worked out a price before a ${r}% rise like this. Which is the first line that is wrong?`,
    start: `After a ${r}% rise, a price is ${money(samNow)}.`,
    lines: [
      { move: 'What the question says', line: `price before + ${r}% of the price before = ${money(samNow)}` },
      { move: `Work out the ${r}%`, line: `${r}% of ${money(samNow)} = ${money(samPart)}` },
      { move: 'Take it off', line: `price before = ${money(samNow)} − ${money(samPart)}` },
      { move: 'Work it out', line: `price before = ${money(samAnswer)}` },
    ],
    wrongAt: 1,
    notHere: [
      `That one is right: the price before, plus ${r}% of it, makes ${money(samNow)}. Look further on.`,
      '',
      `Taking off what the line before found follows from it. The slip is earlier.`,
      `${money(samNow)} − ${money(samPart)} is ${money(samAnswer)}, so that follows from the line before. `
        + 'The slip is earlier.',
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `The ${r}% should be of the price before, not of ${money(samNow)}`,
        `It should have found ${100 - r}% of ${money(samNow)}, not ${r}%`,
        `${r}% of ${money(samNow)} is not ${money(samPart)}`,
      ],
      correct: 0,
      wrong: [
        '',
        `${100 - r}% of ${money(samNow)} is the same ${money(samAnswer)} Sam reached, by the same `
          + 'mistake: it is still a percentage of the price after the rise.',
        `It is — the arithmetic is right. What is it a percentage OF?`,
      ],
      misconception: ['', 'percentage_from_the_wrong_base', ''],
    },
    fix: [
      `The ${r}% was ${r}% of the price before, which is not known yet — so it cannot be worked out from `
        + `${money(samNow)}. Instead, ${money(samNow)} is ${100 + r}% of the price before: `
        + `${money(samNow)} ÷ ${dec(1 + r / 100)} = ${money(samOld)}.`,
      `Check: ${money(samOld)} × ${dec(1 + r / 100)} = ${money(samNow)} ✓ — and Sam's answer fails it: `
        + `${money(samAnswer)} × ${dec(1 + r / 100)} = ${money(samAnswer * (1 + r / 100))}, not ${money(samNow)}.`,
    ],
  }
  return {
    title: 'Undoing a rise in one step',
    ask: `A gym membership goes up by ${q}%, and now costs ${money(now)}. What did it cost before the rise?`,
    predict: {
      prompt: 'Before the rise it cost…',
      on: {
        kind: 'choice',
        options: [money(old), money((now * (100 - q)) / 100), money(now / (1 - q / 100)), money(now / q)],
        correct: 0,
        wrong: [
          '',
          `${money((now * (100 - q)) / 100)} takes ${q}% of ${money(now)} off. But the ${q}% that went on was `
            + `${q}% of the price before, which is less than ${money(now)} — so ${q}% of ${money(now)} takes `
            + 'off too much.',
          `${money(now / (1 - q / 100))} divides by ${dec(1 - q / 100)}, the multiplier for a ${q}% DECREASE. `
            + 'The price went up, so that takes it further up, not back.',
          `${money(now / q)} divides by ${q}, the percentage itself. A percentage is not a multiplier.`,
        ],
      },
      right: `${money(old)} — ${money(now)} is ${100 + q}% of it.`,
      // Section 2's route first, since it is the same idea (review,
      // 2026-12-06), then the one step it comes to.
      explain: [
        `As in section 2, through 1%: ${money(now)} is 100% + ${q}% = ${100 + q}% of the price before, so `
          + `1% = ${money(now)} ÷ ${100 + q} = ${money(old / 100)}, and 100% = ${money(old)}.`,
        `In one step: ${100 + q}% is × ${dec(m)}, so going back is ${money(now)} ÷ ${dec(m)} = ${money(old)}.`,
        `Check it forwards: ${money(old)} × ${dec(m)} = ${money(now)}.`,
      ],
    },
    axes: { x: AX_RISE, y: AY_RISE },
    control: {
      name: 'rise',
      verb: 'try',
      render: (drawn, current) => riseBar(old, drawn[current]),
      prompt: `Try other rises on the same membership, starting from ${money(old)} each time. The diagram `
        + 'works back from the new price, the same way as section 2. The table compares two ways back: '
        + 'dividing by the multiplier, and taking the percentage off.',
      hint: 'Any whole percentage from 1 to 100.',
      domain: { min: 1, max: 100, step: 1 },
      suggest: [10, 60],
      label: v => `a rise of ${v}%`,
      row: v => {
        const k = 1 + v / 100
        return [`${v}%`, money(old * k), `÷ ${dec(k)} = ${money(old)}`, about(old * k * (1 - v / 100))]
      },
      coverage: drawn => (new Set(drawn).size < 2
        ? 'Try a second rise — one row could be a coincidence.'
        : null),
    },
    observe: {
      // Four short columns, for a phone: the two ways back are the point, side
      // by side, and five columns put them off the edge of a 302px column
      // (seen at 375px, 2026-12-06). The multiplier lives in the division.
      headers: ['rise', 'new price', '÷ multiplier', '− rise %'],
    },
    blocks: [sam],
    conclude: {
      // Plain words, in the section's own terms (review, 2026-12-07: "To undo a
      // percentage increase, …, because the percentage was worked out on …"
      // was not clear).
      sentence: ['To find the price before a rise, ', '. The rise was a percentage of ', '.'],
      slots: [
        {
          options: [
            'divide the new price by the multiplier',
            'take the percentage of the new price off',
            'divide the new price by the percentage',
          ],
          correct: 0,
          diagnosis: [
            '',
            'That is the last column of your table, and it never lands back on the price you started '
            + 'from. It is what Sam did.',
            'A percentage is not a multiplier. In your table, it is the new price ÷ the multiplier that '
            + 'gets back to the start, every time.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base', ''],
        },
        {
          // "before it", not "before": the working says "150% of the price
          // before", and a blank it fills word for word is a blank given away.
          options: ['the price before it', 'the new price'],
          correct: 0,
          diagnosis: [
            '',
            `A ${q}% rise adds ${q}% of the price before. The new price is bigger, so ${q}% of it is more `
            + 'than was added.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base'],
        },
      ],
      because: 'The new price is (100 + the rise)% of the price before. Dividing by (100 + the rise) '
        + 'gives 1%, and × 100 gives the price before — the same as dividing by the multiplier. That is '
        + 'why the "÷ multiplier" column of your table lands back every time. Taking the percentage off '
        + 'the new price takes off too much, because the new price is bigger than the price before. '
        + 'It works for a decrease too: a price after 20% off, ÷ 0.8, is the original.',
      algebraLead: 'In symbols, with P for the percentage. Going forwards multiplies; going back divides by '
        + 'the same number:',
      algebra: 'new = before × (1 + {P/100})\n'
        + 'before = new ÷ (1 + {P/100})',
    },
    naming: {
      label: 'Worth knowing',
      term: 'run it forwards',
      means: 'To check a reverse percentage, run your answer forwards: multiply it by the multiplier and '
        + 'see whether you land on the amount you were given. That is how Sam\'s mistake shows itself: '
        + 'run forwards, the answer does not get back to the price in the question.',
      elsewhere: 'Every receipt with VAT on it can be checked this way: the price before VAT × 1.2 must '
        + 'come to the total.',
      onThePaper: 'A TV costs £504 including VAT at 20%. Work out the cost of the TV before VAT was added.',
    },
    check: [
      {
        questionId: Q_SEASON_TICKET,
        because: 'A price before a rise, straight. It has a trap for each wrong way back this section '
          + 'names — the percentage of the new price taken off, the decrease multiplier, the '
          + 'percentage itself as a divisor — and for running it forwards instead.',
      },
    ],
  }
}

// ─── Stage 4: two changes, one at a time ─────────────────────────────────────

/** A several-box control's values: [rise, fall] in per cent. */
const CHANGE = { min: 1, max: 99, step: 1 }
const BASE = baseFor(CHANGE.max)
const changes = (v: number) => splitInputs(v, 2, BASE) as [number, number]
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)

function stageTwoChanges(p: Params): Stage {
  const [a, b, old] = S4[p.s4]
  const up = 1 + a / 100
  const down = 1 - b / 100
  const both = up * down
  const now = old * both
  const mid = old * up
  const added = now / (1 + (a - b) / 100)
  const eachBack = now * (1 + b / 100) * (1 - a / 100)
  return {
    title: 'Two changes, one at a time',
    ask: `The price of a games console goes up by ${a}%. Later, the new price comes down by ${b}%. It now `
      + `costs ${money(now)}. What did it cost before both changes?`,
    predict: {
      prompt: 'Before both changes it cost…',
      on: {
        kind: 'choice',
        options: [money(old), money(added), money(eachBack)],
        correct: 0,
        wrong: [
          '',
          `${money(added)} treats the two changes as one change of ${signed(a - b)}%. But the ${b}% came off `
            + 'the price after the rise, not the price before it — the two percentages are of different '
            + 'amounts, so they cannot be added.',
          `${money(eachBack)} puts ${b}% of ${money(now)} back on, then takes ${a}% of that off. Each of those `
            + 'is a percentage of the price AFTER a change — and each change was a percentage of the price '
            + 'before it.',
        ],
      },
      right: `${money(old)}.`,
      // One change at a time, the last one first (the reviewer, 2026-12-06).
      // Dividing once by both multipliers is the aside, not the method.
      explain: [
        `Undo the last change first. Down ${b}% multiplied the price by ${dec(down)}, so before the fall it `
          + `was ${money(now)} ÷ ${dec(down)} = ${money(mid)}.`,
        `Then undo the rise. Up ${a}% multiplied the price by ${dec(up)}, so before the rise it was `
          + `${money(mid)} ÷ ${dec(up)} = ${money(old)}.`,
      ],
    },
    control: {
      name: 'the two changes',
      verb: 'try',
      inputs: ['rise', 'fall'],
      inputUnit: '%',
      prompt: `The same console, starting from ${money(old)}, with two changes of your own. Set the rise `
        + 'and the fall, then compare undoing them one at a time with undoing the two percentages added '
        + 'together, in the last column.',
      hint: 'Any whole percentages from 1 to 99.',
      domain: CHANGE,
      // Two worth seeing: a pair that does cancel, and the same percentage
      // both ways, where adding the percentages says nothing changed.
      suggest: [joinInputs([25, 20], BASE), joinInputs([10, 10], BASE)],
      label: v => {
        const [r, f] = changes(v)
        return `up ${r}% then down ${f}%`
      },
      row: v => {
        const [r, f] = changes(v)
        const k = (1 + r / 100) * (1 - f / 100)
        return [
          `+${r}%, −${f}%`,
          about(old * k),
          `÷ ${dec(1 - f / 100)} = ${money(old * (1 + r / 100))}`,
          `÷ ${dec(1 + r / 100)} = ${money(old)}`,
          about((old * k) / (1 + (r - f) / 100)),
        ]
      },
      coverage: drawn => (new Set(drawn).size < 2
        ? 'Try a second pair of changes — one row could be a coincidence.'
        : null),
    },
    observe: {
      // The fall undone, then the rise: the price in between, then the price
      // before both. Then the two percentages added, which never lands back.
      headers: ['changes', 'price now', 'undo the fall', 'undo the rise', '% added'],
    },
    conclude: {
      sentence: [
        'To undo two percentage changes, ',
        ', because ',
        '.',
      ],
      slots: [
        {
          options: [
            'undo them one at a time, dividing by each one\'s multiplier',
            'add the percentages and undo that as one change',
          ],
          correct: 0,
          diagnosis: [
            '',
            'That is the last column of your table, and it never lands back on the price you started '
            + 'from — not even when the two percentages are the same.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base'],
        },
        {
          options: [
            'each change was a percentage of the amount just before it',
            'both changes were percentages of the original amount',
          ],
          correct: 0,
          diagnosis: [
            '',
            'Only the first change is a percentage of the original. The second is a percentage of the '
            + 'amount after the first change — which is why the percentages cannot be added, and each '
            + 'change is undone on the amount it was a percentage of.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base'],
        },
      ],
      because: 'Each change multiplied whatever was there at the time by its own multiplier, so dividing by '
        + 'that multiplier takes the price back exactly one step. Undoing the fall gives the price after '
        + 'the rise, and undoing the rise from there gives the price before both. Last first is not a rule '
        + '— dividing in the other order lands on the same answer — but it makes the amount in between a '
        + 'real price. Adding the percentages treats the second change as a percentage of the original, '
        + 'and it was not.',
      algebraLead: 'In symbols, with R for the rise and F for the fall, both in per cent, undoing the last '
        + 'change first:',
      algebra: 'after the rise = now ÷ (1 − {F/100})\n'
        + 'before = after the rise ÷ (1 + {R/100})',
    },
    aside: {
      head: 'Or in one division',
      body: `The two divisions can be done as one: ÷ ${dec(down)} and then ÷ ${dec(up)} is the same as `
        + `dividing once by ${dec(up)} × ${dec(down)} = ${dec(both)}, and ${money(now)} ÷ ${dec(both)} = `
        + `${money(old)}. It is quicker on a calculator. One at a time shows you the price in between, and `
        + 'each step is a single change you already know how to undo.',
    },
    check: [
      {
        questionId: Q_SOFA,
        because: 'This section exactly: a rise, then a fall, and the price before both. Its traps are '
          + 'the percentages added, each change undone with the opposite percentage, only one of the two '
          + 'undone, and both run forwards again.',
      },
    ],
  }
}

export const reversePercentageInvestigation: Investigation = {
  skillId: 'reverse_percentage',
  title: 'Working Back from a Percentage Change',
  invite: 'you undo percentage changes yourself, and find out why the obvious way back does not work.',
  underConstruction: 'New, and still being checked.',
  outcomes: {
    lead: 'A sale price, a bill with VAT added, pay after a rise — the amount you are shown has usually '
      + 'had a percentage applied already. Working back to what it was before is one of the commonest '
      + 'percentage questions on the paper, and one of the most often got wrong: the obvious way back '
      + 'gives an answer that looks right and is not.',
    // explain (understand), find, calculate, work (apply).
    points: [
      'explain why putting the same percentage back on does not undo a percentage change',
      'find the original amount from a sale price, through 1% of the original',
      'calculate the amount before a percentage increase by dividing by the multiplier',
      'work back through two percentage changes, undoing them one at a time',
    ],
  },
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2] },
    // Three different percentages across the first three sections, so one
    // section's arithmetic cannot be carried into the next.
    //
    // And none of section 3's answers on offer is section 2's answer: £180
    // was the jacket's original price and, a section later, a wrong price
    // for the gym (seen live, 2026-12-06).
    valid: p => {
      const pcs = [S1[p.s1][1], S2[p.s2][1], S3[p.s3][1]]
      const [old, q] = S3[p.s3]
      const now = old * (1 + q / 100)
      const offered = [old, (now * (100 - q)) / 100, now / (1 - q / 100), now / q].map(x => Math.round(x * 100))
      return new Set(pcs).size === 3 && !offered.includes(S2[p.s2][0] * 100)
    },
  },
  build: p => [stageSaleThenBack(p), stageSalePrice(p), stageUndoRise(p), stageTwoChanges(p)],
  /**
   * The handover: section 3's question with the numbers left untidy — any
   * price, any rise from 10% to 50% — so the answer is rounded to the penny
   * and a calculator is the only sensible way in, as on most papers.
   */
  transferQuestionIds: ['4481278a-14a9-479b-892b-703af0d87e97'],
  questionSections: {
    // A price before a rise, any price: section 3's question with untidy numbers.
    '4481278a-14a9-479b-892b-703af0d87e97': 3,
  },
}
