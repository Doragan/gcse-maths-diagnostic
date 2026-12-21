import type { SkillBriefing } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Fractional and negative indices — written after its investigation
// (data/investigations/fractionalAndNegativeIndices.ts), which had no
// briefing to sit under (2026-12-04).
//
// Not Higher-only on every board, whatever data/courses.ts says: OCR puts it
// on Foundation too, five parts over five papers — a negative power written as
// a fraction, a missing power for a reciprocal, a negative power of 2 put in
// order. So the shared content is negative and zero powers, which is all of
// that, and the Higher block adds the fractional ones: evaluating 8^(4/3) and
// (1/8)^(−2/3), roots written as powers, kx^(p/q).
//
// The coded traps (AQA) are almost all one confusion, what each part of the
// power DOES: a cube root read as divide by 3, a negative power taken as a
// negative value, the root and power applied the wrong way round, squaring
// where a root was asked for. The method makes each part of the power a
// separate decision — the minus, then the bottom, then the top.
//
// Powers that a superscript character cannot write use the page's ^{…} markup
// (27^{⅔}); whole powers use superscript characters (5⁻²). The summary stays
// plain: it is the page's meta description too.
// ─────────────────────────────────────────────────────────────────────────────

export const fractionalAndNegativeIndicesBriefing: SkillBriefing = {
  skillId: 'fractional_and_negative_indices',

  summary:
    'Finding the value of a power that is zero, negative or a fraction — each one carries on from the '
    + 'whole-number powers you already know.',

  recognise: [
    {
      text: 'A minus sign in the power. It asks what the power is worth, and the answer is a fraction, '
        + 'not a negative number.',
      example: 'Write 2⁻³ as a fraction.',
    },
    {
      text: 'A power of 0, often tucked inside a longer calculation.',
      example: 'Work out 8⁰ + 3².',
    },
    {
      text: 'A fraction written as a power of a number, with the power to find — the same idea asked '
        + 'backwards.',
      example: '1/9 = 3ⁿ. Find the value of n.',
    },
  ],

  confusableWith: [
    {
      // Mirror of the entry in simplifyingIndices.ts — same distinction, other side.
      skillId: 'simplifying_indices',
      thisOne: 'Find the VALUE of one power whose index is negative, zero or a fraction. The answer is a '
        + 'number.',
      theOther: 'Combine several powers of the same base into one, using the index laws. The answer is a '
        + 'power.',
      ask: 'Is it asking for a number, or for one tidy power?',
      pair: {
        thisOne: 'Work out 5⁻².',
        theOther: 'Simplify 5⁻² × 5⁶, giving your answer as a power of 5.',
      },
    },
  ],

  examples: [
    {
      stem: 'Write 4⁻² as a fraction.',
      isThisSkill: true,
      worked: [
        'A minus in the power means 1 over: 4⁻² is 1 over 4²',
        '4² = 4 × 4 = 16',
        '4⁻² = 1/16',
      ],
      cue: 'A negative power asked for as a value. The minus makes it 1 over, not a negative number.',
    },
    {
      stem: 'Work out 9⁰ × 2³.',
      isThisSkill: true,
      worked: [
        'Any number except 0 to the power 0 is 1: 9⁰ = 1',
        '2³ = 2 × 2 × 2 = 8',
        '1 × 8 = 8',
      ],
      cue: 'The power of 0 is the whole question: it is 1, so it changes nothing it multiplies.',
    },
    {
      stem: 'Simplify 7³ ÷ 7⁸, giving your answer as a power of 7.',
      isThisSkill: false,
      actuallySkillId: 'simplifying_indices',
      cue: 'The answer is 7⁻⁵, a negative power — but as a power, not a value. The index laws do the '
        + 'work, and nothing asks what 7⁻⁵ is worth.',
    },
    {
      // A power of 10 on its own is this skill — the investigation's whole
      // first section, and its check — set beside the standard-form near-miss
      // below so the line between them shows (review, 2026-12-05).
      stem: 'Write 10⁻³ as a decimal.',
      isThisSkill: true,
      worked: [
        'A minus in the power means 1 over: 10⁻³ is 1 over 10³',
        '10³ = 10 × 10 × 10 = 1000',
        '10⁻³ = 1/1000 = 0.001',
      ],
      cue: 'A power of 10 on its own, asked for as a value. Its 1 sits three places after the decimal point.',
    },
    {
      stem: 'Write 6 × 10⁻³ as an ordinary number.',
      isThisSkill: false,
      actuallySkillId: 'standard_form',
      cue: 'A number multiplied by a power of 10: that is standard form. Moving the decimal point three '
        + 'places is the skill being marked.',
    },
  ],

  methodExample: 'Write 5⁻² as a fraction.',
  steps: [
    {
      do: 'Read the sign of the power first: a minus means 1 over.',
      because:
        'Going down the powers divides by the base each time: 5² = 25, 5¹ = 5, 5⁰ = 1, then 5⁻¹ is '
        + '1 over 5. A negative power carries on below 1, so it is 1 over the positive power: its '
        + 'reciprocal.',
      watch:
        'Making the answer negative. 5⁻² is a small positive number — not −25, and not −10.',
      example: '5⁻² is 1 over 5²',
      nextMoveDistractors: [
        'Work out 5² and then put a minus sign in front of it.',
        'Multiply the base by the power, so 5 times minus 2.',
      ],
    },
    {
      do: 'Work out the positive power as an ordinary power.',
      because:
        'The power tells you how many of the base multiply together: 5² is shorthand for two 5s multiplied.',
      watch: 'Doubling instead of squaring. 5² is 5 × 5 = 25, not 5 × 2 = 10.',
      example: '5² = 5 × 5 = 25',
    },
    {
      do: 'Write 1 over that number.',
      because:
        'That is what the minus asked for in the first step, and it is the answer: the positive power '
        + 'turned upside down.',
      watch: 'Stopping at 25. That is 5², and the minus has not been done yet.',
      example: '5⁻² = 1/25',
    },
  ],

  check: [
    'Is your answer positive? A minus in the power means 1 over — it never makes the answer negative.',
    'Any number except 0 to the power 0 is 1. Did a power of 0 turn into 0 anywhere?',
    'A negative power of a whole number bigger than 1 is less than 1. Is yours?',
  ],

  higher: {
    note: {
      text: 'On Higher the power can be a fraction. The bottom of the fraction is a root and the top is '
        + 'a power — and a minus still means 1 over.',
      example: 'Work out 27^{−⅔}.',
    },

    recognise: [
      {
        text: 'A fraction as the power. ½ is a square root and ⅓ a cube root; any other fraction is a '
          + 'root and a power together.',
        example: 'Find the value of 16^{¾}.',
      },
      {
        text: 'A fraction raised to a negative power. The minus turns the fraction upside down before '
          + 'anything else.',
        example: 'Work out (8/27)^{−⅔}.',
      },
      {
        text: 'A root written as a power, so the index laws can join it to other powers.',
        example: 'Write √x × ∛x as a single power of x.',
      },
    ],

    confusableWith: [
      {
        skillId: 'surds_simplifying',
        thisOne: 'A fractional power to work out. It comes out to a number.',
        theOther: 'A root to simplify. The answer keeps a root in it.',
        ask: 'Does the question want a number, or a root in its simplest form?',
        pair: {
          thisOne: 'Work out 8^{⅔}.',
          theOther: 'Simplify √8.',
        },
      },
    ],

    examples: [
      {
        stem: 'Work out 32^{⅗}.',
        isThisSkill: true,
        worked: [
          'The bottom of ⅗ is a fifth root: 32^{⅕} = 2, since 2 × 2 × 2 × 2 × 2 = 32',
          'The top is a cube: 2³ = 8',
          '32^{⅗} = 8',
        ],
        cue: 'A fraction bigger than a unit fraction: the bottom is the root and the top the power.',
      },
      {
        stem: 'Work out (1/8)^{−⅔}.',
        isThisSkill: true,
        worked: [
          'The minus turns the fraction upside down: (1/8)^{−⅔} = 8^{⅔}',
          'The cube root first: 8^{⅓} = 2',
          'Then the square: 2² = 4',
        ],
        cue: 'A unit fraction to a negative fractional power — the minus, then the root, then the power.',
      },
      {
        stem: 'Simplify √50.',
        isThisSkill: false,
        actuallySkillId: 'surds_simplifying',
        cue: 'A root, but nothing to work out: 50 is not a square number, so the answer keeps a root '
          + 'in it — 5√2.',
      },
    ],

    methodExample: 'Work out 27^{−⅔}.',
    steps: [
      {
        do: 'Deal with any minus first: the power is 1 over the positive power.',
        because:
          'The minus means 1 over whatever else the power says. Taking it first leaves an ordinary '
          + 'fractional power to work out.',
        watch: 'Carrying the minus into the answer. 27^{−⅔} is a small positive number, not −9.',
        example: '27^{−⅔} is 1 over 27^{⅔}',
      },
      {
        do: 'Take the root the bottom of the fraction says: the cube root.',
        // Why the bottom is a root, as the investigation's section 3 finds it
        // (review, 2026-12-05): the power of ⅓ is one of three equal steps.
        because:
          'The bottom says how many equal steps multiply to make the number: three of 27^{⅓} multiply '
          + 'to make 27, so it is the cube root. Rooting first also keeps the numbers small: 3² is '
          + 'easier than the cube root of 27² = 729, and it gives the same answer.',
        watch: 'Reading the fraction as a multiplier — 27 × ⅔ = 18 — or the root as divide by 3.',
        example: 'The cube root of 27 is 3, since 3 × 3 × 3 = 27',
        nextMoveDistractors: [
          'Multiply 27 by ⅔, because the power is two thirds.',
          'Divide 27 by 3, because the bottom of the fraction is 3.',
        ],
      },
      {
        do: 'Raise the root to the power on top, then write 1 over it.',
        because:
          'The top of the fraction is an ordinary power, and the minus from the first step is still '
          + 'waiting to be done.',
        watch: 'Doubling instead of squaring (3² is 9, not 6), or leaving off the 1 over at the end.',
        example: '3² = 9, so 27^{−⅔} = 1/9',
      },
    ],

    check: [
      'Did the bottom of the fraction become the root, and the top the power? 27^{⅔} is the cube root '
        + 'of 27, squared — not 27^{3/2}.',
      'If the base was a fraction and the power negative, did the fraction turn upside down?',
    ],
  },
}
