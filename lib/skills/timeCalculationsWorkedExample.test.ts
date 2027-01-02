import { describe, it, expect } from 'vitest'
import {
  timeCalculationsWorkedExample as we, AX, BAR, TIME_SETS, dur, joinsAt, timeline,
} from '../../data/workedExamples/timeCalculations'
import type { WorkedBlock } from '../../data/workedExamples'
import type { SolveStep } from '../../data/investigations/types'
import { allDraws } from './investigation'
import { shareAsked, unscaffolded } from './workedExample'
import { clockText, minutesOf, readClock } from './clockTime'
import { typedReply } from './typedExpression'
import { fmt } from './investigationFigures'
import { CELL, PAD, labelExtent } from '../questions/gridSvg'

// ─────────────────────────────────────────────────────────────────────────────
// The time-calculations worked example, on every draw: every line of working
// true, every sum in its words right, no number standing for two things, the
// design's mistakes named by their own values without giving the answer away,
// and a timeline that fills in with the working and stays legible on a phone.
// ─────────────────────────────────────────────────────────────────────────────

const draws = allDraws(we.parameters)

/** Each distinct block once, with its place: a block is drawn from one parameter, so it recurs. */
function distinctBlocks(): { k: number; b: WorkedBlock; where: string }[] {
  const seen = new Set<string>()
  const out: { k: number; b: WorkedBlock; where: string }[] = []
  for (const p of draws) {
    we.build(p).forEach((b, k) => {
      const key = `${k}|${JSON.stringify(b)}`
      if (seen.has(key)) return
      seen.add(key)
      out.push({ k, b, where: `${b.label} ${JSON.stringify(p)}` })
    })
  }
  return out
}
const blocks = distinctBlocks()
const labelled = (label: string) => blocks.filter(x => x.b.label === label).map(x => x.b)
const solveOf = (b: WorkedBlock) => {
  if (b.kind !== 'solve') throw new Error(`${b.label} is not a solution`)
  return b
}

/** Every string a student can read in a block. */
function texts(b: WorkedBlock): string[] {
  const out = [b.label, b.intro, b.start]
  if (b.kind === 'solve') {
    for (const s of b.steps) {
      out.push(s.move, s.line)
      if (s.opens) out.push(s.opens)
      if (s.ask?.kind === 'choose') for (const w of s.ask.wrong) out.push(w.line, w.why)
      if (s.ask?.kind === 'type') for (const w of s.ask.wrong ?? []) out.push(w.why)
    }
    if (b.after) out.push(b.after)
  }
  if (b.kind === 'mistake') {
    for (const l of b.lines) out.push(l.move, l.line)
    out.push(...b.notHere, b.reason.prompt, ...b.reason.options, ...b.reason.wrong, ...b.fix)
  }
  return out
}

/** A number sum written out, worked left to right with × and ÷ first: 2 × 60, 120 + 29. */
function evaluate(sum: string): number {
  const tokens = sum.split(' ')
  const terms: number[] = []
  let sign = 1
  let acc = Number(tokens[0])
  for (let k = 1; k < tokens.length; k += 2) {
    const [op, v] = [tokens[k], Number(tokens[k + 1])]
    if (op === '×') acc *= v
    else if (op === '÷') acc /= v
    else {
      terms.push(sign * acc)
      sign = op === '−' ? -1 : 1
      acc = v
    }
  }
  terms.push(sign * acc)
  return terms.reduce((a, b) => a + b, 0)
}

/**
 * One side of a line of working as a time: a time of day (10:46, 7:40 pm), a
 * span from one to another (10:46 to 11:00), lengths of time added (14 min +
 * 2 h, 2.5 h), or a sum of numbers, read as minutes (0.5 × 60). Null for a
 * side that is words ("The film ends at 22:15").
 */
type Time = { kind: 'clock' | 'span'; v: number }
function timeOf(side: string): Time | null {
  const clock = /^(\d{1,2}):(\d{2})(?: (am|pm))?$/.exec(side)
  if (clock) {
    const h = Number(clock[1]) % (clock[3] ? 12 : 24) + (clock[3] === 'pm' ? 12 : 0)
    return { kind: 'clock', v: h * 60 + Number(clock[2]) }
  }
  const span = /^(\d{2}:\d{2}) to (\d{2}:\d{2})$/.exec(side)
  if (span) return { kind: 'span', v: minutesOf(readClock(span[2]))! - minutesOf(readClock(span[1]))! }
  const lengths = side.split(' + ').map(t => /^(?:([\d.]+) h)?(?: ?(\d+) min)?$/.exec(t))
  if (lengths.every(m => m && (m[1] || m[2]))) {
    return { kind: 'span', v: lengths.reduce((s, m) => s + Number(m![1] ?? 0) * 60 + Number(m![2] ?? 0), 0) }
  }
  if (/^[\d.]+(?: [×÷+−] [\d.]+)+$/.test(side)) return { kind: 'span', v: evaluate(side) }
  return null
}

/** Whether every equals sign in a line holds. Null when there is nothing to check. */
function lineHolds(line: string): boolean | null {
  const sides = line.split(' = ').map(timeOf)
  let checked = false
  for (let k = 1; k < sides.length; k++) {
    const [a, b] = [sides[k - 1], sides[k]]
    if (!a || !b) continue
    if (a.kind !== b.kind || Math.abs(a.v - b.v) > 1e-9) return false
    checked = true
  }
  return checked ? true : null
}

/** The typed steps of a block. */
const typedSteps = (b: WorkedBlock): SolveStep[] => (b.kind === 'solve' ? b.steps.filter(s => s.ask?.kind === 'type') : [])

/** A value as a token in a text: 155, but not inside 1155 or 15.5; 22:15, but not inside 22:155. */
const mentions = (text: string, value: string) => {
  const esc = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\d.:])${esc}(?![\\d]|[.:]\\d)`).test(text)
}

/** What a typed step's answer is, as a student would type it. */
const answerOf = (s: SolveStep): string => {
  if (s.ask?.kind !== 'type') throw new Error('not typed')
  return s.ask.clock || s.ask.expression || s.ask.standardForm || s.ask.fraction ? s.ask.answer : fmt(s.ask.answer)
}
/** What a typed step's named wrong answers are, as typed. */
const wrongOf = (s: SolveStep): { value: string; why: string; misconception: string }[] => {
  if (s.ask?.kind !== 'type') return []
  const a = s.ask
  if (a.clock || a.expression || a.standardForm || a.fraction) return [...(a.wrong ?? [])]
  return (a.wrong ?? []).map(w => ({ ...w, value: fmt(w.value) }))
}

describe('time calculations: finished', () => {
  it('has no under-construction notice', () => {
    // Reviewed (#418, #419): finished.
    expect(we.underConstruction).toBeUndefined()
  })
})

describe('time calculations: the lines', () => {
  it('makes every line of working true up to Jo\'s slip, and the slip false, on every draw', () => {
    const problems: string[] = []
    let checked = 0
    for (const { b, where } of blocks) {
      if (b.kind === 'solve') {
        for (const s of b.steps) {
          const holds = lineHolds(s.line)
          if (holds !== null) checked++
          if (holds === false) problems.push(`${where}: "${s.line}"`)
          // A line offered to choose that is not the next is not true either.
          if (s.ask?.kind === 'choose') for (const w of s.ask.wrong) if (lineHolds(w.line) !== false) problems.push(`${where}: offered "${w.line}"`)
        }
      }
      if (b.kind === 'mistake') {
        b.lines.forEach((l, j) => {
          const holds = lineHolds(l.line)
          checked++
          if (j < b.wrongAt ? holds !== true : j === b.wrongAt ? holds !== false : false) problems.push(`${where}: "${l.line}"`)
        })
      }
    }
    expect(problems).toEqual([])
    // Five worked lines, four faded, seven decimal, Jo's, the film's and the
    // minutes on their own: a check that reads nothing passes anything.
    expect(checked).toBeGreaterThan(blocks.length * 2)
  })

  it('works every sum it writes in its words correctly', () => {
    const problems: string[] = []
    let sums = 0
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        for (const m of t.matchAll(/(?<![\d.:])(\d+(?:\.\d+)?(?: [×+−÷] \d+(?:\.\d+)?)+) = (\d+(?:\.\d+)?)(?![\d:])/g)) {
          sums++
          if (Math.abs(evaluate(m[1]) - Number(m[2])) > 1e-9) problems.push(`${where}: "${m[0]}"`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(sums).toBeGreaterThan(blocks.length)
  })

  it('writes lengths of time with h and min, and times as the 24-hour clock does', () => {
    expect(dur(149)).toBe('2 h 29 min')
    expect(dur(120)).toBe('2 h')
    expect(dur(14)).toBe('14 min')
    // Every time in a line of working has two figures of hours: 09:35, never 9:35.
    for (const { b, where } of blocks) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps) {
        for (const m of s.line.matchAll(/(?<![\d:])(\d{1,2}):(\d{2})(?! [ap]m)/g)) expect(m[1].length, `${where}: ${s.line}`).toBe(2)
      }
    }
  })
})

describe('time calculations: the numbers', () => {
  /** Throws when two items that mean different things are the same number. */
  const sameTwice = (label: string, values: readonly number[]) => {
    const seen = new Map<number, number>()
    values.forEach((v, k) => {
      const before = seen.get(v)
      if (before !== undefined) throw new Error(`${label}: ${v} is both item ${before} and item ${k}`)
      seen.set(v, k)
    })
  }
  const { S1, S2, S3, S4, S5, S6, S7, S8, S9 } = TIME_SETS
  const naive = (sh: number, sm: number, eh: number, em: number) => (eh * 100 + em) - (sh * 100 + sm)

  it('never lets one number stand for two things in a part (lesson 6)', () => {
    for (const [sh, sm, eh, em] of S1) {
      const [a, H] = [60 - sm, eh - sh - 1]
      const total = a + 60 * H + em
      sameTwice(`worked ${sh}:${sm}–${eh}:${em}`, [sh, sm, eh, em, sh + 1, a, H, 60 * H, total, naive(sh, sm, eh, em)])
    }
    // The faded count and the count all the student's: the times, the hops,
    // the total and every named wrong answer.
    const counted = (label: string, sets: readonly (readonly number[])[], first: boolean) => {
      for (const [sh, sm, eh, em] of sets) {
        const [a, H] = [60 - sm, eh - sh - 1]
        const total = a + 60 * H + em
        sameTwice(`${label} ${sh}:${sm}–${eh}:${em}`, [
          sh, sm, eh, em, sh + 1, a, H, 60 * H, total, a + em, (eh - sh) * 60, 100 * H, 60 - em,
          ...(first ? [100 - sm, naive(sh, sm, eh, em)] : []),
        ])
      }
    }
    counted('finish', S2, false)
    counted('count', S8, true)
    for (const [h1, h2, q, mins] of S3) {
      const [h3, m3] = [Math.floor(mins / 60), mins % 60]
      sameTwice(`decimal ${h1} ${h2} ${q} ${mins}`, [h1, 30, 50, h2, q * 60, Math.round(q * 100), mins, h3, m3, h3 * 60, 60])
    }
    for (const [h, t] of S4) {
      sameTwice(`Jo ${h}.${t}`, [h, t, 6 * t, 10 * t, 60])
      // 2.4 hours is 2 h 24 min: the minutes would look read off the decimal.
      expect(6 * t).not.toBe(10 * h + t)
      // Jo's minutes are never the half hour of the decimal examples just
      // before, 30, nor the 50 they say it is not (review of the page, 2026-12-19).
      expect([30, 50]).not.toContain(10 * t)
    }
    for (const [h, m, H, M] of S5) {
      const end = (h + 12) * 60 + m + H * 60 + M
      sameTwice(`film ${h}:${m} + ${H} h ${M}`, [h, m, h + 12, H, M, h + 12 + H, Math.floor(end / 60), end % 60, Math.floor(end / 60) - 12, m + M, h + 10])
      // The minutes go past the hour, so the hour they make has to be carried.
      expect(m + M).toBeGreaterThan(59)
    }
    for (const [h, m, ah, am] of S9) {
      sameTwice(`am and pm ${h}:${m} ${ah}:${am}`, [h, m, h + 12, ah, am, 12])
      // A pm time in the afternoon or evening, and am hours of a single figure, so the 0 in front shows.
      // Never 1 pm: the narration's own example, 1 pm is 13:00.
      expect(h).toBeGreaterThan(1)
      expect(h).toBeLessThan(12)
      expect(ah).toBeLessThan(10)
    }
    // The pm time is never the film's, drawn beside it.
    S9.forEach(([h, m], k) => expect([h, m]).not.toEqual([S5[k][0], S5[k][1]]))
    for (const [sh, sm, eh, em] of S6) {
      const [a, H] = [60 - sm, eh - sh - 1]
      const total = a + 60 * H + em
      const [th, tm] = [Math.floor(total / 60), total % 60]
      sameTwice(`minutes ${sh}:${sm}–${eh}:${em}`, [sh, sm, eh, em, sh + 1, a, H, total, naive(sh, sm, eh, em), th + tm, a + em, th * 100 + tm])
    }
    for (const [ah, am, bus, walk] of S7) {
      const arrive = ah * 60 + am
      const journey = bus + walk
      const leave = arrive - journey
      sameTwice(`Sam ${ah}:${am} − ${bus} − ${walk}`, [
        ah, am, bus, walk, journey, Math.floor(leave / 60), leave % 60, journey - am,
        (ah * 100 + am - journey) % 100, (arrive - bus) % 60, (arrive - walk) % 60, (arrive + journey) % 60,
      ])
      // Counting back crosses the hour, and done as an ordinary number leaves more than 59 minutes.
      expect(journey).toBeGreaterThan(am)
      expect((ah * 100 + am - journey) % 100).toBeGreaterThan(59)
    }
  })

  it('crosses the hour on every count, with the minutes of the hops adding to less than an hour', () => {
    for (const [sh, sm, eh, em] of [...S1, ...S2, ...S6, ...S8]) {
      expect(sm, `${sh}:${sm}`).toBeGreaterThan(em)
      expect(60 - sm + em, `${sh}:${sm}–${eh}:${em}`).toBeLessThan(60)
    }
    for (const [sh, , eh] of S1) expect(eh - sh - 1).toBe(2)
    for (const [sh, , eh] of S2) expect(eh - sh - 1).toBe(1)
    // The count all the student's: in the afternoon, so 24-hour times are met
    // before the film, and never 100 minutes in all.
    for (const [sh, sm, eh, em] of S8) {
      expect(sh).toBeGreaterThan(10)
      expect(60 - sm + 60 * (eh - sh - 1) + em).not.toBe(100)
      // Counted up to 100, 40 past would give 60: the minutes in an hour, beside the reply that says so.
      expect(100 - sm).not.toBe(60)
    }
  })
})

describe('time calculations: the parts', () => {
  it('is the design\'s parts, with the count all the student\'s before the harder film', () => {
    expect(we.build(draws[0]).map(b => b.label)).toEqual([
      'Worked example', 'Now finish one', 'Worked example: decimal hours', 'Spot the mistake', 'Your turn',
      'Worked example: am and pm', 'A harder one', 'On your own', 'In context',
    ])
  })

  /** The lengths each line of a count finds: the right of its last equals sign. */
  const found = (b: ReturnType<typeof solveOf>) => b.steps.map(s => s.line.split(' = ').at(-1))
  const counts = () => ['Worked example', 'Now finish one', 'Your turn'].flatMap(l => labelled(l).map(solveOf))

  it('counts in minutes all the way, the answer being in minutes: never an hour in a line or on the timeline', () => {
    // Review, 2026-12-19: the hops were 2 h and 2 h 29 min, turned into
    // minutes at the end.
    expect(counts().length).toBeGreaterThan(8)
    for (const b of counts()) {
      expect(b.start, b.label).toMatch(/^How many minutes is it from \d{2}:\d{2} to \d{2}:\d{2}\?$/)
      expect(found(b), b.label).toEqual(Array(4).fill(expect.stringMatching(/^\d+ min$/)))
      // The last line adds the hops as numbers.
      expect(b.steps[3].line, b.label).toMatch(/^\d+ \+ \d+ \+ \d+ = \d+ min$/)
      for (let at = 0; at <= b.steps.length; at++) {
        for (const t of (b.figure!(at).labels ?? []).map(l => l.text)) expect(t, `${b.label} at ${at}`).not.toMatch(/\d h\b/)
      }
    }
  })

  it('narrates the first example: the plan in one sentence, counting on, and why times do not take away', () => {
    for (const b of labelled('Worked example').map(solveOf)) {
      expect(b.explained).toBe(true)
      expect(shareAsked(b)).toBe(0)
      // The plan, then the button's words.
      expect(b.intro.split('. ')).toHaveLength(2)
      expect(b.intro).toMatch(/count on along a timeline/)
      expect(b.steps[0].move).toMatch(/an hour is 60 minutes, not 100/)
      // The whole hours turned into minutes as they are counted.
      expect(b.steps[1].move).toMatch(/Each hour is 60 minutes, so that is 2 × 60 = 120 minutes\.$/)
      // And the wrong way, said once the answer is in: 100 minutes in an hour.
      expect(b.after).toMatch(/\d+ − \d+ = \d+, which is wrong: it counts 100 minutes in every hour/)
    }
  })

  it('finishes one with the next natural step each time: the first hop shown, then the hours, the minutes, the total', () => {
    for (const b of labelled('Now finish one').map(solveOf)) {
      expect(b.steps[0].ask).toBeUndefined()
      expect(b.steps.slice(1).map(s => (s.ask?.kind === 'type' && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction && !s.ask.expression ? s.ask.after : null)))
        .toEqual([' min', ' min', ' min'])
      expect(b.showMe).toBe(true)
    }
  })

  it('then has the student do the same count, every hop theirs, with the timeline to fill', () => {
    const turns = labelled('Your turn').map(solveOf)
    expect(turns).toHaveLength(4)
    for (const b of turns) {
      expect(shareAsked(b)).toBe(1)
      expect(b.steps.map(s => s.ask?.kind === 'type' && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction && !s.ask.expression && s.ask.after)).toEqual(Array(4).fill(' min'))
      // The same moves as the faded part, so the steps are the ones it showed.
      const finish = labelled('Now finish one').map(solveOf)[0]
      expect(b.steps.map(s => s.move)).toEqual(finish.steps.map(s => s.move))
      expect(b.figure).toBeDefined()
    }
  })

  it('works decimal hours in narrated examples, each under its own heading, and says 0.5 h is not 50 minutes', () => {
    for (const b of labelled('Worked example: decimal hours').map(solveOf)) {
      expect(b.explained).toBe(true)
      expect(shareAsked(b)).toBe(0)
      expect(b.steps.filter(s => s.opens !== undefined)).toHaveLength(2)
      const h = Number(/^Write (\d+)\.5 hours/.exec(b.start)![1])
      expect(b.steps.map(s => s.move).join(' ')).toContain(`not ${h} h 50 min`)
      expect(b.steps[1].move).toMatch(/^0\.5 of an hour is not 50 minutes/)
    }
  })

  it('has Jo read the decimal part of an hour as minutes', () => {
    for (const b of labelled('Spot the mistake')) {
      if (b.kind !== 'mistake') throw new Error('not a mistake')
      const t = Number(/^0\.(\d) h = \d+ min$/.exec(b.lines[b.wrongAt].line)![1])
      expect(b.lines[b.wrongAt].line).toBe(`0.${t} h = ${10 * t} min`)
      expect(b.fix[0]).toBe(`0.${t} of an hour is 0.${t} of 60 minutes: 0.${t} × 60 = ${6 * t} min.`)
    }
  })

  it('works am and pm on the 24-hour clock before the film asks for it: narrated, an example of each', () => {
    // Review, 2026-12-19: the film was the first the page saw of the 24-hour clock.
    const parts = we.build(draws[0]).map(b => b.label)
    expect(parts.indexOf('Worked example: am and pm')).toBe(parts.indexOf('A harder one') - 1)
    const examples = labelled('Worked example: am and pm').map(solveOf)
    expect(examples).toHaveLength(4)
    for (const b of examples) {
      expect(b.explained).toBe(true)
      expect(shareAsked(b)).toBe(0)
      expect(b.figure).toBeUndefined()
      expect(b.steps.map(s => s.opens === undefined)).toEqual([true, false])
      // pm: 12 added to the hours, the minutes kept.
      const [, h, m, H, M] = /^(\d{1,2}):(\d{2}) pm = (\d{2}):(\d{2})$/.exec(b.steps[0].line)!.map(Number)
      expect([H, M]).toEqual([h + 12, m])
      expect(b.start).toBe(`Write ${h}:${String(m).padStart(2, '0')} pm on the 24-hour clock`)
      expect(b.steps[0].move).toContain(`${h} + 12 = ${h + 12}`)
      // am: the same hours, with a 0 in front.
      const am = /^(\d):(\d{2}) am = (0\d):(\d{2})$/.exec(b.steps[1].line)!
      expect([am[3], am[4]]).toEqual([`0${am[1]}`, am[2]])
      expect(b.steps[1].opens).toBe(`Write ${am[1]}:${am[2]} am on the 24-hour clock`)
      expect(b.after).toMatch(/Noon itself is 12:00, and midnight is 00:00\.$/)
    }
  })

  it('gives the student the film: choose the 24-hour start, then type the end as a clock time', () => {
    const films = labelled('A harder one').map(solveOf)
    expect(films).toHaveLength(4)
    for (const b of films) {
      // It says what is new: the end asked for, and a pm time.
      expect(b.intro).toMatch(/asks when something ends, from a pm time/)
      expect(b.steps.map(s => s.ask?.kind)).toEqual(['choose', 'type'])
      expect(b.steps[0].line).toMatch(/^\d{1,2}:\d{2} pm = \d{2}:\d{2}$/)
      const last = b.steps[1].ask
      expect(last?.kind === 'type' && last.clock).toBe(true)
      expect(b.start).toMatch(/Give the time on the 24-hour clock\.$/)
    }
  })

  it('asks a plain question on its own, then one in words: each one box, a move with no working in it', () => {
    const [plain, worded] = [labelled('On your own').map(solveOf), labelled('In context').map(solveOf)]
    for (const b of [...plain, ...worded]) {
      expect(unscaffolded(b), b.label).toBe(true)
      expect(b.steps[0].move, b.label).not.toMatch(/\d/)
    }
    for (const b of plain) expect(b.start).toMatch(/^How many minutes is it from \d{2}:\d{2} to \d{2}:\d{2}\?$/)
    for (const b of worded) {
      const a = b.steps[0].ask
      expect(a?.kind === 'type' && a.clock, 'worked back to a clock time').toBe(true)
    }
  })

  it('writes numbers as symbols, never words', () => {
    const words = /\b(two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|hundred|half past|quarter)\b/i
    const problems: string[] = []
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        // "one" is left out: "one time from the other", "the first one".
        if (words.test(t)) problems.push(`${where}: "${t}"`)
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })
})

describe('time calculations: the wrong answers', () => {
  it('names the design\'s mistakes by value on every draw, each with its misconception', () => {
    const problems: string[] = []
    for (const p of draws) {
      const parts = we.build(p).map(b => b)
      const want = (label: string, value: string, misconception: string) => {
        const b = parts.find(x => x.label === label)!
        const all = typedSteps(b).flatMap(wrongOf)
        const w = all.find(x => x.value === value)
        if (!w) problems.push(`${label} ${JSON.stringify(p)}: ${value} not named`)
        else if (w.misconception !== misconception) problems.push(`${label}: ${value} tagged "${w.misconception}"`)
      }
      // On its own: times taken away as ordinary numbers or decimals, stopping
      // at the hour, hours where minutes were asked, hours and minutes as one number.
      const [sh, sm, eh, em] = TIME_SETS.S6[p.s6]
      const total = (eh * 60 + em) - (sh * 60 + sm)
      const [th, tm] = [Math.floor(total / 60), total % 60]
      const n = (eh * 100 + em) - (sh * 100 + sm)
      want('On your own', fmt(n), 'converted_with_the_wrong_factor')
      want('On your own', fmt(n / 100), 'converted_with_the_wrong_factor')
      want('On your own', fmt(60 - sm), 'stopped_at_an_intermediate')
      want('On your own', fmt(th + tm / 100), 'unit_not_converted')
      want('On your own', fmt(th + tm), 'unit_not_converted')
      // The film: the 12-hour clock left as it is, untagged (no misconception
      // meets data/misconceptions.ts's bar), and 75 minutes left uncarried.
      const [h, m, H, M] = TIME_SETS.S5[p.s5]
      const end = (h + 12) * 60 + m + H * 60 + M
      want('A harder one', `${Math.floor(end / 60) - 12}:${String(end % 60).padStart(2, '0')}`, '')
      want('A harder one', `${h + 12 + H}:${m + M}`, 'converted_with_the_wrong_factor')
      want('A harder one', clockText(end - M), 'stopped_at_an_intermediate')
      // The faded one: the hour left in hours, or counted as 100 minutes; and
      // the hour left out of the total.
      const [s2h, s2m, e2h, e2m] = TIME_SETS.S2[p.s2]
      want('Now finish one', fmt(e2h - s2h - 1), 'answer_not_in_requested_form')
      want('Now finish one', fmt(100 * (e2h - s2h - 1)), 'converted_with_the_wrong_factor')
      want('Now finish one', fmt(60 - s2m + e2m), 'omitted_a_final_step')
      // The count all the student's: the first hop counted up to 100 as well.
      const [s8h, s8m, e8h] = TIME_SETS.S8[p.s4]
      want('Your turn', fmt(100 - s8m), 'converted_with_the_wrong_factor')
      want('Your turn', fmt(e8h - s8h - 1), 'answer_not_in_requested_form')
      want('Your turn', fmt(100 * (e8h - s8h - 1)), 'converted_with_the_wrong_factor')
    }
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('opens every response with the wrong answer\'s own value (lesson 11)', () => {
    const problems: string[] = []
    for (const { b, where } of blocks) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps) {
        if (s.ask?.kind === 'choose') {
          for (const w of s.ask.wrong) if (!w.why.startsWith(`${w.line.split(' = ')[1]} `)) problems.push(`${where}: "${w.why}"`)
        }
        for (const w of wrongOf(s)) if (!w.why.startsWith(`${w.value} `)) problems.push(`${where}: "${w.why}"`)
      }
    }
    expect(problems).toEqual([])
  })

  it('never gives the answer away: not in a response, nor in the move a wrong answer gets', () => {
    const problems: string[] = []
    let read = 0
    for (const { b, where } of blocks) {
      for (const s of typedSteps(b)) {
        const answer = answerOf(s)
        for (const w of wrongOf(s)) {
          read++
          if (mentions(w.why, answer)) problems.push(`${where}: "${w.why}"`)
        }
        // An answer nobody named, and the replies of the box itself.
        for (const typed of ['1', '999', '23:59', '22.15', '10:15 pm', '21:85', 'abc']) {
          const r = typedReply(s, typed)
          if (r && !r.right && mentions(r.why, answer)) problems.push(`${where} "${typed}": "${r.why}"`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(read).toBeGreaterThan(30)
  })

  it('says only what is true: 1 hour, not "1 hours"; pm hours past 12 only from 1 pm; no 4:55 pm "evening" (review, 2026-12-24)', () => {
    const problems: string[] = []
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        for (const m of t.matchAll(/(?<![\d.])1 (whole )?(hours|minutes)\b/g)) problems.push(`${where}: "${m[0]}"`)
        if (/evening/.test(t)) problems.push(`${where}: "${t}"`)
        // The rule for every pm time: 12:30 pm stays 12:30, it is not 24:30.
        if (/add 12 to the hours of a pm time/.test(t) && !/from 1 pm on/.test(t)) problems.push(`${where}: "${t}"`)
      }
    }
    expect(problems).toEqual([])
  })

  it('never says decimal hours are the hours and minutes they look like', () => {
    // "2.4 is 2 h 40 min written as one number" said what part 4 teaches is
    // false: 2.4 hours is 2 h 24 min (review of the page, 2026-12-19).
    const problems: string[] = []
    let read = 0
    for (const { b, where } of blocks) {
      // Jo's working is wrong on purpose: that is the slip to find.
      const slips = new Set(b.kind === 'mistake' ? b.lines.map(l => l.line) : [])
      for (const t of texts(b).filter(x => !slips.has(x))) {
        for (const m of t.matchAll(/(?<![\d.])(\d+)\.(\d+) (?:h|hours) (?:is|=) (\d+) h (\d+) min/g)) {
          read++
          if (Number(`0.${m[2]}`) * 60 !== Number(m[4])) problems.push(`${where}: "${m[0]}"`)
        }
        for (const m of t.matchAll(/(?<![\d.])(\d+)\.(\d+) is (\d+) h (\d+) min/g)) problems.push(`${where}: "${m[0]}"`)
      }
    }
    expect(problems).toEqual([])
    // The decimal examples' own lines, 2.5 h = 2 h 30 min: a check that reads nothing passes anything.
    expect(read).toBeGreaterThan(labelled('Worked example: decimal hours').length * 2)
  })

  it('marks the right answer right and each named one with its own response, with or without a leading zero', () => {
    for (const { b, where } of blocks) {
      for (const s of typedSteps(b)) {
        expect(typedReply(s, answerOf(s))?.right, where).toBe(true)
        if (s.ask?.kind === 'type' && s.ask.clock) expect(typedReply(s, answerOf(s).replace(/^0/, ''))?.right, where).toBe(true)
        for (const w of wrongOf(s)) {
          const r = typedReply(s, w.value)
          expect(r?.why, `${where} ${w.value}`).toBe(w.why)
          expect(r?.counted).toBe(true)
        }
      }
    }
  })
})

describe('time calculations: the timeline', () => {
  const k = AX.step / CELL  // axis units per viewBox unit
  const counts = ['Worked example', 'Now finish one', 'Your turn'].flatMap(l => labelled(l).map(solveOf))
  const film = labelled('A harder one').map(solveOf)
  const textsAt = (b: ReturnType<typeof solveOf>, at: number) => (b.figure!(at).labels ?? []).map(l => l.text)

  it('fills in with the working: the two times, then a hop a line, then the total', () => {
    for (const b of counts) {
      const [from, to] = /from (\d{2}:\d{2}) to (\d{2}:\d{2})/.exec(b.start)!.slice(1)
      expect(textsAt(b, 0)).toEqual([from, to])
      expect(b.figure!(0).background).not.toContain('<line')
      for (let at = 1; at <= 4; at++) {
        // The hop this line found, inside its piece, and the time it reached;
        // then the total above the bar.
        const hop = b.steps[at - 1].line.split(' = ').at(-1)!
        expect(textsAt(b, at), `${b.label} ${b.start} at ${at}`).toContain(hop)
        expect(textsAt(b, at - 1)).not.toContain(hop)
      }
    }
  })

  it('keeps the film\'s end a question until the last line', () => {
    for (const b of film) {
      expect(textsAt(b, 0).filter(t => t === '?')).toHaveLength(2)
      expect(textsAt(b, 0)).toContainEqual(expect.stringMatching(/ pm$/))
      expect(textsAt(b, 1)).toContain(b.steps[0].line.split(' = ')[1])
      expect(textsAt(b, 1).filter(t => t === '?')).toHaveLength(2)
      const end = answerOf(b.steps[1])
      expect(textsAt(b, 1)).not.toContain(end)
      expect(textsAt(b, 2)).toContain(end)
    }
  })

  it('fits each hop\'s length inside its piece, and never runs two times under the bar into each other', () => {
    for (const { b, where } of blocks) {
      if (b.kind !== 'solve' || !b.figure) continue
      for (let at = 0; at <= b.steps.length; at++) {
        const labels = b.figure(at).labels ?? []
        const inside = labels.filter(l => l.dy === 4)
        const under = labels.filter(l => l.dy === 16).sort((p, q) => p.x - q.x)
        for (const l of inside) {
          // The piece it is centred in is the narrowest a hop can be: one weight of four.
          expect(labelExtent(l.text).width * k, `${where}: "${l.text}"`).toBeLessThan((BAR.to - BAR.from) / 4 - 1)
        }
        for (let j = 1; j < under.length; j++) {
          const gap = (under[j].x - under[j - 1].x) / k - (labelExtent(under[j].text).width + labelExtent(under[j - 1].text).width) / 2
          expect(gap, `${where} at ${at}: ${under[j - 1].text} and ${under[j].text}`).toBeGreaterThan(6)
        }
        // Inside the canvas, as fitLabel keeps it.
        for (const l of under) {
          const half = (labelExtent(l.text).width / 2) * k
          expect(l.x - half, l.text).toBeGreaterThanOrEqual(AX.min - PAD.left * k)
          expect(l.x + half, l.text).toBeLessThanOrEqual(AX.max + PAD.right * k)
        }
      }
    }
  })

  it('stays legible at 375px: labels at least 11px across a phone\'s working card', () => {
    // The card on a 375px screen leaves 276px for the figure (measured on the
    // dev server, 2026-12-19; capped at 400px elsewhere), and the labels are 11
    // viewBox units high: about 11px, as the fractions bar's are at 8 cells.
    const width = (AX.max - AX.min) / AX.step * CELL + PAD.left + PAD.right
    expect(width).toBe(280)
    expect(11 * (276 / width)).toBeGreaterThan(10.5)
  })

  it('cuts the bar by the hops\' weights, end to end', () => {
    const xs = joinsAt([{ text: 'a', at: 0, weight: 1 }, { text: 'b', at: 0, weight: 2 }, { text: 'c', at: 0, weight: 1 }])
    expect(xs).toEqual([BAR.from, BAR.from + 10.5, BAR.from + 31.5, BAR.to])
    // A hop not reached yet shows what it shows before, or nothing.
    const g = timeline({
      at: 0,
      joins: [{ text: '19:40', at: 1, before: '7:40 pm' }, { text: '22:15', at: 2, before: '?' }],
      hops: [{ text: '2 h 35 min', at: 1, weight: 1 }],
    })
    expect((g.labels ?? []).map(l => l.text)).toEqual(['7:40 pm', '?'])
  })
})
