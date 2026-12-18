import { describe, it, expect } from 'vitest'
import type { Block, TypeExpressionAsk } from '../../data/investigations/types'
import { checkBlock } from './blockRules'

// ─────────────────────────────────────────────────────────────────────────────
// The rules a solution's expression step keeps (simplifying expressions,
// 2026-12-16). Number steps are held by every investigation's own walk.
// ─────────────────────────────────────────────────────────────────────────────

function problemsWith(ask: Partial<TypeExpressionAsk>, line = '3a + 2b + a = 4a + 2b'): string[] {
  const block: Block = {
    kind: 'solve', label: 'l', intro: 'i', start: 's',
    steps: [{
      move: 'Collect the like terms',
      line,
      ask: {
        kind: 'type', expression: true, before: '3a + 2b + a = ', answer: '4a + 2b', after: '',
        wrong: [{ value: '6ab', why: '6ab puts unlike terms into one.', misconception: 'combined_unlike_terms' }],
        ...ask,
      },
    }],
  }
  const problems: string[] = []
  checkBlock(block, 'here', problems)
  return problems
}

describe('an expression step\'s rules', () => {
  it('passes a step that keeps them', () => {
    expect(problemsWith({})).toEqual([])
  })

  it('needs the box where the answer goes in the line', () => {
    expect(problemsWith({}, '3a + 2b + a = 2b + 4a')).toEqual(['here step 1: "3a + 2b + a = [4a + 2b]" is not "3a + 2b + a = 2b + 4a"'])
  })

  it('needs an answer the grader can read as algebra, so other forms of it are recognised', () => {
    // Three letters in a row are past the equivalence reader: 10bab would be marked only as text.
    expect(problemsWith({ answer: '10abb', before: '' }, '10abb')).toContain('here step 1: the grader cannot read the answer 10abb as algebra')
  })

  it('refuses a named wrong answer that is the answer in another form, or that the grader cannot read', () => {
    expect(problemsWith({ wrong: [{ value: '2b + 4a', why: 'the same thing again', misconception: '' }] }))
      .toContain('here step 1: a named wrong answer, 2b + 4a, is equal to the answer')
    expect(problemsWith({ wrong: [{ value: 'ab12', why: 'cannot be read at all', misconception: '' }] }))
      .toContain('here step 1: the grader cannot read ab12')
  })

  it('refuses one named twice, in two forms', () => {
    expect(problemsWith({
      wrong: [
        { value: '6ab', why: '6ab puts unlike terms into one.', misconception: '' },
        { value: '6ba', why: '6ba puts unlike terms into one.', misconception: '' },
      ],
    })).toContain('here step 1: 6ba named twice')
  })

  it('needs every named wrong answer answered as itself', () => {
    // A trap the grader matches to an earlier one gets the earlier one's words.
    expect(problemsWith({
      wrong: [
        { value: '6ab', why: '6ab puts unlike terms into one.', misconception: '' },
        { value: '6ab', why: 'a second response nobody sees.', misconception: '' },
      ],
    })).toContain('here step 1: 6ab is not answered as itself')
  })

  it('needs a response and a known misconception for each', () => {
    expect(problemsWith({ wrong: [{ value: '6ab', why: 'short', misconception: 'not_a_real_one' }] }))
      .toEqual(expect.arrayContaining(['here step 1: 6ab has no response', 'here step 1: unknown misconception "not_a_real_one"']))
  })
})
