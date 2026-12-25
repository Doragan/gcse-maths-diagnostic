import { describe, it, expect } from 'vitest'
import type { Block, DrawBarAsk, SolveStep, TypeExpressionAsk } from '../../data/investigations/types'
import { checkBlock } from './blockRules'
import { barChart, barToDraw } from './chartFigures'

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

describe('a drawing step\'s rules', () => {
  const chart = barChart({ scale: { unit: 5, every: 2 }, counts: 'c', bars: [{ name: 'Mon', squares: null }] })
  const wrong = { value: 15, why: '15 reads the scale wrong.', misconception: 'misread_the_scale' }
  const problemsOf = (ask: Partial<DrawBarAsk>, more: object = {}) => {
    const out: string[] = []
    checkBlock({
      kind: 'solve', label: 'l', intro: 'i', start: 's', ...more,
      steps: [{ move: 'Draw it', line: 'Up to 30', ask: { kind: 'draw', prompt: 'Draw', grid: barToDraw(chart, 0, 30), wrong: [wrong], ...ask } }],
    } as Block, 'here', out)
    return out
  }

  it('passes one that keeps them', () => {
    expect(problemsOf({})).toEqual([])
  })

  it('needs a bar that can be drawn: on a line, and on the chart', () => {
    for (const h of [0, 32, 45]) expect(problemsOf({ grid: barToDraw(chart, 0, h) })).toContain(`here step 1: the bar wanted, ${h} high, cannot be drawn`)
    for (const h of [0, 45]) expect(problemsOf({ wrong: [{ ...wrong, value: h }] })).toContain(`here step 1: a bar ${h} high cannot be drawn`)
  })

  it('refuses a named wrong bar that is the right one, or named twice, or answered as another', () => {
    expect(problemsOf({ wrong: [{ ...wrong, value: 30 }] })).toContain('here step 1: a named wrong bar is the right one')
    const twice = problemsOf({ wrong: [wrong, { ...wrong, why: '15 again, never seen.' }] })
    expect(twice).toEqual(expect.arrayContaining(['here step 1: a wrong bar named twice', 'here step 1: a bar 15 high is not answered as itself']))
  })

  it('needs words to say what to draw, a response, and a known misconception', () => {
    expect(problemsOf({ prompt: ' ' })).toContain('here step 1: nothing says what to draw')
    expect(problemsOf({ wrong: [{ value: 15, why: 'no', misconception: 'made_up' }] }))
      .toEqual(expect.arrayContaining(['here step 1: a bar 15 high has no response', 'here step 1: unknown misconception "made_up"']))
  })

  it('needs a chart in the bars mode, with the one bar', () => {
    expect(problemsOf({ grid: { ...barToDraw(chart, 0, 30), mode: 'points' } })).toContain('here step 1: a drawing step is one bar on a chart')
  })

  it('refuses a chart and a figure on one block', () => {
    expect(problemsOf({}, { chart })).toEqual([])
    expect(problemsOf({}, { chart, figure: () => chart })).toEqual(['here: a chart and a figure'])
  })
})

describe('a second example opened in a solution', () => {
  /** A solution of two steps, the second example opened at step ${opensAt + 1}, and that step asked or not. */
  const solution = (opensAt: number, asked = false): Block => {
    const steps: SolveStep[] = [
      { move: 'Multiply', line: '3p × 4q = 12pq' },
      { move: 'Multiply', line: '2x × 5x = 10x²' },
    ]
    if (asked) steps[1] = { ...steps[1], ask: { kind: 'choose', wrong: [{ line: '2x × 5x = 7x', why: '7x adds the numbers.', misconception: '' }] } }
    steps[opensAt] = { ...steps[opensAt], opens: opensAt === 0 ? 'Simplify 3p × 4q' : 'Simplify 2x × 5x' }
    return { kind: 'solve', label: 'l', intro: 'i', start: 'Simplify 3p × 4q', steps }
  }
  const problems = (b: Block) => { const out: string[] = []; checkBlock(b, 'here', out); return out }

  it('passes one opened part way, on a step shown', () => {
    expect(problems(solution(1))).toEqual([])
  })

  it('refuses one opened at the first step, where the question already opens it', () => {
    expect(problems(solution(0))).toEqual(['here: the first step opens an example, but the question already does'])
  })

  it('refuses a second picture with no second example', () => {
    const b = solution(1)
    if (b.kind !== 'solve') throw new Error('not a solution')
    const figure = () => barChart({ scale: { unit: 5, every: 2 }, counts: 'c', bars: [] })
    const withFigure = (k: number): Block => ({ ...b, steps: b.steps.map((s, j) => (j === k ? { ...s, opensFigure: figure } : s)) })
    expect(problems(withFigure(1))).toEqual([])
    expect(problems(withFigure(0))).toEqual(['here step 1: a second picture with no second example'])
  })

  it('refuses one opened on a step the student is asked', () => {
    expect(problems(solution(1, true))).toEqual(['here step 2: a step that opens an example is asked'])
  })
})
