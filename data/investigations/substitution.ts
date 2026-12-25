import type { Block, Investigation, NamedWrong, Params, Stage } from './types'
import { fmt, type Op } from '../../lib/skills/machine'

// ─────────────────────────────────────────────────────────────────────────────
// Substitution — the twelfth investigation, and the second stop on doc 35's
// algebra spine: function machines → substitution → simplifying and forming
// expressions → linear equations.
//
// Function machines ended with a letter going IN and an expression coming
// out. This goes the other way: the expression is given, and the job is to
// read its machine off it — which box comes first — and put a number through.
// The papers set it four ways (38 Foundation parts, 72 marks), and the four
// sections are those four:
//
//   1. Reading the machine — 7 + 3x when x = 4. 3x hides a ×, and the multiply
//      is done before the add however the expression is written. The working
//      builds the machine as it goes.
//   2. Negative numbers in — 5a − 2b with a = 3, b = −4: the paper's commonest
//      form. Taking away a negative number is like adding that number; the
//      negative goes into the working in brackets.
//   3. Squares — 3x² when x = −4: only the x is squared, and a negative number
//      squared is positive, so x and −x give the same 3x². The try-it is the
//      paper's table of values.
//   4. Formulas — v = u + at with v, u and t given: each number in place of its
//      own letter, then the equation left is solved (the machine backwards,
//      from function machines). Jo puts two numbers in each other's places.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** "Calculate ax + b when x = c" (d1, published). */
const Q_FORWARDS = 'd29cb0d6-fc9e-41df-ba40-3807b8a310d2'
/**
 * "Work out b + ax when x = c" (d1, DRAFT — scripts/draft-substitution.ts, A):
 * the add written first. Its traps work left to right, read ax as two digits,
 * add all three numbers, or stop at ax.
 */
const Q_ADD_FIRST = '5b1e7c3a-9d24-4f86-a0e1-3c8d2b6f4a17'
/**
 * "Work out pa − qb when a = m and b = −n" (d2, DRAFT — B). Its traps drop the
 * sign of b, swap the letters, write the negative in without a bracket, or
 * work left to right.
 */
const Q_NEGATIVE = '8c2f4a6e-1b37-4d95-b8c0-7e5a9f2d1c64'
/** "Work out ax² − bx when x = −c" (d3, published): its traps are section 3's mistakes. */
const Q_SQUARE_NEGATIVE = 'ac381b7b-8769-450e-b413-02fecaecadb2'
/** "Calculate ax² + bx when x = c" (d2, published): a square with a positive x. */
const Q_SQUARE_POSITIVE = '54a0901b-a61f-40bb-a4a8-b03869a56155'
/**
 * "v = u + at. Work out a when v = …, u = … and t = …" (d2, DRAFT — D): a
 * letter that is not the subject. Its traps swap v and u, undo one step only,
 * add u back on, undo the steps in the formula's own order, or multiply by t.
 */
const Q_NOT_THE_SUBJECT = '3e9d7b1f-6a52-4c08-9f3d-b4e1a7c2d590'
/** The taxi fare, in three parts: write the expression, a fare from it, a journey from a fare (d3, published). */
const Q_TAXI = '0f10dbc9-68d5-4dd6-ad64-eed2a1218ca5'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const times = (by: number): Op => ({ kind: '×', by })
const plus = (by: number): Op => ({ kind: '+', by })

/** A number as it goes into a line of working: a negative inside brackets. */
const put = (v: number) => (v < 0 ? `(${fmt(v)})` : fmt(v))

// ─── Stage 1: reading the machine ────────────────────────────────────────────
//
// b + ax, with the add written first on purpose: read left to right it gives
// the wrong answer, which is the paper's order-of-operations trap. 3x read as
// "34" is the other. The block after the prediction is the student's own, on
// new numbers and another letter: they build its machine — what each box does,
// in order — then put the number through it, box by box (review, 2026-12-18:
// the first version showed the machine but asked for a line of working, so the
// machine was only ever watched).

/** [a, b, x]: b + ax when x is given. x is one digit, so "ax" read as two digits is a number. */
export const S1 = [[3, 7, 4], [4, 6, 5], [2, 9, 6], [5, 8, 3]] as const

/** [a, b, y]: the student's own, b + ay. */
export const S1_OWN = [[2, 5, 4], [3, 4, 6], [4, 9, 2], [2, 8, 7]] as const

/** The wrong values section 1 names, for b + ax at x. */
export function readingTraps(a: number, b: number, x: number) {
  return {
    /** Worked from left to right: b + a first, then × x. */
    leftToRight: (b + a) * x,
    /** ax read as the digits a and x side by side. */
    sideBySide: b + Number(`${a}${x}`),
    /** All three numbers added. */
    addedAll: a + b + x,
    /** ax on its own, the b never added. */
    stopped: a * x,
  }
}

function stageReading(p: Params): Stage {
  const [a, b, x] = S1[p.s1]
  const e = `${b} + ${a}x`
  const answer = b + a * x
  const t = readingTraps(a, b, x)
  const [oa, ob, oy] = S1_OWN[p.s1]
  const own = `${ob} + ${oa}y`
  const yours: Block = {
    kind: 'machine',
    label: 'Your turn',
    intro: `Now one of your own, with another letter. Build the machine for ${own}, a box at a time, then put `
      + `${oy} through it.`,
    start: `${own}, when y = ${oy}`,
    input: oy,
    letter: 'y',
    ops: [times(oa), plus(ob)],
    wrongBoxes: [
      [
        {
          value: plus(ob),
          why: `+ ${ob} first adds before multiplying. ${own} has no brackets, so the order of operations puts the `
            + 'multiply first, though the add is written first.',
          misconception: 'steps_in_wrong_order',
        },
        {
          value: plus(oa),
          why: `+ ${oa} adds ${oa} to y. ${oa}y is not ${oa} + y.`,
          misconception: 'added_instead_of_operating',
        },
        {
          value: times(oy),
          why: `× ${oy} uses the number going in. The ${oy} is y, and it is in the machine already: look at what `
            + `${own} does to y.`,
          misconception: '',
        },
        {
          value: times(ob),
          why: `× ${ob}: the ${ob} in ${own} has a + in front of it, so it is added, not multiplied.`,
          misconception: '',
        },
      ],
      [
        {
          value: times(ob),
          why: `× ${ob}: the ${ob} in ${own} has a + in front of it, so it is added.`,
          misconception: '',
        },
        {
          value: times(oa),
          why: `× ${oa} again: the first box has done that already. What is left of ${own} to do?`,
          misconception: '',
        },
      ],
    ],
    otherBox: [
      'Look at what happens to y first. With no brackets, the order of operations decides which comes first.',
      'The first box has dealt with the y. What is left of the expression to do?',
    ],
    wrongValues: [
      [
        { value: oa + oy, why: `${oa + oy} adds ${oa} and ${oy}. The box multiplies.`, misconception: 'added_instead_of_operating' },
        {
          value: ob + oa * oy,
          why: `${ob + oa * oy} has been through both boxes, × ${oa} and then + ${ob}. This is the number between them: `
            + `what comes out of × ${oa}, before anything is added?`,
          misconception: 'answered_a_different_quantity',
        },
      ],
      [{ value: ob * oa * oy, why: `${ob * oa * oy} multiplies ${oa * oy} by ${ob}. The box adds.`, misconception: '' }],
    ],
    after: `${own} is ${ob + oa * oy} when y = ${oy}: in through × ${oa}, then + ${ob}. Written as working, that is `
      + `${ob} + ${oa} × ${oy} = ${ob} + ${oa * oy} = ${ob + oa * oy}.`,
  }
  return {
    title: 'Reading the machine',
    links: [{ text: 'the function machines lesson', skillId: 'function_machines' }],
    ask: `In the function machines lesson, a letter went into a machine and an expression came out. This goes the other way: `
      + `here is an expression, ${e}, and a number to put in place of its letter. Work out ${e} when x = ${x}.`,
    predict: {
      prompt: `When x = ${x}…`,
      on: {
        kind: 'numbers',
        parts: [{
          label: `${e} =`,
          answer,
          right: `${answer} is right.`,
          traps: [
            {
              value: t.leftToRight,
              response: `${t.leftToRight} works from left to right: ${b} + ${a} first, then × ${x}. That multiplies the `
                + `${b} by ${x} as well, and in ${e} only the x is multiplied by ${a}.`,
            },
            {
              value: t.sideBySide,
              response: `${t.sideBySide} reads ${a}x as ${a}${x}, the ${a} and the ${x} side by side. A number written in `
                + 'front of a letter does something to it.',
            },
            {
              value: t.addedAll,
              response: `${t.addedAll} adds all three numbers. ${a}x is not ${a} + x.`,
            },
            {
              value: t.stopped,
              response: `${t.stopped} is ${a}x on its own. The ${b} is still to add.`,
            },
          ],
          other: typed => `${typed} isn't it. Put ${x} in place of x, then work out ${e}.`,
        }],
      },
      right: `${e} is ${answer} when x = ${x}.`,
      explain: [
        `${a}x means ${a} × x, so with ${x} in place of x it is ${a} × ${x} = ${a * x}.`,
        `The multiply is done before the add, though the add is written first: ${b} + ${a * x} = ${answer}.`,
        `As a machine, ${e} is x → × ${a} → + ${b}.`,
      ],
    },
    blocks: [yours],
    conclude: {
      sentence: ['A number written in front of a letter means the number ', ' the letter. An expression is worked '
        + 'out ', '.'],
      slots: [
        {
          options: ['multiplied by', 'followed by'],
          correct: 0,
          diagnosis: [
            '',
            `${a}x with x = ${x} is not ${a}${x}: the ${a} and the x are multiplied, giving ${a * x}.`,
          ],
          misconception: ['', ''],
        },
        {
          options: ['using the order of operations', 'from left to right'],
          correct: 0,
          diagnosis: [
            '',
            `${e} has its add written first, and it still comes second: left to right gave ${t.leftToRight}, not `
              + `${answer}.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
      ],
      because: `${a}x is ${a} lots of x, so the number in front multiplies. And the order of operations does a `
        + `multiply before an add unless brackets say otherwise, so the machine for ${e} is × ${a} first, then + ${b}, whichever way round `
        + 'it is written.',
    },
    naming: {
      term: 'substitute',
      means: `To put a number in place of a letter and work the expression out. You substituted ${x} for x in ${e}.`,
      elsewhere: 'A substitute in a football match comes on in place of a player, the way a number takes the '
        + 'place of a letter.',
      onThePaper: `"Work out the value of ${e} when x = ${x}." Write the line with the number in it, `
        + `${b} + ${a} × ${x}, before working it out: it earns a mark on its own.`,
    },
    check: [
      {
        questionId: Q_FORWARDS,
        because: 'ax + b at a positive x, the paper\'s simplest form. Its traps add everything or leave off the b.',
      },
      {
        questionId: Q_ADD_FIRST,
        because: 'b + ax, the add written first as in the section. Its traps work left to right, read ax as two '
          + 'digits, add all three numbers, or stop at ax.',
      },
    ],
  }
}

// ─── Stage 2: negative numbers in ────────────────────────────────────────────
//
// The paper's commonest form: a two-term expression, one letter positive and
// the other negative. The try-it keeps a and takes b down a row at a time,
// the student working each row: the answers go up by q every row, and the
// pattern does not stop at 0 — below it, taking away a negative carries on
// going up. That is WHY taking away a negative number is like adding it
// (review, 2026-12-19: the first version let the student choose b and filled
// the table in for them, so all they did was watch).

/** [p, q, a, b]: pa − qb, with a positive and b negative. */
export const S2 = [[5, 2, 3, -4], [4, 3, 5, -2], [3, 5, 6, -2], [2, 3, 7, -5]] as const

/** b down the table, a row at a time: through 0 and three rows below it. */
export const S2_ROWS = [2, 1, 0, -1, -2, -3] as const
/** How many rows are worked before the change between rows is asked for: down to b = 0. */
export const S2_STEP_AFTER = 3

/** The wrong values section 2 names, for pa − qb. */
export function negativeTraps(p: number, q: number, a: number, b: number) {
  return {
    /** b's minus sign lost: qb taken away as if b were positive. */
    signDropped: p * a - q * Math.abs(b),
    /** a's number put in place of b, and b's in place of a. */
    swapped: p * b - q * a,
    /** The negative written in with no bracket, so "− q − 4" is two take-aways. */
    noBracket: p * a - q + b,
    /** Left to right: pa − q first, then × b. */
    leftToRight: (p * a - q) * b,
  }
}

/**
 * A row's wrong answers worth naming, for pa − qb at this b: left to right at
 * any b, and below 0 the sign dropped or the bracket left out. Only those that
 * are not the answer and not each other.
 */
function patternWrong(p: number, q: number, a: number, v: number) {
  const t = negativeTraps(p, q, a, v)
  const pa = p * a
  const all: NamedWrong<number>[] = [{
    value: t.leftToRight,
    why: `${fmt(t.leftToRight)} works from left to right: ${pa} − ${q} first, then × ${put(v)}. Only the b is `
      + `multiplied by ${q}.`,
    misconception: 'steps_in_wrong_order',
  }]
  if (v < 0) {
    all.unshift(
      {
        value: t.signDropped,
        why: `${fmt(t.signDropped)} takes away ${q * -v}, as if b were ${-v}. b is ${fmt(v)} here, so ${q}b is `
          + `${fmt(q * v)}: it is a negative that is taken away. Look at the pattern in the rows above, too.`,
        misconception: 'sign_error',
      },
      {
        value: t.noBracket,
        why: `${fmt(t.noBracket)} reads − ${q} × (${fmt(v)}) as − ${q} − ${-v}: two take-aways. ${q}b means ${q} × b.`,
        misconception: 'sign_error',
      },
    )
  }
  const answer = pa - q * v
  return all.filter((w, k) => w.value !== answer && all.findIndex(o => o.value === w.value) === k)
}

function stageNegative(p: Params): Stage {
  const [pp, q, a, b] = S2[p.s2]
  const e = `${pp}a − ${q}b`
  const pa = pp * a
  const answer = pa - q * b
  const t = negativeTraps(pp, q, a, b)
  const line = (v: number) => `${pp} × ${a} − ${q} × ${put(v)}`
  return {
    title: 'Negative numbers in',
    ask: `Work out ${e} when a = ${a} and b = ${fmt(b)}.`,
    predict: {
      prompt: `When a = ${a} and b = ${fmt(b)}…`,
      on: {
        kind: 'numbers',
        parts: [{
          label: `${e} =`,
          answer,
          right: `${answer} is right.`,
          traps: [
            {
              value: t.signDropped,
              response: `${fmt(t.signDropped)} takes away ${q * Math.abs(b)}, as if b were ${Math.abs(b)}. b is `
                + `${fmt(b)}, so ${q}b is negative, and it is a negative that is taken away.`,
            },
            {
              value: t.swapped,
              response: `${fmt(t.swapped)} puts ${fmt(b)} in place of a and ${a} in place of b. Each number goes with `
                + 'the letter it is given for.',
            },
            {
              value: t.noBracket,
              response: `${fmt(t.noBracket)} writes the ${fmt(b)} straight in after the ${q}, as − ${q} − ${Math.abs(b)}: `
                + `two take-aways. ${q}b means ${q} × b.`,
            },
            {
              value: t.leftToRight,
              response: `${fmt(t.leftToRight)} works from left to right, so all of ${pa} − ${q} is multiplied by b. Only `
                + `the b is multiplied by ${q}.`,
            },
          ],
          other: typed => `${typed} isn't it. Put each number in place of its letter, then work out ${e}.`,
        }],
      },
      right: `${e} is ${answer} when a = ${a} and b = ${fmt(b)}.`,
      explain: [
        `With the numbers in, and brackets round the negative: ${line(b)}.`,
        `${pp} × ${a} is ${pa}, and ${q} × (${fmt(b)}) is ${fmt(q * b)}.`,
        `Then the take-away: ${pa} − (${fmt(q * b)}) = ${pa} + ${-q * b} = ${answer}.`,
      ],
    },
    blocks: [{
      kind: 'pattern',
      label: 'Try it yourself',
      intro: `Keep a = ${a}, and take b down a row at a time: to 0, then below it. Work out ${e} on each row.`,
      start: `${e}, with a = ${a}`,
      letter: 'b',
      rows: S2_ROWS.map(v => ({ value: v, line: line(v), answer: pa - q * v, wrong: patternWrong(pp, q, a, v) })),
      stepAfter: S2_STEP_AFTER,
      step: {
        prompt: `How does ${e} change from one row to the next? Choose + or −, and type the number.`,
        op: plus(q),
        wrong: [
          {
            value: { kind: '−', by: q },
            why: `− ${q} is how ${q}b changes: it goes down by ${q} each row. ${e} takes ${q}b away, so look at `
              + 'the answers themselves.',
            misconception: 'sign_error',
          },
          {
            value: { kind: '−', by: 1 },
            why: '− 1 is how b changes from row to row. Look at the answers, not b.',
            misconception: '',
          },
        ],
        other: 'Look down the answers: how far is each one from the one above it?',
      },
      after: `The answers go up by ${q} every row, and the pattern does not stop at 0: `
        + [1, 2, 3].map(k => `${pa} − (${fmt(-q * k)}) = ${pa + q * k}`).join(', ') + '.',
    }],
    conclude: {
      // Review, 2026-12-19: "put a negative in brackets" was a slot here, but it
      // is a habit for the working, not a rule — it moved to onThePaper.
      // 'that number' was the negative one, so read literally it said 18 − (−8) is 18 + (−8)
      // (review, 2026-12-24).
      sentence: ['Taking away a negative number is like ', ' the same number without its minus sign.'],
      slots: [
        {
          options: ['adding', 'taking away'],
          correct: 0,
          diagnosis: [
            '',
            `The table went up by ${q} a row, past 0 as well: with b = −1, ${pa} − (${fmt(-q)}) came to ${pa + q}, `
              + `which is ${pa} + ${q}, not ${pa} − ${q}.`,
          ],
          misconception: ['', 'sign_error'],
        },
      ],
      because: `Each row of the table went up by ${q}, and the pattern carried on past 0: ${pa} − (${fmt(-q)}) = ${pa + q}, `
        + `the same as ${pa} + ${q}. Your first one did it too: ${pa} − (${fmt(q * b)}) = ${pa} + ${-q * b} = ${answer}.`,
    },
    naming: {
      term: 'a term',
      means: `${pp}a and ${q}b are the terms of ${e}: the parts it is built from, joined by its + and − signs. `
        + `Down your table only the ${q}b term changed: the ${pp}a term was ${pa} on every row.`,
      elsewhere: '*Term* is from the Latin *terminus*, an end or boundary, as in the terminus at the end of a railway '
        + 'line: each term of an expression runs until a + or − sign ends it.',
      onThePaper: `"Work out the value of ${e} when a = ${a} and b = ${fmt(b)}." Write the line with the numbers in, `
        + `${line(b)}, with the negative number in brackets: the brackets keep its minus sign with it, and the line `
        + 'earns a mark on its own. Then work out each term and put them together.',
    },
    check: [{
      questionId: Q_NEGATIVE,
      because: 'Two letters, one of them negative: the section exactly, on new numbers. Its traps drop the sign, '
        + 'swap the letters, leave out the bracket, or work left to right.',
    }],
  }
}

// ─── Stage 3: squares ────────────────────────────────────────────────────────
//
// kx² with x negative. Two mistakes cover nearly every coded trap: (kx)², the
// k squared with the x, and (−4)² taken as −16. The try-it works up to
// (−4) × (−4) through two pattern tables (review, 2026-12-20 — it was the
// machine run on any x, which showed x and −x giving one row but never why):
// 4 × 2 down to 4 × (−2), positive times negative; then (−4) × 2 down to
// (−4) × (−4), negative times positive and then negative times negative, the
// last row being x² itself.
// x = −2 is never used: there x² read as 2x gives −4, which is also (−2)² with
// its sign kept, so two traps would be one number.

/** [k, x]: kx² at a negative x. k ≠ |x|, and x is never −2. */
export const S3 = [[3, -4], [2, -5], [5, -3], [2, -4]] as const

/** Where the first table stops: two rows below 0. The second goes on down to x itself. */
export const S3_FIRST_LAST = -2

/**
 * One of section 3's tables: m × v, v from 2 down to `last`, each row with the
 * slip worth naming — the minus sign dropped, m kept at × 0, or two negatives
 * taken to give a negative.
 */
export function signRows(m: number, last: number) {
  const rows: { value: number; line: string; answer: number; wrong: NamedWrong<number>[] }[] = []
  for (let v = 2; v >= last; v--) {
    const answer = m * v
    const line = `${put(m)} × ${put(v)}`
    const wrong: NamedWrong<number>[] = []
    if (v === 0) {
      wrong.push({ value: m, why: `${fmt(m)} keeps the ${fmt(m)}, as if × 0 changed nothing. That is what × 1 does, not × 0.`, misconception: '' })
    } else if (answer < 0) {
      const [count, each] = m > 0 ? [m, v] : [v, m]
      wrong.push({
        value: -answer,
        why: count === 1
          ? `${fmt(-answer)} drops the minus sign: multiplying by 1 leaves a number as it is.`
          : `${fmt(-answer)} drops the minus sign: ${line} is ${count} lots of ${fmt(each)}.`,
        misconception: 'sign_error',
      })
    } else if (m < 0 && v < 0) {
      wrong.push({
        value: -answer,
        why: `${fmt(-answer)} is what you get if two negatives multiplied gave a negative. Look at the pattern in `
          + 'the rows above.',
        misconception: 'sign_error',
      })
    }
    rows.push({ value: v, line, answer, wrong })
  }
  return rows
}

/** The wrong values section 3 names, for kx² at x. */
export function squareTraps(k: number, x: number) {
  return {
    /** All of kx squared. */
    bracketAll: (k * x) ** 2,
    /** x² taken as −(x²): the minus sign kept. */
    keptNegative: -k * x * x,
    /** x² read as 2x. */
    asDouble: k * 2 * x,
    /** All of kx squared, and the minus sign kept. */
    bracketAllNegative: -((k * x) ** 2),
  }
}

function stageSquares(p: Params): Stage {
  const [k, x] = S3[p.s3]
  const e = `${k}x²`
  const answer = k * x * x
  const t = squareTraps(k, x)
  const n = -x
  return {
    title: 'Squares',
    ask: `Work out ${e} when x = ${fmt(x)}.`,
    predict: {
      prompt: `When x = ${fmt(x)}…`,
      on: {
        kind: 'numbers',
        parts: [{
          label: `${e} =`,
          answer,
          right: `${answer} is right.`,
          traps: [
            {
              value: t.bracketAll,
              response: `${t.bracketAll} squares all of ${k}x, the ${k} as well. That is (${k}x)²; in ${e} the power `
                + 'is on the x alone.',
            },
            {
              value: t.keptNegative,
              response: `${fmt(t.keptNegative)} takes (${fmt(x)})² to be ${fmt(-x * x)}. Squaring multiplies ${fmt(x)} `
                + 'by itself, and two negatives multiplied do not give a negative.',
            },
            {
              value: t.asDouble,
              response: `${fmt(t.asDouble)} reads x² as 2x. x² is x multiplied by itself, not by 2.`,
            },
            {
              value: t.bracketAllNegative,
              response: `${fmt(t.bracketAllNegative)} squares all of ${k}x, the ${k} as well, and keeps a minus sign `
                + 'too.',
            },
          ],
          other: typed => `${typed} isn't it. x² is x × x; work that out first, with x = ${fmt(x)}.`,
        }],
      },
      right: `${e} is ${answer} when x = ${fmt(x)}.`,
      explain: [
        `${e} means ${k} × x²: the square is done before the multiply.`,
        `x² = (${fmt(x)}) × (${fmt(x)}) = ${x * x}, not ${fmt(-x * x)}: the tables below show why.`,
        `Then ${k} × ${x * x} = ${answer}.`,
      ],
    },
    blocks: [
      {
        kind: 'pattern',
        label: 'Try it yourself',
        intro: `x² with x = ${fmt(x)} is ${put(x)} × ${put(x)}: a negative times a negative. Work up to it. First, `
          + `${n} times a number that goes down a row at a time, to 0 and then below it.`,
        start: `${n} × a number, going down by 1 each row`,
        rows: signRows(n, S3_FIRST_LAST),
        stepAfter: 3,
        step: {
          prompt: 'How does the answer change from one row to the next? Choose + or −, and type the number.',
          op: { kind: '−', by: n },
          wrong: [
            {
              value: plus(n),
              why: `+ ${n} would make each answer bigger than the one above it. Look down the answers.`,
              misconception: 'sign_error',
            },
            { value: { kind: '−', by: 1 }, why: '− 1 is how the second number changes each row. Look at the answers.', misconception: '' },
          ],
          other: 'Look down the answers: how far is each one from the one above it?',
        },
        after: `The answers go down by ${n} every row, and carry on past 0: ${n} × (−1) = ${fmt(-n)}, `
          + `${n} × (−2) = ${fmt(-2 * n)}. A positive number times a negative one is negative.`,
      },
      {
        kind: 'pattern',
        label: 'Now with a negative',
        intro: `Now ${fmt(x)} times the same numbers, and on down to ${fmt(x)} itself.`,
        start: `${put(x)} × a number, going down by 1 each row`,
        rows: signRows(x, x),
        stepAfter: 3,
        step: {
          prompt: 'How does the answer change from one row to the next? Choose + or −, and type the number.',
          op: plus(n),
          wrong: [
            {
              value: { kind: '−', by: n },
              why: `− ${n} would make each answer smaller than the one above it. Look down the answers.`,
              misconception: 'sign_error',
            },
            { value: { kind: '−', by: 1 }, why: '− 1 is how the second number changes each row. Look at the answers.', misconception: '' },
          ],
          other: 'Look down the answers: how far is each one from the one above it?',
        },
        after: `Down to 0 the answers were negative: a negative number times a positive one. Past 0 the pattern kept `
          + `going up: ${put(x)} × (−1) = ${n}, and on down to ${put(x)} × ${put(x)} = ${x * x}, which is x² when `
          + `x = ${fmt(x)}.`,
      },
    ],
    conclude: {
      sentence: ['In an expression like 3x², ', ' squared. A negative number times a negative number is ',
        ': that is why a negative number squared is never negative.'],
      slots: [
        {
          options: ['only the x is', 'all of 3x is'],
          correct: 0,
          diagnosis: [
            '',
            `All of ${k}x squared is (${k}x)², which gave ${t.bracketAll}. The power is on the x alone: x is `
              + `squared first, then multiplied by ${k}.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
        {
          options: ['positive', 'negative'],
          correct: 0,
          diagnosis: [
            '',
            `Your second table went up past 0: ${put(x)} × (−1) came to ${n}, and ${put(x)} × ${put(x)} to `
              + `${x * x}, both above 0.`,
          ],
          misconception: ['', 'sign_error'],
        },
      ],
      because: `A power is done before a multiply, so in ${e} only x is squared, and then the answer is multiplied `
        + `by ${k}. And your tables showed a negative times a negative is positive: ${put(x)} × ${put(x)} = ${x * x}, `
        + `so x² is ${x * x} whether x is ${n} or ${fmt(x)}.`,
    },
    naming: {
      term: 'the order of operations',
      means: 'The order an expression is worked out in: brackets first, then powers, then multiply and divide, '
        + `then add and subtract. In ${e} the square came before the multiply.`,
      elsewhere: 'It is often remembered as BIDMAS: Brackets, Indices (powers), Division and Multiplication, '
        + 'Addition and Subtraction.',
      onThePaper: `"Work out the value of ${e} when x = ${fmt(x)}", or a table of values to complete for a curve. On `
        + `a calculator, type the brackets: ${fmt(x)}² without them gives ${fmt(-x * x)}.`,
    },
    check: [{
      questionId: Q_SQUARE_NEGATIVE,
      because: 'A square and a negative x in one expression: ax² − bx. Its traps keep the square negative, square '
        + 'all of ax, read x² as 2x, or take the second term the wrong way.',
    }],
  }
}

// ─── Stage 4: formulas ───────────────────────────────────────────────────────
//
// v = u + at, with v, u and t given and a asked for: substitute, and what is
// left is an equation — function machines' backwards move (× t, then + u,
// undone the last box first). The papers ask this about six times on
// Foundation. Then Jo works one forwards and puts two numbers in each other's
// places, which is the OCR question that asks what went wrong.

/** [v, u, t]: v = u + at, find a. t is 4 or 5 so every trap stops by 2 places. */
export const S4 = [[30, 2, 4], [38, 6, 4], [29, 5, 4], [23, 3, 5]] as const

/** [u, a, t]: Jo's forwards question, which she answers with u and a swapped. */
export const JO = [[6, 3, 5], [4, 7, 3], [8, 2, 6], [5, 4, 7]] as const

/** The wrong values section 4 names, for v = u + at with a unknown. */
export function formulaTraps(v: number, u: number, t: number) {
  return {
    /** v and u in each other's places. */
    swapped: (u - v) / t,
    /** Only the + u undone. */
    oneStep: v - u,
    /** u added on again before dividing. */
    addedU: (v + u) / t,
    /** Undone in the formula's own order: ÷ t first, then − u. */
    formulaOrder: v / t - u,
    /** Only the × t undone. */
    divideOnly: v / t,
    /** × t done again rather than undone. */
    timesT: (v - u) * t,
  }
}

function stageFormulas(p: Params): Stage {
  const [v, u, t] = S4[p.s4]
  const answer = (v - u) / t
  const tr = formulaTraps(v, u, t)
  const [ju, ja, jt] = JO[p.s4]
  const jWrong = ja + ju * jt
  const jRight = ju + ja * jt
  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Jo worked this one out like this. Which is the first line that is wrong?',
    start: `v = u + at. Work out v when u = ${ju}, a = ${ja} and t = ${jt}.`,
    lines: [
      { move: 'The formula', line: 'v = u + at' },
      { move: 'The numbers in', line: `v = ${ja} + ${ju} × ${jt}` },
      { move: 'Multiply first', line: `v = ${ja} + ${ju * jt}` },
      { move: 'Then add', line: `v = ${jWrong}` },
    ],
    wrongAt: 1,
    notHere: [
      'That one is right: it is the formula the question gives. The slip comes later.',
      '',
      `${ju} × ${jt} is ${ju * jt}, so that follows from the line before. The slip is earlier.`,
      `${ja} + ${ju * jt} is ${jWrong}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `${ju} is u and ${ja} is a: Jo put them in each other's places`,
        'The add should be done before the multiply',
        `at means a + t, not a × t`,
      ],
      correct: 0,
      wrong: [
        '',
        'Multiplying before adding is right: at is worked out first, then u is added.',
        `at means a × t, as ${ja}x means ${ja} × x.`,
      ],
      misconception: ['', 'steps_in_wrong_order', 'added_instead_of_operating'],
    },
    fix: [
      `u = ${ju} and a = ${ja}, so v = ${ju} + ${ja} × ${jt} = ${ju} + ${ja * jt} = ${jRight}.`,
      `Before working anything out, match each number to its letter: u = ${ju}, a = ${ja}, t = ${jt}.`,
    ],
  }
  return {
    title: 'Formulas',
    ask: `A car speeds up steadily. The formula v = u + at gives its speed v, in metres per second, after t seconds: u `
      + `is its speed at the start, and a is how much faster it gets each second. After ${t} seconds the car is `
      + `going at ${v} m/s. It started at ${u} m/s.\nWork out a.`,
    predict: {
      prompt: 'The car gets faster each second by…',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'a =',
          answer,
          right: `${fmt(answer)} is right.`,
          traps: [
            {
              value: tr.swapped,
              response: `${fmt(tr.swapped)} puts ${v} in place of u and ${u} in place of v. v is the speed after `
                + `${t} seconds, ${v} m/s.`,
            },
            {
              value: tr.oneStep,
              response: `${fmt(tr.oneStep)} undoes the + ${u}, but not the × ${t}.`,
            },
            {
              value: tr.addedU,
              response: `${fmt(tr.addedU)} puts ${u} on to ${v}. The formula adds u, so going back, it is taken off.`,
            },
            {
              value: tr.formulaOrder,
              response: `${fmt(tr.formulaOrder)} divides by ${t} first, then takes off ${u}. The + u is done last in `
                + 'the formula, so it is undone first.',
            },
            {
              value: tr.divideOnly,
              response: `${fmt(tr.divideOnly)} divides ${v} by ${t}, with the ${u} still in it.`,
            },
            {
              value: tr.timesT,
              response: `${fmt(tr.timesT)} multiplies by ${t}. The formula multiplies a by t, so going back, it is `
                + 'a divide.',
            },
          ],
          // Review, 2026-12-20: "put it in the formula … and 23 does not come out" left the
          // student to do the check; this does it, so they see how far off it is.
          other: typed => {
            const a = Number(typed.replace(/−/g, '-'))
            return Number.isFinite(a)
              ? `${typed} isn't it. Check it in the formula: with a = ${typed}, u + at is ${u} + ${typed} × ${t} = `
                + `${fmt(u + a * t)}, not ${v}.`
              : `${typed} isn't it. Put ${v} for v, ${u} for u and ${t} for t, then solve for a.`
          },
        }],
      },
      right: `a = ${fmt(answer)}: the car gets ${fmt(answer)} m/s faster every second.`,
      explain: [
        `v is ${v}, u is ${u} and t is ${t}. With those in: ${v} = ${u} + a × ${t}.`,
        `That is an equation in a. Take ${u} from both sides: ${v - u} = a × ${t}.`,
        `Divide both sides by ${t}: a = ${fmt(answer)}.`,
        `Check it in the formula: ${u} + ${fmt(answer)} × ${t} = ${u} + ${answer * t} = ${v}.`,
      ],
    },
    blocks: [jo],
    conclude: {
      sentence: ['Put each number in place of ', '. When the letter you want is not on its own, substitute the '
        + 'numbers you know, then ', '.'],
      slots: [
        {
          options: ['its own letter', 'any letter, as long as every number is used'],
          correct: 0,
          diagnosis: [
            '',
            `Jo used every number, and her line still came out ${jWrong}, not ${jRight}: ${ja} is a, not u.`,
          ],
          misconception: ['', ''],
        },
        {
          options: ['solve the equation that is left', 'work the formula out from left to right'],
          correct: 0,
          diagnosis: [
            '',
            `With a missing, ${u} + a × ${t} cannot be worked out. What is left, ${v} = ${u} + a × ${t}, is an `
              + 'equation, and solving it finds a.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'Each letter in a formula stands for one quantity, so each number goes where its own letter is. With '
        + 'every number in but one, the formula becomes an equation with one letter, solved the way a machine is '
        + 'run backwards: undo the last step first.',
    },
    naming: {
      term: 'the subject of a formula',
      means: 'The letter on its own on one side: v, in v = u + at. You found a, which is not the subject, so you '
        + 'substituted, then solved.',
      elsewhere: 'Speed = distance ÷ time is a formula too, with speed its subject. The subject of a sentence is '
        + 'who it is about; the subject of a formula is what it works out.',
      onThePaper: `"v = u + at. Work out the value of a when v = ${v}, u = ${u} and t = ${t}." Write the formula with `
        + 'the numbers in first: that line earns a mark even if the solving slips.',
    },
    check: [{
      questionId: Q_NOT_THE_SUBJECT,
      because: 'v = u + at with a asked for, on new numbers. Its traps swap v and u, undo one step only, add u '
        + 'back on, undo the steps in the formula\'s own order, or multiply by t.',
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const substitutionInvestigation: Investigation = {
  skillId: 'substitution',
  title: 'Substitution',
  invite: 'you put numbers in place of letters, negatives and squares included, and work a formula backwards.',
  outcomes: {
    lead: 'Substituting is putting a number in place of a letter and working the expression out. It is on nearly '
      + 'every paper: the value of an expression, a negative number into a square, a table of values, or a '
      + 'formula with one of its letters to find.',
    // calculate, substitute, find (apply); explain (understand); identify (remember).
    points: [
      'calculate the value of an expression when a number replaces its letter',
      'substitute negative numbers, using brackets',
      'explain why a negative number squared is positive',
      'find a letter in a formula that is not its subject',
      'identify which number in a question belongs to which letter',
    ],
  },
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3] },
  },
  build: p => [stageReading(p), stageNegative(p), stageSquares(p), stageFormulas(p)],
  /** The taxi fare: an expression, a fare from it, then a journey from a fare. */
  transferQuestionIds: [Q_TAXI],
  questionSections: {
    // A square with a positive x: section 3's idea, without the negative.
    [Q_SQUARE_POSITIVE]: 3,
    // The handover: its substitution part is section 1, but its hard part is
    // the journey from a fare — a formula worked backwards, section 4.
    [Q_TAXI]: 4,
  },
}
