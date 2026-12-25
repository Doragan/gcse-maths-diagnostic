import type { Investigation, Params, Stage, Block } from './types'
import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { CELL } from '../../lib/questions/gridSvg'
import { barModelGrid, fitLabel, labelHalfWidth } from '../../lib/skills/investigationFigures'
import type { BarModel } from '../../lib/skills/investigationFigures'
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
// Every section draws the paper's picture, the bar model, with percentage
// change's helpers, and works back through 1%: the multiplier is a shortcut,
// in an aside, never the method (review, 2026-12-07). Sections 3 and 4 add a
// table, because what they compare is two ROUTES back, row by row.
// ─────────────────────────────────────────────────────────────────────────────

/** Money, marked "about" when the pence do not stop: a route that misses rarely lands on a penny. */
const about = (n: number) => (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? money(n) : `≈ ${money(n)}`)
/**
 * Money exactly, past the penny when it has to be: "£7.315". Section 4's
 * working divides by percentages the student picks, and a 1% rounded to the
 * penny makes "100 × £7.32 = £731.50" false. Every amount there has at most
 * four places, so this never rounds.
 */
const exact = (n: number) => (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6
  ? money(n)
  : `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`)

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

/** A word in the middle of a bar 20 high: its centre, nudged down by half a line. */
const inside = (x: number, y: number, text: string): GridLabel => ({ x, y: y + 10, text, dy: 4 })
/** A word just past the right-hand end of a bar 20 high. */
const after = (end: number, y: number, text: string, axis: RenderedAxis): GridLabel => {
  const half = (labelHalfWidth(text) * axis.step) / CELL
  return { x: fitLabel(end + 3 + half, text, axis), y: y + 10, text, dy: 4 }
}
/** Line `line` (1 to 3) of working under a bar whose bottom is at `y`. */
const under = (x: number, y: number, text: string, line: 1 | 2 | 3, axis: RenderedAxis): GridLabel =>
  ({ x: fitLabel(x, text, axis), y, text, dy: 15 + 14 * (line - 1) })

/** Section 3's axes: a rise of up to 100%, so the new price reaches 200%, with "+100% rise" past its end. */
const AX_RISE = { min: 0, max: 260, step: 20, label: '' }
/** Two bars, each named over it, the price before with three lines of working under it. */
const AY_RISE = { min: 0, max: 120, step: 20, label: '' }
/** Where section 3's bars sit: the new price on top, the price before under it. */
const RISE_TOP = 80
const RISE_LOW = 40

/** Every 10% strictly inside a bar `length` long, whether or not it ends on one. */
const tensUpTo = (length: number) => Array.from({ length: Math.ceil(length / 10) - 1 }, (_, k) => (k + 1) * 10)

/**
 * Section 3: section 2's working, for a rise, as two bars (review,
 * 2026-12-07), redrawn the way section 4's became (review, 2026-12-08: "revisit
 * stage 3's animation" with section 4 "in mind").
 *
 * Each bar is NAMED over it: the new price, the price before. The new price is
 * marked in tens of the price before right to its end, with a firm edge where
 * that 100% stops, and "+25% rise" beside the part past it. The price before
 * starts as an outline with a "?" in it. Undoing the rise, the rise turns red,
 * as section 4's does, and the working goes under the price it finds, every
 * line "… of it", so it says whose 100% it is.
 *
 * Stepped, as section 4 is: the new price, then undoing the rise. The trap
 * line under the bars — the percentage of the new price taken off — went the
 * way of section 4's last step: the table's last column already shows it.
 *
 * The first try (2026-12-06) was one bar cut into 1% parts, with the rise
 * dropping away: 1% at this scale is a hairline, and the label under the whole
 * bar read as the 100%.
 */
export const RISE_STEP_CAPTIONS = [
  'The new price. The rise was a percentage of the price before — the part past the firm edge — so the '
    + 'new price is (100 + the rise)% of it. The outline is the price to find.',
  'Undo the rise. Here 100% means the price before, because the rise was a percentage of it. Divide by '
    + '(100 + the rise) to find 1% of it, then multiply by 100. The red part is the rise.',
] as const

/** `RISE_STEP_CAPTIONS` in one rise's own numbers. */
export function riseCaptions(before: number, v: number): string[] {
  const now = (before * (100 + v)) / 100
  return [
    `The new price is ${money(now)}, after a ${v}% rise. The rise was ${v}% of the price before — the part `
      + `past the firm edge — so ${money(now)} is 100% + ${v}% = ${100 + v}% of it. The outline is the price `
      + 'to find.',
    'Undo the rise. Here 100% means the price before, because the rise was a percentage of it. '
      + `${money(now)} is ${100 + v}% of it, so 1% of it is ${money(now)} ÷ ${100 + v} = ${money(before / 100)}, `
      + `and 100% of it is 100 × ${money(before / 100)} = ${money(before)}. The red part is the rise — ${v}% `
      + `of the price before, not of ${money(now)}.`,
  ]
}

/** What the figure is showing, over it, as section 4's says. */
export function riseHeading(own: number, drawn: readonly number[], current: number): string {
  const v = drawn[current]
  return `${v === undefined ? 'The question’s rise' : 'Your rise'}: ${v ?? own}%`
}

export function riseBar(before: number, v: number, step?: number): RenderedGrid {
  const s = step ?? RISE_STEP_CAPTIONS.length - 1
  const all = 100 + v
  const now = (before * all) / 100
  // Each step's own clock, as section 4's.
  const working = PAUSE
  const onePct = working + 0.6
  const grow = onePct + 0.8
  const whole = grow + GROW * 1.5
  const riseIn = working + 0.6
  const toFind = riseIn + 0.6
  /** A label of step `k` at `t` on that step's clock: still once its step is past. */
  const at = (k: number, t: number, l: GridLabel): GridLabel[] => (k > s ? [] : [k < s ? l : { ...l, appear: t }])
  /** Something of step 1 turning up at `t`: still on every later step. */
  const firstAt = (t: number) => (s === 0 ? { appear: t } : {})
  const bars: BarModel[] = [
    {
      // The new price. Two pieces, so the edge between them — where 100%
      // stops — is drawn in full ink, not as one more faint tenth.
      y: RISE_TOP,
      height: 20,
      pieces: [{ from: 0, to: 100, fill: 'light' }, { from: 100, to: all, fill: 'light', ...firstAt(riseIn) }],
      dividers: tensUpTo(all),
    },
    // The price to find, as an outline from the start.
    { y: RISE_LOW, height: 20, pieces: [{ from: 0, to: 100, fill: 'empty' }], ...firstAt(toFind) },
  ]
  if (s >= 1) {
    bars.push({
      // The rise, red as it is undone.
      y: RISE_TOP,
      height: 20,
      pieces: [{ from: 100, to: all, fill: 'shaded', tone: colors.danger }],
      dividers: tensUpTo(all),
      ...(s === 1 ? { appear: working } : {}),
    }, {
      // The price before, grown into its outline once 1% of it is known.
      y: RISE_LOW,
      height: 20,
      pieces: [{ from: 0, to: 100, fill: 'shaded', ...(s === 1 ? { grow: { from: 0, start: grow, end: whole } } : {}) }],
      dividers: tenths(100),
    })
  }
  return barModelGrid({
    x: AX_RISE,
    y: AY_RISE,
    bars,
    labels: [
      // Step 1: the new price, the rise on its end, and the price to find.
      ...at(0, working, above(all / 2, RISE_TOP + 20, `new price: ${money(now)}`, AX_RISE)),
      ...at(0, riseIn, after(all, RISE_TOP, `+${v}% rise`, AX_RISE)),
      ...at(0, toFind, above(50, RISE_LOW + 20, 'price before', AX_RISE)),
      ...(s >= 1 ? [] : at(0, toFind, inside(50, RISE_LOW, '?'))),
      // Step 2: undo the rise, under the price it finds.
      ...at(1, working, under(50, RISE_LOW, `${money(now)} is ${all}% of it`, 1, AX_RISE)),
      ...at(1, onePct, under(50, RISE_LOW, `1% of it = ${money(now)} ÷ ${all} = ${money(before / 100)}`, 2, AX_RISE)),
      ...at(1, whole, under(50, RISE_LOW, `100% of it = 100 × ${money(before / 100)} = ${money(before)}`, 3, AX_RISE)),
    ],
  })
}

/**
 * Section 4's figure, wider than section 3's so each change can be named
 * beside the end of its bar (review, 2026-12-08).
 */
const AX_STEPS = { min: 0, max: 240, step: 20, label: '' }
/** Its height: three bars, each named over it, the two found with three lines of working under them. */
const AY_STEPS = { min: 0, max: 180, step: 20, label: '' }
/** Where section 4's bars sit: the price now, the price after the rise, the price before both. */
const STEP_TOP = 150
const STEP_MID = 110
const STEP_LOW = 40
/**
 * Section 4: section 3's two bars, twice over (review, 2026-12-07), made
 * concrete (review, 2026-12-08: "still quite abstract").
 *
 * Every bar is drawn on one scale, the price before both as 100, and each is
 * NAMED over it: the price now, the price after the rise, the price before
 * both. The two it is looking for start as outlines with a "?" in them, so
 * the first step already shows where it is going.
 *
 * The changes are drawn, not just said. The price now is marked in tenths of
 * the price after the rise, and the fall is there as a dashed piece on its
 * end — "−20% fall" beside it — so 80% reads as eight of ten tenths. The price
 * after the rise gets a firm edge where its first 100% stops, and the rise
 * past it turns red as it is undone, as what is taken away is red in linear
 * equations' bars (review, 2026-12-08).
 *
 * Two different prices are each "100%" here, and the figure says whose every
 * percentage is: the working sits under the bar it is about, every line of it
 * "… of it", with that bar's name straight over it (review, 2026-12-08: "we
 * call two separate numbers 100%… it's confusing").
 *
 * Stepped (review, 2026-12-08), one step per move in `TWO_STEP_CAPTIONS`:
 * what earlier steps drew is there and still, the step on show animates in,
 * and later steps are not drawn yet. No step is the last step, whole. The
 * percentages added had a last step of their own, as a red bar, and it was
 * cut (review, 2026-12-08: "confusing… I'm not sure what it adds"): the table
 * and the prediction already show that route missing.
 */
export const TWO_STEP_CAPTIONS = [
  'The price now. The fall was a percentage of the price after the rise — the dashed part — so the price '
    + 'now is (100 − the fall)% of it. The two outlines are the prices to find.',
  'Undo the fall. Here 100% means the price after the rise, because the fall was a percentage of it: '
    + 'divide by (100 − the fall) to find 1% of it, then multiply by 100.',
  'Undo the rise. Now 100% means a different price: the price before both, because the rise was a '
    + 'percentage of that. The price after the rise is (100 + the rise)% of it, and the red part is the '
    + 'rise. Divide by (100 + the rise) to find 1%, then multiply by 100.',
] as const

/** `TWO_STEP_CAPTIONS` in one pair of changes' own numbers (review, 2026-12-08). */
export function twoStepCaptions(before: number, v: number): string[] {
  const [r, f] = changes(v)
  const now = (before * (100 + r) * (100 - f)) / 10000
  const mid = (before * (100 + r)) / 100
  return [
    `The price now is ${exact(now)}, after a ${r}% rise and then a ${f}% fall. The fall was ${f}% of the `
      + `price after the rise — the dashed part — so ${exact(now)} is the ${100 - f}% of it that was left. `
      + 'The two outlines are the prices to find.',
    'Undo the fall. Here 100% means the price after the rise, because the fall was a percentage of it. '
      + (f === 99
        ? `${exact(now)} is the 1% of it that was left, so 100% of it is 100 × ${exact(now)} = ${exact(mid)}.`
        : `${exact(now)} is ${100 - f}% of it, so 1% of it is ${exact(now)} ÷ ${100 - f} = ${exact(mid / 100)}, `
          + `and 100% of it is 100 × ${exact(mid / 100)} = ${exact(mid)}.`),
    'Undo the rise. Now 100% means a different price: the price before both, because the rise was a '
      + `percentage of that. ${exact(mid)} is 100% + ${r}% = ${100 + r}% of it. The red part is the rise — `
      + `${r}% of the price before both, not of ${exact(mid)}. 1% of it is ${exact(mid)} ÷ ${100 + r} = `
      + `${money(before / 100)}, and 100% of it is 100 × ${money(before / 100)} = ${money(before)}.`,
  ]
}

/** What the figure is showing, over it: it was not clear which changes were being undone (review, 2026-12-08). */
export function twoStepHeading(own: number, drawn: readonly number[], current: number): string {
  const v = drawn[current]
  const [r, f] = changes(v ?? own)
  return `${v === undefined ? 'The question’s changes' : 'Your changes'}: up ${r}%, then down ${f}%`
}

export function twoStepBars(before: number, v: number | undefined, step?: number): RenderedGrid {
  if (v === undefined) {
    return barModelGrid({
      x: AX_STEPS,
      y: AY_STEPS,
      bars: [{ y: STEP_LOW, height: 20, pieces: [{ from: 0, to: 100, fill: 'removed' }], dividers: tenths(100) }],
      labels: [above(50, STEP_LOW + 20, '100% = the price before both — not known yet', AX_STEPS)],
    })
  }
  const s = step ?? TWO_STEP_CAPTIONS.length - 1
  const [r, f] = changes(v)
  const mid = 100 + r
  const top = (mid * (100 - f)) / 100
  const pounds = (x: number) => (before * x) / 100
  // Each step's own clock: what the price above is of this one, then 1% of
  // it, then the bar growing, then what the bar comes to.
  const working = PAUSE
  const onePct = working + 0.6
  const grow = onePct + 0.8
  const whole = grow + GROW * 1.5
  // Step 1's own order: the price now, then the fall on its end, then the prices to find.
  const fallIn = working + 0.6
  const toFind = fallIn + 0.6
  /** A label of step `k` at `t` on that step's clock: still once its step is past. */
  const at = (k: number, t: number, l: GridLabel): GridLabel[] => (k > s ? [] : [k < s ? l : { ...l, appear: t }])
  /** A "?" in a price still to find: there until step `k` finds it. */
  const unknown = (k: number, x: number, y: number): GridLabel[] => (s >= k ? [] : at(0, toFind, inside(x, y, '?')))
  /** A bar of step `k` growing from nothing: whole and still once its step is past. */
  const growing = (k: number) => (k === s ? { grow: { from: 0, start: grow, end: whole } } : {})
  /** Something of step 1 turning up at `t`: still on every later step. */
  const firstAt = (t: number) => (s === 0 ? { appear: t } : {})
  const bars: BarModel[] = [
    {
      // The price now, and the fall on its end, dashed: in tenths of the
      // price after the rise, so the part left is (100 − f) of 100 tenths.
      y: STEP_TOP,
      height: 20,
      pieces: [{ from: 0, to: top, fill: 'light' }, { from: top, to: mid, fill: 'removed', ...firstAt(fallIn) }],
      dividers: Array.from({ length: 10 }, (_, k) => (k * mid) / 10),
    },
    // The two prices to find, as outlines from the start.
    { y: STEP_MID, height: 20, pieces: [{ from: 0, to: mid, fill: 'empty' }], ...firstAt(toFind) },
    { y: STEP_LOW, height: 20, pieces: [{ from: 0, to: 100, fill: 'empty' }], ...firstAt(toFind) },
  ]
  if (s >= 1) {
    // The price after the rise, grown into its outline once 1% of it is known.
    bars.push({
      y: STEP_MID,
      height: 20,
      pieces: [{ from: 0, to: mid, fill: 'light', ...growing(1) }],
      dividers: tensUpTo(mid),
    })
  }
  if (s >= 2) {
    // Its first 100% outlined in full ink — the price before both, inside it —
    // and the rise past it red, as the second step starts. Then the price before both.
    bars.push({
      y: STEP_MID,
      height: 20,
      pieces: [{ from: 0, to: 100, fill: 'empty' }],
      ...(s === 2 ? { appear: working } : {}),
    }, {
      y: STEP_MID,
      height: 20,
      pieces: [{ from: 100, to: mid, fill: 'shaded', tone: colors.danger }],
      dividers: tensUpTo(mid),
      ...(s === 2 ? { appear: working } : {}),
    }, {
      y: STEP_LOW,
      height: 20,
      pieces: [{ from: 0, to: 100, fill: 'shaded', ...growing(2) }],
      dividers: tenths(100),
    })
  }
  return barModelGrid({
    x: AX_STEPS,
    y: AY_STEPS,
    bars,
    labels: [
      // Step 1: the price now, the fall on its end, and the two prices to find.
      ...at(0, working, above(top / 2, STEP_TOP + 20, `price now: ${exact(pounds(top))}`, AX_STEPS)),
      ...at(0, fallIn, after(mid, STEP_TOP, `−${f}% fall`, AX_STEPS)),
      ...at(0, toFind, above(mid / 2, STEP_MID + 20, 'price after the rise', AX_STEPS)),
      ...unknown(1, mid / 2, STEP_MID),
      ...at(0, toFind, above(50, STEP_LOW + 20, 'price before both', AX_STEPS)),
      ...unknown(2, 50, STEP_LOW),
      // Step 2: undo the fall, under the price it finds. After a 99% fall the
      // price now IS the 1%.
      ...(f === 99
        ? at(1, working, under(mid / 2, STEP_MID, `${exact(pounds(top))} is the 1% of it that was left`, 1, AX_STEPS))
        : [
          ...at(1, working, under(mid / 2, STEP_MID, `${exact(pounds(top))} is ${100 - f}% of it`, 1, AX_STEPS)),
          ...at(1, onePct, under(mid / 2, STEP_MID, `1% of it = ${exact(pounds(top))} ÷ ${100 - f} = ${exact(pounds(mid) / 100)}`, 2, AX_STEPS)),
        ]),
      ...at(1, whole, under(mid / 2, STEP_MID, `100% of it = 100 × ${exact(pounds(mid) / 100)} = ${exact(pounds(mid))}`, 3, AX_STEPS)),
      // Step 3: undo the rise, under the price it finds.
      ...at(2, working, after(mid, STEP_MID, `+${r}% rise`, AX_STEPS)),
      ...at(2, working, under(50, STEP_LOW, `${exact(pounds(mid))} is ${mid}% of it`, 1, AX_STEPS)),
      ...at(2, onePct, under(50, STEP_LOW, `1% of it = ${exact(pounds(mid))} ÷ ${mid} = ${money(before / 100)}`, 2, AX_STEPS)),
      ...at(2, whole, under(50, STEP_LOW, `100% of it = 100 × ${money(before / 100)} = ${money(before)}`, 3, AX_STEPS)),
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
          `${money((sale * (100 + q)) / 100)} is what you get by adding ${q}% of the SALE price back on. But the ${q}% came off `
            + 'the original price, which is bigger — so it is not enough to get back.',
          `${money((sale * 100) / q)} is what you get if ${money(sale)} is taken as the ${q}% that came off. ${money(sale)} is `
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
            // Not 'the dashed end': once tried, the bar grows that end back as a light part (#359),
            // and the rule opens only after tries (seen live, review 2026-12-24).
            'That is the part that came OFF — the end the bar grows back over, labelled with the percentage '
            + 'off. The sale price is the part that is left, the shaded part.',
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
    // Through 1%, the section's method, and checked by adding the rise back
    // on: no multiplier anywhere (review, 2026-12-07). A line per move, so it
    // reads as working rather than a paragraph (review, 2026-12-08).
    fix: [
      `The ${r}% was ${r}% of the price before, which is not known yet — so it cannot be worked out from `
        + `${money(samNow)}.`,
      `Instead: ${money(samNow)} is 100% + ${r}% = ${100 + r}% of the price before.`,
      `1% = ${money(samNow)} ÷ ${100 + r} = ${money(samOld / 100)}, so 100% = ${money(samOld)}.`,
      `Check: ${r}% of ${money(samOld)} is ${money((samOld * r) / 100)}, and ${money(samOld)} + `
        + `${money((samOld * r) / 100)} = ${money(samNow)} ✓`,
      `Sam's answer fails the same check: ${money(samAnswer)} + ${money((samAnswer * r) / 100)} = `
        + `${money(samAnswer * (1 + r / 100))}, not ${money(samNow)}.`,
    ],
  }
  return {
    title: 'Back from a rise',
    ask: `A gym membership goes up by ${q}%, and now costs ${money(now)}. What did it cost before the rise?`,
    predict: {
      prompt: 'Before the rise it cost…',
      on: {
        kind: 'choice',
        options: [money(old), money((now * (100 - q)) / 100), money(now / (1 - q / 100)), money(now / q)],
        correct: 0,
        wrong: [
          '',
          `${money((now * (100 - q)) / 100)} is what you get by taking ${q}% of ${money(now)} off. But the ${q}% that went on was `
            + `${q}% of the price before, which is less than ${money(now)} — so ${q}% of ${money(now)} takes `
            + 'off too much.',
          `${money(now / (1 - q / 100))} is what you get if ${money(now)} is taken as ${100 - q}% of the price before, as if `
            + `the price had come DOWN by ${q}%. It went up, so it is ${100 + q}% of the price before.`,
          `${money(now / q)} is what you get by dividing by ${q}, the rise on its own. But ${money(now)} is ${100 + q}% of the `
            + `price before, not ${q}% of it — dividing by ${100 + q} is what finds 1%.`,
        ],
      },
      right: `${money(old)} — ${money(now)} is ${100 + q}% of it.`,
      // Section 2's route, through 1%: the method, not a first step towards
      // the multiplier, which is the aside (review, 2026-12-07).
      explain: [
        `As in section 2, through 1%: ${money(now)} is 100% + ${q}% = ${100 + q}% of the price before, so `
          + `1% = ${money(now)} ÷ ${100 + q} = ${money(old / 100)}, and 100% = ${money(old)}.`,
        `Check it forwards: ${q}% of ${money(old)} is ${money((old * q) / 100)}, and ${money(old)} + `
          + `${money((old * q) / 100)} = ${money(now)}.`,
      ],
    },
    axes: { x: AX_RISE, y: AY_RISE },
    control: {
      name: 'rise',
      verb: 'try',
      // Stepped, as section 4 is (review, 2026-12-08), on the question's own
      // rise until one is tried.
      steps: RISE_STEP_CAPTIONS,
      restartSteps: true,
      stepCaptions: (drawn, current) => riseCaptions(old, drawn[current] ?? q),
      figureHeading: (drawn, current) => riseHeading(q, drawn, current),
      render: (drawn, current, _before, step) => riseBar(old, drawn[current] ?? q, step),
      prompt: 'The diagram works back from the new price, the same way as section 2 — step through it with '
        + `Next. It starts on the question's own rise. Then try other rises on the same membership, starting `
        + `from ${money(old)} each time: the table compares two ways back, through 1% and taking the `
        + 'percentage off.',
      hint: 'Any whole percentage from 1 to 100.',
      domain: { min: 1, max: 100, step: 1 },
      suggest: [10, 60],
      label: v => `a rise of ${v}%`,
      row: v => {
        const k = 1 + v / 100
        // ÷ (100 + v) finds 1%, × 100 makes 100%: the bar's working in one cell.
        return [`${v}%`, money(old * k), `÷ ${100 + v} × 100 = ${money(old)}`, about(old * k * (1 - v / 100))]
      },
      coverage: drawn => (new Set(drawn).size < 2
        ? 'Try a second rise — one row could be a coincidence.'
        : null),
    },
    observe: {
      // Four short columns, for a phone: the two ways back are the point, side
      // by side, and five columns put them off the edge of a 302px column
      // (seen at 375px, 2026-12-06).
      headers: ['rise', 'new price', 'through 1%', '− rise %'],
    },
    blocks: [sam],
    conclude: {
      // The idea the section is about: what percentage of the price before
      // the new price is. Finding 1% follows from it; the multiplier is the
      // aside (review, 2026-12-07 — the rule used to be "divide by the
      // multiplier", a shortcut, not the idea).
      // The reviewer's own wording (2026-12-08).
      sentence: [
        'To find the original price of something before a price rise: the new price is ',
        ' of the original value, so divide by that percentage to find 1% of the original value. Then '
          + 'multiply that by 100 to find the original price. The rise was a percentage of ',
        '.',
      ],
      slots: [
        {
          options: ['(100 + the rise)%', '100%', '(100 − the rise)%'],
          correct: 0,
          diagnosis: [
            '',
            'That makes the new price the whole thing, so the rise is taken as a percentage of the new '
            + 'price. It is what Sam did, and the last column of your table, which never lands back.',
            'That is what is left after a DECREASE. A rise adds on, so the new price is more than 100% of '
            + 'the original value.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base', ''],
        },
        {
          // Not given away: the working says "of the price before", never
          // "the original price".
          options: ['the original price', 'the new price'],
          correct: 0,
          diagnosis: [
            '',
            `A ${q}% rise adds ${q}% of the original price. The new price is bigger, so ${q}% of it is more `
            + 'than was added.',
          ],
          misconception: ['', 'percentage_from_the_wrong_base'],
        },
      ],
      // Not only prices (review, 2026-12-08), though that is how it turns up most.
      because: 'The new price is the original plus the rise, so it is (100 + the rise)% of the original. '
        + 'Dividing by (100 + the rise) gives 1% of the original, and 100 of those make it. That is why '
        + 'the "through 1%" column of your table lands back every time. Taking the percentage off the '
        + 'new price takes off too much, because the new price is bigger than the original. It works for '
        + 'a decrease too: after 20% off, a price is 80% of the original, so ÷ 80 finds 1%. And it is not '
        + 'only prices, though that is how it turns up most often: a pay rise, a population that has '
        + 'grown, a bill with VAT added all work back the same way.',
      algebraLead: 'In symbols, with P for the rise in per cent:',
      algebra: '1% = new ÷ (100 + P)\n'
        + 'before = 100 × new ÷ (100 + P)',
    },
    // The multiplier, as the shortcut it is (review, 2026-12-07).
    aside: {
      head: 'A shortcut: the multiplier',
      body: `÷ ${100 + q} and then × 100 can be done in one step: ÷ ${dec(m)}, since ${100 + q}% as a `
        + `decimal is ${dec(m)}. ${money(now)} ÷ ${dec(m)} = ${money(old)}. It is quicker on a calculator, `
        + 'and it is the same working: finding 1% is what it does.',
    },
    naming: {
      // The reviewer's heading (2026-12-08): it is a check, so say so.
      label: 'Check your answer',
      term: 'run it forwards',
      means: 'To check a reverse percentage, run your answer forwards: work out the rise on your answer, '
        + 'add it on, and see whether you land on the amount you were given. That is how Sam\'s mistake '
        + 'shows itself: run forwards, the answer does not get back to the price in the question.',
      elsewhere: 'Every receipt with VAT on it can be checked this way: the price before VAT, plus 20% of '
        + 'it, must come to the total.',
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
          `${money(added)} is what you get by adding the two percentages into one change of ${signed(a - b)}%. But the ${b}% came off `
            + 'the price after the rise, not the price before it — the two percentages are of different '
            + 'amounts, so they cannot be added.',
          `${money(eachBack)} is what you get by putting ${b}% of ${money(now)} back on, then taking ${a}% of that off. Each of those `
            + 'is a percentage of the price AFTER a change — and each change was a percentage of the price '
            + 'before it.',
        ],
      },
      right: `${money(old)}.`,
      // One change at a time, the last one first (the reviewer, 2026-12-06),
      // each through 1% as in sections 2 and 3 (2026-12-07). Multipliers are
      // the aside, not the method.
      explain: [
        `Undo the last change first. After the ${b}% fall, ${money(now)} is 100% − ${b}% = ${100 - b}% of `
          + `the price after the rise, so 1% = ${money(now)} ÷ ${100 - b} = ${money(mid / 100)}, and `
          + `100% = ${money(mid)}.`,
        `Then undo the rise. ${money(mid)} is 100% + ${a}% = ${100 + a}% of the price before both, so `
          + `1% = ${money(mid)} ÷ ${100 + a} = ${money(old / 100)}, and 100% = ${money(old)}.`,
      ],
    },
    axes: { x: AX_STEPS, y: AY_STEPS },
    control: {
      name: 'the two changes',
      verb: 'try',
      // Stepped, a move at a time (review, 2026-12-08). Before anything is
      // tried, the question's own changes, so the steps have numbers to work.
      steps: TWO_STEP_CAPTIONS,
      restartSteps: true,
      // The steps' words in the pair on show (review, 2026-12-08).
      stepCaptions: (drawn, current) => twoStepCaptions(old, drawn[current] ?? joinInputs([a, b], BASE)),
      figureHeading: (drawn, current) => twoStepHeading(joinInputs([a, b], BASE), drawn, current),
      render: (drawn, current, _before, step) => twoStepBars(old, drawn[current] ?? joinInputs([a, b], BASE), step),
      inputs: ['rise', 'fall'],
      inputUnit: '%',
      prompt: `The diagram works back from the price now, one change at a time — step through it with `
        + `Next. It starts on the question's own changes. Then try two changes of your own, starting from `
        + `${money(old)} each time: the table compares undoing them one at a time with undoing the two `
        + 'percentages added together, in the last column.',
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
          `÷ ${100 - f} × 100 = ${money(old * (1 + r / 100))}`,
          `÷ ${100 + r} × 100 = ${money(old)}`,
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
            'undo them one at a time, each through 1% of the price before it',
            'add the two percentages together and undo the total',
          ],
          correct: 0,
          diagnosis: [
            '',
            'That is the last column of your table, and it never lands back on the price you started '
            + 'from — not even when the two percentages are the same. Doing it in one go is not the '
            + 'trouble (the shortcut below does that); adding the percentages is, because the second one '
            + 'was a percentage of a different amount.',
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
      because: 'Each change was a percentage of the price just before it. So the price now is (100 − the '
        + 'fall)% of the price after the rise: dividing by (100 − the fall) gives 1% of that price, and '
        + '× 100 gives it back. That price is (100 + the rise)% of the price before both, so the same '
        + 'again gives the price before both. Last first is not a rule — the other order lands on the '
        + 'same answer — but it makes the amount in between a real price. Adding the percentages treats '
        + 'the second change as a percentage of the original, and it was not.',
      algebraLead: 'In symbols, with R for the rise and F for the fall, both in per cent, undoing the last '
        + 'change first:',
      algebra: 'after the rise = 100 × now ÷ (100 − F)\n'
        + 'before = 100 × after the rise ÷ (100 + R)',
    },
    // Multipliers, as the shortcut (review, 2026-12-07).
    aside: {
      head: 'A shortcut: multipliers',
      body: `Each "÷, then × 100" is one division by a multiplier: ÷ ${100 - b} then × 100 is ÷ ${dec(down)}, `
        + `and ÷ ${100 + a} then × 100 is ÷ ${dec(up)}. The two can even be done as one: ${money(now)} ÷ `
        + `(${dec(up)} × ${dec(down)}) = ${money(now)} ÷ ${dec(both)} = ${money(old)}. That is one change `
        + `done properly: the multipliers are multiplied, a change of ${signed(Math.round((both - 1) * 100))}%, not the ${signed(a - b)}% `
        + 'that adding the percentages gives. It is quicker on a calculator; one at a time shows you the '
        + 'price in between.',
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
  outcomes: {
    lead: 'A sale price, a bill with VAT added, pay after a rise — the amount you are shown has usually '
      + 'had a percentage applied already. Working back to what it was before is one of the commonest '
      + 'percentage questions on the paper, and one of the most often got wrong: the obvious way back '
      + 'gives an answer that looks right and is not.',
    // explain (understand), find, calculate, work (apply).
    points: [
      'explain why putting the same percentage back on does not undo a percentage change',
      'find the original amount from a sale price, through 1% of the original',
      'calculate the amount before a percentage increase, through 1% of it',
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
