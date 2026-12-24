import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import ExamReview from '../../components/exam/ExamReview'
import type { QuestionRow } from './examPaper'
import { parsePaperSnapshot, rehydratePaper } from './examSession'

/**
 * A student writes their own exam_sessions row; their TEACHER opens it. So
 * nothing in the stored paper may reach the teacher's browser as code. These
 * follow the teacher page's own path: parse → rehydrate → <ExamReview>.
 */

const question = (over: Partial<QuestionRow> = {}): QuestionRow => ({
  id: 'q1',
  skill_ids: ['simple_arithmetic'],
  difficulty: 1,
  calculator: 'na',
  kind: 'mastery',
  marks: 1,
  question_type: 'numeric',
  parts: null,
  question_template: 'Work out {{a}} + 1',
  answer_template: '{{a+1}}',
  answer_type: 'numeric',
  tolerance: null,
  requires_simplest: false,
  traps: [],
  explanation: 'Add one.',
  image_url: null,
  parameters: { a: { type: 'integer', min: 1, max: 9 } } as any,
  ...over,
})

const multiPart = question({
  answer_template: '',
  parts: [
    { prompt: 'Double {{a}}.', skill_ids: ['simple_arithmetic'], answer_template: '{{a*2}}', answer_type: 'numeric', tolerance: null, requires_simplest: false, traps: [], marks: 1, kind: 'mastery', explanation: '' },
  ] as any,
})

function openAsTeacher(row: QuestionRow, stored: unknown) {
  // Through JSON, because that is what the database hands back.
  const snapshot = parsePaperSnapshot(JSON.parse(JSON.stringify(stored)))!
  const paper = rehydratePaper(snapshot, new Map([[row.id, row]]))
  const html = renderToStaticMarkup(createElement(ExamReview, {
    items: paper.items,
    results: paper.results,
    answers: paper.answers,
    score: { earned: 0, total: 1 },
    tier: 'foundation',
    mode: 'calc',
  }))
  return { paper, html }
}

const TAG = '<img src=x onerror="steal()">'

describe('a stored answer is shown as text, not markup', () => {
  it.each([
    ['single-part', question(), 'q1:0'],
    ['multi-part', multiPart, 'q1:0'],
  ])('escapes a tag typed into a %s answer', (_, row, key) => {
    const { html } = openAsTeacher(row, { questions: [{ id: 'q1', params: { a: 3 } }], answers: { [key]: TAG } })
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img src=x')
  })

  it('escapes a tag hidden in an answer that earns the missing-^ message', () => {
    // The comparison strips tags, so this still matches "x5" and the message
    // quotes what was typed.
    const row = question({ answer_type: 'expression', answer_template: 'x^5' })
    const { html } = openAsTeacher(row, {
      questions: [{ id: 'q1', params: { a: 3 } }], answers: { 'q1:0': `x${TAG}5` },
    })
    expect(html).toContain('Did you mean x^5?') // the message really fired
    expect(html).not.toContain('<img')
  })

  it('still shows an ordinary answer as it was typed', () => {
    const { html } = openAsTeacher(question(), { questions: [{ id: 'q1', params: { a: 3 } }], answers: { 'q1:0': '7' } })
    expect(html).toContain('Your answer: <strong>7</strong>')
  })
})

describe('a stored parameter name is never run as code', () => {
  const flag = globalThis as { __examReviewPwned?: boolean }
  afterEach(() => { delete flag.__examReviewPwned })

  it.each([
    ['single-part', question()],
    ['multi-part', multiPart],
  ])('ignores a code-bearing name on a %s question', (_, row) => {
    const { paper } = openAsTeacher(row, {
      questions: [{ id: 'q1', params: { a: 3, '{z=globalThis.__examReviewPwned=true}': 5 } }],
      answers: {},
    })
    expect(flag.__examReviewPwned).toBeUndefined()
    expect(paper.items[0].params).toEqual({ a: 3 }) // the real draw survives
  })
})
