import { describe, it, expect } from 'vitest'
import type { SolveStep, TypeExpressionAsk } from '../../data/investigations/types'
import { expressionReply, numberAfterLetter, shownAs, typedReply, wantsSquareKey } from './typedExpression'

// ─────────────────────────────────────────────────────────────────────────────
// Marking a typed step that takes an expression (simplifying expressions,
// 2026-12-16), and the number steps the investigations already had, unchanged.
// ─────────────────────────────────────────────────────────────────────────────

const ask = (answer: string, wrong: TypeExpressionAsk['wrong'] = []): TypeExpressionAsk => ({
  kind: 'type', expression: true, before: '', answer, after: '', wrong,
})
const step = (a: TypeExpressionAsk, move = 'Collect the like terms'): SolveStep => ({ move, line: `${a.before}${a.answer}`, ask: a })

const unlike = { value: '5ab', why: '5ab puts 3a and 2b into one term.', misconception: 'combined_unlike_terms' }
const lostSign = { value: '10x', why: '10x adds the 4x. The minus belongs to it.', misconception: 'sign_error' }

describe('an expression step', () => {
  it('takes the answer however it is written, as the bank grader does', () => {
    for (const typed of ['12ab', '12ba', '12 b a', '12×a×b', '12*a*b']) {
      expect(expressionReply(ask('12ab'), 'm', typed).right, typed).toBe(true)
    }
    for (const typed of ['6x²', '6x^2', '6 x^2']) expect(expressionReply(ask('6x²'), 'm', typed).right, typed).toBe(true)
    for (const typed of ['2b + 4a', '4a+2b', '2b+4a']) expect(expressionReply(ask('4a + 2b'), 'm', typed).right, typed).toBe(true)
    expect(expressionReply(ask('4a − 2b'), 'm', '-2b + 4a').right).toBe(true)
    expect(expressionReply(ask('6x² + 2x'), 'm', '2x+6x^2').right).toBe(true)
    expect(expressionReply(ask('10ab²'), 'm', '10b²a').right).toBe(true)
  })

  it('answers a named wrong answer with its own words, however it is written: 5ba as 5ab', () => {
    const a = ask('3a + 2b', [unlike])
    for (const typed of ['5ab', '5ba', '5 b a', '5×b×a']) {
      expect(expressionReply(a, 'm', typed), typed).toEqual({ right: false, why: unlike.why, misconception: 'combined_unlike_terms', counted: true })
    }
    const b = ask('2x', [lostSign])
    expect(expressionReply(b, 'm', '10x').why).toBe(lostSign.why)
    // Another wrong answer is not caught by a named one.
    expect(expressionReply(a, 'Collect the like terms', '6ab').why).toBe('Collect the like terms.')
  })

  it('says an answer equal to the right one is not simplified yet, rather than wrong', () => {
    const r = expressionReply(ask('4a + 2b'), 'm', '3a + 2b + a')
    expect(r.right).toBe(false)
    expect(r.counted).toBe(true)
    expect(r.why).toMatch(/^3a \+ 2b \+ a has the right value, but it is not simplified yet\. Collect the like terms/)
    // A letter times itself: say how to write it.
    for (const typed of ['6xx', '2x × 3x', '6 x x']) {
      const s = expressionReply(ask('6x²'), 'm', typed)
      expect(s.right, typed).toBe(false)
      expect(s.why, typed).toMatch(/not simplified yet\. A letter multiplied by itself is written as a power/)
    }
    expect(expressionReply(ask('x²'), 'm', 'xx').why).toMatch(/written as a power/)
    // Not three letters in a row: the equivalence reader gives up on 10abb (null), so it gets the move.
    // Simplest form is required: a + 0 left in is not simplified, which the
    // grader would accept were it not asked for.
    expect(expressionReply(ask('4a + 2b'), 'm', '4a + 2b + 0').right).toBe(false)
    // The question typed back is equal to its answer too.
    expect(expressionReply(ask('2x + 3y'), 'm', '6x − 2y − 4x + 5y').why).toMatch(/not simplified yet/)
  })

  it('says a bracket is to be multiplied out, not that its like terms need collecting (review, 2026-12-24)', () => {
    // 2(5x + 3y) for a perimeter, from P = 2(l + w): its terms are collected already.
    for (const [answer, typed] of [['10x + 6y', '2(5x+3y)'], ['12x − 9y', '3(4x-3y)'], ['19x² − 3x', 'x(19x-3)']]) {
      const r = expressionReply(ask(answer), 'm', typed)
      expect(r.right, typed).toBe(false)
      expect(r.counted, typed).toBe(true)
      expect(r.why, typed).toBe(`${shownAs(typed)} has the right value, but the question wants it without brackets: multiply the bracket out.`)
    }
  })

  it('says how to write a number after a letter, without counting it as a try', () => {
    const last = expressionReply(ask('12ab'), 'm', 'ba12')
    expect(last).toEqual({ right: false, why: 'ba12 has its number after the letters. Write the number first, then the letters.', misconception: '', counted: false })
    const power = expressionReply(ask('6x²'), 'm', '6x2')
    expect(power.counted).toBe(false)
    expect(power.why).toBe('6x2 has a number straight after a letter, which reads as multiplying by it. Write a power with ^, or with the ² key beside the box.')
    // No ² key beside a box whose answer has no square.
    expect(numberAfterLetter('10x2', false)).toMatch(/Write a power with \^\.$/)
    expect(numberAfterLetter('12ab', true)).toBeNull()
    expect(numberAfterLetter('6x^2 + 2x', true)).toBeNull()
  })

  it('never shows the grader\'s own message, which can name the answer', () => {
    // checkAnswer says "Did you mean 6x^2?" to 6x2.
    for (const typed of ['6x2', 'hello', '12', '6x', '++']) {
      const r = expressionReply(ask('6x²'), 'Multiply the numbers, then the letters', typed)
      expect(r.why, typed).not.toMatch(/6x\^2|6x²|Did you mean/)
    }
  })

  it('falls back to the move for anything else', () => {
    expect(expressionReply(ask('4a + 2b'), 'Collect the a terms, then the b terms', '7ab').why)
      .toBe('Collect the a terms, then the b terms.')
  })

  it('says back what was typed without the page\'s markup characters', () => {
    expect(shownAs(' 2*x - {3}y ')).toBe('2×x − 3y')
  })

  it('offers the ² key only where the answer has a square', () => {
    expect(wantsSquareKey(ask('6x² + 2x'))).toBe(true)
    expect(wantsSquareKey(ask('6x^2'))).toBe(true)
    expect(wantsSquareKey(ask('10x + 4y'))).toBe(false)
    expect(wantsSquareKey({ kind: 'type', before: '', answer: 2, after: '' })).toBe(false)
    expect(wantsSquareKey({ kind: 'choose', wrong: [] })).toBe(false)
    expect(wantsSquareKey(undefined)).toBe(false)
  })
})

describe('typedReply, for either kind of step', () => {
  const numberStep: SolveStep = {
    move: 'Multiply by 3', line: '7 × 3 = 21',
    ask: { kind: 'type', before: '7 × 3 = ', answer: 21, after: '', wrong: [{ value: 10, why: '10 is 7 + 3.', misconception: 'added_instead_of_operating' }] },
  }

  it('marks numbers as the investigations always have', () => {
    expect(typedReply(numberStep, '21')).toEqual({ right: true, why: '', misconception: '', counted: true })
    expect(typedReply(numberStep, ' 10 ')).toEqual({ right: false, why: '10 is 7 + 3.', misconception: 'added_instead_of_operating', counted: true })
    expect(typedReply(numberStep, '22')).toEqual({ right: false, why: 'Multiply by 3, then work out the new number.', misconception: '', counted: true })
    expect(typedReply(numberStep, '7+3')).toEqual({ right: false, why: 'Work out 7+3, and type the single number it comes to.', misconception: '', counted: false })
    expect(typedReply(numberStep, 'abc')).toEqual({ right: false, why: 'abc is not a number.', misconception: '', counted: false })
    expect(typedReply(numberStep, '−21')?.right).toBe(false)
  })

  it('marks an expression step with the grader', () => {
    const s = step(ask('3a + 2b', [unlike]))
    expect(typedReply(s, '2b + 3a')?.right).toBe(true)
    expect(typedReply(s, '5ba')?.why).toBe(unlike.why)
  })

  it('says nothing to an empty box or a step that is not typed', () => {
    expect(typedReply(numberStep, '   ')).toBeNull()
    expect(typedReply(step(ask('3a')), '')).toBeNull()
    expect(typedReply({ move: 'm', line: 'l' }, '3')).toBeNull()
  })
})
