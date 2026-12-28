import { describe, it, expect } from 'vitest'
import { checkAnswer, checkerAdvice, normalise } from './answerChecker'

// Convenience: most calls have no traps.
const check = (
  student: string,
  correct: string,
  type: 'exact' | 'numeric' | 'fraction' | 'expression' | 'set' | 'ratio' | 'coordinate',
  tol: number | null = null,
  traps: { answer: string; response: string }[] = [],
) => checkAnswer(student, correct, type, tol, traps)

// ─────────────────────────────────────────────────────────────────────────────
// CHARACTERISATION — locks in the CURRENT behaviour of the grader so the
// equivalence extensions can't silently regress it. If one of these starts
// failing after a change, that change altered existing grading behaviour.
// ─────────────────────────────────────────────────────────────────────────────
describe('characterisation: numeric', () => {
  it('matches exact integers', () => {
    expect(check('25', '25', 'numeric', 0).correct).toBe(true)
  })
  it('ignores units on the student number', () => {
    expect(check('25 cm', '25', 'numeric', 0).correct).toBe(true)
  })
  it('is unit-safe for area units (33 cm² → 33, not 332)', () => {
    expect(check('33', '33 cm²', 'numeric', 0).correct).toBe(true)
  })
  it('nudges when units were expected but omitted', () => {
    const r = check('33', '33 cm²', 'numeric', 0)
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/units/i)
  })
  it('respects tolerance', () => {
    expect(check('10.4', '10', 'numeric', 0.5).correct).toBe(true)
    expect(check('11', '10', 'numeric', 0.5).correct).toBe(false)
  })
})

describe('characterisation: fraction', () => {
  it('accepts the same fraction', () => {
    expect(check('3/4', '3/4', 'fraction').correct).toBe(true)
  })
  it('rejects an unsimplified fraction when simplest form is required (default)', () => {
    const r = check('6/8', '3/4', 'fraction')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/simplest/i)
  })
  it('accepts an unsimplified fraction with a reminder when simplest not required', () => {
    const r = checkAnswer('6/8', '3/4', 'fraction', null, [], false)
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/simplif/i)
  })
  it('accepts an exact decimal equivalent when simplest form is NOT required', () => {
    expect(checkAnswer('0.75', '3/4', 'fraction', null, [], false).correct).toBe(true)
  })
  // The question asked for simplest form, so the simplifying IS the assessed
  // skill. Converting to a decimal has the right value but shows none of it —
  // and used to score the mark that "6/8" was (rightly) refused.
  it('rejects an exact decimal when simplest form is required (0.75 for 3/4)', () => {
    const r = check('0.75', '3/4', 'fraction')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/simplest/i)
  })
  it('rejects an exact decimal when simplest form is required (0.4 for 2/5)', () => {
    const r = check('0.4', '2/5', 'fraction')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/simplest/i)
  })
  it('keeps the unsimplified-fraction message distinct from the wrong-form one', () => {
    // Both are wrong, for different reasons, so the student must be told apart:
    // "6/8" simplified partway, "0.75" did not simplify at all.
    const partway = check('6/8', '3/4', 'fraction')
    const decimal = check('0.75', '3/4', 'fraction')
    expect(partway.correct).toBe(false)
    expect(decimal.correct).toBe(false)
    expect(partway.message).not.toBe(decimal.message)
  })
  it('still accepts a bare integer when the canonical answer is a whole number', () => {
    // The wrong-form gate only fires when there IS a fraction to write.
    expect(check('2', '2', 'fraction').correct).toBe(true)
  })
  it('still accepts a fraction already in simplest form', () => {
    const r = check('3/4', '3/4', 'fraction')
    expect(r.correct).toBe(true)
    expect(r.message).toBe('Correct!')
  })
  it('rejects a rounded decimal guess (0.1667 for 1/6)', () => {
    expect(check('0.1667', '1/6', 'fraction').correct).toBe(false)
  })
  it('rejects a LONG decimal truncation of a non-terminating fraction (4/11 loophole)', () => {
    // Previously "enough digits" crept under the 1e-9 exactness tolerance,
    // letting a student parrot a recurring decimal back instead of converting.
    const r = check('0.3636363636364', '4/11', 'fraction')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/fraction/i)
  })
  it('rejects an ultra-precise decimal for 1/3 (no exact decimal form exists)', () => {
    expect(check('0.3333333333333333', '1/3', 'fraction').correct).toBe(false)
  })
  it('still accepts exact decimals for terminating fractions (0.35 for 7/20)', () => {
    // requireSimplest false: the question never asked for a fraction, so the
    // decimal form is a correct answer and the exactness rule is what is tested.
    expect(checkAnswer('0.35', '7/20', 'fraction', null, [], false).correct).toBe(true)
  })
  it('rejects a non-terminating decimal with its own reason, not the form message', () => {
    // "0.3636…" for 4/11 is wrong because it can only ever approximate, which is
    // a different fault from "0.75" for 3/4 — that one is exact but unsimplified.
    const r = check('0.3636363636364', '4/11', 'fraction')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/approximation/i)
  })
  it('still accepts a decimal for an unreduced-but-terminating canonical (0.5 for 3/6)', () => {
    expect(checkAnswer('0.5', '3/6', 'fraction', null, [], false).correct).toBe(true)
  })
})

describe('characterisation: exact', () => {
  it('matches caret and superscript powers', () => {
    expect(check('x^2', 'x²', 'exact').correct).toBe(true)
  })
  it('matches the word "pi" to π', () => {
    expect(check('pi', 'π', 'exact').correct).toBe(true)
  })
  it('treats unicode and ascii minus the same', () => {
    expect(check('x−3', 'x-3', 'exact').correct).toBe(true)
  })
})

describe('characterisation: expression (commutative)', () => {
  it('accepts reordered additive terms', () => {
    expect(check('6+2x', '2x+6', 'expression').correct).toBe(true)
  })
  it('accepts reordered multiplicative factors', () => {
    expect(check('(x+3)(x+2)', '(x+2)(x+3)', 'expression').correct).toBe(true)
  })
  it('accepts reordered solutions', () => {
    expect(check('x=-2andx=-3', 'x=-3andx=-2', 'expression').correct).toBe(true)
  })
})

describe('characterisation: set', () => {
  it('ignores order and separator style', () => {
    expect(check('20 10 5 4 2 1', '1,2,4,5,10,20', 'set').correct).toBe(true)
  })
  it('ignores case (letter-code combinations)', () => {
    // systematic_listing: "sc, sf, gc" should match "SC, SF, GC"
    expect(check('sc, sf, gc', 'SC, SF, GC', 'set').correct).toBe(true)
    expect(check('Sc Gc sF', 'SC, SF, GC', 'set').correct).toBe(true)
    expect(check('SC, SF', 'SC, SF, GC', 'set').correct).toBe(false) // incomplete still fails
  })
})

// Set questions print their sets as the exam does — "ℰ = {1, 2, 3, 4, 5, 6}" — so a
// student answering in the same notation must not be marked wrong for it.
describe('set answers written in brace notation', () => {
  it('accepts a brace-wrapped list', () => {
    expect(check('{4, 6}', '4, 6', 'set').correct).toBe(true)
    expect(check('{4,6}', '4, 6', 'set').correct).toBe(true)
  })
  it('accepts braces with any inner spacing, and a semicolon separator', () => {
    expect(check('{ 4 , 6 }', '4, 6', 'set').correct).toBe(true)
    expect(check('{4  6}', '4, 6', 'set').correct).toBe(true)
    expect(check('{4; 6}', '4, 6', 'set').correct).toBe(true)
  })
  it('still ignores order inside the braces', () => {
    expect(check('{6, 4}', '4, 6', 'set').correct).toBe(true)
  })
  it('sorts numerically, so {2, 10} and {10, 2} are the same set', () => {
    // Guards the parseFloat sort: alphabetically '10' would come before '2'.
    expect(check('{10, 2}', '{2, 10}', 'set').correct).toBe(true)
    expect(check('{10, 2}', '2, 10', 'set').correct).toBe(true)
  })
  it('works when the CANONICAL answer is the braced one', () => {
    expect(check('4, 6', '{4, 6}', 'set').correct).toBe(true)
  })
  it('drops a "set name =" prefix, as the stem writes it', () => {
    expect(check('ℰ = {1, 2, 3}', '1, 2, 3', 'set').correct).toBe(true)
    expect(check('A∩B = {4, 6}', '4, 6', 'set').correct).toBe(true)
  })
  it('leaves a list of assignments alone (two "=" signs, not a named set)', () => {
    expect(check('x=2, y=3', 'x=2, y=3', 'set').correct).toBe(true)
    expect(check('x=2, y=3', 'x=2, y=4', 'set').correct).toBe(false)
  })
  it('reads every minus sign as a hyphen, on either side', () => {
    // Example: ec5c0d3c, the two roots of x² = 9.
    for (const typed of ['-3, 3', '−3, 3', '–3, 3', '⁻3, 3', '3, –3', '{−3; 3}', 'x = –3, 3']) {
      for (const correct of ['-3, 3', '−3, 3', '–3, 3']) {
        const r = check(typed, correct, 'set')
        expect(r.correct, `${typed} for ${correct}`).toBe(true)
        expect(r.message).toBe(check('-3, 3', '-3, 3', 'set').message)
      }
    }
  })
  it('still sees the sign, and matches a trap through any minus sign', () => {
    const traps = [{ answer: '-3, -2', response: 'Both signs are flipped.' }]
    for (const m of ['-', '−', '–']) {
      expect(check(`${m}3, 3`, '3', 'set').correct).toBe(false)
      expect(check(`${m}3, 2`, '2, 3', 'set').correct).toBe(false)
      expect(check(`${m}2, ${m}3`, '2, 3', 'set', null, traps).message).toBe('Both signs are flipped.')
    }
  })
  it('keeps a range in a list as one entry, in any dash', () => {
    for (const s of ['10-20, 30', '10–20, 30', '10−20, 30']) {
      expect(check(s, '10–20, 30', 'set').correct, s).toBe(true)
      expect(check(s, '10, 20, 30', 'set').correct, s).toBe(false)
    }
  })
  it('still rejects a genuinely wrong set', () => {
    expect(check('{4, 7}', '4, 6', 'set').correct).toBe(false)
    expect(check('{4}', '4, 6', 'set').correct).toBe(false)
    expect(check('{4, 6, 8}', '4, 6', 'set').correct).toBe(false)
  })
  it('matches a trap in brace notation too', () => {
    const r = check('{4, 7}', '4, 6', 'set', null, [
      { answer: '4, 7', response: 'Check whether 7 is in both sets.' },
    ])
    expect(r.correct).toBe(false)
    expect(r.message).toBe('Check whether 7 is in both sets.')
  })
})

describe('currency symbols are ignored', () => {
  it('accepts £ in an expression answer asked "in pounds"', () => {
    expect(check('£3+£2m', '3+2m', 'expression').correct).toBe(true)
    expect(check('£3+2m', '3+2m', 'expression').correct).toBe(true)
    expect(check('3+2m', '3+2m', 'expression').correct).toBe(true)
  })
  it('accepts a currency symbol on a numeric answer', () => {
    expect(check('£5', '5', 'numeric').correct).toBe(true)
    expect(check('$5', '5', 'numeric').correct).toBe(true)
  })
  it('still marks a wrong money expression wrong', () => {
    expect(check('£2+£3m', '3+2m', 'expression').correct).toBe(false)
  })
})

describe('characterisation: traps', () => {
  it('returns the trap response on a known wrong answer', () => {
    const r = check('5', '6', 'numeric', 0, [
      { answer: '5', response: 'You added instead of multiplying.' },
    ])
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('You added instead of multiplying.')
  })
  it('gives the generic message on an unknown wrong answer', () => {
    const r = check('7', '6', 'numeric', 0)
    expect(r.correct).toBe(false)
    expect(r.trap).toBeNull()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// NEW — equivalence extensions (increment 1)
// ─────────────────────────────────────────────────────────────────────────────
describe('ratio', () => {
  it('matches identical ratios', () => {
    expect(check('2:3', '2:3', 'ratio').correct).toBe(true)
  })
  it('rejects an unsimplified ratio when simplest form is required (default)', () => {
    const r = check('4:6', '2:3', 'ratio')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/simplest/i)
  })
  // A right-valued but unsimplified ratio is rejected whatever form it takes;
  // these pin the REASON the student is given, since the two below are
  // different misunderstandings rather than different arithmetic. Neither can
  // be a question-level trap: traps run only once an answer is genuinely
  // wrong, and these are right-valued.
  it('names the uncancelled π when a ratio is left in terms of π', () => {
    for (const student of ['24π:36π', '24pi:36pi', '24π : 36π']) {
      const r = check(student, '2:3', 'ratio')
      expect(r.correct).toBe(false)
      expect(r.message).toMatch(/simplest/i)
      expect(r.message).toMatch(/π/)
    }
  })
  it('names whole numbers when a ratio is given as decimals', () => {
    const r = check('75.4:113.1', '2:3', 'ratio')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/simplest/i)
    expect(r.message).toMatch(/whole numbers/i)
    // The π wording must NOT leak into the decimal case.
    expect(r.message).not.toMatch(/π/)
  })
  it('keeps the plain wording for an ordinary common factor', () => {
    const r = check('24:36', '2:3', 'ratio')
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/π|whole numbers/i)
  })
  it('leaves the fraction simplest-form message unchanged', () => {
    const r = check('2/4', '1/2', 'fraction')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/simplest/i)
    expect(r.message).not.toMatch(/π|whole numbers|plain numbers/i)
  })
  it('ignores spaces around the colon', () => {
    expect(check('2 : 3', '2:3', 'ratio').correct).toBe(true)
  })
  it('accepts a decimal-scaled equivalent (1:1.5 = 2:3) when simplest not required', () => {
    expect(checkAnswer('1:1.5', '2:3', 'ratio', null, [], false).correct).toBe(true)
  })
  it('matches three-part ratios when simplest not required (2:4:6 = 1:2:3)', () => {
    expect(checkAnswer('2:4:6', '1:2:3', 'ratio', null, [], false).correct).toBe(true)
  })
  it('rejects a genuinely different ratio', () => {
    expect(check('3:2', '2:3', 'ratio').correct).toBe(false)
  })
  it('accepts an unsimplified ratio with a reminder when simplest not required', () => {
    const r = checkAnswer('4:6', '2:3', 'ratio', null, [], false)
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/simplif/i)
  })
  // The flag the mini-exam reads to keep the method marks (examPaper's
  // methodCredit). Practice is untouched: still wrong, same message.
  it('flags a right-valued unsimplified ratio or fraction as a simplest-form issue', () => {
    const ratio = check('4:6', '2:3', 'ratio')
    expect(ratio.correct).toBe(false)
    expect(ratio.simplestIssue).toBe(true)
    const fraction = check('180/504', '5/14', 'fraction')
    expect(fraction.correct).toBe(false)
    expect(fraction.simplestIssue).toBe(true)
    expect(fraction.message).toMatch(/right value.*simplest form/i)
  })
  it('does not flag a simplest-form issue anywhere else', () => {
    // Accepted with a reminder: nothing was withheld, so nothing to flag.
    expect(checkAnswer('4:6', '2:3', 'ratio', null, [], false).simplestIssue).toBeUndefined()
    expect(checkAnswer('6/8', '3/4', 'fraction', null, [], false).simplestIssue).toBeUndefined()
    // Already simplest, or genuinely wrong.
    expect(check('2:3', '2:3', 'ratio').simplestIssue).toBeUndefined()
    expect(check('3:2', '2:3', 'ratio').simplestIssue).toBeUndefined()
    expect(check('5/12', '5/14', 'fraction').simplestIssue).toBeUndefined()
    // A decimal shows none of the simplifying, so it is a different failure
    // and keeps no method marks from this route.
    expect(check('0.75', '3/4', 'fraction').simplestIssue).toBeUndefined()
  })
  it('accepts the simplified ratio cleanly (no reminder)', () => {
    const r = check('2:3', '2:3', 'ratio')
    expect(r.correct).toBe(true)
    expect(r.message).toBe('Correct!')
  })
})

describe('coordinate', () => {
  it('matches identical coordinates', () => {
    expect(check('(2,1)', '(2,1)', 'coordinate').correct).toBe(true)
  })
  it('accepts missing brackets', () => {
    expect(check('2,1', '(2,1)', 'coordinate').correct).toBe(true)
  })
  it('ignores spaces', () => {
    expect(check('(2, 1)', '(2,1)', 'coordinate').correct).toBe(true)
  })
  it('accepts x=,y= labels', () => {
    expect(check('x=2, y=1', '(2,1)', 'coordinate').correct).toBe(true)
  })
  it('is order-sensitive: (1,2) ≠ (2,1)', () => {
    expect(check('(1,2)', '(2,1)', 'coordinate').correct).toBe(false)
  })
  it('accepts negative and fractional components', () => {
    expect(check('(-3,1/2)', '(-3,0.5)', 'coordinate').correct).toBe(true)
  })

  // A bare scalar is never the correct coordinate, but CAN be trapped so a
  // student who gives just the value gets targeted feedback.
  it('a lone value is not the coordinate answer', () => {
    expect(check('21', '(0,21)', 'coordinate').correct).toBe(false)
  })
  it('fires a bare-scalar trap when the student gives just the value', () => {
    const r = check('21', '(0,21)', 'coordinate', 0, [{ answer: '21', response: 'That is the y-value.' }])
    expect(r.correct).toBe(false)
    expect(r.trap).not.toBeNull()
    expect(r.message).toBe('That is the y-value.')
  })
  it('a bare-scalar trap does NOT fire on a coordinate answer', () => {
    // Student gave a full (wrong) coordinate — the bare trap must not match it.
    const r = check('(3,0)', '(0,21)', 'coordinate', 0, [{ answer: '21', response: 'value only' }])
    expect(r.trap).toBeNull()
  })
  it('the correct coordinate never triggers a bare-scalar trap', () => {
    const r = check('(0,21)', '(0,21)', 'coordinate', 0, [{ answer: '21', response: 'value only' }])
    expect(r.correct).toBe(true)
    expect(r.trap).toBeNull()
  })
  it('still matches a coordinate-shaped trap (e.g. axes swapped)', () => {
    const r = check('(21,0)', '(0,21)', 'coordinate', 0, [{ answer: '(21,0)', response: 'axes swapped' }])
    expect(r.message).toBe('axes swapped')
  })
})

describe('implied multiplication / π / surds', () => {
  it('accepts 135*π for 135π', () => {
    expect(check('135*π', '135π', 'exact').correct).toBe(true)
  })
  it('accepts 135 π (spaces) for 135π', () => {
    expect(check('135 π', '135π', 'exact').correct).toBe(true)
  })
  it('accepts 3*√2 for 3√2', () => {
    expect(check('3*√2', '3√2', 'exact').correct).toBe(true)
  })
  it('accepts √(2) for √2', () => {
    expect(check('√(2)', '√2', 'exact').correct).toBe(true)
  })
  it('keeps numeric products splittable (5*3*2^2 = 2^2*3*5)', () => {
    expect(check('5*3*2^2', '2^2*3*5', 'expression').correct).toBe(true)
  })
})

describe('pi word form ("pi" → π)', () => {
  it('accepts standalone "pi" for π', () => {
    expect(check('pi', 'π', 'exact').correct).toBe(true)
  })
  it('accepts "pi" glued to a number — the π keypad button produces "36pi"', () => {
    expect(check('36pi', '36π', 'exact').correct).toBe(true)
  })
  it('accepts "2pi" for 2π', () => {
    expect(check('2pi', '2π', 'exact').correct).toBe(true)
  })
  it('accepts "pi" next to an operator (2*pi = 2π)', () => {
    expect(check('2*pi', '2π', 'exact').correct).toBe(true)
  })
  it('accepts uppercase "PI"', () => {
    expect(check('36PI', '36π', 'exact').correct).toBe(true)
  })
  it('does not convert "pi" embedded in a word (set answer "pink")', () => {
    // "pink" must survive untouched — would mismatch "πnk" if over-eager.
    expect(check('pink', 'pink', 'set').correct).toBe(true)
    expect(check('pink', 'πnk', 'exact').correct).toBe(false)
  })
  it('accepts "pi" glued straight onto a unit — "9picm^2" for "9π cm²"', () => {
    // Exactly what the π keypad button produces: 9 → "pi" → "cm^2".
    expect(check('9picm^2', '9π cm²', 'exact').correct).toBe(true)
  })
  it('accepts "9pi cm^2" (spaced) for "9π cm²"', () => {
    expect(check('9pi cm^2', '9π cm²', 'exact').correct).toBe(true)
  })
})

describe('h for hours', () => {
  // Section 2 of the compound units investigation checks with "How long does
  // the journey take?", answer "{{a}} hours". A student who wrote "3 h" was
  // told to "always write the units" and lost the units mark.
  it('accepts "3 h" and "3h" for 3 hours, with no units reminder', () => {
    for (const s of ['3 h', '3h', '1.5 h']) {
      const r = check(s, s.startsWith('1.5') ? '1.5 hours' : '3 hours', 'numeric', 0)
      expect(r.correct, s).toBe(true)
      expect(r.unitsIssue, s).toBeUndefined()
      expect(r.message, s).toBe('Correct!')
    }
  })
  it('still marks a wrong number of hours wrong', () => {
    expect(check('2 h', '3 hours', 'numeric', 0).correct).toBe(false)
  })
  it('still says when h is the wrong unit', () => {
    expect(check('3 h', '3 minutes', 'numeric', 0).unitsIssue).toBe('wrong')
  })
  it('leaves km/h alone', () => {
    const r = check('50 km/h', '50 km/h', 'numeric', 0)
    expect(r.correct).toBe(true)
    expect(r.unitsIssue).toBeUndefined()
  })
})

describe('units handling (exact / expression)', () => {
  it('accepts a unit-less exact answer with correct units added (36π cm² for 36π)', () => {
    const r = check('36π cm²', '36π', 'exact')
    expect(r.correct).toBe(true)
    // Adding units where none were required needs no reminder.
    expect(r.message).toBe('Correct!')
  })
  it('accepts the bare value when the answer carries units, with a reminder (36π for 36π cm²)', () => {
    const r = check('36π', '36π cm²', 'exact')
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/units/i)
  })
  it('still accepts an exact match that includes the same units', () => {
    expect(check('36π cm²', '36π cm²', 'exact').correct).toBe(true)
  })
  it('triggers a trap written without units when the student adds units', () => {
    const r = check('12π cm²', '36π', 'exact', null, [
      { answer: '12π', response: 'That is the circumference.' },
    ])
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('That is the circumference.')
  })
  it('does not falsely accept a genuinely wrong value because of units', () => {
    expect(check('40π cm²', '36π', 'exact').correct).toBe(false)
  })
})

describe('rounding feedback (numeric, Bucket B)', () => {
  it('rejects a one-place-out answer with a rounding hint', () => {
    const r = check('157.07', '157.08', 'numeric', 0)
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/rounded/i)
  })
  it('also catches one-place-out on the high side', () => {
    expect(check('157.09', '157.08', 'numeric', 0).correct).toBe(false)
  })
  it('accepts the full unrounded value with a "round to N dp" reminder', () => {
    const r = check('157.0796', '157.08', 'numeric', 0)
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/2 decimal places/i)
  })
  it('uses singular "place" for 1 dp', () => {
    const r = check('3.14159', '3.1', 'numeric', 0)
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/1 decimal place\b/)
  })
  it('does not fire on integer answers', () => {
    const r = check('41', '42', 'numeric', 0)
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/rounded/i)
    expect(r.message).toMatch(/correct answer is 42/i)
  })
  it('stays inert on an irrational/over-precise canonical (dp > 4)', () => {
    // A near-miss against a 6-dp canonical is just wrong, no rounding hint.
    const r = check('3.141500', '3.141593', 'numeric', 0)
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/rounded/i)
  })
  it('a genuine miss bigger than one place is plain wrong', () => {
    const r = check('150.00', '157.08', 'numeric', 0)
    expect(r.message).not.toMatch(/rounded/i)
  })
  it('never overrides a within-tolerance answer', () => {
    expect(check('157.07', '157.08', 'numeric', 0.5).correct).toBe(true) // tol covers it
  })
  it('an authored trap still wins over the rounding hint', () => {
    const r = check('157.07', '157.08', 'numeric', 0, [{ answer: '157.07', response: 'You truncated.' }])
    expect(r.trap?.response).toBe('You truncated.')
  })
  // Every way a minus reaches the box: typed, pasted, autocorrected, spaced, raised.
  const MINUSES = ['-', '−', '–', '⁻', '- ', '− ', '– ', '-£', '–£']
  it('never drops a minus sign to make an unrounded answer right', () => {
    for (const m of MINUSES) {
      const r = check(`${m}3.456`, '3.46', 'numeric', 0)
      expect(r.correct, m).toBe(false)
      expect(r.message, m).toBe(check('-3.456', '3.46', 'numeric', 0).message)
      expect(r.message, m).not.toMatch(/round/i)
    }
    expect(check('3.456', '-3.46', 'numeric', 0).correct).toBe(false)
  })
  it('gives a negative answer its rounding feedback, whichever minus is typed', () => {
    for (const m of MINUSES) for (const correct of ['-3.46', '−3.46', '–3.46 cm']) {
      const full = check(`${m}3.456`, correct, 'numeric', 0)
      expect(full.correct, m).toBe(true)
      expect(full.message, m).toMatch(/2 decimal places/i)
      const out = check(`${m}3.45`, correct, 'numeric', 0)
      expect(out.correct, m).toBe(false)
      expect(out.message, m).toBe(check('-3.45', '-3.46', 'numeric', 0).message)
      expect(out.message, m).toMatch(/rounded/i)
    }
  })
  it('rounds a negative half away from zero, like its positive twin', () => {
    for (const [full, rounded, dp] of [['3.25', '3.3', 1], ['2.125', '2.13', 2], ['0.5625', '0.563', 3]] as const) {
      for (const sign of ['', '-']) {
        const r = check(sign + full, sign + rounded, 'numeric', 0)
        expect(r.correct, sign + full).toBe(true)
        expect(r.message, sign + full).toContain(`${dp} decimal place`)
      }
    }
    // The towards-zero value is the one rounded the wrong way.
    for (const sign of ['', '-']) {
      const r = check(`${sign}3.25`, `${sign}3.2`, 'numeric', 0)
      expect(r.correct, sign).toBe(false)
      expect(r.message, sign).toMatch(/one out in the last decimal place/i)
    }
  })
  it('judges a negative answer as it judges the same answer without the minus signs', () => {
    // Every student value to 2 dp around a few 1 dp answers, halves included.
    const differ: string[] = []
    let accepted = 0, onePlaceOut = 0
    for (const correct of ['0.1', '0.3', '3.2', '3.3', '12.5']) {
      const centre = Math.round(Number(correct) * 100)
      for (let h = Math.max(1, centre - 25); h <= centre + 25; h++) {
        const student = (h / 100).toFixed(2)
        const pos = check(student, correct, 'numeric', 0)
        const neg = check(`-${student}`, `-${correct}`, 'numeric', 0)
        if (pos.correct && /round/i.test(pos.message)) accepted++
        if (/one out in the last decimal place/i.test(pos.message)) onePlaceOut++
        if (neg.correct !== pos.correct || neg.message.replace(`-${correct}`, correct) !== pos.message) {
          differ.push(`${student} for ${correct}: ${pos.message} | negative: ${neg.message}`)
        }
      }
    }
    expect(differ).toEqual([])
    // The sweep reached both verdicts, so agreeing means something.
    expect(accepted).toBeGreaterThan(0)
    expect(onePlaceOut).toBeGreaterThan(0)
  })
  // What the student is told about a value that missed: it needs rounding (and is
  // accepted), it was rounded the wrong way, or neither.
  const verdict = (student: string, correct: string) => {
    const r = check(student, correct, 'numeric', 0)
    if (/one out in the last decimal place/i.test(r.message)) return r.correct ? 'contradiction' : 'one out'
    if (/round/i.test(r.message)) return r.correct ? 'round it' : 'contradiction'
    return r.correct ? 'right' : 'wrong'
  }
  const bothSigns = (cases: readonly (readonly [string, string, string])[]) => {
    for (const [student, correct, want] of cases) for (const sign of ['', '-']) {
      expect(verdict(sign + student, sign + correct), `${sign}${student} for ${sign}${correct}`).toBe(want)
    }
  }
  it('keeps a half that floating point loses', () => {
    // Each of these, times its power of ten, comes to just UNDER the half in a float.
    const lost = [
      ['1.005', '1.01', '1.00'], ['4.015', '4.02', '4.01'],
      ['0.5005', '0.501', '0.500'], ['8.0345', '8.035', '8.034'],
      ['0.00145', '0.0015', '0.0014'], ['0.01045', '0.0105', '0.0104'],
    ] as const
    for (const [half, up] of lost) {
      const factor = 10 ** (up.length - 2)
      expect(Math.round(Number(half) * factor), half).toBeLessThan(Math.round(Number(up) * factor))
    }
    // To 1 dp the float happens to land right, and has to keep doing so.
    bothSigns([['1.45', '1.5', 'round it'], ['1.45', '1.4', 'one out'], ['8.95', '9.0', 'round it']])
    bothSigns(lost.flatMap(([half, up, down]) => [[half, up, 'round it'], [half, down, 'one out']] as const))
  })
  it('still rounds down a value just under a half, however close', () => {
    bothSigns([
      ['1.00499999', '1.00', 'round it'], ['1.00499999', '1.01', 'one out'],
      ['1.00500001', '1.01', 'round it'], ['1.00500001', '1.00', 'one out'],
      ['3.2499999', '3.2', 'round it'], ['3.2500001', '3.3', 'round it'],
      ['1.000499999', '1.000', 'round it'], ['1.0000499999', '1.0000', 'round it'],
      // Closer than a float can tell apart: this one parses to the same number as 1.005.
      ['1.00499999999999999999', '1.00', 'round it'], ['1.00499999999999999999', '1.01', 'one out'],
    ])
  })
  it('keeps the half in a fraction, a mixed number, a unit and a thousands comma', () => {
    bothSigns([
      ['201/200', '1.01', 'round it'], ['201/200', '1.00', 'one out'],
      ['2.01/2', '1.01', 'round it'], ['1 1/200', '1.01', 'round it'], ['1 1/200', '1.00', 'one out'],
      ['200/199', '1.01', 'round it'], ['2/3', '0.67', 'round it'], ['2/3', '0.66', 'one out'],
      ['1.005 cm', '1.01 cm', 'round it'], ['1,001.005', '1001.01', 'round it'],
    ])
    expect(verdict('-201/-200', '1.01')).toBe('round it')
    expect(verdict('201/-200', '-1.01')).toBe('round it')
    expect(verdict('201/200', '-1.01')).toBe('wrong')
  })
  it('agrees with integer arithmetic on every 3 dp value up to 20, to 2 dp', () => {
    // The thousandths are whole numbers, so the right answer needs no float at all.
    const wrong: string[] = []
    const text = (units: number, dp: number) =>
      `${Math.floor(units / 10 ** dp)}.${String(units % 10 ** dp).padStart(dp, '0')}`
    let halves = 0
    for (let thousandths = 11; thousandths < 20000; thousandths++) {
      const last = thousandths % 10
      if (last === 0) continue // already 2 dp, so there is nothing to round
      if (last === 5) halves++
      const down = (thousandths - last) / 10
      const [near, far] = last >= 5 ? [down + 1, down] : [down, down + 1]
      const student = text(thousandths, 3)
      // Every half in both signs; the rest take the signs in turn.
      for (const sign of last === 5 ? ['', '-'] : [thousandths % 2 ? '' : '-']) {
        for (const [units, want] of [[near, 'round it'], [far, 'one out']] as const) {
          const got = verdict(sign + student, sign + text(units, 2))
          if (got !== want) wrong.push(`${sign}${student} for ${sign}${text(units, 2)}: ${got}`)
        }
      }
    }
    expect(halves).toBe(1999)
    expect(wrong).toEqual([])
  })
  it('refuses the unrounded negative where rounding is the skill, whichever minus is typed', () => {
    for (const m of MINUSES) {
      const r = checkAnswer(`${m}3.456`, '-3.46', 'numeric', 0, [], true, undefined, null, null,
        { rounded: true, assessed: true })
      expect(r.correct, m).toBe(false)
      expect(r.trap?.misconception, m).toBe('answer_not_in_requested_form')
    }
  })
  it('reads a number with its unit, and not a range as its first number', () => {
    expect(check('3.456 cm', '3.46 cm', 'numeric', 0).message).toMatch(/2 decimal places/i)
    expect(check('157.0796 cm²', '157.08 cm²', 'numeric', 0).message).toMatch(/2 decimal places/i)
    for (const s of ['3.456-4', '3.456–4', '3.456 − 4']) {
      // Was marked right for 3.46, with a reminder to round (until 2026-12-28).
      expect(check(s, '3.46', 'numeric', 0).correct, s).toBe(false)
    }
  })
  it('reads the same number the verdict does: a mixed number, and a space for thousands', () => {
    // 7/3 already got the reminder; 2 1/3 was read as 2.
    expect(check('2 1/3', '2.33', 'numeric', 0).message).toBe(check('7/3', '2.33', 'numeric', 0).message)
    expect(check('1 234.567', '1234.57', 'numeric', 0).message)
      .toBe(check('1,234.567', '1234.57', 'numeric', 0).message)
  })
})

describe('inequality equivalence', () => {
  it('matches identical inequalities', () => {
    expect(check('x≤-3/5', 'x≤-3/5', 'expression').correct).toBe(true)
  })
  it('accepts flipped direction with swapped operands', () => {
    expect(check('-3/5≥x', 'x≤-3/5', 'expression').correct).toBe(true)
  })
  it('accepts a decimal-equivalent bound (-0.6 = -3/5)', () => {
    expect(check('x≤-0.6', 'x≤-3/5', 'expression').correct).toBe(true)
  })
  it('respects strictness (< is not ≤)', () => {
    expect(check('x<-3/5', 'x≤-3/5', 'expression').correct).toBe(false)
  })
  it('respects the variable side / direction', () => {
    expect(check('x≥-3/5', 'x≤-3/5', 'expression').correct).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Standard form is authored with '×' (U+00D7), but no keyboard offers it, so
// students type the letter 'x' — and three published standard_form questions
// were marking that wrong.
describe('standard form typed with the letter x', () => {
  const sf = '4.15 × 10<sup>5</sup>'

  it('accepts x, X and × alike', () => {
    for (const s of ['4.15 × 10^5', '4.15 x 10^5', '4.15X10^5', '4.15*10^5', '4.15 × 10⁵']) {
      expect(check(s, sf, 'exact').correct, s).toBe(true)
    }
  })
  it('still rejects a different value, however it is typed', () => {
    expect(check('4.16 x 10^5', sf, 'exact').correct).toBe(false)
    expect(check('4.15 x 10^6', sf, 'exact').correct).toBe(false)
  })
  it('leaves algebraic x alone', () => {
    // The rule needs a digit before the x AND "10^" straight after it, so no
    // ordinary algebra can match: none of these gains a multiplication sign.
    for (const s of ['2x', '2x+1', '3x-4', '4x^2', 'x^2+2x+1', 'x10^5', '5x2']) {
      expect(normalise(s), `${s} should keep its x`).not.toContain('*')
    }
    expect(check('1+2x', '2x+1', 'expression').correct).toBe(true)
    expect(check('x^2+2x+1', 'x^2+2x+1', 'expression').correct).toBe(true)
    expect(check('2x+1', '2x+1', 'expression').correct).toBe(true)
  })
})

// Same VALUE, mantissa outside 1–10. There are endlessly many such forms, so
// they cannot each be an authored trap — the grader names the problem instead.
describe('standard form with a non-normalised mantissa', () => {
  const sf = '4.69 × 10<sup>6</sup>'

  it('is still wrong, but says why, for a mantissa that is too small', () => {
    const r = check('0.469*10^7', sf, 'exact')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/right value/i)
    expect(r.message).toMatch(/between 1 and 10/i)
    expect(r.message).toMatch(/right/i) // move the point right
  })
  it('handles every shift, either direction', () => {
    for (const s of ['0.469 x 10^7', '0.0469 x 10^8', '46.9 x 10^5', '469 x 10^4', '4690 x 10^3']) {
      const r = check(s, sf, 'exact')
      expect(r.correct, s).toBe(false)
      expect(r.message, s).toMatch(/between 1 and 10/i)
    }
  })
  it('tells the student which way to move the point', () => {
    expect(check('0.469 x 10^7', sf, 'exact').message).toMatch(/to the <strong>right<\/strong>/)
    expect(check('469 x 10^4', sf, 'exact').message).toMatch(/to the <strong>left<\/strong>/)
  })
  it('leaves an authored trap for a particular shift in charge', () => {
    const traps = [{ answer: '46.9 × 10<sup>5</sup>', response: 'Question-specific wording.' }]
    const r = checkAnswer('46.9 x 10^5', sf, 'exact', null, traps, false)
    expect(r.trap?.response).toBe('Question-specific wording.')
  })
  it('does NOT claim the value is right when it is not', () => {
    // Wrong value AND non-normalised — must fall through to the generic miss.
    const r = check('51.2 x 10^5', sf, 'exact')
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/right value/i)
  })
  it('does not fire for a plain number or a correct answer', () => {
    expect(check('4690000', sf, 'exact').message).not.toMatch(/between 1 and 10/i)
    expect(check('4.69 x 10^6', sf, 'exact').correct).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// One number in standard form has many typings. Each of these was marked wrong
// for a right answer until 2026-12-22, because 'exact' compared strings.
describe('standard form: other ways of typing the same answer', () => {
  const small = '3.7 × 10<sup>-5</sup>'
  const big = '6.3 × 10<sup>5</sup>'
  const accepts = (sf: string, typed: string[]) => {
    for (const s of typed) {
      for (const simplest of [true, false]) {
        const r = checkAnswer(s, sf, 'exact', null, [], simplest)
        expect(r.correct, `${s} for ${sf}`).toBe(true)
        expect(r.message, s).toBe('Correct!')
      }
    }
  }
  const rejects = (sf: string, typed: string[]) => {
    for (const s of typed) expect(check(s, sf, 'exact').correct, `${s} for ${sf}`).toBe(false)
  }

  it('accepts brackets round the power', () => {
    accepts(small, ['3.7 x 10^(-5)', '3.7 × 10^( -5 )', '3.7*10^{-5}', '3.7 x 10<sup>(-5)</sup>'])
    accepts(big, ['6.3 x 10^(5)', '6.3 x 10^{5}'])
    rejects(big, ['6.3 x 10^(5', '6.3 x 10^5)', '6.3 x 10^(4)', '6.3 x 10^(-5)'])
  })
  it('accepts raised characters for a negative or two-digit power', () => {
    accepts(small, ['3.7 × 10⁻⁵', '3.7 x 10⁻⁵'])
    accepts('5.4 × 10<sup>10</sup>', ['5.4 × 10¹⁰', '5.4x10¹⁰', '5.4 x 10^10'])
    accepts('1.03 × 10<sup>−12</sup>', ['1.03 × 10⁻¹²', '1.03 x 10^-12'])
    // Either side may carry them: an answer can be authored this way too.
    accepts('3.7 × 10⁻⁵', ['3.7 x 10^-5', '3.7 × 10⁻⁵'])
    rejects('5.4 × 10<sup>10</sup>', ['5.4 × 10¹¹', '5.4 × 10¹', '5.4 × 10⁻¹⁰'])
  })
  it('accepts zeros on the end of the first number', () => {
    accepts('4 × 10<sup>-3</sup>', ['4.0 x 10^-3', '4.00 × 10⁻³', '4 x 10^-3'])
    accepts(big, ['6.30 x 10^5', '06.3 x 10^5'])
    accepts('4.0 × 10<sup>-3</sup>', ['4 x 10^-3'])
  })
  it('accepts an en dash for the minus, and a full stop at the end', () => {
    accepts(small, ['3.7 x 10^–5', '3.7 x 10^(–5)', '3.7 x 10^-5.', '3.70 x 10⁻⁵.'])
    accepts('-3.7 × 10<sup>5</sup>', ['–3.7 x 10^5', '−3.7 × 10⁵'])
    accepts(big, ['6.3 x 10^5.'])
  })
  it('compares the first number exactly', () => {
    rejects(small, ['3.70000000000000000001 x 10^-5', '3.69999999999999999999 x 10^-5', '3.71 x 10^-5'])
    rejects(big, ['63 x 10^5', '6.03 x 10^5', '-6.3 x 10^5'])
  })

  // "6.3x105" is 6.3 × 105, so it stays wrong — but the maths may be perfect.
  it('stays wrong with no caret, and asks "Did you mean"', () => {
    for (const [sf, typed] of [
      [big, ['6.3x105', '6.3 x 105', '6.3X105', '6.3 × 105', '6.30 x 105']],
      [small, ['3.7 x 10-5', '3.7x10-5', '3.7 × 10-5', '3.7 x 10–5', '3.7 x 10(-5)']],
      ['5.4 × 10<sup>10</sup>', ['5.4x1010']],
    ] as const) {
      for (const s of typed) {
        const r = check(s, sf, 'exact')
        expect(r.correct, s).toBe(false)
        expect(r.message, s).toContain(`Did you mean ${sf}?`)
        expect(r.message, s).toContain(`“${s}”`)
      }
    }
  })
  it('does not ask "Did you mean" about a different number', () => {
    for (const s of ['6.3x104', '6.4x105', '63x104', '6.3 x 10-5', '6.3 x 1005', '661.5']) {
      const r = check(s, big, 'exact')
      expect(r.correct, s).toBe(false)
      expect(r.message, s).toBe(`Not quite. The correct answer is ${big}.`)
    }
  })

  it('keeps the message for a right value not in standard form, however it is typed', () => {
    for (const s of ['63 x 10^4', '63 x 10^(4)', '63 × 10⁴', '63.0 x 10^4.']) {
      expect(check(s, big, 'exact'), s).toEqual({
        correct: false,
        trap: null,
        message: 'That is the right value, but it is not in <strong>standard form</strong>: the first number has to be '
          + 'between 1 and 10, and yours is 63.<br>Move the decimal point to the <strong>left</strong> and add to the '
          + `power to balance it — it should be <strong>${big}</strong>.`,
      })
    }
    const r = check('0.37 × 10⁻⁴', small, 'exact')
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/yours is 0\.37\..*to the <strong>right<\/strong>/)
  })
  it('never calls a wrong value the right one because both are tiny', () => {
    const r = check('45 x 10^-11', '3.7 × 10<sup>-10</sup>', 'exact')
    expect(r.message).toBe('Not quite. The correct answer is 3.7 × 10<sup>-10</sup>.')
    expect(check('37 x 10^-11', '3.7 × 10<sup>-10</sup>', 'exact').message).toMatch(/right value/)
  })
  it('keeps an ordinary number wrong, both ways round', () => {
    for (const s of ['630000', '630,000', '630 000']) {
      const r = check(s, big, 'exact')
      expect(r.correct, s).toBe(false)
      expect(r.message, s).toBe(`Not quite. The correct answer is ${big}.`)
    }
    rejects('0.000037', ['3.7 x 10^-5', '3.7 × 10⁻⁵'])
  })

  it('matches an authored trap in the same typings, ahead of any built-in message', () => {
    const traps = [
      { answer: '63 × 10<sup>4</sup>', response: 'shift' },
      { answer: '4 × 10<sup>−5</sup>', response: 'sign' },
      { answer: '630000', response: 'ordinary' },
    ]
    for (const [s, response] of [
      ['63 x 10^4', 'shift'], ['63 x 10^(4)', 'shift'], ['63.0 × 10⁴', 'shift'], ['63 x 10^4.', 'shift'],
      ['4 x 10^(-5)', 'sign'], ['4.0 × 10⁻⁵', 'sign'], ['4 x 10^–5', 'sign'],
      ['630000', 'ordinary'],
    ]) {
      const r = checkAnswer(s, big, 'exact', null, traps, true)
      expect(r.correct, s).toBe(false)
      expect(r.trap?.response, s).toBe(response)
      expect(r.message, s).toBe(response)
    }
    // Another shift of the same value is not that trap: it gets the built-in message.
    expect(checkAnswer('0.63 x 10^6', big, 'exact', null, traps, true).message).toMatch(/between 1 and 10/)
  })

  it('leaves algebraic powers alone', () => {
    expect(normalise('x²')).toBe('x^2')
    expect(normalise('x<sup>10</sup>')).toBe('x^10')
    expect(normalise('6.3x105')).toBe('6.3x105')
    expect(check('x²+3', 'x^2+3', 'expression').correct).toBe(true)
    expect(check('x²', 'x<sup>2</sup>', 'exact').correct).toBe(true)
    expect(check('x¹⁰', 'x¹⁰', 'exact').correct).toBe(true)
    expect(check('x^10', 'x<sup>10</sup>', 'exact').correct).toBe(true)
    expect(check('x^9', 'x<sup>10</sup>', 'exact').correct).toBe(false)
    // An algebraic x before a 10 is not a times sign in an algebra answer.
    expect(check('3x+10', '3x+10', 'expression').correct).toBe(true)
    expect(check('2x10', '2x^10', 'exact').message).toContain('Did you mean')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Two typings normalise() took apart until 2026-12-22, for every answer type:
// a power of more than one raised character, and an en dash for a minus.
describe('normalise: a run of raised characters is one power', () => {
  it('reads the run as <sup> is read', () => {
    for (const [raised, tagged, out] of [
      ['x¹⁰', 'x<sup>10</sup>', 'x^10'],
      ['x⁻³', 'x<sup>-3</sup>', 'x^-3'],
      ['x⁻¹²', 'x<sup>−12</sup>', 'x^-12'],
      ['2¹⁰×3⁵', '2<sup>10</sup>×3<sup>5</sup>', '2^10*3^5'],
    ]) {
      expect(normalise(raised), raised).toBe(out)
      expect(normalise(tagged), tagged).toBe(out)
    }
  })
  it('accepts it, whichever side carries it', () => {
    for (const type of ['expression', 'exact'] as const) {
      expect(check('x¹⁰', 'x<sup>10</sup>', type).correct, type).toBe(true)
      expect(check('x⁻³', 'x<sup>-3</sup>', type).correct, type).toBe(true)
      expect(check('x^-3', 'x⁻³', type).correct, type).toBe(true)
    }
    expect(check('x⁻³ + 2x¹⁰', '2x<sup>10</sup> + x<sup>-3</sup>', 'expression').correct).toBe(true)
  })
  it('keeps a different power wrong', () => {
    for (const s of ['x¹', 'x¹¹', 'x⁻¹⁰', 'x⁰', 'x10', '10x']) {
      expect(check(s, 'x<sup>10</sup>', 'expression').correct, s).toBe(false)
    }
    for (const s of ['x³', 'x-3', 'x – 3', '-x³']) {
      expect(check(s, 'x<sup>-3</sup>', 'expression').correct, s).toBe(false)
    }
  })
  it('gives a trap its own words in this typing', () => {
    const r = check('x¹¹', 'x^5', 'exact', null, [{ answer: 'x<sup>11</sup>', response: 'added' }])
    expect(r.message).toBe('added')
  })
  it('leaves single raised characters as they were: units, derivatives, surds, fractions', () => {
    for (const [typed, out] of [
      ['5 cm²', '5cm^2'], ['5 g/cm³', '5g/cm^3'], ['d²y/dx²', 'd^2y/dx^2'], ['x²y³', 'x^2y^3'],
      ['(x + 5)² + 7', '(x+5)^2+7'], ['√2²', '√2^2'], ['x¹/²', 'x^1/^2'],
    ]) expect(normalise(typed), typed).toBe(out)
    expect(check('36π cm²', '36π', 'exact').correct).toBe(true)
    expect(check('d²y/dx² = 24x¹⁰', '24x^10', 'expression').correct).toBe(true)
  })
  it('reads a raised minus with no raised digit as a minus sign', () => {
    expect(normalise('⁻3')).toBe('-3')
  })
})

describe('normalise: an en dash is a minus', () => {
  it('accepts it in every type that goes through normalise', () => {
    for (const [typed, correct, type] of [
      ['–3', '-3', 'numeric'],
      ['–23.3', '-23.3', 'numeric'],
      ['–1/9', '-1/9', 'fraction'],
      ['(–6, 432)', '(-6, 432)', 'coordinate'],
      ['x – 3', 'x − 3', 'expression'],
      ['x > –3', 'x > -3', 'expression'],
      ['(x – 5)² + 9', '(x − 5)² + 9', 'exact'],
      ['x<sup>–3</sup>', 'x^-3', 'exact'],
    ] as const) expect(check(typed, correct, type, 0).correct, typed).toBe(true)
  })
  it('no longer drops the sign, which marked –12 right for 12', () => {
    expect(check('–12', '12', 'numeric', 0).correct).toBe(false)
    expect(check('12', '-12', 'numeric', 0).correct).toBe(false)
    expect(check('–12', '12', 'numeric', 0, [{ answer: '-12', response: 'sign' }]).message).toBe('sign')
  })
  it('keeps a range a range, in either dash', () => {
    for (const s of ['10–20', '10-20', '10 – 20']) {
      expect(check(s, '10–20', 'exact').correct, s).toBe(true)
      expect(check(s, '10 - 20', 'exact').correct, s).toBe(true)
    }
    expect(check('10–20', '20–30', 'exact').correct).toBe(false)
    expect(check('10–20', '-10', 'exact').correct).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// FRACTION-SHAPED EXPRESSIONS
//
// `sortedTerms` splits on +/- at bracket depth 0, so when the whole answer is a
// single fraction it sees exactly one term and no reordering is ever tried.
// Correct rearrangements were marked wrong. Found on question
// 61956a8d (rearranging_formulae, "({{a}}+{{b}}*y)/(y-1)").
// ─────────────────────────────────────────────────────────────────────────────
describe('expression: fractions', () => {
  const CANON = '(4+3*y)/(y-1)'

  it('accepts the canonical form', () => {
    expect(check('(4+3y)/(y-1)', CANON, 'expression').correct).toBe(true)
  })

  it('accepts the numerator written in the other order', () => {
    // At least as natural a way to write it, and previously marked wrong.
    expect(check('(3y+4)/(y-1)', CANON, 'expression').correct).toBe(true)
  })

  it('accepts both parts negated together', () => {
    // (-p)/(-q) === p/q is an identity, not a heuristic.
    expect(check('(-4-3y)/(1-y)', CANON, 'expression').correct).toBe(true)
    expect(check('(-3y-4)/(1-y)', CANON, 'expression').correct).toBe(true)
  })

  it('ignores brackets that wrap a whole part', () => {
    expect(check('7/(y-1)', '(7)/(y-1)', 'expression').correct).toBe(true)
    expect(check('(7)/(y-1)', '7/(y-1)', 'expression').correct).toBe(true)
  })

  it('rejects a fraction that is genuinely different', () => {
    expect(check('(4+3y)/(y+1)', CANON, 'expression').correct).toBe(false)  // denominator
    expect(check('(4-3y)/(y-1)', CANON, 'expression').correct).toBe(false)  // sign of a term
    expect(check('(3+4y)/(y-1)', CANON, 'expression').correct).toBe(false)  // coefficients swapped
  })

  it('rejects negating only one part', () => {
    // -p/q is not p/q. Only negating BOTH is value-preserving.
    expect(check('(-4-3y)/(y-1)', CANON, 'expression').correct).toBe(false)
    expect(check('(4+3y)/(1-y)', CANON, 'expression').correct).toBe(false)
  })

  it('does not treat a different number of parts as equal', () => {
    expect(check('4+3y', CANON, 'expression').correct).toBe(false)
    expect(check('4/3/y', CANON, 'expression').correct).toBe(false)
  })

  // "9/y-3" is 9/y − 3. The comparison drops the brackets round each part, so
  // it used to read the same as 9/(y-3) and was marked right (02e5f64c).
  // `requireSimplest` is tried both ways: it sets how strict the algebraic step
  // is about form, and neither setting may let these through.
  it.each([
    ['9/y-3', '9/(y-3)'],
    ['9/y+3', '9/(y+3)'],
    ['y-3/9', '(y-3)/9'],
    ['3+y/9', '(y+3)/9'],
    ['3y+4/y-1', CANON],
    ['(3y+4)/y-1', CANON],
    ['3y+4/(y-1)', CANON],
    ['-4-3y/1-y', CANON],
    ['x=9/y-3', '9/(y-3)'],
    ['3±√5/2', '(3±√5)/2'],
  ])('does not read %s as %s, or the other way round', (loose, bracketed) => {
    for (const simplest of [true, false]) {
      expect(checkAnswer(loose, bracketed, 'expression', null, [], simplest).correct).toBe(false)
      expect(checkAnswer(bracketed, loose, 'expression', null, [], simplest).correct).toBe(false)
    }
  })

  it('does not swap terms across the / of an unbracketed sum', () => {
    expect(check('9+3/y', '3+9/y', 'expression').correct).toBe(false)
  })

  it('gives the missing-bracket trap its feedback', () => {
    const r = check('9/y-3', '9/(y-3)', 'expression', null, [{ answer: '9/y-3', response: 'Bracket the denominator.' }])
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('Bracket the denominator.')
  })

  it.each([
    // The same loose part on both sides: the fraction beside it still reorders.
    ['9/y-3', '9/y-3'],
    ['-3+9/y', '9/y-3'],
    ['(3y+4)/(y-1)+2', '(4+3y)/(y-1)+2'],
    ['2+(4+3y)/(y-1)', '(4+3y)/(y-1)+2'],
    // A sign that does not join two terms is not a sum.
    ['(-7)/(y-1)', '-7/(y-1)'],
    ['(1-y)/(-7)', '(1-y)/-7'],
    ['(5)/x^-3', '5/x^-3'],
  ])('still accepts %s for %s', (typed, answer) => {
    for (const simplest of [true, false]) {
      expect(checkAnswer(typed, answer, 'expression', null, [], simplest).correct).toBe(true)
    }
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// A COEFFICIENT OF 1 WRITTEN EXPLICITLY
//
// A template like "({{a}}+{{b}}*y)" renders "1*y" whenever b lands on 1. No
// student writes that, so the canonical answer was unmatchable at those values.
// ─────────────────────────────────────────────────────────────────────────────
describe('expression: explicit coefficient of 1', () => {
  it('treats 1*y as y', () => {
    expect(normalise('(2+1*y)/(y-1)')).toBe('(2+y)/(y-1)')
    expect(check('(2+y)/(y-1)', '(2+1*y)/(y-1)', 'expression').correct).toBe(true)
    expect(check('(y+2)/(y-1)', '(2+1*y)/(y-1)', 'expression').correct).toBe(true)
  })

  it('leaves a multi-digit or decimal coefficient alone', () => {
    expect(normalise('11*y')).toBe('11y')
    expect(normalise('21*y')).toBe('21y')
    expect(normalise('0.1*y')).toBe('0.1y')
  })

  it('leaves an index of 1 in a prime factorisation alone', () => {
    // "2^1*x" must keep its exponent — stripping "1*" there would give "2^x".
    expect(normalise('2^1*x')).toBe('2^1x')
    expect(normalise('2^1*3')).toBe('2^1*3')
  })

  it('never touches a unit, because "1*cm" is not written', () => {
    expect(normalise('1cm')).toBe('1cm')
    expect(check('1cm', '1cm', 'exact').correct).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// "x =" IN FRONT OF AN EXPRESSION
//
// A common habit when the question says "make x the subject", and previously
// marked wrong. Stripped from BOTH sides so it works whichever side wrote it.
// ─────────────────────────────────────────────────────────────────────────────
describe('expression: leading "x ="', () => {
  const CANON = '(4+3*y)/(y-1)'

  it('accepts a subject the student added', () => {
    expect(check('x=(4+3y)/(y-1)', CANON, 'expression').correct).toBe(true)
    expect(check('x = (3y+4)/(y-1)', CANON, 'expression').correct).toBe(true)
  })

  it('accepts a bare expression when the canonical answer carries the subject', () => {
    expect(check('5', 'x=5', 'expression').correct).toBe(true)
    expect(check('x=5', 'x=5', 'expression').correct).toBe(true)
  })

  it('still distinguishes different subjects', () => {
    // Stripping blindly would accept "y=5" for "x=5".
    expect(check('y=5', 'x=5', 'expression').correct).toBe(false)
    expect(check('t=2a+1', 'x=2a+1', 'expression').correct).toBe(false)
  })

  it('leaves solution lists to sortedSolutions', () => {
    expect(check('x=-2andx=-3', 'x=-3andx=-2', 'expression').correct).toBe(true)
    expect(check('y=3,x=2', 'x=2,y=3', 'expression').correct).toBe(true)
  })

  it('does not strip anything from an inequality', () => {
    expect(check('x≤5', 'x≤5', 'expression').correct).toBe(true)
    expect(check('x≥5', 'x≤5', 'expression').correct).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// "dy/dx =" IN FRONT OF A DERIVATIVE
//
// The prompt on the calculus questions says "Find dy/dx", so writing it back
// is the natural answer — and it was marked wrong, while the single-letter
// "y =" was accepted. The prefix is notation, not part of the answer.
// ─────────────────────────────────────────────────────────────────────────────
describe('expression: leading derivative subject', () => {
  const CANON = '12x^2+10x-2'

  it('accepts a Leibniz subject the student added', () => {
    expect(check('dy/dx=12x^2+10x-2', CANON, 'expression').correct).toBe(true)
    expect(check('dy/dx = 10x + 12x^2 - 2', CANON, 'expression').correct).toBe(true)
    expect(check('d²y/dx² = 24x + 10', '24x+10', 'expression').correct).toBe(true)
  })

  it('accepts a bare expression when the canonical answer carries the subject', () => {
    expect(check('12x^2+10x-2', 'dy/dx=12x^2+10x-2', 'expression').correct).toBe(true)
    expect(check('dy/dx=12x^2+10x-2', 'dy/dx=12x^2+10x-2', 'expression').correct).toBe(true)
  })

  it('accepts the kinematics subjects a student would reach for', () => {
    // 'v' and 'a' already worked, being single letters; the Leibniz forms did not.
    expect(check('ds/dt = 3t^2 - 4', '3t^2-4', 'expression').correct).toBe(true)
    expect(check('dv/dt = 6t', '6t', 'expression').correct).toBe(true)
    expect(check('v = 3t^2 - 4', '3t^2-4', 'expression').correct).toBe(true)
  })

  it('accepts the Lagrange forms, either apostrophe', () => {
    expect(check("f'(x) = 12x^2 + 10x - 2", CANON, 'expression').correct).toBe(true)
    expect(check("f''(x) = 24x + 10", '24x+10', 'expression').correct).toBe(true)
    expect(check('f’(x) = 12x^2 + 10x - 2', CANON, 'expression').correct).toBe(true)
  })

  it('still distinguishes different derivative subjects', () => {
    // Stripping blindly would accept a rate of change of the wrong quantity.
    expect(check('ds/dt=6t', 'dv/dt=6t', 'expression').correct).toBe(false)
    expect(check('dy/dx=6t', 'ds/dt=6t', 'expression').correct).toBe(false)
  })

  it('leaves the single-letter behaviour exactly as it was', () => {
    expect(check('y=12x^2+10x-2', CANON, 'expression').correct).toBe(true)
    expect(check('y=5', 'x=5', 'expression').correct).toBe(false)
    expect(check('x=-2andx=-3', 'x=-3andx=-2', 'expression').correct).toBe(true)
  })

  it('still rejects a wrong derivative', () => {
    // Forgot to drop the power / differentiated the constant to itself.
    expect(check('dy/dx=4x^3+5x^2-2', CANON, 'expression').correct).toBe(false)
    expect(check('dy/dx=12x^2+10x', CANON, 'expression').correct).toBe(false)
    expect(check("f'(x)=12x^2+10x+2", CANON, 'expression').correct).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// A QUESTION THAT SAYS WHAT QUANTITY ITS ANSWER IS
//
// "Find an expression for the velocity" and the student writes
// "s = 6t² + 10t - 4". Measured on 89c77019 against the live grader: correct —
// and so are "ds/dt =", "dv/dt =" and "y =", because a prefix is stripped from
// one side when the other has none and these templates are bare expressions.
//
// Accepting them is RIGHT and is unchanged by any of this. But s is the
// displacement, so the student should be told. The declaration is a separate
// argument and not the answer template, because a subject on both sides
// REJECTS the mismatch (see 'still distinguishes different subjects' above) —
// the opposite of what is wanted.
// ─────────────────────────────────────────────────────────────────────────────
describe('expression: the declared answer subject', () => {
  const VELOCITY = '6t^2+10t-4'
  const SUBJECTS = ['v', 'ds/dt']
  const sub = (student: string, subjects?: string[] | null) =>
    checkAnswer(student, VELOCITY, 'expression', null, [], false, undefined, subjects)

  it('says nothing extra when the subject is the declared one', () => {
    const r = sub('v = 6t² + 10t - 4', SUBJECTS)
    expect(r.correct).toBe(true)
    expect(r.message).toBe('Correct!')
  })

  it('treats a synonym as the right subject', () => {
    // ds/dt IS the velocity; nudging it would be nudging a flawless answer.
    const r = sub('ds/dt = 6t² + 10t - 4', SUBJECTS)
    expect(r.correct).toBe(true)
    expect(r.message).toBe('Correct!')
  })

  it('nudges a different subject WITHOUT marking it wrong', () => {
    for (const wrote of ['s', 'y', 'dv/dt']) {
      const r = sub(`${wrote} = 6t² + 10t - 4`, SUBJECTS)
      expect(r.correct).toBe(true)
      expect(r.trap).toBeNull()
      expect(r.message).toContain(`<strong>${wrote} =</strong>`)
      expect(r.message).toContain('<strong>v</strong>')
    }
  })

  it('names the quantity in the author’s spelling', () => {
    const r = checkAnswer('y = 24x + 10', '24x+10', 'expression', null, [], false, undefined, ['d²y/dx²'])
    expect(r.message).toContain('<strong>d²y/dx²</strong>')
  })

  it('matches a declared subject however either side spells it', () => {
    const silent = (student: string, subjects: string[]) =>
      checkAnswer(student, '12t+10', 'expression', null, [], false, undefined, subjects).message
    expect(silent('d^2s/dt^2 = 12t + 10', ['d²s/dt²'])).toBe('Correct!')
    expect(silent('d²s/dt² = 12t + 10', ['d^2s/dt^2'])).toBe('Correct!')
    expect(silent('Y’ = 12t + 10', ["y'"])).toBe('Correct!')
  })

  it('says nothing when no subject was written at all', () => {
    expect(sub('6t² + 10t - 4', SUBJECTS).message).toBe('Correct!')
  })

  it('leaves a question that declares nothing exactly as it was', () => {
    // The overwhelming majority of the bank. A wrong subject here must still
    // be accepted in silence, which is today's behaviour.
    for (const declared of [undefined, null, [], ['']] as (string[] | null | undefined)[]) {
      const r = sub('s = 6t² + 10t - 4', declared)
      expect(r.correct).toBe(true)
      expect(r.message).toBe('Correct!')
    }
  })

  it('stays silent when no declared subject is even parseable', () => {
    // An authoring typo must not turn every student's prefix into a nudge.
    expect(sub('v = 6t² + 10t - 4', ['velocity']).message).toBe('Correct!')
  })

  it('never rescues a wrong expression', () => {
    expect(sub('v = 6t² + 10t', SUBJECTS).correct).toBe(false)
    expect(sub('s = 6t² + 10t', SUBJECTS).correct).toBe(false)
  })

  it('is inert on an answer type that never strips a subject', () => {
    // A numeric answer reads the first number and ignores the rest, so
    // "v = 12" is already correct — but nothing about a prefix is ASSESSED
    // there, so a declaration must stay silent rather than nudge.
    const r = checkAnswer('v = 12', '12', 'numeric', 0, [], false, undefined, ['a'])
    expect(r.correct).toBe(true)
    expect(r.message).toBe('Correct!')
  })
})

describe('poor estimates for π', () => {
  // Area of a circle, r = 10: π gives 314.16, 3.14 gives 314.00, 3.142 gives 314.20.
  const CORRECT = '314.16 cm²'
  const TEMPLATE = '{{round(Math.PI * r * r, 2)}} cm²'

  it('rejects 3.14 and names it', () => {
    const res = checkAnswer('314', CORRECT, 'numeric', 0.005, [], false, TEMPLATE)
    expect(res.correct).toBe(false)
    expect(res.message).toContain('3.14')
    expect(res.message).toContain('π')
    expect(res.trap?.misconception).toBe('used_a_poor_pi_estimate')
  })

  it('accepts 3.142, which a mark scheme would', () => {
    const res = checkAnswer('314.2', CORRECT, 'numeric', 0.005, [], false, TEMPLATE)
    expect(res.correct).toBe(true)
    expect(res.message).toContain('3.142')
  })

  it('says nothing about π without the template, so unwired callers are unchanged', () => {
    const res = checkAnswer('314', CORRECT, 'numeric', 0.005, [], false)
    expect(res.correct).toBe(false)
    expect(res.message).not.toContain('3.14')
    expect(res.trap).toBeNull()
  })

  it('never fires on a question with no π in its answer', () => {
    // Same numbers, a template with no π: the ratio is identical, so this is
    // the check that the gate — not the arithmetic — is what keeps it quiet.
    const res = checkAnswer('314', CORRECT, 'numeric', 0.005, [], false, '{{round(a * b, 2)}} cm²')
    expect(res.message).not.toContain('3.14')
    expect(res.trap).toBeNull()
  })

  it('lets an authored trap win, since it is the more specific claim', () => {
    const traps = [{ answer: '314', response: 'You used the diameter.', misconception: 'diameter_for_radius' }]
    const res = checkAnswer('314', CORRECT, 'numeric', 0.005, traps, false, TEMPLATE)
    expect(res.trap?.misconception).toBe('diameter_for_radius')
    expect(res.message).toBe('You used the diameter.')
  })

  it('treats every minus sign the same on a negative answer, and never drops one', () => {
    const grade = (s: string, correct: string) =>
      checkAnswer(s, correct, 'numeric', 0.005, [], false, TEMPLATE)
    for (const m of ['-', '−', '–', '⁻', '– ']) {
      expect(grade(`${m}314`, '-314.16').trap?.misconception, m).toBe('used_a_poor_pi_estimate')
      expect(grade(`${m}314.2`, '-314.16').correct, m).toBe(true)
      expect(grade(`${m}314`, '314.16').trap, m).toBeNull()
      expect(grade(`${m}314.2`, '314.16').correct, m).toBe(false)
    }
  })

  it('still marks the real answer correct', () => {
    expect(checkAnswer('314.16', CORRECT, 'numeric', 0.005, [], false, TEMPLATE).correct).toBe(true)
  })
})
// ─────────────────────────────────────────────────────────────────────────────
// MIXED NUMBERS
//
// normalise() stripped all whitespace, so "2 1/3" became "21/3" — the string
// for seven. Measured against the live grader on 2026-11-03: "21/3" was
// ACCEPTED for a canonical of "2 1/3", "7/3" (the same number) was rejected,
// and under requires_simplest the perfectly-written "2 1/3" was told to
// simplify, because gcd(21, 3) = 3.
// ─────────────────────────────────────────────────────────────────────────────
describe('mixed numbers: the parse', () => {
  it('keeps the whole part attached instead of gluing it to the numerator', () => {
    // The bug in one line: this returned '21/3' before.
    expect(normalise('2 1/3')).toBe('2_1/3')
  })

  it('reads a mixed number as one value, not as the digits run together', () => {
    // "21/3" IS seven and must not be accepted as two and a third — the plain
    // bug, independent of any question declaring a form.
    expect(check('21/3', '2 1/3', 'fraction').correct).toBe(false)
    // …and the exact type compares the same normalised string, so it had it too.
    expect(check('21/3', '2 1/3', 'exact').correct).toBe(false)
    expect(check('2 1/3', '2 1/3', 'exact').correct).toBe(true)
  })

  it('does not read a decimal beside a fraction as a mixed number', () => {
    // The whole part has to start at a boundary, so "0.5" keeps its 5.
    expect(normalise('0.5 1/2')).toBe('0.51/2')
  })

  it('puts a leading minus on the WHOLE value, as a paper writes it', () => {
    // -2 1/3 is -2.333…, not -2 + 0.333…
    expect(check('-2 1/3', '-7/3', 'fraction').correct).toBe(true)
    expect(check('-2 1/3', '-5/3', 'fraction').correct).toBe(false)
  })

  it('reads a mixed number inside a ratio or a coordinate too', () => {
    // parseFraction is shared, so these come free — and they are forms a
    // student actually types. requireSimplest is off for the ratio: a ratio
    // with a fractional part is unsimplified whatever it is written with, and
    // that gate is not what is under test here.
    expect(checkAnswer('2 1/2 : 3', '5/2:3', 'ratio', null, [], false).correct).toBe(true)
    expect(check('(1 1/2, 2)', '(3/2, 2)', 'coordinate').correct).toBe(true)
  })

  it('reads a mixed number as one value on a numeric answer too', () => {
    // extractNumber, not parseFraction, is what the numeric type uses, and it
    // took the FIRST number — so a canonical of "2 1/3" was the number 2 and a
    // student's "7/3" missed it by a third.
    expect(check('7/3', '2 1/3', 'numeric', 0).correct).toBe(true)
    expect(check('2 1/3', '2 1/3', 'numeric', 0).correct).toBe(true)
    expect(check('2', '2 1/3', 'numeric', 0).correct).toBe(false)
  })
})

describe('mixed numbers: equivalence is the default', () => {
  it('accepts either form when the question declares nothing', () => {
    // "oe" in the mark schemes: 7/3 and 2 1/3 are the same answer.
    expect(check('7/3', '2 1/3', 'fraction').correct).toBe(true)
    expect(check('2 1/3', '7/3', 'fraction').correct).toBe(true)
  })

  it('accepts either form under requires_simplest', () => {
    // A mixed number IS simplest form, and so is an improper fraction in
    // lowest terms. Neither may be told to simplify.
    for (const typed of ['2 1/3', '7/3']) {
      const r = checkAnswer(typed, '2 1/3', 'fraction', null, [], true)
      expect(r.correct, typed).toBe(true)
      expect(r.message, typed).toBe('Correct!')
    }
  })

  it('still asks for the fraction part to be reduced', () => {
    // "2 2/6" is right-valued but not simplest: 2/6 cancels.
    const r = checkAnswer('2 2/6', '2 1/3', 'fraction', null, [], true)
    expect(r.correct).toBe(false)
    expect(r.message).toContain('simplest')
  })

  it('still asks for the fraction part to be proper', () => {
    // "1 4/3" is 2 1/3 written with an improper tail — no paper accepts it.
    const r = checkAnswer('1 4/3', '2 1/3', 'fraction', null, [], true)
    expect(r.correct).toBe(false)
    expect(r.message).toContain('simplest')
  })

  it('nudges rather than rejects an unsimplified mixed number where the question never asked', () => {
    const r = checkAnswer('2 2/6', '2 1/3', 'fraction', null, [], false)
    expect(r.correct).toBe(true)
    expect(r.message).toContain('simplify')
  })

  it('tells a mixed-number canonical that a decimal can only approximate it', () => {
    // 2 1/3 does not terminate, so no number of typed digits is the exact answer.
    const r = check('2.3333333', '2 1/3', 'fraction')
    expect(r.correct).toBe(false)
    expect(r.message).toContain('does not terminate')
  })

  it('matches a trap authored as a mixed number against either form', () => {
    const traps = [{ answer: '1 1/3', response: 'You subtracted instead of adding.' }]
    for (const typed of ['1 1/3', '4/3']) {
      const r = checkAnswer(typed, '2 1/3', 'fraction', null, traps, false)
      expect(r.correct, typed).toBe(false)
      expect(r.trap?.response, typed).toBe('You subtracted instead of adding.')
    }
  })
})

describe('a decimal typed with no leading zero', () => {
  // ".5" was read as 5 and ".01" as 1, so a right answer was marked wrong
  // across the bank (found 2026-12-04).
  it('is the same number as with the zero, on a numeric answer', () => {
    expect(checkAnswer('.5', '0.5', 'numeric', 0, []).correct).toBe(true)
    expect(checkAnswer('-.25', '-0.25', 'numeric', 0, []).correct).toBe(true)
    expect(checkAnswer('.5 cm', '0.5 cm', 'numeric', 0, []).correct).toBe(true)
    expect(checkAnswer('£.50', '£0.50', 'numeric', 0, []).correct).toBe(true)
  })

  it('and is still wrong when it is the wrong number', () => {
    expect(checkAnswer('.5', '5', 'numeric', 0, []).correct).toBe(false)
    expect(checkAnswer('.05', '0.5', 'numeric', 0, []).correct).toBe(false)
  })

  it('fires the trap written for its value', () => {
    const traps = [{ answer: '0.25', response: 'You halved it twice.' }]
    const r = checkAnswer('.25', '0.5', 'numeric', 0, traps)
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('You halved it twice.')
  })

  it('gets the rounding nudge, not a wrong mark, when it is over-precise', () => {
    const r = checkAnswer('.3333', '0.33', 'numeric', 0, [])
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/2 decimal places|round/i)
  })

  it('works on the other answer types too', () => {
    expect(checkAnswer('.75', '3/4', 'fraction', null, [], false).correct).toBe(true)
    expect(checkAnswer('(.5, 2)', '(0.5, 2)', 'coordinate', 0, []).correct).toBe(true)
    expect(checkAnswer('x = .5', 'x = 0.5', 'exact', null, []).correct).toBe(true)
  })

  it('leaves a point in the middle of a number alone', () => {
    expect(normalise('3.5')).toBe('3.5')
    expect(normalise('.5')).toBe('0.5')
    expect(normalise('-.5')).toBe('-0.5')
    expect(checkAnswer('3.5', '3.5', 'numeric', 0, []).correct).toBe(true)
  })
})

describe('a numeric question that demands a decimal', () => {
  const traps = [{ answer: '0.001', response: '0.001 has one zero too many.' }]
  const decimal = (student: string, form?: 'decimal') =>
    checkAnswer(student, '0.01', 'numeric', 0, traps, false, undefined, undefined, form)

  it('rejects the right value written as a fraction', () => {
    // "Write 10⁻² as a decimal": 1/100 was marked right (review, 2026-12-04).
    for (const typed of ['1/100', '1 / 100', '2/200']) {
      const r = decimal(typed, 'decimal')
      expect(r.correct, typed).toBe(false)
      expect(r.message, typed).toContain('decimal')
      expect(r.trap?.misconception, typed).toBe('answer_not_in_requested_form')
    }
  })

  it('accepts the decimal, however it is written', () => {
    for (const typed of ['0.01', '.01', '0.010']) expect(decimal(typed, 'decimal').correct, typed).toBe(true)
  })

  it('still answers a wrong fraction with its trap, not the form message', () => {
    const r = decimal('1/1000', 'decimal')
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('0.001 has one zero too many.')
  })

  it('accepts a fraction where the question does not demand a decimal', () => {
    // A probability of 3/10 is 0.3: the numeric default stays as it was.
    expect(decimal('1/100').correct).toBe(true)
  })
})

describe('mixed numbers: a question that demands one form', () => {
  const demand = (student: string, correct: string, form: 'mixed' | 'improper') =>
    checkAnswer(student, correct, 'fraction', null, [], false, undefined, undefined, form)

  it('rejects the improper form where the mixed one was asked for', () => {
    // JUN23-H-P1 q3: "mixed-number answer; improper form not credited".
    const r = demand('7/3', '2 1/3', 'mixed')
    expect(r.correct).toBe(false)
    expect(r.message).toContain('mixed number')
    // A named misconception, so the teacher's panel can count it.
    expect(r.trap?.misconception).toBe('answer_not_in_requested_form')
    expect(r.trap?.method_marks).toBeUndefined()
  })

  it('accepts the mixed form it asked for', () => {
    const r = demand('2 1/3', '2 1/3', 'mixed')
    expect(r.correct).toBe(true)
    expect(r.message).toBe('Correct!')
  })

  it('rejects the mixed form where the improper one was asked for', () => {
    // OCR-JUN23-F-P2: "mixed number to improper fraction" — the one part in
    // the 86 coded papers that runs the other way.
    const r = demand('2 1/3', '7/3', 'improper')
    expect(r.correct).toBe(false)
    expect(r.message).toContain('improper fraction')
    expect(r.trap?.misconception).toBe('answer_not_in_requested_form')
  })

  it('accepts the improper form it asked for', () => {
    expect(demand('7/3', '7/3', 'improper').correct).toBe(true)
  })

  it('does not demand a mixed form of an answer that has none', () => {
    // A proper fraction has no whole part to pull out, so a student who typed
    // it exactly right must not be sent to convert it into something that does
    // not exist.
    const r = demand('2/3', '2/3', 'mixed')
    expect(r.correct).toBe(true)
    expect(r.message).toBe('Correct!')
  })

  it('judges the form on the value, not on a unit written after it', () => {
    // "1 1/2 hours" is a mixed number with a word after it, and MIXED_NUMBER is
    // anchored — so the unit has to come off before the form can be read.
    expect(demand('1 1/2 hours', '1 1/2 hours', 'mixed').correct).toBe(true)
  })

  it('still demands the form when the student omitted the unit', () => {
    // A student who drops the unit is accepted by the units-stripped retry,
    // which returns before the form gate — so the demand has to be made there
    // too, or the one shape that carries both a unit and a mixed answer would
    // take either form.
    const r = demand('3/2', '1 1/2 hours', 'mixed')
    expect(r.correct).toBe(false)
    expect(r.message).toContain('mixed number')
    expect(r.trap?.misconception).toBe('answer_not_in_requested_form')
    // …and the right form, unit or no unit, is still right.
    expect(demand('1 1/2', '1 1/2 hours', 'mixed').correct).toBe(true)
  })

  it('names the simplifying first when both are wrong', () => {
    // "14/6" is 2 1/3 unreduced AND in the wrong form. Reducing is the more
    // basic fix and the conversion is easier from lowest terms, so that is the
    // one said out loud.
    const r = checkAnswer('14/6', '2 1/3', 'fraction', null, [], true, undefined, undefined, 'mixed')
    expect(r.correct).toBe(false)
    expect(r.message).toContain('simplest')
  })

  it('leaves a question declaring nothing exactly as it was', () => {
    // The whole bank: null / absent must mean what it meant before this
    // existed, which is that both forms are right.
    for (const form of [null, undefined]) {
      const r = checkAnswer('7/3', '2 1/3', 'fraction', null, [], false, undefined, undefined, form)
      expect(r.correct).toBe(true)
      expect(r.message).toBe('Correct!')
    }
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// EXACT SURD EQUIVALENCE — a surd can be written more than one way, so a
// student who rationalises (or doesn't) is not marked wrong.
//
// Every "was REJECTED" note below is the live grader's verdict on 2026-11-13,
// before the change. Three bank questions reach this: 5c6ddebf
// (exact_trig_values), e9a09aa3 (surds_expanding_and_rationalising) and
// 75ebebaf (surds_simplifying) — the last one is the requires_simplest case.
// ─────────────────────────────────────────────────────────────────────────────

/** An 'exact' check with requires_simplest CLEAR, which is what the live
 *  surfaces pass for 5c6ddebf and e9a09aa3 (`row.requires_simplest ?? false`). */
const exact = (
  student: string,
  correct: string,
  traps: { answer: string; response: string }[] = [],
) => checkAnswer(student, correct, 'exact', null, traps, false, correct)

describe('exact: surd equivalence', () => {
  // The two shapes that collide inside ONE question. 5c6ddebf now draws both
  // √2/2 (cos 45°) and 1/√3 (tan 30°), so a fix that special-cased 1/√2 would
  // have left the mirror case broken on the same question.
  it('accepts 1/√2 for √2/2 (was REJECTED)', () => {
    expect(exact('1/√2', '√2/2').correct).toBe(true)
  })
  it('accepts √3/3 for 1/√3 — the mirror case (was REJECTED)', () => {
    expect(exact('√3/3', '1/√3').correct).toBe(true)
  })
  it('accepts 3/√3 for √3 (was REJECTED)', () => {
    expect(exact('3/√3', '√3').correct).toBe(true)
  })
  it('accepts 3/(2√3) for √3/2 — bracketed denominator (was REJECTED)', () => {
    expect(exact('3/(2√3)', '√3/2').correct).toBe(true)
  })

  // e9a09aa3 asks for "p + q√n"; a student may write the two terms either way
  // round and has answered the question in both cases.
  it('accepts 2√5+4 for 4+2√5 — term order (was REJECTED)', () => {
    expect(exact('2√5+4', '4+2√5').correct).toBe(true)
  })
  it('accepts 3√3+5 for 5+3√3 — another draw of the same question', () => {
    expect(exact('3√3+5', '5+3√3').correct).toBe(true)
  })

  // ── The property that makes this the 'exact' type ──────────────────────────
  // A decimal is NOT an acceptable answer, and this must not depend on how many
  // digits were typed. The parser reads integer literals only, so a decimal
  // point fails the parse outright rather than slipping under a tolerance.
  it('still REJECTS 0.707 for √2/2', () => {
    expect(exact('0.707', '√2/2').correct).toBe(false)
  })
  it('still rejects an over-precise decimal for √2/2 (no tolerance to creep under)', () => {
    expect(exact('0.7071067811865476', '√2/2').correct).toBe(false)
    expect(exact('1.7320508075688772', '√3').correct).toBe(false)
  })
  it('rejects a decimal radicand (√0.5 for √2/2)', () => {
    expect(exact('√0.5', '√2/2').correct).toBe(false)
  })

  // ── Still wrong is still wrong ─────────────────────────────────────────────
  it('rejects a different radicand (√2/3 for √2/2, 4+2√3 for 4+2√5)', () => {
    expect(exact('√2/3', '√2/2').correct).toBe(false)
    expect(exact('4+2√3', '4+2√5').correct).toBe(false)
  })
  it('rejects a sign error (4-2√5 for 4+2√5)', () => {
    expect(exact('4-2√5', '4+2√5').correct).toBe(false)
  })

  // ── No widening of RATIONAL exact answers ──────────────────────────────────
  // surdMatch requires a radical on one side, so an exact-value question whose
  // answer is rational compares exactly as it did before. 5c6ddebf draws 1/2,
  // 0 and 1 as well, and none of these may start passing.
  it('leaves rational exact answers alone (0.5 and 2/4 for 1/2, 6/3 for 2)', () => {
    expect(exact('0.5', '1/2').correct).toBe(false)
    expect(exact('2/4', '1/2').correct).toBe(false)
    expect(exact('6/3', '2').correct).toBe(false)
  })

  // ── requires_simplest: the question whose skill IS the form ────────────────
  // 75ebebaf asks the student to simplify √(a²b) and its first authored trap is
  // √(a²b) itself — numerically equal to the correct answer. Accepting every
  // equivalent form there would make that trap unreachable, so the existing
  // requires_simplest flag (already set on that row, clear on the other two)
  // gates surd equivalence off. No new column.
  it('rejects √12 for 2√3 when simplest form is required, and keeps the authored trap', () => {
    const trap = { answer: '√12', response: 'Look for a square factor inside the surd.' }
    const r = checkAnswer('√12', '2√3', 'exact', null, [trap], true, '2√3')
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe(trap.response)
  })
  it('accepts √12 for 2√3 when simplest form is NOT required', () => {
    expect(exact('√12', '2√3').correct).toBe(true)
  })
  it('reduces the largest radicand the bank can draw (√252 for 6√7)', () => {
    expect(exact('√252', '6√7').correct).toBe(true)
  })

  // ── Traps get the same equivalence ─────────────────────────────────────────
  // On 5c6ddebf at tan 60° the answer is √3 and the wrong-trig-ratio trap is
  // 1/√3 (tan 30°). A student who writes √3/3 has made exactly that error, so
  // the trap's feedback is what they should see — not a bare "incorrect".
  it('routes an equivalent WRONG answer to the trap it was authored for', () => {
    const trap = { answer: '1/√3', response: 'That is the exact value of tan 30°.' }
    const r = exact('√3/3', '√3', [trap])
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe(trap.response)
  })
  it('does not let a trap steal an equivalent CORRECT answer', () => {
    // The mirror draw: answer 1/√3, trap √3. "√3/3" is the ANSWER here, and the
    // correct-answer comparison runs before the trap loop.
    const r = exact('√3/3', '1/√3', [{ answer: '√3', response: 'That is tan 60°.' }])
    expect(r.correct).toBe(true)
    expect(r.trap).toBe(null)
  })

  // ── Units ──────────────────────────────────────────────────────────────────
  it('accepts an equivalent surd with units added', () => {
    expect(exact('1/√2 cm', '√2/2').correct).toBe(true)
  })

  // ── The normal form itself ────────────────────────────────────────────────
  it('handles the shapes the normal form is built from', () => {
    expect(exact('(√2)/2', '√2/2').correct).toBe(true)      // bracketed numerator
    expect(exact('2(1+√3)', '2+2√3').correct).toBe(true)    // bracket expansion
    expect(exact('-√2', '0-√2').correct).toBe(true)         // leading minus
    expect(exact('√2-1', '-1+√2').correct).toBe(true)       // negative rational term
    expect(exact('-1/√2', '-√2/2').correct).toBe(true)      // negative, rationalised
    expect(exact('√2*√2', '2').correct).toBe(true)          // radicals multiply out
    expect(exact('√2/√8', '1/2').correct).toBe(true)        // radical over radical
    expect(exact('√2+√2', '2√2').correct).toBe(true)        // like terms collect
    expect(exact('√2+√3', '√3+√2').correct).toBe(true)      // two distinct radicals
    expect(exact('√2-√2', '0').correct).toBe(true)          // cancels to zero
    expect(exact('√0', '0').correct).toBe(true)             // root of zero
  })
  it('refuses what it cannot evaluate exactly, rather than guessing', () => {
    expect(exact('√-2', '√2').correct).toBe(false)          // negative radicand
    expect(exact('√2/0', '√2').correct).toBe(false)         // division by zero
    expect(exact('√(1+√2)', '√2').correct).toBe(false)      // nested radical
    expect(exact('√2^2', '2').correct).toBe(false)          // '^' is not in the grammar
  })
  it('survives hostile input without throwing or hanging', () => {
    // The parser recurses on brackets and on '√', so depth is worth a test.
    const junk = ['√', '√√√√√2', '(((((√2', '√2)))', '1/√0', '√'.repeat(200),
      '('.repeat(500) + '√2' + ')'.repeat(500), '1'.repeat(400), '√1000001',
      '-', '+', '', '*', '/', '2√', '√2√3√5√7√11']
    for (const j of junk) {
      expect(() => exact(j, '√2')).not.toThrow()
      expect(() => exact('√2', j)).not.toThrow()
    }
  })


  // ── Fails closed ──────────────────────────────────────────────────────────
  // What the grammar cannot prove equal falls back to the old string
  // comparison rather than guessing. Division by a SUM needs conjugate
  // rationalisation, which no bank answer asks for — e9a09aa3 demands
  // "p + q√n where p and q are integers", so an unrationalised quotient is not
  // an answer in the form the question asked for.
  it('does not attempt conjugate rationalisation (1/(1+√2) stays rejected)', () => {
    expect(exact('1/(1+√2)', '√2-1').correct).toBe(false)
  })
  it('refuses a partially-readable answer (√2/2x is not √2/2)', () => {
    // A parse that stops short must fail, not compare what it managed to read.
    expect(exact('√2/2x', '√2/2').correct).toBe(false)
    expect(exact('√2/2=', '√2/2').correct).toBe(false)
  })
  it('leaves algebraic and π exact answers on the string comparison', () => {
    expect(exact('x√2', 'x√2').correct).toBe(true)
    expect(exact('2√3', 'x√2').correct).toBe(false)
    expect(exact('√2π', '√2π').correct).toBe(true)
  })
})

// ── checkerAdvice: what a surface with its own verdict still has to show ─────

describe('checkerAdvice', () => {
  const advice = (student: string, correct: string, type: 'numeric' | 'expression',
    tol: number | null, traps: { answer: string; response: string }[] = []) =>
    checkerAdvice(checkAnswer(student, correct, type, tol, traps), correct)

  it('has nothing to add to a plain right or wrong answer', () => {
    expect(advice('5', '5', 'numeric', 0.01)).toBeNull()
    expect(advice('4', '5', 'numeric', 0.01)).toBeNull()
  })

  it('leaves an authored trap to the caller, who shows its response', () => {
    expect(advice('4', '5', 'numeric', 0.01, [{ answer: '4', response: 'That is the rise.' }]))
      .toBeNull()
  })

  it('passes on a unit that is missing or wrong, on an answer still marked correct', () => {
    expect(advice('400', '400 litres', 'numeric', 0.01)).toMatch(/units/)
    expect(advice('400 cm³', '400 litres', 'numeric', 0.01)).toMatch(/litres/)
  })

  it('passes on the near misses a bare "Not quite" would waste', () => {
    expect(advice('12.36', '12.35', 'numeric', 0.005)).toMatch(/last decimal place/)
    expect(advice('x2', 'x^2', 'expression', null)).toMatch(/\^/)
  })

  it('passes on a right value in the wrong form, which carries a misconception but no words', () => {
    // Seen live, 2026-12-04: 1/10000 for "write 10⁻⁴ as a decimal" said only
    // "Not quite." in the investigation's check.
    const form = (student: string, correct: string, type: 'numeric' | 'fraction', f: 'decimal' | 'mixed') =>
      checkerAdvice(checkAnswer(student, correct, type, 0, [], false, undefined, undefined, f), correct)
    expect(form('1/10000', '0.0001', 'numeric', 'decimal')).toMatch(/decimal/)
    expect(form('7/3', '2 1/3', 'fraction', 'mixed')).toMatch(/mixed number/)
  })

  it('passes on a poor estimate of π', () => {
    const r = checkAnswer('314', '314.16 cm²', 'numeric', 0.005, [], false, '{{round(Math.PI * r * r, 2)}} cm²')
    expect(r.trap?.misconception).toBe('used_a_poor_pi_estimate')
    expect(checkerAdvice(r, '314.16 cm²')).toMatch(/π/)
  })

  it('opens every piece of advice with its own verdict, so it can stand alone', () => {
    // The investigation check drops its "Correct." / "Not quite." when there is
    // advice; that only reads right if the advice says how the student did.
    for (const a of [
      advice('400', '400 litres', 'numeric', 0.01),
      advice('400 cm³', '400 litres', 'numeric', 0.01),
      advice('12.36', '12.35', 'numeric', 0.005),
      checkerAdvice(checkAnswer('1/100', '0.01', 'numeric', 0, [], false, undefined, undefined, 'decimal'), '0.01'),
      checkerAdvice(checkAnswer('314', '314.16 cm²', 'numeric', 0.005, [], false, '{{round(Math.PI * r * r, 2)}} cm²'), '314.16 cm²'),
    ]) {
      expect(a).toMatch(/^(Correct|Right value|Not quite|Almost)/)
    }
  })
})
