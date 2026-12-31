import type { PaperConfig } from './types'

/**
 * AQA GCSE Mathematics 8300/1F — Foundation Tier Paper 1 Non-calculator — June 2025.
 *
 * GENERATED from data/exam-audit/JUN25-F-P1.json by
 * scripts/generate-paper-from-audit.ts. Regenerating overwrites this file, so
 * a hand correction should be noted here — the script refuses to overwrite
 * without --force precisely so corrections are not lost silently.
 *
 * HAND-AUTHORED SINCE GENERATION — do not regenerate without --force, and
 * re-apply this if you do:
 *
 *   • `retrySet` is complete: a rewritten practice question, with its answer,
 *     for ALL 40 items, the two visual ones included. Written from the question
 *     paper as PARALLELS — same context, framing and step count, different
 *     numbers and settings — never as transcriptions. The procedure and the
 *     boundary are in docs/writing-retry-questions.md.
 *   • Eight items carry a `diagram`. 4(a) and 4(b) are read off a conversion
 *     graph and are not answerable without one; 11 and 21 were written off
 *     twice as impossible before anyone looked at what they actually show (a
 *     marked midpoint, and an answer given on a grid), and both are ordinary
 *     once drawn. 22's frequency tree is hand-built from labels + showGrid,
 *     pending a real tree generator.
 *   • `challengeQuestions` stays empty ON PURPOSE. Challenges are pooled by
 *     topic and tier in lib/papers/challengePool.ts, and every paper draws
 *     from there; filling this in would override the pool for this paper only.
 *
 * `desc` is the audit's own description of each question, not the question text.
 * `note` is the audit's remark to us about marking it, and is never shown.
 */
export const AQA_8300_1F_JUN25: PaperConfig = {
  id: 'aqa-8300-1f-jun25',
  title: 'AQA GCSE Mathematics 8300/1F',
  subtitle: 'Foundation Tier Paper 1 Non-calculator — June 2025',

  topics: [
    { id: 'number', label: 'Number' },
    { id: 'algebra', label: 'Algebra' },
    { id: 'ratio', label: 'Ratio and Proportion' },
    { id: 'shape', label: 'Shape and Space' },
    { id: 'probdata', label: 'Probability and Data' },
  ],

  questions: [
    { id: '1a',  label: '1(a)',  marks: 1,  topic: 'algebra',  skill: 'Sequences',                                                                                               skillIds: ['sequences'], kind: 'mastery', visual: false, desc: '' },
    { id: '1b',  label: '1(b)',  marks: 1,  topic: 'algebra',  skill: 'Sequences',                                                                                               skillIds: ['sequences'], kind: 'mastery', visual: false, desc: '' },
    { id: '1c',  label: '1(c)',  marks: 1,  topic: 'algebra',  skill: 'Sequences',                                                                                               skillIds: ['sequences'], kind: 'mastery', visual: false, desc: '' },
    { id: '1d',  label: '1(d)',  marks: 1,  topic: 'number',   skill: 'Simple Arithmetic',                                                                                       skillIds: ['simple_arithmetic'], kind: 'mastery', visual: false, desc: '' },
    { id: '2a',  label: '2(a)',  marks: 1,  topic: 'number',   skill: 'Factors and Multiples',                                                                                   skillIds: ['factors_and_multiples'], kind: 'mastery', visual: false, desc: '', note: 'select from a displayed set of numbers; static diagram supported' },
    { id: '2b',  label: '2(b)',  marks: 1,  topic: 'number',   skill: 'Factors and Multiples',                                                                                   skillIds: ['factors_and_multiples'], kind: 'mastery', visual: false, desc: '' },
    { id: '2c',  label: '2(c)',  marks: 1,  topic: 'number',   skill: 'Factors and Multiples',                                                                                   skillIds: ['factors_and_multiples'], kind: 'mastery', visual: false, desc: '' },
    { id: '2d',  label: '2(d)',  marks: 1,  topic: 'number',   skill: 'Indices',                                                                                                 skillIds: ['indices'], kind: 'mastery', visual: false, desc: '' },
    { id: '3',   label: '3',     marks: 3,  topic: 'probdata', skill: 'Simple Charts + Proportion',                                                                              skillIds: ['simple_charts', 'proportion'], kind: 'exam', visual: false, desc: '', note: 'pictogram rendered as static diagram' },
    { id: '4a',  label: '4(a)',  marks: 1,  topic: 'algebra',  skill: 'Understanding Straight Line Graphs + Proportion',                                                         skillIds: ['understanding_straight_line_graphs', 'proportion'], kind: 'mastery', visual: false, desc: '', note: 'range-tolerance read-off; exact-match insufficient' },
    { id: '4b',  label: '4(b)',  marks: 2,  topic: 'algebra',  skill: 'Understanding Straight Line Graphs + Proportion',                                                         skillIds: ['understanding_straight_line_graphs', 'proportion'], kind: 'mastery', visual: false, desc: '', note: 'range-tolerance read-off feeding a total' },
    { id: '5',   label: '5',     marks: 3,  topic: 'number',   skill: 'Simple Arithmetic',                                                                                       skillIds: ['simple_arithmetic'], kind: 'mastery', visual: false, desc: '' },
    { id: '6',   label: '6',     marks: 3,  topic: 'number',   skill: 'Simple Arithmetic',                                                                                       skillIds: ['simple_arithmetic'], kind: 'mastery', visual: false, desc: '' },
    { id: '7a',  label: '7(a)',  marks: 3,  topic: 'number',   skill: 'Simple Arithmetic + Fractions of Amounts',                                                                skillIds: ['simple_arithmetic', 'fractions_of_amounts'], kind: 'mastery', visual: false, desc: '' },
    { id: '7b',  label: '7(b)',  marks: 1,  topic: 'number',   skill: 'Simple Arithmetic',                                                                                       skillIds: ['simple_arithmetic'], kind: 'mastery', visual: false, desc: '', note: 'genuine tick-box' },
    { id: '8',   label: '8',     marks: 3,  topic: 'ratio',    skill: 'Proportion',                                                                                              skillIds: ['proportion'], kind: 'mastery', visual: false, desc: '' },
    { id: '9a',  label: '9(a)',  marks: 3,  topic: 'ratio',    skill: 'Ratio + Simplifying Ratio',                                                                               skillIds: ['ratio', 'simplifying_ratio'], kind: 'mastery', visual: false, desc: '', note: 'ratio answer needs simplest-form equivalence check' },
    { id: '9b',  label: '9(b)',  marks: 1,  topic: 'probdata', skill: 'Calculating Simple Probability',                                                                          skillIds: ['calculating_simple_probability'], kind: 'mastery', visual: false, desc: '', note: 'fraction answer needs equivalence checker' },
    { id: '10',  label: '10',    marks: 3,  topic: 'algebra',  skill: 'Substitution + Indices',                                                                                  skillIds: ['substitution', 'indices'], kind: 'mastery', visual: false, desc: '' },
    { id: '11',  label: '11',    marks: 1,  topic: 'shape',    skill: 'Constructions',                                                                                           skillIds: ['constructions'], kind: 'mastery', visual: true, desc: 'requires compass construction on a diagram' },
    { id: '12a', label: '12(a)', marks: 3,  topic: 'number',   skill: 'Fractions of Amounts + Simple Arithmetic',                                                                skillIds: ['fractions_of_amounts', 'simple_arithmetic'], kind: 'mastery', visual: false, desc: '' },
    { id: '12b', label: '12(b)', marks: 3,  topic: 'ratio',    skill: 'Ratio',                                                                                                   skillIds: ['ratio'], kind: 'mastery', visual: false, desc: '' },
    { id: '13',  label: '13',    marks: 3,  topic: 'shape',    skill: 'Angles on lines and Circles + Solving Linear Equations',                                                  skillIds: ['angles_on_lines_and_circles', 'solving_linear_equations'], kind: 'mastery', visual: false, desc: '', note: 'static diagram supported' },
    { id: '14a', label: '14(a)', marks: 3,  topic: 'number',   skill: 'Estimating + Significant Figures',                                                                        skillIds: ['estimating', 'significant_figures'], kind: 'mastery', visual: false, desc: '' },
    { id: '14b', label: '14(b)', marks: 1,  topic: 'number',   skill: 'Estimating',                                                                                              skillIds: ['estimating'], kind: 'mastery', visual: false, desc: '', note: 'tick + worded reason; justify not markable' },
    { id: '15a', label: '15(a)', marks: 1,  topic: 'shape',    skill: 'Parts of a Circle',                                                                                       skillIds: ['parts_of_a_circle'], kind: 'mastery', visual: false, desc: '', note: 'show-that reasoning not markable' },
    { id: '15b', label: '15(b)', marks: 2,  topic: 'shape',    skill: 'Volume of a Sphere',                                                                                      skillIds: ['volume_of_a_sphere'], kind: 'mastery', visual: false, desc: '', note: 'answer in terms of pi; needs symbolic-equivalence checker' },
    { id: '16a', label: '16(a)', marks: 3,  topic: 'algebra',  skill: 'Substitution + Rearranging Formulae (Changing the Subject)',                                              skillIds: ['substitution', 'rearranging_formulae'], kind: 'mastery', visual: false, desc: '' },
    { id: '16b', label: '16(b)', marks: 1,  topic: 'ratio',    skill: 'Inverse Proportion',                                                                                      skillIds: ['inverse_proportion'], kind: 'mastery', visual: false, desc: '', note: 'genuine tick-box' },
    { id: '17',  label: '17',    marks: 1,  topic: 'shape',    skill: 'Parts of a Circle',                                                                                       skillIds: ['parts_of_a_circle'], kind: 'mastery', visual: false, desc: '', note: 'genuine tick-box' },
    { id: '18',  label: '18',    marks: 2,  topic: 'ratio',    skill: 'Compound Units',                                                                                          skillIds: ['compound_units'], kind: 'mastery', visual: false, desc: '' },
    { id: '19',  label: '19',    marks: 3,  topic: 'probdata', skill: 'Mean + Range',                                                                                            skillIds: ['mean', 'range'], kind: 'mastery', visual: false, desc: '', note: 'genuine 3-way select per row' },
    { id: '20a', label: '20(a)', marks: 2,  topic: 'number',   skill: 'Standard Form',                                                                                           skillIds: ['standard_form'], kind: 'mastery', visual: false, desc: '', note: 'standard-form answer needs notation-equivalence checker' },
    { id: '20b', label: '20(b)', marks: 2,  topic: 'number',   skill: 'Standard Form',                                                                                           skillIds: ['standard_form'], kind: 'mastery', visual: false, desc: '', note: 'standard-form answer needs notation-equivalence checker' },
    { id: '21',  label: '21',    marks: 2,  topic: 'shape',    skill: 'Properties of 3D Solids',                                                                                 skillIds: ['properties_of_3d_solids'], kind: 'mastery', visual: true, desc: 'requires net drawing on a grid' },
    { id: '22',  label: '22',    marks: 4,  topic: 'probdata', skill: 'Frequency Trees + Ratio',                                                                                 skillIds: ['frequency_trees', 'ratio'], kind: 'exam', visual: false, desc: '', note: 'frequency-tree multi-cell entry' },
    { id: '23',  label: '23',    marks: 3,  topic: 'number',   skill: 'Adding and Subtracting Fractions + Dividing Fractions',                                                   skillIds: ['adding_and_subtracting_fractions', 'dividing_fractions'], kind: 'exam', visual: false, desc: '', note: 'fraction answer needs equivalence checker' },
    { id: '24',  label: '24',    marks: 1,  topic: 'number',   skill: 'Reciprocals',                                                                                             skillIds: ['reciprocals'], kind: 'mastery', visual: false, desc: '', note: 'genuine circle-one-answer' },
    { id: '25',  label: '25',    marks: 1,  topic: 'shape',    skill: 'Exact Trigonometric Values',                                                                              skillIds: ['exact_trig_values'], kind: 'mastery', visual: false, desc: '', note: 'genuine circle-one-answer' },
    { id: '26',  label: '26',    marks: 4,  topic: 'algebra',  skill: 'Expanding Double Brackets + Solving Quadratic Equations (Factorising) + Areas of Squares and Rectangles', skillIds: ['expanding_double_brackets', 'solving_quadratic_equations_factorising', 'areas_of_squares_and_rectangles'], kind: 'exam', visual: false, desc: '', note: 'static diagram supported; single positive root' },
  ],

  // See the header: both are hand-authored and the audit has no question text.
  // Written from the question paper as PARALLELS, never transcriptions: same
  // context, framing and step count, different numbers and settings. See
  // docs/writing-retry-questions.md.
  //
  // 11 and 21 are the two `visual: true` items and have no entry. 11 needs a
  // pair of compasses, and 21 needs a centimetre grid wide enough to draw a
  // cuboid net on — at the 72mm a sheet gives a diagram, fourteen columns come
  // out ~5mm each, too small to draw in. Both are better absent than answered
  // with something unusable.
  retrySet: {
    '1a': { skill: 'Sequences', question: 'Write down the next number in the sequence 5, 9, 13, 17', answer: '21', working: 'The sequence goes up by 4 each time.' },
    '1b': { skill: 'Sequences', question: 'Write down the next number in the sequence 3, 6, 12, 24', answer: '48', working: 'Each term is double the one before.' },
    '1c': { skill: 'Sequences', question: 'Write down the next number in the sequence 31, 26, 21, 16', answer: '11', working: 'The sequence goes down by 5 each time.' },
    '1d': { skill: 'Simple Arithmetic', question: 'Work out 4 × (−7)', answer: '−28', working: 'A positive times a negative is negative.' },

    // 2(a)–(d) all read from ONE card, as on the paper. The six numbers are
    // chosen so each of the four answers is unique — 35 is the only multiple
    // of 5, 8 the only factor of 40, 23 the only prime, 49 the only square.
    '2a': { skill: 'Factors and Multiples', question: 'A card from a game has six numbers printed on it.\n18    35    23    49    8    12\nWrite down the number on the card that is a multiple of 5', answer: '35' },
    '2b': { skill: 'Factors and Multiples', question: 'A card from a game has six numbers printed on it.\n18    35    23    49    8    12\nWrite down the number on the card that is a factor of 40', answer: '8' },
    '2c': { skill: 'Factors and Multiples', question: 'A card from a game has six numbers printed on it.\n18    35    23    49    8    12\nWrite down the number on the card that is a prime number.', answer: '23', working: '49 is 7 × 7 and 35 is 5 × 7, so neither is prime.' },
    '2d': { skill: 'Indices', question: 'A card from a game has six numbers printed on it.\n18    35    23    49    8    12\nWrite down the number on the card that is a square number.', answer: '49', working: '49 = 7².' },

    // The original reads a pictogram with a missing key. The symbol counts are
    // stated here instead, which keeps the reasoning — scale up from a known
    // row — without needing the picture.
    '3': {
      skill: 'Simple Charts + Proportion',
      question: 'The pictogram shows how many books two classes read.\nThe key is missing.\nClass A read 48 books.\nHow many books did Class B read?',
      answer: '36 books',
      working: 'Six symbols stand for 48 books, so one symbol is 8 books, and Class B has four and a half.',
      diagram: {
        mode: 'points', showAxes: false, showGrid: false,
        x: { min: 0, max: 9, step: 1, label: '' },
        y: { min: 0, max: 4, step: 1, label: '' },
        background:
          '<circle cx="3" cy="3" r="0.32" stroke="#333" /><circle cx="4" cy="3" r="0.32" stroke="#333" /><circle cx="5" cy="3" r="0.32" stroke="#333" /><circle cx="6" cy="3" r="0.32" stroke="#333" /><circle cx="7" cy="3" r="0.32" stroke="#333" /><circle cx="8" cy="3" r="0.32" stroke="#333" />' +
          '<circle cx="3" cy="1" r="0.32" stroke="#333" /><circle cx="4" cy="1" r="0.32" stroke="#333" /><circle cx="5" cy="1" r="0.32" stroke="#333" /><circle cx="6" cy="1" r="0.32" stroke="#333" />' +
          '<path d="M 7 0.68 A 0.32 0.32 0 0 1 7 1.32 Z" stroke="#333" />',
        labels: [
          { x: 1.2, y: 3, text: 'Class A' },
          { x: 1.2, y: 1, text: 'Class B' },
        ],
        elements: [], tolerance: 0,
      },
    },

    // 4(a) and (b) are read off a conversion graph, so the retry supplies one.
    // The grid steps are chosen so both answers land on a gridline: red 4 and
    // yellow 6 are both ruled, as are red 8 and yellow 12.
    '4a': {
      skill: 'Understanding Straight Line Graphs',
      question: 'The graph shows how much red and yellow paint to mix to make orange paint.\nOla uses 6 litres of yellow paint. Write down how much red paint Ola uses.',
      answer: '4 litres',
      diagram: {
        mode: 'points',
        x: { min: 0, max: 12, step: 2, label: 'Red paint (litres)' },
        y: { min: 0, max: 12, step: 2, label: 'Yellow paint (litres)' },
        background: '<polyline points="0,0 8,12" stroke="#333" />',
        elements: [{ x: 4, y: 6, marks: 1 }],
        tolerance: 0,
      },
    },
    '4b': {
      skill: 'Understanding Straight Line Graphs',
      question: 'The graph shows how much red and yellow paint to mix to make orange paint.\nPip uses 12 litres of yellow paint. How much orange paint does Pip make?',
      answer: '20 litres',
      working: 'The graph gives 8 litres of red, and the orange is the two mixed: 8 + 12.',
      diagram: {
        mode: 'points',
        x: { min: 0, max: 12, step: 2, label: 'Red paint (litres)' },
        y: { min: 0, max: 12, step: 2, label: 'Yellow paint (litres)' },
        background: '<polyline points="0,0 8,12" stroke="#333" />',
        elements: [{ x: 8, y: 12, marks: 1 }],
        tolerance: 0,
      },
    },

    '5': { skill: 'Simple Arithmetic', question: 'A number is divided by 7. The answer is 36 remainder 4. Work out the number.', answer: '256', working: '7 × 36 = 252, then add the remainder.' },
    '6': { skill: 'Simple Arithmetic', question: 'Rosa buys 150 mugs for £6 each.\nShe sells the mugs for £8 each.\nWhat is the least number of mugs she must sell to make a profit?', answer: '113', working: 'The mugs cost £900, and 112 sold gives only £896.' },
    // 7(a) and (b) share their setup, as on the paper, and (b)'s options are
    // phrased against the permanent offer rather than a number of weeks — so
    // (b) never hands over the answer to (a).
    '7a': { skill: 'Simple Arithmetic', question: 'Trainers cost £40 a pair.\nThere is an offer: buy one pair and get a second pair for half price.\nBea wants to buy two pairs and saves £14 every week.\nAssume the offer is permanent.\nHow many weeks does Bea need to save for?\nYou must show your working.', answer: '5 weeks', working: 'Two pairs cost £40 + £20 = £60, and 4 weeks gives only £56.' },
    '7b': { skill: 'Simple Arithmetic', question: 'Trainers cost £40 a pair.\nThere is an offer: buy one pair and get a second pair for half price.\nBea wants to buy two pairs and saves £14 every week.\nIn fact, the offer is only for one week and there are no new offers.\nWhat does this mean about the number of weeks Bea needs to save for?\nTick one box.\n[   ] Fewer than if the offer were permanent\n[   ] The same as if the offer were permanent\n[   ] More than if the offer were permanent\n[   ] It is not possible to tell', answer: 'More than if the offer were permanent', working: 'She cannot save £60 within the one week, so she pays full price, £80, which takes longer to save.' },
    '8': { skill: 'Proportion', question: 'Here is a list of ingredients for pancakes for 6 people.\nFlour   240 g\nMilk    450 ml\nEggs    2\nHow many grams of flour are needed to make pancakes for 15 people?', answer: '600 g', working: '240 ÷ 6 = 40 g each, then × 15.' },

    // 9(a) and (b) share one pair of boxes, as on the paper.
    '9a': { skill: 'Ratio', question: 'Box A holds discs numbered 3, 5, 5 and 7.\nBox B holds discs numbered 2, 4, 6, 8 and 10.\nWork out the ratio total value of the numbers in Box A : total value of the numbers in Box B.\nGive your answer in its simplest form.', answer: '2 : 3', working: 'Box A totals 20 and Box B totals 30, and 20 : 30 divides by 10.' },
    '9b': { skill: 'Calculating Simple Probability', question: 'Box A holds discs numbered 3, 5, 5 and 7.\nOne disc is picked at random from Box A.\nWrite down the probability that the number on the disc is greater than 6', answer: '<frac>1/4</frac>', working: 'Only the 7 is greater than 6, out of four discs.' },

    '10': { skill: 'Substitution + Indices', question: 'Work out the value of 3(b² − 2b) when b = 5', answer: '45', working: '25 − 10 = 15, then × 3.' },
    // 11 is `visual: true`. Its figure is just a line segment with the
    // centre marked — plain paper, no ruling, which is what showGrid:false
    // is for. The student still needs a pair of compasses.
    '11': {
      skill: 'Constructions',
      question: 'In this question use a pair of compasses.\nThe line shown is the diameter of a circle, centre X.\nDraw the circle.',
      answer: 'A circle passing through both ends of the line, centred on X',
      working: 'Open the compasses to the distance from X to one end, then draw all the way round.',
      diagram: {
        mode: 'points', showAxes: false, showGrid: false,
        x: { min: 0, max: 10, step: 1, label: '' },
        y: { min: 0, max: 6, step: 1, label: '' },
        background: '<polyline points="2,3 8,3" stroke="#333" /><circle cx="5" cy="3" r="0.1" fill="#333" />',
        // The answer is a DRAWN circle, which no arrangement of canonical
        // points can express — that is what `solution` is for: a method
        // overlay shown only on the reveal.
        solution: '<circle cx="5" cy="3" r="3" stroke="#0a7d4f" stroke-dasharray="0.25 0.2" fill="none" />',
        labels: [{ x: 5, y: 3, text: 'X', dy: -8 }],
        elements: [], tolerance: 0,
      },
    },
    '12a': { skill: 'Fractions of Amounts', question: 'One day, a bus company runs 180 buses and one sixth of these buses are late.\nThe company is fined £240 for each late bus.\nHow much is the company fined that day?', answer: '£7200', working: '180 ÷ 6 = 30 late buses, then × £240.' },
    '12b': { skill: 'Ratio', question: 'Sandwiches are sold at a station in the ratio cheese : ham : tuna = 4 : 3 : 5.\n1800 sandwiches are sold.\nHow many ham sandwiches are sold?', answer: '450', working: '12 parts altogether, so one part is 150.' },
    '13': {
      skill: 'Angles on lines and Circles + Solving Linear Equations',
      question: 'PQ is a straight line, and three angles meet at a point on it.\nWork out the value of x.\nNot drawn accurately.',
      answer: 'x = 26',
      working: 'Angles on a straight line add to 180°, so 5x + 50 = 180.',
      diagram: {
        mode: 'points', showAxes: false, showGrid: false,
        x: { min: 0, max: 10, step: 1, label: '' },
        y: { min: 0, max: 6, step: 1, label: '' },
        background: '<polyline points="1,2 9,2" stroke="#333" /><polyline points="5,2 3,5" stroke="#333" /><polyline points="5,2 7,5" stroke="#333" /><path d="M 5.9,2 A 0.9,0.9 0 0,1 5.499,2.749" stroke="#333" fill="none" /><path d="M 5.499,2.749 A 0.9,0.9 0 0,1 4.501,2.749" stroke="#333" fill="none" /><path d="M 4.501,2.749 A 0.9,0.9 0 0,1 4.1,2" stroke="#333" fill="none" />',
        labels: [
          { x: 1, y: 2, text: 'P', dx: -10 },
          { x: 9, y: 2, text: 'Q', dx: 10 },
          { x: 4, y: 2.4, text: '3x' },
          { x: 5, y: 3.6, text: '2x + 10' },
          { x: 6.3, y: 2.4, text: '40°' },
        ],
        elements: [], tolerance: 0,
      },
    },
    // 14(a) and (b) share the calculation; (b) asks about "the estimate"
    // without stating it, so it cannot give away (a).
    '14a': { skill: 'Estimating', question: 'Each number in 3.4 × 5.2 + 2.3² is rounded to 1 significant figure to estimate its value.\nWork out the estimate.\nYou must show your working.', answer: '19', working: '3 × 5 = 15 and 2² = 4.' },
    '14b': { skill: 'Estimating', question: 'Each number in 3.4 × 5.2 + 2.3² is rounded to 1 significant figure to estimate its value.\nIs the estimate an overestimate or an underestimate?\nTick one box.\n[   ] Overestimate\n[   ] Underestimate\nGive a reason for your answer.', answer: 'Underestimate', working: 'Every number was rounded down, so the estimate must be below the true value.' },
    '15a': { skill: 'Parts of a Circle', question: 'A sphere has diameter 12 cm. Show that the radius of the sphere is 6 cm', answer: 'The radius is half the diameter, and 12 ÷ 2 = 6' },
    '15b': { skill: 'Volume of a Sphere', question: 'The volume of a sphere is <frac>4/3</frac>πr³, where r is the radius.\nWork out the volume of a sphere with diameter 12 cm.\nGive your answer in terms of π.', answer: '288π cm³', working: 'r = 6, so r³ = 216, and 4 ÷ 3 × 216 = 288.' },
    // The paper shows the formula as a fraction with bullets saying what each
    // letter stands for; (b)'s options are phrased against 25 days, not a
    // number of workers, so (b) does not give away (a).
    '16a': { skill: 'Rearranging Formulae (Changing the Subject)', question: 'd = <frac>600/w</frac>\n• d represents the number of days to complete a job\n• w represents the number of workers needed\nAssume the job needs completing in 25 days.\nHow many workers are needed?', answer: '24 workers', working: '25 = 600 ÷ w, so w = 600 ÷ 25.' },
    '16b': { skill: 'Inverse Proportion', question: 'd = <frac>600/w</frac>\n• d represents the number of days to complete a job\n• w represents the number of workers needed\nIn fact, the job needs completing in fewer than 25 days.\nWhat does this mean about the number of workers that are needed?\nTick one box.\n[   ] It is less than the number needed for 25 days\n[   ] It is the same as the number needed for 25 days\n[   ] It is greater than the number needed for 25 days', answer: 'It is greater than the number needed for 25 days', working: 'Days × workers is fixed at 600, so fewer days needs more workers.' },
    '17': { skill: 'Parts of a Circle', question: 'A chord is drawn on a circle. Which statement is correct?\nTick one box.\n[   ] The chord must be shorter than the diameter\n[   ] The chord must be equal in length to the diameter\n[   ] The chord must be longer than the diameter\n[   ] The chord is never longer than the diameter', answer: 'The chord is never longer than the diameter', working: 'The longest chord a circle has is a diameter, so equal is possible but longer is not.' },
    '18': { skill: 'Compound Units', question: 'A metal solid has volume 14 cm³. The density of the metal is 7.5 g/cm³. Work out the mass of the solid.', answer: '105 g', working: 'Mass = density × volume.' },
    '19': {
      skill: 'Mean + Range',
      question: 'The table shows the mean and range of the scores of two teams.\n<table> | Mean | Range\nTeam X | 48 | 12\nTeam Y | 52 | 9</table>\nFor each statement, state whether it is true, may be true, or not true.\n(i)   On average, Team Y scored higher\n(ii)  There are more players in Team X\n(iii) Team X had a greater spread of scores',
      answer: '(i) True, (ii) May be true, (iii) True',
      working: 'The mean compares averages and the range compares spread; neither says anything about how many players there are.',
    },
    '20a': { skill: 'Standard Form', question: 'Work out 0.8 ÷ 1000. Give your answer in standard form.', answer: '8 × 10⁻⁴', working: '0.8 ÷ 1000 = 0.0008' },
    '20b': { skill: 'Standard Form', question: 'Work out 50 × 60 × 10⁴. Give your answer in standard form.', answer: '3 × 10⁷', working: '50 × 60 = 3000, and 3000 × 10⁴ = 3 × 10³ × 10⁴.' },

    // 21 is `visual: true`. It was written off as impossible on the strength
    // of a hard-coded 72mm diagram width, which made a twelve-column grid come
    // out at 5mm a square; diagrams are sized from the SQUARE now, so this is
    // about 110mm across and perfectly drawable.
    //
    // Part of the net is given, as on the paper — "complete the drawing" is a
    // different question from "draw a net", and the given face fixes where the
    // rest goes.
    '21': {
      skill: 'Properties of 3D Solids',
      question: 'The diagram shows part of the net of a cuboid measuring 4 cm by 3 cm by 2 cm.\nComplete the drawing of the net on the centimetre grid.',
      answer: 'The four faces still to draw are 4 × 3, 4 × 2, 4 × 2 and 3 × 2 (two of each size in total), arranged so every edge meets a matching edge',
      working: 'A cuboid has three pairs of identical faces: two 4 × 3, two 4 × 2 and two 3 × 2.',
      diagram: {
        mode: 'cells', showAxes: false,
        x: { min: 0, max: 12, step: 1, label: '' },
        y: { min: 0, max: 7, step: 1, label: '' },
        // The 4 × 3 face, given.
        background: '<rect x="2" y="2" width="4" height="3" stroke="#333" />',
        // The five faces still to draw, for the answer copy — a net described
        // in words is nearly useless to mark against. `solution` exists for
        // exactly this and is drawn only when the answer is being shown.
        solution:
          '<rect x="2" y="5" width="4" height="2" stroke="#333" /><rect x="2" y="0" width="4" height="2" stroke="#333" />' +
          '<rect x="0" y="2" width="2" height="3" stroke="#333" /><rect x="6" y="2" width="2" height="3" stroke="#333" />' +
          '<rect x="8" y="2" width="4" height="3" stroke="#333" />',
        elements: [], tolerance: 0,
      },
    },

    // The original asks for a completed frequency tree. The reasoning is the
    // same here, with one value asked for instead of five boxes — which is how
    // the same idea is often asked when there is no tree printed.
    '22': {
      skill: 'Frequency Trees + Ratio',
      question: '240 students from Year 8 and Year 9 take part in a competition.\nThe ratio number of Year 8 students : number of Year 9 students is 1 : 3\n96 students win a medal, and 70 of the students who win a medal are in Year 9.\nComplete the frequency tree, and write down how many Year 8 students do not win a medal.',
      answer: '34 Year 8 students do not win a medal',
      working: 'Year 8 has 240 ÷ 4 = 60 students; 96 − 70 = 26 of them win a medal, so 60 − 26 = 34 do not.',
      diagram: {
        mode: 'points', showAxes: false, showGrid: false,
        x: { min: 0, max: 9, step: 1, label: '' },
        y: { min: 0, max: 8, step: 1, label: '' },
        // A frequency tree the way the paper draws one: the CATEGORY names sit
        // on the branches and the NUMBERS sit in the nodes. Every node but the
        // first is an empty box, because filling them in is the question.
        // Boxes are closed polylines rather than <rect>, since the background
        // is drawn inside the Y-flipping group and a point list survives that
        // where a top-left-plus-height does not.
        background: '<polyline points="1,4 3.9,6.5" stroke="#333" /><polyline points="1,4 3.9,1.5" stroke="#333" />' +
          '<polyline points="4.9,6.5 7.5,7.5" stroke="#333" /><polyline points="4.9,6.5 7.5,5.5" stroke="#333" />' +
          '<polyline points="4.9,1.5 7.5,2.5" stroke="#333" /><polyline points="4.9,1.5 7.5,0.5" stroke="#333" />' +
          // The given total, then the two year-group nodes, then the four leaves.
          '<polyline points="0.05,3.6 0.95,3.6 0.95,4.4 0.05,4.4 0.05,3.6" stroke="#333" fill="none" />' +
          '<polyline points="3.95,6.1 4.85,6.1 4.85,6.9 3.95,6.9 3.95,6.1" stroke="#333" fill="none" />' +
          '<polyline points="3.95,1.1 4.85,1.1 4.85,1.9 3.95,1.9 3.95,1.1" stroke="#333" fill="none" />' +
          '<polyline points="7.6,7.1 8.5,7.1 8.5,7.9 7.6,7.9 7.6,7.1" stroke="#333" fill="none" />' +
          '<polyline points="7.6,5.1 8.5,5.1 8.5,5.9 7.6,5.9 7.6,5.1" stroke="#333" fill="none" />' +
          '<polyline points="7.6,2.1 8.5,2.1 8.5,2.9 7.6,2.9 7.6,2.1" stroke="#333" fill="none" />' +
          '<polyline points="7.6,0.1 8.5,0.1 8.5,0.9 7.6,0.9 7.6,0.1" stroke="#333" fill="none" />',
        labels: [
          // The only number given. The rest of the boxes are the student's.
          { x: 0.5, y: 4, text: '240' },
          // On the branches, at their midpoints, clear of the line.
          { x: 2.45, y: 6.0, text: 'Year 8' },
          { x: 2.45, y: 2.0, text: 'Year 9' },
          { x: 6.1, y: 7.45, text: 'medal' },
          { x: 6.1, y: 5.35, text: 'no medal' },
          { x: 6.1, y: 2.45, text: 'medal' },
          { x: 6.1, y: 0.35, text: 'no medal' },
        ],
        elements: [], tolerance: 0,
      },
    },

    '23': { skill: 'Adding and Subtracting Fractions + Dividing Fractions', question: 'Work out <frac>3/10</frac> + <frac>1/4</frac> ÷ <frac>1/2</frac>\nGive your answer as a fraction.', answer: '<frac>4/5</frac>', working: 'Divide first: <frac>1/4</frac> ÷ <frac>1/2</frac> = <frac>1/2</frac>, then <frac>3/10</frac> + <frac>5/10</frac> = <frac>8/10</frac>.' },
    '24': { skill: 'Reciprocals', question: 'y = 1 ÷ x. Which of these values of x gives the greatest value of y? Circle your answer.\n12     <frac>1/4</frac>     50     −6     30', answer: '<frac>1/4</frac>', working: 'The smallest positive x gives the largest 1 ÷ x, and a negative x makes y negative.' },
    '25': { skill: 'Exact Trigonometric Values', question: 'Circle the value of cos 90°.\n0     <frac>1/2</frac>     <frac>1/√2</frac>     <frac>√3/2</frac>     1', answer: '0', working: 'cos 0° is 1 and cos 90° is 0 — at Foundation the exact values asked for are the ones at 0° and 90°.' },
    '26': {
      skill: 'Expanding Double Brackets + Solving Quadratic Equations (Factorising) + Areas of Squares and Rectangles',
      question: 'The area of the rectangle is 96 cm².\nWork out the value of x.\nNot drawn accurately.',
      answer: 'x = 8',
      working: 'Expanding gives x² + 6x − 112 = 0, which factorises to (x + 14)(x − 8) = 0; x must be positive.',
      diagram: {
        mode: 'polygon', showAxes: false, showGrid: false,
        x: { min: 0, max: 10, step: 1, label: '' },
        y: { min: 0, max: 5, step: 1, label: '' },
        background: '<polygon points="2,1 8,1 8,4 2,4" stroke="#333" />',
        labels: [
          { x: 5, y: 1, text: '(x + 8) cm', dy: 14 },
          { x: 2, y: 2.5, text: '(x − 2) cm', dx: -30 },
        ],
        elements: [], tolerance: 0,
      },
    },
  },
  challengeQuestions: [],
  sampleStudents: [],
  sampleMarks: {},
}
