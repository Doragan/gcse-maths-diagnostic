import { describe, expect, it } from 'vitest'
import {
  FLAG_SCORE, hasReasonMarker, numericShare, proseWordCount, reasonBeforeWorking, scoreExplanation, toPlain,
} from './explanationQuality'

// Calibration: the y-intercept question on understanding_straight_line_graphs
// (507b069f), rendered for a = 4, b = 7. OLD is the wording that restated the
// rule; NEW is the rewrite (scripts/rewrite-line-graph-explanations.ts).
const OLD = 'Using the equation y = mx + c, c is the y-intercept.<br>So the y-intercept of y = 4x + 7 is 7.'
const NEW = 'The y-intercept is where the line crosses the y-axis, and every point on the y-axis '
  + 'has x = 0. So the question is really: what is y when x = 0?<br>'
  + 'y = 4 × 0 + 7 = 0 + 7 = 7<br>'
  + 'The 4x term disappears, because anything multiplied by 0 is 0. That is why the '
  + 'y-intercept is always the number on its own — the c in y = mx + c — whatever the '
  + 'gradient happens to be.<br><strong>7</strong>'
const TRAPS = [
  'The y-intercept is the constant term (the number on its own), not the gradient. In y = mx + c, c is the y-intercept.',
  'The y-intercept is where the line crosses the y-axis. Substitute x = 0: y = 4 × 0 + 7 = 7.',
]

describe('scoreExplanation — calibration', () => {
  it('flags the old restate-the-rule wording', () => {
    const s = scoreExplanation({ explanation: OLD, trapResponses: TRAPS, difficulty: 2 })
    expect(s.score).toBeGreaterThanOrEqual(FLAG_SCORE)
    expect(s.signals.hasReason).toBe(false)
    expect(s.signals.ruleOpener).toBe(true)
  })

  it('scores the rewrite at zero', () => {
    const s = scoreExplanation({ explanation: NEW, trapResponses: TRAPS, difficulty: 2 })
    expect(s.score).toBe(0)
    expect(s.signals.reasonBeforeWorking).toBe(true)
  })

  it('a reason-first harder explanation is not flagged', () => {
    const s = scoreExplanation({
      explanation: 'Parallel lines have the SAME gradient, so the new line also has gradient 3.<br>'
        + 'It passes through (0, 5), so c = 5.<br>y = 3x + 5',
      trapResponses: [], difficulty: 3,
    })
    expect(s.score).toBeLessThan(FLAG_SCORE)
  })
})

describe('scoreExplanation — signals', () => {
  it('notices a trap that carries the reason the explanation lacks', () => {
    const s = scoreExplanation({
      explanation: '3 × 8x = 24x and 3 × 3 = 9, so the answer is 24x + 9',
      trapResponses: ['You need to multiply 3 by each term inside the brackets separately.'],
      difficulty: 1,
    })
    expect(s.signals.reasonTrap).toBe(0)
    expect(s.flags).toContain('trap#0 gives a reason')
  })

  it('does not credit a trap with a reason when the explanation already has one', () => {
    const s = scoreExplanation({
      explanation: 'Multiply every term in the bracket by 3: 24x + 9',
      trapResponses: ['You need to multiply 3 by each term inside the brackets separately.'],
      difficulty: 1,
    })
    expect(s.signals.reasonTrap).toBeNull()
  })

  it('weights easy questions above hard ones with the same text', () => {
    const e = { explanation: '2 × 5 = 10', trapResponses: [] }
    const d1 = scoreExplanation({ ...e, difficulty: 1 }).score
    const d3 = scoreExplanation({ ...e, difficulty: 3 }).score
    const d5 = scoreExplanation({ ...e, difficulty: 5 }).score
    expect(d1).toBeGreaterThan(d3)
    expect(d3).toBeGreaterThan(d5)
    expect(scoreExplanation({ ...e, difficulty: null }).score).toBe(d3)
  })

  it('a reason that only comes after the working costs less than none at all', () => {
    const after = scoreExplanation({ explanation: 'x = 180 − 50 = 130, because angles on a line add to 180.', trapResponses: [], difficulty: 3 })
    const none = scoreExplanation({ explanation: 'x = 180 − 50 = 130.', trapResponses: [], difficulty: 3 })
    expect(after.flags).toContain('reason only after working')
    expect(after.score).toBeLessThan(none.score)
  })
})

describe('text helpers', () => {
  it('toPlain strips tags, keeps line breaks, decodes entities and superscripts', () => {
    expect(toPlain('a<br>b &#247; c&nbsp;<strong>d</strong>')).toBe('a\nb ÷ c d')
    expect(toPlain('9.5 × 10<sup>4</sup>')).toBe('9.5 × 10^4')
  })

  it('counts prose words and the working share', () => {
    expect(proseWordCount('Area = 9 × 8 = 72 m²')).toBe(1)
    expect(numericShare('9 × 8 = 72')).toBe(1)
    expect(numericShare('')).toBe(0)
  })

  it('reason markers are whole words, not substrings', () => {
    expect(hasReasonMarker('because it is')).toBe(true)
    expect(hasReasonMarker('Becausewise')).toBe(false)
    expect(hasReasonMarker('Add 10 to both sides: 5x = 30.')).toBe(false)
  })

  it('reasonBeforeWorking reads the text up to the first equals sign', () => {
    expect(reasonBeforeWorking('Every point on the y-axis has x = 0.')).toBe(true)
    expect(reasonBeforeWorking('y = 3 × 0 + 7 = 7, because every point has x = 0')).toBe(false)
  })
})
