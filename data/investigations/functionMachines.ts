import type { Investigation, Params, Stage } from './types'
import type { RenderedAxis } from '../../lib/questions/gridDraw'
import { splitInputs, joinInputs } from '../../lib/skills/investigation'
import {
  expressions, fmt, inputFor, inverse, machineGrid, opText, run, runBack,
  type MachineRow, type Op,
} from '../../lib/skills/machine'

// ─────────────────────────────────────────────────────────────────────────────
// Function machines — the eleventh investigation, and the first stop on doc
// 35's algebra spine: function machines → substitution → simplifying and
// forming expressions → linear equations.
//
// The papers set the skill one way, over and over: a drawn machine, input →
// [op] → [op] → output, asked forwards, then backwards, then with a box
// missing, then with a letter going in (37 coded rows, 62 marks, nearly all
// Foundation). The four sections are those four questions:
//
//   1. Through the machine — the same two boxes in the other order give a
//      different output. Go through the boxes in order.
//   2. Backwards — find the input from the output: undo each box with its
//      inverse, the last box first. The paper's part (b), and the move that
//      solving an equation is made of.
//   3. The missing box — x → [× ?] → [+ b] → y: work back from the output
//      as far as the gap, then find what turns the input into that number.
//      Section 2 put to use, and an equation in all but name.
//   4. Letters in — n through + 2 then × 3 is 3(n + 2), not 3n + 2: an
//      expression is the machine on one line, and a bracket keeps an add done
//      before a multiply. Set equal to a number, it is an equation, and
//      solving it is section 2 — which is where solving linear equations
//      (its own investigation) starts.
//
// The picture is the paper's machine (lib/skills/machine.ts), with the number
// after each box written over the arrow it leaves on, so the number is seen
// to change box by box.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** "Work out the output of the function machine" (d1, published): × a, then + b, forwards. */
const Q_FORWARDS = 'fbac24d0-03dd-429a-ac6a-28e820e94017'
/**
 * "x → [× a] → [− b] → y. Work out the input." (d2, published —
 * scripts/draft-function-machines.ts). Its traps run the machine forwards,
 * undo the boxes in the machine's own order, undo with the same operations,
 * or undo one box only.
 */
const Q_INPUT = 'f3a1c6e2-4b7d-4e9a-8c15-2d6b9e0a7f31'
/**
 * "x → [× ?] → [+ b] → y. Work out the missing number." (d2, published). Its traps
 * leave the + b in, undo it the wrong way, stop before the divide, or divide
 * the wrong way round.
 */
const Q_MISSING = 'a7c4e1b9-2f6d-4a83-9e52-6b1d8f3c0e47'
/**
 * "n → [+ b] → [× a]. Which expression is the output?" (d2, multiple choice,
 * published). Multiple choice because the expression grader marks 3n + 6 wrong
 * against 3(n + 2), and the paper accepts both. Its wrong options leave out
 * the bracket, multiply only the number, or add where the box multiplies.
 */
const Q_EXPRESSION = 'c2e8b4f6-9a1d-4c37-b5e0-8f2a6d1c9b53'
/** The paper's usual (a) and (b): a machine forwards, then backwards (d2, multi-part, published). */
const Q_BOTH_WAYS = '8e8c3a24-c94f-45d2-85cb-dd425ad0bc6e'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const times = (by: number): Op => ({ kind: '×', by })
const plus = (by: number): Op => ({ kind: '+', by })
const minus = (by: number): Op => ({ kind: '−', by })

/** "× 3, then + 4" */
const machineName = (ops: readonly Op[]) => ops.map(opText).join(', then ')

/** The axes a figure of `rows` machine rows is drawn on. */
const axesFor = (rows: readonly MachineRow[]): { x: RenderedAxis; y: RenderedAxis } => {
  const g = machineGrid(rows)
  return { x: g.x, y: g.y }
}

/** When a row's number sets off, after the figure appears. */
const START = 0.3

/** A machine forwards, every number along it filled in. */
function forwardRow(ops: readonly Op[], input: number, heading?: string, start?: number): MachineRow {
  return {
    ...(heading ? { heading } : {}),
    boxes: ops.map(opText),
    values: run(ops, input).map(fmt),
    ...(start !== undefined ? { start } : {}),
  }
}

// ─── Stage 1: through the machine ────────────────────────────────────────────
//
// Two machines with the same two boxes, swapped: × a then + b, and + b then
// × a. The student puts in whatever they like, and B comes out bigger every
// time, because B's add happens before the multiply and is multiplied too.
// (By a fixed b(a − 1), which the stage deliberately does not mention: it is
// beside the point, which is only that the order changes the output.) That is the whole of what order does here — and why the rule says
// "a multiply and an add": two adds, or a × and a ÷, may swap freely.

/** [a, b, x]: A = × a, + b; B = + b, × a; x the input predicted on. a ≠ b, and no output is a number in its machine. */
export const S1 = [[3, 4, 5], [2, 7, 6], [4, 5, 3], [5, 2, 4]] as const

export const S1_DOMAIN = { min: -50, max: 100, step: 1 }

function stageThrough(p: Params): Stage {
  const [a, b, x] = S1[p.s1]
  const A = [times(a), plus(b)]
  const B = [plus(b), times(a)]
  const outA = run(A, x)[2]
  const outB = run(B, x)[2]
  const rows = (v: number, start?: number): MachineRow[] => [
    forwardRow(A, v, `Machine A: ${machineName(A)}`, start),
    forwardRow(B, v, `Machine B: ${machineName(B)}`, start),
  ]
  return {
    title: 'Through the machine',
    ask: `Machine A multiplies by ${a}, then adds ${b}. Machine B has the same two boxes the other way round: it `
      + `adds ${b}, then multiplies by ${a}. Put ${x} into both.`,
    predict: {
      prompt: `With ${x} going into both machines…`,
      on: {
        kind: 'choice',
        options: ['B gives the bigger output', 'A gives the bigger output', 'They give the same output'],
        correct: 0,
        wrong: [
          '',
          `A's output is the smaller one. B adds the ${b} before it multiplies, so the ${b} is multiplied by ${a} `
            + 'as well, and A never does that.',
          `The same two boxes in another order give different outputs here: B adds the ${b} before it multiplies, `
            + `so the ${b} is multiplied by ${a} as well.`,
        ],
      },
      right: `B gives ${fmt(outB)} and A gives ${fmt(outA)}.`,
      explain: [
        `A: ${x} × ${a} = ${a * x}, then ${a * x} + ${b} = ${outA}.`,
        `B: ${x} + ${b} = ${x + b}, then ${x + b} × ${a} = ${outB}.`,
        `${outB} is more than ${outA}.`,
      ],
    },
    figure: machineGrid([
      { ...forwardRow(A, x, `Machine A: ${machineName(A)}`), values: [String(x), '', '?'] },
      { ...forwardRow(B, x, `Machine B: ${machineName(B)}`), values: [String(x), '', '?'] },
    ]),
    axes: axesFor(rows(x)),
    control: {
      name: 'input',
      verb: 'try',
      offAxes: true,
      prompt: 'Put any number you like into both machines, and watch it go through each box.',
      hint: `Any whole number from ${fmt(S1_DOMAIN.min)} to ${S1_DOMAIN.max}, negatives too.`,
      domain: S1_DOMAIN,
      suggest: [10, -5],
      render: (drawn, current) => machineGrid(rows(drawn[current] ?? x, START)),
      label: v => `input ${fmt(v)}`,
      row: v => [fmt(v), fmt(run(A, v)[2]), fmt(run(B, v)[2])],
      coverage: drawn => {
        const left = 3 - new Set(drawn).size
        if (left <= 0) return null
        return left === 1
          ? 'Try one more input: do A and B ever give the same output?'
          : `Try ${left} more inputs: do A and B ever give the same output?`
      },
      found: () => 'On every input you tried, A and B gave different outputs.',
    },
    observe: { headers: ['input', `A: ${machineName(A)}`, `B: ${machineName(B)}`] },
    conclude: {
      sentence: ['Go through a machine\'s boxes ', '. Swapping a multiply box and an add box ', ' the output.'],
      slots: [
        {
          options: ['in order, from the input', 'in any order'],
          correct: 0,
          diagnosis: [
            '',
            'A and B have exactly the same two boxes, and every row of your table gave them different outputs: '
              + 'the order counted.',
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
        {
          options: ['changes', 'does not change'],
          correct: 0,
          diagnosis: [
            '',
            'Every row of your table has a different output from B than from A, for the same input.',
          ],
          misconception: ['', ''],
        },
      ],
      because: `In A only the input is multiplied by ${a}, and the ${b} is added afterwards. In B the ${b} goes in `
        + `first, so it is multiplied by ${a} along with everything else. Same boxes, different order, different output.`,
    },
    naming: {
      term: 'an operation',
      means: `What one box does to the number going through it: add, subtract, multiply or divide by a number. A and B `
        + 'do the same two operations, in a different order.',
      elsewhere: '*Operate* is from the Latin for *to work*: an operation is one piece of work done to a number, the '
        + 'way a machine operator works one machine.',
      onThePaper: 'The paper draws the machine with its boxes and asks for the output. Later parts ask for "the missing '
        + 'operation": write the sign and the number together in the box.',
    },
    check: [{
      questionId: Q_FORWARDS,
      because: 'A machine forwards, × then +: the paper\'s part (a). Its traps do the boxes in the wrong order, '
        + 'add where the box multiplies, or leave off the second box.',
    }],
  }
}

// ─── Stage 2: backwards ──────────────────────────────────────────────────────
//
// The paper's part (b): the output is given, and the input asked for. The
// backwards machine is drawn under the machine, each box under the one it
// undoes, so the order reverses on the page rather than in a sentence. The
// student puts in any output — negatives too, since one Edexcel paper's
// output made the input negative — and the machine above checks it forwards.

/** [a, b, x]: × a, then − b; x is the input and y = ax − b the output given. Every trap is a different terminating number. */
export const S2 = [[4, 3, 7], [5, 4, 6], [2, 7, 9], [4, 5, 8]] as const

export const S2_DOMAIN = { min: -50, max: 200, step: 1 }

/** The wrong inputs section 2 names, for the machine × a, then − b with output y. */
export function backwardsTraps(a: number, b: number, y: number) {
  return {
    /** The machine run forwards again. */
    forwards: y * a - b,
    /** The order reversed, but each box done again rather than undone. */
    sameOps: (y - b) * a,
    /** Each box undone, but in the machine's own order: ÷ first, then + . */
    machineOrder: y / a + b,
    /** The − undone with another −. */
    minusAgain: (y - b) / a,
    /** Only the last box undone. */
    oneBox: y + b,
    /** Only the multiply undone. */
    divideOnly: y / a,
  }
}

function stageBackwards(p: Params): Stage {
  const [a, b, x] = S2[p.s2]
  const ops = [times(a), minus(b)]
  const y = run(ops, x)[2]
  const t = backwardsTraps(a, b, y)
  const back = [...ops].reverse().map(inverse)
  const rows = (output: number, animate: boolean): MachineRow[] => {
    const input = inputFor(ops, output)
    const backValues = runBack(ops, output).map(fmt).reverse()
    return [
      { ...forwardRow(ops, input, 'The machine'), ...(animate ? { start: START + 3 * 0.6 + 0.4 } : {}) },
      {
        heading: 'Backwards',
        boxes: back.map(opText).reverse(),
        values: backValues,
        back: true,
        ...(animate ? { start: START } : {}),
      },
    ]
  }
  return {
    title: 'Backwards',
    ask: `This machine multiplies by ${a}, then takes away ${b}. ${y} comes out. What number went in?`,
    predict: {
      prompt: `The input was…`,
      on: {
        kind: 'numbers',
        parts: [{
          label: 'input =',
          answer: x,
          right: `${x} is right.`,
          traps: [
            {
              value: t.forwards,
              response: `${fmt(t.forwards)} is what comes out if ${y} goes in forwards: × ${a}, then − ${b}. The input `
                + 'is found by running the machine the other way.',
            },
            {
              value: t.sameOps,
              response: `${fmt(t.sameOps)} takes the boxes last one first, but does each one again: − ${b}, then × ${a}. `
                + 'Going backwards, each box has to be undone.',
            },
            {
              value: t.machineOrder,
              response: `${fmt(t.machineOrder)} undoes both boxes, but in the machine's own order: the multiply first. `
                + `The ${b} was taken away last, so it is the first thing the output meets going back.`,
            },
            {
              value: t.minusAgain,
              response: `${fmt(t.minusAgain)} takes ${b} away again. The machine took ${b} away, so going back, the ${b} `
                + 'is put back on.',
            },
            {
              value: t.oneBox,
              response: `${fmt(t.oneBox)} is the number before the − ${b} box: one box undone. The × ${a} box is still `
                + 'to undo.',
            },
            {
              value: t.divideOnly,
              response: `${fmt(t.divideOnly)} undoes the × ${a}, but not the − ${b}.`,
            },
          ],
          other: typed => `${typed} isn't it: put it into the machine forwards, and ${y} does not come out.`,
        }],
      },
      right: `${x}: put it in forwards, and ${y} comes out.`,
      explain: [
        `The machine did × ${a}, then − ${b}. Going back from ${y}, the − ${b} is met first.`,
        `Undo the − ${b} by adding ${b}: ${y} + ${b} = ${y + b}.`,
        `Then undo the × ${a} by dividing by ${a}: ${y + b} ÷ ${a} = ${x}.`,
        `Check it forwards: ${x} × ${a} = ${a * x}, then ${a * x} − ${b} = ${y}.`,
      ],
    },
    figure: machineGrid([{ boxes: ops.map(opText), values: ['?', '', String(y)] }]),
    axes: axesFor(rows(y, false)),
    control: {
      name: 'output',
      verb: 'try',
      offAxes: true,
      prompt: 'Choose any output, and watch it go back through the machine to its input. The machine above then '
        + 'runs that input forwards, as a check.',
      hint: `Any whole number from ${fmt(S2_DOMAIN.min)} to ${S2_DOMAIN.max}, negatives too.`,
      domain: S2_DOMAIN,
      suggest: [50, -10],
      render: (drawn, current) => machineGrid(rows(drawn[current] ?? y, true)),
      label: v => `output ${fmt(v)}`,
      row: v => {
        const input = inputFor(ops, v)
        return [fmt(v), fmt(input), `${fmt(input)} × ${a} − ${b} = ${fmt(v)}`]
      },
      coverage: drawn => {
        if (!drawn.some(v => v < 0)) return 'Now try a negative output: does the machine still run backwards?'
        return new Set(drawn).size < 2 ? 'Try one other output as well.' : null
      },
    },
    observe: { headers: ['output', 'input', 'check, forwards'] },
    conclude: {
      sentence: ['To go backwards through a machine, undo each box with its ', ', starting from the ', '.'],
      slots: [
        {
          options: ['opposite operation', 'same operation'],
          correct: 0,
          diagnosis: [
            '',
            `The same operation again takes the number further away: − ${b} after − ${b} takes off ${2 * b}. `
              + `Your backwards machine put the ${b} back on.`,
          ],
          misconception: ['', ''],
        },
        {
          options: ['last box', 'first box'],
          correct: 0,
          diagnosis: [
            '',
            `The − ${b} was done last, so it sits next to the output: it is the first box the output meets on `
              + 'the way back.',
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
      ],
      because: 'Going backwards, the output meets the boxes in reverse order, so the box done last is undone first. '
        + `And each box is undone by its opposite: adding undoes taking away, and dividing undoes multiplying — so `
        + `− ${b} is undone by + ${b}, then × ${a} by ÷ ${a}.`,
    },
    naming: {
      term: 'inverse',
      means: `The inverse of an operation is the one that undoes it: + ${b} is the inverse of − ${b}, and ÷ ${a} is `
        + `the inverse of × ${a}. Your backwards machine was the machine with every box swapped for its inverse, in `
        + 'reverse order.',
      elsewhere: '*Inverse* is from the Latin for *turned around*, as in *invert*. A film run backwards undoes what '
        + 'happened, the last thing first.',
      onThePaper: '"Work out the input" with the output given. Draw the backwards machine beside the machine, one box '
        + 'at a time, and check your input by running it forwards.',
    },
    check: [{
      questionId: Q_INPUT,
      because: 'Input from output through × then −: the section exactly. Its traps run it forwards, keep the '
        + 'machine\'s order, repeat a box instead of undoing it, or undo one box only.',
    }],
  }
}

// ─── Stage 3: the missing box ────────────────────────────────────────────────
//
// The paper's missing-box question: x → [× ?] → [+ b] → y. It is section 2
// put to use. Everything after the gap can be undone from the output, so the
// student works back from y through the + b box to y − b — the number the
// missing box has to make — and then asks what turns x into it. Written on one
// line it is an equation, x × ? + b = y, which is where section 4 ends.
//
// The student puts numbers of their own in the missing box and watches what
// each does to x, against the target. Under the gap, the output works back
// through − b, so the number the box has to make is always on the page.

/** [x, k, b]: x → × k → + b → y. Three different numbers; every trap is a different terminating number. */
export const S3 = [[4, 5, 3], [2, 5, 9], [8, 2, 6], [2, 4, 7]] as const

export const S3_DOMAIN = { min: -20, max: 20, step: 1 }

/** The wrong missing numbers section 3 names, for x → × ? → + b → y. */
export function missingTraps(x: number, b: number, y: number) {
  return {
    /** The output divided by the input, the + b still in it. */
    keptAdd: y / x,
    /** The b added on again before dividing. */
    addedAgain: (y + b) / x,
    /** Stopped at the gap: the number out of the missing box, not the box. */
    atTheGap: y - b,
    /** The gap's number and the input divided the wrong way round. */
    upsideDown: x / (y - b),
    /** What would be added to the input to make the gap's number. */
    added: y - b - x,
    /** Undone in the machine's own order: divide first, then take b off. */
    machineOrder: y / x - b,
  }
}

function stageMissing(p: Params): Stage {
  const [x, k, b] = S3[p.s3]
  const ops = [times(k), plus(b)]
  const y = run(ops, x)[2]
  const gap = y - b
  const t = missingTraps(x, b, y)
  /** The student's box on top, run forwards; under it, the output worked back to the gap. */
  const rows = (m: number | null, animate: boolean): MachineRow[] => [
    m === null
      ? { heading: 'The machine', boxes: ['× ?', opText(plus(b))], values: [String(x), '', '?'], unknown: [0] }
      : {
        ...forwardRow([times(m), plus(b)], x, `With × ${fmt(m)} in the box`),
        ...(animate ? { start: START } : {}),
      },
    {
      heading: `Back from ${y}`,
      boxes: ['', opText(minus(b))],
      hidden: [0],
      values: ['', fmt(gap), fmt(y)],
      back: true,
      ...(animate ? { start: START + 3 * 0.6 + 0.4 } : {}),
    },
  ]
  return {
    title: 'The missing box',
    ask: `${x} goes into this machine and ${y} comes out. The first box multiplies by a number, but the number is `
      + 'missing. What is it?',
    figure: machineGrid([{ boxes: ['× ?', opText(plus(b))], values: [String(x), '', String(y)], unknown: [0] }]),
    axes: axesFor(rows(null, false)),
    predict: {
      prompt: 'The missing number is…',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'missing number =',
          answer: k,
          right: `${k} is right.`,
          traps: [
            {
              value: t.keptAdd,
              response: `${fmt(t.keptAdd)} divides ${y} by ${x} with the + ${b} still in it. The + ${b} box comes `
                + 'after the missing one, so it is undone first.',
            },
            {
              value: t.addedAgain,
              response: `${fmt(t.addedAgain)} puts the ${b} on again before dividing. The machine added ${b}, so `
                + 'going back, it is taken off.',
            },
            {
              value: t.atTheGap,
              response: `${fmt(t.atTheGap)} is the number that comes out of the missing box. The box multiplies ${x} `
                + 'by something to make it.',
            },
            {
              value: t.upsideDown,
              response: `${fmt(t.upsideDown)} is ${x} divided by ${gap}: the wrong way round. ${x} times the missing `
                + `number makes ${gap}.`,
            },
            {
              value: t.added,
              response: `${fmt(t.added)} is what would be added to ${x} to make ${gap}. This box multiplies.`,
            },
            {
              value: t.machineOrder,
              response: `${fmt(t.machineOrder)} undoes the boxes in the machine's own order: the divide first. The `
                + `+ ${b} was done last, so it is the first thing undone.`,
            },
          ],
          other: typed => `${typed} isn't it: put ${x} through × ${typed}, then + ${b}, and ${y} does not come out.`,
        }],
      },
      right: `× ${k}: ${x} × ${k} + ${b} makes ${y}.`,
      explain: [
        `The + ${b} box comes after the missing one, so undo it first: ${y} − ${b} = ${gap}.`,
        `So the missing box turns ${x} into ${gap}: ${gap} ÷ ${x} = ${k}.`,
        `Check it forwards: ${x} × ${k} = ${gap}, then ${gap} + ${b} = ${y}.`,
      ],
    },
    control: {
      name: 'missing number',
      verb: 'try',
      offAxes: true,
      prompt: `Put a number of your own in the missing box, and watch what it does to ${x}. Underneath, ${y} works `
        + `back through the + ${b} box.`,
      hint: `Any whole number from ${fmt(S3_DOMAIN.min)} to ${S3_DOMAIN.max}, negatives too.`,
      domain: S3_DOMAIN,
      suggest: [10, 1],
      render: (drawn, current) => machineGrid(rows(drawn[current] ?? null, true)),
      label: v => `× ${fmt(v)}`,
      row: v => [`× ${fmt(v)}`, fmt(x * v), fmt(x * v + b), x * v + b === y ? 'yes' : 'no'],
      coverage: drawn => {
        if (!drawn.includes(k)) return `Keep trying: which number in the box makes ${y} come out?`
        return new Set(drawn).size < 2 ? 'Now try a number that does not work, to compare.' : null
      },
      found: () => `Only × ${k} made ${y}: it turns ${x} into ${gap}, the number ${y} works back to.`,
    },
    observe: { headers: ['the box', `${x} becomes`, 'output', `makes ${y}?`] },
    conclude: {
      sentence: ['To find a missing box, work back from ', ' as far as the gap. The missing box turns ',
        ' into the number you reach.'],
      slots: [
        {
          options: ['the output', 'the input'],
          correct: 0,
          diagnosis: [
            '',
            `${x} goes straight into the missing box, so nothing between them can be undone. The + ${b} box is `
              + `between the gap and ${y}.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
        {
          options: ['what arrives at it', 'the output'],
          correct: 0,
          diagnosis: [
            '',
            `${y} has been through the + ${b} box as well. The missing box only does the first part: it turns ${x} `
              + `into ${gap}.`,
          ],
          misconception: ['', ''],
        },
      ],
      because: `Everything after the gap can be undone, so working back from ${y} through the + ${b} box reaches `
        + `${gap}: the number the missing box has to make. What is left is one box on its own, ${x} in and ${gap} `
        + `out, and × ${k} is what does that.`,
    },
    check: [{
      questionId: Q_MISSING,
      because: 'The section exactly: × ? then + b, with new numbers. Its traps leave the + b in, undo it the wrong '
        + 'way, stop at the gap, or divide the wrong way round.',
    }],
  }
}

// ─── Stage 4: letters in ─────────────────────────────────────────────────────
//
// n goes in, and the expression is built box by box. The student sets the two
// boxes and sees both orders at once: × first gives an + b, + first gives
// a(n + b). The bracket is section 1's lesson written down — the add that
// comes first is multiplied too.

/** [a, b]: the machine predicted on is + b, then × a. a ≠ b. */
export const S4 = [[3, 2], [4, 5], [5, 3], [2, 7]] as const

export const S4_DOMAIN = { min: 1, max: 12, step: 1 }
/** A number the working checks the expression with: never a number in any machine. */
const CHECK_N = 10

function stageLetters(p: Params): Stage {
  const [a, b] = S4[p.s4]
  const plusFirst = [plus(b), times(a)]
  const [, , e] = expressions(plusFirst)
  const wrongOrder = expressions([times(a), plus(b)])[2]
  const bidmas = `n + ${b} × ${a}`
  const rows = (ma: number, ab: number, start?: number): MachineRow[] => {
    const mf = [times(ma), plus(ab)]
    const pf = [plus(ab), times(ma)]
    return [
      { heading: `Multiply first: ${machineName(mf)}`, boxes: mf.map(opText), values: expressions(mf), ...(start !== undefined ? { start } : {}) },
      { heading: `Add first: ${machineName(pf)}`, boxes: pf.map(opText), values: expressions(pf), ...(start !== undefined ? { start } : {}) },
    ]
  }
  const at = CHECK_N
  return {
    title: 'Letters in',
    ask: `A letter can go into a machine too: n, which could stand for any number. This machine adds ${b}, then multiplies `
      + `by ${a}. What comes out?`,
    predict: {
      prompt: 'Out comes…',
      on: {
        kind: 'choice',
        options: [e, wrongOrder, bidmas],
        correct: 0,
        wrong: [
          '',
          `${wrongOrder} multiplies n by ${a} first, then adds ${b}: the boxes the other way round.`,
          `${bidmas} means n + ${a * b}. A multiply is done before an add, so only the ${b} is multiplied by ${a}, `
            + 'not n.',
        ],
      },
      right: `${e}: all of n + ${b} is multiplied by ${a}.`,
      explain: [
        `n goes in, and the first box adds ${b}: out comes n + ${b}.`,
        `The second box multiplies all of that by ${a}, written ${e}.`,
        `Check with a number: put in ${at}. The machine gives ${at} + ${b} = ${at + b}, then ${at + b} × ${a} = `
          + `${a * (at + b)} — and ${e} with n = ${at} is ${a} × ${at + b} = ${a * (at + b)} too.`,
      ],
    },
    figure: machineGrid([{ boxes: plusFirst.map(opText), values: ['n', '', '?'] }]),
    axes: axesFor(rows(a, b)),
    control: {
      name: 'the machine',
      verb: 'try',
      offAxes: true,
      inputs: ['multiply by', 'add'],
      inputUnit: ['', ''],
      prompt: 'Set the two boxes yourself. Both orders are drawn: the multiply first, and the add first. Watch '
        + 'what comes out of each when n goes in.',
      hint: `Whole numbers from ${S4_DOMAIN.min} to ${S4_DOMAIN.max}; multiply by 2 or more.`,
      domain: S4_DOMAIN,
      valid: v => (splitInputs(v, 2)[0] < 2 ? 'Multiplying by 1 changes nothing: multiply by 2 or more.' : null),
      suggest: [joinInputs([10, 1]), joinInputs([2, 9])],
      render: (drawn, current) => {
        const [ma, ab] = drawn[current] === undefined ? [a, b] : splitInputs(drawn[current], 2)
        return machineGrid(rows(ma, ab, START))
      },
      label: v => {
        const [ma, ab] = splitInputs(v, 2)
        return `× ${ma} and + ${ab}`
      },
      row: v => {
        const [ma, ab] = splitInputs(v, 2)
        return [`× ${ma} and + ${ab}`, expressions([times(ma), plus(ab)])[2], expressions([plus(ab), times(ma)])[2]]
      },
      coverage: drawn => (new Set(drawn).size < 2 ? 'Try another pair of boxes, to compare.' : null),
    },
    observe: { headers: ['the boxes', 'multiply first', 'add first'] },
    conclude: {
      sentence: ['When the add comes first, the expression needs ', ' round the add. When the multiply comes first, it needs ', '.'],
      slots: [
        {
          options: ['a bracket', 'nothing'],
          correct: 0,
          diagnosis: [
            '',
            `Without one, ${wrongOrder} multiplies only the n by ${a}. The add-first machine multiplied all of n + ${b}.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
        {
          options: ['no bracket', 'a bracket too'],
          correct: 0,
          diagnosis: [
            '',
            `Multiplying first gives ${a}n, and then the ${b} is added to that: ${wrongOrder}. With a bracket, `
              + `${e} would add the ${b} before multiplying.`,
          ],
          misconception: ['', ''],
        },
      ],
      because: 'An expression is the machine written on one line. A multiply is done before an add, so '
        + `${wrongOrder} already means "× ${a} first, then + ${b}". When the add comes first, the bracket keeps `
        + `n + ${b} together until all of it is multiplied.`,
    },
    naming: {
      term: 'an expression',
      means: `What comes out of the machine when a letter goes in. ${e} is the whole machine on one line, its boxes `
        + 'in order.',
      elsewhere: '*Express* means to put into words, as in *expressing an opinion*: an expression puts the machine '
        + 'into letters and numbers.',
      onThePaper: '"The input is n. Write an expression for the output." And when the paper gives the output too, the '
        + 'expression becomes an equation — solving it is running the machine backwards, which is where solving '
        + 'linear equations starts.',
    },
    check: [{
      questionId: Q_EXPRESSION,
      because: 'n through + b then × a: the bracket this section is about. Its traps leave it out, multiply only '
        + 'the number, or add where the box multiplies.',
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const functionMachinesInvestigation: Investigation = {
  skillId: 'function_machines',
  title: 'Function Machines',
  invite: 'you put numbers through machines forwards and backwards, find a missing box, and see what comes out '
    + 'when a letter goes in.',
  underConstruction: 'New, and still being checked.',
  outcomes: {
    lead: 'A function machine does the same operations, in order, to whatever goes in. It is on almost every '
      + 'Foundation paper: find the output, find the input, fill in a missing box, or write what comes out when a '
      + 'letter goes in.',
    // calculate, find (apply); explain (understand); write (remember); distinguish (analyse).
    points: [
      'calculate the output of a machine, going through its boxes in order',
      'find the input from the output, using inverse operations in reverse order',
      'find a missing number in a machine, working back from the output to the gap',
      'write the output as an expression when a letter goes in',
    ],
  },
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3] },
  },
  build: p => [stageThrough(p), stageBackwards(p), stageMissing(p), stageLetters(p)],
  /** The paper's own pair: forwards, then backwards, in one question. */
  transferQuestionIds: [Q_BOTH_WAYS],
  questionSections: {
    // The handover: its hard part, the input from the output, is section 2.
    [Q_BOTH_WAYS]: 2,
  },
}

