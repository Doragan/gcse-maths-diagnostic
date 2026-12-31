import { describe, it, expect } from 'vitest'
import { ruleReply } from './typedRule'
import type { RuleAsk } from '../../data/investigations/types'

// A sequence's term-to-term rule in the student's own words (lib/skills/typedRule.ts).

const DOWN: RuleAsk = { kind: 'rule', before: 'Rule: ', op: '−', by: 7, terms: [23, 16, 9, 2] }
const UP: RuleAsk = { kind: 'rule', before: 'Rule: ', op: '+', by: 4, terms: [3, 7, 11, 15] }
const TIMES: RuleAsk = { kind: 'rule', before: 'Rule: ', op: '×', by: 3, terms: [2, 6, 18, 54] }

describe('a typed term-to-term rule', () => {
  it('takes the right rule however it is said', () => {
    const refused = [
      'subtract 7', 'Subtract 7.', '-7', '−7', '- 7', 'minus 7', 'take away 7', 'takeaway 7', 'take 7 away', 'subtract seven', 'subtracting 7 each time',
      'goes down by 7', 'it goes down in 7s', 'down 7', 'going down by seven', 'decrease by 7', 'decreases by 7 every time', '7 less', 'add -7', '+ -7', '+(−7)',
      'you take away 7 from each term', 'keep subtracting 7', 'drops by 7', 'x - 7',
    ].filter(t => !ruleReply(DOWN, t).right)
    expect(refused).toEqual([])
    expect(['add 4', '+4', '+ 4', 'plus 4', 'goes up by 4', 'up in 4s', '4 more', 'increase by 4', 'add four'].filter(t => !ruleReply(UP, t).right)).toEqual([])
    expect(['multiply by 3', 'x3', '×3', 'times 3', 'times by three', 'triple it', '* 3'].filter(t => !ruleReply(TIMES, t).right)).toEqual([])
  })

  it('answers the slips the step used to offer as choices', () => {
    expect(ruleReply(DOWN, '7').why).toBe('7 is how much each step is, but not whether to add it or take it away.')
    for (const t of ['it goes down', 'decreasing', 'goes down each time']) {
      expect(ruleReply(DOWN, t).why, t).toBe('That is true of the sequence, but it does not say how much by.')
    }
    for (const t of ['n - 7', 'n−7']) expect(ruleReply(DOWN, t).why, t).toContain('The first term would be 1 − 7 = −6, and here it is 23.')
    // The nth term itself is true of the sequence, and still not this rule.
    for (const t of ['30 - 7n', '-7n + 30']) expect(ruleReply(DOWN, t), t).toMatchObject({ right: false, why: expect.stringContaining('one term to get the next') })
  })

  it('tries any other rule on the terms', () => {
    expect(ruleReply(DOWN, 'add 7')).toMatchObject({ right: false, why: 'Adding 7 would take 23 to 30, not 16.', misconception: 'sign_error' })
    expect(ruleReply(DOWN, 'goes up by 7').why).toBe('Adding 7 would take 23 to 30, not 16.')
    expect(ruleReply(DOWN, 'subtract -7').why).toBe('Adding 7 would take 23 to 30, not 16.')
    expect(ruleReply(DOWN, 'subtract 6').why).toBe('Subtracting 6 would take 23 to 17, not 16.')
    expect(ruleReply(DOWN, 'divide by 7').why).toBe('Dividing by 7 would take 23 to about 3.29, not 16.')
    expect(ruleReply(DOWN, 'subtract').why).toBe('Subtract how much? Put the number in too.')
    expect(ruleReply(TIMES, 'multiply').why).toBe('Multiply by how much? Put the number in too.')
    expect(ruleReply(DOWN, 'divide by 0').why).toBe('Nothing can be divided by 0.')
    expect(ruleReply(TIMES, 'add 4').why).toBe('Adding 4 takes 2 to 6, but it takes 6 to 10, not 18.')
    expect(ruleReply(DOWN, 'it goes up').why).toBe('This sequence goes down: 23 to 16.')
  })

  it('asks again for what it cannot read, without counting it', () => {
    for (const t of ['dunno', '?', 'the pattern']) expect(ruleReply(DOWN, t), t).toMatchObject({ right: false, counted: false })
  })
})
