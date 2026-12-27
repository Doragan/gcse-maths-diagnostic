import type { Block, Investigation, NamedWrong, Params, Stage, WrongLine } from './types'
import {
  numberText, ordinaryText, readDecimal, sfText, sup, timesTen, type Exact,
} from '../../lib/skills/standardForm'
import { addPieces, blocks, comparePieces } from '../../lib/skills/standardFormFigures'

// ─────────────────────────────────────────────────────────────────────────────
// Standard form — the fourteenth investigation (design approved 2026-12-22).
//
// The first lesson on a skill that already has a worked example, which stays:
// the lesson is what standard form IS and why it works, and the worked example
// is how to convert, multiply and divide, line by line. The lesson opens first
// and hands on to it (lib/skills/skillEntry.ts, `followOnFor`).
//
// One idea runs through it: the power is the SIZE of the piece, and the first
// number is HOW MANY pieces you have.
//
//   1. What it is — the topic stands apart from the rest of the course, so it
//      starts from why anyone would want it (review, 2026-12-22): two planets'
//      distances with no gaps, which nobody can compare at a glance. Then the
//      words that already do the same job, 4.5 billion; one number written
//      three ways, which is why one way had to be agreed; and a calculator.
//   2. Small numbers — the ladder of 10s on down past 10⁰, signed off in the
//      Higher indices lesson. A negative power is a small number, not a
//      negative one.
//   3. Bigger or smaller — the power decides, since ten small pieces make one
//      of the next size and the first number is always less than 10.
//   4. Adding — only pieces of the same size can be counted together.
//   5. Multiplying — every block in the answer is the same size, whatever the
//      two powers were. That is why multiplying needs no matching.
//
// Adding and ordering are taught nowhere else on the site, and are 23 of the
// 120 marks coded on the skill.
//
// "First number", not "front number": the worked example's own words.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** "Write a000 in standard form" (d2, published). */
const Q_BIG = '0270e0be-ffc7-4505-bb47-5904ec89ee1d'
/** "Write 0.000a in standard form" (d2, published). */
const Q_SMALL = 'bb6a2963-f67c-4042-9365-9834c8efe025'
/** Four numbers in order, positive and negative powers (d3, DRAFT). Its traps ignore the signs, or go by the first numbers. */
const Q_ORDER = '95394239-96e4-4c4b-a569-a2f7a96028c1'
/** Four in order, two with equal powers and one an ordinary decimal (d4, DRAFT). */
const Q_ORDER_MIXED = '83c724d8-1f30-42a5-8906-6fc503b5c02e'
/** Add two, their powers one apart (d3, DRAFT). Its traps add the first numbers as they stand. */
const Q_ADD = '4dd9006d-df3b-45c6-b170-04cf68ec4f7b'
/** Add two with negative powers, passing 10 (d4, DRAFT). */
const Q_ADD_NEGATIVE = 'db6cd8f7-35c5-430e-a684-c88e7c99ce39'
/** Multiply two, the first number passing 10 (d3, DRAFT). */
const Q_MULTIPLY = '9dc18c05-9099-4328-b687-f93cfd2c1374'
/** Add an ordinary number to one in standard form, as the papers ask it (d3, DRAFT): the handover. */
const Q_HANDOVER = '86e4cbc6-cffd-4646-b34f-1d0c0c25791a'

/** Standard form to an ordinary number: a positive power (DRAFT), a negative one (DRAFT). */
const Q_TO_ORDINARY = '4ced4407-5813-4aca-8bc5-8e9c675ab891'
const Q_TO_ORDINARY_SMALL = 'a42d3333-7c1b-41a8-856e-4d7d4d7d4779'
/** Multiply, no putting right (DRAFT); and with negative powers (DRAFT). */
const Q_MULTIPLY_PLAIN = 'a95eebeb-8750-4d9b-8e6c-b46fd4d2acaa'
const Q_MULTIPLY_NEGATIVE = 'bb0aaaa1-aa19-4507-9ead-185a27cf89cc'
/** Dividing (all DRAFT): the worked example's to teach. */
const Q_DIVIDE = '7aedc199-b3d5-4ac8-81a5-40798ede9728'
const Q_DIVIDE_NEGATIVE = '8d20da9e-f0f4-4307-b17f-b2f1d20522d2'
const Q_PLANET_MOON = '498bcd60-dd0e-4a63-bf64-81574740340a'
/** How far light goes in some minutes (exam, published): its hard part is minutes into seconds. */
const Q_LIGHT = '5eca9cc8-635c-4be6-98b8-afe0164347ed'
/** Repeated growth, answered in standard form (exam, published): its hard part is the growth. */
const Q_GROWTH = '92719acd-3362-462b-a594-32dc9d6cd82b'

// ─── Writing numbers ─────────────────────────────────────────────────────────

/** A number in standard form as its two parts: [first number, power]. */
type Written = readonly [string, number]
/** The same with a whole first number. */
type Pieces = readonly [number, number]

const dec = (s: string): Exact => readDecimal(s)!
/** 7.8 × 10¹¹ as an ordinary number, in threes: 780 000 000 000. */
export const ord = (first: number | string, power: number): string => ordinaryText(timesTen(dec(String(first)), power))
/** The same with no gaps at all: 780000000000. */
const bare = (first: number | string, power: number): string => ord(first, power).replace(/\s/g, '')
const sf = (first: number | string, power: number): string => sfText(String(first), power)
/** 10¹¹. */
const ten = (power: number): string => `10${sup(power)}`
/** A real minus: −4. */
const minus = (n: number): string => String(n).replace('-', '−')
/** (2 × 10⁴). */
const bracket = (first: number, power: number): string => `(${sf(first, power)})`

/** Any whole number in standard form: 2 600 000 → ['2.6', 6]. */
export function toStandard(n: number): [string, number] {
  const e = dec(String(n))
  const power = e.digits.length - 1 + e.exp
  return [ordinaryText(timesTen(e, -power)), power]
}
/** A whole number written in standard form: 2.6 × 10⁶. */
const std = (n: number): string => sf(...toStandard(n))

/** a × 10^p, held as a whole number: every one used here is well inside what a number holds exactly. */
const value = (a: number, p: number): number => a * 10 ** p

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

// ─── Section 1: what it is, and why ──────────────────────────────────────────
//
// Nothing is being worked out: it is a way of WRITING a number, and that is the
// first thing to land. The planets are A and B until they are answered, or
// knowing which is further from the Sun would do instead of reading the
// numbers. The nearer one always starts with the bigger figures, so going by
// those is wrong on every draw.

/** [nearer, its distance, further, its distance], each [first number, power], in metres (NASA, rounded). */
export const S1_PLANETS = [
  ['Jupiter', ['7.8', 11], 'Neptune', ['4.5', 12]],
  ['Mars', ['2.3', 11], 'Saturn', ['1.4', 12]],
  ['Jupiter', ['7.8', 11], 'Uranus', ['2.9', 12]],
  ['Jupiter', ['7.8', 11], 'Saturn', ['1.4', 12]],
] as const

/** [first number, power]: the number written three ways. Small enough to multiply out by eye. */
export const S1_NUMBER = [['6.3', 4], ['2.9', 5], ['8.1', 4], ['5.4', 5]] as const

/** [what is said, first number, 'million' or 'billion']. */
export const S1_WORDS = [
  ['Algeria covers about 2.4 million square kilometres', '2.4', 'million'],
  ['The Earth is about 4.5 billion years old', '4.5', 'billion'],
  ['About 2.8 million people live in Rome', '2.8', 'million'],
  ['Greenland covers about 2.2 million square kilometres', '2.2', 'million'],
] as const

/** [a, b]: a million × b million on a calculator, passing 10 so the answer needs standard form. */
export const S1_CALCULATOR = [[4, 7], [6, 3], [9, 4], [4, 3]] as const

const TOO_SMALL = 'less than 1'
const JUST_RIGHT = 'at least 1 and less than 10'

/** A number as someone might write it: 630 × 10². */
export type Way = { first: string; power: number }

/**
 * [first, power] written three ways: first number too big, in standard form,
 * and first number too small. The biggest first number has the smallest power.
 */
export const waysToWrite = ([first, power]: Written): Way[] =>
  [power - 2, power, power + 1].map(v => ({ first: ordinaryText(timesTen(dec(first), power - v)), power: v }))

function stageWhat(p: Params): Stage {
  const [near, [nf, np], far, [ff, fp]] = S1_PLANETS[p.s1]
  const [a, b] = [bare(nf, np), bare(ff, fp)]
  const n: Written = S1_NUMBER[p.s1]
  const big = ord(...n)
  const [said, wf, word] = S1_WORDS[p.s1]
  const wp = word === 'million' ? 6 : 9
  const [ca, cb] = S1_CALCULATOR[p.s1]
  const cp = 13
  const cf = String((ca * cb) / 10)
  const million = ord(1, 6)

  // Each of the three is this number, so there is no biggest. Ali's has the
  // biggest first number and Cara's the biggest power: neither one settles it
  // while people may write a number however they like. That is what the one
  // agreed way is for (review, 2026-12-27; it replaced trying powers from 1 to
  // 9, where the page found every first number and said which kind it was).
  const [ali, beth, cara] = waysToWrite(n)
  const written = ({ first, power }: Way): string => `${first} × ${ten(power)}`
  const worked = (name: string, { first, power }: Way): string => `${name}: ${first} × ${ord(1, power)} = ${big}.`

  const ways: Block = {
    kind: 'compare',
    label: 'Three numbers',
    intro: 'Ali, Beth and Cara each write down a number. They all write it like this:',
    start: 'a number × a power of 10',
    methods: [
      { name: 'Ali', lines: [{ move: '', line: written(ali) }] },
      { name: 'Beth', lines: [{ move: '', line: written(beth) }] },
      { name: 'Cara', lines: [{ move: '', line: written(cara) }] },
    ],
    question: {
      prompt: 'Who wrote the biggest number?',
      options: ['Nobody: all three are equal', 'Ali', 'Beth', 'Cara'],
      correct: 0,
      wrong: [
        '',
        `Ali has the biggest first number, ${ali.first}, but also the smallest power of 10 to multiply it by.`,
        'Beth has neither the biggest first number nor the biggest power. The number is no bigger than the other two.',
        `Cara has the biggest power of 10, but also the smallest first number, ${cara.first}, to multiply it by.`,
      ],
      misconception: ['', 'compared_unlike_quantities', '', 'compared_unlike_quantities'],
    },
    explain: [
      worked('Ali', ali),
      worked('Beth', beth),
      worked('Cara', cara),
      'It is one number, written three ways, and you can\'t see that at a glance. If everybody chose their own way, numbers '
        + 'would be hard to compare.',
      `So everybody has agreed on one way, and it is Beth's: ${written(beth)}. That is standard form. "Standard" means the way `
        + 'everybody uses.',
    ],
  }

  const words: Block = {
    kind: 'solve',
    label: 'You do it already',
    intro: `Nobody writes out all the zeros in ${ord(wf, wp)}. People say "${wf} ${word}", and the word stands for the zeros. `
      + 'A power of 10 can stand for them too. The first line is done for you.',
    start: said,
    showMe: true,
    steps: [
      { move: 'Three 10s multiplied: 10 × 10 × 10', line: `A thousand is 1000 = ${ten(3)}` },
      {
        move: 'Each 10 multiplied puts one more zero on the 1',
        line: `A million is ${million} = 10 to the power 6`,
        ask: {
          kind: 'type',
          before: `A million is ${million} = 10 to the power `,
          answer: 6,
          after: '',
          wrong: [
            {
              value: 7,
              why: `7 is the number of figures in ${million}, the 1 included. The power is how many 10s are multiplied, one `
                + 'for each zero.',
              misconception: 'converted_with_the_wrong_factor',
            },
          ],
        },
      },
      {
        move: 'A billion is a thousand million, so it has three more zeros than a million',
        line: `A billion is ${ord(1, 9)} = 10 to the power 9`,
        ask: {
          kind: 'type',
          before: `A billion is ${ord(1, 9)} = 10 to the power `,
          answer: 9,
          after: '',
          wrong: [
            {
              value: 10,
              why: `10 is the number of figures in ${ord(1, 9)}, the 1 included. The power is how many 10s are multiplied, `
                + 'one for each zero.',
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: 12,
              why: '12 is the power for a million million. A billion is a thousand million.',
              misconception: 'converted_with_the_wrong_factor',
            },
          ],
        },
      },
      {
        move: `Put the power of 10 where the word ${word} was`,
        line: `${wf} ${word} = ${wf} × 10 to the power ${wp}`,
        ask: {
          kind: 'type',
          before: `${wf} ${word} = ${wf} × 10 to the power `,
          answer: wp,
          after: '',
          wrong: [
            {
              value: wp - 1,
              why: `${wp - 1} is the number of zeros in ${ord(wf, wp)}. That is what goes with ${wf.replace('.', '')}, not `
                + `with ${wf}: here ${wf} is multiplied by a whole ${word}.`,
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: wp === 6 ? 9 : 6,
              why: `${wp === 6 ? 9 : 6} is the power for a ${wp === 6 ? 'billion' : 'million'}. This one is a ${word}.`,
              misconception: 'converted_with_the_wrong_factor',
            },
          ],
        },
      },
    ],
    after: `${wf} ${word} is ${sf(wf, wp)}. Read it the same way: the power says what size, and the first number says how `
      + 'many of them.',
  }

  const calculator: Block = {
    kind: 'compare',
    label: 'Read a calculator',
    intro: `Work out ${ca} million × ${cb} million on a calculator and the answer is too long for the screen. So it shows `
      + `${cf}×10${sup(cp)} instead, and some show ${cf}E${cp}.`,
    start: `${ord(ca, 6)} × ${ord(cb, 6)}`,
    methods: [
      {
        name: 'By hand',
        lines: [
          { move: 'The figures', line: `${ca} × ${cb} = ${ca * cb}` },
          { move: 'A million × a million', line: ord(1, 12) },
          { move: 'Together', line: ord(ca * cb, 12) },
        ],
      },
      { name: 'On a calculator', lines: [{ move: 'What the screen says', line: `${cf}×10${sup(cp)}` }] },
    ],
    question: {
      prompt: `What does ${cf}×10${sup(cp)} mean?`,
      options: [
        `${cf} × ${ord(1, cp)}, the same answer as by hand`,
        `${cf} to the power ${cp}`,
        `${cf} × 10 × ${cp}`,
      ],
      correct: 0,
      wrong: [
        '',
        `The small ${cp} is on the 10, not on the ${cf}. Only the 10 is raised to a power.`,
        `That comes to ${numberText(+(Number(cf) * 10 * cp).toFixed(4))}, far too small. The ${cp} is a power: how many 10s are multiplied.`,
      ],
      misconception: ['', '', 'power_confused_with_multiply'],
    },
    explain: [
      `${ten(cp)} is ${ord(1, cp)}, a 1 with ${cp} zeros.`,
      `${cf} × ${ord(1, cp)} = ${ord(cf, cp)}, which is what the working by hand came to.`,
      'The E on some screens stands for "× 10 to the power".',
    ],
  }

  return {
    title: 'What it is, and why',
    intro: 'Standard form is a way of writing a number. There is no sum to do: it is the number you started with, written '
      + 'to be easier to read. This section is about why anyone would want that.',
    ask: 'Here is how far two planets are from the Sun, in metres. Without gaps, they are not easy to read.',
    predict: {
      prompt: 'Which planet is further from the Sun?',
      on: {
        kind: 'choice',
        options: [`Planet B: ${b} m`, `Planet A: ${a} m`, 'They are about the same distance'],
        correct: 0,
        wrong: [
          '',
          `Planet A's number starts with the bigger figures, ${nf.replace('.', '')} against ${ff.replace('.', '')}, but it has `
            + 'fewer figures. It is the nearer of the two.',
          'They look about the same length, but one of them has an extra figure on the end.',
        ],
      },
      right: 'Planet B is further away.',
      explain: [
        `Count the figures: ${a} has ${np + 1} and ${b} has ${fp + 1}, so B is the bigger number.`,
        `Gaps help a little: ${ord(nf, np)} and ${ord(ff, fp)}. There are still a lot of zeros to count.`,
        `In standard form they are ${sf(nf, np)} and ${sf(ff, fp)}. The zeros have gone, and the ${np} and the ${fp} tell you `
          + 'the sizes straight away.',
        `(Planet A is ${near}, and Planet B is ${far}.)`,
      ],
    },
    blocks: [words, ways, calculator],
    conclude: {
      sentence: ['A number in standard form is a number that is ', ', times ', '. It is ', '.'],
      slots: [
        {
          options: [JUST_RIGHT, TOO_SMALL, 'whole'],
          correct: 0,
          diagnosis: [
            '',
            `Cara's number, ${written(cara)}, has a first number less than 1, and it is not the standard way. ${written(beth)} is.`,
            `Ali's number, ${written(ali)}, has a whole first number, and it is not the standard way. ${written(beth)} is.`,
          ],
          misconception: ['', 'answer_not_in_requested_form', 'answer_not_in_requested_form'],
        },
        {
          options: ['a power of 10', 'a multiple of 10'],
          correct: 0,
          diagnosis: [
            '',
            `Multiples of 10 include 20 and 30. Ali, Beth and Cara used only 10, 100, 1000 and so on: ${ten(ali.power)}, ${ten(beth.power)}, ${ten(cara.power)}.`,
          ],
          misconception: ['', ''],
        },
        {
          options: ['the same number, written another way', 'the number, rounded'],
          correct: 0,
          diagnosis: [
            '',
            `Nothing is rounded: ${sf(...n)} is exactly ${big}.`,
          ],
          misconception: ['', ''],
        },
      ],
      because: `Only one first number fits the rule, so everybody writes ${big} the same way. That is what makes two numbers `
        + 'easy to compare, as the planets were, with no zeros to count and none to miss out. It takes less room, and it is '
        + 'exact.',
    },
    naming: {
      label: 'Also called',
      term: 'scientific notation',
      means: 'Science uses it for anything far bigger or far smaller than we are: distances in space, cells, atoms. You will '
        + 'use it in GCSE science as well as in maths.',
      elsewhere: 'A spreadsheet writes 57 000 as 5.7E+04, and a calculator may do the same.',
      onThePaper: '"Write 72 000 in standard form", or "Write 7.2 × 10⁴ as an ordinary number". Other questions just give '
        + 'their numbers in it: one about density, say, or about percentages.',
    },
    check: [{
      questionId: Q_BIG,
      because: 'A number of thousands into standard form, asked straight, so it checks the 1-to-10 rule and the power.',
      avoidNumbersOf: `${big} ${sf(...n)}`,
    }],
  }
}

// ─── Section 2: small numbers ────────────────────────────────────────────────

/** [what it is, first number, n]: about first × 10⁻ⁿ metres across, or long. The first number is never n, n − 1 or n + 1. */
export const S2_SMALL = [
  ['A blood cell', 'across', 8, 6],
  ['A grain of pollen', 'across', 3, 5],
  ['One wave of light', 'long', 5, 7],
  ['A grain of fine sand', 'across', 2, 4],
] as const

/**
 * A real size, and two that only its power makes wrong, each with what it would be.
 * Every real one is under a metre: the section is about small numbers (review, 2026-12-27).
 */
export const S2_SIZES = [
  {
    what: 'The width of a 5p coin', first: '1.8', power: -2, really: '1.8 cm',
    wrong: [
      { power: 2, why: 'longer than a football pitch', misconception: 'sign_error' },
      { power: -6, why: 'far thinner than a hair', misconception: 'converted_with_the_wrong_factor' },
    ],
  },
  {
    what: 'The length of a sheet of A4 paper', first: '2.97', power: -1, really: '29.7 cm',
    wrong: [
      { power: 1, why: 'longer than two buses', misconception: 'sign_error' },
      { power: -3, why: 'about 3 mm', misconception: 'converted_with_the_wrong_factor' },
    ],
  },
  {
    what: 'The thickness of a bank card', first: '7.6', power: -4, really: 'less than 1 mm',
    wrong: [
      { power: 4, why: 'longer than a marathon', misconception: 'sign_error' },
      { power: -2, why: 'nearly as thick as the card is long', misconception: 'converted_with_the_wrong_factor' },
    ],
  },
  {
    what: 'The width of a pencil', first: '7', power: -3, really: '7 mm',
    wrong: [
      { power: 3, why: 'several kilometres', misconception: 'sign_error' },
      { power: -1, why: 'nearly as wide as a door', misconception: 'converted_with_the_wrong_factor' },
    ],
  },
] as const

function stageSmall(p: Params): Stage {
  const [what, way, a, n] = S2_SMALL[p.s2]
  const tiny = ord(a, -n)
  const size = S2_SIZES[p.s2]
  const real: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Now write a real one in standard form. The first line is done for you.',
    start: `${what} is about ${tiny} m ${way}`,
    showMe: true,
    steps: [
      { move: `The ${a}, divided by 10 over and over`, line: `${tiny} = ${a} ÷ ${ord(1, n)}` },
      {
        move: 'Dividing by 10 again and again goes down the ladder, below 10⁰',
        line: `${a} ÷ ${ord(1, n)} = ${sf(a, -n)}`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: `${a} ÷ ${ord(1, n)} = `,
          answer: sf(a, -n),
          after: '',
          wrong: [
            {
              value: sf(a, n),
              why: `${sf(a, n)} is ${ord(a, n)}, a very big number. It needs the minus in its power.`,
              misconception: 'sign_error',
            },
            {
              value: sf(a, -(n - 1)),
              why: `${sf(a, -(n - 1))} is ${ord(a, -(n - 1))}, ten times too big. ${n - 1} is how many zeros come after the point, but `
                + `the ${a} is one place further on.`,
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: sf(a, -(n + 1)),
              why: `${sf(a, -(n + 1))} is ${ord(a, -(n + 1))}, ten times too small. ${ord(1, n)} has ${n + 1} figures, but it is only `
                + `${COUNT[n]} 10s multiplied.`,
              misconception: 'converted_with_the_wrong_factor',
            },
          ],
        },
      },
    ],
    after: `${sf(a, -n)} is ${a} divided by 10, ${COUNT[n]} times over: ${tiny}. It is a small number, but it is more than 0.`,
  }
  const judge: Block = {
    kind: 'solve',
    label: 'Does it make sense?',
    intro: 'The power tells you roughly how big something is, so you can tell when it can\'t be right. Try it on this one.',
    start: size.what,
    steps: [{
      move: `${ord(size.first, size.power)} m, which is ${size.really}`,
      line: `${sf(size.first, size.power)} m`,
      ask: {
        kind: 'choose',
        prompt: 'Which could be right?',
        wrong: size.wrong.map((w): WrongLine => ({
          line: `${sf(size.first, w.power)} m`,
          why: `${sf(size.first, w.power)} m is ${ord(size.first, w.power)} m: ${w.why}.`,
          misconception: w.misconception,
        })),
      },
    }],
    after: `${sf(size.first, size.power)} m is ${ord(size.first, size.power)} m. The first number was the same in all three: only the power `
      + 'could tell them apart.',
  }
  return {
    title: 'Small numbers',
    ask: 'Very small numbers, such as the width of a cell, are written with powers of 10 as well. Here is the ladder of '
      + 'powers of 10. Fill it in, and see what happens below 10¹. (New to powers like 10³? Start with the indices lesson.)',
    links: [{ text: 'the indices lesson', skillId: 'indices' }],
    blocks: [
      {
        kind: 'ladder',
        label: 'The ladder',
        intro: 'A power says how many 10s are multiplied together: 10² is two of them.',
        base: 10,
        up: [2, 3, 4],
        down: [1, 0, -1, -2, -3],
      },
      real,
      judge,
    ],
    conclude: {
      sentence: ['Each step down the powers of 10 ', ', so a number in standard form with a negative power is ', '.'],
      slots: [
        {
          options: ['divides by 10', 'takes away 10'],
          correct: 0,
          diagnosis: ['', 'Taking 10 away from 100 leaves 90, but the row below 10² = 100 was 10¹ = 10.'],
          misconception: ['', 'added_instead_of_operating'],
        },
        {
          options: ['between 0 and 1', 'less than 0'],
          correct: 0,
          diagnosis: ['', `Your ladder had 10⁻² = 0.01, which is more than 0, and ${sf(a, -n)} is ${tiny}. The minus is on the power, not on `
            + 'the number.'],
          misconception: ['', 'sign_error'],
        },
      ],
      because: 'Dividing by 10 makes a number smaller, but however often you do it there is always something left, so it never '
        + 'gets down to 0. The first number is less than 10, so dividing it by 10 even once brings it below 1.',
    },
    check: [{
      questionId: Q_SMALL,
      because: 'A small decimal into standard form, asked straight. Its traps leave the minus off or put the first number out of range.',
      avoidNumbersOf: `${tiny} ${sf(a, -n)}`,
    }],
  }
}

// ─── Section 3: bigger or smaller ────────────────────────────────────────────

/** [a, p, b]: a × 10^p is bigger than b × 10^(p − 1), though b is bigger than a. */
export const S3_PAIR = [[2, 5, 9], [3, 6, 8], [2, 7, 8], [3, 5, 7]] as const
/** [a, p, b]: a × 10⁻ᵖ is bigger than b × 10^−(p + 1). */
export const S3_SMALL = [[3, 4, 8], [2, 5, 7], [4, 2, 9], [3, 5, 9]] as const
/** Four numbers, smallest first. The smallest is never the one the first numbers, or the powers without their signs, would pick. */
export const S3_ORDER: readonly (readonly [Pieces, Pieces, Pieces, Pieces])[] = [
  [[9, -7], [5, -4], [6, -4], [8, 3]],
  [[8, -5], [3, -4], [6, -4], [7, 2]],
  [[9, -6], [4, -3], [8, -3], [5, 2]],
  [[7, -6], [5, -2], [8, -2], [4, 3]],
]

function orderBlock(set: readonly [Pieces, Pieces, Pieces, Pieces]): Block {
  const leastFirst = Math.min(...set.map(([a]) => a))
  const wrongFor = ([a, p]: Pieces, left: readonly Pieces[]): WrongLine => {
    const line = sf(a, p)
    const lowest = Math.min(...left.map(([, q]) => q))
    const shown = `${line} is ${ord(a, p)}`
    if (p === lowest) {
      return { line, why: `${shown}. Its power is the lowest left, but another number has the same power and a smaller first number.`, misconception: '' }
    }
    if (p > 0) {
      return { line, why: `${shown}. The others left have negative powers, so they are all less than 1.`, misconception: 'sign_error' }
    }
    if (a === leastFirst) {
      return { line, why: `${shown}. It has the smallest first number, but not the lowest power.`, misconception: 'compared_unlike_quantities' }
    }
    return { line, why: `${shown}. There is a number with a lower power than ${minus(p)}.`, misconception: '' }
  }
  return {
    kind: 'solve',
    label: 'Put them in order',
    intro: 'Four numbers to put in order, smallest first. Pick them one at a time.',
    start: [set[2], set[3], set[0], set[1]].map(([a, p]) => sf(a, p)).join(',  '),
    steps: set.slice(0, 3).map(([a, p], k) => ({
      move: `= ${ord(a, p)}`,
      line: sf(a, p),
      ask: {
        kind: 'choose' as const,
        prompt: k === 0 ? 'Which is the smallest?' : 'Which is the next smallest?',
        wrong: set.slice(k + 1).map(x => wrongFor(x, set.slice(k))),
      },
    })),
    after: `Smallest first: ${set.map(([a, p]) => sf(a, p)).join(', ')}. The powers settled all but `
      + `${sf(...set[1])} and ${sf(...set[2])}, which have the same power, so there the first numbers decide.`,
  }
}

function stageCompare(p: Params): Stage {
  const [a, pw, b] = S3_PAIR[p.s3]
  const q = pw - 1
  const [c, m, d] = S3_SMALL[p.s3]

  const pieces: Block = {
    kind: 'solve',
    label: 'Why it works',
    intro: 'Think of the power as the size of a piece, and the first number as how many pieces there are. Here are the two '
      + 'numbers from the start, drawn to scale.',
    start: `${sf(a, pw)} and ${sf(b, q)}`,
    showMe: true,
    figure: at => comparePieces(a, pw, b, at >= 2),
    steps: [
      {
        move: 'Going up one power multiplies by 10',
        line: `One piece of ${ten(pw)} makes 10 pieces of ${ten(q)}`,
        ask: {
          kind: 'type',
          before: `One piece of ${ten(pw)} makes `,
          answer: 10,
          after: ` pieces of ${ten(q)}`,
          wrong: [
            { value: 1, why: `1 is how far apart the powers are. Going up one power multiplies by 10.`, misconception: 'added_instead_of_operating' },
            { value: 100, why: `100 would be right for powers two apart. ${pw} and ${q} are one apart.`, misconception: '' },
          ],
        },
      },
      {
        move: `${COUNT[a][0].toUpperCase()}${COUNT[a].slice(1)} long pieces, each cut into ten`,
        line: `${sf(a, pw)} makes ${10 * a} pieces of ${ten(q)}`,
        ask: {
          kind: 'type',
          before: `${sf(a, pw)} makes `,
          answer: 10 * a,
          after: ` pieces of ${ten(q)}`,
          wrong: [
            { value: a, why: `${a} is how many long pieces there are. Each one is cut into ten.`, misconception: '' },
            { value: 10 + a, why: `${10 + a} is 10 + ${a}. There are ${COUNT[a]} long pieces, and each makes ten.`, misconception: 'added_instead_of_operating' },
          ],
        },
      },
    ],
    after: `${10 * a} pieces against ${b}, all the same size. And ${b} short pieces don't even make one long one: that takes 10, `
      + 'and a first number is always less than 10.',
  }

  const signs: Block = {
    kind: 'compare',
    label: 'Negative powers',
    intro: `Ava and Ben are comparing ${sf(c, -m)} with ${sf(d, -(m + 1))}. They both look at the powers first.`,
    start: `${sf(c, -m)} and ${sf(d, -(m + 1))}`,
    methods: [
      { name: 'Ava', lines: [{ move: `"${m + 1} is more than ${m}"`, line: `${sf(d, -(m + 1))} is bigger` }] },
      { name: 'Ben', lines: [{ move: `"${minus(-m)} is more than ${minus(-(m + 1))}"`, line: `${sf(c, -m)} is bigger` }] },
    ],
    question: {
      prompt: 'Who is right?',
      options: ['Ben', 'Ava', 'Neither: they are equal'],
      correct: 0,
      wrong: [
        '',
        `Ava left out the minus signs. ${minus(-(m + 1))} is lower than ${minus(-m)}, so its pieces are smaller.`,
        'The powers are different, so the pieces are different sizes, and there are not enough of the small ones to make up for it.',
      ],
      misconception: ['', 'sign_error', ''],
    },
    explain: [
      `${sf(c, -m)} = ${ord(c, -m)}.`,
      `${sf(d, -(m + 1))} = ${ord(d, -(m + 1))}, which is smaller.`,
      `On the ladder ${ten(-(m + 1))} is one step below ${ten(-m)}: it takes ten of them to make one ${ten(-m)}, and there are only ${d}.`,
    ],
  }

  return {
    title: 'Bigger or smaller',
    ask: `Which is bigger, ${sf(a, pw)} or ${sf(b, q)}?`,
    predict: {
      prompt: 'Choose one.',
      on: {
        kind: 'choice',
        options: [sf(a, pw), sf(b, q), 'They are equal'],
        correct: 0,
        wrong: [
          '',
          `${sf(b, q)} has the bigger first number, but it is the smaller of the two.`,
          'They would have to come to the same number when written out in full, and they don\'t.',
        ],
      },
      right: `${sf(a, pw)} is bigger.`,
      explain: [
        `${sf(a, pw)} = ${a} × ${ord(1, pw)} = ${ord(a, pw)}.`,
        `${sf(b, q)} = ${b} × ${ord(1, q)} = ${ord(b, q)}.`,
        `${ord(a, pw)} is more than ${ord(b, q)}.`,
      ],
    },
    blocks: [pieces, signs, orderBlock(S3_ORDER[p.s3])],
    conclude: {
      sentence: ['To compare two numbers in standard form, look at ', ' first. The first numbers only matter when ', '.'],
      slots: [
        {
          options: ['the powers', 'the first numbers'],
          correct: 0,
          diagnosis: ['', `By the first numbers, ${sf(b, q)} would beat ${sf(a, pw)}. It is ${ord(b, q)} against ${ord(a, pw)}.`],
          misconception: ['', 'compared_unlike_quantities'],
        },
        {
          options: ['the powers are equal', 'the powers are different'],
          correct: 0,
          diagnosis: ['', 'When the powers are different they have already settled it: the pieces are different sizes.'],
          misconception: ['', 'compared_unlike_quantities'],
        },
      ],
      because: `A first number is always less than 10, so it can never make up a whole piece of the next size: even ${sf('9.9', q)} is less `
        + `than ${sf(1, pw)}. That is why both numbers must be in standard form before you compare them this way.`,
    },
    check: [
      {
        questionId: Q_ORDER,
        because: 'Four to put in order, powers of both signs, as OCR sets it. Its traps ignore the signs or go by the first numbers.',
      },
      {
        questionId: Q_ORDER_MIXED,
        challenge: true,
        because: 'Two equal powers, so the first numbers decide, and an ordinary decimal to put in standard form first.',
      },
    ],
  }
}

// ─── Section 4: adding ───────────────────────────────────────────────────────

/** [a, p, b]: a × 10^p + b × 10^(p − 1), a + b less than 10. */
export const S4_SUM = [[2, 4, 6], [2, 5, 6], [2, 6, 7], [2, 7, 3]] as const
/** [a, p, b]: powers two apart, a × 10^p + b × 10^(p − 2). */
export const S4_TWO_APART = [[5, 6, 3], [3, 6, 5], [4, 7, 2], [6, 7, 2]] as const
/** [a, b, p]: the same power, the first numbers passing 10. */
export const S4_PASS_TEN = [[8, 9, 5], [6, 7, 4], [5, 9, 6], [4, 9, 5]] as const

/**
 * Sums the student says yes or no to: can you just add the first numbers?
 * [a, p, b, q], in the order asked. Two of the five are no, and each tempts a
 * wrong rule: equal first numbers, passing 10, and powers alike but for a minus.
 */
export const S4_JUST_ADD: readonly Readonly<Record<'plain' | 'sameFirst' | 'passTen' | 'bothNegative' | 'oneMinus', readonly [number, number, number, number]>>[] = [
  { plain: [3, 8, 4, 8], sameFirst: [6, 5, 6, 4], passTen: [7, 6, 8, 6], bothNegative: [6, -3, 2, -3], oneMinus: [5, 4, 2, -4] },
  { plain: [4, 8, 5, 8], sameFirst: [3, 7, 3, 6], passTen: [9, 6, 4, 6], bothNegative: [5, -4, 3, -4], oneMinus: [7, 3, 2, -3] },
  { plain: [2, 8, 3, 8], sameFirst: [4, 6, 4, 5], passTen: [8, 5, 6, 5], bothNegative: [3, -2, 4, -2], oneMinus: [6, 5, 3, -5] },
  { plain: [5, 4, 3, 4], sameFirst: [7, 6, 7, 5], passTen: [9, 7, 6, 7], bothNegative: [4, -3, 5, -3], oneMinus: [3, 6, 4, -6] },
]

/** The wrong answers the sections name for adding a × 10^p and b × 10^q. */
export const addTraps = (a: number, p: number, b: number, q: number) => ({
  addedPowers: [a + b, p + q],
  keptBigger: [a + b, p],
  keptSmaller: [a + b, q],
}) as const

function stageAdd(p: Params): Stage {
  const [a, pw, b] = S4_SUM[p.s1]
  const q = pw - 1
  const total = value(a, pw) + value(b, q)
  const traps = addTraps(a, pw, b, q)
  const [c, cp, d] = S4_TWO_APART[p.s1]
  const dq = cp - 2
  const far = value(c, cp) + value(d, dq)
  const [ff, fp] = toStandard(far)
  const farTraps = addTraps(c, cp, d, dq)
  const [e, f, ep] = S4_PASS_TEN[p.s1]
  const [gf, gp] = toStandard(value(e + f, ep))

  // The same figures as the sum, so 26 mm and 26 × 10³ are seen to be one idea.
  // Centimetres and millimetres, not metres: ten to one, as neighbouring powers are.
  const lengths: Block = {
    kind: 'solve',
    label: 'Start with lengths',
    intro: 'Adding lengths works the same way, so start with those.',
    start: `${a} cm + ${b} mm`,
    showMe: true,
    steps: [{
      move: 'Change the centimetres into millimetres, then add',
      line: `${a} cm + ${b} mm = ${10 * a + b} mm`,
      ask: {
        kind: 'type',
        before: `${a} cm + ${b} mm = `,
        answer: 10 * a + b,
        after: ' mm',
        wrong: [
          { value: a + b, why: `${a + b} is ${a} + ${b}, but the ${a} counts centimetres and the ${b} counts millimetres.`, misconception: 'combined_unlike_terms' },
          { value: 10 * a, why: `${10 * a} is the ${a} cm on its own, in millimetres. There are ${b} mm more.`, misconception: '' },
          { value: 100 * a + b, why: `${100 * a + b} is what you get if a centimetre is 100 millimetres. It is 10.`, misconception: 'converted_with_the_wrong_factor' },
        ],
      },
    }],
    after: 'Centimetres and millimetres are different sizes, so you can\'t count them together. You change one of them first.',
  }

  const pieces: Block = {
    kind: 'solve',
    label: 'Make the pieces match',
    intro: `Now the sum. A piece of ${ten(pw)} is ten times as big as a piece of ${ten(q)}, just as a centimetre is ten times as big as a `
      + 'millimetre. So cut the long pieces up first.',
    start: `${sf(a, pw)} + ${sf(b, q)}`,
    showMe: true,
    figure: at => addPieces(a, pw, b, at === 0 ? 'whole' : at < 3 ? 'cut' : 'tens'),
    steps: [
      {
        move: 'Each long piece is cut into ten',
        line: `${sf(a, pw)} = ${10 * a} × ${ten(q)}`,
        ask: {
          kind: 'type',
          before: `${sf(a, pw)} = `,
          answer: 10 * a,
          after: ` × ${ten(q)}`,
          wrong: [
            { value: a, why: `${a} is how many long pieces there are. Each makes ten short ones.`, misconception: 'combined_unlike_terms' },
          ],
        },
      },
      {
        move: 'Now they are all the same size, so count them',
        line: `${10 * a} × ${ten(q)} + ${sf(b, q)} = ${10 * a + b} × ${ten(q)}`,
        ask: {
          kind: 'type',
          before: `${10 * a} × ${ten(q)} + ${sf(b, q)} = `,
          answer: 10 * a + b,
          after: ` × ${ten(q)}`,
          wrong: [
            { value: a + b, why: `${a + b} is ${a} + ${b}, the long pieces counted as if they were short ones.`, misconception: 'combined_unlike_terms' },
          ],
        },
      },
      {
        move: 'Put it back into standard form',
        line: `${10 * a + b} × ${ten(q)} = ${std(total)}`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: `${10 * a + b} × ${ten(q)} = `,
          answer: std(total),
          after: '',
          wrong: [
            {
              value: sf((10 * a + b) / 10, q),
              why: `${sf((10 * a + b) / 10, q)} is ${ord((10 * a + b) / 10, q)}, ten times too small. Making the first number ten times smaller `
                + 'means the power has to go up.',
              misconception: 'converted_with_the_wrong_factor',
            },
          ],
        },
      },
    ],
    after: `Ten pieces of ${ten(q)} make one piece of ${ten(pw)}. So ${10 * a + b} pieces are ${a} whole ones and ${b / 10} of another, which is ${std(total)}. `
      + `That is ${ord(...toStandard(total))}, the same as writing both numbers out. Both ways are right.`,
  }

  const sums = S4_JUST_ADD[p.s1]
  const sumText = ([w, x, y, z]: readonly [number, number, number, number]) => `${sf(w, x)} + ${sf(y, z)}`
  const decide = (sum: readonly [number, number, number, number], yes: boolean, move: string, why: string, misconception: string) => ({
    move,
    line: `${sumText(sum)}: ${yes ? 'yes' : 'no'}`,
    ask: {
      kind: 'choose' as const,
      prompt: `${sumText(sum)}: can you just add?`,
      yesNo: yes ? 'Yes' as const : 'No' as const,
      wrong: [{ line: `${sumText(sum)}: ${yes ? 'no' : 'yes'}`, why, misconception }],
    },
  })
  const both = ([w, x, y]: readonly [number, number, number, number]) => `Both count pieces of ${ten(x)}, so there are ${w + y} of them`
  const { plain, sameFirst, passTen: past, bothNegative, oneMinus } = sums
  const judge: Block = {
    kind: 'solve',
    label: 'Can you just add?',
    intro: 'Sometimes nothing needs changing first, and you can add the first numbers as they are. Decide for each of these.',
    start: 'Just add the first numbers?',
    steps: [
      decide(plain, true, both(plain), 'The powers tell you the sizes of the pieces. Is there anything to change before you count them?', ''),
      decide(sameFirst, false, `Pieces of ${ten(sameFirst[1])} and pieces of ${ten(sameFirst[3])} are different sizes`,
        `The first numbers are both ${sameFirst[0]}, but they count pieces of different sizes.`, 'combined_unlike_terms'),
      decide(past, true, both(past), `${past[0]} + ${past[2]} is more than 10, so the power goes up when you write the answer in standard form. That doesn't affect the adding. Compare the sizes of the pieces.`, ''),
      decide(bothNegative, true, both(bothNegative), 'Negative powers are sizes of piece too. Compare the two sizes.', ''),
      decide(oneMinus, false, `Pieces of ${ten(oneMinus[1])} are huge and pieces of ${ten(oneMinus[3])} are tiny`,
        `One power is ${oneMinus[1]} and the other is ${minus(oneMinus[3])}. The minus sign makes them very different sizes.`, 'sign_error'),
    ],
    after: 'Look back at the three that say yes. What is the same about them? You will need it for the rule.',
  }

  const named = (first: number | string, power: number, rest: string, misconception: string): NamedWrong<string> => ({
    value: sf(first, power), why: `${sf(first, power)} is ${rest}`, misconception,
  })
  const slip = [toStandard(value(c, cp) + value(d, cp - 1))] as const
  const yours: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'These powers are further apart. Use whichever way you like.',
    start: `${sf(c, cp)} + ${sf(d, dq)}`,
    showMe: true,
    steps: [{
      move: 'Write both numbers out, or make the powers match, then add',
      line: `${sf(c, cp)} + ${sf(d, dq)} = ${sf(ff, fp)}`,
      ask: {
        kind: 'type',
        standardForm: true,
        before: `${sf(c, cp)} + ${sf(d, dq)} = `,
        answer: sf(ff, fp),
        after: '',
        wrong: [
          named(...farTraps.addedPowers, `the first numbers added and the powers added. Adding the powers is for multiplying.`, 'combined_unlike_terms'),
          named(...farTraps.keptBigger, `${c} + ${d} with the bigger power, but the ${d} counts pieces of ${ten(dq)}, which are smaller.`, 'combined_unlike_terms'),
          named(...farTraps.keptSmaller, `${ord(...farTraps.keptSmaller)}, less than ${sf(c, cp)} on its own.`, 'combined_unlike_terms'),
          named(...slip[0], `right for powers one apart. These are two apart, so ${sf(d, dq)} is smaller than that.`, 'converted_with_the_wrong_factor'),
          named(ff, dq, `${ord(ff, dq)}, less than ${sf(c, cp)} on its own. The figures are right, but not the power.`, ''),
        ],
      },
    }],
    after: `Written out, ${ord(c, cp)} + ${ord(d, dq)} = ${ord(ff, fp)}. Or in pieces of ${ten(dq)}: ${100 * c} + ${d} = ${100 * c + d}.`,
  }

  const passTen: Block = {
    kind: 'solve',
    label: 'And one more',
    intro: 'These powers match already, so the first numbers can be added. But watch the size of the answer.',
    start: `${sf(e, ep)} + ${sf(f, ep)}`,
    showMe: true,
    steps: [{
      move: 'Add the first numbers, then put the answer into standard form',
      line: `${sf(e, ep)} + ${sf(f, ep)} = ${sf(gf, gp)}`,
      ask: {
        kind: 'type',
        standardForm: true,
        before: `${sf(e, ep)} + ${sf(f, ep)} = `,
        answer: sf(gf, gp),
        after: '',
        wrong: [
          {
            value: sf(e + f, ep),
            why: `${sf(e + f, ep)} has the right value, but it is not in standard form yet. ${e} + ${f} is more than 10, and ten pieces of ${ten(ep)} `
              + 'make one piece of the next size up, so the power has to go up.',
            // The reply names the slip itself. Named here, it would send the bank's questions to this section and not to stage 1.
            misconception: '',
          },
          named(gf, ep, `${ord(gf, ep)}, less than ${sf(f, ep)} on its own. ${e} + ${f} is more than 10, and ten pieces of ${ten(ep)} make one piece `
            + 'of the next size up, so the power has to go up.', 'converted_with_the_wrong_factor'),
        ],
      },
    }],
    after: `${e} + ${f} = ${e + f}, which is more than 10. Ten pieces of ${ten(ep)} make one piece of ${ten(gp)}, so the power goes up by 1: ${sf(e + f, ep)} = ${sf(gf, gp)}.`,
  }

  return {
    title: 'Adding',
    ask: `What is ${sf(a, pw)} + ${sf(b, q)}?`,
    predict: {
      prompt: `${sf(a, pw)} + ${sf(b, q)} is…`,
      on: {
        kind: 'choice',
        options: [std(total), sf(...traps.addedPowers), sf(...traps.keptBigger), sf(toStandard(total)[0], q)],
        correct: 0,
        wrong: [
          '',
          `${sf(...traps.addedPowers)} is ${ord(...traps.addedPowers)}: far bigger than the two numbers together.`,
          `${sf(...traps.keptBigger)} is ${ord(...traps.keptBigger)}. That adds ${a} and ${b} as if they counted the same thing, but one counts `
            + `pieces of ${ten(pw)} and the other pieces of ${ten(q)}.`,
          `${sf(toStandard(total)[0], q)} is ${ord(toStandard(total)[0], q)}, which is less than ${sf(a, pw)} on its own.`,
        ],
      },
      right: `The answer is ${std(total)}.`,
      explain: [
        `Written out, ${sf(a, pw)} is ${ord(a, pw)} and ${sf(b, q)} is ${ord(b, q)}.`,
        `${ord(a, pw)} + ${ord(b, q)} = ${ord(...toStandard(total))}.`,
        `In standard form that is ${std(total)}.`,
      ],
    },
    blocks: [lengths, pieces, judge, yours, passTen],
    conclude: {
      sentence: ['You can add the first numbers as they are only when ', '. When you can\'t, ', '.'],
      slots: [
        {
          options: ['the powers match', 'they add up to less than 10'],
          correct: 0,
          diagnosis: [
            '',
            `${a} + ${b} is less than 10, but ${sf(...traps.keptBigger)} was not the answer to ${sf(a, pw)} + ${sf(b, q)}.`,
          ],
          misconception: ['', 'combined_unlike_terms'],
        },
        {
          options: ['make them match, or write both numbers out', 'add the powers as well'],
          correct: 0,
          diagnosis: [
            '',
            `Adding the powers as well gives ${sf(...traps.addedPowers)}, which is ${ord(...traps.addedPowers)}. The sum came to ${ord(...toStandard(total))}.`,
          ],
          misconception: ['', 'combined_unlike_terms'],
        },
      ],
      because: `The first numbers count pieces, and you can only count pieces together when they are the same size. ${sf(a, pw)} + ${sf(b, q)} is `
        + `like ${a} cm + ${b} mm: you change one of them first. It is the same for taking away.`,
    },
    check: [
      {
        questionId: Q_ADD,
        because: 'Two to add with powers one apart. Its traps add the first numbers as they stand, with either power or both added.',
        avoidNumbersOf: `${sf(c, cp)} ${sf(d, dq)} ${sf(e, ep)} ${sf(f, ep)}`,
      },
      {
        questionId: Q_ADD_NEGATIVE,
        challenge: true,
        because: 'Negative powers, and the first numbers pass 10, so both of the section\'s last two steps at once.',
      },
    ],
  }
}

// ─── Section 5: multiplying ──────────────────────────────────────────────────

/** [a, p, b, q]: a × 10^p by b × 10^q, as a rows of b blocks. */
export const S5_BLOCKS = [[2, 4, 3, 7], [3, 7, 2, 4], [2, 5, 4, 7], [4, 7, 2, 9]] as const
/** [a, p, b]: a × 10^p and b × 10^(p − 1), added and multiplied. */
export const S5_BOTH = [[2, 8, 3], [2, 9, 3], [3, 8, 2], [3, 9, 2]] as const
/** [a, b, p]: Mia's, two matching powers. Never p = 5, which would make the power 10. */
export const S5_MIA = [[2, 4, 6], [2, 4, 7], [4, 2, 3], [4, 2, 9]] as const

/** [a, p, b, q]: a × 10^p by b × 10^q, a × b passing 10. No answer has 10 as its power, which reads as a slip. */
export const S5_PASS_TEN = [[4, 2, 7, 6], [3, 4, 9, 2], [6, 3, 7, 5], [6, 4, 9, 3]] as const

function stageMultiply(p: Params): Stage {
  const [a, pw, b, q] = S5_BLOCKS[p.s2]
  const [c, cp, d] = S5_BOTH[p.s2]
  const dq = cp - 1
  const sum = std(value(c, cp) + value(d, dq))
  const [e, f, m] = S5_MIA[p.s2]
  const [g, gp, h, hp] = S5_PASS_TEN[p.s2]
  const gh = g * h
  const ghp = gp + hp
  const rectangle = blocks(a, pw, b, q)

  const both: Block = {
    kind: 'solve',
    label: 'Both ways',
    intro: 'The same two numbers, first added and then multiplied. Notice which one needs something done to the powers first.',
    start: `${sf(c, cp)} and ${sf(d, dq)}`,
    showMe: true,
    steps: [
      {
        move: 'Add: make the powers match first, or write both out',
        line: `${bracket(c, cp)} + ${bracket(d, dq)} = ${sum}`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: `${bracket(c, cp)} + ${bracket(d, dq)} = `,
          answer: sum,
          after: '',
          wrong: [
            {
              value: sf(c + d, cp),
              why: `${sf(c + d, cp)} is ${c} + ${d} with the bigger power. The two powers are different, so ${c} and ${d} count different sizes.`,
              misconception: 'combined_unlike_terms',
            },
            {
              value: sf(c + d, cp + dq),
              why: `${sf(c + d, cp + dq)} is the first numbers added and the powers added. Adding the powers is for multiplying.`,
              misconception: 'combined_unlike_terms',
            },
          ],
        },
      },
      {
        move: 'Multiply: the first numbers multiply, and the 10s all multiply together',
        line: `${bracket(c, cp)} × ${bracket(d, dq)} = ${sf(c * d, cp + dq)}`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: `${bracket(c, cp)} × ${bracket(d, dq)} = `,
          answer: sf(c * d, cp + dq),
          after: '',
          wrong: [
            {
              value: sf(c + d, cp + dq),
              why: `${sf(c + d, cp + dq)} has ${c} + ${d} in front. The power is right, but the first numbers multiply too.`,
              misconception: 'added_instead_of_operating',
            },
            {
              value: sf(c * d, cp * dq),
              why: `${sf(c * d, cp * dq)} has ${cp} × ${dq} as its power. There are ${COUNT[cp]} 10s and then ${COUNT[dq]} more.`,
              misconception: 'power_confused_with_multiply',
            },
            {
              value: sf(c * d, cp),
              why: `${sf(c * d, cp)} has only the 10s of the first number. The second number brings ${COUNT[dq]} more.`,
              misconception: '',
            },
          ],
        },
      },
    ],
    after: `Adding gave ${sum}, and multiplying gave ${sf(c * d, cp + dq)}. When multiplying, nothing had to be done to the powers first.`,
  }

  const mia: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Mia works out ${bracket(e, m)} × ${bracket(f, m)}. Which is the first line that is wrong?`,
    start: `${bracket(e, m)} × ${bracket(f, m)}`,
    lines: [
      { move: 'Multiply the first numbers', line: `${e} × ${f} = ${e * f}` },
      { move: 'The powers match, so keep the power', line: `${ten(m)} × ${ten(m)} = ${ten(m)}` },
      { move: 'Put them together', line: sf(e * f, m) },
    ],
    wrongAt: 1,
    notHere: [
      `${e} × ${f} is ${e * f}, and multiplying the first numbers is right.`,
      '',
      'That follows from the two lines above it. The slip is earlier.',
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        'Matching powers are kept when you add, not when you multiply',
        `The powers should be multiplied, to give ${ten(m * m)}`,
        'The powers have to be different before you can multiply',
      ],
      correct: 0,
      wrong: [
        '',
        `${ten(m * m)} would be ${m * m} 10s multiplied together. Count them: there are ${COUNT[m]}, and then ${COUNT[m]} more.`,
        'Any two powers can be multiplied, matching or not. Count how many 10s are multiplied together.',
      ],
      misconception: ['', 'power_confused_with_multiply', ''],
    },
    fix: [
      `${ten(m)} × ${ten(m)} is ${COUNT[m]} 10s and then ${COUNT[m]} more, all multiplied: ${ten(2 * m)}.`,
      `So ${bracket(e, m)} × ${bracket(f, m)} = ${sf(e * f, 2 * m)}.`,
      `Added, they would have kept the power: ${sf(e, m)} + ${sf(f, m)} = ${sf(e + f, m)}.`,
    ],
  }

  // The one step the check needs that nothing above it asks for (review, 2026-12-27).
  const passTen: Block = {
    kind: 'solve',
    label: 'Past 10',
    intro: 'Multiply these the same way. But watch the size of the first number.',
    start: `${bracket(g, gp)} × ${bracket(h, hp)}`,
    showMe: true,
    steps: [
      {
        move: 'Multiply the first numbers, and add the powers',
        line: `= ${sf(gh, ghp)}`,
        ask: {
          kind: 'choose',
          prompt: 'What do they multiply to, before you put it into standard form?',
          wrong: [
            {
              line: `= ${sf(gh, gp * hp)}`,
              why: `The power ${gp * hp} is ${gp} × ${hp}. There are ${COUNT[gp]} 10s and then ${COUNT[hp]} more.`,
              misconception: 'power_confused_with_multiply',
            },
            {
              line: `= ${sf(g + h, ghp)}`,
              why: `${g + h} is ${g} + ${h}. The power is right, but the first numbers multiply too.`,
              misconception: 'added_instead_of_operating',
            },
          ],
        },
      },
      {
        move: 'Put it into standard form',
        line: `${sf(gh, ghp)} = ${sf(gh / 10, ghp + 1)}`,
        ask: {
          kind: 'type',
          standardForm: true,
          before: `${sf(gh, ghp)} = `,
          answer: sf(gh / 10, ghp + 1),
          after: '',
          wrong: [
            {
              value: sf(gh, ghp),
              why: `${sf(gh, ghp)} has the right value, but it is not in standard form yet. ${gh} is more than 10, and ten pieces of ${ten(ghp)} `
                + 'make one piece of the next size up, so the power has to go up.',
              // As in stage 4: the reply names the slip, and naming it here would send the bank's questions to this section.
              misconception: '',
            },
            {
              value: sf(gh / 10, ghp),
              why: `${sf(gh / 10, ghp)} is ten times too small. ${gh} is more than 10, and ten pieces of ${ten(ghp)} make one piece of the next `
                + 'size up, so the power has to go up.',
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: sf(gh / 10, ghp - 1),
              why: `${sf(gh / 10, ghp - 1)} is a hundred times too small. The first number got smaller, so the power has to go up to make up for it.`,
              misconception: 'converted_with_the_wrong_factor',
            },
          ],
        },
      },
    ],
    after: `${g} × ${h} = ${gh}, which is more than 10. Ten pieces of ${ten(ghp)} make one piece of ${ten(ghp + 1)}, so the power goes up by 1, `
      + 'just as it does when you add.',
  }

  return {
    title: 'Multiplying',
    ask: `This rectangle is ${sf(a, pw)} by ${sf(b, q)}, cut into blocks that are ${ten(pw)} by ${ten(q)}. It isn't drawn to scale. What is its area, `
      + `${bracket(a, pw)} × ${bracket(b, q)}?`,
    axes: { x: rectangle.x, y: rectangle.y },
    figure: rectangle,
    predict: {
      prompt: 'Count the blocks, then say how big each one is.',
      on: {
        kind: 'numbers',
        parts: [
          {
            label: 'How many blocks are there?',
            unit: 'blocks',
            answer: a * b,
            right: `${a * b} is right.`,
            traps: [{ value: a + b, response: `${a + b} is ${a} + ${b}, the number of rows and the number across. Count the blocks inside.` }],
            other: typed => `${typed} isn't it. Count the blocks inside the rectangle.`,
          },
          {
            label: `Each block is ${ten(pw)} × ${ten(q)}. That is 10 to what power?`,
            answer: pw + q,
            right: `${pw + q} is right.`,
            traps: [
              { value: pw * q, response: `${pw * q} is ${pw} × ${q}. A power says how many 10s are multiplied together, so count them.` },
              { value: q, response: `${q} is the power along the top only. A block has a height as well.` },
              { value: pw, response: `${pw} is the power down the side only. A block has a width as well.` },
            ],
            other: typed => `${typed} isn't it. Count how many 10s are multiplied together.`,
          },
        ],
      },
      right: `The area is ${a * b} blocks of ${ten(pw + q)}, which is ${sf(a * b, pw + q)}.`,
      explain: [
        `${a} rows of ${b} blocks: ${a} × ${b} = ${a * b}.`,
        `${ten(pw)} is ${COUNT[pw]} 10s multiplied together, and ${ten(q)} is ${COUNT[q]} more. That is ${pw + q} of them, so each block is ${ten(pw + q)}.`,
        `The area is ${sf(a * b, pw + q)}. The powers were different, but the blocks are all the same size.`,
      ],
    },
    blocks: [both, mia, passTen],
    conclude: {
      sentence: ['You can multiply numbers in standard form with ', ', because one power of 10 times another is ', '. Adding needs ', '.'],
      slots: [
        {
          options: ['any powers', 'matching powers only'],
          correct: 0,
          diagnosis: ['', `The rectangle's powers were ${pw} and ${q}, which don't match, and every block came out the same size.`],
          misconception: ['', ''],
        },
        {
          options: ['always a power of 10', 'only sometimes a power of 10'],
          correct: 0,
          diagnosis: ['', `${ten(pw)} × ${ten(q)} was ${ten(pw + q)}, and those powers don't even match. Multiplying 10s by more 10s only ever gives more 10s multiplied together.`],
          misconception: ['', ''],
        },
        {
          options: ['powers that match', 'no change to the powers'],
          correct: 0,
          diagnosis: ['', `${sf(c, cp)} + ${sf(d, dq)} was ${sum}, not ${sf(c + d, cp)}: the ${c} and the ${d} counted different sizes.`],
          misconception: ['', 'combined_unlike_terms'],
        },
      ],
      because: `Multiplying makes one kind of block: ${ten(pw)} × ${ten(q)} is just more 10s multiplied together, ${ten(pw + q)}, whatever the two powers are. `
        + `Adding puts two kinds of piece side by side, and ${ten(pw)} + ${ten(q)} is not a power of 10 at all.`,
    },
    check: [{
      questionId: Q_MULTIPLY,
      because: 'Two to multiply, the first number passing 10. Its traps keep the power, multiply the powers, or stop outside standard form.',
      avoidNumbersOf: `${sf(c, cp)} ${sf(d, dq)} ${sf(e, m)} ${sf(f, m)} ${sf(g, gp)} ${sf(h, hp)}`,
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const standardFormInvestigation: Investigation = {
  skillId: 'standard_form',
  title: 'Standard form',
  invite: 'you find out what the power is really telling you, and why multiplying is easier than adding.',
  underConstruction: 'This lesson is new and still being reviewed. Its checks may change.',
  outcomes: {
    lead: 'Standard form is a way of writing very big and very small numbers so they are easy to read and compare: the '
      + 'distance to a planet, or the width of a cell. It is the same number, only written differently, just as 0.5 and ½ '
      + 'are. It is not like much else in maths, so this starts with what it is and why anyone uses it.',
    // write (remember); explain (understand); calculate (apply); compare (analyse).
    points: [
      'write a big or a small number in standard form',
      'explain why the first number has to be at least 1 and less than 10',
      'compare numbers in standard form by looking at their powers',
      'calculate the sum of two numbers in standard form',
      'explain why multiplying works with any powers and adding does not',
    ],
  },
  parameters: {
    // Three draws, two of them read by two sections far apart (s1: 1 and 4; s2: 2 and 5; s3: 3), so every section has
    // four versions and all 64 draws can be walked quickly.
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3] },
  },
  build: p => [stageWhat(p), stageSmall(p), stageCompare(p), stageAdd(p), stageMultiply(p)],
  transferQuestionIds: [Q_HANDOVER],
  questionSections: {
    // Adding, with one number to put into standard form first.
    [Q_HANDOVER]: 4,
    [Q_TO_ORDINARY]: 1,
    [Q_TO_ORDINARY_SMALL]: 2,
    [Q_MULTIPLY_PLAIN]: 5,
    [Q_MULTIPLY_NEGATIVE]: 5,
    // Dividing is the worked example's, and so is working in a context: null sends them there.
    [Q_DIVIDE]: null,
    [Q_DIVIDE_NEGATIVE]: null,
    [Q_PLANET_MOON]: null,
    [Q_LIGHT]: null,
    [Q_GROWTH]: null,
  },
}
