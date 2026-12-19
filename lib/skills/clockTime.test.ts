import { describe, it, expect } from 'vitest'
import type { Block, SolveStep, TypeClockAsk } from '../../data/investigations/types'
import { clockReply, clockText, minutesOf, readClock } from './clockTime'
import { typedReply } from './typedExpression'
import { checkBlock } from './blockRules'

// ─────────────────────────────────────────────────────────────────────────────
// Marking a typed step that takes a time on the 24-hour clock (time
// calculations, 2026-12-19), and the number and expression steps beside it,
// unchanged.
// ─────────────────────────────────────────────────────────────────────────────

const twelve = { value: '10:15', why: '10:15 is a time in the morning.', misconception: '' }
const noCarry = { value: '21:75', why: '21:75 has 75 minutes in it.', misconception: 'converted_with_the_wrong_factor' }
const back = { value: '8:68', why: '8:68 takes 47 from 915.', misconception: 'converted_with_the_wrong_factor' }

const ask = (answer: string, wrong: TypeClockAsk['wrong'] = []): TypeClockAsk => ({
  kind: 'type', clock: true, before: 'Ends at ', answer, after: '', wrong,
})
const step = (a: TypeClockAsk, move = 'Count on the hours, then the minutes'): SolveStep => ({
  move, line: `${a.before}${a.answer}${a.after}`, ask: a,
})

describe('a clock time', () => {
  it('is written as the 24-hour clock writes it, from minutes past midnight', () => {
    expect(clockText(1335)).toBe('22:15')
    expect(clockText(65)).toBe('01:05')
    expect(clockText(0)).toBe('00:00')
    expect(clockText(1440 + 30)).toBe('00:30')
    expect(clockText(-30)).toBe('23:30')
  })

  it('reads hours, a colon and two figures of minutes, as written', () => {
    expect(readClock('22:15')).toEqual({ kind: 'time', h: 22, m: 15, meridiem: null })
    expect(readClock(' 9:05 ')).toEqual({ kind: 'time', h: 9, m: 5, meridiem: null })
    expect(readClock('9 : 05')).toEqual({ kind: 'time', h: 9, m: 5, meridiem: null })
    // Kept as written: 8:68 is not 09:08.
    expect(readClock('8:68')).toEqual({ kind: 'time', h: 8, m: 68, meridiem: null })
    expect(minutesOf(readClock('8:68'))).toBeNull()
    expect(minutesOf(readClock('24:10'))).toBeNull()
    expect(minutesOf(readClock('09:05'))).toBe(545)
    expect(minutesOf(readClock('9:05'))).toBe(545)
  })

  it('reads an am or pm after the time, however it is written', () => {
    for (const t of ['10:15 pm', '10:15pm', '10:15 PM', '10:15 p.m.', '10:15p.m']) {
      expect(readClock(t), t).toEqual({ kind: 'time', h: 10, m: 15, meridiem: 'pm' })
    }
    expect(readClock('8:28 am')).toEqual({ kind: 'time', h: 8, m: 28, meridiem: 'am' })
    // A 12-hour time is not a time on the 24-hour clock.
    expect(minutesOf(readClock('10:15 pm'))).toBeNull()
  })

  it('tells a dot where the colon goes from anything else that is not a time', () => {
    expect(readClock('22.15').kind).toBe('dot')
    expect(readClock('10.15 pm').kind).toBe('dot')
    for (const t of ['148', '9:5', '22:155', 'quarter past', '2 h 15', '22-15', '']) {
      expect(readClock(t).kind, t).toBe('unreadable')
    }
  })
})

describe('a clock-time step', () => {
  it('takes the answer with a leading zero or without', () => {
    for (const t of ['09:05', '9:05', ' 9:05', '9 : 05']) expect(clockReply(ask('09:05'), 'm', t).right, t).toBe(true)
    expect(clockReply(ask('22:15'), 'm', '22:15').right).toBe(true)
    expect(clockReply(ask('22:15'), 'm', '22:16').right).toBe(false)
    // 22:15 pm says pm twice over, but it is the time asked for.
    expect(clockReply(ask('22:15'), 'm', '22:15 pm').right).toBe(true)
  })

  it('answers a named wrong time with its own words, as a try, with or without a leading zero', () => {
    const a = ask('22:15', [twelve, noCarry])
    expect(clockReply(a, 'm', '10:15')).toEqual({ right: false, why: twelve.why, misconception: '', counted: true })
    expect(clockReply(a, 'm', '21:75')).toEqual({ right: false, why: noCarry.why, misconception: noCarry.misconception, counted: true })
    const b = ask('08:28', [back])
    expect(clockReply(b, 'm', '8:68').why).toBe(back.why)
    // Opened with the time as it was typed (lesson 11), the rest its own words.
    expect(clockReply(b, 'm', '08:68').why).toBe('08:68 takes 47 from 915.')
    expect(clockReply(ask('22:15', [{ value: '09:03', why: '09:03 counts back only the walk.', misconception: '' }]), 'm', ' 9:03 ').why)
      .toBe('9:03 counts back only the walk.')
  })

  it('says to write a dot as a colon, and does not count it as a try', () => {
    const r = clockReply(ask('22:15'), 'm', '22.15')
    expect(r).toMatchObject({ right: false, counted: false })
    expect(r.why).toMatch(/^22\.15 has a dot where a clock time has a colon\./)
    // Said the same whatever the answer: it does not let on that 22.15 is right.
    expect(clockReply(ask('21:00'), 'm', '22.15').why).toBe(r.why)
  })

  it('says what a time is written like, without counting it, for anything that is not one', () => {
    for (const t of ['148', 'quarter past', '9:5']) {
      const r = clockReply(ask('22:15'), 'm', t)
      expect(r, t).toMatchObject({ right: false, counted: false })
      expect(r.why.startsWith(`${t} is not a time on the clock.`), r.why).toBe(true)
    }
  })

  it('says the right time on the 12-hour clock is on the 12-hour clock, and counts it', () => {
    for (const t of ['10:15 pm', '10:15pm']) {
      const r = clockReply(ask('22:15'), 'm', t)
      expect(r, t).toMatchObject({ right: false, counted: true, misconception: '' })
      expect(r.why).toBe(`${t} is on the 12-hour clock. Write it on the 24-hour clock, with no am or pm.`)
    }
    expect(clockReply(ask('08:28'), 'm', '8:28 am').why).toMatch(/^8:28 am is on the 12-hour clock\./)
    expect(clockReply(ask('00:30'), 'm', '12:30 am').why).toMatch(/12-hour clock/)
    // The wrong half of the day is just wrong.
    expect(clockReply(ask('22:15'), 'Count on', '10:15 am').why).toBe('Count on.')
  })

  it('says minutes past 59 and hours past 23 are no time on the 24-hour clock, as a try', () => {
    const r = clockReply(ask('22:15'), 'm', '21:85')
    expect(r).toMatchObject({ right: false, counted: true })
    expect(r.why).toBe('21:85 has 85 minutes, but an hour is only 60 minutes: the minutes on a clock go up to 59.')
    expect(clockReply(ask('22:15'), 'm', '25:10').why).toBe('25:10 is past midnight: the 24-hour clock goes from 00:00 to 23:59.')
  })

  it('falls back to the move for any other time', () => {
    expect(clockReply(ask('22:15', [twelve]), 'Count on the hours', '20:00')).toEqual({
      right: false, why: 'Count on the hours.', misconception: '', counted: true,
    })
  })

  it('never names the answer in a reply of its own', () => {
    for (const t of ['22.15', '10:15 pm', '21:85', '25:10', 'abc', '20:00']) {
      expect(clockReply(ask('22:15'), 'Count on', t).why, t).not.toContain('22:15')
    }
  })
})

describe('the typed steps beside it', () => {
  it('sends a clock-time step to the clock marker', () => {
    const s = step(ask('22:15', [twelve]))
    expect(typedReply(s, '22:15')?.right).toBe(true)
    expect(typedReply(s, '10:15')?.why).toBe(twelve.why)
    expect(typedReply(s, '22.15')?.counted).toBe(false)
    expect(typedReply(s, '  ')).toBeNull()
  })

  it('marks a number step as it always has: 2:28 and 22.15 are what they were', () => {
    const n: SolveStep = {
      move: 'Add the hops', line: 'Total = 148',
      ask: { kind: 'type', before: 'Total = ', answer: 148, after: '', wrong: [{ value: 268, why: '268 counts 100.', misconception: '' }] },
    }
    expect(typedReply(n, '148')).toEqual({ right: true, why: '', misconception: '', counted: true })
    expect(typedReply(n, '268')).toEqual({ right: false, why: '268 counts 100.', misconception: '', counted: true })
    expect(typedReply(n, '2:28')).toEqual({ right: false, why: '2:28 is not a number.', misconception: '', counted: false })
    expect(typedReply(n, '22.15')?.why).toBe('Add the hops, then work out the new number.')
  })

  it('marks an expression step as it always has', () => {
    const e: SolveStep = {
      move: 'Collect the like terms', line: '4a + 2b',
      ask: { kind: 'type', expression: true, before: '', answer: '4a + 2b', after: '' },
    }
    expect(typedReply(e, '2b+4a')?.right).toBe(true)
    expect(typedReply(e, '22:15')?.right).toBe(false)
  })
})

describe('the rules a clock-time step keeps', () => {
  const solve = (s: SolveStep): Block => ({ kind: 'solve', label: 'l', intro: 'i', start: 's', steps: [s] })
  const problems = (a: TypeClockAsk, line = `${a.before}${a.answer}${a.after}`) => {
    const out: string[] = []
    checkBlock(solve({ move: 'Count on', line, ask: a }), 'b', out)
    return out
  }

  it('passes a step that keeps them', () => {
    expect(problems(ask('22:15', [twelve, noCarry]))).toEqual([])
  })

  it('holds a clock step to the clock\'s rules only, never a number step\'s', () => {
    // Once each: a clock time is not a number, so "a wrong number named twice" never applies.
    expect(problems(ask('22:15', [twelve, twelve]))).toEqual(['b step 1: 10:15 named twice'])
  })

  it('needs the line to read as the box fills it', () => {
    expect(problems(ask('22:15'), 'Ends at 10:15 pm')).toEqual(['b step 1: "Ends at [22:15]" is not "Ends at 10:15 pm"'])
  })

  it('needs the answer written as the 24-hour clock writes it', () => {
    expect(problems(ask('9:05'))).toContain('b step 1: the answer 9:05 is not a 24-hour time')
    expect(problems(ask('22:75'))).toContain('b step 1: the answer 22:75 is not a 24-hour time')
  })

  it('needs every named time to be hours and minutes, not the answer, named once, and answered as itself', () => {
    expect(problems(ask('22:15', [{ value: '22.15', why: '22.15 has a dot in it.', misconception: '' }])))
      .toContain('b step 1: 22.15 cannot be read as hours and minutes')
    expect(problems(ask('22:15', [{ value: '10:15 pm', why: '10:15 pm is the 12-hour clock.', misconception: '' }])))
      .toContain('b step 1: 10:15 pm cannot be read as hours and minutes')
    expect(problems(ask('09:05', [{ value: '9:05', why: '9:05 is the answer really.', misconception: '' }])))
      .toContain('b step 1: a named wrong time, 9:05, is the answer')
    const twice = problems(ask('08:28', [back, { value: '08:68', why: '08:68 again, another way.', misconception: '' }]))
    expect(twice).toContain('b step 1: 08:68 named twice')
    expect(twice).toContain('b step 1: 08:68 is not answered as itself')
    expect(problems(ask('22:15', [{ value: '10:15', why: 'short', misconception: '' }]))).toContain('b step 1: 10:15 has no response')
    expect(problems(ask('22:15', [{ value: '10:15', why: '10:15 is the morning.', misconception: 'not_a_real_id' }])))
      .toContain('b step 1: unknown misconception "not_a_real_id"')
  })
})
