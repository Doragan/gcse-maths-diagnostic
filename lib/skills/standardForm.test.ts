import { describe, it, expect } from 'vitest'
import type { Block, SolveStep, TypeStandardFormAsk } from '../../data/investigations/types'
import {
  boxes, groupedNumber, inRange, numberText, ordinaryText, readBoxes, readDecimal, readPower, readStandardForm,
  sameValue, sfText, standardFormReply, sup, timesTen,
} from './standardForm'
import { typedReply } from './typedExpression'
import { typedResponse } from './investigation'
import { checkBlock } from './blockRules'
import { workedExamples } from '../../data/workedExamples'
import { allDraws } from './investigation'

// ─────────────────────────────────────────────────────────────────────────────
// Marking a typed step that takes a number in standard form (standard form,
// 2026-12-20): two boxes, compared exactly; the number box beside it reading
// 52 000 and 52,000; and the number, expression and clock steps otherwise
// marked as they were.
// ─────────────────────────────────────────────────────────────────────────────

const sign = { value: '3.7 × 10⁵', why: '3.7 × 10⁵ is what you get if you leave the minus off.', misconception: 'sign_error' }
const zeros = { value: '3.7 × 10⁻⁴', why: '3.7 × 10⁻⁴ is what you get if you count the zeros.', misconception: 'converted_with_the_wrong_factor' }

const ask = (answer: string, wrong: TypeStandardFormAsk['wrong'] = []): TypeStandardFormAsk => ({
  kind: 'type', standardForm: true, before: '0.000037 = ', answer, after: '', wrong,
})
const MOVE = 'Count the places the point moves'
/** As the page writes a big number: its groups joined by a space that never breaks. */
const nb = (s: string) => s.replace(/ /g, '\u00a0')
const reply = (typed: string, a = ask('3.7 × 10⁻⁵', [sign, zeros])) => standardFormReply(a, MOVE, typed)

describe('a number held exactly', () => {
  it('reads figures and a point, trimmed of the zeros at both ends, so one value is held one way', () => {
    expect(readDecimal('3.4')).toEqual({ negative: false, digits: '34', exp: -1 })
    expect(readDecimal('3.40')).toEqual(readDecimal('3.4'))
    expect(readDecimal('052000')).toEqual({ negative: false, digits: '52', exp: 3 })
    expect(readDecimal('.5')).toEqual({ negative: false, digits: '5', exp: -1 })
    expect(readDecimal('5.')).toEqual({ negative: false, digits: '5', exp: 0 })
    expect(readDecimal('−2.5')).toEqual({ negative: true, digits: '25', exp: -1 })
    expect(readDecimal('-0')).toEqual({ negative: false, digits: '0', exp: 0 })
    for (const t of ['', '.', 'abc', '3,4', '3 4', '1e5', '3.4.5', '10^4']) expect(readDecimal(t), t).toBeNull()
  })

  it('compares exactly where a float would not', () => {
    // In floating point 0.1 + 0.2 is not 0.3, and 1.1 × 3 is 3.3000000000000003. (Not a power
    // like 10 ** -4: Math.pow need not be exact, and engines differ, so CI and a laptop disagreed.)
    expect(0.1 + 0.2).not.toBe(0.3)
    expect(1.1 * 3).not.toBe(3.3)
    expect(sameValue(timesTen(readDecimal('4.7')!, -4), readDecimal('0.00047')!)).toBe(true)
    expect(sameValue(timesTen(readDecimal('32')!, 4), timesTen(readDecimal('3.2')!, 5))).toBe(true)
    expect(sameValue(timesTen(readDecimal('3.2')!, 4), timesTen(readDecimal('3.2')!, 5))).toBe(false)
    expect(sameValue(readDecimal('−3')!, readDecimal('3')!)).toBe(false)
    expect(sameValue(timesTen(readDecimal('0')!, 5), readDecimal('0')!)).toBe(true)
  })

  it('knows a first number of standard form: at least 1 and less than 10', () => {
    for (const t of ['1', '3.7', '9.99', '−3.2', '1.0']) expect(inRange(readDecimal(t)!), t).toBe(true)
    for (const t of ['10', '0.5', '0', '37', '0.37', '10.5']) expect(inRange(readDecimal(t)!), t).toBe(false)
  })

  it('writes an ordinary number as the page does: grouped in threes from 10 000 up, with spaces that never break', () => {
    const at = (a: string, p: number) => ordinaryText(timesTen(readDecimal(a)!, p))
    expect(at('3.4', 7)).toBe(nb('34 000 000'))
    expect(at('3.4', 7)).not.toContain(' ')
    expect(at('5.2', 4)).toBe(nb('52 000'))
    expect(at('6.8', 3)).toBe('6800')
    expect(at('6.1', -4)).toBe('0.00061')
    expect(at('7', -2)).toBe('0.07')
    expect(at('1', 0)).toBe('1')
    expect(at('1.25', 1)).toBe('12.5')
    expect(at('123456.5', 0)).toBe(nb('123 456.5'))
    expect(numberText(520000)).toBe(nb('520 000'))
    expect(numberText(0.00052)).toBe('0.00052')
  })

  it('writes a power raised, with a real minus', () => {
    expect(sup(7)).toBe('⁷')
    expect(sup(-4)).toBe('⁻⁴')
    expect(sup(10)).toBe('¹⁰')
    expect(sfText('3.4', 7)).toBe('3.4 × 10⁷')
    expect(sfText('6.1', -4)).toBe('6.1 × 10⁻⁴')
  })
})

describe('reading the two boxes', () => {
  it('reads the page\'s two boxes, and standard form written out', () => {
    expect(readBoxes(boxes('3.2', '5'))).toEqual({ first: '3.2', power: '5' })
    expect(readBoxes(boxes(' 3.2 ', ' −5 '))).toEqual({ first: '3.2', power: '−5' })
    for (const t of ['3.2 × 10⁵', '3.2x10^5', '3.2 X 10 ^ 5', '3.2*10^5', '3.2 × 10^{5}']) {
      expect(readBoxes(t), t).toEqual({ first: '3.2', power: '5' })
    }
    for (const t of ['3.7 × 10⁻⁵', '3.7*10^-5', '3.7 × 10^{−5}', '3.7x10^ -5']) {
      expect(readPower(readBoxes(t).power), t).toBe(-5)
    }
    // All of it in the first box, the power box empty: read as written out.
    expect(readBoxes(boxes('3.2 × 10^5', ''))).toEqual({ first: '3.2', power: '5' })
    // A number on its own is a first box with nothing in the power box.
    expect(readBoxes(boxes('52000', ''))).toEqual({ first: '52000', power: '' })
    expect(readBoxes('52000')).toEqual({ first: '52000', power: '' })
  })

  it('reads a power as a whole number, with a minus however it is typed', () => {
    expect(readPower('5')).toBe(5)
    expect(readPower('05')).toBe(5)
    expect(readPower('+5')).toBe(5)
    for (const t of ['-5', '−5', '–5', '⁻⁵']) expect(readPower(t), t).toBe(-5)
    expect(readPower('-0')).toBe(0)
    for (const t of ['', '5.5', 'x', '- ', '1e3', '2^3']) expect(readPower(t), t).toBeNull()
  })

  it('reads standard form exactly, or not at all', () => {
    const r = readStandardForm('3.7 × 10⁻⁵')!
    expect(sameValue(r.value, readDecimal('0.000037')!)).toBe(true)
    expect(readStandardForm(boxes('3.7', ''))).toBeNull()
    expect(readStandardForm(boxes('', '5'))).toBeNull()
    expect(readStandardForm(boxes('a', '5'))).toBeNull()
  })
})

describe('a standard-form step', () => {
  it('takes the answer from the two boxes or written out, with any zeros on the end', () => {
    for (const t of [boxes('3.7', '-5'), boxes('3.7', '−5'), boxes('3.70', '-5'), '3.7 × 10⁻⁵', '3.7x10^-5', boxes('3.7×10^-5', '')]) {
      expect(reply(t), t).toEqual({ right: true, why: '', misconception: '', counted: true })
    }
    expect(reply(boxes('3.7', '5')).right).toBe(false)
  })

  it('says the right value not in standard form is not in standard form yet, and counts it as a try', () => {
    for (const [t, shown] of [[boxes('37', '-6'), '37 × 10⁻⁶'], [boxes('0.37', '-4'), '0.37 × 10⁻⁴'], [boxes('0.000037', '0'), '0.000037 × 10⁰']]) {
      expect(reply(t), t).toEqual({
        right: false,
        why: `${shown} has the right value, but it is not in standard form yet: the first number must be at least 1 and less than 10.`,
        misconception: 'answer_not_in_requested_form',
        counted: true,
      })
    }
    // 20 × 10⁹ left as it is, for 2 × 10¹⁰.
    expect(standardFormReply(ask('2 × 10¹⁰'), MOVE, boxes('20', '9')).why).toMatch(/^20 × 10⁹ has the right value, but it is not in standard form yet/)
  })

  it('answers a named wrong answer with its own words, as a try, opened as the student typed it', () => {
    expect(reply(boxes('3.7', '5'))).toEqual({ right: false, why: sign.why, misconception: 'sign_error', counted: true })
    expect(reply('3.7 × 10⁻⁴')).toEqual({ right: false, why: zeros.why, misconception: zeros.misconception, counted: true })
    expect(reply(boxes('3.70', '5')).why).toBe('3.70 × 10⁵ is what you get if you leave the minus off.')
  })

  it('names a wrong answer only as it is written: the same value another way is not that slip', () => {
    // 37 × 10⁴ is 3.7 × 10⁵, but it is not the minus left off 3.7 × 10⁻⁵.
    expect(reply(boxes('37', '4'))).toEqual({
      right: false,
      why: '37 × 10⁴ is not in standard form: the first number must be at least 1 and less than 10.',
      misconception: '',
      counted: true,
    })
  })

  it('names a wrong answer written out of standard form for its value in standard form too: that is the same slip, put right', () => {
    const times = { value: '18.9 × 10¹⁴', why: '18.9 × 10¹⁴ is what you get if you multiply.', misconception: 'multiplied_instead_of_divided' }
    const a = ask('2.1 × 10⁴', [times])
    expect(reply(boxes('1.89', '15'), a)).toEqual({
      right: false, why: '1.89 × 10¹⁵ is what you get if you multiply.', misconception: 'multiplied_instead_of_divided', counted: true,
    })
    expect(reply(boxes('18.9', '14'), a).why).toBe(times.why)
    // Out of standard form another way, it is only told it is not standard form.
    expect(reply(boxes('189', '13'), a).why).toBe('189 × 10¹³ is not in standard form: the first number must be at least 1 and less than 10.')
  })

  it('says a wrong answer with its first number outside 1 to 10 is not standard form, without saying more', () => {
    for (const [t, shown] of [[boxes('37', '-5'), '37 × 10⁻⁵'], [boxes('0.5', '3'), '0.5 × 10³'], [boxes('10', '-6'), '10 × 10⁻⁶'], [boxes('-37', '4'), '−37 × 10⁴']]) {
      const r = reply(t)
      expect(r, t).toMatchObject({ right: false, counted: true, misconception: '' })
      expect(r.why).toBe(`${shown} is not in standard form: the first number must be at least 1 and less than 10.`)
    }
  })

  it('falls back to the move for any other answer in standard form', () => {
    expect(reply(boxes('3.6', '-5'))).toEqual({ right: false, why: `${MOVE}.`, misconception: '', counted: true })
    expect(reply(boxes('−3.7', '-5')).why).toBe(`${MOVE}.`)
  })

  it('says how to fill the boxes, without counting it, when one is empty or cannot be read', () => {
    const cases: [string, RegExp][] = [
      [boxes('', '5'), /^Type the number that goes before × 10 in the first box\.$/],
      [boxes('3.7', ''), /^Type the power of 10 in the small raised box after × 10\.$/],
      [boxes('37000', ''), /^Type the power of 10 in the small raised box/],
      [boxes('3,7', '5'), /^3,7 can't be read as a number\./],
      [boxes('three', '5'), /^three can't be read as a number\./],
      [boxes('3.7', '5.5'), /^5\.5 can't be read as a power of 10\./],
      [boxes('3.7', 'x'), /^x can't be read as a power of 10\./],
      [boxes('-3', '-x'), /^−x can't be read as a power of 10\./],
    ]
    for (const [t, why] of cases) {
      const r = reply(t)
      expect(r, JSON.stringify(t)).toMatchObject({ right: false, counted: false, misconception: '' })
      expect(r.why, JSON.stringify(t)).toMatch(why)
    }
  })

  it('never names the answer in a reply of its own', () => {
    const typed = [boxes('37', '-6'), boxes('37', '4'), boxes('3.6', '-5'), boxes('', '5'), boxes('3.7', ''), boxes('a', '1'), boxes('3.7', 'q'), boxes('37', '-5')]
    for (const t of typed) expect(reply(t).why, JSON.stringify(t)).not.toContain('3.7 × 10⁻⁵')
  })
})

describe('the typed steps beside it', () => {
  const sfStep: SolveStep = { move: MOVE, line: '0.000037 = 3.7 × 10⁻⁵', ask: ask('3.7 × 10⁻⁵', [sign]) }
  const numberStep: SolveStep = {
    move: 'Multiply', line: '5.2 × 10 000 = 52 000',
    ask: { kind: 'type', before: '5.2 × 10 000 = ', answer: 52000, after: '', wrong: [{ value: 520000, why: '520 000 moves it 5 places.', misconception: '' }] },
  }

  it('sends a standard-form step to the standard-form marker', () => {
    expect(typedReply(sfStep, boxes('3.7', '-5'))?.right).toBe(true)
    expect(typedReply(sfStep, boxes('3.7', '5'))?.why).toBe(sign.why)
    expect(typedReply(sfStep, boxes('3.7', ''))?.counted).toBe(false)
    // Both boxes empty is an empty box: nothing to mark.
    expect(typedReply(sfStep, boxes('', ''))).toBeNull()
    expect(typedReply(sfStep, boxes('  ', ' '))).toBeNull()
  })

  it('reads a whole number with its thousands grouped, as the page writes them and practice accepts them', () => {
    // Told "52 000 is not a number" before (standard form, 2026-12-20).
    for (const t of ['52 000', '52,000', ' 52 000 ', '52000', nb('52 000'), '52\u202f000']) {
      expect(typedReply(numberStep, t), t).toEqual({ right: true, why: '', misconception: '', counted: true })
    }
    expect(typedReply(numberStep, '520 000')?.why).toBe('520 000 moves it 5 places.')
    expect(typedReply(numberStep, '520,000')?.why).toBe('520 000 moves it 5 places.')
    expect(groupedNumber('1 234 567')).toBe(1234567)
    expect(groupedNumber('−52 000')).toBe(-52000)
    expect(groupedNumber('1,234.5')).toBe(1234.5)
    // Only groups of three, with one kind of gap: a decimal comma is not thousands.
    for (const t of ['1,5', '52 00', '5 2000', '52,000 000', '52000', '1,23,456', ',000', '52 \u00a0000']) expect(groupedNumber(t), t).toBeNull()
    expect(typedReply(numberStep, '52 00')).toEqual({ right: false, why: '52 00 is not a number.', misconception: '', counted: false })
    expect(typedReply(numberStep, '5,2')).toEqual({ right: false, why: '5,2 is not a number.', misconception: '', counted: false })
  })

  it('marks every number step of every worked example as it always has, on every draw', () => {
    // The plain number, each named one and a miss: typedReply is typedResponse,
    // counted. Each distinct step once: a step recurs in hundreds of draws.
    let read = 0
    const seen = new Set<string>()
    for (const we of Object.values(workedExamples)) {
      for (const p of allDraws(we.parameters)) {
        for (const b of we.build(p)) {
          if (b.kind !== 'solve') continue
          for (const s of b.steps) {
            if (s.ask?.kind !== 'type' || s.ask.expression || s.ask.clock || s.ask.standardForm || s.ask.fraction) continue
            const key = JSON.stringify(s)
            if (seen.has(key)) continue
            seen.add(key)
            for (const v of [s.ask.answer, s.ask.answer + 1, ...(s.ask.wrong ?? []).map(w => w.value)]) {
              read++
              expect(typedReply(s, String(v))).toEqual({ ...typedResponse(s, v), counted: true })
            }
          }
        }
      }
    }
    expect(read).toBeGreaterThan(100)
  })

  it('still tells a sum typed out from something that is not a number', () => {
    expect(typedReply(numberStep, '5.2 × 10000')?.why).toBe('Work out 5.2 × 10000, and type the single number it comes to.')
    expect(typedReply(numberStep, 'lots')?.why).toBe('lots is not a number.')
  })
})

describe('the rules a standard-form step keeps', () => {
  const solve = (s: SolveStep): Block => ({ kind: 'solve', label: 'l', intro: 'i', start: 's', steps: [s] })
  const problems = (a: TypeStandardFormAsk, line = `${a.before}${a.answer}${a.after}`) => {
    const out: string[] = []
    checkBlock(solve({ move: MOVE, line, ask: a }), 'b', out)
    return out
  }

  it('passes a step that keeps them', () => {
    expect(problems(ask('3.7 × 10⁻⁵', [sign, zeros]))).toEqual([])
    // A named answer not in standard form is allowed, if it is not the answer's value.
    expect(problems(ask('2.1 × 10⁴', [{ value: '18.9 × 10¹⁴', why: '18.9 × 10¹⁴ multiplies.', misconception: '' }]))).toEqual([])
  })

  it('needs the line to read as the boxes fill it', () => {
    expect(problems(ask('3.7 × 10⁻⁵'), '0.000037 = 3.7 × 10^-5')).toEqual(['b step 1: "0.000037 = [3.7 × 10⁻⁵]" is not "0.000037 = 3.7 × 10^-5"'])
  })

  it('needs the answer in standard form, written as the page writes it', () => {
    expect(problems(ask('37 × 10⁻⁶'))).toContain('b step 1: the answer 37 × 10⁻⁶ is not in standard form')
    expect(problems(ask('3.7 x 10^-5'))).toContain('b step 1: the answer 3.7 x 10^-5 is not written as the page writes it')
    expect(problems(ask('3.70 × 10⁻⁵'))).toContain('b step 1: the answer 3.70 × 10⁻⁵ is not written as the page writes it')
    expect(problems(ask('0.000037'))).toContain('b step 1: the answer 0.000037 is not in standard form')
  })

  it('needs every named answer readable, written as the page writes it, not the answer\'s value, named once, and answered as itself', () => {
    expect(problems(ask('3.7 × 10⁻⁵', [{ value: '37000', why: '37000 is a big number.', misconception: '' }])))
      .toContain('b step 1: 37000 cannot be read as a number times a power of 10')
    expect(problems(ask('3.7 × 10⁻⁵', [{ value: '3.7*10^5', why: '3.7*10^5 has no minus.', misconception: '' }])))
      .toContain('b step 1: 3.7*10^5 is not written as the page writes it')
    expect(problems(ask('3.7 × 10⁻⁵', [{ value: '37 × 10⁻⁶', why: '37 × 10⁻⁶ is not standard form.', misconception: '' }])))
      .toContain('b step 1: a named wrong answer, 37 × 10⁻⁶, has the answer\'s value')
    expect(problems(ask('3.7 × 10⁻⁵', [sign, sign]))).toContain('b step 1: 3.7 × 10⁵ named twice')
    expect(problems(ask('3.7 × 10⁻⁵', [sign, { ...sign, why: '3.7 × 10⁵ again, said another way.' }])))
      .toContain('b step 1: 3.7 × 10⁵ is not answered as itself')
    expect(problems(ask('3.7 × 10⁻⁵', [{ ...sign, why: 'short' }]))).toContain('b step 1: 3.7 × 10⁵ has no response')
    expect(problems(ask('3.7 × 10⁻⁵', [{ ...sign, misconception: 'not_a_real_id' }]))).toContain('b step 1: unknown misconception "not_a_real_id"')
  })

  it('lets a number step\'s line show its number grouped in threes, and nothing else', () => {
    const n = (line: string): string[] => {
      const out: string[] = []
      checkBlock(solve({ move: 'm', line, ask: { kind: 'type', before: 'x = ', answer: 52000, after: '' } }), 'b', out)
      return out
    }
    expect(n('x = 52000')).toEqual([])
    expect(n(`x = ${nb('52 000')}`)).toEqual([])
    // With an ordinary space it could break across two lines.
    expect(n('x = 52 000')).toEqual(['b step 1: "x = [52000]" is not "x = 52 000"'])
    expect(n('x = 52,000')).toEqual(['b step 1: "x = [52000]" is not "x = 52,000"'])
    expect(n('x = 5 2000')).toEqual(['b step 1: "x = [52000]" is not "x = 5 2000"'])
  })
})
