import type { SkillBriefing } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Reverse percentage — ninth authored briefing, and the one that closes the
// percentage comparisons: `percentage_change` has pointed here from its Higher
// block since it was written.
//
// The method lives in the SHARED block, which matches the tier lists: the skill
// moved to Foundation on 2026-09-22, on the coded evidence of five Foundation
// parts across all three boards (see the citation in courses.ts). It is still
// late-paper stretch content, and below the four-part evidence bar on any single
// board, so the audit panel stays suppressed on Foundation and the page shows
// the authored briefing alone.
//
// The coded traps are all the same error, going forwards when the question goes
// backwards: `forward_percentage_instead_of_reverse`,
// `add_fifty_percent_to_the_given_value`, `subtract_the_percentage_from_the_new_price`,
// `multiply_not_divide`, `divide_by_the_wrong_multiplier`. The method leads on
// naming the given amount as a percentage of the original, then finding 1% (÷
// that number, × 100), and the self-check is running the answer forwards. The
// decimal multiplier is the calculator shortcut, never the method — as in the
// investigation (review, 2026-12-07).
//
// Do not restate any framing percentage here or in `recognise`: the page
// computes its own headline claim from the audit.
// ─────────────────────────────────────────────────────────────────────────────

export const reversePercentageBriefing: SkillBriefing = {
  skillId: 'reverse_percentage',

  summary:
    'Working back to the original amount, when you are given what it became after a percentage change.',

  recognise: [
    {
      text: 'The amount you are given has already had the percentage applied — the sale price, the '
        + 'price including VAT, the value after the rise.',
      example: 'In a sale, a jacket costs £68. This is 15% less than its usual price.',
    },
    {
      text: 'The question asks for the price "before", the "original" or "usual" price, or what something was last year.',
      example: 'Work out the price before the reduction.',
    },
    {
      text: 'A percentage of an unknown total, where the part is given and the total is missing.',
      example: '35% of the audience were children. There were 126 children.',
    },
  ],

  confusableWith: [
    {
      // Mirror of the entry in percentageChange.ts — same distinction, other side.
      skillId: 'percentage_change',
      thisOne: 'You have the amount AFTER the change and work backwards to what it started as.',
      theOther: 'You have the amount BEFORE the change and work forwards to what it becomes.',
      ask: 'Is the number I have been given the original, or the one that has already changed?',
      pair: {
        thisOne: 'A coat costs £60 in a sale, after a 20% reduction. Work out the original price.',
        theOther: 'A coat costs £60 and is reduced by 20%. Work out the sale price.',
      },
    },
    {
      // Mirror of the Higher entry in fractionsDecimalsAndPercentages.ts.
      skillId: 'fractions_decimals_and_percentages',
      thisOne: 'You know the percentage and the part, and the whole is what is missing.',
      theOther: 'You know the part AND the whole, and the percentage is what you are finding.',
      ask: 'Of the part, the whole and the percentage, which one have I not been given?',
      pair: {
        thisOne: '35% of the members are juniors, and there are 42 juniors. How many members are there?',
        theOther: '42 of the 120 members are juniors. What percentage are juniors?',
      },
    },
  ],

  // The jacket and the audience stems each reappear as a near-miss with the
  // missing value swapped, so the student sees the same numbers from both sides.
  examples: [
    {
      stem: 'A TV costs £504 including VAT at 20%. Work out the cost of the TV before VAT was added.',
      isThisSkill: true,
      worked: [
        'With 20% VAT added, £504 is 120% of the price before',
        '1% = £504 ÷ 120 = £4.20, so 100% = £420',
      ],
      cue: '£504 already has the VAT in it, so it is 120% of the price you want.',
    },
    {
      stem: 'A car has lost 35% of its value since it was bought. It is now worth £7,800. '
        + 'Work out how much the car was worth when it was bought.',
      isThisSkill: true,
      worked: [
        'It kept 65%, so £7,800 is 65% of the original',
        '1% = £7,800 ÷ 65 = £120, so 100% = £12,000',
      ],
      cue: '"Now worth" is the after. The car kept 65% of its value, so £7,800 is 65% of the original.',
    },
    {
      stem: 'A jacket usually costs £80. In a sale its price is reduced by 15%. Work out the sale price.',
      isThisSkill: false,
      actuallySkillId: 'percentage_change',
      cue: 'The £80 is the original. You are given the before and asked for the after — that is forwards.',
    },
    {
      stem: 'A concert had an audience of 360. 126 of the audience were children. '
        + 'What percentage of the audience were children?',
      isThisSkill: false,
      actuallySkillId: 'fractions_decimals_and_percentages',
      cue: 'The part and the whole are both given. The percentage is what is missing, not the total.',
    },
  ],

  steps: [
    {
      do: 'Say what percentage of the original the amount you have been given is: after a 15% cut it is '
        + '85%; with 20% VAT added it is 120%.',
      because:
        'The original is always 100%. Naming the given amount as a percentage of it is most of the '
        + 'problem — what is left is one division.',
      watch:
        'Using the change instead of what is left. After a 15% cut, the £68 is 85% of the usual price, '
        + 'not 15% of it.',
          example: 'VAT was added, so £504 is 120% of the price before',
    },
    {
      do: 'Divide the amount you were given by that percentage to find 1%, then multiply by 100: '
        + '£68 ÷ 85 = £0.80, so 100% = £80.',
      because:
        'The £68 is 85 lots of 1% of the original, so dividing by 85 gives 1%, and 100 of those make the '
        + 'original. With a calculator, £68 ÷ 0.85 does both in one step — the mark scheme credits either.',
      watch:
        'Adding the 15% back on. 15% of £68 added to £68 is £78.20, not £80 — the 15% was of the '
        + 'original, which is a bigger number than £68.',
          example: '1% = £504 ÷ 120 = £4.20, so 100% = £420',
    },
    {
      do: 'Check whether the question wants the original amount or the change — the price before VAT, '
        + 'or the VAT itself.',
      because:
        'Once you have the original, the change is a subtraction: £504 − £420 is £84 of VAT.',
      watch:
        'Taking 20% of the price you were given. 20% of £504 is £100.80, which is not the VAT — the '
        + '20% was of £420.',
          example: 'It wants the price before VAT, which is £420 — the VAT itself would be £84',
    },
  ],

  methodExample: 'A TV costs £504 including VAT at 20%. Work out the cost before VAT was added.',
  check: [
    'Run it forwards. £80 reduced by 15% should give back exactly £68. If it does not, the original is wrong.',
    'Is the original on the right side? Before a decrease it must be BIGGER than what you were given; '
      + 'before an increase, smaller.',
  ],

  higher: {
    note: {
      text: 'On Higher the change is often stacked — two percentage changes one after the other — or the '
        + 'numbers come in standard form. Going backwards, undo the changes one at a time, the last one first.',
      example: 'After a 10% rise and then a 10% fall, the price is £495.',
    },

    recognise: [
      {
        text: 'Two or more changes applied in turn, and only the final amount is given.',
        example: 'Its value rose by 25% in the first year and fell by 8% in the second.',
      },
    ],

    examples: [
      {
        stem: 'The price of a bike is increased by 25%. Later, the new price is reduced by 20%. '
          + 'The bike now costs £300. Work out the original price of the bike.',
        isThisSkill: true,
      worked: [
        'Undo the 20% fall: £300 is 80% of the price after the rise',
        '1% = £300 ÷ 80 = £3.75, so the price after the rise is £375',
        'Undo the 25% rise: £375 is 125% of the original price',
        '1% = £375 ÷ 125 = £3, so the original is £300 — the two changes cancel out exactly',
      ],
        cue: 'Only the final price is given, after two changes. Undo them one at a time, the last one '
          + 'first, each through 1%.',
      },
    ],

    methodExample: 'A bike price rises 25%, then the new price falls 20%. It now costs £300. Find the original.',
    steps: [
      // One change at a time, the last one first (the reviewer, 2026-12-06),
      // each through 1% (2026-12-07): multipliers are the calculator shortcut.
      {
        do: 'Undo the last change first: say what percentage the amount is of the price before that '
          + 'change, find 1%, then multiply by 100.',
        because:
          'The fall was 20% of the price after the rise, so £300 is 80% of THAT price. ÷ 80, then × 100, '
          + 'takes it back exactly one step.',
        watch:
          'Adding the percentages. +25% then −20% is not +5%: the 20% was of a bigger amount than the '
          + '25% was.',
        example: '1% = £300 ÷ 80 = £3.75, so the price after the rise is £375',
      },
      {
        do: 'Then undo the change before it in the same way, back to the start.',
        because:
          'Each change was a percentage of the amount just before it, so each is undone on its own. '
          + 'With a calculator, multipliers shorten it: £300 ÷ 0.8 ÷ 1.25, or £300 ÷ (1.25 × 0.8) in one go.',
        watch: 'Stopping after one step. £375 is the price after the rise, not the original.',
        example: '£375 is 125%: 1% = £375 ÷ 125 = £3, so the original is £300',
      },
    ],

    check: [
      'Run every change forwards from your answer, in order, and check you land exactly on the amount '
        + 'you were given.',
      'If the question uses standard form, give the answer in standard form. That final mark is easy to lose.',
    ],
  },
}
