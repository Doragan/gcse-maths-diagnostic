import type { Block, Investigation, NamedWrong, Params, SolveStep, Stage } from './types'
import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { barModelGrid, type BarModel, type BarPiece } from '../../lib/skills/investigationFigures'
import { splitInputs } from '../../lib/skills/investigation'
import { typed } from './sequences'

// ─────────────────────────────────────────────────────────────────────────────
// Adding and Subtracting Fractions: unit 2 of the Foundation track (doc 35 §6,
// "why ½ + ⅓ is not ⅖"; plan approved 2027-01-02).
//
//   1. Tops and bottoms — adding the tops and the bottoms always lands between
//      the two fractions, so it can never be their sum. Pieces of the same
//      size are counted, and the bottom stays.
//   2. Making the pieces match — cut the whole into a number of pieces both
//      bottoms go into, then change each fraction.
//   3. Taking away, and what's left — the same for taking away, Jo's slip
//      (the bottom changed and not the top), and what is left of a whole.
//   4. Mixed numbers — taking one away, where the first fraction part is
//      smaller, two ways: improper fractions, or breaking up a whole.
//
// The picture is bars on one scale, each cut into its own pieces, so a
// fraction is how far along its bar it reaches and "more" is "longer".
//
// On the way, what is typed is a count of pieces ("[5] sixths"), which is the
// idea. An answer that is a fraction goes in the fraction box
// (lib/skills/typedFraction.ts), the top number over the bottom one.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** The same denominators, added (d1, DRAFT — scripts/draft-adding-fractions.ts, A). */
export const Q_SAME = '24e35ac8-83dd-4f8c-8a5e-30b83a0639a9'
/** One denominator a multiple of the other, taken away, simplest form (d2, DRAFT — B). */
export const Q_MULTIPLE = 'f48bc2c2-32e6-4529-855f-b0d82d9851b4'
/** Unrelated denominators, added (d3, DRAFT — C). */
export const Q_UNRELATED = 'a194aaf1-6b87-4317-9d14-22691d23d318'
/** What fraction is left of a whole (d3, DRAFT — D). */
export const Q_LEFT = '497df908-9486-4ead-a86d-59bc5be9aa72'
/** a/4 − b/5 (d3, published). */
export const Q_TAKE = 'a1e9b976-d0ed-47c4-8efd-d8cb8667216b'
/** a/3 + b/7 (d3, published). */
export const Q_ADD = '4220ca43-66ea-49d4-aa45-2d56c50b3262'
/** Two mixed numbers, one taken from the other (d4, published; tagged Irregular and Improper Fractions). */
export const Q_MIXED = 'd95faf92-338e-4561-a847-db25a058a7f2'
/** P(yellow) from P(red) and P(blue) on a spinner (d4, exam, published): the handover. */
export const Q_SPINNER = '79378b82-3a03-4a57-a28d-8a81accee8c3'

// ─── Helpers ─────────────────────────────────────────────────────────────────

export type Frac = readonly [number, number]

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b))
export const lcm = (a: number, b: number): number => (a * b) / gcd(a, b)
export const lowest = ([n, d]: Frac): Frac => { const g = gcd(n, d); return [n / g, d / g] }
export const value = ([n, d]: Frac): number => n / d

/** A fraction in prose, drawn stacked: {3/4}. */
export const f = ([n, d]: Frac): string => `{${n}/${d}}`
/** A fraction where markup can't go — an option, a table cell: 3/4. */
export const plain = ([n, d]: Frac): string => `${n}/${d}`
/** A mixed number in prose: 1{7/12}. */
const mixedF = (w: number, fr: Frac): string => `${w}${f(fr)}`
/** A mixed number where markup can't go: 1 7/12. */
const mixedPlain = (w: number, fr: Frac): string => `${w} ${plain(fr)}`

const UNITS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth']
const TEENS = ['tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth']
const TENS = ['', '', 'twent', 'thirt', 'fort', 'fift', 'sixt', 'sevent', 'eight', 'ninet']
/** One piece of a whole cut into d: "half", "quarter", "twenty-first". */
function one(d: number): string {
  if (d === 2) return 'half'
  if (d === 4) return 'quarter'
  if (d < 10) return UNITS[d]
  if (d < 20) return TEENS[d - 10]
  if (d < 100) return d % 10 === 0 ? `${TENS[d / 10]}ieth` : `${TENS[Math.floor(d / 10)]}y-${UNITS[d % 10]}`
  throw new Error(`no word for a piece of ${d}`)
}
/** What the pieces are called: "sixths", or "sixth" for one of them. */
export function pieces(d: number, count = 2): string {
  const word = one(d)
  if (count === 1) return word
  return word === 'half' ? 'halves' : `${word}s`
}

/** Named wrong numbers that are neither the answer nor each other. */
const keep = (answer: number, all: readonly NamedWrong<number>[]) =>
  all.filter((w, k) => w.value !== answer && w.value > 0 && all.findIndex(o => o.value === w.value) === k)

/**
 * A step whose answer is a fraction, typed in the fraction box. A wrong one
 * with the answer's own size is dropped: the box already replies to an equal
 * fraction that could be simpler. `simplest: false` takes any equal fraction.
 */
function typedFrac(
  before: string, answer: Frac, move: string, wrong: readonly { value: Frac; why: string; misconception: string }[], simplest = true,
): SolveStep {
  const named = wrong
    .filter((w, k) => w.value[0] > 0 && w.value[1] > 0 && value(w.value) !== value(answer) && wrong.findIndex(o => plain(o.value) === plain(w.value)) === k)
    .map(w => ({ value: plain(w.value), why: `${f(w.value)} ${w.why}`, misconception: w.misconception }))
  return {
    move,
    line: `${before}${f(answer)}`,
    ask: { kind: 'type', fraction: true, before, answer: plain(answer), after: '', wrong: named, ...(simplest ? {} : { simplest: false }) },
  }
}

// ─── The picture: bars on one scale ──────────────────────────────────────────
//
// Each bar is a whole, outlined and cut into its own pieces, the fraction
// shaded from the left, so a bigger fraction is a longer shaded part.

const STEP = 1
const AX = (max: number): RenderedAxis => ({ min: 0, max, step: STEP, label: '' })
const BAR_H = 0.8
/** A label over a bar that may hold a stacked fraction: its baseline sits this far above the bar, in viewBox units. */
const OVER = -9
const r4 = (x: number) => +x.toFixed(4)

/** A whole, cut into `d` pieces, with the first `n` of them shaded. */
function fractionBar(y: number, x0: number, width: number, [n, d]: Frac, extra: Partial<BarModel> = {}): BarModel {
  const piece = width / d
  return {
    y,
    height: BAR_H,
    pieces: [
      { from: x0, to: r4(x0 + width), fill: 'empty' },
      ...(n > 0 ? [{ from: x0, to: r4(x0 + n * piece), fill: 'shaded' as const }] : []),
    ],
    dividers: Array.from({ length: d - 1 }, (_, k) => r4(x0 + (k + 1) * piece)),
    ...extra,
  }
}

// Section 1's figure: the two fractions, then the two end to end (the real
// sum, carried down piece by piece), then Sam's way, tops and bottoms added.

const S1_X0 = 0.5
/** One whole. The sum can reach two, which still fits the twelve squares across. */
const S1_W = 5.5
const S1_ROWS = [6.6, 4.6, 2.6, 0.6] as const
const S1_AXES = { x: AX(12), y: AX(9) }
/** When each part arrives: the first fraction's pieces come down, then the second's, then Sam's bar. */
const T_FIRST = [0.3, 1.1] as const
const T_SECOND = [1.3, 2.1] as const
const T_SAM = 2.4

export function sumBars(a: Frac, b: Frac): RenderedGrid {
  const [yA, yB, yC, yD] = S1_ROWS
  const sam: Frac = [a[0] + b[0], a[1] + b[1]]
  const total = value(a) + value(b)
  const pa = S1_W / a[1]
  const pb = S1_W / b[1]
  const moving: BarPiece[] = [
    ...Array.from({ length: a[0] }, (_, k) => ({
      from: r4(S1_X0 + k * pa), to: r4(S1_X0 + (k + 1) * pa), fill: 'shaded' as const,
      move: { x: r4(S1_X0 + k * pa), y: yA, start: T_FIRST[0], end: T_FIRST[1] },
    })),
    ...Array.from({ length: b[0] }, (_, k) => ({
      from: r4(S1_X0 + a[0] * pa + k * pb), to: r4(S1_X0 + a[0] * pa + (k + 1) * pb), fill: 'shaded' as const,
      move: { x: r4(S1_X0 + k * pb), y: yB, start: T_SECOND[0], end: T_SECOND[1] },
    })),
  ]
  const wholes = total > 1 ? 2 : 1
  const bars: BarModel[] = [
    fractionBar(yA, S1_X0, S1_W, a),
    fractionBar(yB, S1_X0, S1_W, b),
    {
      y: yC,
      height: BAR_H,
      pieces: [
        ...Array.from({ length: wholes }, (_, k) => ({ from: r4(S1_X0 + k * S1_W), to: r4(S1_X0 + (k + 1) * S1_W), fill: 'empty' as const })),
        ...moving,
      ],
      // Where the first whole ends, so a sum past 1 can be seen to pass it.
      ...(wholes === 2 ? { bold: [r4(S1_X0 + S1_W)] } : {}),
    },
    fractionBar(yD, S1_X0, S1_W, sam, { appear: T_SAM }),
  ]
  const mid = S1_X0 + S1_W / 2
  const labels: GridLabel[] = [
    { x: mid, y: yA + BAR_H, text: f(a), dy: OVER },
    { x: mid, y: yB + BAR_H, text: f(b), dy: OVER },
    { x: mid, y: yC + BAR_H, text: `${f(a)} and ${f(b)} end to end`, dy: OVER },
    { x: mid, y: yD + BAR_H, text: `Sam's way: ${f(sam)}`, dy: OVER, appear: T_SAM },
  ]
  if (wholes === 2) labels.push({ x: S1_X0 + 1.5 * S1_W, y: yC + BAR_H, text: 'a second whole', dy: OVER })
  return { ...barModelGrid({ x: S1_AXES.x, y: S1_AXES.y, bars, labels }), alt: `${plain(a)} and ${plain(b)} as bars, end to end, and ${plain(sam)}` }
}

// Section 2's figure: both fractions on bars cut into the student's number of
// pieces. Where a fraction's end lands on a cut, it is an exact number of them.

const S2_X0 = 1
const S2_W = 10
const S2_ROWS = [4.8, 2.2] as const
const S2_AXES = { x: AX(12), y: AX(7) }
const GROW = 0.9

/** How many of `n` pieces a fraction is, or null when its end falls inside one. */
export const piecesOf = ([a, b]: Frac, n: number): number | null => ((a * n) % b === 0 ? (a * n) / b : null)

/** With no number of pieces yet, the two bars uncut. */
export function cutBars(a: Frac, b: Frac, n?: number): RenderedGrid {
  if (n === undefined) {
    const uncut = (y: number, fr: Frac): BarModel => ({
      y, height: BAR_H, pieces: [{ from: S2_X0, to: S2_X0 + S2_W, fill: 'empty' }, { from: S2_X0, to: r4(S2_X0 + S2_W * value(fr)), fill: 'shaded' }],
    })
    const mid0 = S2_X0 + S2_W / 2
    return {
      ...barModelGrid({
        x: S2_AXES.x, y: S2_AXES.y, bars: [uncut(S2_ROWS[0], a), uncut(S2_ROWS[1], b)],
        labels: [{ x: mid0, y: S2_ROWS[0] + BAR_H, text: f(a), dy: OVER }, { x: mid0, y: S2_ROWS[1] + BAR_H, text: f(b), dy: OVER }],
      }),
      alt: `${plain(a)} and ${plain(b)} on bars, not yet cut into pieces`,
    }
  }
  const bar = (y: number, fr: Frac): BarModel => ({
    y,
    height: BAR_H,
    pieces: [
      { from: S2_X0, to: S2_X0 + S2_W, fill: 'empty' },
      { from: S2_X0, to: r4(S2_X0 + S2_W * value(fr)), fill: 'shaded', grow: { from: 0, start: 0.2, end: 0.2 + GROW } },
    ],
    dividers: Array.from({ length: n - 1 }, (_, k) => r4(S2_X0 + ((k + 1) * S2_W) / n)),
  })
  const line = (fr: Frac): string => {
    const k = piecesOf(fr, n)
    return k === null ? `${f(fr)} ends part of the way through a piece` : `${f(fr)} is ${k} of the ${n} pieces`
  }
  const [ka, kb] = [piecesOf(a, n), piecesOf(b, n)]
  const mid = S2_X0 + S2_W / 2
  const labels: GridLabel[] = [
    { x: mid, y: S2_ROWS[0], text: line(a), dy: 22, appear: 0.2 + GROW },
    { x: mid, y: S2_ROWS[1], text: line(b), dy: 22, appear: 0.2 + GROW },
    { x: mid, y: S2_ROWS[0] + BAR_H, text: `The whole cut into ${n} pieces`, dy: OVER },
  ]
  return {
    ...barModelGrid({ x: S2_AXES.x, y: S2_AXES.y, bars: [bar(S2_ROWS[0], a), bar(S2_ROWS[1], b)], labels }),
    alt: `${plain(a)} and ${plain(b)} on bars cut into ${n} pieces: ${ka !== null && kb !== null ? 'both exact' : 'not both exact'}`,
  }
}

// ─── Section 1: tops and bottoms ─────────────────────────────────────────────

/** [first, second] for Sam's sum. Tops and bottoms added gives a fraction already in its lowest terms. */
export const S1_SAM: readonly (readonly [Frac, Frac])[] = [[[1, 2], [1, 3]], [[1, 3], [1, 4]], [[3, 4], [1, 5]], [[1, 4], [1, 5]]]
/** [first top, second top, the bottom], then what is taken from what. */
export const S1_SAME = [[2, 3, 7], [4, 2, 7], [2, 5, 9], [3, 4, 13]] as const
export const S1_TAKE = [[6, 2, 7], [6, 1, 7], [5, 1, 9], [11, 6, 13]] as const

/** The bigger of two fractions, and the smaller. */
export const bigger = (a: Frac, b: Frac): Frac => (value(a) >= value(b) ? a : b)

/** A number of pieces that may not be whole, in prose: 2{1/2}. */
export function amount(n: number, d: number): string {
  const [w, r] = [Math.floor(n / d), n % d]
  if (r === 0) return String(w)
  const part = f(lowest([r, d]))
  return w === 0 ? part : `${w}${part}`
}

/** The four boxes of the section 1 control: tops and bottoms, in order. */
export const fractionsOf = (v: number): [Frac, Frac] => {
  const [a, b, c, d] = splitInputs(v, 4)
  return [[a, b], [c, d]]
}

function stageTopsAndBottoms(p: Params): Stage {
  const [a, b] = S1_SAM[p.s1]
  const sam: Frac = [a[0] + b[0], a[1] + b[1]]
  const big = bigger(a, b)
  const small = big === a ? b : a

  const [x, y, n] = S1_SAME[p.s1]
  const [e, g] = S1_TAKE[p.s1]
  const same: Block = {
    kind: 'solve',
    label: 'Pieces the same size',
    intro: `Now two fractions with the same bottom. Both are cut into ${pieces(n)}, so the pieces are the same size, and you can count them.`,
    start: `${f([x, n])} + ${f([y, n])}`,
    showMe: true,
    steps: [
      typed(`${x} ${pieces(n, x)} and ${y} ${pieces(n, y)} make `, x + y, ` ${pieces(n)}`, 'Count them', keep(x + y, [
        { value: x * y, why: `${x * y} is ${x} × ${y}. Count ${x} ${pieces(n)}, then ${y} more.`, misconception: 'fraction_operation_confused' },
      ])),
      typedFrac(`${f([x, n])} + ${f([y, n])} = `, [x + y, n], `The pieces are still ${pieces(n)}`, [
        {
          value: [x + y, 2 * n],
          why: `adds the bottoms too. But ${pieces(2 * n)} are half the size of ${pieces(n)}, so that is less than you counted.`,
          misconception: 'fraction_operation_confused',
        },
        { value: [x + y, n * n], why: 'multiplies the bottoms. Adding doesn\'t change the size of the pieces.', misconception: 'fraction_operation_confused' },
      ]),
      typedFrac(`Taking away: ${f([e, n])} − ${f([g, n])} = `, [e - g, n], `Take ${g} ${pieces(n, g)} away from ${e}`, [
        { value: [e + g, n], why: `is ${e} + ${g} of them. This one takes away.`, misconception: 'added_instead_of_operating' },
      ]),
    ],
    after: `The bottom stays the same, because the size of the pieces doesn't change: only how many there are.`,
  }

  return {
    title: 'Tops and bottoms',
    intro: 'A fraction is a number of pieces of the same size. The bottom says what size the pieces are, and the top says how many there are.',
    ask: `Sam says ${f(a)} + ${f(b)} = ${f(sam)}, adding the tops and then adding the bottoms. Is Sam right?`,
    predict: {
      prompt: `${f(a)} + ${f(b)} = ${f(sam)}?`,
      on: {
        kind: 'choice',
        options: [
          `It can't be right: it is less than ${plain(big)} on its own`,
          'It is right: add the tops, then add the bottoms',
          'It can\'t be right: it is more than the two added together',
        ],
        correct: 0,
        wrong: [
          '',
          `Adding the tops and the bottoms is what Sam did. But ${f(sam)} is less than ${f(big)}, one of the two fractions on its own.`,
          `It isn't more than the two added together: ${f(sam)} is less than ${f(big)} on its own, so it is too small.`,
        ],
      },
      right: `Adding ${f(small)} on to ${f(big)} has to give more than ${f(big)}.`,
      explain: [
        `${f(a)} + ${f(b)} is more than ${f(big)}, because something is being added on to it.`,
        `${f(big)} of ${sam[1]} pieces would be ${amount(big[0] * sam[1], big[1])} pieces. Sam's ${f(sam)} is only ${sam[0]} of them, so it is less than ${f(big)}.`,
      ],
    },
    control: {
      name: 'two fractions',
      inputs: ['the first top', 'the first bottom', 'the second top', 'the second bottom'],
      inputLayout: [{ fraction: 'first fraction' }, {}, { before: '+', fraction: 'second fraction' }, {}],
      prompt: 'Try two fractions of your own. The picture puts them end to end, and then does it Sam\'s way.',
      hint: 'Tops and bottoms from 1 to 12, each top smaller than its bottom.',
      domain: { min: 1, max: 12, step: 1 },
      valid: v => {
        const [[p1, q1], [p2, q2]] = fractionsOf(v)
        return p1 < q1 && p2 < q2 ? null : 'Make each top smaller than its bottom, so each fraction is less than 1.'
      },
      verb: 'try',
      // Before anything is tried, Sam's own pair.
      render: (drawn, current) => (drawn[current] === undefined ? sumBars(a, b) : sumBars(...fractionsOf(drawn[current]))),
      label: v => {
        const [fa, fb] = fractionsOf(v)
        return `${plain(fa)} + ${plain(fb)}`
      },
      row: v => {
        const [fa, fb] = fractionsOf(v)
        const s: Frac = [fa[0] + fb[0], fa[1] + fb[1]]
        const level = value(fa) === value(fb)
        return [`${plain(fa)} + ${plain(fb)}`, plain(s), level ? 'no: the same' : 'no: in between']
      },
      coverage: drawn => {
        const bottoms = drawn.map(v => fractionsOf(v)).map(([fa, fb]) => fa[1] === fb[1])
        if (!bottoms.includes(false)) return 'Now try two fractions with different bottoms.'
        if (!bottoms.includes(true)) return 'Now try two fractions with the same bottom.'
        return null
      },
    },
    observe: { headers: ['fractions', 'Sam\'s way', 'more than both?'] },
    axes: S1_AXES,
    blocks: [same],
    conclude: {
      sentence: [
        'Adding the tops and adding the bottoms gives a fraction that is ',
        ' the bigger of the two, so it is never their sum. You can add the tops when ',
        ', and then the bottom ',
        '.',
      ],
      slots: [
        {
          options: ['never more than', 'always more than'],
          correct: 0,
          diagnosis: ['', `Sam's ${f(sam)} was less than ${f(big)}, and every pair you tried came out the same way.`],
          misconception: ['', ''],
        },
        {
          options: ['the bottoms are the same', 'the tops are the same'],
          correct: 0,
          diagnosis: ['', 'The tops say how many pieces. It is the bottoms that say what size they are.'],
          misconception: ['', ''],
        },
        {
          options: ['stays the same', 'is added too'],
          correct: 0,
          diagnosis: ['', `Adding ${pieces(n)} to ${pieces(n)} still gives ${pieces(n)}: the pieces don't get smaller.`],
          misconception: ['', 'fraction_operation_confused'],
        },
      ],
      because: `The bottom says what size the pieces are, so pieces with the same bottom can be counted, like ${x} apples and ${y} apples. `
        + 'Pieces of different sizes can\'t be counted together until they are cut to the same size.',
    },
    naming: {
      term: 'the denominator',
      means: `The bottom number of a fraction. It names the size of the pieces: the ${n} in ${f([x, n])} says ${pieces(n)}. The top number, the numerator, counts how many of them there are.`,
      elsewhere: 'A banknote\'s denomination says what it is worth. Three £5 notes and two £5 notes make five £5 notes, but three £5 notes and two £10 notes are not five of anything.',
      onThePaper: '"Work out", then the two fractions. Harder questions may use the words numerator and denominator.',
    },
    check: [{
      questionId: Q_SAME,
      because: 'The same denominators, added. Its traps add the bottoms too, or multiply.',
      avoidNumbersOf: `${x} ${y} ${n} ${e} ${g}`,
    }],
  }
}

// ─── Section 2: making the pieces match ──────────────────────────────────────

/** [first, second]: the smallest common denominator is at most 12, so a second that works fits in the 24 allowed. */
export const S2_PAIR: readonly (readonly [Frac, Frac])[] = [[[1, 2], [1, 3]], [[1, 4], [1, 6]], [[2, 3], [1, 4]], [[1, 2], [2, 5]]]
/** One bottom goes into the other. */
export const S2_MULT: readonly (readonly [Frac, Frac])[] = [[[1, 4], [3, 8]], [[1, 3], [4, 9]], [[2, 5], [3, 10]], [[1, 6], [5, 12]]]
/** Bottoms with no factor in common. */
export const S2_OWN: readonly (readonly [Frac, Frac])[] = [[[3, 4], [1, 5]], [[2, 5], [1, 3]], [[1, 3], [2, 7]], [[1, 2], [2, 9]]]
/** The second bottom goes into the first, and the answer simplifies. */
export const S2_SIMP: readonly (readonly [Frac, Frac])[] = [[[1, 6], [1, 2]], [[5, 12], [1, 4]], [[1, 10], [1, 2]], [[7, 12], [1, 6]]]

function stageMatch(p: Params): Stage {
  const [a, b] = S2_PAIR[p.s2]
  const L = lcm(a[1], b[1])
  const added = a[1] + b[1]
  const most = Math.max(a[1], b[1])
  const other = a[1] === most ? b : a
  const [ka, kb] = [piecesOf(a, L)!, piecesOf(b, L)!]

  const [m1, m2] = S2_MULT[p.s2]
  const k = m2[1] / m1[1]
  const worked: Block = {
    kind: 'solve',
    label: 'Worked example',
    intro: `Here ${m1[1]} goes into ${m2[1]}, so ${pieces(m2[1])} will do for both.`,
    start: `${f(m1)} + ${f(m2)}`,
    steps: [
      { move: `${m1[1]} × ${k} = ${m2[1]}, so multiply the top and the bottom of ${f(m1)} by ${k}`, line: `${f(m1)} = ${f([m1[0] * k, m2[1]])}` },
      { move: 'Now the pieces are the same size, so count them', line: `${f([m1[0] * k, m2[1]])} + ${f(m2)} = ${f([m1[0] * k + m2[0], m2[1]])}` },
    ],
    after: `${f(m2)} didn't need to change: it was in ${pieces(m2[1])} already.`,
  }

  const [o1, o2] = S2_OWN[p.s2]
  const oL = lcm(o1[1], o2[1])
  const [x1, x2] = [(o1[0] * oL) / o1[1], (o2[0] * oL) / o2[1]]
  const oAdded = o1[1] + o2[1]
  const oMost = Math.max(o1[1], o2[1])
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Now bottoms where neither goes into the other.',
    start: `${f(o1)} + ${f(o2)}`,
    showMe: true,
    steps: [
      {
        move: `${oL} is in the ${o1[1]} times table and the ${o2[1]} times table`,
        line: `Use ${pieces(oL)}`,
        ask: {
          kind: 'choose',
          prompt: 'What size pieces will do for both?',
          wrong: [
            { line: `Use ${pieces(oAdded)}`, why: `${oAdded} is the two bottoms added. It isn't in the ${o1[1]} times table, so ${f(o1)} won't be an exact number of them.`, misconception: '' },
            { line: `Use ${pieces(oMost)}`, why: `${oMost} isn't in the ${Math.min(o1[1], o2[1])} times table.`, misconception: '' },
          ],
        },
      },
      typed(`${f(o1)} is `, x1, ` ${pieces(oL)}`, 'Multiply its top by the same number as its bottom', keep(x1, [
        { value: o1[0], why: `${o1[0]} is the top you started with, but the pieces are smaller now, so there are more of them.`, misconception: 'fraction_operation_confused' },
        { value: o1[0] + oL - o1[1], why: `${o1[0] + oL - o1[1]} adds ${oL - o1[1]} to the top, as was added to the bottom. Multiply instead.`, misconception: '' },
      ])),
      typed(`${f(o2)} is `, x2, ` ${pieces(oL)}`, 'The same for this one', keep(x2, [
        { value: o2[0], why: `${o2[0]} is the top you started with, but the pieces are smaller now, so there are more of them.`, misconception: 'fraction_operation_confused' },
        { value: o2[0] + oL - o2[1], why: `${o2[0] + oL - o2[1]} adds ${oL - o2[1]} to the top, as was added to the bottom. Multiply instead.`, misconception: '' },
      ])),
      typedFrac(`${f(o1)} + ${f(o2)} = `, [x1 + x2, oL], `Add the ${pieces(oL)} you have just found`, [
        { value: [o1[0] + o2[0], oL], why: `adds the tops you started with. Add the ${pieces(oL)} you have just found.`, misconception: 'fraction_operation_confused' },
        { value: [o1[0] + o2[0], oAdded], why: `adds the tops and the bottoms, and it is less than ${f(bigger(o1, o2))} on its own.`, misconception: 'fraction_operation_confused' },
        { value: [x1 + x2, 2 * oL], why: `adds the bottoms too. The pieces are still ${pieces(oL)}.`, misconception: 'fraction_operation_confused' },
      ]),
    ],
    after: `In ${pieces(oL)}, that is ${f([x1, oL])} + ${f([x2, oL])} = ${f([x1 + x2, oL])}.`,
  }

  const [s1, s2] = S2_SIMP[p.s2]
  const sk = s1[1] / s2[1]
  const sum = s1[0] + s2[0] * sk
  const sg = gcd(sum, s1[1])
  const simplest: Block = {
    kind: 'solve',
    label: 'Simplest form',
    intro: 'Papers often ask for the answer in its simplest form, so check whether it can be simplified.',
    start: `${f(s1)} + ${f(s2)}`,
    showMe: true,
    steps: [
      { move: `${s2[1]} goes into ${s1[1]}: multiply the top and the bottom by ${sk}`, line: `${f(s2)} = ${f([s2[0] * sk, s1[1]])}` },
      typedFrac(`${f(s1)} + ${f([s2[0] * sk, s1[1]])} = `, [sum, s1[1]], 'Count the pieces', [
        { value: [s1[0] + s2[0], s1[1]], why: 'adds the tops from the start. Use the one that has just been changed.', misconception: '' },
        { value: [sum, 2 * s1[1]], why: `adds the bottoms too. The pieces are still ${pieces(s1[1])}.`, misconception: 'fraction_operation_confused' },
      ], false),
      typedFrac('Simplest form: ', lowest([sum, s1[1]]), `${sum} and ${s1[1]} can both be divided by ${sg}`, [
        {
          value: [sum - sg, s1[1] - sg],
          why: `takes ${sg} off the top and the bottom. Simplifying divides them both by the same number.`,
          misconception: '',
        },
      ]),
    ],
  }

  return {
    title: 'Making the pieces match',
    ask: `To add ${f(a)} and ${f(b)}, both have to be in pieces of the same size. Into how many pieces could the whole be cut, so that both are an exact number of them?`,
    predict: {
      prompt: `${f(a)} + ${f(b)}`,
      on: {
        kind: 'choice',
        options: [`${L} pieces: ${pieces(L)}`, `${added} pieces: ${pieces(added)}`, `${most} pieces: ${pieces(most)}`],
        correct: 0,
        wrong: [
          '',
          `${added} is the two bottoms added. ${f(a)} of ${added} pieces is ${amount(a[0] * added, a[1])} pieces, which isn't exact.`,
          `${most} pieces work for ${f(other === a ? b : a)}, but ${f(other)} of ${most} pieces is ${amount(other[0] * most, other[1])} pieces, which isn't exact.`,
        ],
      },
      right: `${L} is in the ${a[1]} times table and the ${b[1]} times table.`,
      explain: [
        `${f(a)} of ${L} pieces is ${ka} pieces, and ${f(b)} of ${L} pieces is ${kb}.`,
        `Both come out exact, so ${pieces(L)} will do: ${f(a)} + ${f(b)} = ${f([ka, L])} + ${f([kb, L])} = ${f([ka + kb, L])}.`,
      ],
    },
    control: {
      name: 'number of pieces',
      prompt: `Cut the whole into any number of pieces. Do ${f(a)} and ${f(b)} both come out as an exact number of them?`,
      hint: 'Any whole number from 2 to 24.',
      domain: { min: 2, max: 24, step: 1 },
      verb: 'try',
      render: (drawn, current) => cutBars(a, b, drawn[current]),
      label: v => `${v} pieces`,
      row: v => {
        const [pa, pb] = [piecesOf(a, v), piecesOf(b, v)]
        const cell = (k: number | null) => (k === null ? 'not exact' : `${k} of them`)
        return [String(v), cell(pa), cell(pb), pa !== null && pb !== null ? plain([pa + pb, v]) : 'can\'t add yet']
      },
      coverage: drawn => {
        const works = drawn.filter(v => v % L === 0)
        if (works.length === drawn.length) return 'Try a number that doesn\'t work as well.'
        if (works.length === 0) return 'Find a number of pieces that works for both.'
        if (works.length === 1) return 'Find a second number of pieces that works for both.'
        return null
      },
    },
    observe: { headers: ['pieces', `${plain(a)} is`, `${plain(b)} is`, 'added'] },
    axes: S2_AXES,
    blocks: [worked, own, simplest],
    conclude: {
      sentence: [
        'To add fractions with different bottoms, cut the whole into a number of pieces that ',
        '. Then change each fraction by multiplying its top and its bottom by ',
        '.',
      ],
      slots: [
        {
          options: ['both bottoms go into', 'is the two bottoms added'],
          correct: 0,
          diagnosis: ['', `${added} pieces didn't work for ${f(a)} + ${f(b)}: ${f(a)} of ${added} pieces isn't exact.`],
          misconception: ['', ''],
        },
        {
          options: ['the same number', 'what makes the bottom right, leaving the top'],
          correct: 0,
          diagnosis: ['', `Changing only the bottom makes ${f(a)} into a smaller amount: the pieces get smaller, and there are no more of them.`],
          misconception: ['', 'fraction_operation_confused'],
        },
      ],
      because: 'Multiplying the top and the bottom by the same number cuts every piece into smaller ones, without changing how much there is. '
        + `The smallest number both bottoms go into keeps the numbers small, but others work too: ${L} and ${2 * L} both do for ${f(a)} + ${f(b)}.`,
    },
    naming: {
      term: 'a common denominator',
      means: `A bottom that two fractions can share: ${L} for ${f(a)} and ${f(b)}, or ${2 * L}. The smallest one is the lowest common multiple of the two bottoms.`,
      elsewhere: 'Something two people have in common is something they share, like a friend or a birthday.',
      onThePaper: '"Work out", then the fractions. The first mark is for writing both over a common denominator, so show that line.',
    },
    check: [
      {
        questionId: Q_MULTIPLE,
        because: 'One denominator a multiple of the other, taken away, in its simplest form (OCR, June 2023 and 2024). Its traps change the bottom only, or take away tops and bottoms.',
        avoidNumbersOf: `${m1[0]} ${m1[1]} ${m2[0]} ${m2[1]} ${s1[0]} ${s1[1]} ${s2[0]} ${s2[1]}`,
      },
      {
        questionId: Q_UNRELATED,
        because: 'Bottoms with no factor in common (Edexcel, June 2025). Its traps add tops and bottoms, multiply, or change the bottoms only.',
        avoidNumbersOf: `${o1[0]} ${o1[1]} ${o2[0]} ${o2[1]}`,
      },
    ],
  }
}

// ─── Section 3: taking away, and what's left ─────────────────────────────────

/** [bigger, smaller]. Tops and bottoms taken away, or only the bottoms changed, never lands on the answer. */
export const S3_TAKE: readonly (readonly [Frac, Frac])[] = [[[3, 4], [1, 3]], [[3, 5], [1, 4]], [[5, 6], [1, 4]], [[7, 8], [1, 3]]]
/** Jo's: the second fraction's bottom changed and not its top. */
export const S3_JO: readonly (readonly [Frac, Frac])[] = [[[5, 6], [1, 4]], [[7, 10], [1, 4]], [[5, 8], [1, 6]], [[4, 5], [1, 3]]]
/** [grass, flowers]: the rest of the garden is vegetables. */
export const S3_LEFT: readonly (readonly [Frac, Frac])[] = [[[2, 5], [1, 3]], [[1, 2], [2, 7]], [[1, 3], [2, 9]], [[1, 2], [1, 5]]]

/** a − b, worked over their lowest common denominator: [a as pieces, b as pieces, the denominator]. */
export const over = (a: Frac, b: Frac): [number, number, number] => {
  const L = lcm(a[1], b[1])
  return [(a[0] * L) / a[1], (b[0] * L) / b[1], L]
}

function stageTakeAway(p: Params): Stage {
  const [a, b] = S3_TAKE[p.s1]
  const [xa, xb, L] = over(a, b)
  const both: Frac = [a[0] - b[0], a[1] - b[1]]
  const topNot: Frac = [a[0] - b[0], L]

  const [j1, j2] = S3_JO[p.s1]
  const [ja, jb, jL] = over(j1, j2)
  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo works out ${f(j1)} − ${f(j2)}. Which is the first line that is wrong?`,
    start: `${f(j1)} − ${f(j2)}`,
    lines: [
      { move: `${j1[1]} and ${j2[1]} both go into ${jL}`, line: `Use ${pieces(jL)}` },
      { move: `Multiply the top and the bottom by ${jL / j1[1]}`, line: `${f(j1)} = ${f([ja, jL])}` },
      { move: `${j2[1]} × ${jL / j2[1]} = ${jL}`, line: `${f(j2)} = ${f([j2[0], jL])}` },
      { move: 'Take away the tops', line: `${f([ja, jL])} − ${f([j2[0], jL])} = ${f([ja - j2[0], jL])}` },
    ],
    wrongAt: 2,
    notHere: [
      `${jL} is in the ${j1[1]} times table and the ${j2[1]} times table, so ${pieces(jL)} will do.`,
      `${j1[0]} × ${jL / j1[1]} = ${ja} and ${j1[1]} × ${jL / j1[1]} = ${jL}, so this is right.`,
      '',
      `Taking ${j2[0]} from ${ja} leaves ${ja - j2[0]}, so this follows from the line before it. The slip came earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [`The bottom was multiplied by ${jL / j2[1]}, and the top wasn't`, `${jL} is the wrong number of pieces`, 'The bottoms should be taken away as well'],
      correct: 0,
      wrong: [
        '',
        `${jL} is in both times tables, so it will do.`,
        'The bottom says what size the pieces are. Taking it away would change their size.',
      ],
      misconception: ['', '', 'fraction_operation_confused'],
    },
    fix: [
      `${f(j2)} = ${f([jb, jL])}: the top is multiplied by ${jL / j2[1]} too.`,
      `${f([ja, jL])} − ${f([jb, jL])} = ${f([ja - jb, jL])}.`,
    ],
  }

  const [g1, g2] = S3_LEFT[p.s1]
  const [ga, gb, gL] = over(g1, g2)
  const veg = gL - ga - gb
  const left: Block = {
    kind: 'solve',
    label: 'What is left',
    intro: `In a garden, ${f(g1)} is grass and ${f(g2)} is flowers. The rest is vegetables. What fraction of the garden is vegetables?`,
    start: `grass ${f(g1)}, flowers ${f(g2)}`,
    showMe: true,
    steps: [
      {
        move: 'The whole garden is 1',
        line: `vegetables = 1 − ${f(g1)} − ${f(g2)}`,
        ask: {
          kind: 'choose',
          prompt: 'What needs working out?',
          wrong: [{
            line: `vegetables = ${f(g1)} + ${f(g2)}`,
            why: `${f(g1)} + ${f(g2)} is the grass and the flowers together. The vegetables are the rest.`,
            misconception: 'answered_a_different_quantity',
          }],
        },
      },
      { move: `${gL} is in the ${g1[1]} times table and the ${g2[1]} times table`, line: `Use ${pieces(gL)}: the whole garden is ${f([gL, gL])}` },
      typed(`${f(g1)} is `, ga, ` ${pieces(gL)}`, 'Multiply its top by the same number as its bottom', keep(ga, [
        { value: g1[0], why: `${g1[0]} is the top you started with, but the pieces are smaller now, so there are more of them.`, misconception: 'fraction_operation_confused' },
      ])),
      typed(`${f(g2)} is `, gb, ` ${pieces(gL)}`, 'The same for this one', keep(gb, [
        { value: g2[0], why: `${g2[0]} is the top you started with, but the pieces are smaller now, so there are more of them.`, misconception: 'fraction_operation_confused' },
      ])),
      typedFrac('vegetables = ', [veg, gL], 'Take the grass and the flowers from the whole garden', [
        { value: [ga + gb, gL], why: 'is the grass and the flowers. Take them away from the whole garden.', misconception: 'stopped_at_an_intermediate' },
        { value: [g1[0] + g2[0], g1[1] + g2[1]], why: 'adds the tops and the bottoms of the grass and the flowers.', misconception: 'fraction_operation_confused' },
      ]),
    ],
    after: `Check: ${ga} + ${gb} + ${veg} = ${gL}, the whole garden.`,
  }

  return {
    title: 'Taking away, and what\'s left',
    ask: `Work out ${f(a)} − ${f(b)}.`,
    predict: {
      prompt: `${f(a)} − ${f(b)} is…`,
      on: {
        kind: 'choice',
        options: [plain([xa - xb, L]), plain(both), plain(topNot)],
        correct: 0,
        wrong: [
          '',
          `${f(both)} is more than the ${f(a)} you started with, so it can't be right. It comes from taking away the tops and taking away the bottoms.`,
          `${f(topNot)} is what you get if the bottoms change to ${L} and the tops don't. ${f(a)} is not ${f([a[0], L])}.`,
        ],
      },
      right: `Change both to ${pieces(L)} first, as you did for adding.`,
      explain: [
        `${f(a)} = ${f([xa, L])} and ${f(b)} = ${f([xb, L])}.`,
        `${f([xa, L])} − ${f([xb, L])} = ${f([xa - xb, L])}.`,
      ],
    },
    blocks: [jo, left],
    conclude: {
      sentence: [
        'To take one fraction from another, ',
        '. What is left of a whole is 1 take away the parts, and 1 can be written as ',
        '.',
      ],
      slots: [
        {
          options: ['make the bottoms the same, then take away the tops', 'take away the tops, then take away the bottoms'],
          correct: 0,
          diagnosis: ['', `That gave ${f(both)} for ${f(a)} − ${f(b)}: more than you started with.`],
          misconception: ['', 'fraction_operation_confused'],
        },
        {
          options: ['any number over the same number', '1 over 1, and nothing else'],
          correct: 0,
          diagnosis: ['', `The whole garden was ${f([gL, gL])}: ${gL} ${pieces(gL)} make 1 too.`],
          misconception: ['', ''],
        },
      ],
      because: 'Adding and taking away both count pieces, so both need pieces of the same size first. '
        + `A whole cut into ${gL} pieces is ${gL} of them, which is why ${f([gL, gL])} = 1.`,
    },
    check: [
      {
        questionId: Q_LEFT,
        because: 'What fraction is left of a whole (OCR, June 2025). Its traps stop at the two fractions added, or add tops and bottoms.',
        avoidNumbersOf: `${g1[0]} ${g1[1]} ${g2[0]} ${g2[1]}`,
      },
      {
        questionId: Q_TAKE,
        because: 'Two fractions with no common factor in their bottoms, one taken from the other.',
        avoidNumbersOf: `${j1[0]} ${j1[1]} ${j2[0]} ${j2[1]}`,
      },
    ],
  }
}

// ─── Section 4: mixed numbers ────────────────────────────────────────────────

/** [whole, fraction part]. */
export type Mixed = readonly [number, Frac]
export const improper = ([w, [n, d]]: Mixed): Frac => [w * d + n, d]
/** An improper fraction as a mixed number. */
export const toMixed = ([n, d]: Frac): Mixed => [Math.floor(n / d), lowest([n % d, d])]
/** first − second, as an improper fraction over the lowest common denominator. */
export function takeMixed(first: Mixed, second: Mixed): { i1: Frac; i2: Frac; L: number; x1: number; x2: number; left: Frac } {
  const [i1, i2] = [improper(first), improper(second)]
  const L = lcm(i1[1], i2[1])
  const [x1, x2] = [(i1[0] * L) / i1[1], (i2[0] * L) / i2[1]]
  return { i1, i2, L, x1, x2, left: [x1 - x2, L] }
}
const mf = ([w, fr]: Mixed) => mixedF(w, fr)

/** [first, second]: the first's fraction part is the smaller, so a whole has to be broken up. */
export const S4_ASK: readonly (readonly [Mixed, Mixed])[] = [
  [[3, [1, 4]], [1, [2, 3]]], [[4, [1, 5]], [2, [1, 2]]], [[5, [1, 3]], [2, [3, 4]]], [[4, [1, 6]], [1, [3, 4]]],
]
export const S4_CMP: readonly (readonly [Mixed, Mixed])[] = [
  [[4, [1, 3]], [1, [1, 2]]], [[3, [1, 6]], [1, [3, 4]]], [[5, [1, 4]], [2, [1, 3]]], [[3, [2, 5]], [1, [3, 4]]],
]
export const S4_OWN: readonly (readonly [Mixed, Mixed])[] = [
  [[3, [1, 5]], [1, [1, 2]]], [[4, [1, 4]], [1, [5, 6]]], [[3, [2, 7]], [1, [1, 2]]], [[5, [1, 3]], [1, [3, 4]]],
]

/** The wholes taken away, and the fraction parts the wrong way round: the slip. */
export function swapped([w1, p1]: Mixed, [w2, p2]: Mixed): Mixed {
  const L = lcm(p1[1], p2[1])
  return [w1 - w2, lowest([(p2[0] * L) / p2[1] - (p1[0] * L) / p1[1], L])]
}

function stageMixed(p: Params): Stage {
  const [m1, m2] = S4_ASK[p.s2]
  const t = takeMixed(m1, m2)
  const ans = toMixed(t.left)
  const swap = swapped(m1, m2)

  const [c1, c2] = S4_CMP[p.s2]
  const ct = takeMixed(c1, c2)
  const cAns = toMixed(ct.left)
  const cw = c1[0] - c2[0]
  const cL = lcm(c1[1][1], c2[1][1])
  const [cp1, cp2] = [(c1[1][0] * cL) / c1[1][1], (c2[1][0] * cL) / c2[1][1]]
  const compare: Block = {
    kind: 'compare',
    label: 'Two ways',
    intro: 'Here are two ways to take one mixed number from another. Both get the same answer.',
    start: `${mf(c1)} − ${mf(c2)}`,
    methods: [
      {
        name: 'Improper fractions',
        lines: [
          { move: 'Write each as an improper fraction', line: `${mf(c1)} − ${mf(c2)} = ${f(ct.i1)} − ${f(ct.i2)}` },
          { move: `Use ${pieces(ct.L)}`, line: `= ${f([ct.x1, ct.L])} − ${f([ct.x2, ct.L])}` },
          { move: 'Take away the tops', line: `= ${f(ct.left)}` },
          { move: `${ct.L} ${pieces(ct.L)} make a whole`, line: `= ${mf(cAns)}` },
        ],
      },
      {
        name: 'Wholes, then fractions',
        lines: [
          { move: 'Take away the wholes', line: `${c1[0]} − ${c2[0]} = ${cw}` },
          { move: `Use ${pieces(cL)}`, line: `${f(c1[1])} − ${f(c2[1])} = ${f([cp1, cL])} − ${f([cp2, cL])}` },
          { move: `There are only ${cp1} ${pieces(cL, cp1)}, so break up one whole into ${cL} more`, line: `${cw} = ${cw - 1} + ${f([cL, cL])}` },
          { move: `Put those ${cL} with the ${cp1} you had, making ${cL + cp1}, then take away`, line: `${f([cL + cp1, cL])} − ${f([cp2, cL])} = ${f([cL + cp1 - cp2, cL])}` },
          { move: 'Put the wholes back with it', line: `${mf([cw - 1, [cL + cp1 - cp2, cL]])}` },
        ],
      },
    ],
    question: {
      prompt: 'When does the second way need a whole breaking up?',
      options: ['When the first fraction part is smaller than the second', 'Every time', 'Never: take the smaller fraction from the bigger'],
      correct: 0,
      wrong: [
        '',
        'Not every time: if the first fraction part is the bigger, it can be taken away as it is.',
        `Taking the smaller from the bigger here would be ${f(c2[1])} − ${f(c1[1])}, and the question takes ${f(c2[1])} away, not ${f(c1[1])}.`,
      ],
      misconception: ['', '', 'subtracted_in_the_wrong_order'],
    },
    explain: [
      `Both ways give ${mf(cAns)}.`,
      'Improper fractions never need a whole breaking up, but the numbers are bigger. Use whichever you find easier.',
    ],
  }

  const [o1, o2] = S4_OWN[p.s2]
  const ot = takeMixed(o1, o2)
  const oAns = toMixed(ot.left)
  const convert = (m: Mixed, i: Frac) => typedFrac(`${mf(m)} = `, i, `Each whole is ${m[1][1]} ${pieces(m[1][1])}`, [
    { value: [m[0] + m[1][0], m[1][1]], why: `adds the ${m[0] === 1 ? '1 whole to the top as if it were' : `${m[0]} wholes to the top as if each were`} one ${pieces(m[1][1], 1)}.`, misconception: '' },
    {
      value: [m[0] * m[1][1], m[1][1]],
      why: `is the ${m[0] === 1 ? 'whole' : 'wholes'}, with the ${f(m[1])} still to add.`,
      misconception: 'omitted_a_final_step',
    },
  ])
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Now one of your own, with improper fractions.',
    start: `${mf(o1)} − ${mf(o2)}`,
    showMe: true,
    steps: [
      convert(o1, ot.i1),
      convert(o2, ot.i2),
      { move: `Use ${pieces(ot.L)}`, line: `${f(ot.i1)} − ${f(ot.i2)} = ${f([ot.x1, ot.L])} − ${f([ot.x2, ot.L])}` },
      typedFrac(`${f([ot.x1, ot.L])} − ${f([ot.x2, ot.L])} = `, ot.left, 'Take away the tops', [
        { value: [ot.x1 + ot.x2, ot.L], why: 'adds them. This one takes away.', misconception: 'added_instead_of_operating' },
      ]),
      typed(`Whole ones in ${f(ot.left)}: `, oAns[0], '', `${ot.L} ${pieces(ot.L)} make one whole`, keep(oAns[0], [
        { value: oAns[0] + 1, why: `${oAns[0] + 1} wholes would need ${(oAns[0] + 1) * ot.L} ${pieces(ot.L)}.`, misconception: '' },
        { value: ot.left[0], why: `${ot.left[0]} is how many ${pieces(ot.L)} there are. How many whole ones do they make?`, misconception: '' },
      ])),
      // The box sits against the whole number: 2[5/12].
      typedFrac(`${f(ot.left)} = ${oAns[0]}`, oAns[1], `The whole ones use up ${oAns[0] * ot.L} ${pieces(ot.L)}. How many are left over?`, [
        { value: ot.left, why: 'is all of it. Take out the pieces that made the whole ones.', misconception: '' },
      ]),
    ],
    after: `So ${mf(o1)} − ${mf(o2)} = ${mf(oAns)}.`,
  }

  return {
    title: 'Mixed numbers',
    ask: `Work out ${mf(m1)} − ${mf(m2)}. Give your answer as a mixed number.`,
    predict: {
      prompt: `${mf(m1)} − ${mf(m2)} is…`,
      on: {
        kind: 'choice',
        options: [mixedPlain(ans[0], ans[1]), mixedPlain(swap[0], swap[1]), `It can't be done, because ${plain(m1[1])} is less than ${plain(m2[1])}`],
        correct: 0,
        wrong: [
          '',
          `${mf(swap)} is what you get by taking ${f(m1[1])} away from ${f(m2[1])}, the fractions the wrong way round.`,
          `It can be done: one of the ${m1[0]} wholes can be broken up into ${pieces(m1[1][1])} first.`,
        ],
      },
      right: `${f(m1[1])} is less than ${f(m2[1])}, so one of the wholes has to be broken up, or both written as improper fractions.`,
      explain: [
        `As improper fractions, ${mf(m1)} = ${f(t.i1)} and ${mf(m2)} = ${f(t.i2)}.`,
        `${f(t.i1)} − ${f(t.i2)} = ${f([t.x1, t.L])} − ${f([t.x2, t.L])} = ${f(t.left)}.`,
        `${t.L} ${pieces(t.L)} make a whole, so ${f(t.left)} = ${mf(ans)}.`,
      ],
    },
    blocks: [compare, own],
    conclude: {
      sentence: [
        'To take away mixed numbers, you can ',
        '. If you take away the wholes and the fractions separately, and the first fraction part is smaller, ',
        '.',
      ],
      slots: [
        {
          options: ['write each as an improper fraction first', 'take away the tops and the bottoms separately'],
          correct: 0,
          diagnosis: ['', 'The bottoms are never taken away: they say what size the pieces are.'],
          misconception: ['', 'fraction_operation_confused'],
        },
        {
          options: ['break up one of the wholes first', 'take the smaller fraction from the bigger one'],
          correct: 0,
          diagnosis: ['', `That gave ${mf(swap)} for ${mf(m1)} − ${mf(m2)}, and the answer is ${mf(ans)}.`],
          misconception: ['', 'subtracted_in_the_wrong_order'],
        },
      ],
      because: `A whole is as many pieces as the bottom says: 1 = ${f([4, 4])} = ${f([12, 12])}. So a mixed number can always be written as pieces, `
        + 'and the pieces can then be counted. Adding mixed numbers works the same way.',
    },
    naming: {
      term: 'a mixed number',
      means: `A whole number and a fraction together, like ${mf(m1)}. Written as one fraction, ${f(t.i1)}, it is an improper fraction: its top is bigger than its bottom.`,
      elsewhere: 'A mixed bag has different kinds of thing in it. A mixed number has whole ones and a fraction.',
      onThePaper: '"Give your answer as a mixed number." An answer like an improper fraction then has to be turned back into one.',
    },
    check: [{
      questionId: Q_MIXED,
      because: 'Two mixed numbers, the first fraction part smaller (Edexcel Foundation asks this in 3 of 9 papers). Tagged Irregular and Improper Fractions in the bank.',
      avoidNumbersOf: `${o1[0]} ${o1[1][0]} ${o1[1][1]} ${o2[0]} ${o2[1][0]} ${o2[1][1]}`,
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const addingFractionsInvestigation: Investigation = {
  skillId: 'adding_and_subtracting_fractions',
  title: 'Adding and Subtracting Fractions',
  invite: 'you see why adding the tops and the bottoms can\'t work, then cut fractions into pieces of the same size to add them.',
  underConstruction: 'This lesson is new and still being reviewed. Its checks may change.',
  outcomes: {
    lead: 'Adding fractions is counting pieces, and the pieces have to be the same size first. You will see why the quick way of adding the tops and the '
      + 'bottoms can\'t work, then add, take away and work with mixed numbers.',
    points: [
      'explain why adding the tops and the bottoms never gives the sum',
      'find a common denominator for two fractions',
      'calculate the sum or difference of two fractions',
      'calculate the fraction of a whole that is left',
      'compare two ways of taking one mixed number from another',
    ],
  },
  parameters: {
    // Two draws, each read by two sections that are not next to each other (s1: 1 and 3; s2: 2 and 4), as in Sequences.
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3] },
  },
  build: p => [stageTopsAndBottoms(p), stageMatch(p), stageTakeAway(p), stageMixed(p)],
  transferQuestionIds: [Q_SPINNER],
  questionSections: {
    [Q_ADD]: 2,
    // One minus two fractions, in a probability question: what is left of a whole.
    [Q_SPINNER]: 3,
  },
}
