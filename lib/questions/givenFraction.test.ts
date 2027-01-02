import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { checkAnswer, checkerAdvice } from './answerChecker'
import { checkMultiBlank } from './multiBlank'
import { givenFraction, simplifyingProgress } from './givenFraction'
import { renderMultiPartQuestion, renderQuestion } from './paramEngine'
import { buildItem, gradeUnits, type QuestionRow } from '../exam/examPaper'

const grade = (typed: string, answer: string, given: string | null | undefined, traps: { answer: string; response: string }[] = []) =>
  checkAnswer(typed, answer, 'fraction', null, traps, true, undefined, undefined, undefined, undefined, given)

describe('givenFraction: the fraction a question hands over to be simplified', () => {
  it('finds one drawn by frac(), on every draw', () => {
    for (let s = 0; s < 3; s++) {
      const r = renderQuestion('<p>Write {{frac([48,36,60][s], [84,90,84][s])}} in its simplest form.</p>', "{{['4/7','2/5','5/7'][s]}}", [], null, {}, { s })
      expect(r.givenFraction).toBe(['48/84', '36/90', '60/84'][s])
    }
  })

  it('finds one typed with a slash, and one that simplifies to a whole number', () => {
    expect(givenFraction('Simplify 48/84 fully.', '4/7')).toBe('48/84')
    expect(givenFraction('Simplify 12 / 4.', '3')).toBe('12/4')
  })

  it('finds none where the student has to find the fraction', () => {
    expect(givenFraction('Write 40p as a fraction of £2. Give your answer in its simplest form.', '1/5')).toBeNull()
    const r = renderQuestion('Work out {{frac(1,6)}} + {{frac(1,3)}}', '1/2', [], null, {}, {})
    expect(r.givenFraction).toBeNull()
  })

  it('ignores a printed fraction that is already in its simplest form, a date, and a zero', () => {
    expect(givenFraction('P(red) = 3/5. What is P(red)?', '3/5')).toBeNull()
    expect(givenFraction('On 4/6/2026 it rained.', '2/3')).toBeNull()
    expect(givenFraction('The ratio 3.4/6 is given.', '2/3')).toBeNull()
    expect(givenFraction('Simplify 0/4', '0')).toBeNull()
    expect(givenFraction('Simplify 4/0', '4')).toBeNull()
  })

  it('leaves a conversion to a mixed number alone: dividing is not the advice there', () => {
    expect(givenFraction('Write 14/6 as a mixed number.', '2 1/3')).toBeNull()
  })

  it('reads a part from its own prompt and the stem, and a blank from its own', () => {
    const r = renderMultiPartQuestion('Here is {{frac(18, 48)}}.', [
      { prompt: 'Simplify it.', answer_template: '3/8', traps: [], explanation: null },
      { prompt: 'Work out its half.', answer_template: '3/16', traps: [], explanation: null },
      { prompt: 'Simplify:', answer_template: '', traps: [], explanation: null, blanks: [{ label: 'A', prompt: '{{frac(6,8)}}', answer_template: '3/4', traps: [] }] },
    ], {}, {})
    expect(r.parts.map(p => p.givenFraction)).toEqual(['18/48', null, null])
    expect(r.parts[2].blanks?.[0].givenFraction).toBe('6/8')
  })
})

describe('what the grader says on a question that gave the fraction', () => {
  it('does not say "almost" to the question\'s own fraction', () => {
    const r = grade('48/84', '4/7', '48/84')
    expect(r).toMatchObject({ correct: false, noProgress: true, trap: null })
    expect(r.simplestIssue).toBeUndefined()
    expect(r.message).toBe('Not quite. 48/84 is the fraction you were given. Divide the top and the bottom by a number that goes into both.')
  })

  it('tells a student whose numbers grew that they grew', () => {
    const r = grade('96/168', '4/7', '48/84')
    expect(r).toMatchObject({ correct: false, noProgress: true })
    expect(r.message).toMatch(/^Not quite\. 96\/168 is the right size, but its numbers are bigger than in 48\/84/)
  })

  it('credits every part-simplified fraction with the start it is, and counts the mistake', () => {
    for (const typed of ['24/42', '16/28', '12/21', '8/14']) {
      const r = grade(typed, '4/7', '48/84')
      expect(r, typed).toMatchObject({ correct: false, simplestIssue: true, trap: { response: '', misconception: 'answer_not_in_requested_form' } })
      expect(r.noProgress, typed).toBeUndefined()
      expect(r.message, typed).toBe(`Not there yet. ${typed} is the right size, but a number bigger than 1 still goes into both ${typed.split('/').join(' and ')}.`)
    }
  })

  it('never gives the answer or the number to divide by', () => {
    for (const typed of ['48/84', '96/168', '24/42', '16/28', '12/21', '8/14']) {
      const m = grade(typed, '4/7', '48/84').message
      const own = [...typed.split('/'), '48', '84', '1']
      for (const n of m.match(/\d+/g) ?? []) expect(own, `${typed}: ${n}`).toContain(n)
    }
  })

  it('changes nothing else: right answers, wrong answers and their traps', () => {
    const traps = [{ answer: '7/4', response: 'Upside down.' }]
    for (const typed of ['4/7', '7/4', '3/7', '0.57']) {
      expect(grade(typed, '4/7', '48/84', traps), typed).toEqual(grade(typed, '4/7', null, traps))
    }
    expect(grade('4/7', '4/7', '48/84').correct).toBe(true)
    expect(grade('0.75', '3/4', '9/12')).toEqual(grade('0.75', '3/4', null))
  })

  it('keeps "almost" where the student found the fraction themselves', () => {
    for (const given of [null, undefined]) {
      const r = grade('40/200', '1/5', given)
      expect(r).toMatchObject({ correct: false, simplestIssue: true, trap: null })
      expect(r.message).toMatch(/^Almost/)
    }
  })

  it('accepts it where the question never asked for the simplest form', () => {
    expect(checkAnswer('48/84', '4/7', 'fraction', null, [], false, undefined, undefined, undefined, undefined, '48/84').correct).toBe(true)
  })

  it('leaves a mixed number typed for an improper one to the old message', () => {
    expect(simplifyingProgress('1_2/4', '12/8')).toBeNull()
  })

  it('reaches the surfaces that show only advice, and a table of blanks', () => {
    for (const typed of ['48/84', '24/42']) {
      const r = grade(typed, '4/7', '48/84')
      expect(checkerAdvice(r, '4/7')).toBe(r.message)
    }
    const { blanks } = checkMultiBlank([{ label: 'A', student: '48/84', answer: '4/7', answer_type: 'fraction', tolerance: null, requires_simplest: true, traps: [], givenFraction: '48/84' }])
    expect(blanks[0].message).toMatch(/is the fraction you were given/)
  })
})

describe('mini-exam marks', () => {
  const row = (over: Partial<QuestionRow>): QuestionRow => ({
    id: 'q', skill_ids: ['simplifying_fractions'], difficulty: 2, calculator: 'non_calc', kind: 'mastery', marks: 3,
    question_type: 'free', question_template: 'Write {{frac(48, 84)}} in its simplest form.', answer_template: '4/7',
    answer_type: 'fraction', tolerance: null, requires_simplest: true, traps: [], explanation: null, parameters: {}, image_url: null, parts: null,
    ...over,
  } as unknown as QuestionRow)
  const marks = (q: QuestionRow, typed: string) => {
    const item = buildItem(q, 1)
    const { earned, unknown } = gradeUnits([item], { [item.units[0].key]: typed })
    return { earned, unknown }
  }

  it('pays nothing for the question copied out, and the method for a real start', () => {
    expect(marks(row({}), '48/84')).toEqual({ earned: 0, unknown: 0 })
    expect(marks(row({}), '96/168')).toEqual({ earned: 0, unknown: 0 })
    expect(marks(row({}), '24/42')).toEqual({ earned: 2, unknown: 0 })
    expect(marks(row({}), '4/7')).toEqual({ earned: 3, unknown: 0 })
  })

  it('marks a table of blanks the same way', () => {
    const q = row({
      question_template: 'Simplify each fraction.', marks: null,
      parts: [{
        prompt: '', answer_template: '', answer_type: 'multi_blank', tolerance: null, traps: [], explanation: null, skill_ids: ['simplifying_fractions'], kind: 'mastery', marks: 3,
        blanks: [{ label: 'A', prompt: '{{frac(48, 84)}}', answer_template: '4/7', answer_type: 'fraction', tolerance: null, requires_simplest: true, traps: [], marks: 3 }],
      }],
    } as unknown as Partial<QuestionRow>)
    expect(marks(q, '48/84')).toEqual({ earned: 0, unknown: 0 })
    expect(marks(q, '4/7')).toEqual({ earned: 3, unknown: 0 })
  })

  it('still pays the method where the student found the fraction', () => {
    expect(marks(row({ question_template: 'Write 40p as a fraction of £2.', answer_template: '1/5' }), '40/200')).toEqual({ earned: 2, unknown: 0 })
  })
})

describe('every surface a student answers on passes the given fraction', () => {
  // Optional, like the rounding context: a surface that forgets it compiles
  // and quietly goes back to "Almost".
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p)
    }
  }
  for (const d of ['app', 'components', 'lib']) walk(join(process.cwd(), d))

  it('on every call that passes a rounding context', () => {
    const missing: string[] = []
    let seen = 0
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      for (const m of src.matchAll(/\bcheckAnswer\(/g)) {
        let depth = 0, i = m.index! + 'checkAnswer'.length
        for (; i < src.length; i++) {
          if (src[i] === '(') depth++
          else if (src[i] === ')' && --depth === 0) break
        }
        const call = src.slice(m.index!, i + 1)
        if (!/roundingContext\(|\brounding\b/.test(call)) continue
        seen++
        if (!/\bgiven(Fraction)?\b/.test(call)) missing.push(`${f}: ${call.slice(0, 80)}`)
      }
      if (/rounding: roundingContext\(/.test(src) && !/givenFraction: /.test(src)) missing.push(`${f}: blanks`)
    }
    expect(seen).toBeGreaterThan(8)
    expect(missing).toEqual([])
  })
})
