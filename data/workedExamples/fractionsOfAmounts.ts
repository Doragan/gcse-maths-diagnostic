import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { barModelGrid, fitLabel, fmt, type BarPiece } from '../../lib/skills/investigationFigures'
import type { Params } from '../investigations/types'
import type { WorkedBlock, WorkedExample } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Fractions of amounts — the pilot worked-example stop (docs/audit/35, §4).
//
// The most-marked of the 44 procedure skills on the coded Foundation papers
// (94 marks over 45 parts, 32 of them a number to work out), and very often
// the first step of a longer question: a share, the part of a class left over,
// how full a tank is. The method is the one the percentages briefing teaches
// through 1%: find ONE part, then take as many parts as the question asks for.
//
// The picture is the paper's: a bar model, the whole cut into the fraction's
// equal parts with one part's value in every part, moving on with the working.
//
// Seven parts, fading: two worked, one where the student finishes, Jo's slip
// to find, one that is all theirs with choices to help, the same idea run
// backwards (the part is given, the whole is asked for), and last the question
// alone with nothing but an answer box (review, 2026-12-15: every question had
// some scaffolding, and they were all built the same way). The numbers are
// drawn per visit, and the tests walk every draw: every line's sum true, and
// no number standing for two different things (lesson 6 — a part worth 5 when
// 5 parts are left reads as one number, not two).
// ─────────────────────────────────────────────────────────────────────────────

const PART: Readonly<Record<number, readonly [string, string]>> = {
  2: ['half', 'halves'],
  3: ['third', 'thirds'],
  4: ['quarter', 'quarters'],
  5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'],
  7: ['seventh', 'sevenths'],
  8: ['eighth', 'eighths'],
  9: ['ninth', 'ninths'],
  10: ['tenth', 'tenths'],
  12: ['twelfth', 'twelfths'],
}

const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven']

/** "one fifth", "three fifths". */
export function parts(count: number, d: number): string {
  const name = PART[d]
  if (!name) throw new Error(`no name for ${d}ths`)
  return `${WORD[count]} ${count === 1 ? name[0] : name[1]}`
}

/** A number as the working writes it: no float noise. */
const num = (v: number) => fmt(v)

// ─── The bar model ───────────────────────────────────────────────────────────

// Eight cells wide: the bar sits inside the working card, and on a phone a
// wider axis drew its numbers at under 8px (review, 2026-12-15). At eight
// cells they are about 11px there, and the figure's 400px cap keeps them the
// size they were on a desktop.
export const AX: RenderedAxis = { min: 0, max: 48, step: 6, label: '' }
const AY: RenderedAxis = { min: 0, max: 24, step: 6, label: '' }
const BAR_Y = 10
const BAR_H = 6
/** Seconds after the figure appears that what this line added fades in. */
const NEW_AT = 0.2

/**
 * How far the working has got, as the picture shows it: the whole (0), cut
 * into its parts with one part's value in each (1), the parts wanted shaded
 * and named (2), then the rest named too (3).
 */
export type BarStage = 0 | 1 | 2 | 3

/**
 * The whole `total` as one bar, cut into `d` equal parts once one part is
 * found, with `n` of them shaded. `unit` follows the total above the bar
 * ("72 litres"); `shadedName` and `restName` say what the shaded parts and
 * the rest ARE, where the question names them ("walk").
 *
 * What a line has just added fades in, so the picture moves on with it.
 */
export function fractionBar(opts: {
  total: number
  n: number
  d: number
  stage: BarStage
  /** The stage that is new on screen, whose additions fade in. */
  fresh?: BarStage
  unit?: string
  shadedName?: string
  restName?: string
}): RenderedGrid {
  const { total, n, d, stage } = opts
  const w = AX.max / d
  const one = total / d
  const appear = (s: BarStage) => (opts.fresh === s ? NEW_AT : undefined)
  const above = opts.unit ? `${num(total)} ${opts.unit}` : num(total)
  const labels: GridLabel[] = [
    { x: AX.max / 2, y: BAR_Y + BAR_H, text: above, dy: -6 },
  ]
  const pieces: BarPiece[] = [{ from: 0, to: AX.max, fill: 'empty' }]
  if (stage >= 1) {
    for (let k = 0; k < d; k++) {
      labels.push({ x: (k + 0.5) * w, y: BAR_Y + BAR_H / 2, text: num(one), dy: 4, appear: appear(1) })
    }
  }
  if (stage >= 2) {
    pieces.push({ from: 0, to: n * w, fill: 'shaded', appear: appear(2) })
    const text = `${parts(n, d)}${opts.shadedName ? ` ${opts.shadedName}` : ''} = ${num(n * one)}`
    labels.push({ x: fitLabel((n * w) / 2, text, AX), y: BAR_Y, text, dy: 16, appear: appear(2) })
  }
  if (stage >= 3) {
    const text = `${parts(d - n, d)}${opts.restName ? ` ${opts.restName}` : ''} = ${num(total - n * one)}`
    // A line lower than the shaded parts' label, so the two never overlap
    // however narrow the shaded part is.
    labels.push({ x: fitLabel((n * w + AX.max) / 2, text, AX), y: BAR_Y, text, dy: 32, appear: appear(3) })
  }
  return barModelGrid({
    x: AX,
    y: AY,
    bars: [{
      y: BAR_Y,
      height: BAR_H,
      pieces,
      // The cuts arrive with one part's value: before then the whole is one bar.
      dividers: stage >= 1 ? Array.from({ length: d + 1 }, (_, k) => k * w) : [],
    }],
    labels,
  })
}

/**
 * The bar for a question run backwards: the parts known from the start, cut
 * and shaded, with the whole a question mark. Then one part's value in every
 * part (1), then the whole (2).
 */
export function backwardsBar(opts: {
  part: number
  n: number
  d: number
  stage: 0 | 1 | 2
  unit: string
  shadedName: string
}): RenderedGrid {
  const { part, n, d, stage } = opts
  const w = AX.max / d
  const one = part / n
  const appear = (s: 0 | 1 | 2) => (s > 0 && stage === s ? NEW_AT : undefined)
  const shaded = `${parts(n, d)} ${opts.shadedName} = ${num(part)}`
  const labels: GridLabel[] = [
    {
      x: AX.max / 2, y: BAR_Y + BAR_H, dy: -6,
      text: stage >= 2 ? `${num(one * d)} ${opts.unit}` : `? ${opts.unit}`,
      appear: appear(2),
    },
    { x: fitLabel((n * w) / 2, shaded, AX), y: BAR_Y, text: shaded, dy: 16 },
  ]
  if (stage >= 1) {
    for (let k = 0; k < d; k++) {
      labels.push({ x: (k + 0.5) * w, y: BAR_Y + BAR_H / 2, text: num(one), dy: 4, appear: appear(1) })
    }
  }
  return barModelGrid({
    x: AX,
    y: AY,
    bars: [{
      y: BAR_Y,
      height: BAR_H,
      pieces: [{ from: 0, to: AX.max, fill: 'empty' }, { from: 0, to: n * w, fill: 'shaded' }],
      dividers: Array.from({ length: d + 1 }, (_, k) => k * w),
    }],
    labels,
  })
}

/** The bar for a two-line block: the whole, cut, then shaded. */
const twoLineBar = (total: number, n: number, d: number, unit?: string) => (at: number) => {
  const stage = Math.min(at, 2) as BarStage
  return fractionBar({ total, n, d, stage, fresh: stage, unit })
}

// ─── The number sets ─────────────────────────────────────────────────────────
//
// Every fraction in its simplest form, one part always a whole number, and no
// two numbers that mean different things the same (the test holds all three).

/** [n, d, amount]: find n/d of the amount. */
const S1 = [[3, 5, 40], [2, 7, 63], [3, 4, 28], [5, 6, 42]] as const

/** [n, d, class]: n/d of the class walk to school; how many do not? */
const S2 = [[2, 5, 35], [3, 8, 48], [4, 9, 63], [3, 7, 42]] as const

/** [n, d, amount]: the first line given, the answer typed. */
const S3 = [[4, 9, 54], [3, 8, 56], [5, 7, 63], [7, 10, 90]] as const

/** [n, d, amount]: Jo divides by n where d was needed. */
const S4 = [[2, 3, 45], [3, 4, 60], [2, 5, 30], [3, 5, 45]] as const

/** [n, d, litres]: a tank n/d full. */
const S5 = [[5, 12, 72], [3, 8, 72], [5, 9, 63], [3, 10, 90]] as const

/**
 * [n, d, children]: n/d of the people at a concert are children; how many
 * people? The children a multiple of d as well as n, so the fraction applied
 * the wrong way (children × n/d) is a whole number to name.
 */
const S6 = [[2, 5, 20], [3, 5, 30], [3, 7, 42], [2, 7, 28]] as const

/** [n, d, pounds]: Sam saves n/d of what he earns. */
const S7 = [[5, 8, 72], [4, 7, 84], [3, 5, 85], [2, 9, 72]] as const

/** A wrong number worth naming, when it can be typed exactly and is not the answer or named already. */
type Named = { value: number; why: string; misconception: string }
function named(answer: number, list: readonly Named[]): Named[] {
  const out: Named[] = []
  for (const w of list) {
    const exact = Math.abs(w.value * 100 - Math.round(w.value * 100)) < 1e-9
    if (!exact || w.value === answer || out.some(o => o.value === w.value)) continue
    out.push({ ...w, value: +w.value.toFixed(2) })
  }
  return out
}

// ─── The steps ───────────────────────────────────────────────────────────────

function worked(p: Params): WorkedBlock {
  const [n, d, a] = S1[p.s1]
  const one = a / d
  return {
    kind: 'solve',
    label: 'Worked example',
    // Said the way a teacher at the front of the class would say it: this is
    // where the idea is first met, so the words carry it (review, 2026-12-16:
    // the bare moves only made sense once the next example had been seen).
    intro: 'A fraction tells you two things. The bottom number says how many equal parts to split '
      + 'the amount into. The top number says how many of those parts you want. Read each step, '
      + 'then show the next.',
    start: `Find {${n}/${d}} of ${a}`,
    figure: twoLineBar(a, n, d),
    explained: true,
    steps: [
      {
        move: `The bottom number is ${d}, so split the ${a} into ${d} equal parts. Each part is `
          + `${parts(1, d)} of ${a}, and ${a} shared into ${d} is ${one}.`,
        line: `${a} ÷ ${d} = ${one}`,
      },
      {
        move: `The top number is ${n}, so we want ${n} of those parts. `
          + `${WORD[n].replace(/^./, c => c.toUpperCase())} lots of ${one} is ${parts(n, d)} of ${a}.`,
        line: `${one} × ${n} = ${one * n}`,
      },
    ],
    after: `So {${n}/${d}} of ${a} is ${one * n}. Every fraction of an amount works this way: divide by `
      + 'the bottom number to find one part, then multiply by the top number.',
  }
}

function theRest(p: Params): WorkedBlock {
  const [n, d, a] = S2[p.s2]
  const one = a / d
  const walk = one * n
  return {
    kind: 'solve',
    label: 'Worked example: the rest',
    intro: 'Questions often ask for the part that is left. Read each step, then show the next.',
    start: `${a} students. {${n}/${d}} of them walk to school. How many do not walk?`,
    figure: at => fractionBar({
      total: a, n, d, stage: Math.min(at, 3) as BarStage, fresh: Math.min(at, 3) as BarStage,
      unit: 'students', shadedName: 'walk', restName: 'do not',
    }),
    steps: [
      { move: `Divide by ${d} to find ${parts(1, d)}`, line: `${a} ÷ ${d} = ${one}` },
      { move: `Multiply by ${n}: the students who walk`, line: `${one} × ${n} = ${walk}` },
      { move: 'Take them away from the whole class', line: `${a} − ${walk} = ${a - walk}` },
    ],
    after: `${a - walk} students do not walk. Another way: ${parts(d - n, d)} do not walk, and `
      + `${one} × ${d - n} = ${a - walk}.`,
  }
}

function finish(p: Params): WorkedBlock {
  const [n, d, a] = S3[p.s3]
  const one = a / d
  const answer = one * n
  return {
    kind: 'solve',
    label: 'Now finish one',
    // The same two steps as the worked examples, with the second one's answer
    // to type: the multiplication, not the question's answer straight off
    // (review, 2026-12-16: asking for "n/d of a = ?" skipped the structure the
    // examples had just set up). Scaffolding comes off in later parts.
    intro: 'The first step is done for you. Work out the second.',
    start: `Find {${n}/${d}} of ${a}`,
    figure: twoLineBar(a, n, d),
    showMe: true,
    steps: [
      { move: `Divide by ${d} to find ${parts(1, d)}`, line: `${a} ÷ ${d} = ${one}` },
      {
        move: `Multiply by ${n} for ${parts(n, d)}`,
        line: `${one} × ${n} = ${answer}`,
        ask: {
          kind: 'type',
          before: `${one} × ${n} = `,
          answer,
          after: '',
          wrong: named(answer, [
            {
              value: one,
              why: `${one} is ${parts(1, d)}, from the line before. ${parts(n, d).replace(/^./, c => c.toUpperCase())} `
                + `is ${n} lots of it.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: one + n,
              why: `${one + n} is ${one} + ${n}. The line says ${one} × ${n}: ${n} lots of ${one}.`,
              misconception: 'added_instead_of_operating',
            },
          ]),
        },
      },
    ],
    after: `So {${n}/${d}} of ${a} is ${answer}.`,
  }
}

function jo(p: Params): WorkedBlock {
  const [n, d, a] = S4[p.s4]
  const jo1 = a / n
  const jo2 = jo1 * d
  const one = a / d
  return {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo was asked to find {${n}/${d}} of ${a}. Which is the first step that is wrong?`,
    start: `Find {${n}/${d}} of ${a}`,
    lines: [
      { move: `Divide by ${n}`, line: `${a} ÷ ${n} = ${num(jo1)}` },
      { move: `Multiply by ${d}`, line: `${num(jo1)} × ${d} = ${num(jo2)}` },
    ],
    wrongAt: 0,
    notHere: [
      '',
      `${num(jo1)} × ${d} is ${num(jo2)}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `Jo divided by ${n}, the top number. ${parts(1, d).replace(/^./, c => c.toUpperCase())} comes `
          + 'from dividing by the bottom number',
        'Jo should have multiplied first',
        `Jo should have taken ${n} away from ${a}`,
      ],
      correct: 0,
      wrong: [
        '',
        `Multiplying first works too: ${a} × ${n} ÷ ${d} gives the same answer. The order isn't what `
          + 'went wrong.',
        `The ${n} counts ${PART[d][1]}. It isn't an amount to take away from ${a}.`,
      ],
      misconception: ['', '', ''],
    },
    fix: [
      `Divide by ${d} to find ${parts(1, d)}: ${a} ÷ ${d} = ${one}.`,
      `Multiply by ${n} for ${parts(n, d)}: ${one} × ${n} = ${one * n}.`,
      `Check: {${n}/${d}} of ${a} must be less than ${a}, and Jo's ${num(jo2)} is more.`,
    ],
  }
}

function own(p: Params): WorkedBlock {
  const [n, d, a] = S5[p.s5]
  const one = a / d
  const answer = one * n
  return {
    kind: 'solve',
    label: 'Your turn',
    intro: 'All of it this time: choose the first step, then type the answer.',
    start: `A tank holds ${a} litres. It is {${n}/${d}} full. How many litres are in the tank?`,
    figure: twoLineBar(a, n, d, 'litres'),
    showMe: true,
    steps: [
      {
        move: `Divide by ${d} to find ${parts(1, d)}`,
        line: `${a} ÷ ${d} = ${one}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${a} ÷ ${n} = ${num(a / n)}`,
              why: `${num(a / n)} litres is ${a} ÷ ${n}. The ${n} counts ${PART[d][1]} of the tank: `
                + `${parts(1, d)} comes from dividing by ${d}.`,
              misconception: 'fraction_operation_confused',
            },
            {
              line: `${a} − ${n} = ${a - n}`,
              why: `${a - n} takes ${n} away from ${a}. The ${n} counts ${PART[d][1]} of the tank. `
                + "It isn't litres.",
              misconception: '',
            },
          ],
        },
      },
      {
        move: `${parts(n, d)} is ${n} lots of ${parts(1, d)}: ${one} × ${n}`.replace(/^./, c => c.toUpperCase()),
        line: `Litres in the tank = ${answer}`,
        ask: {
          kind: 'type',
          before: 'Litres in the tank = ',
          answer,
          after: '',
          wrong: named(answer, [
            {
              value: one,
              why: `${one} litres is ${parts(1, d)} of the tank. It is ${parts(n, d)} full.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: one + n,
              why: `${one + n} is ${one} + ${n}. ${parts(n, d).replace(/^./, c => c.toUpperCase())} is `
                + `${n} lots of ${parts(1, d)}, so multiply.`,
              misconception: 'added_instead_of_operating',
            },
            {
              value: a - answer,
              why: `${a - answer} litres is the empty part of the tank, ${parts(d - n, d)}. The question `
                + 'asks how much is in it.',
              misconception: 'answered_a_different_quantity',
            },
            {
              value: a * n,
              why: `${a * n} is ${a} × ${n}: ${n} lots of the whole tank. Divide by ${d} too, to make `
                + `it ${parts(n, d)}.`,
              misconception: 'stopped_one_step_early',
            },
            {
              value: a / n,
              why: `${num(a / n)} is ${a} ÷ ${n}. The ${n} counts ${PART[d][1]}: `
                + `${parts(1, d)} comes from dividing by ${d}.`,
              misconception: 'fraction_operation_confused',
            },
          ]),
        },
      },
    ],
    after: `The tank holds ${answer} litres.`,
  }
}

function backwards(p: Params): WorkedBlock {
  const [n, d, part] = S6[p.s6]
  const one = part / n
  const whole = one * d
  const Whole = parts(d, d).replace(/^./, c => c.toUpperCase())
  return {
    kind: 'solve',
    label: 'Working backwards',
    intro: 'This time the question gives the part and asks for the whole. Choose the first step, '
      + 'then type the answer.',
    start: `{${n}/${d}} of the people at a concert are children. There are ${part} children. `
      + 'How many people are at the concert?',
    figure: at => backwardsBar({
      part, n, d, stage: Math.min(at, 2) as 0 | 1 | 2, unit: 'people', shadedName: 'children',
    }),
    showMe: true,
    steps: [
      {
        move: `${parts(n, d).replace(/^./, c => c.toUpperCase())} are ${part}, so divide by ${n} for `
          + parts(1, d),
        line: `${part} ÷ ${n} = ${one}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${part} ÷ ${d} = ${num(part / d)}`,
              why: `${num(part / d)} is ${part} ÷ ${d}: ${parts(1, d)} of ${part}. But ${part} isn't the `
                + `whole. It is ${parts(n, d)} already.`,
              misconception: 'part_used_as_whole',
            },
            {
              line: `${part} × ${n} = ${part * n}`,
              why: `${part * n} is ${part} × ${n}. ${parts(1, d).replace(/^./, c => c.toUpperCase())} is `
                + `less than ${parts(n, d)}, so divide.`,
              misconception: 'divided_the_wrong_way_round',
            },
          ],
        },
      },
      {
        move: `${Whole} make the whole: ${one} × ${d}`,
        line: `People at the concert = ${whole}`,
        ask: {
          kind: 'type',
          before: 'People at the concert = ',
          answer: whole,
          after: '',
          wrong: named(whole, [
            {
              value: one,
              why: `${one} is ${parts(1, d)} of the people. The whole is ${parts(d, d)}.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: one + d,
              why: `${one + d} is ${one} + ${d}. ${Whole} is ${d} lots of ${parts(1, d)}, so multiply.`,
              misconception: 'added_instead_of_operating',
            },
            {
              value: whole - part,
              why: `${whole - part} is the ${parts(d - n, d)} who are not children. The question asks `
                + 'for everyone.',
              misconception: 'answered_a_different_quantity',
            },
            {
              value: (part * n) / d,
              why: `${num((part * n) / d)} is ${parts(n, d)} of ${part}. The ${part} children are `
                + `${parts(n, d)} already: work back to the whole.`,
              misconception: 'part_used_as_whole',
            },
            {
              value: part * d,
              why: `${part * d} is ${part} × ${d}: that takes ${part} as ${parts(1, d)}. It is `
                + `${parts(n, d)}, so divide by ${n} first.`,
              misconception: 'stopped_one_step_early',
            },
          ]),
        },
      },
    ],
    after: `There are ${whole} people at the concert. Check: ${parts(1, d)} of ${whole} is ${one}, `
      + `so ${parts(n, d)} is ${part}.`,
  }
}

function alone(p: Params): WorkedBlock {
  // s6 draws this set too: the tests walk every draw, and a seventh parameter
  // made that 16,384 of them, too slow to walk. Each block reads only its own set.
  const [n, d, a] = S7[p.s6]
  const one = a / d
  const answer = one * n
  return {
    kind: 'solve',
    label: 'On your own',
    intro: 'Just the question this time. Work it out, on paper if it helps, and type the answer.',
    start: `Sam earns £${a}. He saves {${n}/${d}} of it. How much does he save?`,
    showMe: true,
    steps: [
      {
        // The method without its numbers: any wrong answer nobody named is
        // answered with the move, so the working itself would give the answer
        // away. The working is in `after`, once the answer is in.
        move: `Find ${parts(1, d)} of what he earns first, then ${parts(n, d)}`,
        line: `Sam saves £${answer}`,
        ask: {
          kind: 'type',
          before: 'Sam saves £',
          answer,
          after: '',
          wrong: named(answer, [
            {
              value: one,
              why: `£${one} is ${parts(1, d)} of £${a}. He saves ${parts(n, d)}.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: one + n,
              why: `£${one + n} is ${one} + ${n}. ${parts(n, d).replace(/^./, c => c.toUpperCase())} is `
                + `${n} lots of ${parts(1, d)}, so multiply.`,
              misconception: 'added_instead_of_operating',
            },
            {
              value: a - answer,
              why: `£${a - answer} is the ${parts(d - n, d)} he doesn't save. The question asks what he saves.`,
              misconception: 'answered_a_different_quantity',
            },
            {
              value: a * n,
              why: `£${a * n} is ${a} × ${n}: ${n} lots of everything he earns. Divide by ${d} too, to `
                + `make it ${parts(n, d)}.`,
              misconception: 'stopped_one_step_early',
            },
            {
              value: a / n,
              why: `£${num(a / n)} is ${a} ÷ ${n}. The ${n} counts ${PART[d][1]}: `
                + `${parts(1, d)} comes from dividing by ${d}.`,
              misconception: 'fraction_operation_confused',
            },
          ]),
        },
      },
    ],
    after: `Sam saves £${answer}: ${a} ÷ ${d} = ${one} for ${parts(1, d)}, and ${one} × ${n} = ${answer}.`,
  }
}

// ─── The worked example ──────────────────────────────────────────────────────

export const fractionsOfAmountsWorkedExample: WorkedExample = {
  skillId: 'fractions_of_amounts',
  title: 'Fractions of Amounts',
  lead: 'A fraction of an amount is a number of its equal parts. It is on almost every paper, '
    + 'often as the first step of a longer question: a share, the part of a class left over, '
    + 'how full a tank is.',
  invite: 'you see the method done twice, then do more of it yourself each time, until the last one is all yours.',
  underConstruction: 'This page is new and still being reviewed, so it may change.',
  parameters: {
    values: {
      s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3], s5: [0, 1, 2, 3],
      s6: [0, 1, 2, 3],
    },
  },
  build: p => [worked(p), theRest(p), finish(p), jo(p), own(p), backwards(p), alone(p)],
}

/** For the tests: the number sets, so every one can be checked for coincidences. */
export const FRACTION_SETS = { S1, S2, S3, S4, S5, S6, S7 } as const
