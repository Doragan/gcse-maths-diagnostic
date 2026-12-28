import { describe, it, expect } from 'vitest'
import { checkAnswer } from './answerChecker'
import { finalValue, oneNumber, shiftPoint, shortUnits, tidyTyped } from './typedAnswer'

// Every pair here was marked the other way on 2026-12-27, found by sweeping the
// live bank with scripts/audit-awkward-answers.ts, unless it says "still".

type Type = Parameters<typeof checkAnswer>[2]
type Trap = { answer: string, response: string }
const check = (typed: string, answer: string, type: Type = 'numeric', traps: Trap[] = [], simplest = false, tol = 0) =>
  checkAnswer(typed, answer, type, tol, traps, simplest)
const right = (type: Type, answer: string, typed: string[], simplest = false) => {
  for (const t of typed) expect(check(t, answer, type, [], simplest).correct, `${t} for ${answer}`).toBe(true)
}
const wrong = (type: Type, answer: string, typed: string[], simplest = false) => {
  for (const t of typed) expect(check(t, answer, type, [], simplest).correct, `${t} for ${answer}`).toBe(false)
}

describe('numeric: an answer that only contains the right number', () => {
  it('is wrong when it is a different value', () => {
    wrong('numeric', '11', ['√11', 'sqrt(11)', '11²', '11^2', '11 × 2', '11*2', '11 + 12', '11 ÷ 2', '11x', '11π', '11√2', '11:2', '11/0', '11 million', '11k', '11 squared', '11 ± 5', '> 11', '11.0.6'])
  })
  it('is wrong when it offers a choice of values', () => {
    wrong('numeric', '11', ['11 or 12', '12 or 11', '11 and 12', '11, 12', '11 to 12', '11-12', '11 / 12', 'x = 10 or x = 11', '11 remainder 2', '11 or more'])
    wrong('numeric', '34', ['3,4'])
  })
  it('does not earn the feedback of a trap it only contains', () => {
    expect(check('√5', '11', 'numeric', [{ answer: '5', response: 'five' }]).trap).toBeNull()
  })
  it('still takes words and units round the number', () => {
    right('numeric', '11', ['about 11', '11 books', '11 oranges', '11 kids', '11 each', 'x is 11', 'Answer: 11', '(11)', '11.', '+11'])
    right('numeric', '1234.5', ['1,234.5', '1 234.5'])
    right('numeric', '13.4', ['13.4 (3 sf)', '13.4 to 1 d.p.', '13.4 (1dp)'])
    right('numeric', '£2 million', ['£2 million'])
  })
})

describe('numeric: the same number typed another way', () => {
  it('reads fraction characters, and a fraction with a unit after it', () => {
    right('numeric', '0.75 kg', ['3/4 kg', '¾ kg', '¾kg'])
    right('numeric', '2.5', ['2½', '2 ½', '2 1/2', '5⁄2'])
  })
  it('marks the value at the end of the working', () => {
    right('numeric', '11', ['14 - 3 = 11', 'x = 14 - 3 = 11', '22/2 = 11', '11 = x'])
    wrong('numeric', '14', ['14 - 3 = 11'])
  })
  it('reads every dash as a minus', () => {
    right('numeric', '-7', ['—7', '‐7', '‑7', '- 7', 'minus 7'])
    wrong('numeric', '7', ['—7', 'minus 7'])
  })
  it('does not take standard form for a number: some questions ask for it written out', () => {
    wrong('numeric', '630000', ['6.3 × 10^5', '6.3 x 10⁵'])
  })
  it('knows pounds from pence', () => {
    right('numeric', '£2.50', ['250p', '250 pence', '£2.50', '2.50'])
    right('numeric', '125p', ['£1.25', '125', '125p'])
    wrong('numeric', '£50', ['50p'])
    wrong('numeric', '125p', ['£125'])
  })
})

describe('units, spelled out', () => {
  const clean = (answer: string, typed: string[]) => {
    for (const t of typed) {
      const r = check(t, answer)
      expect(r.correct, t).toBe(true)
      expect(r.unitsIssue, t).toBeUndefined()
    }
  }
  it('costs no mark for the right unit in words', () => {
    clean('5 kg', ['5 kilograms', '5 kilos', '5kgs'])
    clean('5 cm', ['5 centimetres', '5 centimeters', '(5) cm'])
    clean('5 cm²', ['5 square centimetres', '5 cm squared', '5 sq cm', '5cm2'])
    clean('5 m²', ['5m2', '5 square metres'])
    clean('5 cm³', ['5 cubic centimetres', '5 cm cubed'])
    clean('5 litres', ['5 l', '5L', '5 ltr'])
    clean('5 mph', ['5 miles per hour'])
    clean('5 km/h', ['5 kph', '5 km per hour', '5 kilometres per hour'])
    clean('5 m/s', ['5 metres per second', '5 ms^-1', '5 m/sec'])
    clean('5 m/s²', ['5 m/s/s', '5 ms^-2', '5 metres per second squared'])
    clean('5 g/cm³', ['5 grams per cm cubed', '5 g per cm³'])
  })
  it('still notices the wrong one, and now in words too', () => {
    for (const [answer, typed] of [
      ['5 g', '5 kilograms'], ['5 m', '5 centimetres'], ['5 litres', '5 millilitres'], ['5 cm²', '5 cm'],
      ['5 cm²', '5 square metres'], ['5 m/s²', '5 m/s'], ['5 km', '5 metres'],
    ]) expect(check(typed, answer).unitsIssue, typed).toBe('wrong')
  })
  it('does not read a letter in algebra as a unit', () => {
    expect(check('5+2×m', '5+2m', 'expression').unitsIssue).toBeUndefined()
    wrong('expression', 'n + 7', ['n + 7m'])
  })
})

describe('fraction', () => {
  it('reads the same fraction typed another way', () => {
    right('fraction', '2/5', ['⅖', '2⁄5', '(2)/(5)', '(2/5)', '2 over 5', '2/5.', '= 2/5', 'P(A) = 2/5', 'P(A or B) = 2/5', '4/10 = 2/5', '2/5 kg'], true)
    right('fraction', '-1/3', ['-(1/3)', '1/-3', '—1/3'])
    right('fraction', '3 2/5', ['3⅖', '3 and 2/5'])
  })
  it('compares two fractions exactly', () => {
    wrong('fraction', '3/20', ['8/53'])
    wrong('fraction', '3/28', ['8/75'])
    right('fraction', '3/20', ['6/40'])
  })
  it('refuses a whole number with something after it', () => {
    wrong('fraction', '4/1', ['4/1x', '4/1 + 1', '4/1 or 1/97', '4/1/2'])
  })
  it('still sends an unsimplified fraction back', () => {
    expect(check('(4/10)', '2/5', 'fraction', [], true).simplestIssue).toBe(true)
  })
})

describe('ratio', () => {
  it('reads the ratio at the end, and "to"', () => {
    right('ratio', '3:7', ['3 to 7', '3∶7', 'A:B = 3:7', '6:14 = 3:7', '3cm:7cm'], true)
  })
  it('refuses a part with something else on it', () => {
    wrong('ratio', '3:7', ['3:7x', '3:7²', '3:7+1', '3:7π'])
    expect(check('24π:36π', '2:3', 'ratio').correct).toBe(true)
  })
})

describe('coordinate', () => {
  it('reads a point however it is punctuated', () => {
    right('coordinate', '(-1, 2)', ['[-1, 2]', '(-1; 2)', '(-1 2)', '-1 2', 'B(-1, 2)', 'B = (-1, 2)', 'x = -1 and y = 2', 'x = -1 y = 2', '(-1, 2).'])
    right('coordinate', '(5, -4)', ['(5 -4)', '5, -4'])
  })
  it('goes by the letters when they are given', () => {
    right('coordinate', '(-1, 2)', ['y = 2, x = -1'])
    wrong('coordinate', '(-1, 2)', ['y = -1, x = 2'])
  })
  it('refuses a coordinate with something else on it', () => {
    wrong('coordinate', '(-1, 2)', ['(-1, 2+1)', '(-1, 2 or 97)', '(-1x, 2y)', '(2, -1)'])
  })
})

describe('set', () => {
  it('reads a list however it is joined', () => {
    right('set', '-5, 5', ['-5 and 5', '5 or -5', '-5 & 5', 'x = -5, x = 5', 'x = -5 or x = 5', '±5', 'x = ±5', '-5, +5', '[-5, 5]', '(-5, 5)', '-5, 5.', '—5, 5'])
    wrong('set', '-5, 5', ['5', '-5', '-5, 5, 6'])
  })
  it('keeps OR when it is one of the items', () => {
    right('set', 'OC, OR, SC', ['SC, OR, OC', 'SC, OR and OC'])
    wrong('set', 'OC, OR, SC', ['OC, SC', 'OC and SC'])
  })
})

describe('expression', () => {
  it('takes solutions however they are joined', () => {
    right('expression', 'x = −2 or x = −1', ['x = -1, x = -2', 'x = -2 and x = -1', 'x = -2 or -1', 'x = -2, -1', '-2, -1', 'x=-2 x=-1'])
    right('expression', 'x = 5, y = 6', ['y = 6 and x = 5', 'x = 5 y = 6', 'x = 5; y = 6'])
    wrong('expression', 'x = −2 or x = −1', ['x = -2', 'x = 2 or x = 1', '-2, 1', 'x = -2, x = -1, x = 3'])
    wrong('expression', 'x = 5, y = 6', ['x = 6, y = 5', '5, 6'])
  })
  it('reads an inequality whole', () => {
    wrong('expression', 'x ≤ -2', ['x ≤ -2x', 'x ≤ -2 or x = 97'])
    right('expression', 'x ≤ -2', ['x =< -2', '-2 => x'])
    right('expression', '-2 < x ≤ 3', ['3 ≥ x > -2'])
    wrong('expression', '-2 < x ≤ 3', ['-2 ≤ x ≤ 3', '3 ≤ x < -2'])
  })
  it('ignores punctuation round the answer, and reads other power signs', () => {
    right('expression', '24m^2', ['24m**2', '24m^(2)', '24m².', '= 24m²'])
  })
})

describe('exact', () => {
  it('reads the same form typed another way', () => {
    right('exact', 'x² + 12x + 27', ['27 + 12x + x^2', 'x^2 + 12·x + 27', 'y = x² + 12x + 27'], true)
    right('exact', 'x < 9', ['9 > x', 'x < 9.0'], true)
    right('exact', '3√6', ['3sqrt6', '3 root 6', '3 × √6'], true)
    right('exact', '144π cm²', ['π × 144 cm²', '144 pi cm^2'])
    right('exact', '(2, 4)', ['2, 4'], true)
    right('exact', 'D, C, A, B', ['D C A B', 'DCAB', 'D; C; A; B', 'd then c then a then b'], true)
    right('exact', 'B', ['Shop B', '"B"', 'b.'])
  })
  it('still marks the form and the order', () => {
    wrong('exact', '(x + 3)² + 2', ['x² + 6x + 11'], true)
    wrong('exact', 'x < 9', ['x > 9', '9 < x', 'x ≤ 9'], true)
    wrong('exact', 'D, C, A, B', ['B, A, C, D', 'D, C, A'], true)
    wrong('exact', 'B', ['A', 'not B', 'A or B'])
  })
  it('reads standard form with other signs, or after its working', () => {
    right('exact', '2.4 × 10<sup>4</sup>', ['2.4 · 10^4', '2.4 ⋅ 10^4', '2.4*10**4', '2.4 × 10^+4', '= 2.4 x 10^4', '24 x 10^3 = 2.4 x 10^4'], true)
    right('exact', '9 × 10<sup>10</sup>', ['9 x 10^10 m'])
    wrong('exact', '2.4 × 10<sup>4</sup>', ['24 × 10^3', '24000', '2.4 × 10^5'], true)
  })
})

describe('an answer whose last places are zeros', () => {
  const T = '{{round(30*t/360*2*Math.PI*r,2)}} cm'
  const ctx = { assessed: false, rounded: true }
  const at = (typed: string) => checkAnswer(typed, '11 cm', 'numeric', 0, [], false, T, null, null, ctx)
  it('is right to the places it was rounded to, not to the nearest whole', () => {
    expect(at('12 cm').correct).toBe(false)
    expect(at('10.2 cm').correct).toBe(false)
    expect(at('11.00 cm').correct).toBe(true)
    expect(at('10.9956 cm').correct).toBe(true)
  })
})

describe('the readers', () => {
  it('tidyTyped leaves a decimal written with a raised point alone', () => {
    expect(tidyTyped('2·5')).toBe('2·5')
    expect(tidyTyped('½x')).toBe('(1/2)x')
    expect(tidyTyped('x^(2)3')).toBe('x^(2)3')
  })
  it('finalValue leaves several answers alone', () => {
    expect(finalValue('x = 2 or x = 3')).toBe('x = 2 or x = 3')
    expect(finalValue('x = 2, y = 3')).toBe('x = 2, y = 3')
    expect(finalValue('1,200 - 200 = 1,000')).toBe('1,000')
  })
  it('oneNumber gives the bare number or nothing', () => {
    expect(oneNumber('-1,234.5kg', '-1,234.5 kg')).toBe('-1234.5')
    expect(oneNumber('2_1/3cm', '2 1/3 cm')).toBe('2_1/3')
    expect(oneNumber('', '')).toBeNull()
  })
  it('shiftPoint moves the point exactly', () => {
    expect([shiftPoint('250', -2), shiftPoint('5', -2), shiftPoint('1.25', 2), shiftPoint('1.5', 2), shiftPoint('-7', -1)])
      .toEqual(['2.50', '0.05', '125', '150', '-0.7'])
  })
  it('shortUnits reads long names whole', () => {
    expect(shortUnits('5 kilograms')).toBe('5 kg')
    expect(shortUnits('5 square centimetres')).toBe('5 cm²')
  })
})
