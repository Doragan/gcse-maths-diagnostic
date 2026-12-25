import type { Block, Investigation, NamedWrong, Params, Stage } from './types'
import { cubeRootWrong, times } from './indices'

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
//   1. Powers of 10 — a ladder the student types, 10² up to 10⁴; then the
//      rule in their own words, up (×10) and then down (÷10); then on down
//      past 10¹: 10⁰ = 1, 10⁻¹ = 0.1 = 1/10. Ten first because the
//      numbers below 1 are ones the student already knows (the reviewer's own
//      way in, 2026-12-04).
//   2. Other bases — was 10 special? The same ladder for a = 2, 3, 4 or 5:
//      only the rule down is asked this time, and on past a¹ a⁰ = 1 and
//      a⁻ⁿ = 1/aⁿ fall out for any base, typed as fractions.
//   3. Half a power — the ladder's row from a⁰ = 1 to a¹ = a split into two
//      equal steps, the same multiplication twice: a^½ is the number that
//      makes a when it multiplies by itself. Then three steps for a^⅓, and
//      one of their own with no ladder.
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
const SHARE: Readonly<Record<number, string>> = { 2: 'half', 3: 'third', 4: 'quarter', 5: 'fifth' }
const COUNT: Readonly<Record<number, string>> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five' }
const RAISED: Readonly<Record<number, string>> = { 2: 'squared', 3: 'cubed', 4: 'raised to the power 4' }

/** The named wrongs with any value already named dropped, the first kept. */
const distinct = (wrong: NamedWrong<number>[]) =>
  wrong.filter((w, k) => wrong.findIndex(o => Math.abs(o.value - w.value) < 1e-9) === k)

/**
 * The slips worth naming where the root of c is typed: a share of c (the
 * fraction taken as a multiplier, exact or to 2 and 1 places), half of it, the
 * square root, and c with no root taken. For a cube root, the indices lesson's
 * own. Before the review of 2026-12-24 none was named here, and every wrong
 * number was told the move, which held the root.
 */
function rootWrong(c: number, n: number): NamedWrong<number>[] {
  const notTaken: NamedWrong<number> = {
    value: c, why: `${c} is the number itself: its ${ROOT[n]} still has to be taken.`, misconception: 'stopped_one_step_early',
  }
  if (n === 3) return distinct([...cubeRootWrong(c, true), notTaken])
  const share = c / n
  // 32 ÷ 5 = 6.4 ends, and is named once, unrounded.
  const ends = Math.abs(share * 100 - Math.round(share * 100)) < 1e-9
  const shares = ends ? [share] : [+share.toFixed(2), +share.toFixed(1)]
  const sq = Math.sqrt(c)
  return distinct([
    ...shares.map(v => ({
      value: v,
      why: `${v} is a ${SHARE[n]} of ${c}${ends ? '' : ', rounded'}: the ${vulgar(1, n)} taken as a `
        + `multiplier. ${COUNT[n][0].toUpperCase()}${COUNT[n].slice(1)} of the ${ROOT[n]} multiply to make the number.`,
      misconception: 'power_confused_with_multiply',
    })),
    ...(n !== 2 ? [{ value: c / 2, why: `${c / 2} is half of ${c}. A root is not a share of the number.`, misconception: '' }] : []),
    ...(n !== 2 && Number.isInteger(sq) ? [{
      value: sq, why: `${sq} is the square root: ${sq} × ${sq} = ${c}. A ${ROOT[n]} needs ${COUNT[n]} of it to multiply.`, misconception: '',
    }] : []),
    notTaken,
  ])
}

/**
 * The slips worth naming where r to the power m is typed, after the root of
 * a^(m/n) is found: r × m, the square done as times 2 that section 5 is built
 * round; the root left as it is; and a × m/n, the fraction taken as a
 * multiplier all along (review, 2026-12-24).
 */
function powerWrong(a: number, m: number, n: number, r: number): NamedWrong<number>[] {
  const asMultiplier = a * m / n
  return distinct([
    {
      value: r * m,
      why: `${r * m} is ${r} × ${m}: the power taken as a multiplier. ${r}${sup(m)} is ${times(r, m)}.`,
      misconception: 'power_confused_with_multiply',
    },
    { value: r, why: `${r} is the ${ROOT[n]} alone: it still has to be ${RAISED[m]}.`, misconception: 'stopped_one_step_early' },
    ...(Number.isInteger(asMultiplier) ? [{
      value: asMultiplier,
      why: `${asMultiplier} is ${a} × ${vulgar(m, n)}: the fraction taken as a multiplier. As a power, it is a root and a `
        + 'power.',
      misconception: 'power_confused_with_multiply',
    }] : []),
  ])
}

// ─── Stage 1: powers of 10 ───────────────────────────────────────────────────
//
// The reviewer's own way in (2026-12-04): 10² on screen, worked out by the
// student, then 10³ and 10⁴ above it; then, in their own words, what takes a
// row up and what takes it down — up first, then down, never both at once —
// and on down past 10¹ a row at a time (lib/skills/ladder.ts). Ten first,
// because every number it lands on below 1 is a decimal the student can
// already read.
//
// It was a place-value chart with the digits in a strict grid, built for the
// student before anything was asked. The review found the grid confusing, the
// Next button easy to miss, and a grid that could not hold another base; and
// the "try any power" box under it is now the ladder's own lower rows.

/** The ladder's rows: 10² first, up to 10⁴, then down from 10¹ to 10⁻³. */
const LADDER_UP = [2, 3, 4] as const
const LADDER_DOWN = [1, 0, -1, -2, -3] as const

function powersOfTen(): Stage {
  return {
    title: 'Powers of 10',
    ask: 'Each row of the ladder is a power of 10, written as an ordinary number. Fill them in, and find '
      + 'what takes you from one row to the next. (New to powers like 10³? Start with the indices lesson.)',
    // Back to the whole powers, for a student who needs them first (2026-12-21).
    links: [{ text: 'the indices lesson', skillId: 'indices' }],
    blocks: [{
      kind: 'ladder',
      label: 'The ladder',
      intro: 'A power says how many 10s are multiplied together: 10² is two of them.',
      base: 10,
      up: LADDER_UP,
      down: LADDER_DOWN,
    }],
    conclude: {
      sentence: ['10⁰ is ', ', and 10 to a negative power is ', ' 10 to the same positive power.'],
      slots: [
        {
          options: ['1', '0'],
          correct: 0,
          diagnosis: [
            '',
            'Your ladder says otherwise: one row down from 10¹ = 10 is 10 ÷ 10 = 1.',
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
      because: 'Going down a row divides by 10. From 10¹ = 10 that gives 10⁰ = 1, then 10⁻¹ = 0.1 = {1/10} '
        + 'and 10⁻² = 0.01 = {1/100}: each negative power is 1 over the positive one, and its 1 sits that '
        + 'many places after the decimal point.',
      algebraLead: 'For 10 to the power of a whole number, n:',
      algebra: '10⁰ = 1\n10⁻ⁿ = {1/10ⁿ}',
    },
    check: [{
      questionId: Q_POWER_OF_TEN,
      // Not a number this section has just worked (review, 2026-12-24).
      avoidNumbersOf: '10⁻²',
      because: 'Write a negative power of 10 as a decimal — one of the ladder\'s lower rows. Its traps '
        + 'make the answer negative, multiply 10 by the power, or put the 1 a place too far or too near.',
    }],
  }
}

// ─── Stage 2: other bases ───────────────────────────────────────────────────
//
// The same ladder as section 1, for the powers of a (review, 2026-12-04): a²
// to a⁴ typed going up, then what takes a row down — asked on its own this
// time, since going up was found in section 1 — and on down past a¹ to a⁰ = 1
// and the negative powers, typed as fractions: 1/3 never stops as a decimal.
// It replaced a guess at a⁰, a box to try powers in, and bars of ones against
// parts of 1 — the old section 1's shape again, for another number.

/** The base. */
const S1 = [2, 3, 4, 5] as const

/**
 * Then the ladder for 0, one row down: the rule says "any number except 0",
 * and the student sees why before they are asked to say it (review,
 * 2026-12-04 — the rule named the exception before anything had shown it).
 * Every other ladder got a⁰ = 1 as a ÷ a; going down from 0¹ = 0 is ÷ 0.
 */
const ZERO: Block = {
  kind: 'solve',
  label: 'What about 0?',
  intro: 'Every ladder so far goes down a row by dividing by its number. Try it with 0: going up, '
    + '0² = 0 × 0 = 0, and 0¹ = 0. What is one row down from 0¹?',
  start: '0¹ = 0',
  steps: [{
    move: 'Down a row: ÷ 0',
    line: '0⁰ = 0 ÷ 0, which cannot be worked out',
    ask: {
      kind: 'choose',
      wrong: [
        {
          line: '0⁰ = 1',
          why: 'The other ladders got 1 as a number divided by itself. Here the row above is 0, so going '
            + 'down divides by 0 — and ÷ 0 would have to undo × 0, which turns every number into 0.',
          misconception: '',
        },
        {
          line: '0⁰ = 0',
          why: '0 divided by a number is 0, but here 0 is what you divide BY. ÷ 0 would have to undo × 0, '
            + 'which turns every number into 0, so there is no way back to just one of them.',
          misconception: '',
        },
      ],
    },
  }],
  after: 'Dividing by 0 cannot be done, so the ladder for 0 stops at 0¹: 0⁰ and the negative powers of 0 '
    + 'have no value. That is why the rule below leaves 0 out.',
}

function otherBases(p: Params): Stage {
  const a = S1[p.s1]
  return {
    title: 'Other bases',
    ask: `Does the same happen with other numbers? Here is the ladder for the powers of ${a}. Fill it in, and `
      + `see what happens below ${a}¹.`,
    coldAsk: `Here is a ladder for the powers of ${a}: each row is a power of ${a}, written as an ordinary number. `
      + `Fill it in, and see what happens below ${a}¹.`,
    blocks: [{
      kind: 'ladder',
      label: `The ladder for ${a}`,
      intro: `A power says how many ${a}s are multiplied together: ${a}² is two of them.`,
      base: a,
      up: [2, 3, 4],
      down: [1, 0, -1, -2],
      rules: ['down'],
    }, ZERO],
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
            `Your ladder says otherwise: ${a}⁰ came out as ${a} ÷ ${a}, and any number divided by itself is 1.`,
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
      algebraLead: 'For any number a except 0, to the power of a whole number, n:',
      algebra: 'a⁰ = 1\na⁻ⁿ = {1/aⁿ}',
    },
    naming: {
      label: 'Concept',
      term: 'reciprocal',
      means: `1 over a number is its reciprocal. A negative power is the reciprocal of the positive one: `
        + `on your ladder, ${a}² = ${a ** 2} and ${a}⁻² = {1/${a ** 2}}.`,
      elsewhere: '*Reciprocal* is from the Latin for going back and forth, as in *reciprocate*: '
        + 'two numbers that undo each other, like 4 and {1/4}.',
      onThePaper: 'Write 5⁻² as a fraction. / Find the value of 7⁰.',
    },
    check: [{
      questionId: Q_NEGATIVE,
      // Not a number this section has just worked (review, 2026-12-24).
      avoidNumbersOf: `${a}⁻²`,
      because: 'Write a negative power as a fraction, asked straight — the rule this section built. '
        + 'Its traps make the answer negative, or forget the 1 over.',
    }],
  }
}

// ─── Stage 3: half a power ───────────────────────────────────────────────────
//
// On the ladder, one row up from b⁰ = 1 to b¹ = b multiplies by b. Split that
// row into two equal steps, the same multiplication twice, and each step is
// the number that makes b when it multiplies by itself: the row halfway, b^½,
// is the square root. Three equal steps make the cube root, b^⅓, with b^⅔ the
// row above it. This is a^½ × a^½ = a¹ — multiplying adds the powers — on the
// ladder the student already has (review, 2026-12-04: it replaced a guess at
// b^½, a box to try numbers in, and squares drawn by area).

/** [the square split in two, the cube split in three, the cube to try]. */
const S2 = [[9, 8, 27], [16, 27, 64], [25, 64, 8], [36, 125, 27]] as const

function halfAPower(p: Params): Stage {
  const [b, c, d] = S2[p.s2]
  const rb = Math.round(Math.sqrt(b))
  const rc = Math.round(Math.cbrt(c))
  const rd = Math.round(Math.cbrt(d))
  const halves: Block = {
    kind: 'split',
    label: 'Halfway up a row',
    intro: `On the ladder for ${b}, going up from ${b}⁰ = 1 to ${b}¹ = ${b} multiplies by ${b}, all in one go. `
      + `${b}^{½} sits halfway: the climb made in two equal steps instead, each multiplying by the same number.`,
    base: b,
    parts: 2,
    after: `${rb} × ${rb} = ${b}, so ${b}^{½} = √${b} = ${rb}: a power of ½ is the square root.`,
  }
  const thirds: Block = {
    kind: 'split',
    label: 'A third of a row',
    intro: `Now the ladder for ${c}, and its row from ${c}⁰ = 1 to ${c}¹ = ${c} split into three equal steps: `
      + `${c}^{⅓}, then ${c}^{⅔}.`,
    base: c,
    parts: 3,
    after: `${rc} × ${rc} × ${rc} = ${c}, so ${c}^{⅓} = ∛${c} = ${rc}: a power of ⅓ is the cube root.`,
  }
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: `No ladder this time: three of ${d}^{⅓} multiply to make ${d}.`,
    start: `${d}^{⅓}`,
    steps: [{
      move: `${rd} × ${rd} × ${rd} = ${d}`,
      line: `${d}^{⅓} = ${rd}`,
      ask: {
        kind: 'type',
        before: `${d}^{⅓} = `,
        answer: rd,
        after: '',
        // The indices lesson's slips on a cube root, each opening with its own
        // value: on 8^⅓ none was named at all, and every wrong number was told
        // the move, "2 × 2 × 2 = 8" (review, 2026-12-24).
        wrong: cubeRootWrong(d, true),
        nudge: `Which number, three times over, multiplies to make ${d}?`,
      },
    }],
    after: `${rd} × ${rd} × ${rd} = ${d} ✓`,
  }
  return {
    title: 'Half a power',
    ask: 'A ladder of powers has a row for every whole power, each the row below multiplied by the base. '
      + 'What goes halfway between two rows?',
    blocks: [halves, thirds, own],
    // The square and cube root are named in the blocks, as soon as each is
    // found (review, 2026-12-05), so the rule takes them one step further
    // rather than asking for them again: a power of ¼, which section 4 uses.
    conclude: {
      sentence: ['A power of ½ is the square root, and a power of ⅓ the cube root. So a power of ¼ is the ', '.'],
      slots: [{
        options: ['fourth root', 'quarter'],
        correct: 0,
        diagnosis: [
          '',
          'A quarter of 16 is 4, but four steps of 16^{¼} have to multiply to 16, and 4 × 4 × 4 × 4 is 256. '
            + 'The steps are 2: 2 × 2 × 2 × 2 = 16.',
        ],
        misconception: ['', 'power_confused_with_multiply'],
      }],
      because: 'A power of ¼ splits the row from a⁰ = 1 to a¹ = a into four equal steps, so four of a^{¼} '
        + 'multiply to make a: the fourth root. The bottom of the fraction says how many steps, and so '
        + 'which root.',
      algebraLead: 'For any positive number a:',
      algebra: 'a^{½} = √a\na^{⅓} = ∛a\na^{¼} = ⁴√a',
    },
    check: [
      {
        questionId: Q_HALF,
        // Not a number this section has just worked (review, 2026-12-24).
        avoidNumbersOf: `${b} ${c} ${d}`,
        because: 'A power of ½, asked straight. Its traps halve the number or square it.',
      },
      {
        questionId: Q_THIRD,
        // Not a number this section has just worked (review, 2026-12-24).
        avoidNumbersOf: `${b} ${c} ${d}`,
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
        ask: {
          kind: 'type', before: '= ', answer: ro.r, after: sup(em),
          wrong: rootWrong(e, en),
          nudge: `Which number, ${COUNT[en]} times over, multiplies to make ${e}?`,
        },
      },
      {
        move: `Work out ${ro.r}${sup(em)}`,
        line: `= ${ro.value}`,
        ask: { kind: 'type', before: '= ', answer: ro.value, after: '', wrong: powerWrong(e, em, en, ro.r) },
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
      // The root written before it is worked out, as in "Your turn" above
      // (review, 2026-12-05: the typed root came with no line saying it).
      {
        move: `The ${ROOT[gn]}, then the ${POWER[gm]}`,
        line: `= 1 ÷ (${g}^{${vulgar(1, gn)}})${sup(gm)}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `= 1 ÷ (${g} × ${negFrac})`,
              why: `That multiplies by ${negFrac}. A power is not a multiplier: ${negFrac} as a power is a `
                + `${ROOT[gn]} and a ${POWER[gm]}.`,
              misconception: 'power_confused_with_multiply',
            },
            {
              line: `= 1 ÷ (${g}^{${vulgar(1, gm)}})${sup(gn)}`,
              why: `That has the top and bottom swapped: the bottom, ${gn}, is the root, and the top, ${gm}, `
                + 'the power.',
              misconception: '',
            },
          ],
        },
      },
      {
        move: `${g}^{${vulgar(1, gn)}} = ${rg.r}`,
        line: `= 1 ÷ ${rg.r}${sup(gm)}`,
        ask: {
          kind: 'type', before: '= 1 ÷ ', answer: rg.r, after: sup(gm),
          wrong: rootWrong(g, gn),
          nudge: `Which number, ${COUNT[gn]} times over, multiplies to make ${g}?`,
        },
      },
      {
        move: `Work out ${rg.r}${sup(gm)}`,
        line: `= 1 ÷ ${rg.value}`,
        ask: { kind: 'type', before: '= 1 ÷ ', answer: rg.value, after: '', wrong: powerWrong(g, gm, gn, rg.r) },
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
      // Not a number this section has just worked (review, 2026-12-24).
      avoidNumbersOf: `${a} ${m}/${n} ${e} ${em}/${en} ${g} ${gm}/${gn}`,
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
      because: 'A power tells you how many of a number multiply together, and every kind of power carries that '
        + 'on: a 2 is two of the number multiplied, a minus is 1 over the positive power, and a fraction is a root and a power together, as in section 4. None of them '
        + 'is a times-by, and none of them makes the answer negative.',
    },
    check: [{
      questionId: Q_NEGATIVE_FRACTION,
      // Not a number this section has just worked (review, 2026-12-24).
      avoidNumbersOf: `${kn} 2 3`,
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
