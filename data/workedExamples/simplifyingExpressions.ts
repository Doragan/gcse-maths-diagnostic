import type { Params } from '../investigations/types'
import type { WorkedBlock, WorkedExample } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Simplifying expressions — the second worked-example stop (docs/audit/35, §4).
//
// 53 coded Foundation parts tag this skill, and 36 of them are a 1–2 mark
// answer of one expression: two families of like terms, often with mixed
// signs, or terms multiplied. So the stop teaches both, one after the other
// (design approved 2026-12-16):
//
//   1. a worked example, narrated: collect like terms, and why it stops there;
//   2. a faded one: a minus in front of a term means it is taken away;
//   3. two worked examples, narrated: multiplying terms, letters and all;
//   4. adding and multiplying the same two terms side by side;
//   5. Jo's 3a + 2b = 5ab, checked with numbers;
//   6. one that is all the student's, multiplying and adding together, with
//      choices to help (added in review, 2026-12-18);
//   7. a question on its own, in the page's own "Simplify …" style;
//   8. the same in words: a rectangle's perimeter (7 and 8 split in review,
//      2026-12-18, so the worded question is not the first of its kind).
//
// Answers are typed as expressions and marked by the bank's own grader in
// their simplest form (lib/skills/typedExpression.ts), so `12ba` is right and
// `5qp` is answered as `5pq` is. The letters are p, q, x and y, never a: the page
// sets them in italic wherever they stand alone, and a is a word too.
//
// The numbers are drawn per visit, and the tests walk every draw: every line
// true, and no number standing for two things in a step (never 2x + 2x beside
// 2x × 2x, where both give 4).
// ─────────────────────────────────────────────────────────────────────────────

/** A term as algebra writes it: 1a is a, and the number goes first. */
export function term(c: number, letters: string): string {
  return c === 1 ? letters : `${c}${letters}`
}

/**
 * Terms written out with their signs: [[5, 'p'], [-1, 'q']] → 5p − q. A real
 * minus sign, as the page writes every one.
 */
export function expr(terms: readonly (readonly [number, string])[]): string {
  return terms.map(([c, v], k) => {
    const t = term(Math.abs(c), v)
    if (k === 0) return c < 0 ? `−${t}` : t
    return c < 0 ? ` − ${t}` : ` + ${t}`
  }).join('')
}

/** How many of a letter, said: 1 a, 5 a's. */
const many = (n: number, letter: string) => (n === 1 ? `1 ${letter}` : `${n} ${letter}'s`)

// ─── The number sets ─────────────────────────────────────────────────────────
//
// Hand-picked so that no two numbers that mean different things in one step
// are the same (the tests hold it), and every answer is two terms.

/** [a, b, c, d]: ap + bq + cp − dq. */
const S1 = [[5, 3, 4, 1], [3, 6, 4, 1], [2, 5, 6, 1], [3, 6, 5, 2]] as const

/** [a, b, c, d]: ax − by − cx + dy, with a > c and d > b. */
const S2 = [[6, 3, 4, 8], [7, 2, 3, 8], [8, 3, 2, 7], [9, 5, 3, 7]] as const

/** [[a, b], [c, d]]: ap × bq, then cx × dx. */
const S3 = [[[3, 4], [2, 5]], [[2, 7], [3, 4]], [[5, 3], [4, 2]], [[4, 5], [3, 2]]] as const

/** [a, b]: ax + bx beside ax × bx. Never equal: 2x + 2x and 2x × 2x both give 4. */
const S4 = [[3, 2], [4, 3], [5, 2], [2, 4]] as const

/**
 * [a, b, c, d, u, v]: Jo simplifies ap + bq + cp − dq, and the fix checks it
 * with p = u and q = v — values that are none of the numbers in Jo's last step, and make the
 * two terms different numbers (p = 2, q = 3 make 3p and 2q both 6). Not the
 * design's 2a + 5b + a − 3b: its 3a + 2b = 5ab reuses 2, 3 and 5 from the
 * question, so every number in it meant two things.
 */
const S5 = [[1, 7, 3, 5, 3, 5], [2, 9, 1, 4, 2, 4], [1, 9, 4, 3, 3, 2], [5, 7, 1, 3, 2, 5]] as const

/**
 * [a, b, c, d]: ax × bx + cx² − dx, which is (ab + c)x² − dx. Brute-forced so that
 * none of a, b, c, d, ab, ab + c, a + b, ab + c − d, ab − d, b − d and
 * a(b − d) + c — the right steps and the named wrong ones — is another.
 */
const S6 = [[2, 7, 5, 3], [3, 6, 5, 4], [2, 8, 4, 3], [4, 5, 6, 3]] as const

/**
 * [length, width]: a rectangle's sides, lx and wy. Neither 2: a width of 2y
 * makes the area's number (5 × 2) the perimeter's (2 × 5).
 */
const S7 = [[5, 3], [4, 3], [7, 4], [6, 5]] as const

/**
 * [a, b, c, d]: ax − by + cx − dy, which is (a + c)x − (b + d)y. Brute-forced so
 * that none of a, b, c, d, a + c, b + d, b − d and (a + c) − (b + d) — the answer's
 * numbers and the named wrong ones — is another.
 */
const S8 = [[4, 7, 8, 2], [5, 6, 8, 4], [9, 5, 4, 2], [6, 5, 9, 2]] as const

// ─── The steps ───────────────────────────────────────────────────────────────

function worked(p: Params): WorkedBlock {
  const [a1, b1, a2, b2] = S1[p.s1]
  const A = a1 + a2
  const B = b1 - b2
  const start = expr([[a1, 'p'], [b1, 'q'], [a2, 'p'], [-b2, 'q']])
  return {
    kind: 'solve',
    label: 'Worked example',
    // Said the way a teacher at the front of the class would say it, as the
    // pilot's first example is (review, 2026-12-16), and the words named the
    // first time they are met: like terms, the number in front (coefficient).
    intro: 'Terms with the same letter are *like terms*, and like terms can be added together into a single '
      + 'term. The plan: collect the p terms, then the q terms. Read each step, then show the next.',
    start: `Simplify ${start}`,
    explained: true,
    steps: [
      {
        move: `${term(a1, 'p')} and ${term(a2, 'p')} are like terms: both are a number of p's. Add the `
          + `numbers in front (the coefficients): ${many(a1, 'p')} and ${a2} more make ${many(A, 'p')}.`,
        line: `${term(a1, 'p')} + ${term(a2, 'p')} = ${term(A, 'p')}`,
      },
      {
        move: `${term(b1, 'q')} and ${term(b2, 'q')} are like terms too. A minus in front of a term means `
          + `it is taken away, so ${many(b2, 'q')} ${b2 === 1 ? 'is' : 'are'} taken away: `
          + `${many(b1, 'q')} take away ${b2} leaves ${many(B, 'q')}.`,
        line: `${term(b1, 'q')} − ${term(b2, 'q')} = ${term(B, 'q')}`,
      },
      {
        move: `Write them together. ${term(A, 'p')} and ${term(B, 'q')} are not like terms: p and q `
          + 'stand for different numbers, so they can\'t be added into a single term. This is as simple as it gets.',
        line: `${start} = ${term(A, 'p')} + ${term(B, 'q')}`,
      },
    ],
    after: 'That is collecting like terms: find the terms with the same letter, and add their numbers, '
      + 'each with the sign in front of it.',
  }
}

function finish(p: Params): WorkedBlock {
  const [a1, b1, a2, b2] = S2[p.s2]
  const X = a1 - a2
  const Y = b2 - b1
  const start = expr([[a1, 'x'], [-b1, 'y'], [-a2, 'x'], [b2, 'y']])
  const answer = `${term(X, 'x')} + ${term(Y, 'y')}`
  return {
    kind: 'solve',
    label: 'Now finish one',
    // The same three steps as the worked example, the last two the student's:
    // the y terms, then the answer (lesson from the pilot: the next natural
    // step, not a jump to the answer).
    // Not "the sign belongs to the term": said of a negative number, that is
    // not how anyone talks (review, 2026-12-18). A minus means taken away.
    intro: 'A minus in front of a term means that term is taken away, so when the terms are collected, each '
      + 'one keeps the sign in front of it. The x terms are done for you: collect the y terms, then write the answer.',
    start: `Simplify ${start}`,
    showMe: true,
    steps: [
      {
        move: `The x terms: ${a1}x and −${a2}x. The minus means the ${a2}x is taken away`,
        line: `${a1}x − ${a2}x = ${term(X, 'x')}`,
      },
      {
        move: `The y terms, each with the sign in front of it: −${b1}y and +${b2}y`,
        line: `−${b1}y + ${b2}y = ${term(Y, 'y')}`,
        ask: {
          kind: 'type',
          expression: true,
          before: `−${b1}y + ${b2}y = `,
          answer: term(Y, 'y'),
          after: '',
          wrong: [
            {
              value: `${b1 + b2}y`,
              why: `${b1 + b2}y adds ${b1}y and ${b2}y, but there is a minus in front of the ${b1}y: `
                + `${b1} y's are taken away, not added.`,
              misconception: 'sign_error',
            },
            {
              value: `−${b1 + b2}y`,
              why: `−${b1 + b2}y takes both away. Only the ${b1}y has a minus in front of it: the ${b2}y is added.`,
              misconception: 'sign_error',
            },
            {
              value: `−${term(Y, 'y')}`,
              why: `−${term(Y, 'y')} has the sign the wrong way round: more y's are added than are taken away, `
                + 'so what is left is added too.',
              misconception: 'sign_error',
            },
            {
              value: `${term(Y, 'y')}²`,
              why: `${term(Y, 'y')}² has a square in it, but adding y's only counts how many there are. It `
                + 'never makes y².',
              misconception: 'power_confused_with_multiply',
            },
          ],
        },
      },
      {
        move: 'Write the x terms and the y terms together',
        line: `${start} = ${answer}`,
        ask: {
          kind: 'type',
          expression: true,
          before: `${start} = `,
          answer,
          after: '',
          wrong: [
            {
              value: `${a1 + a2}x + ${term(Y, 'y')}`,
              why: `${a1 + a2}x + ${term(Y, 'y')} adds the ${a2}x, but there is a minus in front of it: the `
                + `${a2}x is taken away.`,
              misconception: 'sign_error',
            },
            {
              value: `${term(X, 'x')} + ${b1 + b2}y`,
              why: `${term(X, 'x')} + ${b1 + b2}y adds the ${b1}y, but there is a minus in front of it: the `
                + `${b1}y is taken away.`,
              misconception: 'sign_error',
            },
            {
              value: `${term(X, 'x')} − ${term(Y, 'y')}`,
              why: `${term(X, 'x')} − ${term(Y, 'y')} has the y terms' sign the wrong way round: more y's are `
                + 'added than are taken away.',
              misconception: 'sign_error',
            },
            {
              value: `${X + Y}xy`,
              why: `${X + Y}xy puts the x terms and the y terms into a single term. x and y stand for different `
                + 'numbers, so they are not like terms: they stay as separate terms.',
              misconception: 'combined_unlike_terms',
            },
          ],
        },
      },
    ],
    after: `So ${start} = ${answer}.`,
  }
}

function multiplying(p: Params): WorkedBlock {
  const [[a, b], [c, d]] = S3[p.s3]
  return {
    kind: 'solve',
    label: 'Worked example: multiplying',
    // A new idea, so narrated like the first example, and the fading starts
    // again from it (lib/skills/workedExample.ts, fadingProblems).
    intro: 'Multiplying terms works differently from adding them. The plan: multiply the numbers, then '
      + 'multiply the letters. First an example with different letters, then one with the same letter: read each step, '
      + 'then show the next.',
    // Each example its own question, under its own heading (review, 2026-12-18).
    start: `Simplify ${a}p × ${b}q`,
    explained: true,
    steps: [
      {
        move: `${a}p means ${a} × p, and ${b}q means ${b} × q. Everything here is multiplied, and `
          + 'multiplying can be done in any order, so put the numbers together and the letters together.',
        line: `${a}p × ${b}q = ${a} × ${b} × p × q`,
      },
      {
        move: `Numbers times numbers: ${a} × ${b} = ${a * b}. Letters times letters: p × q is written pq, `
          + 'with the number in front.',
        line: `${a}p × ${b}q = ${a * b}pq`,
      },
      {
        opens: `Simplify ${c}x × ${d}x`,
        move: 'The same method. This time both letters are x.',
        line: `${c}x × ${d}x = ${c} × ${d} × x × x`,
      },
      {
        move: `${c} × ${d} = ${c * d}, and x × x is x squared, written x². So the answer has x², not x: `
          + 'the x is multiplied by itself.',
        line: `${c}x × ${d}x = ${c * d}x²`,
      },
    ],
    after: 'Multiplying terms: numbers times numbers, letters times letters. A letter multiplied by itself is '
      + 'squared. And where there is multiplying and adding together, multiply first, as with numbers.',
  }
}

function sideBySide(p: Params): WorkedBlock {
  const [a, b] = S4[p.s4]
  const sum = `${a + b}x`
  const product = `${a * b}x²`
  return {
    kind: 'compare',
    label: 'Side by side',
    intro: 'Adding and multiplying the same terms look alike, and give different answers. Read both, '
      + 'then answer.',
    start: `${a}x + ${b}x and ${a}x × ${b}x`,
    methods: [
      { name: 'Adding', lines: [{ line: `${a}x + ${b}x`, move: `${a} x's and ${b} more x's` }] },
      { name: 'Multiplying', lines: [{ line: `${a}x × ${b}x`, move: `${a} × x × ${b} × x` }] },
    ],
    question: {
      prompt: `Which one is ${product}?`,
      options: [`${a}x × ${b}x`, `${a}x + ${b}x`, 'Both of them', 'Neither of them'],
      correct: 0,
      wrong: [
        '',
        `${a}x + ${b}x is ${a} x's and ${b} more x's: ${sum}. Adding x's counts them, so x + x + x is 3x, `
          + 'never x³. It takes multiplying to make x × x.',
        `They can't both be ${product}: ${a} x's and ${b} more x's make ${sum}, with no x² in it.`,
        `${a}x × ${b}x is ${a} × ${b} × x × x, and x × x is x², not 2x. So it is ${product}.`,
      ],
      misconception: ['', 'power_confused_with_multiply', 'power_confused_with_multiply', 'power_confused_with_multiply'],
    },
    explain: [
      `${a}x + ${b}x = ${sum}: ${a} x's and ${b} more x's.`,
      `${a}x × ${b}x = ${a} × ${b} × x × x = ${product}.`,
      'Adding like terms adds the numbers in front, and the letter stays as it is. Multiplying multiplies '
        + 'the letters too, and x × x = x².',
    ],
  }
}

function jo(p: Params): WorkedBlock {
  const [a1, b1, a2, b2, va, vb] = S5[p.s5]
  const A = a1 + a2
  const B = b1 - b2
  const start = expr([[a1, 'p'], [b1, 'q'], [a2, 'p'], [-b2, 'q']])
  return {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo was asked to simplify ${start}. Which is the first step that is wrong?`,
    start: `Simplify ${start}`,
    lines: [
      { move: 'Collect the p terms', line: `${term(a1, 'p')} + ${term(a2, 'p')} = ${A}p` },
      { move: 'Collect the q terms', line: `${b1}q − ${b2}q = ${term(B, 'q')}` },
      { move: 'Put them together', line: `${A}p + ${term(B, 'q')} = ${A + B}pq` },
    ],
    wrongAt: 2,
    notHere: [
      `${term(a1, 'p')} + ${term(a2, 'p')} is ${A}p: ${many(a1, 'p')} and ${a2} more. That step is right.`,
      `${b1}q − ${b2}q is ${term(B, 'q')}: ${many(b2, 'q')} taken away from ${b1}. That step is right.`,
      '',
    ],
    reason: {
      prompt: 'What went wrong in that step?',
      options: [
        `${A}p and ${term(B, 'q')} are not like terms, so they can't be added into a single term`,
        `Jo should have multiplied the numbers: ${A * B}pq`,
        `Jo should have written the letters the other way round: ${A + B}qp`,
      ],
      correct: 0,
      wrong: [
        '',
        `${A * B}pq is ${A}p × ${term(B, 'q')}, a different expression. The question adds the terms, and `
          + 'unlike terms can\'t be put into a single term by adding or by multiplying.',
        `${A + B}qp is the same as ${A + B}pq, because p × q = q × p. The order of the letters isn't what went wrong.`,
      ],
      misconception: ['', 'combined_unlike_terms', 'combined_unlike_terms'],
    },
    fix: [
      `${A}p and ${term(B, 'q')} are not like terms, so they stay as separate terms: the answer is ${A}p + ${term(B, 'q')}.`,
      `Check with numbers, p = ${va} and q = ${vb}: ${A}p + ${term(B, 'q')} = ${A * va} + ${B * vb} = ${A * va + B * vb}, `
        + `but ${A + B}pq = ${A + B} × ${va} × ${vb} = ${(A + B) * va * vb}. Different numbers, so Jo's step isn't true.`,
    ],
  }
}

function own(p: Params): WorkedBlock {
  // Multiplying and adding in one expression (review, 2026-12-18): the
  // student multiplies first, then collects, and stops at unlike terms.
  const [a, b, c, d] = S6[p.s6]
  const AB = a * b
  const P = AB + c
  const product = `${a}x × ${b}x`
  const start = `${product} + ${c}x² − ${term(d, 'x')}`
  const answer = `${P}x² − ${term(d, 'x')}`
  return {
    kind: 'solve',
    label: 'Your turn',
    intro: 'All of it this time, with multiplying and adding together: choose the first step, then type the answer.',
    start: `Simplify ${start}`,
    showMe: true,
    steps: [
      {
        move: 'Multiply first, as with numbers',
        line: `${product} = ${AB}x²`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${product} = ${a + b}x²`,
              why: `${a + b}x² adds ${a} and ${b}, but the terms are multiplied: multiply the numbers, then the letters.`,
              misconception: 'added_instead_of_operating',
            },
            {
              line: `${product} = ${AB}x`,
              why: `${AB}x multiplies the numbers but leaves a single x. There is an x in each term, and x × x is x².`,
              misconception: 'power_confused_with_multiply',
            },
            {
              line: `${b}x − ${term(d, 'x')} = ${b - d}x`,
              why: `${b - d}x takes ${term(d, 'x')} from ${b}x, but the ${b}x is part of ${product}. Multiply first, `
                + 'then add and take away, as with numbers.',
              misconception: 'steps_in_wrong_order',
            },
          ],
        },
      },
      {
        move: `Then collect the x² terms, ${AB}x² and ${c}x². The x term is not like them, so it keeps its sign`,
        line: `${start} = ${answer}`,
        ask: {
          kind: 'type',
          expression: true,
          before: `${start} = `,
          answer,
          after: '',
          wrong: [
            {
              value: `${P}x² + ${term(d, 'x')}`,
              why: `${P}x² + ${term(d, 'x')} adds the ${term(d, 'x')} on the end, but there is a minus in front of it: `
                + 'it is taken away.',
              misconception: 'sign_error',
            },
            {
              value: `${P - d}x²`,
              why: `${P - d}x² takes the x term from the x² terms, but they are not like terms: x² is x × x, a `
                + 'different number from x. They stay as separate terms.',
              misconception: 'combined_unlike_terms',
            },
            {
              value: `${P}x⁴ − ${term(d, 'x')}`,
              why: `${P}x⁴ − ${term(d, 'x')} adds the powers of the x² terms. Adding like terms adds the numbers `
                + 'in front, and the x² stays as it is.',
              misconception: 'power_confused_with_multiply',
            },
            {
              value: `${c}x² + ${AB - d}x`,
              why: `${c}x² + ${AB - d}x reads ${product} as ${AB}x, but there is an x in each term, and x × x is x².`,
              misconception: 'power_confused_with_multiply',
            },
            {
              value: `${a * (b - d) + c}x²`,
              why: `${a * (b - d) + c}x² takes ${term(d, 'x')} from ${b}x first, but the ${b}x is part of `
                + `${product}. Multiply first, then add and take away, as with numbers.`,
              misconception: 'steps_in_wrong_order',
            },
          ],
        },
      },
    ],
    after: `So ${start} = ${AB}x² + ${c}x² − ${term(d, 'x')} = ${answer}. The x² terms and the x term are not like `
      + 'terms, so that is as simple as it gets.',
  }
}

function bare(p: Params): WorkedBlock {
  // The page's own "Simplify …" style, unscaffolded, before the rectangle asks
  // the same in words: a worded question nothing on the page had looked like
  // came out of nowhere (review, 2026-12-18). s4 draws this set too, as s3 does
  // the rectangle's: a new parameter would make the draws too many to walk.
  const [a, b, c, d] = S8[p.s4]
  const X = a + c
  const Y = b + d
  const start = expr([[a, 'x'], [-b, 'y'], [c, 'x'], [-d, 'y']])
  const answer = `${X}x − ${Y}y`
  return {
    kind: 'solve',
    label: 'On your own',
    intro: 'Just the question this time. Work it out, on paper if it helps, and type the answer.',
    start: `Simplify ${start}`,
    showMe: true,
    steps: [
      {
        // The method without its numbers, as the rectangle's is.
        move: 'Collect the x terms, then the y terms, each with the sign in front of it',
        line: `${start} = ${answer}`,
        ask: {
          kind: 'type',
          expression: true,
          before: `${start} = `,
          answer,
          after: '',
          wrong: [
            {
              value: `${X}x + ${Y}y`,
              why: `${X}x + ${Y}y adds the y terms, but there is a minus in front of each of them: both are taken away.`,
              misconception: 'sign_error',
            },
            {
              value: `${X}x − ${b - d}y`,
              why: `${X}x − ${b - d}y takes ${term(d, 'y')} from ${b}y, but there is a minus in front of the `
                + `${term(d, 'y')} too: it is taken away as well, not given back.`,
              misconception: 'sign_error',
            },
            {
              value: `${X - Y}xy`,
              why: `${X - Y}xy puts the x terms and the y terms into a single term. x and y stand for different `
                + 'numbers, so they are not like terms: they stay as separate terms.',
              misconception: 'combined_unlike_terms',
            },
          ],
        },
      },
    ],
    after: `So ${start} = ${answer}. The x terms and the y terms are not like terms, so that is as simple as it gets.`,
  }
}

function alone(p: Params): WorkedBlock {
  // s3 draws this set too: a seventh parameter would make 16,384 draws, too
  // many to walk (the pilot's note). Each block reads only its own set.
  const [l, w] = S7[p.s3]
  const answer = `${2 * l}x + ${2 * w}y`
  return {
    kind: 'solve',
    label: 'In context',
    intro: 'Now a question in words, as the paper sometimes asks it: the same skill, put into context. Work it '
      + 'out, and type the answer.',
    start: `A rectangle is ${l}x long and ${w}y wide. Write an expression for its perimeter, as simply as you can.`,
    showMe: true,
    steps: [
      {
        // The method without its numbers: any wrong answer nobody named is
        // answered with the move, so the working would give the answer away.
        move: 'Add all the sides of the rectangle, then collect the like terms',
        line: `Perimeter = ${answer}`,
        ask: {
          kind: 'type',
          expression: true,
          before: 'Perimeter = ',
          answer,
          after: '',
          wrong: [
            {
              value: `${l + w}xy`,
              why: `${l + w}xy puts ${l}x and ${w}y into a single term, but x and y are not like terms. And that is only `
                + 'half the way round the rectangle.',
              misconception: 'combined_unlike_terms',
            },
            {
              value: `${2 * (l + w)}xy`,
              why: `${2 * (l + w)}xy puts all the sides into a single term, but the x terms and the y terms are not `
                + 'like terms: they stay separate.',
              misconception: 'combined_unlike_terms',
            },
            {
              value: `${l * w}xy`,
              why: `${l * w}xy is ${l}x × ${w}y: the area, the space inside. The perimeter is the distance round `
                + 'the edge, all the sides added.',
              misconception: 'answered_a_different_quantity',
            },
            {
              value: `${l}x + ${w}y`,
              why: `${l}x + ${w}y is only half the way round. Add all the sides of the rectangle.`,
              misconception: 'omitted_a_final_step',
            },
            {
              value: `${2 * l}x² + ${2 * w}y²`,
              why: `${2 * l}x² + ${2 * w}y² has squares in it, but adding x's only counts them. It never makes x².`,
              misconception: 'power_confused_with_multiply',
            },
          ],
        },
      },
    ],
    after: `Perimeter = ${l}x + ${w}y + ${l}x + ${w}y = ${answer}. The x terms and the y terms are not like `
      + 'terms, so that is as simple as it gets.',
  }
}

// ─── The worked example ──────────────────────────────────────────────────────

export const simplifyingExpressionsWorkedExample: WorkedExample = {
  skillId: 'simplifying_expressions',
  title: 'Simplifying Expressions',
  lead: 'Simplifying an expression means writing it with as few terms as it can have: like terms '
    + 'collected, and terms multiplied written as one. It is on almost every paper, often as the first '
    + 'question on algebra.',
  invite: 'you see how like terms are collected and how terms are multiplied, then do more of it yourself '
    + 'each time, until the last one is all yours.',
  underConstruction: 'This page is new and still being reviewed, so it may change.',
  letters: 'pqxy',
  parameters: {
    values: {
      s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3], s5: [0, 1, 2, 3],
      s6: [0, 1, 2, 3],
    },
  },
  build: p => [worked(p), finish(p), multiplying(p), sideBySide(p), jo(p), own(p), bare(p), alone(p)],
}

/** For the tests: the number sets, so every one can be checked for coincidences. */
export const SIMPLIFYING_SETS = { S1, S2, S3, S4, S5, S6, S7, S8 } as const
