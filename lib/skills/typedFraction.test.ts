import { describe, it, expect } from 'vitest'
import type { Block, NamedWrong, SolveStep, TypeFractionAsk } from '../../data/investigations/types'
import {
  fractionBoxes, fractionReply, hcf, lowestTerms, markFraction, parseFraction, readFraction, sameSize, splitFraction,
} from './typedFraction'
import { typedReply } from './typedExpression'
import { typedResponse } from './investigation'
import { blockNumbers } from './keypad'
import { checkBlock } from './blockRules'

// ─────────────────────────────────────────────────────────────────────────────
// The fraction box (simplifying fractions, 2027-01-02): two stacked boxes,
// marked as whole numbers. The simplest form is right, an equal fraction not
// yet simplified is told so without being told the number, a named fraction is
// matched exactly as written first, and a box that cannot be read is not a try.
// ─────────────────────────────────────────────────────────────────────────────

const box = (top: string, bottom: string) => ({ top, bottom })
const MOVE = 'Divide the top and the bottom by 3'

const lineBefore: NamedWrong<string> = { value: '6/9', why: '{6/9} is the line before, and 3 still goes into both.', misconception: 'answer_not_in_requested_form' }
const topOnly: NamedWrong<string> = { value: '2/9', why: '{2/9} divides only the top by 3.', misconception: '' }

const ask = (answer: string, wrong: NamedWrong<string>[] = [], extra: Partial<TypeFractionAsk> = {}): TypeFractionAsk =>
  ({ kind: 'type', fraction: true, before: '{6/9} = ', answer, after: '', wrong, ...extra })

describe('reading the two boxes', () => {
  it('reads two whole numbers, the bottom one above 0, and nothing else', () => {
    expect(readFraction('3', '4')).toEqual({ n: 3, d: 4 })
    expect(readFraction(' 12 ', '18')).toEqual({ n: 12, d: 18 })
    expect(readFraction('0', '5')).toEqual({ n: 0, d: 5 })
    // Improper fractions as typed.
    expect(readFraction('7', '6')).toEqual({ n: 7, d: 6 })
    for (const [t, b] of [['', '4'], ['3', ''], ['3', '0'], ['1.5', '4'], ['-3', '4'], ['3', 'x'], ['3/4', '']]) {
      expect(readFraction(t, b), `${t} over ${b}`).toBeNull()
    }
  })

  it('holds the two boxes as one string, and reads a fraction written out, as a step names it', () => {
    expect(fractionBoxes('3', '4')).toBe('3\n4')
    expect(splitFraction('3\n4')).toEqual(box('3', '4'))
    expect(splitFraction('\n4')).toEqual(box('', '4'))
    expect(splitFraction('3\n')).toEqual(box('3', ''))
    expect(splitFraction('3/4')).toEqual(box('3', '4'))
    expect(splitFraction(' 10 / 16 ')).toEqual(box('10', '16'))
    expect(splitFraction('')).toEqual(box('', ''))
    expect(parseFraction('10/16')).toEqual({ n: 10, d: 16 })
    expect(parseFraction('10')).toBeNull()
  })

  it('knows the lowest terms and the same size', () => {
    expect(hcf(24, 36)).toBe(12)
    expect(hcf(7, 9)).toBe(1)
    expect(lowestTerms({ n: 2, d: 3 })).toBe(true)
    expect(lowestTerms({ n: 6, d: 9 })).toBe(false)
    expect(sameSize({ n: 6, d: 9 }, { n: 2, d: 3 })).toBe(true)
    expect(sameSize({ n: 6, d: 8 }, { n: 2, d: 3 })).toBe(false)
  })
})

describe('marking a fraction', () => {
  it('takes the simplest form, and only that, by default', () => {
    expect(markFraction('2/3', box('2', '3'))).toEqual({ kind: 'right' })
    expect(markFraction('2/3', box('02', '3'))).toEqual({ kind: 'right' })
    expect(markFraction('2/3', box('4', '6'))).toEqual({ kind: 'unsimplified', typed: { n: 4, d: 6 } })
    expect(markFraction('2/3', box('3', '4'))).toEqual({ kind: 'other', typed: { n: 3, d: 4 } })
  })

  it('takes any equal fraction where the simplest form is not wanted: a working line before the simplifying', () => {
    expect(markFraction('5/6', box('5', '6'), { simplest: false })).toEqual({ kind: 'right' })
    expect(markFraction('5/6', box('10', '12'), { simplest: false })).toEqual({ kind: 'right' })
    expect(markFraction('7/6', box('14', '12'), { simplest: false })).toEqual({ kind: 'right' })
    expect(markFraction('5/6', box('5', '7'), { simplest: false }).kind).toBe('other')
  })

  it('matches a named fraction exactly as written, before it is compared by size', () => {
    // 6/9 is the answer's size, and named: its own words, not "not simplified".
    expect(markFraction('2/3', box('6', '9'), { wrong: [lineBefore] }))
      .toEqual({ kind: 'named', why: lineBefore.why, misconception: 'answer_not_in_requested_form' })
    // 4/6 is the same size as 6/9, but not as written: not that slip.
    expect(markFraction('2/3', box('4', '6'), { wrong: [lineBefore] }).kind).toBe('unsimplified')
    expect(markFraction('2/3', box('2', '9'), { wrong: [lineBefore, topOnly] }).kind).toBe('named')
    expect(markFraction('2/3', box('4', '18'), { wrong: [lineBefore, topOnly] }).kind).toBe('other')
  })

  it('does not read, or count, a box that is empty or holds no whole number, or a bottom of 0', () => {
    expect(markFraction('2/3', box('', '3'))).toEqual({ kind: 'unread', why: 'Type the top number (numerator) in the top box.' })
    expect(markFraction('2/3', box('2', ''))).toEqual({ kind: 'unread', why: 'Type the bottom number (denominator) in the bottom box.' })
    expect(markFraction('2/3', box('2.5', '3'))).toEqual({ kind: 'unread', why: '2.5 can\'t be read as a whole number. Type a whole number in each box.' })
    expect(markFraction('2/3', box('2', '-3'))).toEqual({ kind: 'unread', why: '−3 can\'t be read as a whole number. Type a whole number in each box.' })
    expect(markFraction('2/3', box('2', '0')).kind).toBe('unread')
  })
})

describe('a fraction step', () => {
  const step = (a: TypeFractionAsk): SolveStep => ({ move: MOVE, line: `${a.before}{${a.answer}}${a.after}`, ask: a })

  it('replies to each kind of answer, counting only the ones that could be read', () => {
    const a = ask('2/3', [lineBefore, topOnly])
    expect(fractionReply(a, MOVE, '2\n3')).toEqual({ right: true, why: '', misconception: '', counted: true })
    expect(fractionReply(a, MOVE, '6\n9')).toEqual({ right: false, why: lineBefore.why, misconception: 'answer_not_in_requested_form', counted: true })
    expect(fractionReply(a, MOVE, '4\n6')).toEqual({
      right: false,
      why: '{4/6} is the right size, but it isn\'t in its simplest form yet: a number bigger than 1 still goes into both 4 and 6.',
      misconception: 'answer_not_in_requested_form',
      counted: true,
    })
    expect(fractionReply(a, MOVE, '3\n4')).toEqual({ right: false, why: `${MOVE}.`, misconception: '', counted: true })
    expect(fractionReply(a, MOVE, '\n4')).toMatchObject({ right: false, counted: false })
  })

  it('never names the number that still goes into both, nor the answer, when a fraction is not simplified yet', () => {
    for (const k of [2, 3, 4, 5, 6, 7, 10, 12]) {
      const r = fractionReply(ask('2/3'), MOVE, fractionBoxes(String(2 * k), String(3 * k)))
      expect(r.why).not.toContain('{2/3}')
      expect(r.why).not.toMatch(new RegExp(`(?<!\\d)${k}(?!\\d)`))
      expect(r.why).toContain('simplest form')
    }
  })

  it('is sent to the fraction marker, and kept out of the number steps', () => {
    const s = step(ask('2/3', [lineBefore]))
    expect(typedReply(s, '2\n3')?.right).toBe(true)
    expect(typedReply(s, '6\n9')?.why).toBe(lineBefore.why)
    // The number marker and the keypad leave it alone.
    expect(typedResponse(s, 0.6667)).toEqual({ right: false, why: '', misconception: '' })
    expect(blockNumbers({ kind: 'solve', label: 'l', intro: 'i', start: 's', steps: [s] })).toEqual([])
  })
})

describe('the rules a fraction step keeps', () => {
  const solve = (s: SolveStep): Block => ({ kind: 'solve', label: 'l', intro: 'i', start: 's', steps: [s] })
  const problems = (a: TypeFractionAsk, line = `${a.before}{${a.answer}}${a.after}`) => {
    const out: string[] = []
    checkBlock(solve({ move: MOVE, line, ask: a }), 'b', out)
    return out
  }

  it('passes a step that keeps them', () => {
    expect(problems(ask('2/3', [lineBefore, topOnly]))).toEqual([])
    expect(problems(ask('10/12', [], { simplest: false }))).toEqual([])
  })

  it('needs the line to show the fraction stacked where the boxes are', () => {
    expect(problems(ask('2/3'), '{6/9} = 2/3')).toEqual(['b step 1: "{6/9} = [{2/3}]" is not "{6/9} = 2/3"'])
  })

  it('needs the answer written as the page writes it, in its simplest form unless any equal one will do', () => {
    expect(problems(ask('2 / 3'), '{6/9} = {2 / 3}')).toContain('b step 1: the answer 2 / 3 is not a fraction as the page writes it')
    expect(problems(ask('4/6'))).toContain('b step 1: the answer 4/6 is not in its simplest form')
    expect(problems(ask('0.6'), '{6/9} = {0.6}')).toContain('b step 1: the answer 0.6 is not a fraction as the page writes it')
  })

  it('needs every named fraction written as the page writes it, not the answer, named once, opened with itself, and answered as itself', () => {
    expect(problems(ask('2/3', [{ value: '2 /9', why: '{2 /9} divides only the top.', misconception: '' }])))
      .toContain('b step 1: 2 /9 is not a fraction as the page writes it')
    expect(problems(ask('2/3', [{ value: '2/3', why: '{2/3} is right really.', misconception: '' }])))
      .toContain('b step 1: a named wrong fraction, 2/3, is the answer')
    expect(problems(ask('10/12', [{ value: '5/6', why: '{5/6} is the simplest form.', misconception: '' }], { simplest: false })))
      .toContain('b step 1: a named wrong fraction, 5/6, is the answer\'s size')
    expect(problems(ask('2/3', [topOnly, topOnly]))).toContain('b step 1: 2/9 named twice')
    expect(problems(ask('2/3', [topOnly, { ...topOnly, why: '{2/9} again, said another way.' }]))).toContain('b step 1: 2/9 is not answered as itself')
    expect(problems(ask('2/3', [{ ...topOnly, why: 'That divides only the top by 3.' }]))).toContain('b step 1: the reply to 2/9 does not open with it')
    expect(problems(ask('2/3', [{ ...topOnly, why: 'short' }]))).toContain('b step 1: 2/9 has no response')
    expect(problems(ask('2/3', [{ ...topOnly, misconception: 'not_a_real_id' }]))).toContain('b step 1: unknown misconception "not_a_real_id"')
  })
})
