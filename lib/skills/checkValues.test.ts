import { describe, it, expect } from 'vitest'
import { drawFresh, numbersIn, repeatsNumbers } from './checkValues'

describe('numbersIn', () => {
  it('reads pounds, pence, decimals and thousands out of text and HTML', () => {
    expect(numbersIn('<p>Share <strong>£4.20</strong> in the ratio 3 : 5</p>')).toEqual([4.2, 3, 5])
    expect(numbersIn('Sam has 1,100 g of flour and 900 g')).toEqual([1100, 900])
    expect(numbersIn('£4.20 is the same as £4.2')).toEqual([4.2, 4.2])
  })

  it('keeps numbers in a list apart, and reads none from plain words', () => {
    expect(numbersIn('3, 5 and 7')).toEqual([3, 5, 7])
    expect(numbersIn('What fraction are red?')).toEqual([])
  })

  it('reads a power as a number of its own, never joined to its base (2026-12-03)', () => {
    expect(numbersIn('5² = 25, 5¹ = 5')).toEqual([5, 2, 25, 5, 1, 5])
    expect(numbersIn('2⁻¹⁰')).toEqual([2, 10])
    // The section's 5² and the check's 5⁻²: the same two numbers.
    expect(repeatsNumbers('<p>Write <strong>5<sup>−2</sup></strong> as a fraction.</p>', 'the powers of 5: 5² = 25')).toBe(true)
  })

  it('reads an entity as its character, never as a number (review, 2026-12-24)', () => {
    // 18 published rows write a minus as &#8722;, read as 8722 until now.
    expect(numbersIn('Write 10<sup>&#8722;2</sup> as a decimal.')).toEqual([10, 2])
    expect(numbersIn('10&#x2212;3 &minus; 4&nbsp;cm')).toEqual([10, 3, 4])
    expect(numbersIn('5&#178;')).toEqual([5, 2])
    expect(repeatsNumbers('Write 10<sup>&#8722;2</sup> as a decimal.', 'the ladder: 10⁻² = 0.01')).toBe(true)
  })
})

describe('repeatsNumbers', () => {
  const stage = 'Amy and Ben share some money in the ratio 3 : 5. Ben gets £25. How much does Amy get?'

  it('catches the check drawn on the very numbers the section just worked', () => {
    // Seen live in ratio section 2 (2026-11-27).
    expect(repeatsNumbers('<p>Amy and Ben share some money in the ratio <strong>3 : 5</strong>.</p>'
      + '<p>Ben gets <strong>£25</strong>.</p><p>How much does Amy get?</p>', stage)).toBe(true)
  })

  it('lets through a check that only shares some of them', () => {
    expect(repeatsNumbers('In the ratio 3 : 5, Ben gets £40.', stage)).toBe(false)
    expect(repeatsNumbers('In the ratio 2 : 7, Ben gets £28.', stage)).toBe(false)
  })

  it('repeats nothing when the question has no numbers', () => {
    expect(repeatsNumbers('Which pack is better value?', stage)).toBe(false)
  })

  it('matches £4.20 with £4.2, and 1,100 with 1100', () => {
    expect(repeatsNumbers('£4.2 for 1100 g', 'It costs £4.20 for 1,100 g.')).toBe(true)
  })
})

describe('a root sign', () => {
  it('reads ∛ as the 3 the bank writes on its root, so ∛27 repeats <mroot> 27 and 3 (2026-12-21)', () => {
    expect(numbersIn('∛27')).toEqual([3, 27])
    const check = '<p>Work out <math><mroot><mn>27</mn><mn>3</mn></mroot></math></p>'
    expect(repeatsNumbers(check, 'Ravi works out ∛27')).toBe(true)
    expect(repeatsNumbers(check, 'Ravi works out ∛216')).toBe(false)
  })
})

describe('drawFresh', () => {
  const cubes = ['∛27', '∛216', '∛729', '∛1728'].map(q => ({ question: q }))
  /** Hands out the draws in order, round and round. */
  const inTurn = (from = 0) => { let k = from; return () => cubes[k++ % cubes.length] }

  it('skips a draw that repeats any one of the texts to avoid', () => {
    expect(drawFresh(inTurn(), ['the cubes: ∛27 ∛216']).question).toBe('∛729')
    // "Try another": the question just shown is one of them.
    expect(drawFresh(inTurn(), [null, '∛27']).question).toBe('∛216')
  })

  it('takes the first draw when nothing is to be avoided', () => {
    expect(drawFresh(inTurn(2), [undefined, null]).question).toBe('∛729')
  })

  it('settles for a repeat once every draw has been refused', () => {
    expect(drawFresh(() => cubes[0], ['∛27']).question).toBe('∛27')
  })

  it('keeps clear of the earliest texts when no draw clears them all (review, 2026-12-24)', () => {
    // Every draw is on screen somewhere — as under the indices table of cubes —
    // so the one kept is clear of the section's question, then of the rest in order.
    const onScreen = ['∛27 ∛216', '∛729', '∛1728']
    expect(drawFresh(inTurn(), onScreen).question).toBe('∛1728')
    expect(drawFresh(inTurn(3), ['∛1728', '∛27 ∛216 ∛729']).question).toBe('∛27')
  })
})

describe('a check against several pieces of a section (review, 2026-12-24)', () => {
  // The card above ratio's section 3 check works "2/5 of a class are boys … 2 : 3";
  // compared with the section's question alone, the check could draw it.
  const card = 'It works backwards too. If {2/5} of a class are boys, then 2 in every 5 are boys and the other 3 are '
    + 'girls — so boys to girls is 2 : 3, not 2 : 5.'
  const check = { question: '<p>2/5 of the counters are red. The rest are blue. Write down the ratio of red to blue.</p>' }
  const fresh = { question: '<p>4/7 of the counters are red. The rest are blue. Write down the ratio of red to blue.</p>' }

  it('refuses a draw whose numbers are all in one piece of the section', () => {
    let k = 0
    const draw = () => [check, fresh][k++ % 2]
    expect(drawFresh(draw, ['The ratio of boys to girls is 3 : 5.', card]).question).toBe(fresh.question)
  })

  it('compares each piece on its own: numbers spread across two are not a repeat', () => {
    expect(repeatsNumbers('What is the gradient of y = 2x + 5?', 'y = 2x + 1')).toBe(false)
    expect(repeatsNumbers('What is the gradient of y = 2x + 5?', 'c = 5')).toBe(false)
  })
})
