import type { Block, Investigation, NamedWrong, Params, Stage } from './types'
import { sup } from './fractionalAndNegativeIndices'
import {
  CUBE_MAX, HUNDREDTHS_MAX, TILE_MAX, cubeGrid, hundredthsAxes, hundredthsGrid, isSquare, num, tileAxes, tileGrid,
  tileSquare,
} from '../../lib/skills/indicesFigures'

// ─────────────────────────────────────────────────────────────────────────────
// Indices — the thirteenth investigation, and the first stop on the Foundation
// track (doc 35, unit 1, Calculating): the only lesson in its first unit.
//
// The papers ask for it in short, bare parts, nearly all worth a mark and most
// on the non-calculator paper (about 60 Foundation parts coded): work out a
// power, a square or cube root, pick out a square or cube number, write a
// repeated multiplication as a power, square a negative or a decimal, and keep
// the order of operations round a power. The five sections follow them:
//
//   1. Powers — 2⁵ or 5², which is bigger? A power tells you how many numbers
//      multiply together; it is not a multiplier. Then the ladder of powers,
//      typed going up, and a multiplication written back as a power.
//   2. Squares and square roots — tiles laid in a square: the number of tiles
//      is the side times itself, and the square root goes back to the side.
//      Halving is the trap.
//   3. Cubes and cube roots — a cube of small cubes, built a layer at a time,
//      then Ravi's "divide by 3" for a cube root.
//   4. Squaring a decimal — 0.3² is smaller than 0.3: a part of a part, on a
//      square ruled in hundredths.
//   5. Powers first — k × a², a negative number squared, and a root over a
//      take-away: a power comes before × and −.
//
// Index laws proper (simplifying indices) are a skill of their own in unit 10,
// and zero, negative and fractional powers are the Higher lesson's; neither is
// taken in here.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** "Calculate aᵇ", b = 2 or 3 (d1, published). One trap, a × b. */
const Q_POWER = '5636b618-8d68-4eaa-a290-9eb94d4c4376'
/**
 * "Work out aᵇ": 11² to 15², or 2³ to 5³ (d2, published). It asked for 2⁷, 5⁴ and
 * the like until the user kept it to squares up to 15 and cubes up to 5
 * (2026-12-23). Its traps multiply, stop a factor short, add, square the 10 and
 * the units apart, or cube one factor too far.
 */
const Q_SQUARE_OR_CUBE = 'af8ebb07-d041-44de-8af6-aecb5a87224e'
/** "Work out √n", a three-digit square (d2, DRAFT — B). Its traps halve, go negative, square, or quarter. */
const Q_SQUARE_ROOT = 'c9a59ac7-1228-45b3-ab73-aad3eb2338f7'
/** "Work out ∛n" (d3, DRAFT — C). Its traps divide by 3, halve, multiply by 3, or square. */
const Q_CUBE_ROOT = '3f128812-06db-4d25-98ff-77237a93ab5f'
/** "Work out 0.a²" (d2, DRAFT — D). Its traps put the point one place in, double, drop the point, or go a place too far. */
const Q_DECIMAL_SQUARE = 'eeba9e77-689f-41ff-8a0a-6e45d313baec'
/** "Work out √(a² − b²)" (d3, published): the order of operations round a root. */
const Q_ROOT_OF_DIFFERENCE = 'c3c59e29-b5ca-41f6-805a-5469fa6ad2f8'
/** Three parts, aᵇ, √n and (−n)² (d2, published): multi-part, so the handover, not a check. */
const Q_HANDOVER = 'e5a4987d-4435-4070-b31d-60386f834b50'
/** "Calculate ax² + bx when x = c" (published), tagged substitution and indices. */
const Q_SUBSTITUTION_SQUARE = '54a0901b-a61f-40bb-a4a8-b03869a56155'
/** p³ × q = N, two primes to find (exam, published): its hard part is prime factors. */
const Q_PRIME_CUBE = '034f3789-97cb-4e41-8411-2da35525f352'
/** n = 2ᵃ × 3ᵇ × p (exam, published): its hard part is prime factors. */
const Q_PRIME_POWERS = '5bedc561-259d-4d22-a443-4ab78b0e4aa9'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** a × a × … × a, b of them. */
export const times = (a: number | string, b: number) => Array.from({ length: b }, () => String(a)).join(' × ')
/** aᵇ as the page writes it. */
const pow = (a: number | string, b: number) => `${a}${sup(b)}`
const COUNT: Readonly<Record<number, string>> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven' }

// ─── Stage 1: powers ─────────────────────────────────────────────────────────
//
// 2⁵ or 5²: which is bigger? A student who takes a power to be a multiplier
// says they are the same, both 10 — which is the paper's commonest trap (5² as
// 10, 2³ as 6) asked so that it shows. The bigger power does not always win:
// 2³ is smaller than 3². Then the ladder (lib/skills/ladder.ts), typed going
// up, with only the rule going up asked; then a multiplication written back as
// a power, and 1 to a power.

/** [a, b]: aᵇ against bᵃ. Never 2 and 4, where 2⁴ = 4² = 16. */
export const S1 = [[2, 5], [2, 3], [3, 4], [2, 6]] as const

/** [c, k, n]: c × c × … (k of them), to write as a power, and n for 1ⁿ. c is never k, or the base would be the answer. */
export const S1_OWN = [[7, 4, 6], [6, 5, 7], [9, 4, 5], [8, 5, 4]] as const

/** The ladder's base and the powers typed going up. */
export const ladderFor = (a: number) => ({ base: a, up: a === 2 ? [2, 3, 4, 5] : [2, 3, 4] })

function stagePowers(p: Params): Stage {
  const [a, b] = S1[p.s1]
  const ab = a ** b
  const ba = b ** a
  const [big, small] = ab > ba ? [pow(a, b), pow(b, a)] : [pow(b, a), pow(a, b)]
  const [bigV, smallV] = ab > ba ? [ab, ba] : [ba, ab]
  const smallBiggerPower = (ab > ba ? a : b) > (ab > ba ? b : a)
  const ladder = ladderFor(a)
  const lb = ladder.base
  /** The second ladder: 3 after 2, and 2 after 3. */
  const other = ladderFor(lb === 2 ? 3 : 2)
  const [c, k, n] = S1_OWN[p.s1]
  const writeAsPower: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Now the other way round: a multiplication, written as a power.',
    start: times(c, k),
    steps: [{
      move: `Count the ${c}s`,
      line: `= ${c} to the power ${k}`,
      ask: {
        kind: 'type',
        before: `= ${c} to the power `,
        answer: k,
        after: '',
        wrong: [
          {
            value: k - 1,
            why: `${k - 1} is the number of × signs. The power tells you how many ${c}s there are, and there is one more `
              + `${c} than there are signs.`,
            misconception: '',
          },
          {
            value: c,
            why: `${c} is the number being multiplied. The power says how many of it there are.`,
            misconception: '',
          },
        ],
      },
    }],
    after: `${times(c, k)} = ${pow(c, k)}, said "${c} to the power ${k}".`,
  }
  const one: Block = {
    kind: 'solve',
    label: 'And one more',
    intro: `What is ${pow(1, n)}?`,
    start: pow(1, n),
    steps: [{
      move: `${n} of the number 1 multiplied`,
      line: `= ${times(1, n)} = 1`,
      ask: {
        kind: 'type',
        before: `= ${times(1, n)} = `,
        answer: 1,
        after: '',
        wrong: [
          { value: n, why: `${n} is 1 × ${n}. ${pow(1, n)} is ${COUNT[n]} 1s multiplied together, and 1 × 1 is still 1.`, misconception: 'power_confused_with_multiply' },
          { value: n + 1, why: `${n + 1} is 1 + ${n}. A power multiplies, and 1 × 1 is still 1.`, misconception: 'added_instead_of_operating' },
        ],
      },
    }],
    after: `However many 1s multiply, the answer is 1: ${pow(1, n)} = 1.`,
  }
  return {
    title: 'Powers',
    ask: `${pow(a, b)} is said "${a} to the power ${b}", and ${pow(b, a)} is "${b} to the power ${a}". Which is bigger?`,
    predict: {
      prompt: 'Which is bigger?',
      on: {
        kind: 'choice',
        options: [big, small, 'They are the same'],
        correct: 0,
        wrong: [
          '',
          `${small} is the smaller of the two${smallBiggerPower ? ', though its power is the bigger number' : ''}.`,
          `They would be the same if a power multiplied by its number: ${a} × ${b} and ${b} × ${a} are both ${a * b}. `
            + 'A power does something else.',
        ],
      },
      right: `${big} is bigger.`,
      explain: [
        `${pow(a, b)} is shorthand for ${COUNT[b]} ${a}s multiplied together: ${times(a, b)} = ${ab}.`,
        `${pow(b, a)} is ${COUNT[a]} ${b}s multiplied together: ${times(b, a)} = ${ba}.`,
        `${bigV} is more than ${smallV}.`,
      ],
    },
    blocks: [
      {
        kind: 'ladder',
        label: 'The ladder',
        intro: `Here are the powers of ${lb}, one to a row. Each row is ${lb}s multiplied together: ${pow(lb, 2)} is two `
          + 'of them. Work each row out.',
        base: lb,
        up: ladder.up,
        down: [1, 0],
      },
      // The same rule on another number, to show it was not something about ${lb} (review, 2026-12-21).
      {
        kind: 'ladder',
        label: 'Another number',
        intro: `Does the same work for another number? Here are the powers of ${other.base}. Work each row out.`,
        base: other.base,
        up: other.up,
        down: [1, 0],
      },
      writeAsPower,
      one,
    ],
    conclude: {
      sentence: ['A power tells you ', '. Going up one power ', '.'],
      slots: [
        {
          options: ['how many of the number multiply together', 'what to multiply the number by'],
          correct: 0,
          diagnosis: [
            '',
            `What to multiply by gives ${a} × ${b} = ${a * b} for ${pow(a, b)} and ${pow(b, a)} alike, but they came to `
              + `${ab} and ${ba}. Your ladder had ${pow(lb, 3)} = ${times(lb, 3)} = ${lb ** 3}, not ${lb} × 3.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
        {
          options: [`multiplies by the number once more`, 'adds the number on'],
          correct: 0,
          diagnosis: [
            '',
            `Adding ${lb} would take ${pow(lb, 3)} = ${lb ** 3} to ${lb ** 3 + lb}, but the row above it was `
              + `${lb ** 4}: ${lb ** 3} × ${lb}.`,
          ],
          misconception: ['', 'added_instead_of_operating'],
        },
      ],
      because: `${pow(lb, 4)} is ${times(lb, 4)}: four ${lb}s. That is ${pow(lb, 3)}, three of them, with one more ${lb} `
        + `on the end: ${lb ** 3} × ${lb} = ${lb ** 4}. A power is never the number times the power, except by `
        + `chance: 2² = 2 × 2 is 2 doubled as well. Going down divides by ${lb}, and the ladder does not stop at `
        + `${pow(lb, 0)} = 1: below it are the negative powers. They come later, once you are sure of everything in `
        + 'this lesson, in the fractional and negative indices lesson (Higher).',
    },
    // Where the ladder goes next (2026-12-21): in the because, not the ask, so the prediction stays one question.
    links: [{ text: 'the fractional and negative indices lesson', skillId: 'fractional_and_negative_indices' }],
    // Not a definition (review, 2026-12-21): the words the student will meet for the same thing.
    naming: {
      label: 'Other words for it',
      term: 'power, index, exponent',
      means: `The small raised ${b} in ${pow(a, b)} goes by three names: the power, the index (plural `
        + `indices) or the exponent. Each tells you how many ${a}s multiply together, and ${a}, the number `
        + `multiplied, is the base. It is shorthand in the same way as ×: ${a} × ${b} is ${COUNT[b]} ${a}s added, and `
        + `${pow(a, b)} is ${COUNT[b]} ${a}s multiplied.`,
      elsewhere: 'On a calculator the key is marked xʸ, xⁿ or ^, and a spreadsheet or a computer writes 2⁵ as 2^5.',
      onThePaper: '"Work out 3⁵", or "Write 4 × 4 × 4 × 4 × 4 × 4 as a power of 4". The paper says power, index or '
        + 'indices; they all mean the same.',
    },
    check: [
      {
        questionId: Q_POWER,
        because: 'aᵇ with b = 2 or 3, asked straight. Its trap multiplies the base by the power.',
        // Nor 3² or 3³, which the ladder of 3s has just worked out.
        avoidNumbersOf: '3² 3³',
      },
      {
        questionId: Q_SQUARE_OR_CUBE,
        because: 'A square past 10 × 10, or a small cube. Its traps multiply, stop a factor short, add, or square '
          + 'the 10 and the units apart.',
        // The two ladders always show 2³ and 3³ worked out.
        avoidNumbersOf: '2³ 3³',
      },
    ],
  }
}

// ─── Stage 2: squares and square roots ───────────────────────────────────────
//
// Tiles laid in a square (lib/skills/indicesFigures, tileGrid): rows and
// columns of the same length, so the tiles are the side times itself, and the
// square root goes back from the tiles to the side. The prediction asks the
// side of a square of n tiles, which halving and sharing round four sides both
// get wrong. The try-it takes any number of tiles: some make a square, most
// fall short of the next one.

/** The tiles in the predicted square. */
export const S2 = [36, 49, 64, 81] as const

function stageSquares(p: Params): Stage {
  const n = S2[p.s2]
  const r = Math.round(Math.sqrt(n))
  return {
    title: 'Squares and square roots',
    axes: tileAxes(),
    ask: `${n} square tiles are laid in a square, with no gaps. How many tiles are there along each side?`,
    predict: {
      prompt: 'Along each side…',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'tiles along a side =',
          answer: r,
          right: `${r} is right.`,
          traps: [
            {
              value: n / 2,
              response: `${num(n / 2)} is half of ${n}. A square ${num(n / 2)} tiles along would have ${num(n / 2)} rows of `
                + `${num(n / 2)}: far more than ${n} tiles.`,
            },
            {
              value: n / 4,
              response: `${num(n / 4)} is ${n} shared out between the four sides. The tiles fill the whole square, not `
                + 'just its edges.',
            },
          ],
          other: typed => `${typed} isn't it. The tiles fill the square in rows, and every row is as long as a side.`,
        }],
      },
      right: `${r} along each side.`,
      explain: [
        `${r} rows of ${r} tiles is ${r} × ${r} = ${n}.`,
        `So a square of ${n} tiles is ${r} tiles along each side.`,
      ],
    },
    control: {
      name: 'n',
      prompt: 'How many tiles?',
      hint: `Any whole number of tiles, from 1 to ${TILE_MAX}.`,
      domain: { min: 1, max: TILE_MAX, step: 1 },
      suggest: [20, 25, 50],
      // The row picked, or before anything is tried the square just predicted.
      render: (drawn, current) => tileGrid(drawn[current] ?? n),
      verb: 'try',
      offAxes: true,
      label: v => `${v} tiles`,
      row: v => {
        const { side, left } = tileSquare(v)
        return left === 0
          ? [String(v), 'yes', `${side}, as ${side} × ${side} = ${v}`]
          : [String(v), 'no', `between ${side} and ${side + 1}`]
      },
      coverage: drawn => {
        if (!drawn.some(isSquare)) return 'None of those made a square. Try another number of tiles.'
        if (drawn.every(isSquare)) return 'Every one so far made a square. Try a number that doesn\'t.'
        return null
      },
    },
    observe: { headers: ['tiles', 'a square?', 'tiles along a side'] },
    conclude: {
      // What you get, rather than what it is (review, 2026-12-21); the cube rule says it the same way.
      sentence: ['A square number is what you get when you multiply a whole number ', '. Its square root is what you ',
        ' to get the square number.'],
      slots: [
        {
          options: ['by itself', 'by 2'],
          correct: 0,
          diagnosis: [
            '',
            `${n} tiles made a square ${r} along each side: ${r} rows of ${r}, ${r} × ${r}. ${r} × 2 is only ${r * 2}.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
        {
          options: ['multiply by itself', 'halve'],
          correct: 0,
          diagnosis: [
            '',
            `Half of ${n} is ${num(n / 2)}, and ${num(n / 2)} rows of ${num(n / 2)} tiles is far more than ${n}. The side of `
              + `the square was ${r}.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
      ],
      because: `Tiles laid in a square make rows and columns of the same length, so the number of tiles is the side `
        + `times itself: ${r} × ${r} = ${n}. Going back, from the tiles to the side, is the square root: √${n} = ${r}.`,
    },
    naming: {
      term: 'squared, and the square root',
      means: `${r} × ${r} is written ${r}² and said "${r} squared", because ${r} rows of ${r} make a square. Going `
        + `back, √${n} = ${r} is said "the square root of ${n}".`,
      elsewhere: 'A plant grows up from its root. A square number grows from its side, and the side is its root.',
      onThePaper: '"Write down the square number in this list", or "Work out √121". The √ sign means the positive '
        + 'square root.',
    },
    check: [{
      questionId: Q_SQUARE_ROOT,
      because: 'The square root of a three-digit square, asked straight. Its traps halve, give the negative root, '
        + 'square, or take a quarter.',
    }],
  }
}

// ─── Stage 3: cubes and cube roots ───────────────────────────────────────────
//
// A cube of small cubes, s along every edge: s layers of s × s. The prediction
// is the count, which × 3, one layer and the squares on the outside all get
// wrong. Then the cube numbers typed up to 5³ as the cube grows a layer at a
// time, Ravi's "divide by 3" for a cube root (the paper's "is he right?"), and
// a cube root of the student's own.
//
// Sides 3 and 6 are never predicted: at 3, × 3 and one layer are both 9; at 6,
// the squares on the outside, 6 × 36, come to 216 — the answer.

/** [the predicted cube's side, Ravi's cube number, the cube number to root]. Ravi's divide by 3 exactly. */
export const S3 = [[4, 27, 125], [5, 216, 64], [4, 216, 125], [5, 27, 64]] as const

/** The wrong values section 3's prediction names, for a cube s along each edge. */
export function cubeTraps(s: number) {
  return {
    /** s × 3. */
    timesThree: 3 * s,
    /** One layer, s × s. */
    oneLayer: s * s,
    /** The small squares on the outside: six faces of s × s. */
    outside: 6 * s * s,
  }
}

/** The cube numbers typed, by side. */
export const CUBES_TYPED = [2, 3, 4, 5] as const

/** A typed cube-number line's named slips: × 3, and one layer (the same number at 3, said once). */
function cubeWrong(b: number): NamedWrong<number>[] {
  const layer: NamedWrong<number> = {
    value: b * b,
    why: `${b * b} is one layer, ${b} × ${b}. The cube is ${b} layers tall.`,
    misconception: 'stopped_one_step_early',
  }
  if (b * b === 3 * b) return [layer]
  return [
    {
      value: 3 * b,
      why: `${3 * b} is ${b} × 3. ${pow(b, 3)} is three ${b}s multiplied: ${times(b, 3)}.`,
      misconception: 'power_confused_with_multiply',
    },
    layer,
  ]
}

/**
 * The slips worth naming on ∛c: a third (exact, or to 1 and 2 places), a half,
 * and the square root. `asPower` words the third for c^⅓ in the fractional
 * indices lesson, which has no Ravi, and never writes "÷ 3" — on 27^⅓ that
 * would say the answer (review, 2026-12-24).
 */
export function cubeRootWrong(c: number, asPower = false): NamedWrong<number>[] {
  const third = c / 3
  const thirds = Number.isInteger(third) ? [third] : [+third.toFixed(2), +third.toFixed(1)]
  const rounded = Number.isInteger(third) ? '' : ', rounded'
  const out: NamedWrong<number>[] = thirds.map(v => ({
    value: v,
    why: asPower
      ? `${num(v)} is a third of ${c}${rounded}: the ⅓ taken as a multiplier. Three of the cube root multiply to `
        + 'make the number.'
      : `${num(v)} is ${c} ÷ 3${rounded}: a third, which was Ravi's slip. Three of the cube root multiply to make `
        + 'the number.',
    misconception: 'power_confused_with_multiply',
  }))
  out.push({ value: c / 2, why: `${num(c / 2)} is half of ${c}. A cube root is not a share of the number.`, misconception: '' })
  const sq = Math.sqrt(c)
  if (Number.isInteger(sq)) {
    out.push({ value: sq, why: `${sq} is the square root: ${sq} × ${sq} = ${c}. A cube root needs three of it to multiply.`, misconception: '' })
  }
  return out
}

function stageCubes(p: Params): Stage {
  const [s, R, O] = S3[p.s3]
  const t = cubeTraps(s)
  const rr = Math.round(Math.cbrt(R))
  const ro = Math.round(Math.cbrt(O))
  const build: Block = {
    kind: 'solve',
    label: 'Try it yourself',
    intro: 'The cube numbers, one at a time. Each one is a cube of small cubes, a layer bigger than the one before.',
    start: `${pow(1, 3)} = ${times(1, 3)} = 1`,
    figure: at => cubeGrid(Math.min(CUBES_TYPED[Math.min(at, CUBES_TYPED.length - 1)], CUBE_MAX)),
    steps: CUBES_TYPED.map(b => ({
      move: `${b} layers of ${b} × ${b}`,
      line: `${pow(b, 3)} = ${times(b, 3)} = ${b ** 3}`,
      ask: { kind: 'type' as const, before: `${pow(b, 3)} = ${times(b, 3)} = `, answer: b ** 3, after: '', wrong: cubeWrong(b) },
    })),
    // How fast they climb (review, 2026-12-21), against the squares of the section before.
    after: `Those are the cube numbers: 1, ${CUBES_TYPED.map(b => b ** 3).join(', ')}. They climb far faster than the `
      + `square numbers, 1, ${CUBES_TYPED.map(b => b * b).join(', ')}: each edge one longer adds a whole layer, and `
      + 'every layer is bigger than the last. 10³ is already 1000.',
  }
  const ravi: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Ravi says, "To find a cube root, divide by 3." Here is his working. Which is the first line that is wrong?',
    start: `∛${R}`,
    lines: [
      // Neutral, as the other slips' moves are: "divide by 3" beside the line
      // would read as the right move.
      { move: 'Ravi\'s rule', line: `= ${R} ÷ 3` },
      { move: `${R} ÷ 3`, line: `= ${R / 3}` },
    ],
    wrongAt: 0,
    notHere: [
      '',
      `${R} ÷ 3 is ${R / 3}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `A cube root is the number that makes ${R} when three of it multiply, not a third of ${R}`,
        'He should have divided by 2',
        'He should have taken 3 away',
      ],
      correct: 0,
      wrong: [
        '',
        `Dividing by 2 halves it, which is no root either: ${num(R / 2)} × ${num(R / 2)} × ${num(R / 2)} is far more than ${R}.`,
        `Taking 3 away leaves ${R - 3}. A root is about multiplying, not taking away.`,
      ],
      misconception: ['', 'power_confused_with_multiply', 'added_instead_of_operating'],
    },
    fix: [
      `${R / 3} × ${R / 3} × ${R / 3} is far more than ${R}.`,
      `${times(rr, 3)} = ${R}, so ∛${R} = ${rr}.`,
    ],
  }
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'One of your own, with no picture.',
    start: `∛${O}`,
    steps: [{
      move: `${times(ro, 3)} = ${O}`,
      line: `= ${ro}`,
      ask: {
        kind: 'type', before: '= ', answer: ro, after: '', wrong: cubeRootWrong(O),
        // The move holds the answer (review, 2026-12-24).
        nudge: `Which number, three times over, multiplies to make ${O}?`,
      },
    }],
    after: `So ∛${O} = ${ro}: ${O} is on your list of cube numbers.`,
  }
  return {
    title: 'Cubes and cube roots',
    ask: `A big cube is built from small cubes: ${s} small cubes long, ${s} wide and ${s} tall. How many small cubes `
      + 'is it made of?',
    predict: {
      prompt: 'The big cube is made of…',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'small cubes =',
          answer: s ** 3,
          right: `${s ** 3} is right.`,
          traps: [
            {
              value: t.timesThree,
              response: `${t.timesThree} is ${s} × 3, as if the length, the width and the height were added up.`,
            },
            {
              value: t.oneLayer,
              response: `${t.oneLayer} is one layer: ${s} rows of ${s}. The cube is ${s} layers tall.`,
            },
            {
              value: t.outside,
              response: `${t.outside} is the small squares on the outside: six faces of ${t.oneLayer}. The cubes inside `
                + 'count too, and a cube on an edge shows on more than one face.',
            },
          ],
          other: typed => `${typed} isn't it. Count one layer first, then the layers.`,
        }],
      },
      right: `${s ** 3} small cubes.`,
      explain: [
        `One layer is ${s} rows of ${s}: ${s} × ${s} = ${s * s}.`,
        `There are ${s} layers: ${s * s} × ${s} = ${s ** 3}.`,
      ],
    },
    blocks: [build, ravi, own],
    conclude: {
      sentence: ['A cube number is what you get when you multiply a whole number ', '. The cube root of a number is '
        + 'what you ', ' to get that number.'],
      slots: [
        {
          options: ['by itself, then by itself again', 'by 3'],
          correct: 0,
          diagnosis: [
            '',
            `Times 3 gives ${t.timesThree} for a cube ${s} along each edge, but it was made of ${s ** 3} small cubes: `
              + `${times(s, 3)}.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
        {
          // Not "it" for both the cube and its root (review, 2026-12-21), and short enough for a phone.
          options: ['multiply by itself, then by itself again', 'divide by 3'],
          correct: 0,
          diagnosis: [
            '',
            `That was Ravi's slip: a third of ${R} is ${R / 3}, and ${R / 3} × ${R / 3} × ${R / 3} is far more than ${R}.`,
          ],
          misconception: ['', 'power_confused_with_multiply'],
        },
      ],
      because: `A cube ${s} along each edge has ${s} layers of ${s} × ${s}, so ${pow(s, 3)} = ${times(s, 3)} = ${s ** 3}. `
        + `The cube root goes back from the small cubes to the edge: ∛${s ** 3} = ${s}.`,
    },
    naming: {
      term: 'cubed, and the cube root',
      means: `${times(s, 3)} is written ${pow(s, 3)} and said "${s} cubed", because it builds a cube. ∛${s ** 3} = ${s} `
        + `is said "the cube root of ${s ** 3}": the small 3 on the root sign tells you how many multiply. Cube `
        + 'numbers grow fast: 10² is 100, but 10³ is 1000.',
      elsewhere: 'A sugar cube or a dice is a cube: six square faces, every edge the same length.',
      onThePaper: '"Write down a cube number between 20 and 100", "Work out ∛64", or "The cube root of a number is '
        + '4. What is the number?"',
    },
    check: [{
      questionId: Q_CUBE_ROOT,
      because: 'A cube root, asked straight. Its traps divide by 3, halve, multiply by 3, or square.',
      // The cube roots this section asks — Ravi's and the student's own — so the check is not one of them
      // again. Not the cubes typed to 5³: they are the list the check tests, and the live question draws
      // from 27, 64, 125 and 1000, so avoiding all of them would leave only ∛1000 (2026-12-21).
      avoidNumbersOf: [R, O].map(c => `∛${c}`).join(' '),
    }],
  }
}

// ─── Stage 4: squaring a decimal ─────────────────────────────────────────────
//
// Is 0.3² bigger or smaller than 0.3? (The user, 2026-12-21: the better
// first prediction.) It is 0.09, smaller. The picture is a 1 by 1 square ruled
// in hundredths, the side × side square shaded from its corner
// (lib/skills/indicesFigures, hundredthsGrid): 3 tenths by 3 tenths is 9 small
// squares of the 100. The try-it takes any side to 2, so a side past 1 is seen
// to grow. The paper's trap, 0.9 (3² = 9, the point kept where it was), is met
// on a decimal of the student's own to work out, a different one: the picture
// and the prediction's working have already shown 0.3².

/**
 * [a for the predicted 0.a, b for the 0.b worked out, then the hundredths to
 * square-root]. Never 0.2, where 0.2 × 2 and 0.2² put a place out are both
 * 0.4; b is never a, nor the root of the hundredths, whose square would be the
 * next block's number.
 */
export const S4 = [[3, 7, 64], [4, 6, 81], [5, 9, 49], [6, 7, 16]] as const

/** The wrong values section 4 names, for 0.a². */
export function decimalTraps(a: number) {
  return {
    /** a² as tenths: the point put back one place only. */
    onePlace: (a * a) / 10,
    /** 0.a × 2. */
    doubled: (2 * a) / 10,
    /** a² with the point left out. */
    noPoint: a * a,
    /** a² as thousandths: the point put back a place too far. */
    tooFar: (a * a) / 1000,
  }
}

/** A side as typed, held to a tenth. */
const tenth = (v: number) => Math.round(v * 10) / 10

function stageDecimals(p: Params): Stage {
  const [a, b, h] = S4[p.s4]
  const x = `0.${a}`
  const answer = (a * a) / 100
  const y = `0.${b}`
  const yAnswer = (b * b) / 100
  const t = decimalTraps(b)
  const root = Math.round(Math.sqrt(h))
  const rootDecimal = root / 10
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'One to work out, with no picture.',
    start: `${y}²`,
    steps: [{
      move: `${b} × ${b} = ${b * b}, and tenths times tenths are hundredths`,
      line: `= ${num(yAnswer)}`,
      ask: {
        kind: 'type',
        before: '= ',
        answer: yAnswer,
        after: '',
        wrong: [
          {
            value: t.onePlace,
            why: `${num(t.onePlace)} is ${b * b} tenths: ${b} times ${b}, with the point put back only one place. Tenths `
              + 'of tenths are hundredths.',
            misconception: '',
          },
          {
            value: t.doubled,
            why: `${num(t.doubled)} is ${y} × 2. Squaring multiplies ${y} by itself.`,
            misconception: 'power_confused_with_multiply',
          },
          {
            value: t.noPoint,
            why: `${t.noPoint} is ${b} × ${b}, with the decimal point left out. ${y} is less than 1, and so is its square.`,
            misconception: '',
          },
          {
            value: t.tooFar,
            why: `${num(t.tooFar)} is ${b * b} thousandths: the point put back a place too far. Tenths of tenths are `
              + 'hundredths.',
            misconception: '',
          },
        ],
      },
    }],
    after: `So ${y}² = ${num(yAnswer)}, smaller than ${y} as well.`,
  }
  const back: Block = {
    kind: 'solve',
    label: 'And back again',
    intro: 'A square root goes the other way, for a decimal too.',
    start: `√0.${h}`,
    steps: [{
      move: `${num(rootDecimal)} × ${num(rootDecimal)} = 0.${h}`,
      line: `= ${num(rootDecimal)}`,
      ask: {
        kind: 'type',
        before: '= ',
        answer: rootDecimal,
        after: '',
        // The move holds the answer (review, 2026-12-24).
        nudge: `Which number of tenths, times itself, makes 0.${h}?`,
        wrong: [
          {
            value: root / 100,
            why: `${num(root / 100)} is too small: ${num(root / 100)} × ${num(root / 100)} = ${num((root / 100) ** 2)}, hundredths `
              + `of hundredths. The root of 0.${h} is a number of tenths.`,
            misconception: '',
          },
          { value: h / 200, why: `${num(h / 200)} is half of 0.${h}. A square root is not a half.`, misconception: 'power_confused_with_multiply' },
          { value: root, why: `${root} is the square root of ${h}. 0.${h} is less than 1, and so is its square root.`, misconception: '' },
        ],
      },
    }],
    after: `So √0.${h} = ${num(rootDecimal)}, which is bigger than 0.${h}: the square root of a number between 0 and 1 `
      + 'is bigger than the number.',
  }
  return {
    title: 'Squaring a decimal',
    axes: hundredthsAxes(),
    // One question, the better prediction (the user, 2026-12-21); the working out is the Your turn block's.
    ask: `Is ${x}² bigger or smaller than ${x}?`,
    predict: {
      // Not "0.5² is… bigger than 0.5" under an ask that has just said both (review, 2026-12-22).
      prompt: 'It is…',
      on: {
        kind: 'choice',
        options: ['Bigger', 'Smaller', 'The same'],
        correct: 1,
        wrong: [
          // True for every number (review, 2026-12-24): 0 and 1 do not grow, and a negative squared is not smaller.
          `Squaring a whole number bigger than 1 makes it bigger, as 3² = 9 does. But ${x}² is ${x} × ${x}. When you `
            + `multiply a positive number by a number between 0 and 1, like ${x}, it gets smaller, so squaring a number `
            + 'between 0 and 1 makes it smaller too.',
          '',
          'Only 0 and 1 stay the same when they are squared.',
        ],
      },
      right: `${x}² is smaller than ${x}.`,
      explain: [
        `${x}² = ${x} × ${x}.`,
        `${a} × ${a} = ${a * a}, and tenths times tenths are hundredths: ${num(answer)}.`,
        `${num(answer)} is less than ${x}.`,
      ],
    },
    control: {
      name: 'side',
      prompt: 'Choose a side for the square.',
      hint: `Any length from 0.1 to ${HUNDREDTHS_MAX}, in tenths.`,
      domain: { min: 0.1, max: HUNDREDTHS_MAX, step: 0.1 },
      // Never a side the section asks about — the predicted 0.a, the 0.b worked out, or the root of
      // 0.h — whose row in the table would answer it. 0.8 did: √0.64 = 0.8 (2026-12-21).
      suggest: [0.2, 1.5],
      // The row picked, or before anything is tried the side just squared.
      render: (drawn, current) => hundredthsGrid(tenth(drawn[current] ?? a / 10)),
      verb: 'try',
      offAxes: true,
      label: v => `side ${num(tenth(v))}`,
      row: v => {
        const s = tenth(v)
        const sq = Math.round(s * s * 100) / 100
        return [num(s), num(sq), sq < s ? 'smaller' : sq > s ? 'bigger' : 'the same']
      },
      coverage: drawn => {
        const sides = drawn.map(tenth)
        if (!sides.some(v => v < 1)) return 'Try a side less than 1.'
        if (!sides.some(v => v > 1)) return 'Now try a side more than 1.'
        return null
      },
    },
    observe: { headers: ['side', 'side × side', 'compared with the side'] },
    blocks: [own, back],
    conclude: {
      sentence: ['Squaring a number between 0 and 1 makes it ', ', because it takes ', ' of the number.'],
      slots: [
        {
          options: ['smaller', 'bigger'],
          correct: 0,
          diagnosis: [
            '',
            `${x}² came to ${num(answer)}, which is less than ${x}. Only the sides more than 1 grew.`,
          ],
          misconception: ['', ''],
        },
        {
          options: ['only a part', 'more than the whole'],
          correct: 0,
          diagnosis: [
            '',
            `× ${x} takes only ${a} tenths of a number, not all of it. That is why the square came out smaller.`,
          ],
          misconception: ['', ''],
        },
      ],
      // The reason first, on its own line, before any decimals (review, 2026-12-22). 0.5 is a half, so it
      // is likened to a quarter.
      because: 'Multiplying by a number between 0 and 1 takes only part of what you started with, so the answer is '
        + `smaller.\nIt is like multiplying by a fraction: × ${x} is × {${a}/10}, which takes ${a} tenths of a number, `
        + `just as ${a === 5 ? '× {1/4} takes a quarter' : '× {1/2} takes half'} of it.\nIn the picture, the whole square `
        + `is 1 by 1, cut into 100 small squares. A square with side ${x} covers only ${a * a} of them: ${a * a} `
        + `hundredths, or ${num(answer)}.\nA number more than 1 gets bigger when you square it, because multiplying by `
        + 'more than 1 takes more than the whole.',
    },
    check: [{
      questionId: Q_DECIMAL_SQUARE,
      because: 'A one-place decimal squared. Its traps put the point back one place only, double, leave the point '
        + 'out, or go a place too far.',
      // Not the decimal the student just squared, nor the one whose square the root showed (0.9 × 0.9 = 0.81):
      // the check drew 0.6² right after Your turn's 0.6² (review, 2026-12-21).
      avoidNumbersOf: `${y}² ${num(rootDecimal)}²`,
    }],
  }
}

// ─── Stage 5: powers first ───────────────────────────────────────────────────
//
// k × a²: the square comes before the multiply (substitution did it with 3x²,
// and the ask links there). Then a negative number squared, always in its
// brackets, as the papers print it: none in the corpus sets −m² against (−m)²,
// so the lesson does not either (review, 2026-12-22). Then Jo roots each number
// of a take-away under one root sign, the paper's √(a² − b²).

/** [k, a]: k × a². Never a = 2, where a² and a × 2 are both 4. */
export const S5 = [[2, 3], [3, 4], [4, 3], [2, 5]] as const
/** [m, [X, Y]]: (−m)², and Jo's take-away under a root, X − Y. Never m = 2, where 2² and 2 × 2 are both 4. */
export const S5_MORE = [[4, [100, 64]], [5, [25, 16]], [3, [169, 144]], [6, [100, 36]]] as const

/** The wrong values section 5's prediction names, for k × a². */
export function orderTraps(k: number, a: number) {
  return {
    /** All of k × a squared. */
    bracketAll: (k * a) ** 2,
    /** a² read as a × 2. */
    asDouble: k * a * 2,
    /** The square put on k instead: k² × a. The same number as asDouble when k is 2, and then left to it. */
    squaredK: k * k * a,
  }
}

function stagePowersFirst(p: Params): Stage {
  const [k, a] = S5[p.s5]
  const [m, [X, Y]] = S5_MORE[p.s5]
  const ans = k * a * a
  const t = orderTraps(k, a)
  const x = Math.round(Math.sqrt(X))
  const y = Math.round(Math.sqrt(Y))
  const z = Math.round(Math.sqrt(X - Y))
  const negative: Block = {
    kind: 'solve',
    label: 'A negative number',
    intro: 'Now square a negative number. The brackets say that all of it is squared, minus sign and all.',
    start: `(−${m})²`,
    steps: [{
      move: 'A negative times a negative is positive',
      line: `= (−${m}) × (−${m}) = ${m * m}`,
      ask: {
        kind: 'type',
        before: `= (−${m}) × (−${m}) = `,
        answer: m * m,
        after: '',
        wrong: [
          {
            value: -m * m,
            why: `−${m * m} is the right size, but not the right sign. Both numbers are negative: what does a negative `
              + 'times a negative make?',
            misconception: 'sign_error',
          },
          {
            value: -2 * m,
            why: `−${2 * m} is −${m} × 2. Squaring multiplies −${m} by itself.`,
            misconception: 'power_confused_with_multiply',
          },
          {
            value: 2 * m,
            why: `${2 * m} is ${m} × 2. Squaring multiplies the number by itself, not by 2.`,
            misconception: 'power_confused_with_multiply',
          },
        ],
      },
    }],
    after: `So (−${m})² = ${m * m}, the same as ${m}². On a calculator, type the brackets as well.`,
  }
  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Jo worked this one out. Which is the first line that is wrong?',
    start: `√(${X} − ${Y})`,
    lines: [
      { move: 'Jo\'s first step', line: `= √${X} − √${Y}` },
      { move: 'The roots', line: `= ${x} − ${y}` },
      { move: 'Take away', line: `= ${x - y}` },
    ],
    wrongAt: 0,
    notHere: [
      '',
      `√${X} is ${x} and √${Y} is ${y}, so that follows from the line before. The slip is earlier.`,
      `${x} − ${y} is ${x - y}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `The root is over all of ${X} − ${Y}, so the take-away comes first`,
        `√${X} should be half of ${X}`,
        'The answer should be negative',
      ],
      correct: 0,
      wrong: [
        '',
        `A square root is not a half, and √${X} = ${x} is right in the next line. Look at what the root sign covers.`,
        `Nothing here is negative: ${X} − ${Y} is ${X - Y}. Look at what the root sign covers.`,
      ],
      misconception: ['', 'power_confused_with_multiply', 'sign_error'],
    },
    fix: [
      `The root covers all of ${X} − ${Y}, so that comes first: ${X} − ${Y} = ${X - Y}.`,
      `√${X - Y} = ${z}, as ${z} × ${z} = ${X - Y}. Jo's ${x - y} is not it: ${x - y} × ${x - y} = ${(x - y) ** 2}, not ${X - Y}.`,
    ],
  }
  return {
    title: 'Powers first',
    links: [{ text: 'the substitution lesson', skillId: 'substitution' }],
    // ${k}x², not a fixed 3x²: on 2 × 3² the 3 being squared read as the 3 of 3x² (review, 2026-12-24).
    ask: `Work out ${k} × ${a}². Which comes first, the multiply or the square? (It is ${k}x², as in the `
      + `substitution lesson, with ${a} for x.)`,
    predict: {
      // The ask has just set the sum: not said twice more (review, 2026-12-22).
      prompt: 'Work it out, and type your answer.',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'answer =',
          answer: ans,
          right: `${ans} is right.`,
          traps: [
            {
              value: t.bracketAll,
              response: `${t.bracketAll} is (${k} × ${a})²: the multiply done first, then the square. The power is on the `
                + `${a} alone.`,
            },
            {
              value: t.asDouble,
              response: `${t.asDouble} is ${k} × ${a} × 2: ${a}² taken as ${a} × 2. Squaring multiplies ${a} by itself.`,
            },
            ...(t.squaredK === t.asDouble ? [] : [{
              value: t.squaredK,
              response: `${t.squaredK} is ${k}² × ${a}: the square put on the ${k}. The power is on the ${a}, the number it is `
                + 'written on.',
            }]),
          ],
          other: typed => `${typed} isn't it. Work out ${a}² first, then multiply.`,
        }],
      },
      right: `${k} × ${a}² = ${ans}.`,
      explain: [
        `The power first: ${a}² = ${a} × ${a} = ${a * a}.`,
        `Then the multiply: ${k} × ${a * a} = ${ans}.`,
      ],
    },
    blocks: [negative, jo],
    conclude: {
      sentence: ['A power is worked out ', ' a multiply or a take-away beside it. A negative number squared is ',
        // The user's own words for the last part (review, 2026-12-23).
        '. A root sign over more than one thing means everything under it needs to be rooted ', '.'],
      slots: [
        {
          options: ['before', 'after'],
          correct: 0,
          diagnosis: [
            '',
            `After would square ${k} × ${a} = ${k * a}, giving ${t.bracketAll}. With the power first, ${k} × ${a}² `
              + `= ${k} × ${a * a} = ${ans}.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
        {
          options: ['positive', 'negative'],
          correct: 0,
          diagnosis: [
            '',
            `(−${m})² is (−${m}) × (−${m}) = ${m * m}: a negative times a negative is positive.`,
          ],
          misconception: ['', 'sign_error'],
        },
        {
          options: ['together', 'separately'],
          correct: 0,
          diagnosis: [
            '',
            `Separately is what Jo did: √${X} − √${Y} = ${x} − ${y} = ${x - y}. The root sign covers all of `
              + `${X} − ${Y}, so the take-away comes first: √${X - Y} = ${z}.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
      ],
      because: `Brackets come first, then powers and roots, then multiplying and dividing, then adding and taking `
        + `away. In ${k} × ${a}² the square comes first. In (−${m})² all of −${m} is squared, and two negatives multiply `
        + `to a positive. A `
        + `root sign works like a bracket over everything under it, so in √(${X} − ${Y}) the take-away is done first.`,
    },
    check: [{
      questionId: Q_ROOT_OF_DIFFERENCE,
      // Not Jo's own take-away, whose root the fix has just worked (review, 2026-12-24).
      avoidNumbersOf: `${x}² ${y}²`,
      because: 'A root over a take-away of two squares, the paper\'s own form. Its traps root each square apart, '
        + 'stop before the root, or halve.',
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const indicesInvestigation: Investigation = {
  skillId: 'indices',
  title: 'Indices',
  invite: 'you decide which of two powers is bigger, lay tiles into squares, build cubes, and square a decimal.',
  outcomes: {
    lead: 'A power, or index, says how many of a number multiply together: 5² is 5 × 5, and 2³ is 2 × 2 × 2. '
      + 'Every paper asks a few short questions on it: work out a power, a square or cube root, pick out a square '
      + 'number, or square a negative number or a decimal.',
    // calculate, find, use (apply); write (remember); explain (understand); compare (analyse); check (evaluate).
    points: [
      'calculate a power by multiplying the number by itself',
      'compare two powers to find the bigger one',
      'write a repeated multiplication as a power',
      'find square roots and cube roots',
      'explain why squaring a number between 0 and 1 makes it smaller',
      'calculate the square of a negative number',
      'use the order of operations with powers and roots',
      'check a claimed method for a cube root',
    ],
  },
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3], s5: [0, 1, 2, 3] },
  },
  build: p => [stagePowers(p), stageSquares(p), stageCubes(p), stageDecimals(p), stagePowersFirst(p)],
  transferQuestionIds: [Q_HANDOVER],
  questionSections: {
    // Three parts: a power, a square root, a negative squared. Its first part is section 1.
    [Q_HANDOVER]: 1,
    // A square in an expression, ax² + bx: the power before the multiply, section 5.
    [Q_SUBSTITUTION_SQUARE]: 5,
    // Both lean on prime factors, a skill of their own: no section teaches their hard part.
    [Q_PRIME_CUBE]: null,
    [Q_PRIME_POWERS]: null,
  },
}
