import { describe, it, expect } from 'vitest'
import {
  readRule, ruleResponse, ruleAnswer, ladderRowResponse, ladderSteps, powerValue, show,
  splitStepResponse, splitStepAnswer, splitRowResponse, rowValue, valueText,
  splitNameResponse, splitNameAnswer, splitRootName,
} from './ladder'
import type { Ladder, Split } from './ladder'
import { misconceptions } from '../../data/misconceptions'

// ─────────────────────────────────────────────────────────────────────────────
// The ladder's marking: the rule read from whatever the student wrote, and a
// response to every wrong row or rule that names what it did — without giving
// the number or the rule the student has yet to find.
// ─────────────────────────────────────────────────────────────────────────────

const ten: Ladder = { kind: 'ladder', label: 'l', intro: 'i', base: 10, up: [2, 3, 4], down: [1, 0, -1, -2, -3] }
const two: Ladder = { kind: 'ladder', label: 'l', intro: 'i', base: 2, up: [2, 3, 4], down: [1, 0, -1, -2] }
const known = new Set(misconceptions.map(m => m.id))

describe('reading the rule', () => {
  it.each([
    ['x10', '×', 10], ['× 10', '×', 10], ['*10', '×', 10], ['times by 10', '×', 10], ['multiply by ten', '×', 10],
    ['it gets 10 times bigger', '×', 10], ['100 x 10 = 1000', '×', 10], ['times 10, which adds a zero', '×', 10],
    ['take the number and times it by 10', '×', 10], ['x 1/10', '×', 0.1], ['double it', '×', 2],
    ['÷10', '÷', 10], ['/10', '÷', 10], ['divide by 10', '÷', 10], ['10 times smaller', '÷', 10], ['halve it', '÷', 2],
    ['+10', '+', 10], ['add 10', '+', 10], ['10 more', '+', 10],
    ['-10', '−', 10], ['− 10', '−', 10], ['take away 10', '−', 10], ['minus ten', '−', 10],
  ] as const)('reads "%s" as %s %d', (typed, op, k) => {
    expect(readRule(typed)).toEqual({ kind: 'op', op, k })
  })

  it.each([
    ['add a zero', 'zeroOn'], ['put a 0 on the end', 'zeroOn'], ['stick another nought on', 'zeroOn'],
    ['take off a zero', 'zeroOff'], ['remove a 0', 'zeroOff'],
    ['move the decimal point to the right', 'digits'], ['the digits move one place left', 'digits'],
    ['the power goes up by 1', 'power'], ['add 1 to the index', 'power'],
    ['times by 10 then divide by 10', 'mixed'],
  ] as const)('reads "%s" as %s', (typed, kind) => {
    expect(readRule(typed)).toEqual({ kind })
  })

  // "Triple" was taken going up but "third" was not coming down (review, 2026-12-22).
  it.each([
    ['third', '÷', 3], ['third it', '÷', 3], ['a third', '÷', 3], ['one third', '÷', 3], ['1 third of it', '÷', 3],
    ['a third of 81 = 27', '÷', 3], ['take a third of the number', '÷', 3], ['split it into thirds', '÷', 3],
    ['divide it into thirds', '÷', 3], ['times by a third', '×', 1 / 3], ['× one third', '×', 1 / 3],
    ['times by 1 third', '×', 1 / 3], ['divide by a third', '÷', 1 / 3], ['divide by 3, so a third', '÷', 3],
    ['a third, so divide by 3', '÷', 3], ['two thirds of it', '×', 2 / 3],
    ['half it', '÷', 2], ['it halves', '÷', 2], ['split in half', '÷', 2], ['cut it into halves', '÷', 2],
    ['times by a half', '×', 0.5], ['divide by half', '÷', 0.5],
    ['quarter it', '÷', 4], ['a tenth', '÷', 10], ['times by a tenth', '×', 0.1],
    ['triple', '×', 3], ['treble it', '×', 3], ['quadruple it', '×', 4],
  ] as const)('reads the words "%s" as %s %d', (typed, op, k) => {
    const r = readRule(typed)
    expect(r).toMatchObject({ kind: 'op', op })
    if (r?.kind === 'op') expect(r.k).toBeCloseTo(k, 9)
  })

  it('does not take a third off, or a third smaller, for a third of it', () => {
    for (const t of ['a third smaller', 'a third less', 'a third off', 'take away a third', 'add a third', '1 third less']) expect(readRule(t)).toBeNull()
  })

  it('marks a third right going down on the powers of 3, and only there', () => {
    const three: Ladder = { kind: 'ladder', label: 'l', intro: 'i', base: 3, up: [2, 3, 4], down: [1, 0] }
    for (const t of ['third', 'a third', 'third it', 'times by a third']) {
      expect(ruleResponse(three, 'down', t).right).toBe(true)
      expect(ruleResponse(three, 'up', t).right).toBe(false)
      expect(ruleResponse(two, 'down', t).right).toBe(false)
    }
    expect(ruleResponse(three, 'up', 'triple').right).toBe(true)
    expect(ruleResponse(three, 'down', 'triple').right).toBe(false)
    // Said back as a fraction, not 0.333333.
    expect(ruleResponse(three, 'down', 'divide by a third').why).toMatch(/^÷ \{1\/3\} is going up a row/)
    expect(ruleResponse(three, 'down', 'two thirds').why).toMatch(/^× \{2\/3\} would take 81 to 54, not 27/)
  })

  it('gives an operation with no number as one, and reads nothing from nonsense', () => {
    expect(readRule('multiply')).toEqual({ kind: 'op', op: '×', k: null })
    expect(readRule('')).toBeNull()
    expect(readRule('I do not know')).toBeNull()
  })
})

/** What students write, right and wrong, both ways. */
const WRITTEN = [
  'x10', '÷10', '+10', '-10', 'x100', '÷100', 'x2', '÷2', '+900', '-9000', 'x 0.1', '÷ 0.1', 'x0', '÷0',
  'add a zero', 'take off a zero', 'move the decimal point', 'the power goes up by 1', 'multiply', 'divide',
  'times by 10 then divide by 10', 'nonsense', '',
]

describe('the rule, up then down', () => {
  it('takes × b (or ÷ 1/b) going up and ÷ b (or × 1/b) going down, and nothing else', () => {
    const right = (b: Ladder, dir: 'up' | 'down') => WRITTEN.filter(t => ruleResponse(b, dir, t).right)
    expect(right(ten, 'up')).toEqual(['x10', '÷ 0.1'])
    expect(right(ten, 'down')).toEqual(['÷10', 'x 0.1'])
    expect(ruleResponse(two, 'up', 'double it').right).toBe(true)
    expect(ruleResponse(two, 'down', 'halve it').right).toBe(true)
    expect(ruleResponse(two, 'up', 'x10').right).toBe(false)
  })

  it('never gives away the rule being asked for, and answers every wrong one', () => {
    const problems: string[] = []
    for (const b of [ten, two]) {
      for (const dir of ['up', 'down'] as const) {
        // "× 10" but not "× 100" or "× 10.5"; a full stop after it still counts.
        const rule = new RegExp(`${dir === 'up' ? '×' : '÷'} ${b.base}(?!\\d|\\.\\d)`)
        for (const t of WRITTEN) {
          const r = ruleResponse(b, dir, t)
          if (r.right) continue
          if (r.why.trim().length < 15) problems.push(`${b.base} ${dir} "${t}": no response`)
          if (rule.test(r.why)) problems.push(`${b.base} ${dir} "${t}" gives the rule away: ${r.why}`)
          if (r.misconception && !known.has(r.misconception)) problems.push(`unknown misconception ${r.misconception}`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('names a jump that only fits two rows as one', () => {
    expect(ruleResponse(ten, 'up', '+900').why).toMatch(/takes 100 to 1000, but not 1000 to 10000/)
    expect(ruleResponse(ten, 'down', '-9000').why).toMatch(/takes 10000 to 1000, but not 1000 to 100/)
  })

  it('shows the rule, worked on two rows on screen, after two tries', () => {
    expect(ruleAnswer(ten, 'up')).toBe('Going up a row multiplies by 10: 100 × 10 = 1000.')
    expect(ruleAnswer(ten, 'down')).toMatch(/divides by 10.*10000 ÷ 10 = 1000\.$/)
  })
})

describe('the rows', () => {
  /** Wrong rows students type: off by a power, negative, multiplied, subtracted, nothing. */
  const wrongFor = (b: Ladder, n: number) => {
    const v = powerValue(b.base, n)
    return [v * b.base, v / b.base, -v, -(b.base ** Math.abs(n)), b.base * n, powerValue(b.base, n + 1) - b.base, 0, 7]
      .filter(w => Math.abs(w - v) > 1e-12)
  }

  it('answers every wrong row, without the row\'s own number in the answer', () => {
    const problems: string[] = []
    for (const b of [ten, two]) {
      for (const st of ladderSteps(b)) {
        if (st.kind !== 'row') continue
        const answer = show(powerValue(b.base, st.n))
        for (const w of wrongFor(b, st.n)) {
          const r = ladderRowResponse(b, st.n, String(+w.toFixed(8)))
          if ('unread' in r) { problems.push(`${b.base}^${st.n}: ${w} unread`); continue }
          if (r.right) { problems.push(`${b.base}^${st.n}: ${w} marked right`); continue }
          // The working names the base, so a row worth the base itself is exempt.
          const tokens: string[] = r.why.replace(/−/g, '-').match(/-?\d*\.?\d+/g) ?? []
          if (answer !== String(b.base) && tokens.includes(answer)) problems.push(`${b.base}^${st.n}: ${w} gives ${answer}: ${r.why}`)
          if (r.misconception && !known.has(r.misconception)) problems.push(`unknown misconception ${r.misconception}`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('names the slips the check question traps', () => {
    expect(ladderRowResponse(ten, -1, '-10')).toMatchObject({ right: false, misconception: 'sign_error' })
    expect(ladderRowResponse(ten, -2, '-20')).toMatchObject({ right: false, misconception: 'power_confused_with_multiply' })
    expect(ladderRowResponse(ten, 0, '0')).toMatchObject({ right: false, misconception: 'added_instead_of_operating' })
    expect(ladderRowResponse(ten, 3, '30')).toMatchObject({ right: false, misconception: 'power_confused_with_multiply' })
    expect(ladderRowResponse(ten, -2, '0.001')).toMatchObject({ right: false, why: expect.stringMatching(/twice/) })
  })

  it('reads thousands with commas, a leading point and a fraction, and asks for a worked-out number', () => {
    expect(ladderRowResponse(ten, 4, '10,000')).toMatchObject({ right: true })
    expect(ladderRowResponse(ten, -1, '.1')).toMatchObject({ right: true })
    expect(ladderRowResponse(ten, -2, '1/100')).toMatchObject({ right: true })
    expect(ladderRowResponse(two, -2, '0.25')).toMatchObject({ right: true })
    expect(ladderRowResponse(ten, -1, '1 ÷ 10')).toHaveProperty('unread')
    expect(ladderRowResponse(ten, 2, 'ten')).toHaveProperty('unread')
  })
})

describe('a ladder in another base', () => {
  const three: Ladder = { kind: 'ladder', label: 'l', intro: 'i', base: 3, up: [2, 3, 4], down: [1, 0, -1, -2], rules: ['down'] }

  it('asks only the rules it names', () => {
    expect(ladderSteps(three).filter(s => s.kind === 'rule')).toEqual([{ kind: 'rule', dir: 'down' }])
  })

  it('writes a negative power as a fraction, in the working and the row', () => {
    expect(valueText(three, -1)).toBe('{1/3}')
    expect(rowValue(three, -2)).toBe('{1/9}')
    expect(ladderRowResponse(three, -2, '-9')).toMatchObject({ right: false, why: expect.stringContaining('{1/3} ÷ 3') })
  })
})

describe('a row split into equal steps', () => {
  const nine: Split = { kind: 'split', label: 'l', intro: 'i', base: 9, parts: 2, after: 'a' }
  const eight: Split = { kind: 'split', label: 'l', intro: 'i', base: 8, parts: 3, after: 'a' }

  it('answers every wrong step with where it lands and which way to go, never with the step itself', () => {
    const problems: string[] = []
    for (const [b, r] of [[nine, 3], [eight, 2]] as const) {
      const giveaway = new RegExp(`× ${r}(?!\\d|\\.\\d)|= ${r}(?!\\d|\\.\\d)`)
      for (let k = 0; k <= b.base + 2; k += 0.5) {
        if (k === r) continue
        const reply = splitStepResponse(b, String(k))
        if ('unread' in reply) { problems.push(`${b.base} × ${k}: unread`); continue }
        if (reply.right) problems.push(`${b.base} × ${k}: right`)
        if (reply.why.length < 15) problems.push(`${b.base} × ${k}: no response`)
        if (giveaway.test(reply.why)) problems.push(`${b.base} × ${k} gives the step away: ${reply.why}`)
        if (reply.misconception && !known.has(reply.misconception)) problems.push(`unknown ${reply.misconception}`)
      }
    }
    expect(problems).toEqual([])
  })

  it('says which way to go, and names the whole row taken in one step', () => {
    expect(splitStepResponse(nine, '2')).toMatchObject({ why: expect.stringMatching(/takes 1 to 4, not 9\. Try a bigger number/) })
    expect(splitStepResponse(nine, '4')).toMatchObject({ why: expect.stringMatching(/takes 1 to 16, not 9\. Try a smaller number/) })
    expect(splitStepResponse(nine, '9')).toMatchObject({ why: expect.stringMatching(/whole row in one go/) })
    expect(splitStepResponse(eight, '3')).toMatchObject({ why: expect.stringMatching(/three times takes 1 to 27, not 8/) })
    expect(splitStepAnswer(eight)).toBe('Each step multiplies by 2: 2 × 2 × 2 = 8.')
  })

  it('takes each row between as the row below times the step, and names a fraction of the base', () => {
    expect(splitRowResponse(eight, 1, '2')).toMatchObject({ right: true })
    expect(splitRowResponse(eight, 2, '4')).toMatchObject({ right: true })
    expect(splitRowResponse(nine, 1, '4.5')).toMatchObject({ right: false, misconception: 'power_confused_with_multiply' })
    expect(splitRowResponse(eight, 2, '6')).toMatchObject({ right: false, why: expect.stringContaining('2 × 2') })
    expect(splitRowResponse(eight, 2, '2x2')).toHaveProperty('unread')
  })

  it('names a step bigger than the whole row, and a row climbed from the top', () => {
    // 27 for 9: the reviewer's trap (2026-12-05), as a step and as the row.
    expect(splitStepResponse(nine, '27')).toMatchObject({ right: false, why: expect.stringMatching(/more than the whole row/) })
    expect(splitRowResponse(nine, 1, '27')).toMatchObject({ right: false, why: expect.stringMatching(/^27 is 9 × 3: climbing up from 9¹/) })
    expect(splitRowResponse(eight, 1, '16')).toMatchObject({ right: false, why: expect.stringMatching(/from 8¹, the top row/) })
    expect(splitRowResponse(eight, 2, '32')).toMatchObject({ right: false, why: expect.stringMatching(/from 8¹, the top row/) })
  })
})

describe('naming the step', () => {
  const nine: Split = { kind: 'split', label: 'l', intro: 'i', base: 9, parts: 2, after: 'a' }
  const eight: Split = { kind: 'split', label: 'l', intro: 'i', base: 8, parts: 3, after: 'a' }
  const right = (b: Split, t: string) => {
    const r = splitNameResponse(b, t)
    return 'right' in r && r.right
  }

  it('takes the root\'s name however it is written, and only the right root', () => {
    for (const t of ['square root', 'Square Root', 'the square root', 'sqrt', '√9', 'squareroot', 'square-root']) {
      expect(right(nine, t), t).toBe(true)
    }
    for (const t of ['cube root', 'cubed root', 'cube-root', '∛8']) expect(right(eight, t), t).toBe(true)
    expect(right(nine, 'cube root')).toBe(false)
    expect(right(eight, 'square root')).toBe(false)
    expect(splitNameResponse(nine, '  ')).toHaveProperty('unread')
  })

  it('answers every wrong name without saying the right one', () => {
    const problems: string[] = []
    const WRONG = ['root', 'half', 'a third', 'quarter', 'fourth', 'a fifth', 'an eighth', 'tenth', 'squared', 'square',
      'cube', 'cubed', 'factor', 'divisor', 'multiple', 'the power', 'index', 'cube root', 'square root', 'times', 'nonsense']
    for (const b of [nine, eight, { ...nine, base: 16 }, { ...eight, base: 64 }]) {
      const name = splitRootName(b)
      for (const t of WRONG) {
        const r = splitNameResponse(b, t)
        if ('unread' in r) { problems.push(`${b.base} "${t}": unread`); continue }
        if (r.right) continue
        if (r.why.length < 15) problems.push(`${b.base} "${t}": no response`)
        if (r.why.toLowerCase().includes(name)) problems.push(`${b.base} "${t}" gives the name away: ${r.why}`)
        if (r.misconception && !known.has(r.misconception)) problems.push(`unknown ${r.misconception}`)
      }
    }
    expect(problems).toEqual([])
  })

  it('names a half or third taken as the root, and shows the name after two tries', () => {
    expect(splitNameResponse(nine, 'half')).toMatchObject({ right: false, misconception: 'power_confused_with_multiply' })
    // 3 is a third of 9: true, and not the reason.
    expect(splitNameResponse(nine, 'a third')).toMatchObject({ why: expect.stringMatching(/^3 is a third of 9, as it happens/) })
    expect(splitNameResponse(eight, 'a third')).toMatchObject({ why: expect.stringMatching(/^2 is not a third of 8: three 2s multiply/) })
    // Any fraction word, right or not (review, 2026-12-05: 4 is a quarter of 16).
    const sixteen: Split = { ...nine, base: 16 }
    expect(splitNameResponse(sixteen, 'quarter')).toMatchObject({
      right: false, misconception: 'power_confused_with_multiply', why: expect.stringMatching(/^4 is a quarter of 16, as it happens/),
    })
    expect(splitNameResponse(sixteen, 'a fifth')).toMatchObject({ why: expect.stringMatching(/^4 is not a fifth of 16/) })
    expect(splitNameResponse(sixteen, 'multiple')).toMatchObject({ why: expect.stringMatching(/other way round: 16 is a multiple of 4/) })
    expect(splitNameResponse(sixteen, 'divisor')).toMatchObject({ why: expect.stringMatching(/a factor of 16/) })
    expect(splitNameResponse(nine, 'root')).toMatchObject({ why: expect.stringMatching(/which one/) })
    expect(splitNameAnswer(nine)).toBe('3 is the square root of 9: 3 × 3 = 9, written √9 = 3.')
    expect(splitNameAnswer(eight)).toBe('2 is the cube root of 8: 2 × 2 × 2 = 8, written ∛8 = 2.')
  })
})
