import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { barModelGrid, type BarModel } from '../../lib/skills/investigationFigures'
import type { NamedWrong, Params } from '../investigations/types'
import type { WorkedBlock, WorkedExample } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Simplifying fractions — a worked-example stop on the Foundation track
// (docs/audit/35, §6: unit 2, borderline, so a worked example by default).
//
// On 15 of the coded Foundation papers, for 1 to 3 marks, asked two ways: a
// fraction to write in its simplest form, and one amount as a fraction of
// another (the category left over out of the total, minutes out of an hour),
// simplified. The mark schemes give one mark for an equal fraction not fully
// simplified and the last only for the simplest form, and the trap they code
// most is stopping part way. So the page keeps asking "does anything still go
// into both?", and Jo's slip is exactly that.
//
// The answers are fractions, typed in the fraction box (lib/skills/typedFraction.ts):
// an equal fraction not yet simplified is answered as that, without saying
// which number still goes into both.
//
// The picture, in the two worked examples, is the fraction as a bar, and under it the
// same bar cut into fewer, bigger parts at each line: the shaded length never
// changes, which is why simplifying is allowed. It goes with the rest of the
// help after those two: the numbers from there on are too big to cut a bar into.
//
// Seven parts, fading, in the shape of fractions of amounts: two worked, one to
// finish, Jo's slip, one that is all theirs with choices to help, a fraction
// made from a question first, and last the question alone. The numbers are
// drawn per visit from four sets a part, and the tests walk every draw.
// ─────────────────────────────────────────────────────────────────────────────

/** A fraction in the text, stacked by prose(): {3/4}. */
const f = (n: number, d: number) => `{${n}/${d}}`

/** A fraction as the fraction box names it: 3/4. */
const w = (n: number, d: number) => `${n}/${d}`

/** The highest common factor. */
function hcf(a: number, b: number): number {
  let [x, y] = [a, b]
  while (y) [x, y] = [y, x % y]
  return x
}

/** A fraction in its lowest terms, as the box names it. */
const lowest = (n: number, d: number) => w(n / hcf(n, d), d / hcf(n, d))

// ─── The picture ─────────────────────────────────────────────────────────────

// Eight cells wide, as the fractions-of-amounts bar is, so the labels stay a
// readable size on a phone.
export const AX: RenderedAxis = { min: 0, max: 48, step: 6, label: '' }
const BAR_H = 4
/** From one bar's foot to the next one's. */
const ROW = 8
/** Seconds after the figure appears that a new bar fades in. */
const NEW_AT = 0.2

/**
 * The fraction n/d as a bar cut into d parts with n shaded, and under it one
 * bar for each division done so far, cut into the fewer, bigger parts the
 * division leaves, shaded to the same length. `done` is how many of the
 * `divisors` have been divided by; the bar it has just added fades in.
 */
export function simplifyBars(n: number, d: number, divisors: readonly number[], done: number): RenderedGrid {
  const rows = divisors.length + 1
  // Tall enough for every bar the block will draw, from the start, so the
  // picture does not grow and push the working down as the lines go in.
  const ay: RenderedAxis = { min: 0, max: AX.step * Math.ceil((ROW * rows) / AX.step), step: AX.step, label: '' }
  const shaded = (AX.max * n) / d
  const bars: BarModel[] = []
  const labels: GridLabel[] = []
  let [top, bottom] = [n, d]
  for (let k = 0; k <= Math.min(done, divisors.length); k++) {
    if (k > 0) {
      top /= divisors[k - 1]
      bottom /= divisors[k - 1]
    }
    const y = ay.max - ROW * (k + 1) + 1
    const appear = k > 0 && k === done ? NEW_AT : undefined
    bars.push({
      y,
      height: BAR_H,
      pieces: [{ from: 0, to: AX.max, fill: 'empty' }, { from: 0, to: shaded, fill: 'shaded' }],
      dividers: Array.from({ length: bottom + 1 }, (_, j) => (j * AX.max) / bottom),
      appear,
    })
    labels.push({ x: AX.max / 2, y: y + BAR_H, text: w(top, bottom), dy: -5, appear })
  }
  return barModelGrid({ x: AX, y: ay, bars, labels })
}

/** The picture for a block whose lines divide by `divisors` in turn, then say it is done. */
const barsFor = (n: number, d: number, divisors: readonly number[]) => (at: number) =>
  simplifyBars(n, d, divisors, Math.min(at, divisors.length))

// ─── The number sets ─────────────────────────────────────────────────────────
//
// Every answer in its lowest terms, every division exact, and no named wrong
// fraction the answer or another one (the tests hold all three). And no number
// a part divides by is a number in the fractions it makes: "3 goes into both"
// beside an answer of 3/4 reads as if the 3 came from the dividing.

/** [n, d, first, second]: halve, then divide by 3. Their product is the HCF. */
const S1 = [[24, 30, 2, 3], [30, 48, 2, 3], [30, 42, 2, 3], [24, 42, 2, 3]] as const

/** [n, d, k]: both odd, so 2 won't go; k goes into both, in one step. */
const S2 = [[15, 35, 5], [35, 45, 5], [15, 21, 3], [27, 33, 3]] as const

/** [n, d, first, second]: the first division shown, the second typed. */
const S3 = [[40, 56, 4, 2], [24, 60, 4, 3], [24, 40, 4, 2], [60, 72, 4, 3]] as const

/** [n, d, first, second]: Jo divides by the first and stops. */
const S4 = [[30, 40, 2, 5], [30, 70, 2, 5], [40, 70, 2, 5], [42, 56, 2, 7]] as const

/** [n, d, second]: halve (chosen), then the rest (typed). */
const S5 = [[56, 70, 7], [30, 48, 3], [42, 70, 7], [36, 60, 6]] as const

/** Minutes, as a fraction of an hour. */
const S6 = [45, 40, 48, 36] as const

/** [boys, class]: what fraction of the class are girls? */
const S7 = [[12, 32], [18, 30], [14, 24], [15, 36]] as const

/**
 * The wrong fractions worth naming at a step that divides n/d by k: the line
 * before, the top or the bottom divided alone, and k taken away from both.
 */
function slips(n: number, d: number, k: number): NamedWrong<string>[] {
  return [
    {
      value: w(n, d),
      why: `${f(n, d)} is the line before, and ${k} still goes into both ${n} and ${d}.`,
      misconception: 'answer_not_in_requested_form',
    },
    {
      value: w(n / k, d),
      why: `${f(n / k, d)} divides only the top by ${k}. Divide the bottom by ${k} as well, or the fraction `
        + 'changes size.',
      misconception: '',
    },
    {
      value: w(n, d / k),
      why: `${f(n, d / k)} divides only the bottom by ${k}. Divide the top by ${k} as well, or the fraction `
        + 'changes size.',
      misconception: '',
    },
    {
      value: w(n - k, d - k),
      why: `${f(n - k, d - k)} takes ${k} away from the top and the bottom. Taking away changes the size of a `
        + `fraction: divide both by ${k} instead.`,
      misconception: '',
    },
  ]
}

// ─── The steps ───────────────────────────────────────────────────────────────

function worked(p: Params): WorkedBlock {
  const [n, d, a, b] = S1[p.s1]
  const [n1, d1] = [n / a, d / a]
  const [n2, d2] = [n1 / b, d1 / b]
  return {
    kind: 'solve',
    label: 'Worked example',
    intro: 'To simplify a fraction, divide the top number (numerator) and the bottom number (denominator) '
      + 'by the same number. The fraction stays the same size: it is just written with smaller numbers. '
      + 'Read each step, then show the next.',
    start: `Write ${f(n, d)} in its simplest form`,
    figure: barsFor(n, d, [a, b]),
    explained: true,
    steps: [
      {
        move: `${n} and ${d} are both even, so ${a} goes into both. Divide the top and the bottom by ${a}. `
          + `The bar shows why that is allowed: each part of ${f(n1, d1)} is ${a} parts of ${f(n, d)} put `
          + 'together, and the shaded length has not changed.',
        line: `${f(n, d)} = ${f(n1, d1)}`,
      },
      {
        move: `${n1} and ${d1} are both in the ${b} times table, so ${b} goes into both. Divide the top and `
          + `the bottom by ${b}.`,
        line: `${f(n1, d1)} = ${f(n2, d2)}`,
      },
      {
        move: `Nothing but 1 goes into both ${n2} and ${d2}, so it can't be simplified any further. That is `
          + 'what its simplest form means.',
        line: `Simplest form: ${f(n2, d2)}`,
      },
    ],
    after: `So ${f(n, d)} = ${f(n2, d2)}. You can do it in one step: ${a * b} is the biggest number that goes `
      + `into both ${n} and ${d}, and ${n} ÷ ${a * b} = ${n2}, ${d} ÷ ${a * b} = ${d2}. Smaller steps get to the `
      + 'same answer, as long as you keep going until nothing but 1 goes into both.',
  }
}

function notEven(p: Params): WorkedBlock {
  const [n, d, k] = S2[p.s2]
  const why = k === 5
    ? `${n} and ${d} both end in 5, so 5 goes into both`
    : `${n} and ${d} are both in the 3 times table, so 3 goes into both`
  return {
    kind: 'solve',
    label: 'Worked example: when halving won\'t work',
    intro: 'Halving is often the first thing to try, but it only works when the top and the bottom are both '
      + 'even. Read each step, then show the next.',
    start: `Write ${f(n, d)} in its simplest form`,
    figure: barsFor(n, d, [k]),
    steps: [
      { move: `${n} is odd, so 2 won't go. ${why}: divide the top and the bottom by ${k}`, line: `${f(n, d)} = ${f(n / k, d / k)}` },
      { move: `Nothing but 1 goes into both ${n / k} and ${d / k}`, line: `Simplest form: ${f(n / k, d / k)}` },
    ],
    after: `So ${f(n, d)} = ${f(n / k, d / k)}. When 2 won't go into both, try 3, then 5, then 7.`,
  }
}

function finish(p: Params): WorkedBlock {
  const [n, d, a, b] = S3[p.s3]
  const [n1, d1] = [n / a, d / a]
  const answer = w(n1 / b, d1 / b)
  return {
    kind: 'solve',
    label: 'Now finish one',
    intro: 'The first step is done for you. Work out the second: type the top number in the top box and the '
      + 'bottom number in the bottom box.',
    start: `Write ${f(n, d)} in its simplest form`,
    showMe: true,
    steps: [
      { move: `${a} goes into both: divide the top and the bottom by ${a}`, line: `${f(n, d)} = ${f(n1, d1)}` },
      {
        move: `${b} goes into both ${n1} and ${d1}: divide the top and the bottom by ${b}`,
        line: `${f(n1, d1)} = ${f(n1 / b, d1 / b)}`,
        ask: { kind: 'type', fraction: true, before: `${f(n1, d1)} = `, answer, after: '', wrong: slips(n1, d1, b) },
      },
    ],
    after: `So ${f(n, d)} = ${f(n1 / b, d1 / b)}, and nothing but 1 goes into both ${n1 / b} and ${d1 / b}. `
      + `In one step: ${a * b} goes into both ${n} and ${d}.`,
  }
}

function jo(p: Params): WorkedBlock {
  const [n, d, a, b] = S4[p.s4]
  const [n1, d1] = [n / a, d / a]
  const [n2, d2] = [n1 / b, d1 / b]
  return {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo was asked to write ${f(n, d)} in its simplest form. Which is the first line that is wrong?`,
    start: `Write ${f(n, d)} in its simplest form`,
    lines: [
      { move: `Divide the top and the bottom by ${a}`, line: `${f(n, d)} = ${f(n1, d1)}` },
      { move: 'Nothing else goes into both', line: `Simplest form: ${f(n1, d1)}` },
    ],
    wrongAt: 1,
    notHere: [
      `${n} ÷ ${a} = ${n1} and ${d} ÷ ${a} = ${d1}: the top and the bottom divided by the same number, so `
        + `${f(n1, d1)} is the same size as ${f(n, d)}. That line is right.`,
      '',
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `${b} goes into both ${n1} and ${d1}, so ${f(n1, d1)} can be simplified again`,
        `Jo should have divided by ${b} first, not ${a}`,
        `${f(n1, d1)} is smaller than ${f(n, d)}, so Jo has changed the fraction`,
      ],
      correct: 0,
      wrong: [
        '',
        `Dividing by ${b} first works too, but so does ${a} first: either way you keep going until nothing but 1 `
          + 'goes into both. The order isn\'t what went wrong.',
        `Dividing the top and the bottom by the same number keeps the fraction the same size: ${f(n1, d1)} and `
          + `${f(n, d)} are equal. It just isn't simplified all the way.`,
      ],
      misconception: ['', '', ''],
    },
    fix: [
      `${b} goes into both ${n1} and ${d1}: ${f(n1, d1)} = ${f(n2, d2)}.`,
      `Nothing but 1 goes into both ${n2} and ${d2}, so ${f(n2, d2)} is the simplest form.`,
      `On an exam paper, ${f(n1, d1)} would usually lose the last mark: it is only given for the simplest form.`,
    ],
  }
}

function own(p: Params): WorkedBlock {
  const [n, d, k] = S5[p.s5]
  const [n1, d1] = [n / 2, d / 2]
  const answer = w(n1 / k, d1 / k)
  return {
    kind: 'solve',
    label: 'Your turn',
    intro: 'All of it this time: choose the first line, then type the simplest form.',
    start: `Write ${f(n, d)} in its simplest form`,
    showMe: true,
    steps: [
      {
        move: 'Both are even: divide the top and the bottom by 2',
        line: `${f(n, d)} = ${f(n1, d1)}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${f(n, d)} = ${f(n1, d)}`,
              why: `${f(n1, d)} halves only the top. Halve the bottom as well, or the fraction changes size.`,
              misconception: '',
            },
            {
              line: `${f(n, d)} = ${f(n - 2, d - 2)}`,
              why: `${f(n - 2, d - 2)} takes 2 away from the top and the bottom. Taking away changes the size of `
                + 'a fraction: divide instead.',
              misconception: '',
            },
          ],
        },
      },
      {
        move: `${k} goes into both ${n1} and ${d1}: divide the top and the bottom by ${k}`,
        line: `Simplest form: ${f(n1 / k, d1 / k)}`,
        ask: { kind: 'type', fraction: true, before: 'Simplest form: ', answer, after: '', wrong: slips(n1, d1, k) },
      },
    ],
    after: `So ${f(n, d)} = ${f(n1 / k, d1 / k)}. In one step: ${2 * k} goes into both ${n} and ${d}.`,
  }
}

function fromAQuestion(p: Params): WorkedBlock {
  const m = S6[p.s6]
  const k = hcf(m, 60)
  const answer = w(m / k, 60 / k)
  return {
    kind: 'solve',
    label: 'A fraction from a question',
    intro: 'Here the fraction isn\'t given: make it from the question first. Choose the fraction, then type '
      + 'its simplest form.',
    start: `Write ${m} minutes as a fraction of an hour. Give your answer in its simplest form.`,
    showMe: true,
    steps: [
      {
        move: `An hour is 60 minutes, so ${m} minutes is ${m} out of 60`,
        line: `Fraction of an hour = ${f(m, 60)}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `Fraction of an hour = ${f(m, 100)}`,
              why: `${f(m, 100)} would be ${m} minutes out of 100. An hour is 60 minutes.`,
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              line: `Fraction of an hour = ${f(60, m)}`,
              why: `${f(60, m)} is upside down: it is more than 1, and ${m} minutes is less than an hour. The part `
                + 'goes on top and the whole on the bottom.',
              misconception: '',
            },
          ],
        },
      },
      {
        move: `${k} goes into both ${m} and 60: divide the top and the bottom by ${k}`,
        line: `Simplest form: ${f(m / k, 60 / k)}`,
        ask: {
          kind: 'type',
          fraction: true,
          before: 'Simplest form: ',
          answer,
          after: '',
          wrong: [
            {
              value: lowest(60 - m, 60),
              why: `${f((60 - m) / hcf(60 - m, 60), 60 / hcf(60 - m, 60))} is the rest of the hour, the ${60 - m} `
                + `minutes left. The question asks about the ${m} minutes.`,
              misconception: 'answered_a_different_quantity',
            },
            {
              value: lowest(m, 100),
              why: `${f(m / hcf(m, 100), 100 / hcf(m, 100))} is ${f(m, 100)} simplified, but an hour is 60 minutes, `
                + 'not 100.',
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: lowest(60, m),
              why: `${f(60 / k, m / k)} is upside down: it is more than 1, and ${m} minutes is less than an hour.`,
              misconception: '',
            },
          ],
        },
      },
    ],
    after: `${m} minutes is ${f(m / k, 60 / k)} of an hour.`,
  }
}

function alone(p: Params): WorkedBlock {
  // s6 draws this set too, as in fractions of amounts: a seventh parameter
  // makes the tests walk four times as many draws. Each block reads only its own set.
  const [boys, all] = S7[p.s6]
  const girls = all - boys
  const k = hcf(girls, all)
  const answer = w(girls / k, all / k)
  const frac = (n: number, d: number) => f(n / hcf(n, d), d / hcf(n, d))
  return {
    kind: 'solve',
    label: 'On your own',
    intro: 'Just the question this time. Work it out, on paper if it helps, and type the answer.',
    start: `There are ${all} students in a class. ${boys} of them are boys, and the rest are girls. What fraction `
      + 'of the class are girls? Give your answer in its simplest form.',
    showMe: true,
    steps: [
      {
        // The method without its numbers: any wrong answer nobody named gets
        // the move, so numbers here would give the answer away.
        move: 'Put the number of girls over the number in the whole class, then divide the top and the bottom '
          + 'by the same number, again and again, until it can\'t be simplified any further',
        line: `Fraction who are girls = ${f(girls / k, all / k)}`,
        ask: {
          kind: 'type',
          fraction: true,
          before: 'Fraction who are girls = ',
          answer,
          after: '',
          wrong: [
            {
              value: lowest(boys, all),
              why: `${frac(boys, all)} is the fraction of the class who are boys. The question asks about the girls.`,
              misconception: 'answered_a_different_quantity',
            },
            {
              value: w(boys, all),
              why: `${f(boys, all)} is the boys, ${boys} out of ${all}. The question asks about the girls.`,
              misconception: 'answered_a_different_quantity',
            },
            {
              value: lowest(boys, girls),
              why: `${frac(boys, girls)} is the boys out of the girls, ${boys} out of ${girls}. A fraction of the `
                + `class is out of all ${all}.`,
              misconception: 'wrong_denominator',
            },
            {
              value: lowest(girls, boys),
              why: `${frac(girls, boys)} is the girls out of the boys, ${girls} out of ${boys}. A fraction of the `
                + `class is out of all ${all}.`,
              misconception: 'wrong_denominator',
            },
            {
              value: lowest(all, girls),
              why: `${frac(all, girls)} is upside down: it is more than 1, and the girls are only part of the class.`,
              misconception: '',
            },
          ],
        },
      },
    ],
    after: `${f(girls / k, all / k)} of the class are girls: ${all} − ${boys} = ${girls} girls, so ${f(girls, all)}, `
      + `and ${k} goes into both: ${f(girls, all)} = ${f(girls / k, all / k)}.`,
  }
}

// ─── The worked example ──────────────────────────────────────────────────────

export const simplifyingFractionsWorkedExample: WorkedExample = {
  skillId: 'simplifying_fractions',
  title: 'Simplifying Fractions',
  lead: 'A fraction is in its simplest form when nothing but 1 goes into both its top and bottom numbers. '
    + 'Papers ask for it on its own, and at the end of longer questions: a fraction of a class, of an hour '
    + 'or of a total, in its simplest form.',
  invite: 'you see two fractions simplified, then do more of it yourself each time, until the last one is all yours.',
  underConstruction: 'This page is new and still being reviewed, so it may change.',
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3], s5: [0, 1, 2, 3], s6: [0, 1, 2, 3] },
  },
  build: p => [worked(p), notEven(p), finish(p), jo(p), own(p), fromAQuestion(p), alone(p)],
}

/** For the tests: the number sets. */
export const SIMPLIFYING_SETS = { S1, S2, S3, S4, S5, S6, S7 } as const
