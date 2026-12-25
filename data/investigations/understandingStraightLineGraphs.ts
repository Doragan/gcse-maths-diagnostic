import type { Investigation, Params, Stage } from './types'
import {
  straightLineGrid, pointsGrid, riseRunGrid, lineEquation, fmt,
} from '../../lib/skills/investigationFigures'

// ─────────────────────────────────────────────────────────────────────────────
// What m and c do — the pilot investigation (docs/audit/31 §7).
//
// Teaches understanding_straight_line_graphs. Plotting is assumed, not taught:
// it is the prerequisite, and a student who cannot plot a point cannot make
// the prediction stage 1 opens with.
//
// The shape is the classroom lesson this came from — hold m, vary c and ask
// what c means; then hold c, vary m and ask the same — with one addition that
// only the digital version can enforce: the student commits to a prediction
// before anything moves, so the figure can contradict them.
// ─────────────────────────────────────────────────────────────────────────────

// Axes are kept SQUARE, and the c domain is trimmed to fit rather than the
// axes stretched to hold it. A grid renders at the column's full width with
// its height following the cell ratio, so 12 across by 16 up came out half a
// screen tall on desktop and worse on a phone. Nothing is taught by the extra
// rows: c from −5 to 5 shows everything c does.
const X = { min: -6, max: 6, step: 1, label: 'x' }
const Y1 = { min: -6, max: 6, step: 1, label: 'y' }
const Y2 = { min: -6, max: 6, step: 1, label: 'y' }
// Stage 3 shares the same square axes: a wider x makes the crossing point
// easier to find, and the steep draws simply leave through the top.
const X3 = { min: -6, max: 6, step: 1, label: 'x' }
/**
 * The measuring stage's axes, sized to the biggest triangle it can draw.
 *
 * Fixed axes do not work here: the triangle runs from the origin, so its top
 * corner sits at m x RUN_MAX, and the legs are drawn rather than clipped — a
 * grid too short simply has the measurement running off the top of it. The
 * height follows the steepest draw, and the width then follows the height,
 * because a grid much taller than it is wide fills a phone screen.
 */
const RUN_MAX = 3
function measureAxes(m: number) {
  const top = m * RUN_MAX + 1
  const y = { min: -2, max: top, step: 1, label: 'y' }
  // Keep the cell ratio under the 1.35 the figure tests hold everything to.
  const across = Math.ceil((top + 2) / 1.3)
  return { x: { min: -2, max: across - 2, step: 1, label: 'x' }, y }
}

// ─── Section checks ──────────────────────────────────────────────────────────
//
// Published questions from the bank, chosen per section. One skill covers
// gradient AND intercept AND reading an equation off a graph, so `because`
// records which half each question is actually about — that is the note that
// stops someone swapping in a plausible-looking question that tests the wrong
// thing.
//
// Not authored here on purpose: a bank question brings its drawn parameters,
// the verification harness, and its authored traps, which say why a specific
// wrong answer is wrong rather than just restating the right one.

/** "What is the y-intercept of the line y = ax + b?" (d2, numeric) */
const Q_Y_INTERCEPT = '507b069f-6a05-4eff-9259-0de1acee1f20'
/** "What is the gradient of the line y = ax + b?" (d2, numeric) */
const Q_GRADIENT = 'd2f9449a-d88e-407d-b4a9-05eda7e954d3'
/** "The line y = ax + b passes through ({{c}}, y). Find y." (d1, numeric) */
const Q_POINT_ON_LINE = 'ccc88b02-19fb-48cd-8e78-382bf3258c8b'
// NOT usable as a check: 4287173a (gradient from two points) is MULTI-PART,
// and BankQuestion renders scalar answers only. Pointing a check at it drew
// nothing at all — and since a section waits for every check to be answered,
// that section could never be left. It is in the handover instead, where the
// ordinary practice page renders it properly.
/**
 * Find the equation of the line parallel to L through a point (d3,
 * expression). Section 2's challenge, and nothing else: it was section 4's
 * check too until a question fitting that section exactly was authored, and
 * the same question twice in one investigation is the one thing a check list
 * should never do.
 */
const Q_PARALLEL = '2279ed0d-53c9-4b2e-955c-58f170214459'
/**
 * "Write down the equation of the line shown." (d3, expression)
 *
 * Carries its own inline SVG grid in the stem — a 13 × 13 grid from −6 to 6,
 * drawn at width:100% under a 340px cap, so it fits the check card without
 * being measured against it.
 *
 * The only `expression` answer among either investigation's checks, which is
 * worth knowing because the expression grader is fussy: it will not commute a
 * product of letters and it does not normalise decimals. Nothing here needs
 * either — the answer is a single y = mx + c with one letter on each side —
 * and spacing is normalised, so y = 2x + 4 and y=2x+4 both pass.
 */
const Q_LINE_EQUATION = '0715c2f6-6955-4c46-a3f6-bcbb33995c26'

function stageOne(p: Params): Stage {
  const c1 = p.c1
  return {
    title: 'Where the line crosses',
    ask: `This is y = x. Before you change anything — where will ${lineEquation(1, c1)} `
      + 'cross the y-axis?',
    axes: { x: X, y: Y1 },
    predict: {
      prompt: 'Tap the point where you think it crosses. Tap it again to take it back.',
      on: {
        kind: 'grid',
        grid: pointsGrid({ x: X, y: Y1, ghosts: [[1, 0]], expect: [{ x: 0, y: c1 }] }),
        expect: [{ x: 0, y: c1 }],
        wrong: `It crosses at (0, ${c1}) — the labelled point on the graph.`,
      },
      // The same axes with the line they were predicting actually drawn on
      // them, so the answer is something they SEE rather than are told.
      reveal: {
        // The crossing point is LABELLED, not just coloured. The canvas draws
        // the right answer in green at 55% opacity and the student's own point
        // in blue, which asks them to tell two colours apart — no good to a
        // colourblind student, and not much better for anyone on a phone in
        // daylight. The label says which point is which in words.
        ...pointsGrid({
          x: X,
          y: Y1,
          ghosts: [[1, 0], [1, c1]],
          expect: [{ x: 0, y: c1 }],
        }),
        labels: [{ x: 0, y: c1, text: `crosses at (0, ${fmt(c1)})`, dx: 62, dy: -8 }],
      },
      right: `It crosses at (0, ${c1}), right where you put it.`,
      // Substitution, in numbers. "c is where it crosses" is the first blank of
      // this section's conclusion, so it is shown here and never said.
      explain: [
        'Every point on the y-axis has x = 0.',
        `Put x = 0 into ${lineEquation(1, c1)}: y = 0 + ${c1} = ${c1}.`,
        `So the line crosses the y-axis at (0, ${c1}).`,
      ],
    },
    control: {
      name: 'c',
      prompt: 'Your turn. Type a value for c, draw it, and keep going. Every line you draw '
        + 'stays on the axes.',
      hint: 'Whole numbers from −5 to 5.',
      domain: { min: -5, max: 5, step: 1 },
      suggest: [-2, 5],
      render: (drawn, current) => straightLineGrid({
        x: X,
        y: Y1,
        ghosts: drawn.filter((_, i) => i !== current).map(v => [1, v] as const),
        live: drawn.length ? [1, drawn[current]] : null,
      }),
      label: v => lineEquation(1, v),
      row: v => [lineEquation(1, v), `(0, ${fmt(v)})`],
      coverage: drawn => {
        if (drawn.length < 2) return 'Draw at least two different lines before you state the rule.'
        if (!drawn.some(v => v > 0)) return 'Try a positive value of c as well.'
        if (!drawn.some(v => v < 0)) {
          return 'Try a negative value of c too — you have not seen one of those yet.'
        }
        return null
      },
    },
    observe: { headers: ['your equation', 'crosses the y-axis at'] },
    conclude: {
      sentence: ['In y = x + c, the number c tells you ', ', and making c bigger moves the line ', '.'],
      slots: [
        {
          options: ['where the line crosses the y-axis', 'how steep the line is'],
          correct: 0,
          diagnosis: [
            '',
            'That is what m does, and you have not changed m once. Look at your table: every '
            + 'line you drew is equally steep — only the crossing point moved.',
          ],
          misconception: ['', 'confused_gradient_with_intercept'],
        },
        {
          // NOT up-versus-right. For a straight line, up by k is the same line
          // as left by k over m, so "right" would be wrong only in its
          // direction and a student reasoning about horizontal shifts would be
          // marked wrong for being correct. See docs/audit/31 §4.
          options: ['up', 'down'],
          correct: 0,
          diagnosis: [
            '',
            'Read your table the other way round: the bigger the c, the higher up the axis '
            + 'it crosses.',
          ],
          misconception: ['', 'sign_error'],
        },
      ],
      because: 'At x = 0 every term with an x in it disappears, so whatever c is, that is the '
        + 'height where the line meets the y-axis. Change c and the line moves vertically; its '
        + 'steepness is untouched.',
      algebraLead: 'Here is the same argument in symbols. Start from the general equation '
        + 'of a straight line and put in the x-coordinate that every point on the y-axis '
        + 'shares.',
      algebra: 'y = mx + c\n'
        + 'at x = 0:\n'
        + '\u2003y = m × 0 + c\n'
        + '\u2003y = c',
    },
    naming: {
      term: 'the y-intercept',
      means: 'The y-intercept is where the line plotted crosses the y-axis (this is where '
        + 'x = 0). In the equation y = mx + c, the y coordinate for this is given by the '
        + 'letter c.',
      elsewhere: 'To intercept is to cut across something’s path and meet it: you '
        + 'intercept a pass, a message, a runner. The line is travelling, the y-axis is in its '
        + 'way, and the y-intercept is where they meet. From Latin inter, between, and capere, '
        + 'to seize.',
      onThePaper: 'Write down the coordinates of the point where the line crosses the y-axis.',
    },
    check: [
      {
        questionId: Q_Y_INTERCEPT,
        because: 'Asks for the intercept by name, straight after the section that built it.',
      },
      {
        questionId: Q_POINT_ON_LINE,
        challenge: true,
        because: 'Substitution into the same equation — the rule applied somewhere other '
          + 'than the y-axis, which is where it is easy to think c only matters at x = 0. '
          + 'Harder than the section needs, so it is flagged as a challenge.',
      },
    ],
  }
}

// Section 2 asks WHICH WAY and HOW STEEP, and section 3 asks HOW MUCH.
//
// They used to be one section, which quantified m — "y changes by m for every
// 1 across" — before the student had met the idea that m controls the slope at
// all. A student who has never seen a gradient was being handed the formula
// for one. The split lets the first answer settle before the second is asked.
function stageTwo(p: Params): Stage {
  const m2 = p.m2
  return {
    title: 'How steep, and which way',
    ask: 'Now c stays at 0, so every line goes through the origin. What changes when the '
      + 'number in front of x changes?',
    axes: { x: X, y: Y2 },
    predict: {
      prompt: `Commit first: compared with y = x, the line ${lineEquation(m2, 0)} will be…`,
      on: {
        kind: 'choice',
        options: ['steeper', 'less steep', 'the same steepness, but shifted up'],
        correct: 0,
        wrong: [
          '',
          `The other way round. At x = 1, y = x has only reached 1, but ${lineEquation(m2, 0)} `
            + `is already at ${m2} — it is climbing faster, not slower.`,
          `Shifted up would mean it crosses the y-axis higher. But ${lineEquation(m2, 0)} goes `
            + 'through (0, 0), the same as y = x — it is not shifted, it leans differently.',
        ],
      },
      right: `Steeper — ${lineEquation(m2, 0)} climbs faster than y = x.`,
      // Two x values, side by side. "Bigger m, steeper line" is the first blank
      // of the conclusion, so the comparison is made here in numbers only.
      explain: [
        'Compare the two lines at the same values of x.',
        `At x = 1: y = x gives 1, and ${lineEquation(m2, 0)} gives ${m2} × 1 = ${m2}.`,
        `At x = 2: y = x gives 2, and ${lineEquation(m2, 0)} gives ${m2} × 2 = ${2 * m2}.`,
        `For the same distance across, ${lineEquation(m2, 0)} climbs ${m2} times as far, so it `
          + 'is steeper.',
      ],
    },
    control: {
      name: 'm',
      prompt: 'Type a value for m and draw it, and watch which way each line leans. Halves are '
        + 'allowed, and so are negatives.',
      hint: 'Anything from −4 to 4, in steps of a half.',
      domain: { min: -4, max: 4, step: 0.5 },
      suggest: [2, 0.5, -1],
      render: (drawn, current) => straightLineGrid({
        x: X,
        y: Y2,
        ghosts: drawn.filter((_, i) => i !== current).map(v => [v, 0] as const),
        live: drawn.length ? [drawn[current], 0] : null,
      }),
      label: v => lineEquation(v, 0),
      // No number for the steepness yet: this section is about WHICH WAY and
      // HOW STEEP, and putting the rate in the table here would answer
      // section 3 before it has been asked.
      row: v => [
        lineEquation(v, 0),
        v > 0 ? 'up to the right' : v < 0 ? 'down to the right' : 'flat',
        Math.abs(v) > 1 ? 'steeper than y = x' : Math.abs(v) === 1 ? 'same as y = x' : 'gentler than y = x',
      ],
      coverage: drawn => {
        if (drawn.length < 2) return 'Draw at least two different lines before you state the rule.'
        if (!drawn.some(v => v > 0)) return 'Try a positive value of m as well.'
        if (!drawn.some(v => v < 0)) {
          return 'Try a negative value of m too — that is where the interesting bit is.'
        }
        return null
      },
    },
    observe: { headers: ['your equation', 'which way it slopes', 'compared with y = x'] },
    conclude: {
      sentence: [
        // The further from 0, not the bigger: y = −4x to y = −1x makes m bigger and the line less
        // steep, and coverage makes every student try a negative m (review, 2026-12-24).
        'In y = mx, the further m is from 0, the ',
        ' the line, and a negative m makes it slope ',
        ' as you go right.',
      ],
      slots: [
        {
          options: ['steeper', 'higher up the y-axis'],
          correct: 0,
          diagnosis: [
            '',
            'Every line you drew goes through the same point — (0, 0) — because c stayed at 0 '
            + 'the whole time. They lean differently; none of them sits higher.',
          ],
          misconception: ['', 'confused_gradient_with_intercept'],
        },
        {
          options: ['down', 'up'],
          correct: 0,
          diagnosis: ['', 'Check what your negative value did: as x goes right, y falls.'],
          misconception: ['', ''],
        },
      ],
      because: 'm controls the slope and nothing else. Its size is how steep the line is, and '
        + 'its sign is which way the line leans: positive climbs to the right, negative falls.',
    },
    naming: {
      term: 'the gradient',
      means: 'The gradient is the name for how steep a line is and which way it leans. It is '
        + 'the value of m. The next section works out how to put a number on it.',
      elsewhere: 'A road sign warning of a steep hill gives its gradient: 1 in 5, or 20%. The '
        + 'word is Latin gradus, a step, which is also grade, gradual and degree — how much you '
        + 'go up per step forward.',
      onThePaper: 'Describe the gradient of the line. / Which of these lines has the steepest '
        + 'gradient?',
    },
    check: [
      {
        questionId: Q_PARALLEL,
        challenge: true,
        because: 'Same gradient, different intercept. It needs only the idea that m is the '
          + 'slope and c is not — no measuring — which is what this section built.',
      },
    ],
  }
}

/**
 * Measuring the gradient between two points the student chooses.
 *
 * The pair being THEIRS is the whole argument. A control that stretches one
 * triangle for them demonstrates that the answer does not change; letting them
 * pick any two points on the line and getting the same answer anyway is the
 * student finding it out. The table carries the subtraction either way, so the
 * method they meet here is the one the exam asks for between two named points.
 */
function stageMeasure(p: Params): Stage {
  const m = p.mMeasure
  const axes = measureAxes(m)
  const line = lineEquation(m, 0)
  /** y at a chosen x, on this line through the origin. */
  const at = (x: number) => m * x

  return {
    title: 'Measuring the gradient',
    ask: `This is ${line}. You know which way it leans — now put a number on it. How much `
      + 'does y go up for each 1 that x goes across?',
    coldAsk: `This is ${line}. How much does y go up for each 1 that x goes across?`,
    axes,
    // The triangle sits away from the axes, and NEITHER leg is labelled:
    // this figure is the question. "up 3" answers it outright, and "across 1"
    // only repeats the prompt standing directly above it in words.
    figure: riseRunGrid({ ...axes, m, c: 0, from: 1, run: 1, label: 'none' }),
    predict: {
      prompt: 'Across 1, the line rises by…',
      on: {
        kind: 'choice',
        options: [fmt(m), fmt(m + 1), fmt(1)],
        correct: 0,
        wrong: [
          '',
          'One too many. That counts the grid LINES up the dashed side, and the rise is the '
            + 'number of squares between them.',
          'That is how far the triangle goes ACROSS — the 1 in the question. The question is '
            + 'how far it goes up.',
        ],
      },
      right: `Across 1, up ${fmt(m)} — which is exactly the number in front of x.`,
      // A subtraction, because the table that follows does exactly this. The
      // division that makes it a gradient is the conclusion's first blank.
      explain: [
        'The triangle goes 1 across, from x = 1 to x = 2.',
        `At x = 1 the line is at y = ${fmt(m)}, and at x = 2 it is at y = ${fmt(2 * m)}.`,
        `So it rises ${fmt(2 * m)} − ${fmt(m)} = ${fmt(m)}: count the squares up the dashed `
          + 'side and you get the same.',
      ],
    },
    control: {
      name: 'point',
      pick: {
        kind: 'onLine',
        m,
        c: 0,
        offLine: 'That point is not on the line. Tap a corner of the grid that the line passes '
          + 'exactly through.',
        maxPoints: 4,
      },
      prompt: 'Now choose two points on the line yourself, and work out the gradient between '
        + 'them. Then pick a third, and measure again.',
      hint: 'Tap where the line crosses a corner of the grid. Tap a point again to take it back.',
      domain: { min: axes.x.min, max: axes.x.max, step: 1 },
      render: drawn => {
        if (drawn.length < 2) return straightLineGrid({ ...axes, ghosts: [], live: [m, 0] })
        const [a, b] = [drawn[drawn.length - 2], drawn[drawn.length - 1]].sort((x, y) => x - y)
        return riseRunGrid({ ...axes, m, c: 0, from: a, run: b - a })
      },
      label: v => `(${fmt(v)}, ${fmt(at(v))})`,
      row: v => [`(${fmt(v)}, ${fmt(at(v))})`],
      // One row per PAIR: a single point says nothing about a gradient.
      rows: drawn => {
        const out: string[][] = []
        for (let i = 1; i < drawn.length; i++) {
          const [a, b] = [drawn[i - 1], drawn[i]].sort((x, y) => x - y)
          const dy = at(b) - at(a)
          const dx = b - a
          // A negative is bracketed when subtracted: "6 − −2" is how it is
          // typed, not how it is written, and this line is the worked method.
          const minus = (n: number) => (n < 0 ? `(${fmt(n)})` : fmt(n))
          out.push([
            `(${fmt(a)}, ${fmt(at(a))}) to (${fmt(b)}, ${fmt(at(b))})`,
            `${fmt(at(b))} − ${minus(at(a))} = ${fmt(dy)}`,
            `${fmt(b)} − ${minus(a)} = ${fmt(dx)}`,
            `${fmt(dy)} ÷ ${fmt(dx)} = ${fmt(dy / dx)}`,
          ])
        }
        return out
      },
      coverage: drawn => {
        if (drawn.length < 2) return 'Pick two points on the line to measure between.'
        if (drawn.length < 3) {
          return 'Now pick a third point, so you have measured between two different pairs.'
        }
        return null
      },
    },
    observe: {
      headers: ['between', 'change in y', 'change in x', 'change in y ÷ change in x'],
    },
    conclude: {
      sentence: [
        'The gradient of a line is ',
        ', and measuring between a different pair of points ',
        ' the answer.',
      ],
      slots: [
        {
          // The language the exam uses. "Up over across" is the picture; this
          // is the thing itself, and it still works when the line is measured
          // right to left or sits below the axis, which "up" does not.
          options: [
            'the change in y divided by the change in x',
            'the change in x divided by the change in y',
          ],
          correct: 0,
          diagnosis: [
            '',
            'That is upside down. Check your table: on this line the change in y is the bigger '
            + 'number, and the gradient came out bigger than 1, not smaller.',
          ],
          misconception: ['', 'divided_the_wrong_way_round'],
        },
        {
          options: ['does not change', 'changes'],
          correct: 0,
          diagnosis: [
            '',
            'Every pair you measured gave the same answer. The two changes grow together, so '
            + 'the division always lands on the same number.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'The gradient is a rate: how much y changes for each 1 that x changes. Between '
        + 'any two points on the same straight line both changes scale together, so dividing '
        + 'one by the other always gives the same number — which is why the gradient belongs to '
        + 'the line rather than to the pair of points you happened to pick.',
      algebraLead: 'Here is the same calculation the way an exam paper writes it. Your two '
        + 'points are called (x₁, y₁) and (x₂, y₂) — the small numbers are labels saying which '
        + 'point is which, not multiplication — so the two subtractions are exactly the ones '
        + 'you did in the table.',
      algebra: 'gradient = change in y ÷ change in x\n'
        + '\u2003\u2003= (y₂ − y₁) ÷ (x₂ − x₁)',
    },
    naming: {
      term: 'the gradient, as a number',
      means: 'The gradient is the change in y divided by the change in x, measured between any '
        + 'two points on the line. You may also hear it called rise over run — the rise is the '
        + 'change in y, the run is the change in x.',
      elsewhere: 'It is how a road sign states a hill: 1 in 5 means the road rises 1 for every '
        + '5 it runs forward. Wheelchair ramps are specified the same way, usually 1 in 12 or '
        + 'gentler.',
      onThePaper: 'Work out the gradient of the line joining A and B. / Find the gradient of '
        + 'the line shown.',
    },
    check: [
      {
        questionId: Q_GRADIENT,
        because: 'Reads the gradient straight off the equation — the number this section has '
          + 'just learned to measure is the one already sitting in front of the x.',
      },
    ],
  }
}

function stageThree(p: Params): Stage {
  const { m3, c3 } = p
  // The distractors: m and c swapped, the sign of m flipped, the sign of c
  // flipped. The parameter constraint keeps all four distinct — see below.
  const options = [
    lineEquation(m3, c3),
    lineEquation(c3, m3),
    lineEquation(-m3, c3),
    lineEquation(m3, -c3),
  ]
  // Rotated by the draw so the answer is not always first, and deterministic so
  // the order cannot change under the student mid-read. The signs are in the
  // hash because magnitudes alone put the answer in the last two slots twice as
  // often as the first two, measured over every legal draw.
  const shift = (Math.abs(m3) + Math.abs(c3) + (m3 < 0 ? 1 : 0) + (c3 < 0 ? 2 : 0)) % 4
  const rotate = <T,>(xs: readonly T[]): T[] => [...xs.slice(shift), ...xs.slice(0, shift)]
  const ordered = rotate(options)
  // One response per option, written against `options` and rotated the SAME
  // way, so each stays beside the equation it is about.
  const climbs = m3 > 0
  const responses = rotate([
    '',
    `That has m and c swapped. ${fmt(c3)} is where the line crosses the y-axis, so it is the `
      + `number on its own; ${fmt(m3)} is how steep it is, so it goes in front of x.`,
    `The slope has the wrong sign. This line ${climbs ? 'climbs' : 'falls'} as you go right, `
      + `so m is ${climbs ? 'positive' : 'negative'}.`,
    `The crossing point has the wrong sign. The line crosses the y-axis ${c3 > 0 ? 'above' : 'below'} `
      + `the origin, at (0, ${fmt(c3)}).`,
  ])

  return {
    title: 'Reading off the equation',
    ask: 'Here is a line you have not seen before. What is its equation?',
    axes: { x: X3, y: Y2 },
    // Nothing varies here, so the figure is fixed: the line to be read.
    figure: straightLineGrid({ x: X3, y: Y2, ghosts: [], live: [m3, c3] }),
    predict: {
      prompt: 'Read it off the graph — crossing point first, then the slope.',
      on: {
        kind: 'choice',
        options: ordered,
        correct: ordered.indexOf(options[0]),
        wrong: responses,
      },
      right: `${options[0]} — both numbers read off correctly.`,
      explain: [
        `It crosses the y-axis at (0, ${fmt(c3)}), so c = ${fmt(c3)}.`,
        `From there, go 1 across: the line goes ${climbs ? 'up' : 'down'} ${Math.abs(m3)}, so `
          + `m = ${fmt(m3)}.`,
        `Put them together: ${options[0]}.`,
      ],
    },
    // No control: there is nothing to vary here, which is the point. The
    // student reads a line rather than building one.
    conclude: {
      // Both slots are the formal words now, introduced in stages 1 and 2.
      // This is the vocabulary check, and it needs no free text: the student
      // has to tell gradient from intercept to answer at all.
      sentence: ['On any straight line, c is the ', ' and m is the ', '.'],
      slots: [
        {
          options: ['y-intercept', 'x-intercept'],
          correct: 0,
          diagnosis: [
            '',
            'The x-intercept is where it crosses the other axis. c is read where x = 0, on the '
            + 'vertical axis.',
          ],
          misconception: ['', 'answered_a_different_quantity'],
        },
        {
          options: ['gradient', 'intercept'],
          correct: 0,
          diagnosis: [
            '',
            'An intercept is a place the line passes through; a gradient is how fast it climbs. '
            + 'm is the second one.',
          ],
          misconception: ['', 'confused_gradient_with_intercept'],
        },
      ],
      because: 'Every straight line is fixed by those two numbers — its y-intercept and its '
        + 'gradient. That is the whole of y = mx + c, and those are the words the exam uses.',
    },
    check: [
      {
        questionId: Q_LINE_EQUATION,
        because: 'This section exactly, on a line it has not seen: read c off where the line '
          + 'crosses the y-axis, read m off how far it climbs per 1 across, and write the '
          + 'two of them as an equation. Its five traps are the ways the two numbers come '
          + 'apart — swapped, m with the wrong sign, either one handed in on its own without '
          + 'the other, and the x-intercept used as c — which is the same confusion the two '
          + 'slots above are about. It replaces the parallel-lines question, which section 2 '
          + 'already uses as its challenge.',
      },
    ],
  }
}

export const understandingStraightLineGraphsInvestigation: Investigation = {
  skillId: 'understanding_straight_line_graphs',
  title: 'Understanding Straight Line Graphs',
  invite: 'you draw the graphs yourself and work out the rule, rather than being told it.',
  outcomes: {
    lead: 'Straight lines are written y = mx + c, and those two letters are the whole of it: '
      + 'one decides where the line sits, the other how steep it is. Lines like these are how a '
      + 'steady rate gets drawn — a phone tariff, a taxi fare, a tank filling up.',
    // One measurable verb each, climbing Bloom's taxonomy section by section
    // (lib/skills/bloom.ts): remember, understand, apply, analyse.
    points: [
      'identify where a line crosses the y-axis from its equation',
      'explain how the number in front of x changes how steep a line is, and which way it slopes',
      'calculate the gradient of a line from any two points on it',
      'deduce the equation of a straight line from its graph',
    ],
  },
  parameters: {
    values: {
      // Stage 1's target: positive and at least 2, so the new line is clear of
      // y = x and the stem reads "+ c" rather than "− c".
      c1: [2, 3, 4, 5],
      // Stage 2's comparison: above 1, or "steeper" is not the answer.
      m2: [2, 3, 4],
      // The line the measuring section stretches a triangle along. Positive
      // and a whole number: a first measurement should not also be a lesson in
      // negative or fractional rates.
      mMeasure: [2, 3, 4],
      // The last section's line, read off the graph.
      m3: [2, 3, -2, -3],
      c3: [-4, -3, -2, 2, 3, 4],
    },
    // m3 = c3 makes the "swapped m and c" distractor render as the SAME
    // equation as the right answer, which hands full marks to a student
    // reading the line backwards. 4 of the 24 combinations do it.
    valid: p => p.m3 !== p.c3,
  },
  build: p => [stageOne(p), stageTwo(p), stageMeasure(p), stageThree(p)],
  /**
   * The handover. These are the only questions here that count towards
   * progress.
   *
   * Both are a step up from the checks, because the bank has nothing gentler
   * left: of the published questions on this skill, the only two at d1 and d2
   * are already used as section checks and everything else is d3 or d4.
   * Closing that gap needs new questions authored into the bank.
   */
  transferQuestionIds: [
    '4287173a-9ec0-4d43-b9db-43da2230e5b3',  // gradient from two points (d3, multi-part)
    'f6ac7079-92b4-4912-a1e7-66d3e6bbf871',  // rearrange to find the gradient (d4)
  ],
  /**
   * The sections that teach this skill's other published questions
   * (docs/audit/33, D1). The checks map themselves.
   */
  questionSections: {
    // Gradient from ax + by = c: reading off the gradient, as section 3's check does.
    'f6ac7079-92b4-4912-a1e7-66d3e6bbf871': 3,
    // (a) the gradient between two points, (b) the equation: (a) is section 3 exactly.
    '4287173a-9ec0-4d43-b9db-43da2230e5b3': 3,
    // A perpendicular through a point: the same move as section 2's parallel check.
    'a0b123af-b920-42ac-8383-69cb7cda4759': 2,
  },
}
