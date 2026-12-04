import type { Block, Investigation, Params, Stage } from './types'
import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { barModelGrid, fitLabel } from '../../lib/skills/investigationFigures'
import type { BarModel, BarPiece } from '../../lib/skills/investigationFigures'
import { colors } from '../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// Negative and fractional indices — the seventh investigation, and the first
// on Higher-only content (2026-12-03: 49 marks on the 33 GCSE Higher papers
// coded, 10 on Foundation).
//
// Nothing here is a new rule. Every index the student meets carries on from
// the two they already have — going down a power divides by the base, and
// multiplying adds the powers — and each section finds what the new kind of
// index MUST mean for those to keep working:
//
//   1. Powers of 10 — the table built up from 10¹ to 10⁴, the student finds
//      the rule both ways (up ×10, down ÷10), then carries it on past 10¹ on
//      a place-value chart: 10⁰ = 1, 10⁻¹ = 0.1 = 1/10. Ten first because the
//      numbers below 1 are ones the student already knows (the reviewer's own
//      way in, 2026-12-04).
//   2. Other bases — was 10 special? Keep dividing by the base past a¹, and
//      a⁰ = 1 and a⁻ⁿ = 1/aⁿ fall out for any base. Seen as bars: a positive
//      power is that many ones, a negative power one part of one.
//   3. Half a power — a^½ × a^½ = a¹, so a^½ is the number that multiplies by
//      itself to make a: the side of a square of area a. Then thirds, the
//      same way, worked through.
//   4. Root first — a power like ⅔ is a root and a power together; two ways
//      compared, then two of their own, one negative.
//   5. Spot the mistake — a negative power made negative, and a square done
//      as times 2: the two slips the paper's traps are full of.
//
// Powers are written with Unicode superscripts where a whole number will do
// (2⁻³), and with the page's ^{…} markup where a fraction is needed (27^{⅔});
// table cells and options are plain text, so they hold only numbers.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/**
 * "Write 10^(−n) as a decimal" (d2, numeric) — written for section 1
 * (scripts/draft-fractional-indices.ts). Its traps make the answer negative,
 * multiply 10 by the power, and put the 1 one place too far or too near.
 */
const Q_POWER_OF_TEN = '1debd2c5-0983-4eb7-b0f8-e092455a26cd'
/** "Write a^(−b) as a fraction" (d3, exact): section 2, asked straight. */
const Q_NEGATIVE = '43dfa472-da7c-4e0a-b835-c25850f7a01f'
/** "Evaluate a^(½)" (d3, numeric): section 3's half power. */
const Q_HALF = '27a0fc43-b290-409e-826a-c4866292cf02'
/** "Evaluate a^(⅓)" (d3, numeric): section 3's third. */
const Q_THIRD = '282dc022-3a4c-4c3d-b162-0a1fa9609950'
/**
 * "Evaluate a^(m/n)" (d3, numeric) — written for section 4
 * (scripts/draft-fractional-indices.ts). Its traps multiply by the fraction,
 * stop at the root, power without rooting, and double where they should
 * square. A draft until the reviewer publishes it; an unpublished check
 * simply does not show.
 */
const Q_ROOT_THEN_POWER = 'b6a3e0f2-5c1d-4a8e-9f27-3d4c8b1e6a05'
/**
 * "Evaluate a^(−m/n)" (d4, fraction) — written for section 5. Its traps make
 * the answer negative, forget the 1 over, and stop at the root.
 */
const Q_NEGATIVE_FRACTION = 'c7e1d9a4-2b6f-4f3e-8a15-6e9b2d4c7f18'
/**
 * "Evaluate (b/a)^(−m/n)" (d4, fraction) — the exam's favourite, handed over
 * at the end: a fraction flipped by the minus, then rooted and powered.
 */
const Q_FRACTION_BASE = 'd2f8b5c3-7a4e-4b9d-a6c1-8f3e5d2b9a47'

// ─── Writing powers ──────────────────────────────────────────────────────────

const SUP: Readonly<Record<string, string>> = {
  0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻',
}
/** A whole-number power in superscript: 3 → ³, −2 → ⁻². */
export const sup = (n: number) => String(n).split('').map(c => SUP[c] ?? c).join('')

const VULGAR: Readonly<Record<string, string>> = {
  '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '2/5': '⅖', '3/5': '⅗', '4/5': '⅘',
}
/** m/n as one character, ⅔, where Unicode has one. Every fraction here does. */
export const vulgar = (m: number, n: number) => VULGAR[`${m}/${n}`] ?? `${m}/${n}`

const ROOT: Readonly<Record<number, string>> = { 2: 'square root', 3: 'cube root', 4: 'fourth root', 5: 'fifth root' }
const POWER: Readonly<Record<number, string>> = { 2: 'square', 3: 'cube', 4: 'fourth power' }

/** The kinds of piece: one, and the power. Every piece is named too, never only coloured. */
const ONE = colors.primary
const THE_POWER = colors.warning

// ─── Stage 1: powers of 10 ───────────────────────────────────────────────────
//
// The reviewer's own way in (2026-12-04): 10², 10³ and 10⁴ built up on a
// place-value chart, the rule found both ways — up a row × 10, down a row
// ÷ 10 — then carried on down past 10¹. Ten first, because every number it
// lands on below 1 is a decimal the student can already read, and the chart's
// column headings ARE the fractions: the 1 in 10⁻² sits under {1/100}.

/** The chart has room for 10⁴ at the top down to 10⁻⁴ at the bottom. */
const TEN_TOP = 4
const AX_TEN: RenderedAxis = { min: 0, max: 78, step: 6, label: '' }
const AY_TEN: RenderedAxis = { min: 0, max: 54, step: 6, label: '' }
/** Where the columns start, after the row names, and how wide each is. */
const COL_X = 9
const COL_W = 7.5
const ROW_H = 5
/** The column headings, ten thousands to ten-thousandths: each column is 1 of these. */
const HEADS = ['10000', '1000', '100', '10', '1', '{1/10}', '{1/100}', '{1/1000}', '{1/10000}'] as const
/** The ones column. */
const ONES = TEN_TOP
/** The rows built for the student before anything is asked, in the order they arrive. */
const BUILT = [2, 3, 4, 1] as const

/** The bottom edge of 10ⁿ's row: 10⁴ at the top. */
const rowY = (n: number) => 2 + (n + TEN_TOP) * ROW_H
/** The column 10ⁿ's 1 sits in: 0 the ten thousands, 4 the ones, 8 the ten-thousandths. */
const colOf = (n: number) => TEN_TOP - n
const colMid = (c: number) => COL_X + (c + 0.5) * COL_W

/** 10ⁿ as an ordinary number: 1000, or 0.01. */
export const tenValue = (n: number) => (n >= 0 ? String(10 ** n) : `0.${'0'.repeat(-n - 1)}1`)

/**
 * The place-value chart, a row per power of 10, each a 1 and the zeros that
 * hold it in place. The newest row's 1 is shaded: where it lands is the thing
 * to look at. Rows not reached yet are drawn dashed and empty, so the chart
 * carries on below the last row filled in.
 */
function tenChart(shown: readonly number[], newest?: number): RenderedGrid {
  const bars: BarModel[] = []
  const labels: GridLabel[] = []
  const right = COL_X + HEADS.length * COL_W
  const dividers = HEADS.slice(1).map((_, j) => COL_X + (j + 1) * COL_W)
  for (let n = TEN_TOP; n >= -TEN_TOP; n--) {
    const y = rowY(n)
    if (!shown.includes(n)) {
      bars.push({ y, height: ROW_H, pieces: [{ from: COL_X, to: right, fill: 'removed' }], dividers })
      continue
    }
    const c = colOf(n)
    const pieces: BarPiece[] = [{ from: COL_X, to: right, fill: 'light', tone: ONE }]
    if (n === newest) {
      pieces.push({ from: COL_X + c * COL_W, to: COL_X + (c + 1) * COL_W, fill: 'shaded', tone: THE_POWER, appear: 0.2 })
    }
    bars.push({ y, height: ROW_H, pieces, dividers })
    const name = `10${sup(n)}`
    labels.push({ x: fitLabel(COL_X / 2, name, AX_TEN), y, text: name, dy: -7 })
    // The 1, and a 0 in every column between it and the ones.
    for (let k = Math.min(c, ONES); k <= Math.max(c, ONES); k++) {
      labels.push({ x: colMid(k), y, text: k === c ? '1' : '0', dy: -7 })
    }
  }
  HEADS.forEach((text, j) => labels.push({ x: colMid(j), y: rowY(TEN_TOP) + ROW_H, text, dy: -9 }))
  const point = COL_X + (ONES + 1) * COL_W
  labels.push({ x: fitLabel(point, 'decimal point', AX_TEN), y: rowY(-TEN_TOP), text: 'decimal point', dy: 14 })
  return barModelGrid({
    x: AX_TEN,
    y: AY_TEN,
    bars,
    guides: [{ x: point, from: rowY(-TEN_TOP), to: rowY(TEN_TOP) + ROW_H }],
    labels,
  })
}

function powersOfTen(): Stage {
  return {
    title: 'Powers of 10',
    ask: 'Each row of the chart is a power of 10, written as an ordinary number. '
      + 'What happens to the number from one row to the next?',
    axes: { x: AX_TEN, y: AY_TEN },
    build: {
      steps: [
        '10² = 10 × 10 = 100: a 1 in the hundreds column',
        '10³ = 10 × 10 × 10 = 1000',
        '10⁴ = 10 × 10 × 10 × 10 = 10000',
        'And 10¹ is just one 10: 10¹ = 10',
      ],
      render: step => tenChart(BUILT.slice(0, step + 1), BUILT[step]),
    },
    predict: {
      prompt: 'Going from one row to the next, what happens to the number?',
      on: {
        kind: 'choice',
        options: [
          'Up a row: × 10. Down a row: ÷ 10.',
          'Up a row: + 10. Down a row: − 10.',
          'Up a row: × 10. Down a row: − 10.',
        ],
        correct: 0,
        wrong: [
          '',
          '+ 10 would take 100 to 110, not 1000. Going up a row, the 1 moves a whole column to the left.',
          'Going up is × 10, so going down has to undo it: − 10 would take 1000 to 990, not 100.',
        ],
      },
      right: 'Up a row multiplies by 10, and down a row divides by 10.',
      explain: [
        '10² = 100 and 10³ = 1000: going up a row multiplies by 10, and the 1 moves a column to the left.',
        'So going down a row divides by 10, and the 1 moves a column to the right: 1000 ÷ 10 = 100.',
      ],
    },
    control: {
      name: 'power',
      verb: 'try',
      prompt: 'Now keep going down, past 10¹. Type any power of 10 — positive, zero or negative — and see '
        + 'where the 1 lands.',
      hint: `A whole number from −${TEN_TOP} to ${TEN_TOP}.`,
      domain: { min: -TEN_TOP, max: TEN_TOP, step: 1 },
      render: (drawn, current) => tenChart([...BUILT, ...drawn], drawn[current]),
      label: v => `10${sup(v)} = ${tenValue(v)}`,
      row: v => [`10${sup(v)}`, tenValue(v), v < 0 ? `1/${10 ** -v}` : '–'],
      order: 'descending',
      coverage: drawn => {
        if (!drawn.includes(0)) return 'Now try a power of 0.'
        if (!drawn.some(v => v < 0)) return 'Now try a negative power.'
        return new Set(drawn.filter(v => v < 0)).size < 2
          ? 'Try one more negative power, to see the pattern carry on.'
          : null
      },
    },
    observe: { headers: ['power', 'value', 'as a fraction'] },
    conclude: {
      // 'one', not '1': the working is full of 1s — it is where the 1 lands
      // — and a blank's answer may not appear in it (shared test).
      sentence: ['10⁰ is ', ', and 10 to a negative power is ', ' 10 to the same positive power.'],
      slots: [
        {
          options: ['one', 'zero'],
          correct: 0,
          diagnosis: [
            '',
            'Your chart says otherwise: one row down from 10¹ = 10 is 10 ÷ 10 = 1, a 1 in the ones column.',
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
        {
          options: ['1 over', 'minus'],
          correct: 0,
          diagnosis: [
            '',
            'None of your rows went below zero: 10⁻¹ was 0.1, a small positive number. The minus in the '
              + 'power means 1 over, not a negative answer.',
          ],
          misconception: ['', 'sign_error'],
        },
      ],
      because: 'Going down a row divides by 10, which moves the 1 one column to the right. From 10¹ = 10 '
        + 'that gives 10⁰ = 1, then 10⁻¹ = 0.1 = {1/10} and 10⁻² = 0.01 = {1/100}: each negative power is '
        + '1 over the positive one, and its 1 sits that many places after the decimal point.',
      algebraLead: 'For n a whole number:',
      algebra: '10⁰ = 1\n10⁻ⁿ = {1/10ⁿ}',
    },
    check: [{
      questionId: Q_POWER_OF_TEN,
      because: 'Write a negative power of 10 as a decimal — where the 1 lands on the chart. Its traps '
        + 'make the answer negative, multiply 10 by the power, or put the 1 a place too far or too near.',
    }],
  }
}

// ─── Stage 2: other bases ───────────────────────────────────────────────────
//
// Going down the powers of a divides by a each time. Carried on past a¹ —
// which is all a⁰ and a negative power are — a⁰ = a ÷ a = 1 and a⁻ⁿ = 1/aⁿ.
// Drawn against a bar of 1: a positive power is that many ones, a negative
// power one of that many equal parts of one, so 3² and 3⁻² are the same 9
// seen from both sides.

/** The base. Each draws its powers up to the most that still fit as ones on a bar. */
const S1 = [2, 3, 4, 5] as const
/** The highest power drawn of each base: a bar of at most 30 ones. */
const topPower = (a: number) => Math.floor(Math.log(30) / Math.log(a) + 1e-9)

const AX: RenderedAxis = { min: 0, max: 72, step: 6, label: '' }
const AY: RenderedAxis = { min: 0, max: 30, step: 6, label: '' }
const BAR_X = 6
const BAR_W = 60
const BAR_H = 5
const BAR_Y = [20, 7] as const

/** a to the n as plain text: 8, or 1/9. */
const valuePlain = (a: number, n: number) => (n >= 0 ? String(a ** n) : `1/${a ** -n}`)
/** a to the n for prose and figure labels: 8, or a stacked {1/9}. */
const valueProse = (a: number, n: number) => (n >= 0 ? String(a ** n) : `{1/${a ** -n}}`)

/**
 * aⁿ against a bar of 1. A positive power: the bottom bar grows from one 1 to
 * aⁿ of them. A negative power: 1 cut into a^|n| equal parts, and the bottom
 * bar shrinks from the whole of 1 to one part.
 */
function onesBars(a: number, n: number): RenderedGrid {
  const k = a ** Math.abs(n)
  const labels: GridLabel[] = []
  const bars: BarModel[] = []
  const left = BAR_X
  const head = (text: string, x: number, y: number) =>
    labels.push({ x: fitLabel(x, text, AX), y: y + BAR_H, text, dy: -6 })
  if (n >= 0) {
    const u = BAR_W / k
    bars.push({ y: BAR_Y[0], height: BAR_H, pieces: [{ from: left, to: left + u, fill: 'light', tone: ONE }] })
    head('1', left + u / 2, BAR_Y[0])
    bars.push({
      y: BAR_Y[1],
      height: BAR_H,
      pieces: [{
        from: left, to: left + BAR_W, fill: 'shaded', tone: THE_POWER,
        ...(k > 1 ? { grow: { from: u, start: 0.2, end: 1.2 } } : {}),
      }],
      dividers: Array.from({ length: k - 1 }, (_, j) => left + (j + 1) * u),
    })
    head(n === 0 ? `${a}⁰ = 1` : `${a}${sup(n)} = ${k}: ${k} ones`, left + BAR_W / 2, BAR_Y[1])
  } else {
    const part = BAR_W / k
    bars.push({
      y: BAR_Y[0],
      height: BAR_H,
      pieces: [{ from: left, to: left + BAR_W, fill: 'light', tone: ONE }],
      dividers: Array.from({ length: k - 1 }, (_, j) => left + (j + 1) * part),
    })
    head(`1, cut into ${k} equal parts`, left + BAR_W / 2, BAR_Y[0])
    bars.push({
      y: BAR_Y[1],
      height: BAR_H,
      pieces: [{
        from: left, to: left + part, fill: 'shaded', tone: THE_POWER,
        grow: { from: BAR_W, start: 0.2, end: 1.2 },
      }],
    })
    // Over the one part, not centred on the page: across the middle it read as
    // belonging to nothing (seen live, 2026-12-03). fitLabel keeps it on the figure.
    head(`${a}${sup(n)} = ${valueProse(a, n)}: one of the ${k} parts`, left + part / 2, BAR_Y[1])
  }
  const working = n > 0
    ? `${a}${sup(n)} = ${Array.from({ length: n }, () => a).join(' × ')} = ${k}`
    : n === 0
      ? `${a}⁰ = ${a}¹ ÷ ${a} = 1`
      : `${a}${sup(n)} = 1 ÷ ${a}${sup(-n)} = ${valueProse(a, n)}`
  labels.push({ x: fitLabel(AX.max / 2, working, AX), y: BAR_Y[1], text: working, dy: 15, appear: 1.2 })
  return barModelGrid({ x: AX, y: AY, bars, labels })
}

function otherBases(p: Params): Stage {
  const a = S1[p.s1]
  const top = topPower(a)
  const down = [2, 1].map(n => `${a}${sup(n)} = ${a ** n}`).join(', ')
  return {
    title: 'Other bases',
    ask: `Does the same happen with other numbers? Going down the powers of ${a}, each one is the one above it divided by ${a}: `
      + `${down}. What happens if you keep going, below ${a}¹?`,
    coldAsk: `Going down the powers of ${a}, each one is the one above it divided by ${a}: ${down}. `
      + `What happens if you keep going, below ${a}¹?`,
    axes: { x: AX, y: AY },
    predict: {
      prompt: `So what is ${a}⁰?`,
      on: {
        kind: 'choice',
        options: ['1', '0', String(a)],
        correct: 0,
        wrong: [
          '',
          `0 reads ${a}⁰ as ${a} × 0, as if the power multiplied.`,
          `${a} is ${a}¹ again: the power went down and the number did not.`,
        ],
      },
      right: `${a}⁰ = 1.`,
      explain: [
        `Each step down divides by ${a}: ${a}² = ${a ** 2}, and ${a}¹ = ${a ** 2} ÷ ${a} = ${a}.`,
        `One more step down: ${a}⁰ = ${a} ÷ ${a} = 1.`,
      ],
    },
    control: {
      name: 'power',
      verb: 'try',
      prompt: `Type any power of ${a} — positive, zero or negative — and see it against a bar of 1.`,
      hint: `A whole number from −${top} to ${top}.`,
      domain: { min: -top, max: top, step: 1 },
      suggest: [2, 1],
      // Before a try, the first power: a ones.
      render: (drawn, current) => onesBars(a, drawn[current] ?? 1),
      label: v => `${a}${sup(v)} = ${valuePlain(a, v)}`,
      row: v => [`${a}${sup(v)}`, valuePlain(a, v), `${a}${sup(v + 1)} ÷ ${a} = ${valuePlain(a, v + 1)} ÷ ${a}`],
      // Highest power first, whatever order they were tried in, so "the one
      // above" is the row above wherever the powers run on (seen live,
      // 2026-12-03: in the order typed, the pattern did not show).
      order: 'descending',
      coverage: drawn => {
        if (!drawn.includes(0)) return 'Now try a power of 0.'
        if (!drawn.some(v => v < 0)) return 'Now try a negative power.'
        return new Set(drawn).size < 3 ? 'Try one more power, to see the pattern carry on.' : null
      },
    },
    observe: { headers: ['power', 'value', `the one above, ÷ ${a}`] },
    conclude: {
      // "Any number except 0": 0⁰ and 0⁻¹ are not defined, and a rule stated
      // for all numbers has to be true of all of them (review lesson 8).
      sentence: ['Any number except 0, to the power 0, is ', ', and a negative power is ', ' the positive power.'],
      slots: [
        {
          options: ['1', '0'],
          correct: 0,
          diagnosis: [
            '',
            `Your table says otherwise: ${a}⁰ came out as ${a}¹ ÷ ${a}, and any number divided by itself is 1.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
        {
          options: ['1 over', 'minus'],
          correct: 0,
          diagnosis: [
            '',
            `None of your rows went below zero: ${a}⁻¹ was 1/${a}, a small positive number. The minus `
              + 'in the power means 1 over, not a negative answer.',
          ],
          misconception: ['', 'sign_error'],
        },
      ],
      because: 'Going down a power divides by the number. From a¹ = a, one step down gives a ÷ a = 1, '
        + 'so a⁰ = 1 whatever a is — as long as it is not 0, which cannot be divided by. The next step '
        + 'gives 1 ÷ a, and every step after divides again — so a negative power is 1 over the same '
        + 'positive power.',
      algebraLead: 'For any number a except 0, and n a whole number:',
      algebra: 'a⁰ = 1\na⁻ⁿ = {1/aⁿ}',
    },
    naming: {
      label: 'Concept',
      term: 'reciprocal',
      means: `1 over a number is its reciprocal. A negative power is the reciprocal of the positive one: `
        + `on your bars, ${a}² is ${a ** 2} ones and ${a}⁻² is one of ${a ** 2} parts of 1.`,
      elsewhere: '*Reciprocal* is from the Latin for going back and forth, as in *reciprocate*: '
        + 'two numbers that undo each other, like 4 and {1/4}.',
      onThePaper: 'Write 5⁻² as a fraction. / Find the value of 7⁰.',
    },
    check: [{
      questionId: Q_NEGATIVE,
      because: 'Write a negative power as a fraction, asked straight — the rule this section built. '
        + 'Its traps make the answer negative, or forget the 1 over.',
    }],
  }
}

// ─── Stage 3: half a power ───────────────────────────────────────────────────
//
// Multiplying adds the powers, so a^½ × a^½ = a^(½ + ½) = a¹ = a: a^½ is the
// number that makes a when two of it multiply — the side of a square whose
// area is a. Any number, not only square ones: 10 has a side of 3.16…, and
// that is 10^½ too. Then thirds the same way, worked through: three of a^⅓
// multiply to a, the cube root.

/** [the square number predicted on, the cube worked through, the cube to try]. */
const S2 = [[9, 8, 27], [16, 27, 64], [25, 64, 8], [36, 125, 27]] as const

const AY_SQUARE: RenderedAxis = { min: 0, max: 54, step: 6, label: '' }
/** Axis units to one unit of length: a side of 10 (area 100) is 40 units, as tall as fits. */
const SQ = 4
const SQ_Y = 6

/** A root to 2 decimal places with an ellipsis, or exactly when it is whole. */
const rootText = (v: number, n = 2) => {
  const r = v ** (1 / n)
  const whole = Math.round(r)
  return Math.abs(whole ** n - v) < 1e-9 ? String(whole) : `${r.toFixed(2)}…`
}
const isSquare = (v: number) => Number.isInteger(Math.round(Math.sqrt(v))) && Math.round(Math.sqrt(v)) ** 2 === v

/**
 * A square of area v, its side v^½. A square number is drawn as rows of unit
 * squares — 9 of them, 3 by 3 — so the side can be counted; any other has a
 * side that is not whole, and is drawn whole.
 */
function squareOf(v: number): RenderedGrid {
  const r = Math.sqrt(v)
  const side = r * SQ
  const x0 = AX.max / 2 - side / 2
  const bars: BarModel[] = []
  if (isSquare(v)) {
    const n = Math.round(r)
    for (let i = 0; i < n; i++) {
      bars.push({
        y: SQ_Y + i * SQ,
        height: SQ,
        pieces: [{ from: x0, to: x0 + side, fill: 'light', tone: ONE }],
        dividers: Array.from({ length: n - 1 }, (_, j) => x0 + (j + 1) * SQ),
        // A row at a time, from the bottom: the square built up.
        appear: 0.1 + (0.8 * i) / n,
      })
    }
  } else {
    bars.push({ y: SQ_Y, height: side, pieces: [{ from: x0, to: x0 + side, fill: 'light', tone: ONE }], appear: 0.1 })
  }
  const exact = isSquare(v)
  const s = rootText(v)
  const labels: GridLabel[] = [
    { x: fitLabel(AX.max / 2, `area ${v}`, AX), y: SQ_Y + side, text: `area ${v}`, dy: -6 },
    {
      x: fitLabel(AX.max / 2, `side √${v} = ${s}`, AX), y: SQ_Y, text: `side √${v} = ${s}`, dy: 15, appear: 1,
    },
  ]
  if (exact) labels.push({ x: fitLabel(AX.max / 2, `${s} × ${s} = ${v}`, AX), y: SQ_Y, text: `${s} × ${s} = ${v}`, dy: 30, appear: 1 })
  return barModelGrid({ x: AX, y: AY_SQUARE, bars, labels })
}

function halfAPower(p: Params): Stage {
  const [b, c, d] = S2[p.s2]
  const rb = Math.round(Math.sqrt(b))
  const rc = Math.round(Math.cbrt(c))
  const rd = Math.round(Math.cbrt(d))
  const third: Block = {
    kind: 'solve',
    label: 'Worked example: a third',
    intro: 'Three thirds make a whole, so three of a power of ⅓ multiply to the whole number.',
    start: `${c}^{⅓} × ${c}^{⅓} × ${c}^{⅓}`,
    steps: [
      { move: 'Multiplying adds the powers', line: `= ${c}^{⅓ + ⅓ + ⅓}` },
      { move: 'Three thirds make 1', line: `= ${c}¹ = ${c}` },
      { move: `${rc} × ${rc} × ${rc} = ${c}`, line: `So ${c}^{⅓} = ${rc}` },
    ],
    after: `${c}^{⅓} = ${rc}: the cube root of ${c}.`,
  }
  const thirdOwn: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Choose the line that is right.',
    start: `${d}^{⅓}`,
    steps: [{
      move: `Three of it multiply to make ${d}`,
      line: `${d}^{⅓} = ${rd}`,
      ask: {
        kind: 'choose',
        wrong: [
          {
            line: `${d}^{⅓} = ${d % 3 === 0 ? d / 3 : `{${d}/3}`}`,
            why: `That is a third of ${d}: the ⅓ taken as a multiplier.`,
            misconception: 'power_confused_with_multiply',
          },
          {
            line: `${d}^{⅓} = √${d}`,
            why: `That is the square root: two of it multiply to ${d}, and a power of ⅓ needs three.`,
            misconception: '',
          },
        ],
      },
    }],
    after: `${rd} × ${rd} × ${rd} = ${d} ✓`,
  }
  return {
    title: 'Half a power',
    ask: `Multiplying adds the powers: ${b}² × ${b}³ = ${b}⁵. So what could a power of ½ mean? `
      + `Think about ${b}^{½} × ${b}^{½}.`,
    axes: { x: AX, y: AY_SQUARE },
    predict: {
      prompt: `${b}^{½} is…`,
      on: {
        kind: 'choice',
        options: [String(rb), String(b / 2), String(b * b)],
        correct: 0,
        wrong: [
          '',
          `${b / 2} is half of ${b}: the ½ taken as a multiplier.`,
          `${b * b} is ${b}²: the power 2, not ½.`,
        ],
      },
      right: `${b}^{½} = ${rb}.`,
      explain: [
        `Multiplying adds the powers, so ${b}^{½} × ${b}^{½} = ${b}^{½ + ½} = ${b}¹ = ${b}.`,
        `So ${b}^{½} is the number that makes ${b} when two of it multiply: ${rb} × ${rb} = ${b}.`,
      ],
    },
    control: {
      name: 'number',
      verb: 'try',
      prompt: 'Type any number, and see the square it is the area of. Its power ½ is the side.',
      hint: 'A whole number from 1 to 100.',
      domain: { min: 1, max: 100, step: 1 },
      suggest: [16, 20],
      render: (drawn, current) => squareOf(drawn[current] ?? b),
      label: v => `${v}, side ${rootText(v)}`,
      row: v => [String(v), rootText(v), isSquare(v)
        ? `${rootText(v)} × ${rootText(v)} = ${v}`
        : `${rootText(v)} × ${rootText(v)} ≈ ${v}`],
      coverage: drawn => {
        if (new Set(drawn).size < 2) return 'Try a second number.'
        if (!drawn.some(v => !isSquare(v))) return 'Now try a number that is not a square number.'
        return null
      },
    },
    observe: { headers: ['the number', 'its power ½', 'times itself'] },
    blocks: [third, thirdOwn],
    conclude: {
      sentence: ['A power of ½ is the ', ', and a power of ⅓ is the ', '.'],
      slots: [
        {
          options: ['square root', 'half'],
          correct: 0,
          diagnosis: [
            '',
            `Half of ${b} is ${b / 2}, but two of ${b}^{½} have to multiply to ${b}, and ${b / 2} × ${b / 2} `
              + `is ${(b / 2) ** 2}.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
        {
          options: ['cube root', 'third'],
          correct: 0,
          diagnosis: [
            '',
            `Three of ${c}^{⅓} multiply to ${c}: ${rc} × ${rc} × ${rc}. A third of ${c} would be added `
              + 'three times, not multiplied.',
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
      ],
      because: 'Multiplying adds the powers, so two halves make a whole: a^{½} × a^{½} = a¹ = a. The '
        + 'number that makes a when it multiplies by itself is its square root. In the same way three '
        + 'thirds make a whole, so a^{⅓} is the cube root.',
      algebraLead: 'For any positive number a:',
      algebra: 'a^{½} = √a\na^{⅓} = ∛a',
    },
    check: [
      {
        questionId: Q_HALF,
        because: 'A power of ½, asked straight. Its traps halve the number or square it.',
      },
      {
        questionId: Q_THIRD,
        because: 'A power of ⅓, asked straight. Its traps take a third, or the square root.',
      },
    ],
  }
}

// ─── Stage 4: root first ─────────────────────────────────────────────────────
//
// A power like ⅔ is a root and a power together: the bottom is the root, the
// top the power, and they go in either order. Ali roots first, Beth powers
// first; both are right, and Ali's numbers stay small. Then two of their own:
// a fraction, and a negative fraction — the minus is 1 over, from sections 1 and 2.

/**
 * [base, top, bottom] compared, then the student's own. No root is 2 where the
 * power is 2: 2² = 2 × 2 would make section 5's slip — a square done as times
 * 2 — read as right. 8^⅔ did it, caught by the test.
 */
const S3 = [
  { compare: [27, 2, 3], own: [16, 3, 4], neg: [64, 2, 3] },
  { compare: [64, 2, 3], own: [27, 4, 3], neg: [125, 2, 3] },
  { compare: [16, 3, 4], own: [125, 2, 3], neg: [27, 2, 3] },
  { compare: [125, 2, 3], own: [32, 3, 5], neg: [27, 2, 3] },
] as const

/** a^(m/n), worked out: the root, and the answer. */
const fracPower = (a: number, m: number, n: number) => {
  const r = Math.round(a ** (1 / n))
  return { r, value: r ** m }
}

function rootFirst(p: Params): Stage {
  const { compare: [a, m, n], own: [e, em, en], neg: [g, gm, gn] } = S3[p.s3]
  const { r, value } = fracPower(a, m, n)
  const ro = fracPower(e, em, en)
  const rg = fracPower(g, gm, gn)
  const frac = vulgar(m, n)
  const compare: Block = {
    kind: 'compare',
    label: 'Two ways',
    intro: `${frac} is two things at once: the bottom, ${n}, is a ${ROOT[n]}, and the top, ${m}, is a `
      + `${POWER[m]}. Ali takes the ${ROOT[n]} first; Beth takes the ${POWER[m]} first.`,
    start: `${a}^{${frac}}`,
    methods: [
      {
        name: `Ali: the ${ROOT[n]} first`,
        lines: [
          { move: `The ${ROOT[n]}, then the ${POWER[m]}`, line: `= (${a}^{${vulgar(1, n)}})${sup(m)}` },
          { move: `${a}^{${vulgar(1, n)}} = ${r}`, line: `= ${r}${sup(m)}` },
          { move: `Work out ${r}${sup(m)}`, line: `= ${value}` },
        ],
      },
      {
        name: `Beth: the ${POWER[m]} first`,
        lines: [
          { move: `The ${POWER[m]}, then the ${ROOT[n]}`, line: `= (${a}${sup(m)})^{${vulgar(1, n)}}` },
          { move: `Work out ${a}${sup(m)}`, line: `= ${a ** m}^{${vulgar(1, n)}}` },
          { move: `The ${ROOT[n]} of ${a ** m}`, line: `= ${value}` },
        ],
      },
    ],
    question: {
      prompt: 'Which of them is right?',
      options: ['Both of them', 'Only Ali', 'Only Beth'],
      correct: 0,
      wrong: [
        '',
        `Beth is right too: ${value} is the ${ROOT[n]} of ${a ** m}.`,
        `Ali is right too — and his numbers never went past ${Math.max(r, value)}.`,
      ],
      misconception: ['', '', ''],
    },
    explain: [
      `Both found ${a}^{${frac}} = ${value}: the root and the power can go in either order.`,
      `Ali's numbers stayed small. Beth had to find the ${ROOT[n]} of ${a ** m}.`,
      'Taking the root first is usually easier: the numbers stay small.',
    ],
  }
  const ownFrac = vulgar(em, en)
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Choose each line, then type the number it comes to.',
    start: `${e}^{${ownFrac}}`,
    steps: [
      {
        move: `The ${ROOT[en]}, then the ${POWER[em]}`,
        line: `= (${e}^{${vulgar(1, en)}})${sup(em)}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `= ${e} × ${ownFrac}`,
              why: `That multiplies by ${ownFrac}. A power is not a multiplier: ${ownFrac} as a power is a `
                + `${ROOT[en]} and a ${POWER[em]}.`,
              misconception: 'power_confused_with_multiply',
            },
            {
              line: `= (${e}^{${vulgar(1, em)}})${sup(en)}`,
              why: `That has the top and bottom swapped: the bottom, ${en}, is the root, and the top, ${em}, `
                + 'the power.',
              misconception: '',
            },
          ],
        },
      },
      {
        move: `${e}^{${vulgar(1, en)}} = ${ro.r}`,
        line: `= ${ro.r}${sup(em)}`,
        ask: { kind: 'type', before: '= ', answer: ro.r, after: sup(em) },
      },
      {
        move: `Work out ${ro.r}${sup(em)}`,
        line: `= ${ro.value}`,
        ask: { kind: 'type', before: '= ', answer: ro.value, after: '' },
      },
    ],
    after: `${e}^{${ownFrac}} = ${ro.value}`,
  }
  const negFrac = vulgar(gm, gn)
  const ownNegative: Block = {
    kind: 'solve',
    label: 'And a negative one',
    intro: 'The minus first: from the first two sections, a negative power is 1 over the positive power.',
    start: `${g}^{−${negFrac}}`,
    steps: [
      {
        move: 'A negative power is 1 over the positive power',
        line: `= 1 ÷ ${g}^{${negFrac}}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `= −${g}^{${negFrac}}`,
              why: 'That makes it negative. A negative power means 1 over the positive power; it never makes '
                + 'the answer negative.',
              misconception: 'sign_error',
            },
            {
              line: `= ${g}^{${negFrac}} − 1`,
              why: 'That takes 1 away. The minus in a power means 1 over, not taking away.',
              misconception: '',
            },
          ],
        },
      },
      {
        move: `The ${ROOT[gn]}, then the ${POWER[gm]}`,
        line: `= 1 ÷ ${rg.r}${sup(gm)}`,
        ask: { kind: 'type', before: '= 1 ÷ ', answer: rg.r, after: sup(gm) },
      },
      {
        move: `Work out ${rg.r}${sup(gm)}`,
        line: `= 1 ÷ ${rg.value}`,
        ask: { kind: 'type', before: '= 1 ÷ ', answer: rg.value, after: '' },
      },
      { move: 'As a fraction', line: `= {1/${rg.value}}` },
    ],
    after: `${g}^{−${negFrac}} = {1/${rg.value}}`,
  }
  return {
    title: 'Root first',
    ask: `${a}^{${frac}}\nA power like ${frac} is a root and a power at once. Which do you do first?`,
    blocks: [compare, own, ownNegative],
    conclude: {
      sentence: ['A fractional power is a root and a power together, and taking the ', ' first keeps the numbers small.'],
      slots: [{
        options: ['root', 'power'],
        correct: 0,
        diagnosis: [
          '',
          `Beth took the ${POWER[m]} first and had to find the ${ROOT[n]} of ${a ** m}; Ali took the `
            + `${ROOT[n]} first and never went past ${Math.max(r, value)}.`,
        ],
        misconception: ['', ''],
      }],
      because: 'The bottom of the fraction is the root and the top is the power, and they can go in either '
        + 'order. Rooting first makes the number smaller before it is powered, so there is less to work out.',
      algebraLead: 'For any positive number a:',
      algebra: 'a^{m/n} = (ⁿ√a)ᵐ',
    },
    check: [{
      questionId: Q_ROOT_THEN_POWER,
      because: 'A fractional power with a top bigger than 1, asked straight. Its traps multiply by the '
        + 'fraction, stop at the root, power without rooting, or double where they should square.',
    }],
  }
}

// ─── Stage 5: spot the mistake ───────────────────────────────────────────────
//
// The two slips the coded papers' traps keep finding, each in someone else's
// working: a negative power made into a negative answer (Jo, on the first
// line), and a square done as times 2 (Amir, on his last, after two right
// lines). Then the rule that says what a minus and a 2 in a power each mean.

/** [Jo's square number, Amir's cube]. Amir's root is never 2, where 2² = 2 × 2 would hide his slip. */
const S4 = [[16, 27], [25, 64], [36, 125], [49, 216]] as const

function spotTheMistake(p: Params): Stage {
  const [jn, kn] = S4[p.s4]
  const j = Math.round(Math.sqrt(jn))
  const k = Math.round(Math.cbrt(kn))
  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Jo worked this one out. Which is the first line that is wrong?',
    start: `${jn}^{−½}`,
    lines: [
      // Neutral, as the linear equations slips' moves are: "a negative power
      // makes it negative" beside the line gave the slip away (seen live).
      { move: 'Deal with the minus', line: `= −${jn}^{½}` },
      { move: `${jn}^{½} = ${j}`, line: `= −${j}` },
    ],
    wrongAt: 0,
    notHere: [
      '',
      `${jn}^{½} is ${j}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        'A negative power means 1 over, not a negative answer',
        `${jn}^{½} should have been halved`,
        'The minus should have gone on the ½ instead',
      ],
      correct: 0,
      wrong: [
        '',
        `A power of ½ is a square root, not a half — and the second line has that right. Follow the minus.`,
        'The minus was on the ½ already: that is what the question says. What does a minus in a power mean?',
      ],
      misconception: ['', 'power_confused_with_multiply', ''],
    },
    fix: [
      `A negative power is 1 over the positive power: ${jn}^{−½} = 1 ÷ ${jn}^{½} = {1/${j}}.`,
      `It is a small positive number. A minus in the power never makes the answer negative.`,
    ],
  }
  const amir: Block = {
    kind: 'mistake',
    label: 'And another',
    intro: 'Amir worked this one out. Which is the first line that is wrong?',
    start: `${kn}^{⅔}`,
    lines: [
      { move: 'The cube root, then the square', line: `= (${kn}^{⅓})²` },
      { move: `${kn}^{⅓} = ${k}`, line: `= ${k}²` },
      { move: `Work out ${k}²`, line: `= ${2 * k}` },
    ],
    wrongAt: 2,
    notHere: [
      'That one is right: ⅔ is a cube root, then a square — root first, as in section 4. Look further on.',
      `${k} × ${k} × ${k} = ${kn}, so ${kn}^{⅓} is ${k}. That one is right too. Look further on.`,
      '',
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `${k}² is ${k} × ${k}, not ${k} × 2`,
        'The square should have come before the root',
        `⅔ should have multiplied ${kn}`,
      ],
      correct: 0,
      wrong: [
        '',
        'Either order is right, and the root first was the easier choice. Look at the last line.',
        `A power is not a multiplier: ⅔ as a power is a cube root and a square, and the first two lines did that.`,
      ],
      misconception: ['', '', 'power_confused_with_multiply'],
    },
    fix: [
      `${k}² = ${k} × ${k} = ${k * k}, so ${kn}^{⅔} = ${k * k}.`,
    ],
  }
  return {
    title: 'Spot the mistake',
    ask: 'Two pieces of working, each with a slip in it. Find where each one goes wrong.',
    blocks: [jo, amir],
    conclude: {
      sentence: ['A minus in a power means ', ', and the 2 in a power means ', '.'],
      slots: [
        {
          options: ['1 over', 'a negative answer'],
          correct: 0,
          diagnosis: [
            '',
            `That was Jo's slip: ${jn}^{−½} came out as −${j}, but it is 1/${j} — a small positive number.`,
          ],
          misconception: ['', 'sign_error'],
        },
        {
          options: ['times itself', 'times 2'],
          correct: 0,
          diagnosis: [
            '',
            `That was Amir's slip: ${k}² came out as ${2 * k}, but it is ${k} × ${k} = ${k * k}.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
      ],
      because: 'A power counts multiplications, and every kind of power carries that on: a 2 is two of the '
        + 'number multiplied, a minus is 1 over the positive power, and a fraction is a root. None of them '
        + 'is a times-by, and none of them makes the answer negative.',
    },
    check: [{
      questionId: Q_NEGATIVE_FRACTION,
      because: 'A negative fractional power, asked straight — both slips have somewhere to land. Its traps '
        + 'make the answer negative, forget the 1 over, or stop at the root.',
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const fractionalAndNegativeIndicesInvestigation: Investigation = {
  skillId: 'fractional_and_negative_indices',
  title: 'Fractional and Negative Indices',
  invite: 'you take powers of 10 below zero, then other numbers, work out what half a power has to be, and '
    + 'spot two slips.',
  outcomes: {
    lead: 'An index says how many of a number multiply together. Zero, negative and fractional indices '
      + 'carry on from the whole-number ones — and Higher papers ask for them plainly: "Find the value '
      + 'of 27 to the power ⅔", "Write 3⁻² as a fraction".',
    // One measurable verb each (lib/skills/bloom.ts): explain (understand),
    // write (remember), find (apply), evaluate and check (evaluate).
    points: [
      'write a negative power of 10 as a decimal and as a fraction',
      'explain why any number to the power 0 is 1',
      'write a negative power as a fraction',
      'find a power of ½ or ⅓ as a square or cube root',
      'evaluate a power like ⅔ by taking the root first',
      'check working with these powers for the two commonest slips',
    ],
  },
  underConstruction: 'New, and still being checked. Its sections are not all the same shape: three change '
    + 'a number, one compares two methods, and one hunts for mistakes.',
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3] },
  },
  build: p => [powersOfTen(), otherBases(p), halfAPower(p), rootFirst(p), spotTheMistake(p)],
  transferQuestionIds: [Q_FRACTION_BASE],
  questionSections: {
    // (p/q)^(−m/n), handed over at the end — published 2026-12-04. A wrong
    // answer opens section 4, whose "and a negative one" is the same move on a
    // whole number: the minus is 1 over, then the root, then the power.
    [Q_FRACTION_BASE]: 4,
  },
}
