import { ordinaryText, readDecimal, sfText, sup, timesTen } from '../../lib/skills/standardForm'
import type { NamedWrong, Params } from '../investigations/types'
import type { Opening, WorkedBlock, WorkedExample } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Standard form — the fourth worked-example stop (docs/audit/35, §4; design
// approved 2026-12-20).
//
// 42 Foundation marks over 29 coded parts, mostly 1 or 2 marks each: writing a
// number in standard form and back, with positive and negative powers, and
// multiplying or dividing in it with the answer in standard form. It had the
// highest wrong-answer rate on record of any borderline skill (64% of 45
// answers). Several coded parts take an answer in standard form, so the stop
// has a box for one (lib/skills/standardForm.ts): "□ × 10^□", compared exactly.
//
//   1. a worked example, narrated: a big number in standard form, first the
//      number from 1 up to 10, then how many times × 10;
//   2. a faded one, back to an ordinary number: the first step given;
//   3. worked examples of small numbers, narrated: a negative power each way;
//   4. Jo's slip, the power's sign left off for a small number;
//   5. worked examples of multiplying, narrated: 20 × 10⁹ is not standard form;
//   6. dividing: choose the first step, then type the answer;
//   7. a question on its own: a small number in standard form;
//   8. the same skill in words, a division, answered in standard form.
//
// The numbers are drawn per visit from hand-picked sets, and the tests walk
// every draw: every line true, and no number standing for two things. The
// design's own numbers had some (0.00045 = 4.5 × 10⁻⁴ has 4 as a figure and
// as the power; (8 × 10⁷) ÷ (2 × 10³) = 4 × 10⁴ the same), so the sets avoid
// them. Part 8 is not the design's Sun: see inContext.
// ─────────────────────────────────────────────────────────────────────────────

/** The first number from its figures: 34 → 3.4. Two figures, the second not 0. */
const first = (figures: number) => `${Math.floor(figures / 10)}.${figures % 10}`

/** A number in standard form as an ordinary number: ('3.4', 7) → 34 000 000. */
export const ordinary = (a: string, power: number) => ordinaryText(timesTen(readDecimal(a)!, power))

/** 10 to a power as an ordinary number: 4 → 10 000. */
const tenTo = (power: number) => ordinary('1', power)

/** 1st, 2nd, 3rd, 4th. */
const nth = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`

/** A product or quotient as the question writes it: (3 × 10⁴). */
const bracket = (a: number | string, power: number) => `(${sfText(String(a), power)})`

// ─── The number sets ─────────────────────────────────────────────────────────
//
// Hand-picked so that no two numbers that mean different things in one part
// are the same (the tests hold it): each figure of the first number, the
// power, the count of figures or places a slip would use, and every named
// wrong answer.

/** [figures, power]: a big number to write in standard form. Never a figure equal to the power or the count of figures. */
const S1 = [[34, 7], [49, 6], [83, 5], [27, 5]] as const

/**
 * [figures, power]: standard form back to an ordinary number. Neither figure is
 * the power or 1 either side of it, the places the slips move the point (the
 * design's 5.2 × 10⁴ had 520 000 "move the point 5 places" beside the 5 of 5.2).
 */
const S2 = [[62, 4], [71, 5], [68, 3], [82, 5]] as const

/**
 * [figures, power, number, power]: a small number into standard form, then a
 * single figure times a negative power back. Neither figure of the first is
 * its power, nor the zeros after its point, nor the places after it, which
 * the slips would count; nor is the second example's number or power.
 */
const S3 = [[61, 4, 7, 2], [71, 5, 8, 2], [98, 5, 7, 3], [96, 4, 8, 2]] as const

/** [figures, power]: Jo's small number. Neither figure is the power, nor one more than it. */
const S4 = [[93, 4], [72, 3], [18, 5], [67, 4]] as const

/**
 * [a, p, b, q, c, r, d, s]: (a × 10^p) × (b × 10^q) comes out in standard
 * form; (c × 10^r) × (d × 10^s) comes to a whole number of tens, so it must be
 * put right. No number in one example is a power in the other, the two
 * answers' powers differ, and no power is 10, the number being raised.
 */
const S5 = [[3, 4, 2, 7, 5, 8, 6, 4], [2, 7, 3, 4, 6, 4, 5, 9], [2, 4, 3, 8, 6, 9, 5, 4], [2, 8, 3, 4, 5, 4, 6, 9]] as const

/**
 * [a, p, b, q]: (a × 10^p) ÷ (b × 10^q). None of a, b, a ÷ b, p, q, p − q and
 * p + q the same (the design's (8 × 10⁷) ÷ (2 × 10³) = 4 × 10⁴ has 4 twice).
 */
const S6 = [[8, 9, 2, 3], [6, 9, 2, 5], [8, 9, 4, 6], [6, 9, 3, 4]] as const

/** [figures, power]: a small number on its own. Neither figure is the power or 1 either side of it, which the slips give. */
const S7 = [[37, 5], [26, 4], [59, 3], [19, 4]] as const

/**
 * The probe's distance, in tenths: 63 is 6.3 × 10⁹ km. A multiple of 3, so
 * the time is exact at light's 3 × 10⁵ km a second; and the time's first
 * number has neither 4, its power, nor 3 or 5, the speed's.
 */
const S8 = [63, 81, 66, 87] as const
const PROBE_POWER = 9

/** Wrong answers worth naming: each not the answer, and not named already. */
function named(answer: number, list: readonly NamedWrong<number>[]): NamedWrong<number>[] {
  return list.filter((w, k) => w.value !== answer && list.findIndex(o => o.value === w.value) === k)
}

// ─── The steps ───────────────────────────────────────────────────────────────

function worked(p: Params): WorkedBlock {
  const [m, n] = S1[p.s1]
  const a = first(m)
  const big = ordinary(a, n)
  const lead = Math.floor(m / 10)
  return {
    kind: 'solve',
    label: 'Worked example',
    // Said the way a teacher at the front of the class would say it, as the
    // other stops' first examples are, with the plan in one sentence. No
    // figures in the intro: the numbers are the question's.
    intro: 'To write a big number in standard form, find the number with a single figure before the point, then count '
      + 'how many times it is multiplied to get back to the big number. Read each step, then show the next.',
    start: `Write ${big} in standard form`,
    explained: true,
    steps: [
      {
        move: 'Standard form is a number that is at least 1 and less than 10, times a power of 10. Take the figures '
          + `of ${big} before the zeros on the end, ${m}, and put the point after the first one: ${a}. That is at `
          + 'least 1 and less than 10.',
        line: `The first number is ${a}`,
      },
      {
        move: `Now, how many times does ${a} have to be multiplied by 10 to get back to ${big}? Each × 10 moves the `
          + `point 1 place to the right, and it has to move from just after the ${lead} to the end of ${big}, past `
          + `${n} figures. So multiply by 10, ${n} times, which is × ${tenTo(n)}.`,
        line: `${big} = ${a} × ${tenTo(n)}`,
      },
      {
        move: `${tenTo(n)} is ${n} lots of 10 multiplied together, a 1 with ${n} zeros, and that is written as the `
          + `power 10${sup(n)}.`,
        line: `${big} = ${sfText(a, n)}`,
      },
    ],
    after: `So ${big} = ${sfText(a, n)}. The power is the number of places the point moves, ${n}. Counting the `
      + `figures of ${big} gives ${n + 1}, which is 1 too many: the first figure stays in front of the point.`,
  }
}

function finish(p: Params): WorkedBlock {
  const [m, n] = S2[p.s2]
  const a = first(m)
  const answer = Number(ordinary(a, n).replace(/\s/g, ''))
  return {
    kind: 'solve',
    label: 'Now finish one',
    // The way back, each the next natural step (the pilot's lesson): the power
    // as an ordinary number, then the multiplying.
    intro: 'Now the other way, from standard form back to an ordinary number. The first step is done for you: '
      + 'work out the next one.',
    start: `Write ${sfText(a, n)} as an ordinary number`,
    showMe: true,
    steps: [
      { move: `10${sup(n)} is ${n} lots of 10 multiplied together`, line: `${sfText(a, n)} = ${a} × ${tenTo(n)}` },
      {
        move: 'Multiply: each × 10 moves the point one place to the right',
        line: `${a} × ${tenTo(n)} = ${ordinary(a, n)}`,
        ask: {
          kind: 'type',
          before: `${a} × ${tenTo(n)} = `,
          answer,
          after: '',
          wrong: named(answer, [
            {
              // Not tagged: no misconception in data/misconceptions.ts is
              // "zeros put on the end of a decimal".
              value: Number(a),
              why: `${a} is what you get if you write the ${n} zeros on the end, as ${a}${'0'.repeat(n)}: zeros on `
                + `the end of a decimal change nothing. Multiplying by ${tenTo(n)} moves the point ${n} places to the right.`,
              misconception: '',
            },
            {
              value: Number(ordinary(a, n + 1).replace(/\s/g, '')),
              why: `${ordinary(a, n + 1)} is what you get if you write ${n} zeros after ${m}, or move the point ${n + 1} `
                + `places. × ${tenTo(n)} moves it ${n} places to the right.`,
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: Number(ordinary(a, n - 1).replace(/\s/g, '')),
              why: `${ordinary(a, n - 1)} is what you get if the point moves ${n - 1} places. ${tenTo(n)} has ${n} zeros, `
                + `so the point moves ${n} places.`,
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: Number(ordinary(a, -n)),
              why: `${ordinary(a, -n)} is what you get if you move the point to the left, which divides by ${tenTo(n)}. `
                + 'Multiplying makes the number bigger: the point moves to the right.',
              misconception: 'converted_with_the_wrong_factor',
            },
          ]),
        },
      },
    ],
    after: `So ${sfText(a, n)} = ${ordinary(a, n)}: the point moves ${n} places to the right.`,
  }
}

function small(p: Params): WorkedBlock {
  const [m, n, b, k] = S3[p.s3]
  const a = first(m)
  const tiny = ordinary(a, -n)
  const lead = Math.floor(m / 10)
  const back = ordinary(String(b), -k)
  // 7 → 0.7 → 0.07: the point moving a place at a time.
  const chain = [String(b), ...Array.from({ length: k }, (_, j) => ordinary(String(b), -(j + 1)))].join(' → ')
  return {
    kind: 'solve',
    label: 'Worked example: small numbers',
    // A new idea, so narrated like the first example, and the fading starts
    // again from it (lib/skills/workedExample.ts, fadingProblems). Each example
    // under its own heading.
    intro: 'A small number is written the same way, with one difference: its power has a minus sign, which means '
      + 'divide. An example of each way round: read each step, then show the next.',
    start: `Write ${tiny} in standard form`,
    explained: true,
    steps: [
      {
        move: 'The same plan as before. First, the number with a single figure before the point: the first figure '
          + `of ${tiny} that isn't 0 is ${lead}, so the number is ${a}.`,
        line: `The first number is ${a}`,
      },
      {
        move: `${tiny} is smaller than ${a}, so this time ${a} is divided by 10, not multiplied. The point moves `
          + `${n} places to the left, from just after the ${lead} to where it is in ${tiny}, so divide by 10, ${n} `
          + `times, which is ÷ ${tenTo(n)}.`,
        line: `${tiny} = ${a} ÷ ${tenTo(n)}`,
      },
      {
        move: `Dividing by 10, ${n} times, is written × 10${sup(-n)}: the minus in the power means divide. A number `
          + 'less than 1 always has a negative power.',
        line: `${tiny} = ${sfText(a, -n)}`,
      },
      {
        opens: `Write ${sfText(String(b), -k)} as an ordinary number`,
        move: `The other way round. The minus in the power means divide by 10, ${k} times, which is ÷ ${tenTo(k)}.`,
        line: `${sfText(String(b), -k)} = ${b} ÷ ${tenTo(k)}`,
      },
      {
        move: `Dividing by ${tenTo(k)} moves the point ${k} places to the left: ${chain}.`,
        line: `${b} ÷ ${tenTo(k)} = ${back}`,
      },
    ],
    after: `A check for a small number: in ${tiny} the ${lead} is in the ${nth(n)} place after the point, and the `
      + `power is −${n}. In ${back} the ${b} is in the ${nth(k)} place, and the power is −${k}.`,
  }
}

function jo(p: Params): WorkedBlock {
  const [m, n] = S4[p.s4]
  const a = first(m)
  const tiny = ordinary(a, -n)
  const lead = Math.floor(m / 10)
  return {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo was asked to write ${tiny} in standard form. Which is the first step that is wrong?`,
    start: `Write ${tiny} in standard form`,
    lines: [
      { move: 'The number with a single figure before the point', line: `The first number is ${a}` },
      { move: 'Count the places the point moves', line: `The point moves ${n} places` },
      { move: 'Write it in standard form', line: `${tiny} = ${sfText(a, n)}` },
    ],
    wrongAt: 2,
    notHere: [
      `${a} has a single figure, ${lead}, before the point, made from the figures ${m} of ${tiny}. That step is right.`,
      `From just after the ${lead} to where the point is in ${tiny}, the point moves ${n} places. That step is right.`,
      '',
    ],
    reason: {
      prompt: 'What went wrong in that step?',
      options: [
        `${tiny} is less than 1, so the power should be negative: ${sfText(a, n)} is ${ordinary(a, n)}, a big number`,
        `Jo should have moved the point ${n + 1} places`,
        `Jo should have written ${sfText(String(m), -(n + 1))}`,
      ],
      correct: 0,
      wrong: [
        '',
        `The point does move ${n} places, from just after the ${lead} to where it is in ${tiny}. The count is right: `
          + 'look at the power\'s sign.',
        `${sfText(String(m), -(n + 1))} isn't standard form: ${m} is more than 10. Jo's ${a} is the right first `
          + 'number, and the slip is in the power.',
      ],
      misconception: ['', '', 'answer_not_in_requested_form'],
    },
    fix: [
      `${tiny} is less than 1, so the point moves to the left from ${a}, and the power is negative: 10${sup(-n)}.`,
      `So ${tiny} = ${sfText(a, -n)}.`,
      `Check: ${a} ÷ ${tenTo(n)} = ${tiny}.`,
    ],
  }
}

function multiplying(p: Params): WorkedBlock {
  // s1 draws this set too, beside the big number of part 1.
  const [a, pa, b, pb, c, pc, d, pd] = S5[p.s1]
  const [first1, sum1] = [a * b, pa + pb]
  const [cd, sum2] = [c * d, pc + pd]
  const tens = cd / 10
  return {
    kind: 'solve',
    label: 'Worked example: multiplying',
    // A new idea, narrated, and the fading starts again from it.
    intro: 'To multiply numbers in standard form, multiply the first numbers, and add the powers. If the first '
      + 'number comes out too big, there is one more step. Read each step, then show the next.',
    start: `Work out ${bracket(a, pa)} × ${bracket(b, pb)}`,
    explained: true,
    steps: [
      {
        move: 'Numbers being multiplied can go in any order, so put the numbers together and the powers of 10 together.',
        line: `${bracket(a, pa)} × ${bracket(b, pb)} = ${a} × ${b} × 10${sup(pa)} × 10${sup(pb)}`,
      },
      {
        move: `${a} × ${b} = ${first1}. And 10${sup(pa)} × 10${sup(pb)} is ${pa} lots of 10 multiplied together, then `
          + `${pb} more: ${pa} + ${pb} = ${sum1} in all. So add the powers. ${first1} is at least 1 and less than 10, `
          + 'so the answer is in standard form.',
        line: `${a} × ${b} × 10${sup(pa)} × 10${sup(pb)} = ${sfText(String(first1), sum1)}`,
      },
      {
        opens: `Work out ${bracket(c, pc)} × ${bracket(d, pd)}`,
        move: `The same way: multiply the numbers, ${c} × ${d} = ${cd}, and add the powers, ${pc} + ${pd} = ${sum2}.`,
        line: `${bracket(c, pc)} × ${bracket(d, pd)} = ${sfText(String(cd), sum2)}`,
      },
      {
        move: `But ${cd} is not less than 10, so ${sfText(String(cd), sum2)} is not in standard form yet. ${cd} is `
          + `${tens} × 10.`,
        line: `${sfText(String(cd), sum2)} = ${tens} × 10 × 10${sup(sum2)}`,
      },
      {
        move: `10 × 10${sup(sum2)} is 1 more 10 multiplied in, so the power goes up by 1: 10${sup(sum2 + 1)}.`,
        line: `${tens} × 10 × 10${sup(sum2)} = ${sfText(String(tens), sum2 + 1)}`,
      },
    ],
    after: 'Multiply the numbers and add the powers. If the number comes to 10 or more, take a 10 out of it and add '
      + `1 to the power: ${sfText(String(cd), sum2)} = ${sfText(String(tens), sum2 + 1)}.`,
  }
}

function dividing(p: Params): WorkedBlock {
  // s2 draws this set too, beside part 2.
  const [a, pa, b, pb] = S6[p.s2]
  const k = a / b
  const answer = sfText(String(k), pa - pb)
  const q = `${bracket(a, pa)} ÷ ${bracket(b, pb)}`
  const split = `(${a} ÷ ${b}) × (10${sup(pa)} ÷ 10${sup(pb)})`
  return {
    kind: 'solve',
    label: 'Your turn',
    // Dividing is new, so a choice to help with the first step, as the time
    // stop's film has (review, 2026-12-19); the rule is in the intro, with no
    // figures in it.
    intro: 'Dividing works the same way round: divide the first numbers, and take away the powers. Choose the first '
      + 'step, then type the answer.',
    start: `Work out ${q}. Give your answer in standard form.`,
    showMe: true,
    steps: [
      {
        move: 'Divide the numbers, and divide the powers of 10',
        line: `${q} = ${split}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${q} = (${a} ÷ ${b}) × (10${sup(pa)} × 10${sup(pb)})`,
              why: `(${a} ÷ ${b}) × (10${sup(pa)} × 10${sup(pb)}) multiplies the powers of 10, but the question divides `
                + `by all of ${sfText(String(b), pb)}: the 10${sup(pb)} is divided too.`,
              misconception: '',
            },
            {
              line: `${q} = (${a} × ${b}) × (10${sup(pa)} ÷ 10${sup(pb)})`,
              why: `(${a} × ${b}) × (10${sup(pa)} ÷ 10${sup(pb)}) multiplies ${a} by ${b}, but the question divides by `
                + `all of ${sfText(String(b), pb)}: the ${b} is divided too.`,
              misconception: '',
            },
          ],
        },
      },
      {
        move: 'Divide the numbers, and take the second power away from the first',
        line: `${split} = ${answer}`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: `${split} = `,
          answer,
          after: '',
          wrong: [
            {
              value: sfText(String(k), pa + pb),
              why: `${sfText(String(k), pa + pb)} is what you get if you add the powers. Adding is for multiplying: `
                + 'dividing takes them away.',
              misconception: 'added_instead_of_operating',
            },
            {
              value: sfText(String(k), pb - pa),
              why: `${sfText(String(k), pb - pa)} is what you get if you take the powers away the wrong way round, `
                + `${pb} − ${pa}. Take the power you divide by away from the first.`,
              misconception: 'sign_error',
            },
          ],
        },
      },
    ],
    after: `${a} ÷ ${b} = ${k}, and ${pa} − ${pb} = ${pa - pb}, so the answer is ${answer}.`,
  }
}

function onYourOwn(p: Params): WorkedBlock {
  // s3 draws this set too, beside the small numbers of part 3: four
  // parameters walk in 256 draws.
  const [m, n] = S7[p.s3]
  const a = first(m)
  const tiny = ordinary(a, -n)
  const [lead, last] = [Math.floor(m / 10), m % 10]
  const answer = sfText(a, -n)
  return {
    kind: 'solve',
    label: 'On your own',
    intro: 'Just the question this time. Work it out, on paper if it helps, and type the answer.',
    start: `Write ${tiny} in standard form`,
    showMe: true,
    steps: [
      {
        // The method without its numbers: any wrong answer nobody named is
        // answered with the move, so the working would give the answer away.
        move: 'Find the number with a single figure before the point, then count the places the point moves. A '
          + 'number less than one has a negative power',
        line: `${tiny} = ${answer}`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: `${tiny} = `,
          answer,
          after: '',
          wrong: [
            {
              value: sfText(a, n),
              why: `${sfText(a, n)} is what you get if you leave the minus off the power: ${sfText(a, n)} is `
                + `${ordinary(a, n)}, a big number. ${tiny} is less than 1, so its power is negative.`,
              misconception: 'sign_error',
            },
            {
              value: sfText(a, -(n - 1)),
              why: `${sfText(a, -(n - 1))} is what you get if you count the zeros after the point. Count the places `
                + `the point moves instead, from where it is in ${tiny} to just after the ${lead}.`,
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: sfText(a, -(n + 1)),
              why: `${sfText(a, -(n + 1))} is what you get if you count every figure after the point, the ${last} as `
                + `well. The point only moves to just after the ${lead}.`,
              misconception: 'converted_with_the_wrong_factor',
            },
          ],
        },
      },
    ],
    after: `The first figure that isn't 0 is ${lead}, so the number is ${a}. The point moves ${n} places to get `
      + `there, and ${tiny} is less than 1, so ${tiny} = ${answer}.`,
  }
}

function inContext(p: Params): WorkedBlock {
  // s4 draws this set too, beside Jo's.
  //
  // Not the design's Sun at 1.5 × 10⁸ km. Light's 3 × 10⁵ km a second is
  // fixed, and from the Sun the powers come to 8 − 5 = 3, the 3 of the speed
  // again, in any units; and its answer, 500 seconds, needs 0.5 × 10³ put
  // right downwards, which nothing here teaches. A probe's distance can be
  // drawn, at a power of 9: billions of km, the outer planets.
  const d = S8[p.s4]
  const dist = first(d)
  const k = first(d / 3)
  const pk = PROBE_POWER - 5
  const answer = sfText(k, pk)
  // The distance's number times the speed's, 6.3 × 3 = 18.9: a slip, so not in standard form.
  const times3 = ordinary(String(d * 3), -1)
  return {
    kind: 'solve',
    label: 'In context',
    intro: 'Now a question in words, as the paper asks it: the same dividing, put into context. Work it out, and '
      + 'type the answer.',
    start: `A space probe is ${sfText(dist, PROBE_POWER)} km from Earth. Its messages travel at the speed of light, `
      + `${sfText('3', 5)} km a second. How many seconds does a message take to reach Earth? Give your answer in standard form.`,
    showMe: true,
    steps: [
      {
        // The method without its numbers, as the question on its own has.
        move: 'The time is the distance divided by the speed: divide the numbers, and take away the powers',
        line: `Time = ${answer} seconds`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: 'Time = ',
          answer,
          after: ' seconds',
          wrong: [
            {
              value: sfText(k, PROBE_POWER + 5),
              why: `${sfText(k, PROBE_POWER + 5)} is what you get if you add the powers. Dividing takes them away.`,
              misconception: 'added_instead_of_operating',
            },
            {
              value: sfText(k, -pk),
              why: `${sfText(k, -pk)} is what you get if you take the powers away the wrong way round. Take the `
                + 'speed\'s power away from the distance\'s.',
              misconception: 'sign_error',
            },
            {
              value: sfText(times3, PROBE_POWER + 5),
              why: `${sfText(times3, PROBE_POWER + 5)} is what you get if you multiply the distance by the speed. `
                + 'The time is the distance divided by the speed.',
              misconception: 'multiplied_instead_of_divided',
            },
          ],
        },
      },
    ],
    after: `The time is the distance ÷ the speed: ${dist} ÷ 3 = ${k}, and ${PROBE_POWER} − 5 = ${pk}, so it is `
      + `${answer} seconds.`,
  }
}

// ─── What standard form is for ───────────────────────────────────────────────

// Before any method: real numbers too big or too small to read at a glance,
// each written out and then in standard form, then what the power means and
// why anyone writes numbers this way (review, 2026-12-21). Rough sizes, said as
// "about". Each row is one first number and one power, so the two columns
// can't disagree; none is a part's drawn number.
const SIZES: readonly [thing: string, first: string, power: number, unit: string][] = [
  ['From Earth to the Sun', '1.5', 8, ' km'],
  ['People in the world', '8', 9, ''],
  ['Width of a human hair', '7', -5, ' m'],
  ['Length of a bacterium', '2', -6, ' m'],
]

const opening: Opening = {
  heading: 'What standard form is for',
  parts: [
    {
      text: 'Some numbers are too big or too small to read at a glance. Here are a few, roughly, written out and '
        + 'then in standard form:',
    },
    {
      table: {
        head: ['', 'Written out', 'In standard form'],
        rows: SIZES.map(([thing, a, n, unit]) => [thing, `${ordinary(a, n)}${unit}`, `${sfText(a, n)}${unit}`]),
      },
    },
    {
      text: 'In standard form a number is written as a number that is at least 1 and less than 10, times a power '
        + `of 10. The power counts the places the point moves. 10${sup(8)} is ${ordinary('1', 8)}, a 1 with 8 zeros, `
        + `so ${sfText('1.5', 8)} is 1.5 with the point moved 8 places to the right. A number less than 1 has a `
        + `negative power, and the point moves to the left: ${sfText('2', -6)} is 2 with the point moved 6 places `
        + 'to the left.',
    },
    {
      text: 'That makes these numbers quicker to read and harder to get wrong: there are no zeros to count, and the '
        + 'power shows the size straight away. Compare numbers in standard form by their powers: the bigger power '
        + 'is the bigger number, whatever comes in front. It is how scientists write very big and very small numbers, '
        + 'and how a calculator shows an answer too big or too small for its screen.',
    },
  ],
}

// ─── The worked example ──────────────────────────────────────────────────────

export const standardFormWorkedExample: WorkedExample = {
  skillId: 'standard_form',
  title: 'Standard Form',
  lead: 'Standard form writes very big and very small numbers as a number from 1 up to 10 times a power of 10, '
    + 'like 3.4 × 10⁷. It turns up on the Foundation papers, often for 1 or 2 marks: writing a number in standard '
    + 'form and back, and multiplying or dividing in it.',
  invite: 'you see how to write big and small numbers in standard form and back, then multiply and divide in it, '
    + 'doing more of it yourself each time, until the last one is all yours.',
  underConstruction: 'This page is new and still being reviewed, so it may change.',
  opening,
  // Four draws, each read by two parts (s1: parts 1 and 5; s2: 2 and 6; s3: 3
  // and 7; s4: 4 and 8), so every draw can be walked: 256 of them.
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3] },
  },
  build: p => [
    worked(p), finish(p), small(p), jo(p),
    multiplying(p), dividing(p), onYourOwn(p), inContext(p),
  ],
}

/** For the tests: the number sets, so every one can be checked for coincidences. */
export const STANDARD_FORM_SETS = { S1, S2, S3, S4, S5, S6, S7, S8, PROBE_POWER } as const
