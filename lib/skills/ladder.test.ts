import { describe, it, expect } from 'vitest'
import { readRule, ruleResponse, ruleAnswer, ladderRowResponse, ladderSteps, powerValue, show } from './ladder'
import type { Ladder } from './ladder'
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
