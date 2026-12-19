import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { checkAnswer, checkerAdvice } from './answerChecker'
import { answerIsRounded, roundingContext, unroundedProbes, type RoundingContext } from './rounding'
import { renderQuestion, renderMultiPartQuestion } from './paramEngine'

// The round-it nudge credited answers it should not (found 2026-12-18/19):
//   - on a rounding question, the raw calculator display (13.94166667 for a
//     bill share "to the nearest penny") was marked correct and moved rounding
//     mastery;
//   - on an EXACT answer, a value merely near it was "unrounded": 39.54 for a
//     bound of 39.5, and 0.28 for P(A or B) = 0.3, over the author's own trap.

const grade = (
  student: string,
  expected: string,
  ctx?: RoundingContext,
  traps: { answer: string; response: string; misconception?: string | null }[] = [],
  tol = 0,
) => checkAnswer(student, expected, 'numeric', tol, traps, false, undefined, undefined, undefined, ctx)

const ROUNDED_NOT_ASSESSED: RoundingContext = { assessed: false, rounded: true }
const ROUNDED_ASSESSED: RoundingContext = { assessed: true, rounded: true }
const EXACT: RoundingContext = { assessed: false, rounded: false }

describe('the round-it nudge, where the answer is a rounding nobody is testing', () => {
  it('still accepts the full value with the nudge (a cone volume to 2 dp)', () => {
    const r = grade('209.4395102', '209.44', ROUNDED_NOT_ASSESSED)
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/remember to round your answer to 2 decimal places/)
  })

  it('keeps the old behaviour when the caller passes no context', () => {
    const r = grade('13.94166667', '13.94')
    expect(r.correct).toBe(true)
    expect(r.message).toMatch(/remember to round/)
  })
})

describe('rule 2: rounding is the skill under test', () => {
  it('marks the raw calculator value WRONG, with its own message', () => {
    const r = grade('13.94166667', '13.94', ROUNDED_ASSESSED)
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/remember to round/)
    expect(r.message).toMatch(/^Not quite — 13\.94166667 is what you get if you stop before rounding/)
    expect(r.trap?.misconception).toBe('answer_not_in_requested_form')
  })

  it('shows its message on surfaces that only show advice', () => {
    const r = grade('13.94166667', '13.94', ROUNDED_ASSESSED)
    expect(checkerAdvice(r, '13.94')).toBe(r.message)
  })

  it('still accepts the correctly rounded answer', () => {
    expect(grade('13.94', '13.94', ROUNDED_ASSESSED).correct).toBe(true)
    expect(grade('£13.94', '£13.94', ROUNDED_ASSESSED).correct).toBe(true)
  })

  it('lets an authored trap for that exact value speak first — the student is wrong either way', () => {
    const traps = [{ answer: '13.9417', response: 'Authored words for this value.' }]
    const r = grade('13.9417', '13.94', ROUNDED_ASSESSED, traps)
    expect(r.correct).toBe(false)
    expect(r.message).toBe('Authored words for this value.')
  })

  it('keeps the one-out-in-the-last-place message for a wrong rounding', () => {
    const r = grade('13.95', '13.94', ROUNDED_ASSESSED)
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/one out in the last decimal place/)
  })

  it('is not rescued by the good-estimate-of-π acceptance', () => {
    // 1.3002 rounds to 1.3 AND matches 3.142 for π, which on its own is accepted.
    const r = checkAnswer('1.3002', '1.3', 'numeric', 0, [], false, '{{round(Math.PI * r * r, 1)}}',
      undefined, undefined, ROUNDED_ASSESSED)
    expect(r.correct).toBe(false)
    expect(r.message).toMatch(/stop before rounding/)
  })

  it('escapes what the student typed before echoing it', () => {
    const r = grade('13.9417<b>', '13.94', ROUNDED_ASSESSED)
    expect(r.message).not.toContain('<b>')
  })
})

describe('rule 3: the answer is exact, so "rounds to it" is only "near it"', () => {
  it('marks a value near a bound wrong (39.54 for 39.5)', () => {
    const r = grade('39.54', '39.5', EXACT)
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/round/i)
  })

  it('lets the author’s trap fire on 0.28 for P(A or B) = 0.3 (7168c1d6)', () => {
    const traps = [{ answer: '0.28', response: '0.28 is what you get if you multiply the probabilities.' }]
    const r = grade('0.28', '0.3', EXACT, traps)
    expect(r.correct).toBe(false)
    expect(r.message).toBe('0.28 is what you get if you multiply the probabilities.')
  })

  it('says nothing about rounding the wrong way on an exact answer either', () => {
    const r = grade('0.4', '0.3', EXACT)
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/round/i)
  })

  it('still accepts the exact answer itself', () => {
    expect(grade('0.3', '0.3', EXACT).correct).toBe(true)
    expect(grade('39.50', '39.5', EXACT).correct).toBe(true)
  })

  it('also refuses it on a rounding question whose answer happens to be exact', () => {
    const r = grade('3.54', '3.5', { assessed: true, rounded: false })
    expect(r.correct).toBe(false)
    expect(r.message).not.toMatch(/stop before rounding/)
  })
})

describe('answerIsRounded', () => {
  const is = (answerTemplate: string, renderedAnswer: string, unroundedValue: number, text = '') =>
    answerIsRounded({ answerTemplate, renderedAnswer, unroundedValue, text })

  it('is true when round() changed the value on this draw', () => {
    expect(is('{{round(167.3 / 12, 2)}}', '13.94', 13.941666666)).toBe(true)
  })

  it('is false when round() only tidied float noise', () => {
    expect(is('{{round(0.1 + 0.2, 2)}}', '0.3', 0.30000000000000004)).toBe(false)
  })

  it('is false when round() left an exact value alone, whatever the wording asks', () => {
    // The question's numbers came out exact on this draw.
    expect(is('{{round(a / 2, 1)}}', '3.5', 3.5, 'Give your answer to 1 decimal place.')).toBe(false)
  })

  it('is false with no round() and no rounding asked for (a bound, a probability)', () => {
    expect(is('{{L + 0.5}}', '39.5', 39.5, 'measured to the nearest cm. Find the upper bound.')).toBe(false)
    expect(is('{{(a + b) / 10}}', '0.3', 0.3, 'Find P(A or B).')).toBe(false)
  })

  it('trusts the wording when the template rounds out of its sight', () => {
    expect(is('{{(x).toFixed(2)}}', '13.94', 13.94, 'Give your answer to 2 decimal places.')).toBe(true)
    expect(is('{{[13.94, 7.25][i]}}', '13.94', 13.94, 'Give your answer to the nearest penny.')).toBe(true)
  })

  it('does not read a rounding of the DATA as one of the answer', () => {
    expect(is('{{[39.5, 7.5][i]}}', '39.5', 39.5, 'A shelf is 39 cm long, measured to the nearest cm. Find its upper bound.')).toBe(false)
  })

  it('lets the wording decide when the template also floors or truncates', () => {
    expect(is('{{round(Math.floor(x * 10) / 10, 1)}}', '3.4', 3.4, 'Give your answer to 1 decimal place.')).toBe(true)
    expect(is('{{round(Math.floor(x * 10) / 10, 1)}}', '3.4', 3.4, '')).toBe(false)
  })

  it('treats an amount of money as rounded to the penny', () => {
    expect(is('£{{(p * 1.05).toFixed(2)}}', '£4492.80', 4492.8)).toBe(true)
  })

  it('falls back to the wording when the template could not be re-evaluated', () => {
    expect(is('{{round(x, 2)}}', '13.94', NaN, 'Give your answer to 2 d.p.')).toBe(true)
    expect(is('{{round(x, 2)}}', '13.94', NaN, '')).toBe(false)
  })
})

describe('roundingContext', () => {
  it('is assessed for rounding, significant figures and estimating', () => {
    for (const s of ['rounding', 'significant_figures', 'estimating']) {
      expect(roundingContext([s], true).assessed, s).toBe(true)
    }
  })

  it('is not assessed for bounds, or for skills that only use a rounding', () => {
    expect(roundingContext(['upper_and_lower_bounds'], true).assessed).toBe(false)
    expect(roundingContext(['volume_of_a_sphere'], true).assessed).toBe(false)
    expect(roundingContext(null, true).assessed).toBe(false)
  })

  it('counts any one skill of several', () => {
    expect(roundingContext(['percentages', 'rounding'], true).assessed).toBe(true)
  })

  it('assumes a rounding when the renderer did not say', () => {
    expect(roundingContext([], undefined).rounded).toBe(true)
    expect(roundingContext([], false).rounded).toBe(false)
  })
})

describe('the renderer says whether its answer is a rounding', () => {
  it('a bill share to the nearest penny is rounded', () => {
    const r = renderQuestion(
      'A bill of £{{t}} is shared between 12 people. Give each share to the nearest penny.',
      '{{round(t / 12, 2)}}', [], null, {}, { t: 167.3 },
    )
    expect(r.answer).toBe('13.94')
    expect(r.answerRounded).toBe(true)
  })

  it('an upper bound is exact', () => {
    const r = renderQuestion('A shelf is {{L}} cm long, to the nearest cm. Find its upper bound.',
      '{{L + 0.5}}', [], null, {}, { L: 39 })
    expect(r.answer).toBe('39.5')
    expect(r.answerRounded).toBe(false)
  })

  it('sees Math.round(x * 1000) / 1000 as a rounding too (8bccad20, an iteration to 3 d.p.)', () => {
    const r = renderQuestion('Find x₂. Give your answer to 3 decimal places.',
      '{{Math.round(((c + a) / b + a) / b * 1000) / 1000}}', [], null, {}, { a: 5, b: 3, c: 1 })
    expect(r.answer).toBe('2.333')
    expect(r.answerRounded).toBe(true)
  })

  it('a Math.round that leaves the value alone is exact', () => {
    const r = renderQuestion('Find x₂.', '{{Math.round(((c + a) / b + a) / b * 1000) / 1000}}', [], null, {}, { a: 1, b: 2, c: 3 })
    expect(r.answer).toBe('1.5')
    expect(r.answerRounded).toBe(false)
  })

  it('a round() that tidies float noise leaves the answer exact', () => {
    const r = renderQuestion('Find P(A or B).', '{{round(a / 10 + b / 10, 2)}}', [], null, {}, { a: 1, b: 2 })
    expect(r.answer).toBe('0.3')
    expect(r.answerRounded).toBe(false)
  })

  it('parts and blanks read the stem and their own prompt for the wording', () => {
    const r = renderMultiPartQuestion(
      'A bill of £{{t}} is shared between 12 people.',
      [
        { prompt: 'Work out each share. Give your answer to the nearest penny.', answer_template: '{{(t / 12).toFixed(2)}}', traps: [], explanation: null },
        { prompt: 'How much is the bill?', answer_template: '{{t}}', traps: [], explanation: null },
        {
          prompt: 'Fill in the table.', answer_template: '', traps: [], explanation: null,
          blanks: [{ label: 'A', prompt: 'One share, with your answer to 1 decimal place:', answer_template: '{{(t / 12).toFixed(1)}}', traps: [] }],
        },
      ],
      {}, { t: 167.3 },
    )
    expect(r.parts[0].answerRounded).toBe(true)
    expect(r.parts[1].answerRounded).toBe(false)
    expect(r.parts[2].blanks?.[0].answerRounded).toBe(true)
  })
})

describe('unroundedProbes', () => {
  it('sits either side of the answer, inside its last place', () => {
    expect(unroundedProbes('13.94', '')).toEqual(['13.944', '13.936'])
  })

  it('takes the last place from the wording when it names one', () => {
    // 3500 to 2 s.f. has a last place of 100, which its digits cannot say.
    expect(unroundedProbes('3500', 'Give your answer to 2 significant figures.')).toEqual(['3540', '3460'])
  })

  it('is empty when there is no number', () => {
    expect(unroundedProbes('none', '')).toEqual([])
  })

  it('every probe is marked wrong on a rounding question, right with the nudge elsewhere', () => {
    for (const p of unroundedProbes('13.94', '')) {
      expect(grade(p, '13.94', ROUNDED_ASSESSED).correct, p).toBe(false)
      expect(grade(p, '13.94', ROUNDED_NOT_ASSESSED).correct, p).toBe(true)
    }
  })

  it('catches a tolerance wide enough to let them in', () => {
    const passes = unroundedProbes('13.94', '').some(p => grade(p, '13.94', ROUNDED_ASSESSED, [], 0.005).correct)
    expect(passes).toBe(true)
  })
})

describe('every surface a student answers on tells the grader about rounding', () => {
  // The context is an optional argument, so a surface that forgets it compiles
  // and quietly keeps the old leniency. Read every call instead.
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p)
    }
  }
  for (const d of ['app', 'components', 'lib']) walk(join(process.cwd(), d))

  /** Each `checkAnswer(…)` call in a file, as its full argument text. */
  const calls = (src: string): string[] => {
    const out: string[] = []
    for (const m of src.matchAll(/\bcheckAnswer\(/g)) {
      let depth = 0, i = m.index! + 'checkAnswer'.length
      for (; i < src.length; i++) {
        if (src[i] === '(') depth++
        else if (src[i] === ')' && --depth === 0) break
      }
      out.push(src.slice(m.index!, i + 1))
    }
    return out
  }

  // Calls that rightly pass none, each with its reason.
  const EXEMPT: [string, RegExp][] = [
    // The definition itself.
    ['lib/questions/answerChecker.ts', /^checkAnswer\(\s*studentAnswer: string/],
    // An expression answer: rounding never applies.
    ['lib/skills/typedExpression.ts', /'expression'/],
    // A follow-through value, computed from the student's own earlier answer.
    ['lib/questions/multiBlank.ts', /inAnswerFrame/],
    // The admin form's blank self-grade: the canonical answer against itself.
    ['components/admin/QuestionForm.tsx', /b\.answer, b\.answer/],
  ]

  it('passes a rounding context on every call', () => {
    const missing: string[] = []
    let seen = 0
    for (const f of files) {
      const rel = f.slice(process.cwd().length + 1).replace(/\\/g, '/')
      for (const call of calls(readFileSync(f, 'utf8'))) {
        seen++
        if (EXEMPT.some(([file, re]) => file === rel && re.test(call))) continue
        if (!/roundingContext\(|\brounding\b/.test(call)) missing.push(`${rel}: ${call.slice(0, 80)}`)
      }
    }
    expect(seen).toBeGreaterThan(10)
    expect(missing).toEqual([])
  })
})
