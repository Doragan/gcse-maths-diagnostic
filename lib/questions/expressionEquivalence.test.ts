import { describe, it, expect } from 'vitest'
import { checkAnswer, normalise } from './answerChecker'
import { algebraicMatch, sameAlgebraicValue } from './expressionEquivalence'

// Through the real grader, as every caller reaches it. `rs` is the question's
// requires_simplest — the flag that says its form is being marked.
const grade = (
  student: string,
  correct: string,
  { rs = false, traps = [] as string[] } = {},
) => checkAnswer(student, correct, 'expression', null,
  traps.map(t => ({ answer: t, response: `trap: ${t}` })), rs)

const accepts = (student: string, correct: string, opts?: { rs?: boolean, traps?: string[] }) =>
  expect(grade(student, correct, opts).correct, `${student} for ${correct}`).toBe(true)
const rejects = (student: string, correct: string, opts?: { rs?: boolean, traps?: string[] }) =>
  expect(grade(student, correct, opts).correct, `${student} for ${correct}`).toBe(false)

describe('expression equivalence: the forms a mark scheme credits "oe"', () => {
  // The four the function machines lesson could not mark (PR #397), each
  // rejected by the string sorts before this change.
  it('accepts the expanded and the reordered forms of 3(n+2)', () => {
    for (const s of ['3n+6', '6+3n', '(n+2)×3', '3(2+n)', '(n+2)3', '3×(n+2)', '3*(2+n)', '(2 + n) × 3'])
      accepts(s, '3(n+2)')
  })

  it('rejects answers that are not equal', () => {
    for (const s of ['3n+2', 'n+6', '3n', '3(n+3)', 'n+2', '3n-6', '(n+2)/3'])
      rejects(s, '3(n+2)')
  })

  it('reads ÷ and /, decimals and fraction coefficients exactly', () => {
    accepts('n/2+1', '0.5n+1')
    accepts('0.5n+1', '(n+2)/2')
    accepts('n÷2+1', '0.5n+1')
    accepts('1.25n', '5n/4')
    rejects('0.33n', 'n/3')            // a rounded coefficient is not the expression
  })

  it('accepts an equal rearrangement of an algebraic fraction', () => {
    accepts('-7/(2-y)', '7/(y-2)')
    accepts('7/(y-2)', '(7)/(y-2)')
    rejects('7/(y+2)', '7/(y-2)')
    rejects('(y-2)/7', '7/(y-2)')
  })

  it('accepts commuted letter products, which the string sorts could not', () => {
    accepts('pr', 'rp')
    accepts('p×r', 'rp')
    accepts('2πr', '2rπ')
    rejects('2pr', 'rp')
  })

  it('keeps an equation subject, and a different subject is still wrong', () => {
    accepts('y=2-2x', 'y = -2x + 2')
    accepts('2-2x', 'y = -2x + 2')
    rejects('x=2-2y', 'y = -2x + 2')
  })
})

describe('expression equivalence: the form is part of the answer', () => {
  it('refuses the expanded form when the question marks its form (factorise)', () => {
    rejects('x^2+11x+28', '(x+4)(x+7)', { rs: true })
    rejects('3n+6', '3(n+2)', { rs: true })
    // …but the factorised form written another way is the same answer.
    accepts('(7+x)(x+4)', '(x+4)(x+7)', { rs: true })
    accepts('(n+2)×3', '3(n+2)', { rs: true })
  })

  it('never accepts the question back on an expand question, flag or no flag', () => {
    for (const rs of [false, true]) {
      rejects('3(n+2)', '3n+6', { rs })
      rejects('7(x+2)-3(x-5)', '4x+29', { rs })
      rejects('-(n+2)', '-n-2', { rs })
    }
  })

  it('never accepts the question back on a simplify question, flag or no flag', () => {
    // 15b5136c and ab53e69f are "simplify" questions with requires_simplest
    // OFF. Their own expression is neither collected nor the answer's form.
    for (const rs of [false, true]) {
      rejects('c+c+c+c', '4c', { rs })
      rejects('4m×5m', '20m^2', { rs })
      rejects('3m^2×4m^3', '12m^5', { rs })
      rejects('2×3n', '6n', { rs })
      rejects('x×x', 'x^2', { rs })
      rejects('x^2/x', 'x', { rs })
      rejects('8x+4y-3x-2y', '5x + 2y', { rs })
    }
    accepts('m^5×12', '12m^5')
    accepts('2y+5x', '5x + 2y')
  })

  it('reads a trap EQUAL to the answer as the author marking the form', () => {
    // c711f6df: "Expand and simplify", requires_simplest off, with the
    // uncollected expansion as an authored trap.
    const traps = ['6x + 18 + 2x']
    const r = grade('18+6x+2x', '8x + 18', { traps })
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('trap: 6x + 18 + 2x')
    accepts('18+8x', '8x + 18', { traps })
  })

  it('lets that trap guard tighten what a factorised answer accepts', () => {
    // Without the trap, the expanded form is a collected equal answer.
    accepts('n^2+5n+6', '(n+2)(n+3)')
    rejects('n^2+5n+6', '(n+2)(n+3)', { traps: ['n^2 + 5n + 6'] })
  })

  it('matches a trap in any form of the trap', () => {
    // A wrong answer written another way is the same mistake.
    const r = grade('(n+3)×3', '3(n+2)', { traps: ['3(n+3)'] })
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('trap: 3(n+3)')
  })
})

describe('expression equivalence: "factorise fully" means fully', () => {
  // A mark scheme gives an incomplete factorisation B1 of B2. Before this,
  // 2(6x+10) had the same form signature as 4(3x+5) — coefficient values are
  // forgotten — so with the form marked it was accepted as the answer.
  it('rejects a factorisation that leaves a number inside the bracket', () => {
    rejects('2(6x + 10)', '4(3x + 5)', { rs: true })
    rejects('(6x+10)2', '4(3x + 5)', { rs: true })
    rejects('2(10+6x)', '4(3x + 5)', { rs: true })
  })

  it('rejects one that leaves a number inside when the letters are already out', () => {
    rejects('x(6x + 15)', '3x(2x + 5)', { rs: true })
    // The letters-differ case was already caught by the form signature.
    rejects('x(4xy + 7y)', 'xy(4x + 7)', { rs: true })
    rejects('y(4x^2 + 7x)', 'xy(4x + 7)', { rs: true })
  })

  it('still takes the full factorisation in any order and either sign', () => {
    for (const s of ['3x(2x + 5)', '3x(5 + 2x)', '(2x + 5)3x', '(2x+5)×3x', 'x×3(2x+5)', '-3x(-2x - 5)'])
      accepts(s, '3x(2x + 5)', { rs: true })
    accepts('xy(7 + 4x)', 'xy(4x + 7)', { rs: true })
    accepts('4(5 + 3x)', '4(3x + 5)', { rs: true })
    accepts('-4(-3x-5)', '4(3x + 5)', { rs: true })
  })

  it('looks inside every bracket, a squared one included', () => {
    accepts('(x+3)(x-3)', '(x-3)(x+3)', { rs: true })
    accepts('2(x+1)(x+2)', '2(x+2)(x+1)', { rs: true })
    accepts('5(x+1)^2', '5(x+1)^2', { rs: true })
    rejects('(2x+2)(x+2)', '2(x+1)(x+2)', { rs: true })   // a different form anyway
    rejects('1.25(2x+2)^2', '5(x+1)^2', { rs: true })
  })

  it('keeps decimal and fraction coefficients free: the size of the factor is what counts', () => {
    accepts('0.5(x+4)', '0.5(4+x)', { rs: true })
    accepts('(0.5x+1)', '(x/2+1)', { rs: true })
    rejects('(2x+6)/4', '(x+3)/2', { rs: true })          // not cancelled down
    rejects('4/(2x+6)', '2/(x+3)', { rs: true })
  })

  it('leaves an unmarked form alone: an equal expression still counts', () => {
    // "Write an expression for the perimeter" — the expanded form counts, so
    // an incompletely factorised one must too.
    accepts('2(6x + 10)', '4(3x + 5)')
    accepts('x(6x + 15)', '3x(2x + 5)')
  })

  it('lets an authored incomplete-factorisation trap be reached', () => {
    const r = grade('2(10 + 6x)', '4(3x + 5)', { rs: true, traps: ['2(6x + 10)'] })
    expect(r.correct).toBe(false)
    expect(r.trap?.response).toBe('trap: 2(6x + 10)')
  })

  it('answers the same at the algebraicMatch seam', () => {
    expect(algebraicMatch(normalise('2(6x+10)'), normalise('4(3x+5)'), true)).toBe(false)
    expect(algebraicMatch(normalise('2(6x+10)'), normalise('4(3x+5)'), false)).toBe(true)
    expect(algebraicMatch(normalise('-3x(-2x-5)'), normalise('3x(2x+5)'), true)).toBe(true)
  })
})

describe('expression equivalence: two traps equal on one draw', () => {
  it('gives a trap typed exactly its own words, before any trap merely equal to it', () => {
    // 61956a8d at a draw where both coefficients are 2: the two traps are the
    // same expression. A student who typed the second must get the second.
    const traps = ['(2+2*y)/(1-y)', '-(2*y+2)/(y-1)']
    expect(grade('-(2*y+2)/(y-1)', '(2+2*y)/(y-1)', { traps }).trap?.response).toBe('trap: -(2*y+2)/(y-1)')
    expect(grade('(2+2*y)/(1-y)', '(2+2*y)/(y-1)', { traps }).trap?.response).toBe('trap: (2+2*y)/(1-y)')
    // An answer equal to both, typed as neither, gets the first.
    expect(grade('(2y+2)/(1-y)', '(2+2*y)/(y-1)', { traps }).trap?.response).toBe('trap: (2+2*y)/(1-y)')
  })
})

describe('expression equivalence: fails closed outside its grammar', () => {
  const m = (a: string, b: string) => algebraicMatch(normalise(a), normalise(b), false)

  it('does not read numbers as algebra', () => {
    expect(m('60', '2^2*3*5')).toBe(null)
    rejects('60', '2² × 3 × 5', { rs: true })
    rejects('60', '2² × 3 × 5')
  })

  it('refuses what it would have to guess at', () => {
    expect(m('1/2n', 'n/2')).toBe(null)      // (1/2)n or 1/(2n)?
    expect(m('n3', '3n')).toBe(null)         // n×3 or n³?
    expect(m('n^-1', '1/n')).toBe(null)      // negative index
    expect(m('√n', 'n^0.5')).toBe(null)      // radicals are the exact type's
    expect(m('and', 'dna')).toBe(null)       // a word, not three letters
    expect(m('x=2,y=3', 'y=3,x=2')).toBe(null)
    expect(m('n/(n-n)', 'n')).toBe(null)     // division by zero
    expect(m('1/(1/(n-n))+n', 'n')).toBe(null) // …even inside a division
    expect(m('3*-n', '-3n')).toBe(null)
    expect(m('(n+2', 'n+2')).toBe(null)
  })

  it('still reaches the string comparisons it falls back to', () => {
    accepts('x=-2andx=-3', 'x=-3andx=-2')
    accepts('x≤-0.6', 'x≤-3/5')
  })

  it('compares symbolically, not at sample points', () => {
    // Equal at n=0, 1 and 2, different everywhere else.
    expect(m('n^3+2n', '3n^2')).toBe(false)
    expect(sameAlgebraicValue(normalise('(x+1)^2'), normalise('x^2+2x+1'))).toBe(true)
    expect(sameAlgebraicValue(normalise('(x+1)^2'), normalise('x^2+2x+2'))).toBe(false)
  })
})
