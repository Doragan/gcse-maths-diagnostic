import type { Block, Investigation, NamedWrong, Params, SolveStep, Stage, TypedPart } from './types'
import { apply, fmt, inverse, machineGrid, opText, run, runBack, type Op } from '../../lib/skills/machine'
import {
  growTriangle, pairRow, pairToSquare, patterns, patternTen, stones, termsRow, triangles, triangular,
} from '../../lib/skills/sequenceFigures'

// ─────────────────────────────────────────────────────────────────────────────
// Sequences — the fifteenth investigation (plan approved 2026-12-27).
//
// The first of two lessons: this one goes from term to term, and the nth term
// (its own skill, with solving equations as a prerequisite) is the next. The
// 33 coded GCSE Foundation papers carry 58 marks on this skill, and the five
// sections are the ways they ask it:
//
//   1. Finding the rule — what takes each term to the next, checked on every
//      step, then used for the next term or a missing one.
//   2. Rules with two steps — run forwards, then back, where the last step is
//      undone first. The student runs two people's answers to see who is right.
//   3. Adding the two before — the Fibonacci kind, forwards and back.
//   4. Square and triangular numbers — the dots behind the names.
//   5. Pattern 10 without drawing — nine steps on from Pattern 1, not ten.
//
// No section has boxes to try numbers in (review of standard form, 2026-12-27):
// the page did the thinking. Every step here is one the student decides or
// works out.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** "Find the next term in the sequence" (d1, published): adds or takes away, some below 0. */
const Q_NEXT = '321580e4-cb6d-4f9e-a3c6-d558ae8ba553'
/** The missing term of a multiplying sequence (d2, DRAFT — scripts/draft-sequences.ts, A). */
export const Q_GAP = '9ed8c961-64ed-446c-880f-2e6026a1f65c'
/** The third term from a two-step rule (d2, DRAFT — B). */
export const Q_TWO_STEP = '97e1d64d-ee65-47f6-acb4-a4d99fe1d73f'
/** The first term from a two-step rule and the second (d3, DRAFT — C). */
export const Q_BACK = '721b31c0-2fbc-473d-8348-daf672ec043a'
/** The first term of a Fibonacci-type sequence (d2, DRAFT — D). */
export const Q_FIRST = 'a0b5a516-7a43-4e0d-be0e-ce856dd0890a'
/** A later triangular number (d2, DRAFT — E). */
export const Q_TRIANGULAR = 'c508f8fa-702d-4ff7-a48c-e24b1ad91a20'
/** A later pattern, from a picture of the first three (d2, DRAFT — F). */
export const Q_PATTERN = 'a76c8133-46b1-4106-8fae-46f20c829b86'
/** A Fibonacci-type sequence in letters, given its fifth term (d4, exam, DRAFT — G). */
export const Q_LETTERS = '1ddb8166-97f6-41cf-9bdb-c74cec50be73'
/** Five game levels in a sequence, two of them known, and their total (d4, DRAFT — H): the handover. */
export const Q_GAME = '2db09f6d-e181-4d17-ab73-a9fb7fc87731'
/** Counters for the next two triangle patterns, from a picture of the ones before (d3, DRAFT). */
export const Q_COUNTERS = 'dcfbc5d5-b54e-48e7-a172-8141260db7c6'

/** Find an expression for the nth term (d3, published): the next lesson's. */
const Q_NTH = 'b843c912-a69f-4460-bc09-a2921bc3b241'
/** Which term is this value? (d3, exam, published): steps from the first term, counted backwards. */
const Q_WHICH = '4c0e94c1-4bec-4dcb-a7fa-e59c576f22aa'

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const list = (xs: readonly (number | string)[]) => xs.map(x => (typeof x === 'number' ? fmt(x) : x)).join(', ')

export const GAP = '□'


/** Named wrong numbers that are neither the answer nor each other. */
function named(answer: number, all: readonly NamedWrong<number>[]): NamedWrong<number>[] {
  return all.filter((w, k) => w.value !== answer && all.findIndex(o => o.value === w.value) === k)
}

/** A box for a number: "before [answer] after". */
export function typed(before: string, answer: number, after: string, move: string, wrong: readonly NamedWrong<number>[], nudge?: string): SolveStep {
  return {
    move,
    line: `${before}${fmt(answer)}${after}`,
    ask: { kind: 'type', before, answer, after, wrong: named(answer, wrong), ...(nudge ? { nudge } : {}) },
  }
}

/** The same traps for a prediction's typed answer. */
export const traps = (answer: number, all: readonly { value: number; response: string }[]): TypedPart['traps'] =>
  all.filter((w, k) => w.value !== answer && all.findIndex(o => o.value === w.value) === k)

// ─── Section 1: finding the rule ─────────────────────────────────────────────
//
// 3, 6, … could be adding 3 or multiplying by 2, and nothing on the page says
// which until there is a third term. That is the slip on the papers' own
// "2, 4, 8, 16": the first step read as "add 2" and carried on.

/** a: the sequence starts a, 2a. */
export const S1_START = [3, 5, 4, 6] as const
/** [first term, how much is taken away]: four terms above 0, the fifth below it. The fourth is 2, not 1, or "1 − 8 = −7" gives the next term away. */
export const S1_DOWN = [[20, 6], [17, 5], [23, 7], [26, 8]] as const
/** [first term, multiplier]: five terms with the fourth missing. None starts at 1, or its second term is the multiplier too. */
export const S1_GAP = [[2, 3], [4, 5], [5, 3], [10, 3]] as const

function stageRule(p: Params): Stage {
  const a = S1_START[p.s1]
  const doubling = [a, 2 * a, 4 * a, 8 * a]
  const [top, less] = S1_DOWN[p.s1]
  const down = [0, 1, 2, 3].map(k => top - k * less)
  const below = top - 4 * less
  const last = down[3]
  const [g, m] = S1_GAP[p.s1]
  const gap = [0, 1, 2, 3, 4].map(k => g * m ** k)

  const more: Block = {
    kind: 'solve',
    label: 'More terms',
    intro: 'Here is how this sequence goes on. Now there is enough to tell.',
    start: `${list(doubling)}, …`,
    showMe: true,
    steps: [
      {
        move: 'It works for every step',
        line: `The rule is: multiply by 2`,
        ask: {
          kind: 'choose',
          prompt: 'What is the rule?',
          wrong: [
            {
              line: `The rule is: add ${a}`,
              why: `Adding ${a} takes ${a} to ${2 * a}, but it takes ${2 * a} to ${3 * a}. The third term is ${4 * a}.`,
              misconception: '',
            },
            {
              line: `The rule is: add ${2 * a}`,
              why: `Adding ${2 * a} takes ${2 * a} to ${4 * a}, but try it on the first term: ${a} + ${2 * a} is ${3 * a}, not ${2 * a}.`,
              misconception: '',
            },
          ],
        },
      },
      typed(`${list(doubling)}, `, 16 * a, '', 'Use the rule on the last term', [
        {
          value: 12 * a,
          why: `${12 * a} adds ${4 * a}, the same as the last step. But the steps are not all the same size: they are + ${a}, + ${2 * a}, + ${4 * a}.`,
          misconception: '',
        },
        { value: 9 * a, why: `${9 * a} adds ${a}. That rule only worked for the first step.`, misconception: '' },
      ]),
    ],
    after: `${8 * a} × 2 = ${16 * a}.`,
  }

  const falling: Block = {
    kind: 'solve',
    label: 'Going down',
    intro: 'A different sequence. This time the question asks for the rule in words, as well as the next term.',
    start: `${list(down)}, …`,
    showMe: true,
    figure: at => termsRow(
      [...down.map(fmt), at > 1 ? fmt(below) : GAP],
      [0, 1, 2, 3].map(() => (at > 0 ? `− ${less}` : '?')),
    ),
    steps: [
      {
        move: 'It says what to do, and how much by',
        line: `Subtract ${less}`,
        ask: {
          kind: 'choose',
          prompt: '"Write down the term-to-term rule." Which answer gets the mark?',
          wrong: [
            { line: `${less}`, why: `${less} is how much each step is, but not whether to add it or take it away.`, misconception: '' },
            { line: 'It goes down', why: 'That is true of the sequence, but it does not say how much by.', misconception: '' },
            {
              line: `n − ${less}`,
              why: `In a rule with n in it, n is the term's place in the sequence. The first term would be 1 − ${less} = ${fmt(1 - less)}, and here it is ${top}.`,
              misconception: '',
            },
          ],
        },
      },
      typed(`${list(down)}, `, below, '', `Take ${less} away from ${last}`, [
        {
          value: -below,
          why: `${-below} is the right size, but ${last} is less than ${less}, so taking ${less} away goes past 0.`,
          misconception: 'sign_error',
        },
        { value: 0, why: '0 is where you get to part of the way through the step. A sequence can carry on past it.', misconception: 'sign_error' },
        { value: last + less, why: `${last + less} goes back up. This sequence goes down.`, misconception: 'sign_error' },
      ]),
    ],
    after: `${last} − ${less} = ${fmt(below)}. The rule doesn't stop at 0.`,
  }

  const hole: Block = {
    kind: 'solve',
    label: 'A term missing',
    intro: 'Find the rule from the terms you can see, then use it to fill the gap.',
    start: list([gap[0], gap[1], gap[2], GAP, gap[4]]),
    showMe: true,
    figure: at => termsRow(
      [String(gap[0]), String(gap[1]), String(gap[2]), at > 1 ? String(gap[3]) : GAP, String(gap[4])],
      [0, 1, 2, 3].map(() => (at > 0 ? `× ${m}` : '?')),
    ),
    steps: [
      typed(`${gap[1]} × `, m, ` = ${gap[2]}`, 'Find what takes the second term to the third', [
        {
          value: gap[2] - gap[1],
          why: `${gap[2] - gap[1]} is what you add to ${gap[1]} to get ${gap[2]}. The step from ${gap[0]} to ${gap[1]} is a different size, so this sequence does not add.`,
          misconception: '',
        },
      ]),
      typed('The missing term is ', gap[3], '', 'Use the rule on the term before the gap', [
        {
          value: gap[2] + gap[2] - gap[1],
          why: `${gap[2] + gap[2] - gap[1]} adds ${gap[2] - gap[1]} again, as if every step were the same size.`,
          misconception: '',
        },
        {
          value: (gap[2] + gap[4]) / 2,
          why: `${(gap[2] + gap[4]) / 2} is halfway between ${gap[2]} and ${gap[4]}. That would be right if the sequence added the same amount each time.`,
          misconception: '',
        },
      ]),
    ],
    after: `${gap[2]} × ${m} = ${gap[3]}. Check it with the term after the gap: ${gap[3]} × ${m} = ${gap[4]}.`,
  }

  return {
    title: 'Finding the rule',
    ask: `Each number in a sequence is called a term. The first two terms of this one are ${a} and ${2 * a}. `
      + 'What is the next term?',
    predict: {
      prompt: `${a}, ${2 * a}, …`,
      on: {
        kind: 'choice',
        options: ['You can\'t tell yet', String(3 * a), String(4 * a)],
        correct: 0,
        wrong: [
          '',
          `${3 * a} is next if the rule is "add ${a}". Is that the only rule that takes ${a} to ${2 * a}?`,
          `${4 * a} is next if the rule is "multiply by 2". Is that the only rule that takes ${a} to ${2 * a}?`,
        ],
      },
      right: 'You need to see another term first.',
      explain: [
        `${a} + ${a} = ${2 * a}, so the rule could be "add ${a}". Then the sequence is ${a}, ${2 * a}, ${3 * a}, …`,
        `${a} × 2 = ${2 * a}, so it could be "multiply by 2" instead. Then it is ${a}, ${2 * a}, ${4 * a}, …`,
      ],
    },
    blocks: [more, falling, hole],
    conclude: {
      sentence: ['To find the rule, look for what you need to ', ' each term to turn it into the next. Check that it works for ', '.'],
      slots: [
        {
          options: ['do to', 'add to'],
          correct: 0,
          diagnosis: ['', `Not every sequence adds. ${list(doubling)} multiplies by 2, and ${list(down)} goes down.`],
          misconception: ['', ''],
        },
        {
          options: ['every step you can see', 'the first step'],
          correct: 0,
          diagnosis: ['', `"Add ${a}" worked for the first step of ${list(doubling)}, and gave the wrong next term.`],
          misconception: ['', ''],
        },
      ],
      because: `On the first step, "add ${a}" and "multiply by 2" both worked. The third term, ${4 * a}, showed it was "multiply by 2". Once you have the `
        + 'rule, use it to find the next term, or one that is missing.',
    },
    naming: {
      term: 'the term-to-term rule',
      means: 'What you do to one term to get the next one, such as "subtract '
        + `${less}" or "multiply by ${m}".`,
      elsewhere: 'School terms come in order, one after another: autumn, spring, summer. The terms of a sequence do too.',
      onThePaper: 'A sequence that adds or subtracts the same number each time is called linear, or arithmetic. One that multiplies by the same '
        + 'number each time is called geometric.',
    },
    check: [
      {
        questionId: Q_NEXT,
        because: 'The next term when the same number is added or taken away, often going below 0.',
        avoidNumbersOf: list(down),
      },
      {
        questionId: Q_GAP,
        because: 'A gap in a sequence that multiplies. Its traps are the section\'s: add the last step again, or go halfway.',
        avoidNumbersOf: list(gap),
      },
    ],
  }
}

// ─── Section 2: rules with two steps ─────────────────────────────────────────
//
// "Subtract 1, then multiply by 5" (AQA, June 2023), and then the harder half:
// "add 20, then divide by 2 … the second term is 50 … work out the first".

const plus = (by: number): Op => ({ kind: '+', by })
const minus = (by: number): Op => ({ kind: '−', by })
const times = (by: number): Op => ({ kind: '×', by })

const WORDS: Record<Op['kind'], string> = { '+': 'add', '−': 'subtract', '×': 'multiply by', '÷': 'divide by', '²': 'square' }
/** "multiply by 2, then add 3". */
export const ruleText = (ops: readonly Op[]): string => ops.map(op => `${WORDS[op.kind]} ${op.by}`).join(', then ')

/** What a rule makes of a term. */
const next = (ops: readonly Op[], v: number): number => run(ops, v)[ops.length]

/** [the rule, the first term], to find the third. */
export const S2_ON: readonly (readonly [readonly Op[], number])[] = [
  [[times(2), plus(3)], 4],
  [[times(3), minus(4)], 5],
  [[minus(2), times(4)], 5],
  [[plus(1), times(3)], 2],
]
/** [the number added or taken away, the multiplier, the first term]: that step first. The wrong way back is a whole number too. */
export const S2_BACK: readonly (readonly [readonly [Op, Op], number])[] = [
  [[plus(6), times(3)], 8],
  [[plus(4), times(2)], 7],
  [[minus(4), times(2)], 9],
  [[plus(8), times(4)], 3],
]
/** The student's own, multiplying first. */
export const S2_OWN: readonly (readonly [readonly [Op, Op], number])[] = [
  [[times(2), minus(10)], 13],
  [[times(3), minus(6)], 8],
  [[times(2), plus(8)], 5],
  [[times(3), plus(6)], 5],
]

/** Undoing the steps in the rule's own order, first one first. */
export const undoneInOrder = (ops: readonly Op[], v: number): number => run(ops.map(inverse), v)[ops.length]

/** "(12 + 6) × 3", for a rule that adds or subtracts and then multiplies. */
const written = ([first, second]: readonly [Op, Op], v: number): string => `(${v} ${first.kind} ${first.by}) ${second.kind} ${second.by}`

function stageTwoSteps(p: Params): Stage {
  const [ops, t1] = S2_ON[p.s2]
  const t2 = next(ops, t1)
  const t3 = next(ops, t2)
  const swapped = [...ops].reverse()

  const [back, b1] = S2_BACK[p.s2]
  const b2 = next(back, b1)
  const ali = undoneInOrder(back, b2)
  const [undoFirst, undoLast] = [inverse(back[0]), inverse(back[1])]
  /** The multiply done before the bracket: only the number added is multiplied. */
  const noBracket = (v: number) => apply({ kind: back[0].kind, by: back[0].by * back[1].by }, v)
  const tryIt = (who: string, v: number, move: string): SolveStep => typed(`${who}: ${written(back, v)} = `, next(back, v), '', move, [
    {
      value: noBracket(v),
      why: `${fmt(noBracket(v))} multiplies only the ${back[0].by} by ${back[1].by}. The rule multiplies everything you have after the first step.`,
      misconception: 'steps_in_wrong_order',
    },
    {
      value: apply(back[0], v),
      why: `${fmt(apply(back[0], v))} is only the first step of the rule. There is a multiply to do as well.`,
      misconception: 'stopped_one_step_early',
    },
  ])

  const test: Block = {
    kind: 'solve',
    label: 'Who is right?',
    intro: `Another sequence has the rule "${ruleText(back)}". Its second term is ${b2}. What was its first term? Ali says ${ali} and Beth says ${b1}. `
      + 'Put each answer through the rule to find out.',
    start: `First term → ${ruleText(back)} → ${b2}`,
    showMe: true,
    steps: [
      tryIt('Ali', ali, `Start from ${ali}: ${ruleText(back)}`),
      tryIt('Beth', b1, `Start from ${b1}: ${ruleText(back)}`),
    ],
    after: `The second term is ${b2}, so Beth's ${b1} is right and Ali's ${ali} is not. You can always check a first term this way.`,
  }

  const why: Block = {
    kind: 'compare',
    label: 'How they did it',
    intro: `Both started from ${b2} and undid the rule, "${ruleText(back)}".`,
    start: `Second term: ${b2}`,
    methods: [
      {
        name: 'Ali',
        lines: [
          { move: `undo "${ruleText([back[0]])}"`, line: `${b2} ${opText(undoFirst)} = ${fmt(apply(undoFirst, b2))}` },
          { move: `undo "${ruleText([back[1]])}"`, line: `${fmt(apply(undoFirst, b2))} ${opText(undoLast)} = ${ali}` },
        ],
      },
      {
        name: 'Beth',
        lines: [
          { move: `undo "${ruleText([back[1]])}"`, line: `${b2} ${opText(undoLast)} = ${fmt(apply(undoLast, b2))}` },
          { move: `undo "${ruleText([back[0]])}"`, line: `${fmt(apply(undoLast, b2))} ${opText(undoFirst)} = ${b1}` },
        ],
      },
    ],
    question: {
      prompt: 'What did Beth get right that Ali didn\'t?',
      options: [
        'Beth undid the last step of the rule first',
        'Beth undid the first step of the rule first',
        'Beth used the opposite of each step',
      ],
      correct: 0,
      wrong: [
        '',
        `The first step of the rule is "${ruleText([back[0]])}". It was Ali who undid that one first.`,
        'So did Ali. They both used the same two opposites, but not in the same order.',
      ],
      misconception: ['', 'steps_in_wrong_order', ''],
    },
    explain: [
      `The ${b2} came out of "${ruleText([back[1]])}", so that is the step to undo first: ${b2} ${opText(undoLast)} = ${fmt(apply(undoLast, b2))}.`,
      `The ${fmt(apply(undoLast, b2))} came out of "${ruleText([back[0]])}": ${fmt(apply(undoLast, b2))} ${opText(undoFirst)} = ${b1}.`,
      'It is like shoes and socks: the socks went on first, but the shoes come off first.',
    ],
  }

  const [own, o1] = S2_OWN[p.s2]
  const o2 = next(own, o1)
  const half = apply(inverse(own[1]), o2)
  const forwardRow = { boxes: own.map(opText), values: ['?', '', String(o2)] }
  const [oBack, oMid, oIn] = runBack(own, o2)
  const yours: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: `This sequence has the rule "${ruleText(own)}". Its second term is ${o2}. Work back to the first.`,
    start: `First term → ${ruleText(own)} → ${o2}`,
    showMe: true,
    figure: at => machineGrid(at === 0
      ? [forwardRow]
      : [forwardRow, { boxes: own.map(op => opText(inverse(op))), values: [oIn, oMid, oBack].map(fmt), back: true, start: 0.3 }]),
    steps: [
      typed('The first term is ', o1, '', `Undo both steps, starting from ${o2}`, [
        {
          value: undoneInOrder(own, o2),
          why: `${fmt(undoneInOrder(own, o2))} undoes the first step of the rule before the last. Which step did the ${o2} come out of?`,
          misconception: 'steps_in_wrong_order',
        },
        {
          value: next(own, o2),
          why: `${fmt(next(own, o2))} uses the rule forwards from ${o2}, so it is the third term.`,
          misconception: 'answered_a_different_quantity',
        },
        {
          value: half,
          why: `${fmt(half)} has only one of the two steps undone.`,
          misconception: 'stopped_one_step_early',
        },
      ]),
    ],
    after: `${o2} ${opText(inverse(own[1]))} = ${fmt(half)}, and ${fmt(half)} ${opText(inverse(own[0]))} = ${o1}. `
      + `Check it forwards: ${o1} ${opText(own[0])} = ${fmt(apply(own[0], o1))}, and ${fmt(apply(own[0], o1))} ${opText(own[1])} = ${o2}.`,
  }

  return {
    title: 'Rules with two steps',
    links: [{ text: 'the function machines lesson', skillId: 'function_machines' }],
    ask: 'A rule can have two steps, like the machines in the function machines lesson. '
      + `The first term of a sequence is ${t1}, and its term-to-term rule is "${ruleText(ops)}". What is the third term?`,
    predict: {
      prompt: `First term: ${t1}. Rule: ${ruleText(ops)}.`,
      on: {
        kind: 'numbers',
        parts: [{
          label: 'Third term =',
          answer: t3,
          right: `${t3} is right.`,
          traps: traps(t3, [
            { value: t2, response: `${t2} is the second term. Put it through the rule again to get the third.` },
            { value: next(ops, t3), response: `${next(ops, t3)} is the fourth term, one use of the rule too many: ${t1} is the first term already.` },
            {
              value: next(swapped, next(swapped, t1)),
              response: `${fmt(next(swapped, next(swapped, t1)))} does the two steps the other way round. The rule says ${WORDS[ops[0].kind]} ${ops[0].by} first.`,
            },
          ]),
          other: v => `${v} isn't it. Put ${t1} through both steps to get the second term, then put that through both steps.`,
        }],
      },
      right: `The sequence starts ${list([t1, t2, t3])}.`,
      explain: [
        `Second term: ${t1} ${opText(ops[0])} = ${fmt(apply(ops[0], t1))}, then ${fmt(apply(ops[0], t1))} ${opText(ops[1])} = ${t2}.`,
        `Third term: ${t2} ${opText(ops[0])} = ${fmt(apply(ops[0], t2))}, then ${fmt(apply(ops[0], t2))} ${opText(ops[1])} = ${t3}.`,
      ],
    },
    blocks: [test, why, yours],
    conclude: {
      sentence: ['To get the next term, do both steps ', '. To get back to the term before, do the opposite of each step, ', '.'],
      slots: [
        {
          options: ['in the order the rule says', 'in whichever order is easier'],
          correct: 0,
          diagnosis: [
            '',
            `The other way round, ${t1} goes to ${fmt(next(swapped, t1))} and not to ${t2}.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
        {
          options: ['starting with the last one', 'starting with the first one'],
          correct: 0,
          diagnosis: ['', `That is what Ali did, and ${ali} went to ${next(back, ali)}, not ${b2}.`],
          misconception: ['', 'steps_in_wrong_order'],
        },
      ],
      because: 'The term you have is what came out of the last step, so that is the first thing to undo. And you can always check a term you have worked '
        + 'back to: put it through the rule, and you should get the term you started from.',
    },
    check: [
      {
        questionId: Q_TWO_STEP,
        because: 'The third term from a two-step rule. Its traps stop a term early, go one too far, or swap the steps.',
        avoidNumbersOf: list([...ops.map(o => o.by), t2, t3]),
      },
      {
        questionId: Q_BACK,
        because: 'The first term from the second. Its traps undo in the wrong order, undo one step only, or go forwards.',
        avoidNumbersOf: list([...own.map(o => o.by), ...back.map(o => o.by), o1, o2, b1, b2]),
      },
    ],
  }
}

// ─── Section 3: adding the two before ────────────────────────────────────────
//
// Not told, found: the steps are not all the same, and nor is there a number to
// multiply by, so section 1's rules both fail. Then the papers' harder half, a
// missing FIRST term, which needs a subtraction (OCR, June 2024), and one with
// a negative (AQA, November 2024).

/** The first two terms, four shown. */
export const S3_ON = [[5, 9], [4, 7], [3, 8], [6, 8]] as const
/** The first two terms, the first one missing. */
export const S3_BACK = [[4, 9], [2, 8], [5, 11], [3, 10]] as const
/** The first two terms, the second negative. */
export const S3_NEGATIVE = [[6, -10], [4, -9], [7, -12], [3, -11]] as const

/** `count` terms, each the two before it added. */
export function addsTwo([a, b]: readonly [number, number], count: number): number[] {
  const out = [a, b]
  while (out.length < count) out.push(out[out.length - 1] + out[out.length - 2])
  return out
}

function stageTwoBefore(p: Params): Stage {
  const [a, b, c, d, e] = addsTwo(S3_ON[p.s3], 5)
  const [m1, m2, m3, m4] = addsTwo(S3_BACK[p.s3], 4)
  const [n1, n2, n3, n4] = addsTwo(S3_NEGATIVE[p.s3], 4)

  const missing: Block = {
    kind: 'solve',
    label: 'The one before',
    intro: 'This sequence works the same way, but its first term is missing.',
    start: list([GAP, m2, m3, m4]),
    showMe: true,
    figure: at => pairRow([at > 1 ? String(m1) : GAP, ...[m2, m3, m4].map(String)], at === 0 ? 1 : 0),
    steps: [
      {
        move: 'The first two terms add to make the third',
        line: `${GAP} + ${m2} = ${m3}`,
        ask: {
          kind: 'choose',
          prompt: 'Which of these is true of the missing term?',
          wrong: [
            { line: `${m2} + ${m3} = ${GAP}`, why: `${m2} + ${m3} makes the term that comes after them, ${m4}. The missing term comes before.`, misconception: '' },
            { line: `${GAP} + ${m3} = ${m4}`, why: `${m4} is made from the two terms just before it, and the missing one is not one of those.`, misconception: '' },
          ],
        },
      },
      typed('The first term is ', m1, '', `What do you add to ${m2} to get ${m3}?`, [
        {
          value: 2 * m2 - m3,
          why: `${2 * m2 - m3} goes back from ${m2} by as much as it goes up to ${m3}, as if every step were the same size. They aren't in this sequence.`,
          misconception: '',
        },
        { value: m2 + m3, why: `${m2 + m3} is ${m2} + ${m3}. That goes forwards, to a term you already have.`, misconception: 'answered_a_different_quantity' },
      ]),
    ],
    after: `${m3} − ${m2} = ${m1}. Check it forwards: ${m1} + ${m2} = ${m3}.`,
  }

  const negative: Block = {
    kind: 'solve',
    label: 'With a negative',
    intro: 'The same kind of sequence again. Add the two terms before, whatever sign they have.',
    start: `${list([n1, n2])}, …`,
    showMe: true,
    steps: [
      typed(`${n1} + (${fmt(n2)}) = `, n3, '', 'Add the first two terms', [
        { value: n1 - n2, why: `${n1 - n2} is ${n1} + ${-n2}, with the minus sign left off.`, misconception: 'sign_error' },
        { value: -n3, why: `${-n3} is the right size. But ${fmt(n2)} is further below 0 than ${n1} is above it, so which side of 0 is the answer?`, misconception: 'sign_error' },
        { value: n2 - n1, why: `${fmt(n2 - n1)} is ${fmt(n2)} − ${n1}. The ${n1} is added, not taken away.`, misconception: 'sign_error' },
      ]),
      typed(`${fmt(n2)} + (${fmt(n3)}) = `, n4, '', 'Now add the second and the third', [
        { value: n2 - n3, why: `${fmt(n2 - n3)} is ${fmt(n2)} + ${-n3}, with the second minus sign left off.`, misconception: 'sign_error' },
        { value: -n4, why: `${-n4} is the right size, but adding two negative numbers doesn't make a positive one.`, misconception: 'sign_error' },
        { value: n1 + n3, why: `${fmt(n1 + n3)} adds the first and third terms. Use the two just before the one you want.`, misconception: '' },
      ]),
    ],
    after: `The sequence starts ${list([n1, n2, n3, n4])}.`,
  }

  return {
    title: 'Adding the two before',
    ask: `Here is a sequence with a different kind of rule: ${list([a, b, c, d])}, … What is the next term?`,
    predict: {
      prompt: `${list([a, b, c, d])}, …`,
      on: {
        kind: 'numbers',
        parts: [{
          label: 'Next term =',
          answer: e,
          right: `${e} is right.`,
          traps: traps(e, [
            {
              value: 2 * d - c,
              response: `${2 * d - c} adds ${d - c}, the same as the last step. But the steps are + ${b - a}, + ${c - b}, + ${d - c}, so they are not all the same.`,
            },
            { value: 2 * d, response: `${2 * d} is double ${d}. Doubling doesn't work for the terms before that.` },
            { value: a + b + c + d, response: `${a + b + c + d} adds up all four terms. Try that on the terms you have: does ${a} + ${b} + ${c} make ${d}?` },
          ]),
          other: v => `${v} isn't it. How could you make ${c} from the terms before it? Does that work for ${d} too?`,
        }],
      },
      right: `Each term comes from the two in front of it: ${c} and ${d} make ${e}.`,
      explain: [
        `${a} + ${b} = ${c}, and ${b} + ${c} = ${d}.`,
        `So the next one is ${c} + ${d} = ${e}.`,
      ],
    },
    blocks: [missing, negative],
    conclude: {
      sentence: ['To get the next term, ', '. To find a missing first term, ', '.'],
      slots: [
        {
          options: ['add the last two terms', 'add the last step again'],
          correct: 0,
          diagnosis: ['', `The last step here was + ${d - c}, and adding it again gave ${2 * d - c}, not ${e}.`],
          misconception: ['', ''],
        },
        {
          options: ['subtract the second term from the third', 'add the second and third terms'],
          correct: 0,
          diagnosis: ['', `${m2} + ${m3} made ${m4}, the term after them.`],
          misconception: ['', ''],
        },
      ],
      because: 'The first two terms add to make the third. So if you know the second and the third, the first is the difference between them.',
    },
    naming: {
      term: 'a Fibonacci-type sequence',
      means: `One where each term is the two before it added together, like ${list([a, b, c, d, e])}. The Fibonacci sequence itself starts 1, 1, 2, 3, 5, 8, 13.`,
      elsewhere: 'Count the spirals on a pine cone, one way round and then the other, and you usually get two numbers next to each other in 1, 1, 2, 3, 5, 8, 13. '
        + 'Fibonacci was a mathematician from Pisa, in Italy, about 800 years ago.',
      onThePaper: 'The question usually gives you the rule: "each term is found by adding the previous two terms". Previous means the ones just before.',
    },
    check: [
      {
        questionId: Q_FIRST,
        because: 'The missing first term. Its traps go forwards, or take the last step away as if the sequence were linear.',
        avoidNumbersOf: list([m1, m2, m3, m4]),
      },
      {
        questionId: Q_LETTERS,
        challenge: true,
        note: 'This sequence has letters in it. Each term is still the two before it added together.',
        because: 'The papers\' harder form (Edexcel, June 2025): add on to the fifth term in letters, then solve.',
      },
    ],
  }
}

// ─── Section 4: square and triangular numbers ────────────────────────────────
//
// The dots are the names. A triangle grows by a row one longer than the last,
// which is why 1, 3, 6, 9 is not one (OCR, June 2025), and two triangles next
// to each other in the list fit together into a square (OCR, June 2023).

/** Which square number the rule asks for. */
export const S4_NTH = [10, 12, 11, 20] as const

type Claim = { terms: readonly number[]; of: 'square' | 'triangular'; true: boolean }
/** Four lists to judge, one at a time: two that are what they say, and two that only start that way. */
export const S4_CLAIMS: readonly (readonly Claim[])[] = [
  [
    { terms: [1, 3, 6, 9], of: 'triangular', true: false },
    { terms: [16, 25, 36, 49], of: 'square', true: true },
    { terms: [2, 4, 8, 16], of: 'square', true: false },
    { terms: [10, 15, 21, 28], of: 'triangular', true: true },
  ],
  [
    { terms: [1, 3, 5, 7], of: 'triangular', true: false },
    { terms: [9, 16, 25, 36], of: 'square', true: true },
    { terms: [4, 8, 12, 16], of: 'square', true: false },
    { terms: [6, 10, 15, 21], of: 'triangular', true: true },
  ],
  [
    { terms: [3, 6, 9, 12], of: 'triangular', true: false },
    { terms: [25, 36, 49, 64], of: 'square', true: true },
    { terms: [1, 2, 4, 8], of: 'square', true: false },
    { terms: [15, 21, 28, 36], of: 'triangular', true: true },
  ],
  [
    { terms: [1, 3, 6, 12], of: 'triangular', true: false },
    { terms: [4, 9, 16, 25], of: 'square', true: true },
    { terms: [2, 4, 6, 8], of: 'square', true: false },
    { terms: [3, 6, 10, 15], of: 'triangular', true: true },
  ],
]

export const isSquare = (n: number) => Number.isInteger(Math.sqrt(n))
export const isTriangular = (n: number) => isSquare(8 * n + 1)

function judge({ terms, of, true: yes }: Claim): SolveStep {
  const steps = terms.slice(1).map((t, k) => t - terms[k])
  const out = terms.filter(t => !(of === 'square' ? isSquare(t) : isTriangular(t)))
  const move = of === 'square'
    ? yes
      ? terms.map(t => `${Math.sqrt(t)} × ${Math.sqrt(t)}`).join(', ')
      : `No whole number times itself makes ${out[0]}`
    : yes
      ? `The steps are + ${steps.join(', + ')}, one more each time`
      : `The steps are + ${steps.join(', + ')}, so the rows don't grow by one each time`
  const why = of === 'square'
    ? yes
      ? 'They don\'t have to start from 1. Try to write each one as a number times itself.'
      : 'Some of them are square numbers. Try to write every one of them as a number times itself.'
    : yes
      ? 'They don\'t have to start from 1. Work out the steps: could each one be a new row of dots?'
      : 'Work out the steps between them. Each new row of a triangle has one more dot than the last.'
  return {
    move,
    line: `${list(terms)}: ${yes ? 'yes' : 'no'}`,
    ask: {
      kind: 'choose',
      prompt: `${list(terms)}: are these all ${of} numbers?`,
      yesNo: yes ? 'Yes' : 'No',
      wrong: [{ line: `${list(terms)}: ${yes ? 'no' : 'yes'}`, why, misconception: '' }],
    },
  }
}

function stageDots(p: Params): Stage {
  const n = S4_NTH[p.s1]
  const figure = triangles(4)
  const grow: Block = {
    kind: 'solve',
    label: 'Two more',
    intro: 'Carry on. The picture shows each triangle once you have worked it out, with its new row filled in.',
    start: `${list([1, 2, 3, 4, 5].map(triangular))}, …`,
    showMe: true,
    figure: at => growTriangle(5 + at, at > 0),
    steps: [
      typed('The sixth triangular number is ', triangular(6), '', 'Add on the next row', [
        { value: 20, why: '20 adds 5, the same as the last row. How long is the row under a row of 5?', misconception: '' },
        { value: 30, why: '30 is double 15. The new row is not as big as the whole triangle.', misconception: '' },
        { value: 6, why: '6 is only the new row. The rows above it count too.', misconception: '' },
      ]),
      typed('The seventh triangular number is ', triangular(7), '', 'And the row after that', [
        { value: 27, why: '27 adds 6, the same as the last row. The next row is longer than that.', misconception: '' },
        { value: 26, why: '26 adds 5. The rows are getting longer, not staying at 5.', misconception: '' },
        { value: 7, why: '7 is only the new row. The rows above it count too.', misconception: '' },
      ]),
    ],
    after: '15 + 6 = 21, and 21 + 7 = 28. Each triangular number is the one before it and a new row.',
  }

  const claims: Block = {
    kind: 'solve',
    label: 'Is it what it says?',
    intro: 'Square numbers are the numbers you get from a square of dots: 1 × 1, 2 × 2, 3 × 3 and so on. Decide about each of these lists.',
    start: 'Square, triangular or neither?',
    steps: S4_CLAIMS[p.s1].map(judge),
    after: 'A list can start the right way and still be something else, so check every number in it.',
  }

  const pairs: Block = {
    kind: 'solve',
    label: 'Two triangles together',
    intro: 'Now add two triangular numbers that are next to each other in the list. The second triangle is turned round to fit against the first.',
    start: 'Triangular numbers: 1, 3, 6, 10, …',
    showMe: true,
    figure: at => (at === 0 ? pairToSquare(2, false) : pairToSquare(Math.min(at, 3) + 1, true)),
    steps: [
      typed('1 + 3 = ', 4, '', 'Count the dots in both triangles', []),
      typed('3 + 6 = ', 9, '', 'The next two', []),
      typed('6 + 10 = ', 16, '', 'And the next two', []),
      {
        move: 'Two triangles fit together to make a square',
        line: '4, 9 and 16 are square numbers',
        ask: {
          kind: 'choose',
          prompt: 'What kind of numbers do you get?',
          wrong: [
            { line: '4, 9 and 16 are triangular numbers', why: 'The triangular numbers go 1, 3, 6, 10, 15, 21. None of 4, 9 and 16 is there.', misconception: '' },
            { line: '4, 9 and 16 are even numbers', why: 'One of them is odd. Look at the shape the two triangles make.', misconception: '' },
          ],
        },
      },
    ],
    after: 'The two triangles make 2 rows of 2, then 3 rows of 3, then 4 rows of 4.',
  }

  return {
    title: 'Square and triangular numbers',
    ask: 'These dots are set out in triangles. The numbers of dots are 1, 3, 6 and 10. How many dots are in the next triangle?',
    axes: { x: figure.x, y: figure.y },
    figure,
    predict: {
      prompt: 'Think about what gets added each time.',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'Dots in the next triangle =',
          answer: 15,
          right: '15 is right.',
          traps: [
            { value: 14, response: '14 adds 4, the same as the last step. Is the new row the same length as the row above it?' },
            { value: 13, response: '13 adds 3. The last step was already bigger than that.' },
            { value: 20, response: '20 is double 10. The new row is not as big as the whole triangle.' },
            { value: 5, response: '5 is only the new row. The rows above it count too.' },
          ],
          other: v => `${v} isn't it. Picture the next triangle: how many dots are in its new bottom row?`,
        }],
      },
      right: 'These are the triangular numbers.',
      explain: [
        'The steps are + 2, + 3 and + 4: the new row at the bottom each time.',
        'The next row has 5 dots, and 10 + 5 = 15.',
      ],
    },
    blocks: [grow, claims, pairs],
    conclude: {
      sentence: [`The ${n}th square number is `, '. To carry on the triangular numbers, you add ', '.'],
      slots: [
        {
          options: [`${n} × ${n}`, `${n} × 2`],
          correct: 0,
          diagnosis: ['', `${n} × 2 is only two rows of ${n}. A square with ${n} rows has ${n} dots in every row.`],
          misconception: ['', 'power_confused_with_multiply'],
        },
        {
          options: ['one more each time', 'the same number each time'],
          correct: 0,
          diagnosis: ['', 'Adding 4 again after 10 gave 14, and the next triangle has 15.'],
          misconception: ['', ''],
        },
      ],
      because: `You can go straight to a square number: ${n} rows of ${n} is ${n * n} dots. A triangle's rows are all different, 1, 2, 3 and so on, so you `
        + 'build its number up a row at a time.',
    },
    naming: {
      term: 'square numbers and triangular numbers',
      means: 'The numbers of dots in squares and in triangles: 1, 4, 9, 16, 25, … and 1, 3, 6, 10, 15, …',
      elsewhere: 'The ten pins in a bowling alley stand in a triangle, and so do the fifteen reds at the start of a game of snooker.',
      onThePaper: '"Write down the name of this sequence", "Write down the missing square number", or "Draw the 5th triangular number".',
    },
    check: [{
      questionId: Q_TRIANGULAR,
      because: 'A triangular number further on than any in the section. Its traps add the same step again, stop one short, or square instead.',
    }],
  }
}

// ─── Section 5: Pattern 10 without drawing ───────────────────────────────────
//
// OCR, June 2024: "Without drawing, work out how many dots are in Pattern 10."
// Two slips: ten steps instead of nine, and doubling Pattern 5. The familiar
// case first, stepping stones, in the same figures: 9 jumps to the tenth.

/** [dots in Pattern 1, dots added each time]. */
export const S5_PATTERN = [[5, 3], [7, 4], [6, 5], [8, 3]] as const
/** [first term, step, which term]: the steps come to a round number. */
export const S5_FAR = [[9, 4, 21], [12, 5, 21], [3, 6, 31], [10, 4, 51]] as const

/** What each slip makes of term `n` of a sequence starting at a and adding d. */
export const farTraps = (a: number, d: number, n: number) => ({
  /** A step too many: n steps, not n − 1. */
  asManySteps: a + n * d,
  /** Only the steps, without the term they start from. */
  onlySteps: (n - 1) * d,
  /** n steps and nothing to start from. */
  lotsOf: n * d,
  /** The first term as many times as its place. */
  timesFirst: n * a,
  /** The term halfway there, doubled. */
  doubledHalf: 2 * (a + (Math.floor(n / 2) - 1) * d),
})

function stagePattern(p: Params): Stage {
  const [a, d] = S5_PATTERN[p.s2]
  const ten = a + 9 * d
  const five = a + 4 * d
  const twenty = a + 19 * d
  const t = farTraps(a, d, 10)
  const row = stones()

  const pattern: Block = {
    kind: 'solve',
    label: 'Pattern 10',
    intro: 'Now use that on a pattern of dots. There is no need to draw them all.',
    start: `Pattern 1 has ${a} dots. Each pattern has ${d} more than the one before.`,
    showMe: true,
    figure: at => (at === 0 ? patterns(a, d) : patternTen(a, d)),
    steps: [
      typed('Pattern 10 has ', ten, ' dots', 'Start from Pattern 1 and count the steps to Pattern 10', [
        { value: t.asManySteps, why: `${t.asManySteps} adds ${d} ten times. How many steps is it from Pattern 1 to Pattern 10? Think of the stones.`, misconception: '' },
        { value: t.doubledHalf, why: `${t.doubledHalf} is double Pattern 5, which has ${five}. Is Pattern 2 double Pattern 1?`, misconception: '' },
        { value: t.timesFirst, why: `${t.timesFirst} is ten lots of ${a}. Only Pattern 1 has ${a} dots, and ${d} are added each time after that.`, misconception: '' },
        { value: t.onlySteps, why: `${t.onlySteps} is the dots added on the way. The dots of Pattern 1 are still there too.`, misconception: 'stopped_at_an_intermediate' },
        { value: t.lotsOf, why: `${t.lotsOf} is ten lots of ${d}. Pattern 1 has ${a} dots, not ${d}.`, misconception: '' },
      ]),
    ],
    after: `Nine steps of ${d} is ${9 * d}, and ${a} + ${9 * d} = ${ten}.`,
  }

  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Jo wants Pattern 20 of the same dots. Which is the first line that is wrong?',
    start: `Pattern 1 has ${a} dots. Each pattern has ${d} more than the one before.`,
    lines: [
      { move: 'Pattern 1 to Pattern 10 is 9 steps', line: `9 × ${d} = ${9 * d}` },
      { move: 'Add them to Pattern 1', line: `Pattern 10: ${a} + ${9 * d} = ${ten}` },
      { move: '20 is double 10', line: `Pattern 20: 2 × ${ten} = ${2 * ten}` },
    ],
    wrongAt: 2,
    notHere: [
      `There are 9 steps from Pattern 1 to Pattern 10, and each one adds ${d}.`,
      `Pattern 1's ${a} dots and the ${9 * d} added since: that is Pattern 10.`,
      '',
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `Doubling counts Pattern 1's ${a} dots twice, and misses a step`,
        `Pattern 20 is 10 more than Pattern 10, so it has ${ten + 10} dots`,
        'Pattern 20 has to be drawn to find out',
      ],
      correct: 0,
      wrong: [
        '',
        `${ten + 10} adds one dot for each pattern. Each pattern adds ${d}.`,
        'It can be worked out the way Pattern 10 was, by counting steps.',
      ],
      misconception: ['', '', ''],
    },
    fix: [
      `Two lots of Pattern 10 would be ${a} + ${a} dots and 18 steps. Pattern 20 has ${a} dots and 19 steps.`,
      `Pattern 20: ${a} + 19 × ${d} = ${a} + ${19 * d} = ${twenty}.`,
      `You can see it at the start as well: Pattern 2 has ${a + d} dots, which is not double ${a}.`,
    ],
  }

  const [f, s, n] = S5_FAR[p.s2]
  const far = f + (n - 1) * s
  const ft = farTraps(f, s, n)
  const yours: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'It works for any sequence that adds the same number each time.',
    start: `${list([f, f + s, f + 2 * s, f + 3 * s])}, …`,
    showMe: true,
    steps: [
      typed(`Term number ${n} is `, far, '', `Count the steps from the first term to term number ${n}`, [
        { value: ft.asManySteps, why: `${ft.asManySteps} uses ${n} steps. The first term is ${f} before you take any.`, misconception: '' },
        { value: ft.onlySteps, why: `${ft.onlySteps} is only the steps. They start from the first term, ${f}.`, misconception: 'stopped_at_an_intermediate' },
        { value: ft.lotsOf, why: `${ft.lotsOf} is ${n} lots of ${s}. The sequence starts at ${f}, not at ${s}.`, misconception: '' },
        { value: ft.timesFirst, why: `${ft.timesFirst} is ${n} lots of ${f}. Only the first term is ${f}, and it goes up by ${s} each time after that.`, misconception: '' },
      ]),
    ],
    after: `${n - 1} steps of ${s} is ${(n - 1) * s}, and ${f} + ${(n - 1) * s} = ${far}.`,
  }

  return {
    title: 'Pattern 10 without drawing',
    links: [{ text: 'The nth term lesson', skillId: 'finding_the_nth_term' }],
    intro: 'So far you have gone from one term to the next. This section jumps a long way ahead in one go.',
    ask: 'Ten stepping stones are in a row. You are standing on the first one. How many jumps does it take to get to stone 10?',
    axes: { x: row.x, y: row.y },
    figure: row,
    predict: {
      prompt: 'From stone 1 to stone 10…',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'It takes',
          unit: 'jumps',
          answer: 9,
          right: '9 is right.',
          traps: [
            { value: 10, response: '10 is how many stones there are. You are on the first one before you jump.' },
            { value: 11, response: '11 is more than there are stones. Each jump takes you on by one stone.' },
            { value: 8, response: '8 is how many stones there are between the first and the last. You still have to jump onto the last one.' },
          ],
          other: v => `${v} isn't it. Try a smaller one: how many jumps does it take to get from stone 1 to stone 3?`,
        }],
      },
      right: 'There is one jump for every stone after the first.',
      explain: [
        'One jump gets you to stone 2, two jumps to stone 3, and three to stone 4.',
        'So it is 9 jumps to stone 10.',
      ],
    },
    blocks: [pattern, jo, yours],
    conclude: {
      sentence: ['The number of steps from the first term to the 10th term is ', '. So the 10th term is ', '.'],
      slots: [
        {
          options: ['9, one less than its place', '10, the same as its place'],
          correct: 0,
          diagnosis: ['', `Ten steps gave ${t.asManySteps} dots, one step past Pattern 10.`],
          misconception: ['', ''],
        },
        {
          options: ['the first term and 9 steps', 'twice the 5th term'],
          correct: 0,
          diagnosis: ['', `Pattern 5 has ${five} dots and Pattern 10 has ${ten}, which is not double.`],
          misconception: ['', ''],
        },
      ],
      because: 'You have the first term before you take any steps. So the 10th term is 9 steps on, the 50th is 49 steps on, and so on, as long as every '
        + 'step is the same size. The nth term lesson turns this into a rule for any term.',
    },
    check: [{
      questionId: Q_PATTERN,
      because: 'A later pattern from a picture of the first three, as OCR and AQA ask it. Its traps take a step too many, or double.',
      avoidNumbersOf: list([a, d, ten, f, s, n]),
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const sequencesInvestigation: Investigation = {
  skillId: 'sequences',
  title: 'Sequences',
  invite: 'you work out the rule behind a list of numbers, then use it to go forwards, backwards and a long way ahead.',
  underConstruction: 'This lesson is new and still being reviewed. Its checks may change.',
  outcomes: {
    lead: 'A sequence is a list of numbers that follows a rule. If you can find the rule, you can carry the list on, fill in a gap, or jump a long way ahead '
      + 'without writing everything out.',
    points: [
      'describe the rule a sequence follows',
      'calculate terms from a rule with two steps',
      'deduce the term before the ones you are given',
      'recognise square and triangular numbers',
      'find a term a long way ahead',
    ],
  },
  parameters: {
    // Three draws, two of them read by two sections far apart (s1: 1 and 4; s2: 2 and 5; s3: 3), as in standard form.
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3] },
  },
  build: p => [stageRule(p), stageTwoSteps(p), stageTwoBefore(p), stageDots(p), stagePattern(p)],
  transferQuestionIds: [Q_GAME],
  questionSections: {
    // Levels 2 and 5 are known: how many steps between them, and what each is worth.
    [Q_GAME]: 5,
    // The next two triangular numbers, added.
    [Q_COUNTERS]: 4,
    // Counting steps from the first term, read backwards. Its own working uses the nth term.
    [Q_WHICH]: 5,
    // The nth term is the next lesson's, not this one's.
    [Q_NTH]: null,
  },
}
