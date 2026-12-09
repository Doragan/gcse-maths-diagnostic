import type { Investigation, Params, Stage, Block } from './types'
import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { CELL } from '../../lib/questions/gridSvg'
import {
  barModelGrid, distanceTimeGrid, fitLabel, labelHalfWidth, type BarModel, type Trace,
} from '../../lib/skills/investigationFigures'
import { baseFor, joinInputs, splitInputs } from '../../lib/skills/investigation'
import { AX_WHOLE, dec, money } from './percentageChange'

// ─────────────────────────────────────────────────────────────────────────────
// Growth and decay — the ninth investigation (doc 35 §6: "repeated multiplying,
// not adding").
//
// Percentage change ends on two changes in a row multiplying; this is the same
// change made again and again, once a year. Three things to discover:
//
//   1. 5% a year for 3 years is × 1.05 three times, not 15% added once — each
//      year's interest is a percentage of a bigger amount (simple interest, and
//      the percentage × the years, are the same wrong number);
//   2. a value falling by 20% a year never reaches zero, and the multiplier is
//      what is LEFT, 0.8, not the 0.2 that goes;
//   3. the same multiplier n times is a power — which then answers "how many
//      years until…", the Higher question, by trying values.
//
// MULTIPLIERS, ON PURPOSE (user, 2026-12-07). Percentage tutorials otherwise
// teach through 1% with the multiplier as a shortcut; here the user decided
// multipliers "really should be used", because a change repeated n times is a
// power and 1% cannot write one. Section 1 says once, in its aside, that it
// could be done through 1% — the multiplier just makes it easier.
//
// ONE AT A TIME, STILL. The earlier decision that two different changes are
// undone one at a time is untouched: sections 1 and 2 work year by year, one
// change on the amount just before it, and section 3 writes those same steps,
// counted, as a power. Nothing here combines two different multipliers.
//
// Section 1 is a line graph: the account's value curving up away from simple
// interest's straight line. Section 2 draws the value, a bar a year, with the
// same kind of line graph under it. Sections 3 and 4 are tables, because
// what they compare is many years at once.
// ─────────────────────────────────────────────────────────────────────────────

/** "⁴" for 4: a power in a table cell or an option, which cannot carry markup. */
export function sup(n: number): string {
  return String(n).split('').map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(d)]).join('')
}

/** "1 year", "3 years". */
const yearsWord = (n: number) => (n === 1 ? '1 year' : `${n} years`)

/**
 * The value at the end of each year, year 0 first, to the penny each year —
 * the way a bank pays interest. Rounding each year keeps every label's sum
 * exact: last year's value plus this year's interest IS this year's value.
 */
export function yearByYear(start: number, rate: number, years: number): number[] {
  const out = [start]
  for (let k = 1; k <= years; k++) out.push(Math.round(out[k - 1] * (100 + rate)) / 100)
  return out
}

/** A multiplier's power, said as a decimal: exact when it stops by 4 places, else "≈". */
const powerText = (m: number, n: number) => {
  const v = m ** n
  return Math.abs(v * 10000 - Math.round(v * 10000)) < 1e-6 ? dec(v) : `≈ ${dec(v)}`
}

// ─── Figures: a bar per year ─────────────────────────────────────────────────
//
// Rows, one per year, the start at the top: each year's bar is the one above
// it with this year's change on the end. Under them, the section's trap as a
// bar of its own — the same amount every year. The widest bar is WIDE units
// long, and the rest of the width holds each row's amount.

/** At most this many years on the picture, so every row fits on a phone. */
export const MAX_YEARS = 8
const WIDE = 50
const H = 5
const PITCH = 9
/** The bottom edge of the trap's bar, and of the last year's. */
const TRAP_Y = 8
const LAST_Y = 22
/** Seconds between one year's bar and the next. */
const STEP = 0.5

const rowY = (k: number, n: number) => LAST_Y + (n - k) * PITCH
/** Tall enough for n years' rows; steps match x's, as a bar model needs. */
const yAxis = (n: number) => ({ min: 0, max: Math.ceil((rowY(0, n) + H + 4) / 10) * 10, step: 10, label: '' })

/** A label just right of x, on the middle of the row whose bottom is y. */
const rightOf = (x: number, y: number, text: string, appear?: number): GridLabel => ({
  x, y: y + H / 2, text, dx: labelHalfWidth(text) + 5, dy: 4, ...(appear !== undefined ? { appear } : {}),
})

/** The first year that taking the same amount off every year leaves nothing, or null if it never does in `years`. */
export function goneBy(rate: number, years: number): number | null {
  const k = Math.ceil(100 / rate)
  return k <= years ? k : null
}

/**
 * Section 2: decay, year by year, over the same amount taken off every year.
 *
 * Each row shrinks from the bar above it, and the part that goes is smaller
 * every year, because it is a percentage of a shorter bar — so no row ever
 * reaches nothing. The bottom bar takes the first year's loss off every year,
 * and runs out.
 */
export function decayBars(start: number, rate: number | undefined, years: number | undefined): RenderedGrid {
  if (rate === undefined || years === undefined) {
    return barModelGrid({
      x: AX_WHOLE,
      y: yAxis(1),
      bars: [{ y: rowY(0, 1), height: H, pieces: [{ from: 0, to: WIDE, fill: 'shaded' }] }],
      labels: [rightOf(WIDE, rowY(0, 1), `start: ${money(start)}`)],
    })
  }
  const v = yearByYear(start, -rate, years)
  const each = Math.round(start * rate) / 100
  const w = (x: number) => (x * WIDE) / start
  const bars: BarModel[] = []
  const labels: GridLabel[] = []
  for (let k = 0; k <= years; k++) {
    const y = rowY(k, years)
    const at = k * STEP
    if (k === 0) {
      bars.push({ y, height: H, pieces: [{ from: 0, to: WIDE, fill: 'shaded' }] })
      labels.push(rightOf(WIDE, y, `start: ${money(start)}`))
      continue
    }
    bars.push({
      y,
      height: H,
      appear: at,
      pieces: [
        // Last year's value, shrinking to this year's; then the part lost
        // shows where it was.
        { from: 0, to: w(v[k]), fill: 'shaded', grow: { from: w(v[k - 1]), start: at + 0.1, end: at + 0.45 } },
        { from: w(v[k]), to: w(v[k - 1]), fill: 'removed', appear: at + 0.45 },
      ],
    })
    labels.push(rightOf(w(v[k - 1]), y, `${money(v[k])} (−${money(v[k - 1] - v[k])})`, at + 0.45))
  }
  const trapAt = (years + 1) * STEP
  const gone = goneBy(rate, years)
  const left = start - years * each
  bars.push({
    y: TRAP_Y,
    height: H,
    appear: trapAt,
    pieces: [
      { from: 0, to: w(Math.max(0, left)), fill: 'shaded' },
      { from: w(Math.max(0, left)), to: WIDE, fill: 'removed' },
    ],
    // One piece per year taken off, all the same, until there is nothing left.
    dividers: Array.from({ length: years }, (_, k) => w(start - (k + 1) * each)).filter(x => x > 0),
  })
  const trapText = gone === null
    ? `${money(each)} off every year: ${money(left)} left`
    : `${money(each)} off every year: gone by year ${gone}`
  labels.push({ x: fitLabel(WIDE / 2, trapText, AX_WHOLE), y: TRAP_Y, text: trapText, dy: 15, appear: trapAt })
  labels.push({ x: 0, y: rowY(0, years) + H, text: 'one bar a year', dx: labelHalfWidth('one bar a year'), dy: -5 })
  return barModelGrid({ x: AX_WHOLE, y: yAxis(years), bars, labels })
}

/** Section 2's stage axis: the years across, every one the boxes allow. Its graph fits each try (fitYears). */
export const YEARS_AXIS: RenderedAxis = { min: 0, max: MAX_YEARS, step: 1, label: 'years' }

/**
 * The years across, fitted to one try: the shortest of 2, 5, 10 or 20 years
 * that holds it, so the try is always at least half the width.
 *
 * Review round 3 (user, 2026-12-09): on an axis to the most the boxes allow,
 * two years was a stub in the corner of the graph. Always 10 columns, so the
 * picture keeps its size and shape — a grid draws at its container's width, so
 * fewer columns would blow the words up, and the end label for 8 years at 25%
 * (or 16 at 18%) is wider than 8 columns — and a short try gets finer ticks
 * instead: tenths or halves of a year. The points stay on whole years.
 */
export function fitYears(years: number): RenderedAxis {
  const [max, step] = ([[2, 0.2], [5, 0.5], [10, 1]] as const).find(([m]) => years <= m) ?? [GROWTH_YEARS, 2]
  return { min: 0, max, step, label: 'years' }
}

export const THOUSAND = 1000

/**
 * A value axis from £0 to `max` in at most six round steps, and what one unit
 * of it is worth in pounds. In £1000s once the ticks would reach five figures:
 * 12500 is too wide for the axis margin and runs into its label.
 */
export function moneyAxis(max: number): { axis: RenderedAxis; per: number } {
  const per = max >= 10000 ? THOUSAND : 1
  const top = max / per
  const step = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500]
    .find(s => top / s <= 6 && Number.isInteger(top / s)) ?? top / 4
  return { axis: { min: 0, max: top, step, label: per === 1 ? 'value (£)' : 'value (£1000s)' }, per }
}

/**
 * An x for a centred label on a graph: `fitLabel`, but never into the left
 * margin, which on a graph holds the value axis's numbers (a bar model has
 * none there, so `fitLabel` lets a label use it).
 */
function onGraph(x: number, text: string, axis: RenderedAxis): number {
  return Math.max(fitLabel(x, text, axis), axis.min + ((labelHalfWidth(text) + 4) * axis.step) / CELL)
}

/** The graph before a try: the axes, and where every try starts. */
function startOnly(start: number, x: RenderedAxis, y: { axis: RenderedAxis; per: number }): RenderedGrid {
  const text = `start: ${money(start)}`
  return distanceTimeGrid({
    x, y: y.axis, traces: [], labels: [{ x: 0, y: start / y.per, text, dx: labelHalfWidth(text) + 6, dy: 12 }],
  })
}

/**
 * Section 1 runs to 20 years, not section 2's 8: a line graph has no row per
 * year to fit on a phone, and the bend away from simple interest — the point
 * of the section — is a long-run thing. At 10% it is £343 on £2,000 after 6
 * years, and £6,655 after 20 (review round 2, 2026-12-08).
 */
export const GROWTH_YEARS = 20
export const GROWTH_YEARS_AXIS: RenderedAxis = { min: 0, max: GROWTH_YEARS, step: 2, label: 'years' }

/**
 * A value axis fitted to one try: £0 up to the first round amount at or past
 * `max` (1, 2, 2.5 or 5 × a power of ten a step), in at most eight steps —
 * tall enough, under 20 years in ten columns, for the curve's bend to show.
 *
 * Review round 2 (2026-12-08): one axis sized for the most the boxes allow
 * squashed every other try into its bottom corner, flat, so the bend away
 * from simple interest did not show.
 */
export function fitAxis(max: number): { axis: RenderedAxis; per: number } {
  let top = Infinity
  let step = 0
  for (let p = 10; p <= 1e7; p *= 10) {
    for (const s of [p, 2 * p, 2.5 * p, 5 * p]) {
      const t = Math.ceil(max / s) * s
      if (t / s <= 8 && t < top) [top, step] = [t, s]
    }
  }
  const per = top >= 10000 ? THOUSAND : 1
  return { axis: { min: 0, max: top / per, step: step / per, label: per === 1 ? 'value (£)' : 'value (£1000s)' }, per }
}

/**
 * Section 1's stage axes: the most the boxes allow, 25% for 20 years. The
 * graph itself fits each try (fitAxis).
 */
export const growthAxis = (start: number) => fitAxis((start * 1.25 ** GROWTH_YEARS) / 0.85)

/**
 * Section 1: the account's value year by year, against simple interest's.
 *
 * Review round 2 (user, 2026-12-08): the interest bars still did not show
 * compound interest growing quicker than simple, and the user chose a line
 * graph only. Both lines draw together, a year at a time from the same start:
 * simple interest's dashed and straight, the same amount every year; the
 * account's curving up away from it, because every year's interest is on a
 * bigger amount.
 *
 * One label, above the curve's end: its value and how far it is past simple
 * interest. The curve only rises from the left, so it stays below the words;
 * a label for the dashed line's end ran across the curve.
 */
export function growthGraph(start: number, rate: number | undefined, years: number | undefined): RenderedGrid {
  if (rate === undefined || years === undefined) return startOnly(start, GROWTH_YEARS_AXIS, fitAxis(2 * start))
  // Across to the try's own years (review round 3).
  const x = fitYears(years)
  const v = yearByYear(start, rate, years)
  const each = Math.round(start * rate) / 100
  const simple = v.map((_, k) => start + k * each)
  // The account always ends at or above simple interest, so its end sets the
  // top — with room above it for the words.
  const y = fitAxis(v[years] / 0.85)
  // Four seconds at most, however many years.
  const times = v.map((_, k) => k * Math.min(STEP, 4 / years))
  const at = (val: number) => val / y.per
  const traces: Trace[] = [
    { points: simple.map((val, k) => [k, at(val)] as const), times, style: 'dashed' },
    { points: v.map((val, k) => [k, at(val)] as const), times, style: 'live' },
  ]
  const end = v[years]
  const gap = Math.round((end - simple[years]) * 100) / 100
  // One year: both lines end on the same point.
  const text = gap === 0 ? `${money(end)}: the same as simple` : `${money(end)}: ${money(gap)} more than simple`
  return distanceTimeGrid({
    x,
    y: y.axis,
    traces,
    labels: [{ x: onGraph(years, text, x), y: at(end), text, dy: -12, appear: times[years] }],
  })
}

/** Section 2's value axis: from £0 to the price new. */
export const decayAxis = (start: number) => moneyAxis(start)

/**
 * Section 2: the same years as a line graph, under the bars and on their clock
 * (review round 1, user, 2026-12-08: "a traditional line graph"). Each year's
 * point drops as its bar finishes shrinking, so the curve flattening IS the
 * losses getting smaller. Then the same amount off every year, dashed, as the
 * bars' bottom row does: a straight line, which hits £0.
 */
export function decayGraph(start: number, rate: number | undefined, years: number | undefined): RenderedGrid {
  const y = decayAxis(start)
  if (rate === undefined || years === undefined) return startOnly(start, YEARS_AXIS, y)
  // Across to the try's own years (review round 3).
  const x = fitYears(years)
  const at = (val: number) => val / y.per
  const v = yearByYear(start, -rate, years)
  // Year 0 when the first bar starts to shrink; year k when the k-th has.
  const times = v.map((_, k) => (k === 0 ? STEP + 0.1 : k * STEP + 0.45))
  const each = Math.round(start * rate) / 100
  const trapAt = (years + 1) * STEP
  const endX = Math.min(years, 100 / rate)
  const endY = Math.max(0, start - years * each)
  const traces: Trace[] = [
    { points: [[0, at(start)], [endX, at(endY)]], times: [trapAt, trapAt + 0.6], style: 'dashed' },
    { points: v.map((val, k) => [k, at(val)] as const), times, style: 'live' },
  ]
  const valueText = money(v[years])
  const gone = goneBy(rate, years)
  // Where the dashed line ends: under its end while there is something left,
  // which is below the curve's. Once it reaches £0, just above the axis is
  // where the curve runs low (review round 2: it crossed the words), so the
  // words go in the top right corner, which the falling curve has left by
  // then — under a third of the start — and say what the bars say.
  const trapLabel: GridLabel = gone === null
    ? { x: onGraph(endX, `same amount off: ${money(endY)}`, x), y: at(endY), text: `same amount off: ${money(endY)}`, dy: 14 }
    : { x: onGraph(x.max, `same amount off: gone by year ${gone}`, x), y: y.axis.max, text: `same amount off: gone by year ${gone}`, dy: 12 }
  return distanceTimeGrid({
    x,
    y: y.axis,
    traces,
    labels: [
      // Above the end of the curve, which only falls from the left.
      { x: onGraph(years, valueText, x), y: at(v[years]), text: valueText, dy: -12, appear: times[years] },
      { ...trapLabel, appear: trapAt + 0.6 },
    ],
  })
}

// ─── Section checks ──────────────────────────────────────────────────────────

/**
 * "£P is invested at r% compound interest per year. Work out the value after
 * 2 years." (d3, DRAFT — scripts/draft-growth-and-decay.ts) Two years, so it
 * is section 1's year by year with nothing to raise to a power yet; its traps
 * are simple interest, the interest alone, one year only and the multipliers
 * added.
 */
const Q_TWO_YEARS = '5633972e-7719-45b3-aa33-ef3056ad2068'
/**
 * "A car is worth £P. Its value falls by r% each year. Work out its value
 * after 2 years." (d3, DRAFT) Its traps are the decrease used as the
 * multiplier, the same amount off both years, the amount lost, one year only
 * and the value going UP.
 */
const Q_CAR_TWO_YEARS = 'db65cf20-fe60-4953-8839-6dff53c7f059'
/** "£A is invested at r% compound interest per year. What is it worth after n years?" (d4, published) */
const Q_COMPOUND_N = '5336bd5e-7fa8-4fa8-9a67-387b9b684d0a'
/** "A car is bought for £A and depreciates at r% per year. What is it worth after n years?" (d4, published) */
const Q_DEPRECIATE_N = 'd4f45fda-7ebc-4059-9352-c5460ce823d5'
/**
 * "A machine is worth £P. Its value falls by r% each year. After how many
 * whole years will it first be worth less than £T?" (d4, DRAFT) Its traps are
 * the year before, simple depreciation's year, and the years until it has
 * LOST £T.
 */
const Q_HOW_MANY_YEARS = '5403a1b9-5cb7-4b91-a7ef-5b00bc120667'

// ─── The numbers, per section ────────────────────────────────────────────────
//
// Scenarios, so every draw can be walked. Every amount the predictions name
// is exact to the penny.

/** Section 1: [start, rate, years]. start × (1 + r/100)³ stops at the penny. */
const S1 = [[2000, 5, 3], [1000, 10, 3], [5000, 2, 3], [500, 20, 3]] as const
/**
 * Section 2: [start, loss, years], with loss × years = 100, so the same amount
 * off every year leaves exactly nothing — the "£0" everyone expects. Never a
 * loss of 50%, where the part lost and the part left are the same multiplier.
 */
const S2 = [[12000, 20, 5], [8000, 25, 4], [15000, 20, 5]] as const
/**
 * Section 2's mistake: [start, loss], two years. Jo's question is not the
 * section's, so the block is not a second look at numbers already worked.
 */
const JO = [[6000, 15], [9000, 30], [4000, 35]] as const
/**
 * Section 3: [start, rate]. Four years in the question, so the power is ⁴.
 * Every value up to 30 years stays under £10,000, so the table's five
 * columns stay as narrow as they can (on a 375px phone they scroll sideways).
 */
const S3 = [[2000, 3], [3000, 4], [1000, 6]] as const
/**
 * Section 4: [start, rate (− for a fall), target]. Chosen so the first year
 * past the target, the year before it and simple interest's year are three
 * different numbers: halving at 20% a year, simple's year IS the year before.
 */
const S4 = [[20000, -20, 5000], [4000, 8, 8000], [15000, -25, 3000]] as const

// ─── Stage 1: interest on interest ───────────────────────────────────────────

/** A several-box control's values: [rate, years]. */
const RATE_TIME_BASE = baseFor(50)
const rateTime = (v: number) => splitInputs(v, 2, RATE_TIME_BASE) as [number, number]
/** A rate-and-time control's refusal of more years than its picture has. */
const tooManyYears = (most: number) => (v: number) => (rateTime(v)[1] > most
  ? `Up to ${most} years here, so every year fits on the picture.`
  : null)

function stageInterest(p: Params): Stage {
  const [start, r, n] = S1[p.s1]
  const v = yearByYear(start, r, n)
  const m = 1 + r / 100
  const simple = start * (1 + (r * n) / 100)
  const end = v[n]
  // How far it has grown, as a percentage of the start: exact here, because
  // every S1 rate cubed stops by four decimal places.
  const grown = +(((end - start) / start) * 100).toFixed(4)
  return {
    title: 'Interest on interest',
    ask: `${money(start)} is put in a savings account paying ${r}% compound interest a year. After ${n} `
      + `years, has it grown by ${r * n}%?`,
    predict: {
      // The ask is about a percentage, so the options are percentages too
      // (review round 2, user, 2026-12-08: they were amounts of money).
      prompt: `After ${n} years, the money has grown by…`,
      on: {
        kind: 'choice',
        options: [`more than ${r * n}%`, `exactly ${r * n}%`, `less than ${r * n}%`],
        correct: 0,
        wrong: [
          '',
          `${r * n}% is ${r}% of the ${money(start)} put in, added every year — simple interest, which would end `
            + `on ${money(simple)}. But from the second year on, the ${r}% is of more than ${money(start)}: the `
            + `account ends on ${money(end)}, up ${grown}%.`,
          `Each year adds more than the year before, never less: the account ends on ${money(end)}, up ${grown}%.`,
        ],
      },
      right: `It ends on ${money(end)}: up ${money(end - start)}, which is ${grown}% of the ${money(start)} put `
        + `in — more than ${r * n}%.`,
      // Year by year, each year's interest named: the interest growing is the
      // point. The multiplier is how each year is done (user, 2026-12-07).
      explain: [
        `Adding ${r}% keeps all of the money and adds ${r}% more: 100% + ${r}% = ${100 + r}%, so each year `
          + `multiplies it by ${dec(m)}.`,
        ...v.slice(1).map((x, k) => `Year ${k + 1}: ${r}% of ${money(v[k])} is ${money(x - v[k])}, so `
          + `${money(v[k])} × ${dec(m)} = ${money(x)}.`),
        `Altogether it has grown by ${money(end - start)}, and ${money(end - start)} ÷ ${money(start)} × 100 = `
          + `${grown}% — not ${r * n}%.`,
      ],
    },
    axes: { x: GROWTH_YEARS_AXIS, y: growthAxis(start).axis },
    control: {
      name: 'the rate and the time',
      verb: 'try',
      inputs: ['rate', 'time'],
      inputUnit: ['% a year', 'years'],
      prompt: `The same ${money(start)}, in accounts of your own. Set the interest rate and how many years, and `
        + 'compare the account with simple interest, the dashed straight line.',
      hint: `Any whole percentage from 1 to 25, for 1 to ${GROWTH_YEARS} years.`,
      domain: { min: 1, max: 25, step: 1 },
      valid: tooManyYears(GROWTH_YEARS),
      suggest: [joinInputs([10, 5], RATE_TIME_BASE), joinInputs([10, 20], RATE_TIME_BASE)],
      label: x => {
        const [rate, years] = rateTime(x)
        return `${rate}% a year for ${yearsWord(years)}`
      },
      render: (drawn, current) => {
        const x = drawn[current]
        if (x === undefined) return growthGraph(start, undefined, undefined)
        const [rate, years] = rateTime(x)
        return growthGraph(start, rate, years)
      },
      // A percentage and a number of years, not a point on years × pounds.
      offAxes: true,
      coverage: drawn => {
        if (new Set(drawn).size < 2) return 'One account could be a fluke. Try another.'
        // The bend is a long-run thing: over a few years the two lines are close.
        if (!drawn.some(x => rateTime(x)[1] >= 15)) return 'Now try a long time — 15 years or more — and watch the gap.'
        return null
      },
    },
    conclude: {
      sentence: [
        'With compound interest, each year’s interest is a percentage of ',
        ', so after two years or more the money has grown by ',
        '.',
      ],
      slots: [
        {
          options: ['the amount at the start of that year', 'the amount first put in'],
          correct: 0,
          diagnosis: [
            '',
            'That is simple interest — the dashed straight line, the same amount added every year. The '
            + 'account’s line curves up away from it, because each year’s interest is a percentage of a bigger '
            + 'amount.',
          ],
          misconception: ['', 'simple_instead_of_compound'],
        },
        {
          options: ['more than the rate × the number of years', 'exactly the rate × the number of years'],
          correct: 0,
          diagnosis: [
            '',
            'The rate × the years is simple interest: where the dashed line ends. From the second year on, the '
            + 'account’s line climbs more steeply than the dashed one — the interest earns interest too — so it '
            + 'ends above it.',
          ],
          misconception: ['', 'simple_instead_of_compound'],
        },
      ],
      because: 'Each year the interest is added on, and the next year’s interest is worked out on the new, '
        + 'bigger amount — so the interest itself earns interest. Every year’s rise is bigger than the '
        + 'last, so the line curves upwards, and the longer it runs, the further it pulls ahead of simple '
        + 'interest’s straight line.',
      algebraLead: 'In symbols, with r for the rate in per cent. Each year multiplies by the same number:',
      algebra: 'after 1 year = start × (1 + {r/100})\n'
        + 'after 2 years = start × (1 + {r/100}) × (1 + {r/100})',
    },
    naming: {
      term: 'compound interest',
      means: 'Interest worked out each year on everything in the account at the time — the money put in '
        + 'and all the interest added so far. On your graph, that is why the line curves upwards: each year it climbs more than the last.',
      elsewhere: 'Savings accounts and loans both work this way — and so does a debt on a credit card, '
        + 'which is why one left unpaid grows faster every year. Interest only ever on the money first put '
        + 'in is called simple interest.',
      onThePaper: '£2,500 is invested at 3% compound interest per year. Work out the value of the '
        + 'investment after 4 years.',
    },
    aside: {
      head: 'Could you do it through 1%?',
      body: `Yes. 1% of ${money(start)} is ${money(start / 100)}. After a year the account holds 100% + ${r}% = `
        + `${100 + r}% of the money put in, so ${100 + r} × ${money(start / 100)} = ${money(v[1])}. The next year starts again from a new 1%, of `
        + `${money(v[1])}. It works, but it is two steps every year. Multiplying by ${dec(m)} is the same `
        + 'working in one step, which is why the rest of this page uses the multiplier.',
    },
    check: [
      {
        questionId: Q_TWO_YEARS,
        because: 'This section exactly: compound interest for two years, worked a year at a time. Its first '
          + 'trap is the section\'s misconception — simple interest, the percentage × the years.',
      },
    ],
  }
}

// ─── Stage 2: losing value every year ────────────────────────────────────────

function stageDecay(p: Params): Stage {
  const [start, r, n] = S2[p.s2]
  const v = yearByYear(start, -r, n)
  const m = 1 - r / 100
  const end = v[n]
  const lostOnly = start * (r / 100) ** n
  const [joStart, jr] = JO[p.s2]
  const joM = 1 - jr / 100
  const joWrong1 = (joStart * jr) / 100
  const joWrong2 = (joWrong1 * jr) / 100
  const joRight1 = joStart * joM
  const joRight2 = joRight1 * joM
  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo worked out the value of a machine after 2 years like this. Which is the first line that is wrong?`,
    start: `A machine is worth ${money(joStart)}. Its value falls by ${jr}% each year.`,
    lines: [
      { move: 'What the question says', line: `the value loses ${jr}% every year, for 2 years` },
      { move: 'The multiplier', line: `losing ${jr}% is × ${dec(jr / 100)}` },
      { move: 'After 1 year', line: `${money(joStart)} × ${dec(jr / 100)} = ${money(joWrong1)}` },
      { move: 'After 2 years', line: `${money(joWrong1)} × ${dec(jr / 100)} = ${money(joWrong2)}` },
    ],
    wrongAt: 1,
    notHere: [
      'That one is right: it is what the question says. The slip comes later.',
      '',
      `${money(joStart)} × ${dec(jr / 100)} is ${money(joWrong1)}, so that follows from the line before. The `
        + 'slip is earlier.',
      `${money(joWrong1)} × ${dec(jr / 100)} is ${money(joWrong2)}, so that follows from the line before. The `
        + 'slip is earlier.',
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `${dec(jr / 100)} is the ${jr}% that is LOST — what is left is ${100 - jr}%, so the multiplier is ${dec(joM)}`,
        `It should take ${money(jr)} off each year, not multiply`,
        `${jr}% as a decimal is ${dec(jr / 10)}, not ${dec(jr / 100)}`,
      ],
      correct: 0,
      wrong: [
        '',
        `${money(jr)} is ${jr} pounds, not ${jr}% of the value. A percentage is a part of the amount, so it has `
          + 'to be worked out from the amount.',
        `${jr}% is ${jr} hundredths, which is ${dec(jr / 100)}: the decimal is right. It is the wrong part of the `
          + 'value to keep.',
      ],
      misconception: ['', 'percent_treated_as_absolute', ''],
    },
    fix: [
      `Losing ${jr}% leaves ${100 - jr}%, so each year is × ${dec(joM)}: ${money(joStart)} × ${dec(joM)} = `
        + `${money(joRight1)}, then ${money(joRight1)} × ${dec(joM)} = ${money(joRight2)}.`,
      `A quick check catches Jo's slip: after one year, ${money(joWrong1)} is only ${jr}% of the value — `
        + `the part that went, not the part that is left.`,
    ],
  }
  return {
    title: 'Losing value every year',
    ask: `A car is worth ${money(start)}. Its value falls by ${r}% every year. What is it worth after ${n} years?`,
    predict: {
      prompt: `After ${n} years, the car is worth…`,
      on: {
        kind: 'choice',
        options: [money(end), '£0', money(lostOnly)],
        correct: 0,
        wrong: [
          '',
          `£0 is what taking ${money(start * r / 100)} — ${r}% of the price new — off every year would leave, `
            + `since ${n} lots of ${r}% make 100%. But each year's ${r}% is of the value that year, which keeps `
            + 'shrinking, so less comes off every year.',
          `${money(lostOnly)} multiplies by ${dec(r / 100)} every year — and ${dec(r / 100)} is the ${r}% that is `
            + 'LOST each year. That keeps only the part that goes.',
        ],
      },
      right: `${money(end)} — and most people say £0.`,
      explain: [
        `Losing ${r}% keeps 100% − ${r}% = ${100 - r}% of the value, so each year multiplies it by ${dec(m)}.`,
        ...v.slice(1).map((x, k) => `Year ${k + 1}: ${money(v[k])} × ${dec(m)} = ${money(x)}, `
          + `${money(v[k] - x)} less.`),
      ],
    },
    axes: { x: YEARS_AXIS, y: decayAxis(start).axis },
    control: {
      name: 'the loss and the time',
      verb: 'try',
      inputs: ['loss', 'time'],
      inputUnit: ['% a year', 'years'],
      prompt: `The same ${money(start)} car, losing value at a rate of your own. Set the loss and how many years, `
        + 'and compare the car’s value with the same amount taken off every year — in the bars, and on the graph.',
      hint: `Any whole percentage from 1 to 50, for 1 to ${MAX_YEARS} years.`,
      domain: { min: 1, max: 50, step: 1 },
      valid: tooManyYears(MAX_YEARS),
      suggest: [joinInputs([30, 4], RATE_TIME_BASE), joinInputs([50, 8], RATE_TIME_BASE)],
      label: x => {
        const [rate, years] = rateTime(x)
        return `−${rate}% a year for ${yearsWord(years)}`
      },
      // The bars above, the graph under them, on one clock: each point drops
      // as its bar finishes shrinking.
      scene: (drawn, current) => {
        const x = drawn[current]
        if (x === undefined) return decayBars(start, undefined, undefined)
        const [rate, years] = rateTime(x)
        return decayBars(start, rate, years)
      },
      render: (drawn, current) => {
        const x = drawn[current]
        if (x === undefined) return decayGraph(start, undefined, undefined)
        const [rate, years] = rateTime(x)
        return decayGraph(start, rate, years)
      },
      // A percentage and a number of years, not a point on years × £1000s.
      offAxes: true,
      coverage: drawn => {
        if (new Set(drawn).size < 2) return 'One car could be a fluke. Try another.'
        if (!drawn.some(x => goneBy(...rateTime(x)) !== null)) {
          return 'Now try enough years that the same amount off every year would leave nothing — the loss × '
            + 'the years at least 100% — and see whether the car ever gets there.'
        }
        return null
      },
    },
    blocks: [jo],
    conclude: {
      sentence: [
        'When a value falls by a percentage every year, multiply by ',
        ' each year, so the value ',
        '.',
      ],
      slots: [
        {
          options: ['1 − the percentage ÷ 100', 'the percentage ÷ 100'],
          correct: 0,
          diagnosis: [
            '',
            'That is the part LOST each year — Jo’s mistake. What is left is the rest: 100% take away the '
            + 'percentage.',
          ],
          misconception: ['', 'change_found_but_not_applied'],
        },
        {
          options: ['never reaches zero', 'reaches zero after 100 ÷ the percentage years'],
          correct: 0,
          diagnosis: [
            '',
            'That is the same amount taken off every year — the bottom bar, and the dashed straight line on '
            + 'the graph. The car’s own line flattens out instead: each year’s loss is a percentage of a smaller '
            + 'value, so the losses shrink and something is always left.',
          ],
          misconception: ['', 'simple_instead_of_compound'],
        },
      ],
      because: 'Each year keeps the same fraction of whatever is there, and a fraction of something is never '
        + 'nothing. The part lost is a percentage of a smaller value every year, so each loss is smaller '
        + 'than the last — the value gets as small as you like, but never reaches zero.',
      algebraLead: 'In symbols, with r for the loss in per cent — the same line as for growth, with the '
        + 'fraction taken away:',
      algebra: 'after 1 year = start × (1 − {r/100})',
    },
    naming: {
      term: 'depreciation',
      means: 'A value falling by a percentage every year — what your car has just done. It is compound '
        + 'interest the other way: each year’s loss is worked out on the value at the time.',
      elsewhere: 'Cars, phones and machines all depreciate. Businesses write the fall into their accounts every '
        + 'year, and it is why a three-year-old car costs far less than a new one but is never worth nothing.',
      onThePaper: 'A car is bought for £12,000. It depreciates by 15% each year. Work out its value after 2 years.',
    },
    check: [
      {
        questionId: Q_CAR_TWO_YEARS,
        because: 'This section exactly: a value falling for two years, worked a year at a time. Its traps '
          + 'include both of the section\'s — the decrease used as the multiplier, and the same amount taken '
          + 'off both years.',
      },
    ],
  }
}

// ─── Stage 3: the same multiplier, again and again ───────────────────────────

const YEARS_DOMAIN = { min: 1, max: 30, step: 1 }

function stagePower(p: Params): Stage {
  const [start, r] = S3[p.s3]
  const m = 1 + r / 100
  const n = 4
  const chain = Array.from({ length: n }, () => dec(m)).join(' × ')
  return {
    title: 'Again and again',
    ask: `${money(start)} is invested at ${r}% compound interest, so every year multiplies it by ${dec(m)}. After `
      + `${n} years it is ${money(start)} × ${chain}. What is a shorter way to write that?`,
    predict: {
      prompt: `${money(start)} × ${chain} is the same as…`,
      on: {
        kind: 'choice',
        options: [
          `${money(start)} × ${dec(m)}${sup(n)}`,
          `${money(start)} × ${dec(n * m)}`,
          `${money(start)} × ${dec(1 + (n * r) / 100)}`,
        ],
        correct: 0,
        wrong: [
          '',
          `${dec(n * m)} is the ${n} multipliers ADDED, ${dec(m)} + ${dec(m)} + ${dec(m)} + ${dec(m)}. That would `
            + `make ${money(start * n * m)}: over ${n} times the money in ${n} years.`,
          `${dec(1 + (n * r) / 100)} adds ${n * r}% once — ${r}% for each year, simple interest. It leaves out the `
            + 'interest earned on the interest.',
        ],
      },
      right: `${money(start)} × ${dec(m)}${sup(n)} — the ${dec(m)} ${n} times over, written as a power.`,
      explain: [
        `${n} years is ${n} multiplications by ${dec(m)}, one after another.`,
        `A number multiplied by itself ${n} times is that number to the power ${n}: ${chain} is `
          + `${dec(m)}${sup(n)}, which is ${powerText(m, n).replace('≈', 'about')}.`,
        `So the value is ${money(start)} × ${dec(m)}${sup(n)} = ${money(start * m ** n)}.`,
      ],
    },
    control: {
      name: 'years',
      prompt: `The same ${money(start)} at ${r}%, for as long as you like. Pick a number of years, and compare the `
        + 'power with simple interest.',
      hint: `Any whole number of years from 1 to ${YEARS_DOMAIN.max}.`,
      domain: YEARS_DOMAIN,
      suggest: [2, 25],
      label: x => yearsWord(x),
      row: x => [
        String(x),
        `${dec(m)}${sup(x)} = ${powerText(m, x)}`.replace('= ≈', '≈'),
        money(start * m ** x),
        money(start * (1 + (x * r) / 100)),
        // How far ahead of simple interest, so the pulling away is a number
        // that grows (review round 2, user, 2026-12-08).
        money(start * m ** x - start * (1 + (x * r) / 100)),
      ],
      coverage: drawn => {
        if (new Set(drawn).size < 2) return 'Try a second number of years — one row could be a coincidence.'
        if (!drawn.some(x => x >= 15)) return 'Now try a long time — 15 years or more — and watch the difference.'
        return null
      },
    },
    observe: { headers: ['years', 'multiplier', 'final value', 'simple', 'difference'] },
    conclude: {
      sentence: [
        'Multiplying by the same multiplier once a year for n years is the same as multiplying by ',
        '. For a value that falls each year, the multiplier is ',
        ' 1, and the power shrinks it.',
      ],
      slots: [
        {
          options: [
            'the multiplier to the power n',
            'the multiplier × n',
            '1 + the percentage × n ÷ 100',
          ],
          correct: 0,
          diagnosis: [
            '',
            'The multiplier × n is the multipliers added, n of them: that is far too much, and nothing like '
            + 'the final value column of your table.',
            'That is simple interest, the simple column of your table: the percentage added once for every '
            + 'year. The final value pulls away from it — the difference column keeps growing.',
          ],
          misconception: ['', 'power_confused_with_multiply', 'simple_instead_of_compound'],
        },
        {
          options: ['less than', 'more than'],
          correct: 0,
          diagnosis: [
            '',
            'A fall keeps less than all of the value each year — 80% of it for a 20% fall, × 0.8 — so its '
            + 'multiplier is less than 1, as in section 2.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'A power is repeated multiplication, and that is exactly what compound interest and depreciation '
        + 'are: the same multiplier, once a period, on whatever is there. So you can jump straight to any year '
        + 'without working out the ones before it — a calculator’s power key does the repeating for you.',
      algebraLead: 'In symbols, with V for the value after n years, P for the start and m for the multiplier:',
      algebra: 'V = P × m^{n}',
    },
    naming: {
      label: 'Worth knowing',
      term: 'start × multiplier to the power n',
      means: 'The one line most growth and decay questions come down to. Put in n = 0 and it gives the start '
        + 'back, because anything to the power 0 is 1 — a quick check that you have the numbers the right way '
        + 'round.',
      elsewhere: 'Populations, bacteria, house prices and radioactive decay are all described this way: a '
        + 'start, and a multiplier per hour, per year or per day.',
      onThePaper: 'The value £V of a machine after t years is given by V = 18000 × 0.82ᵗ. Work out its value '
        + 'after 3 years.',
    },
    check: [
      {
        questionId: Q_COMPOUND_N,
        because: 'Compound interest for several years, to the nearest penny: the power, straight. Its traps are '
          + 'simple interest and simple interest\'s total interest.',
      },
      {
        questionId: Q_DEPRECIATE_N,
        because: 'The same power for a value that falls — section 2\'s multiplier, raised to the number of '
          + 'years.',
      },
    ],
  }
}

// ─── Stage 4: how many years? ────────────────────────────────────────────────

/** The first whole year a value passes its target, and the year simple interest would. */
export function crossing(start: number, rate: number, target: number): { first: number; simple: number } {
  const m = 1 + rate / 100
  const passed = (x: number) => (rate < 0 ? x < target : x > target)
  let first = 1
  while (!passed(start * m ** first)) first++
  let simple = 1
  while (!passed(start * (1 + (simple * rate) / 100))) simple++
  return { first, simple }
}

function stageHowLong(p: Params): Stage {
  const [start, rate, target] = S4[p.s4]
  const falls = rate < 0
  const m = 1 + rate / 100
  const { first, simple } = crossing(start, rate, target)
  const value = (n: number) => start * m ** n
  const passWord = falls ? 'less than' : 'more than'
  const passed = (n: number) => (falls ? value(n) < target : value(n) > target)
  const what = falls ? 'A van is worth' : 'A savings account holds'
  const change = falls ? `Its value falls by ${-rate}% each year.` : `It earns ${rate}% compound interest a year.`
  return {
    title: 'How many years',
    ask: `${what} ${money(start)}. ${change} After how many whole years is it first worth ${passWord} `
      + `${money(target)}?`,
    predict: {
      prompt: `It is first worth ${passWord} ${money(target)} after…`,
      on: {
        kind: 'choice',
        options: [yearsWord(first), yearsWord(first - 1), yearsWord(simple)],
        correct: 0,
        wrong: [
          '',
          `${yearsWord(first - 1)} is the last year BEFORE it gets there: after ${yearsWord(first - 1)} it is still `
            + `not ${passWord} ${money(target)}. The question asks for the first year that is.`,
          `${yearsWord(simple)} is when the same ${money(start * Math.abs(rate) / 100)} ${falls ? 'taken off' : 'added'} `
            + `every year would get there. But each year's ${Math.abs(rate)}% is of the value that year, which `
            + `${falls ? 'shrinks, so it takes longer' : 'grows, so it gets there sooner'}.`,
        ],
      },
      right: `${yearsWord(first)}: after ${first - 1} it is not yet ${passWord} ${money(target)}, and after ${first} `
        + 'it is.',
      explain: [
        `Each year multiplies the value by ${dec(m)}, so after n years it is ${money(start)} × ${dec(m)}ⁿ.`,
        `After ${yearsWord(first - 1)}: ${money(start)} × ${dec(m)}${sup(first - 1)} = ${money(value(first - 1))} — `
          + `not yet ${passWord} ${money(target)}.`,
        `After ${yearsWord(first)}: ${money(start)} × ${dec(m)}${sup(first)} = ${money(value(first))} — ${passWord} `
          + `${money(target)}.`,
      ],
    },
    control: {
      name: 'years',
      prompt: `Find it for yourself: try numbers of years until you have the first one worth ${passWord} `
        + `${money(target)}, and the one before it.`,
      hint: `Any whole number of years from 1 to ${YEARS_DOMAIN.max}.`,
      domain: YEARS_DOMAIN,
      suggest: [2, 12],
      label: x => yearsWord(x),
      row: x => [String(x), money(value(x)), passed(x) ? 'yes' : 'not yet'],
      coverage: drawn => {
        const tried = new Set(drawn)
        if (tried.has(first) && tried.has(first - 1)) return null
        if (tried.has(first)) {
          return `That is ${passWord} ${money(target)}. To be sure it is the FIRST year that is, try the year before.`
        }
        if (drawn.some(passed)) return `That is ${passWord} ${money(target)} — but is it the first year that is? Try fewer years.`
        return `Not ${passWord} ${money(target)} yet. Try more years.`
      },
      // The two rows either side, said as the answer (user, 2026-12-09).
      found: () => `You now know that ${yearsWord(first - 1)} is not enough — ${money(value(first - 1))} is not `
        + `${passWord} ${money(target)} — but ${yearsWord(first)} gives ${money(value(first))}, which is. So the `
        + `answer is ${yearsWord(first)}.`,
    },
    observe: { headers: ['years', 'value', `${passWord} ${money(target)}?`] },
    conclude: {
      // The answer itself is said by `found`, under the table, so the rule is
      // the method (review round 3, 2026-12-09: an answer slot here only
      // copied the line above it).
      sentence: [
        'To find how many whole years it takes, work out the value for one number of years after another until it ',
        ', and check that the year before ',
        '.',
      ],
      slots: [
        {
          options: ['first gets past the target', 'is as close to the target as it gets'],
          correct: 0,
          diagnosis: [
            '',
            'The closest year can be one that has not reached the target yet. The question asks when it '
            + 'first gets past it, so that is the year to find, however close the year before it is.',
          ],
          misconception: ['', 'stopped_one_step_early'],
        },
        {
          options: ['has not got past it yet', 'has got past it too'],
          correct: 0,
          diagnosis: [
            '',
            'If the year before has got past the target too, the one you found was not the first — go back '
            + 'further.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'The power gives the value for any number of years in one line, so you can try years in any '
        + 'order and close in on the answer. The value only ever moves one way, so once you have a year past '
        + 'the target with the year before it not past it, that is the first one — and the answer is a '
        + 'whole number of years, never a fraction of one.',
    },
    naming: {
      label: 'Worth knowing',
      term: 'show the years either side',
      means: 'On the paper, write the value for the year you give AND for the year before it, as you have just '
        + 'done in your table. The mark scheme looks for both: one shows it has got past the target, the other '
        + 'that it had not before.',
      elsewhere: 'Banks answer the same question for savers — how long until my money doubles? — and '
        + 'scientists for radioactive material: how long until it is safe?',
      onThePaper: 'Work out the least number of years for the value to fall below £5,000. You must show your '
        + 'working.',
    },
    check: [
      {
        questionId: Q_HOW_MANY_YEARS,
        because: 'This section exactly: the first whole year a falling value gets below a target. Its traps are '
          + 'the year before, simple depreciation\'s year, and the years until it has LOST the target amount.',
      },
    ],
  }
}

export const growthAndDecayInvestigation: Investigation = {
  skillId: 'growth_and_decay',
  title: 'Growth and Decay, Year by Year',
  invite: 'you watch a percentage change happen year after year, and find out why it is not the same as adding '
    + 'the percentages up.',
  underConstruction: 'New, and still being checked.',
  outcomes: {
    lead: 'Savings earning interest, a car losing value, a population growing, a medicine leaving the body — '
      + 'the same percentage change, made again and again, once a year or once an hour. It turns up on '
      + 'every paper, and the obvious way of working it out gives an answer that is close and wrong.',
    // explain, explain (understand), use, find (apply).
    points: [
      'explain why compound interest grows quicker than simple interest',
      'explain why a value that loses a percentage every year never reaches zero',
      'use a multiplier and a power to find a value after any number of years',
      'find how many whole years it takes a value to get past a target',
    ],
  },
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2], s3: [0, 1, 2], s4: [0, 1, 2] },
    // A different rate in each of the first three sections, so one section's
    // multiplier cannot be carried into the next.
    valid: p => new Set([S1[p.s1][1], S2[p.s2][1], S3[p.s3][1]]).size === 3,
  },
  build: p => [stageInterest(p), stageDecay(p), stagePower(p), stageHowLong(p)],
  /**
   * The handover: growth inside another skill, as it turns up on Higher — Ben's
   * ratio share invested at compound interest (d4).
   */
  transferQuestionIds: ['fd9dd6b4-29dc-4e85-9014-09fc4d6ca32b'],
  questionSections: {
    // Ben's share of a ratio, at compound interest: the power, inside a ratio.
    'fd9dd6b4-29dc-4e85-9014-09fc4d6ca32b': 3,
    // (a) one year, (b) n years of compound interest: year by year, then the power.
    '359bbf82-c357-4773-bb87-962b4b08a88b': 1,
    // Two accounts for different times: the power, twice.
    '9cb15700-9b69-4659-9594-aa8707471bb0': 3,
    // Bacteria in standard form: the power, with standard form the hard part.
    '92719acd-3362-462b-a594-32dc9d6cd82b': 3,
    // The upper bound of a compound-interest investment: bounds is the hard part.
    'd67b528b-2105-4260-9d15-1dcdf9c03c7e': null,
  },
}
