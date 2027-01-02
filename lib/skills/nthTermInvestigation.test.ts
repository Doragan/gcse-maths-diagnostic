import { describe, it, expect } from 'vitest'
import {
  nthTermInvestigation as inv, ordinal, rule, term, times,
  S1_OWN, S1_TABLE, S2_FAR, S2_RULE, S3_DOWN, S3_GAPS, S3_LESS, S3_READ, S4_IN, S4_JO, S4_NOT,
  Q_ANY, Q_IS_IT, Q_NTH, Q_TILES, Q_TWO_TERMS, Q_USE, Q_WHICH,
} from '../../data/investigations/nthTerm'
import { sequencesInvestigation } from '../../data/investigations/sequences'
import { allDraws, markTyped, sectionForQuestion } from './investigation'
import { drawFresh, hasNegative } from './checkValues'
import { renderQuestion, type Parameters } from '../questions/paramEngine'
import { openingFor } from './skillEntry'
import { typedReply } from './typedExpression'
import { lineUp } from './sequenceFigures'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'
import type { Block, SolveStep, Stage } from '../../data/investigations/types'

/**
 * Finding the nth term. Every sum and every rule on the page is true, no wrong
 * method lands on the right answer, no picture gives an answer away, and a
 * wrong answer in practice opens the section that teaches it.
 */

const expectNone = (problems: string[]) => expect(problems.slice(0, 10)).toEqual([])
const distinct = (xs: readonly (number | string)[]) => new Set(xs).size === xs.length
const says = (v: number | string) => (typeof v === 'number' && v < 0 ? `−${-v}` : String(v))

/** Each section, once per version of it. */
function stages(section: number): Stage[] {
  const seen = new Map<string, Stage>()
  for (const p of allDraws(inv.parameters)) {
    const s = inv.build(p)[section]
    const key = JSON.stringify([s.ask, s.blocks, s.conclude])
    if (!seen.has(key)) seen.set(key, s)
  }
  return [...seen.values()]
}
const SECTIONS = [0, 1, 2, 3]
const everyStage = () => SECTIONS.flatMap(k => stages(k).map(s => [k + 1, s] as const))
type Solve = Extract<Block, { kind: 'solve' }>
const solves = (s: Stage) => s.blocks!.filter((b): b is Solve => b.kind === 'solve')

/** Every string anywhere in a stage. Pictures are checked on their own. */
function strings(x: unknown): string[] {
  if (typeof x === 'string') return [x]
  if (Array.isArray(x)) return x.flatMap(strings)
  if (!x || typeof x !== 'object') return []
  return Object.values(x).flatMap(strings)
}

function worth(text: string): number | null {
  const js = text.trim().replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
  if (!/^[\d\s+\-*/().]+$/.test(js) || !/\d/.test(js)) return null
  try {
    const v = Function(`return (${js})`)() as number
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

/** Every "this = that" between numbers that is not true. A side with an n in it is no sum. */
function falseSums(text: string): string[] {
  const out: string[] = []
  for (const chain of text.match(/(?<![\dn] ?[+−×÷=]? ?)[(−\d][\d\s()+−×÷.]*(?:=\s*[(−\d][\d\s()+−×÷.]*)+/g) ?? []) {
    const sides = chain.split('=').map(s => s.trim().replace(/[.\s]+$/, ''))
    for (let k = 1; k < sides.length; k++) {
      const [l, r] = [worth(sides[k - 1]), worth(sides[k])]
      if (l !== null && r !== null && Math.abs(l - r) > 1e-9) out.push(`"${sides[k - 1]} = ${sides[k]}"`)
    }
  }
  return out
}

describe('how it writes a rule', () => {
  it('is the paper\'s way', () => {
    expect([rule(5, -1), rule(-4, 35), rule(1, 7), rule(4, 0), rule(-1, 6), rule(-3, -2)])
      .toEqual(['5n − 1', '35 − 4n', 'n + 7', '4n', '6 − n', '−3n − 2'])
    expect([1, 2, 3, 4, 11, 12, 13, 20, 21, 22, 111].map(ordinal))
      .toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '20th', '21st', '22nd', '111th'])
    expect(times(-3)).toBe('−3n')
  })
})

describe('every sum the page writes', () => {
  it('is true, in every version of every section', () => {
    const problems: string[] = []
    let read = 0
    for (const [k, s] of everyStage()) for (const t of strings(s)) {
      read += (t.match(/=/g) ?? []).length
      problems.push(...falseSums(t).map(f => `section ${k}: ${f} in "${t}"`))
    }
    expectNone(problems)
    expect(read).toBeGreaterThan(200)
  })

  it('is caught when it is not', () => {
    expect(falseSums('Check it: 4 × 21 + 3 = 84 + 3 = 88.')).toHaveLength(1)
    expect(falseSums('3 × 50 = 150, and 150 + 8 = 159.')).toHaveLength(1)
    expect(falseSums('First term: 23 − 3 = 20. Second term: 23 − 6 = 17.')).toEqual([])
    expect(falseSums('4n = 84, and 5n − 2 = 62')).toEqual([])
  })
})

describe('every typed answer', () => {
  /** Each typed step of the lesson, once. */
  const typedSteps = () => everyStage().flatMap(([k, s]) => solves(s).flatMap(b => b.steps.flatMap(step =>
    (step.ask?.kind === 'type' ? [{ k, b, step, ask: step.ask as Extract<SolveStep['ask'], { kind: 'type' }> }] : []))))

  it('is right as written, and each named wrong one is answered as itself, opening with it', () => {
    const problems: string[] = []
    for (const { k, step, ask } of typedSteps()) {
      if (!typedReply(step, String(ask.answer))?.right) problems.push(`section ${k}: ${ask.answer} marked wrong at "${step.line}"`)
      if (!distinct([String(ask.answer), ...(ask.wrong ?? []).map(w => String(w.value))])) problems.push(`section ${k}: two values the same at "${step.line}"`)
      for (const w of ask.wrong ?? []) {
        const r = typedReply(step, String(w.value))
        if (!r || r.right || r.why !== w.why) problems.push(`section ${k}: ${w.value} not answered as itself at "${step.line}"`)
        const typed = typeof w.value === 'number' ? says(+w.value.toFixed(2)) : w.value
        if (!w.why.startsWith(`${typed} `)) problems.push(`"${w.why}" does not open with ${w.value}`)
      }
    }
    for (const [, s] of everyStage()) {
      if (s.predict?.on.kind !== 'numbers') continue
      for (const part of s.predict.on.parts) {
        if (!distinct([part.answer, ...part.traps.map(t => t.value)])) problems.push(`${s.ask}: two values are the same`)
        for (const t of part.traps) {
          const m = markTyped([part], [String(t.value)])
          if (m?.parts[0].text !== t.response || !t.response.startsWith(`${says(t.value)} `)) problems.push(`${t.value}: ${t.response}`)
        }
      }
    }
    expectNone(problems)
    expect(typedSteps().length).toBeGreaterThan(50)
  })

  it('gives a rule its marks however it is written', () => {
    const wants: [string, string[]][] = [
      ['35 − 4n', ['35-4n', '-4n+35', '−4n + 35']],
      ['5n − 4', ['5n-4', '-4+5n', '5 × n − 4']],
      ['7n + 2', ['7n+2', '2 + 7n', '7N + 2']],
    ]
    for (const [answer, ways] of wants) {
      const step: SolveStep = { move: 'x', line: 'x', ask: { kind: 'type', expression: true, before: '', answer, after: '' } }
      for (const w of ways) expect(typedReply(step, w)?.right, w).toBe(true)
    }
  })

  it('is not a number already in its question, or the box looks like that number', () => {
    const problems: string[] = []
    for (const { k, b, ask } of typedSteps()) {
      if (typeof ask.answer !== 'number') continue
      const given = ([b.start, ask.before, ask.after].join(' ').match(/−?\d+/g) ?? []).map(n => Math.abs(Number(n.replace('−', '-'))))
      if (given.includes(Math.abs(ask.answer))) problems.push(`section ${k}: ${b.start} | ${ask.before}[${ask.answer}]${ask.after}`)
    }
    expectNone(problems)
  })

  it('is never given in the reply to a wrong one, nor in what any other wrong answer is told', () => {
    const problems: string[] = []
    for (const { k, step, ask } of typedSteps()) {
      const has = (t: string) => (typeof ask.answer === 'number'
        ? (t.match(/−?\d+(?:\.\d+)?/g) ?? [] as string[]).includes(says(ask.answer))
        : t.split(String(ask.answer)).slice(1).some(rest => !/^\d/.test(rest)))
      for (const w of ask.wrong ?? []) if (has(w.why)) problems.push(`section ${k}, answer ${ask.answer}: "${w.why}"`)
      if (has(step.move)) problems.push(`section ${k}, answer ${ask.answer}: "${step.move}"`)
    }
    expectNone(problems)
  })
})

describe('the numbers', () => {
  it('keep the third term apart from every slip, and off the place itself', () => {
    for (const [m, c] of S2_RULE) {
      expect(distinct([term(m, c, 3), Number(`${m}3`) + c, m + 3 + c, 3 * m, term(m, c, 1), term(m, c, 2)])).toBe(true)
      expect([term(m, c, 1), term(m, c, 2), Math.abs(c), m]).not.toContain(3)
    }
    for (const [m, c, n] of S2_FAR) {
      expect(distinct([term(m, c, n), m + n + c, Number(`${m}${n}`) + c, m * (n + c), m * n])).toBe(true)
    }
  })

  it('put the end of each rule out of sight in section 1, and never let the first term be the end', () => {
    for (const [m, c] of [...S1_TABLE, ...S1_OWN]) {
      expect([1, 2, 3, 4].map(n => term(m, c, n))).not.toContain(c)
      expect(m).not.toBe(c)
    }
  })

  it('go down, once past 0, in section 3, and once start below it', () => {
    const fourth = S3_DOWN.map(([d, c]) => term(-d, c, 4))
    expect(fourth.filter(v => v < 0)).toHaveLength(1)
    expect(S3_LESS.every(([, c]) => c < 0)).toBe(true)
    expect(S3_LESS.filter(([m, c]) => term(m, c, 1) < 0)).toHaveLength(1)
    for (const [top, less] of S3_READ) expect(term(-less, top, 3)).toBeGreaterThan(0)
  })

  it('add no more than 20 in section 3', () => {
    for (const [, c] of [...S3_DOWN, ...S3_LESS]) expect(Math.abs(c)).toBeLessThanOrEqual(20)
  })

  it('have two terms with others between them, and a wrong share for dividing by the later place', () => {
    for (const [m, c, a, b] of S3_GAPS) {
      expect(b - a).toBeGreaterThan(1)
      expect(b).toBeLessThanOrEqual(5)
      expect((term(m, c, b) - term(m, c, a)) / b).not.toBe(m)
    }
  })

  it('are in the sequence or not as the page says', () => {
    for (const [m, c, v] of S4_NOT) {
      expect((v - c) % m).not.toBe(0)
      // "6n = 65" beside "the 10th term is 65" reads as if 65 were the answer (found on the page, 2026-12-28).
      const below = Math.floor((v - c) / m)
      expect([term(m, c, below), term(m, c, below + 1)]).not.toContain(v - c)
    }
    for (const [m, c, v] of S4_IN) expect((v - c) % m).toBe(0)
    for (const [m, c, v] of S4_JO) {
      // Undone the wrong way it comes out whole, and undone the right way it does not.
      expect((v + c) % m).toBe(0)
      expect((v - c) % m).not.toBe(0)
      expect(term(m, c, (v + c) / m)).not.toBe(v)
    }
  })

  it('differ between the parts of a section', () => {
    for (let k = 0; k < 4; k++) {
      expect(distinct([S2_RULE[k], S2_FAR[k]].map(x => rule(x[0], x[1])))).toBe(true)
      expect(distinct([S1_TABLE[k], S1_OWN[k]].map(x => rule(x[0], x[1])))).toBe(true)
      expect(distinct([S4_NOT[k], S4_IN[k], S4_JO[k]].map(x => rule(x[0], x[1])))).toBe(true)
      expect(distinct([rule(-S3_READ[k][1], S3_READ[k][0]), rule(-S3_DOWN[k][0], S3_DOWN[k][1])])).toBe(true)
    }
  })
})

it('never offers a bare Yes or No to predict, since the page answers a right one with "Yes."', () => {
  for (const [, s] of everyStage()) {
    if (s.predict?.on.kind === 'choice') for (const o of s.predict.on.options) expect(o).not.toMatch(/^(yes|no)$/i)
  }
})

it('offers no two choices that say the same thing', () => {
  const problems: string[] = []
  for (const [k, s] of everyStage()) for (const b of s.blocks!) {
    if (b.kind === 'solve') for (const step of b.steps) {
      if (step.ask?.kind === 'choose' && !distinct([step.line, ...step.ask.wrong.map(w => w.line)])) problems.push(`section ${k}: ${step.line}`)
    }
    if (b.kind === 'mistake' && !distinct(b.reason.options)) problems.push(`section ${k}: ${b.label}`)
    if (b.kind === 'compare' && !distinct(b.question.options)) problems.push(`section ${k}: ${b.label}`)
  }
  expectNone(problems)
})

describe('the pictures', () => {
  const drawn = (): RenderedGrid[] => everyStage().flatMap(([, s]) => solves(s).flatMap(b =>
    (b.figure ? Array.from({ length: b.steps.length + 1 }, (_, at) => b.figure!(at)) : [])))

  it('stay inside their frame, with every label clear of the others', () => {
    const problems: string[] = []
    for (const g of drawn()) {
      for (const l of g.labels!) {
        const half = labelHalfWidth(l.text) / CELL
        if (l.x - half < -40 / CELL || l.x + half > g.x.max + 16 / CELL || l.y > g.y.max) problems.push(`${g.alt}: "${l.text}" at ${l.x}, ${l.y}`)
        for (const m of g.labels!) {
          if (l === m || Math.abs(l.y - m.y) > 0.45 || l.x > m.x) continue
          if (m.x - l.x < half + labelHalfWidth(m.text) / CELL + 0.05) problems.push(`${g.alt}: "${l.text}" and "${m.text}"`)
        }
      }
    }
    expectNone(problems)
    expect(drawn().length).toBeGreaterThan(50)
  })

  it('never show an answer before it is given', () => {
    const problems: string[] = []
    for (const [k, s] of everyStage()) for (const b of solves(s)) {
      if (!b.figure) continue
      b.steps.forEach((step, at) => {
        if (step.ask?.kind !== 'type') return
        const labels = b.figure!(at).labels!.map(l => l.text)
        const ask = step.ask
        if (typeof ask.answer === 'number') {
          // A place number is not the answer given away: the places are the question.
          const shown = labels.filter(t => t.replace(/^[+−] /, '') === says(ask.answer as number))
          if (shown.length && !/^[1-5]$/.test(says(ask.answer))) problems.push(`section ${k} "${b.label}" step ${at + 1} shows ${ask.answer}`)
          if (labels.includes(`+ ${ask.answer}`) || labels.includes(`− ${ask.answer}`)) problems.push(`section ${k} "${b.label}" step ${at + 1} shows the change`)
        }
      })
    }
    expectNone(problems)
  })

  it('line every row up by place, with one arrow a column', () => {
    const g = lineUp([{ name: 'n', values: ['1', '2'] }, { name: '4n', values: ['4', '8'] }, { name: 'Term', values: ['7', '11'] }], '+ 3')
    expect(g.background.match(/<polygon/g)).toHaveLength(2)
    expect(g.labels!.filter(l => l.text === '+ 3')).toHaveLength(2)
    expect(new Set(g.labels!.filter(l => ['1', '4', '7'].includes(l.text)).map(l => l.x)).size).toBe(1)
    expect(() => lineUp([{ name: 'n', values: ['1', '2'] }, { name: '4n', values: ['4'] }])).toThrow()
  })

  it('put a curly arrow between each number and the next, above one row and below the other, and keep the room for one to come', () => {
    const rows = [{ name: 'n', values: ['1', '2', '3'] }, { name: '4n', values: ['4', '8', '12'] }, { name: 'Term', values: ['7', '11', '15'] }]
    const y = (g: RenderedGrid, text: string) => g.labels!.find(l => l.text === text)!.y
    const g = lineUp(rows, '+ 3', { over: '+ 4', under: '+ 4' })
    const arrows = g.labels!.filter(l => l.text === '+ 4').map(l => l.y)
    expect(arrows).toHaveLength(4)
    expect(Math.max(...arrows)).toBeGreaterThan(y(g, '4'))
    expect(Math.min(...arrows)).toBeLessThan(y(g, '7'))
    expect(g.background.match(/<polygon/g)).toHaveLength(3 + 4)
    const before = lineUp(rows, '?', { over: '', under: '?' })
    expect([before.y.max, y(before, '4'), y(before, '7')]).toEqual([g.y.max, y(g, '4'), y(g, '7')])
  })
})

it('starts from a sequence, and writes no rule with n in it until one has been worked out in numbers', () => {
  for (const s of stages(0)) {
    const before = strings([s.intro, s.ask, s.predict, s.blocks![0]]).filter(t => /\bnth\b|(^|[^a-z])n\b/i.test(t))
    expect(before).toEqual([])
    expect(s.ask).toMatch(/\d+, \d+, \d+, \d+, …/)
    expect(s.blocks!.map(b => b.label)).toEqual(['Line them up', 'Write it as a rule', 'Your turn'])
  }
})

it('leaves out counting nine steps from the first term, and "arithmetic"', () => {
  const problems: string[] = []
  for (const [, s] of everyStage()) for (const t of strings({ ...s, check: [] })) if (/nine steps|9 steps|arithmetic/i.test(t)) problems.push(t)
  expectNone(problems)
})

describe('what the review of 2027-01-02 asked for', () => {
  it('first asks only what the sequence changes by, over its curly arrows', () => {
    for (const s of stages(0)) {
      expect(s.ask).toMatch(/How much does it change by each time\?$/)
      expect(s.figure!.labels!.filter(l => l.text === '?')).toHaveLength(3)
      const on = s.predict!.on
      if (on.kind !== 'numbers') throw new Error('not typed')
      expect(s.predict!.reveal!.labels!.filter(l => l.text === `+ ${on.parts[0].answer}`)).toHaveLength(3)
      expect(markTyped(on.parts, [`+${on.parts[0].answer}`])?.parts[0].right).toBe(true)
      const own = solves(s).find(b => b.label === 'Your turn')!
      expect(own.steps.map(x => x.line.replace(/\d+/g, '#'))).toEqual(['Each term changes by #', 'In the first place, # + # = #', 'nth term = #n + #'])
    }
  })

  it('tests no made-up rule in section 2', () => {
    for (const s of stages(1)) expect(s.blocks!.map(b => b.label)).toEqual(['The rest of the first four', 'Your turn'])
  })

  it('offers only the rules to choose from when going down, not where they lead', () => {
    for (const s of stages(2)) {
      const ask = solves(s)[0].steps[1]
      if (ask.ask?.kind !== 'choose') throw new Error('not a choice')
      for (const line of [ask.line, ...ask.ask.wrong.map(w => w.line)]) expect(line).toMatch(/^(−?\d+n|n − \d+)$/)
    }
  })

  it('answers the difference given for the number of steps, and a later term lined up as if it were the first', () => {
    for (const [k, s] of stages(2).entries()) {
      const [m, c, a, b] = S3_GAPS[k]
      const [count, , last] = solves(s)[2].steps
      expect(typedReply(count, String(m * (b - a)))?.why).toMatch(/is the difference between the two terms/)
      expect(typedReply(last, rule(m, term(m, c, a) - m))?.why).toMatch(/as if it were the first term/)
    }
  })

  it('states the last two rules in general, with no number from the page', () => {
    for (const k of [2, 3]) for (const s of stages(k)) {
      expect(strings([s.conclude!.sentence, s.conclude!.slots.map(x => x.options)]).join(' ').replace('bigger than 0', '')).not.toMatch(/\d/)
    }
  })
})

it('is finished: the under construction notice is off (the user, 2027-01-02)', () => {
  expect(inv.underConstruction).toBeUndefined()
})

it('closes section 3 on a rule with a negative number in it, every time', () => {
  for (const s of stages(2)) expect(s.check!.find(c => c.questionId === Q_ANY)!.negativeAnswer).toBe(true)
  // The question as it is in the bank (2027-01-02), which also draws rules like 4n + 3.
  const parameters: Parameters = {
    a: { type: 'integer', min: -10, max: 10, constraints: [{ type: 'neq', target: 0, target_type: 'value' }] },
    b: { type: 'integer', min: -8, max: 8, constraint: { type: 'not_zero' } },
  } as Parameters
  const draw = () => renderQuestion('{{a + b}}, {{a + 2*b}}, {{a + 3*b}}, {{a + 4*b}}, ...', '{{b}}n + {{a}}', [], null, parameters)
  const plain = Array.from({ length: 300 }, () => draw().answer)
  expect(plain.some(a => !hasNegative(a))).toBe(true)
  const kept = Array.from({ length: 300 }, () => drawFresh(draw, [], r => hasNegative(r.answer)).answer)
  expect(kept.filter(a => !hasNegative(a))).toEqual([])
  // Both ways of having one still turn up: going down, and less than the times table.
  expect(kept.some(a => /^[-−]/.test(a))).toBe(true)
  expect(kept.some(a => /^\d*n [-−]/.test(a))).toBe(true)
})

it('has no boxes to try numbers in, and says yes or no only when asked', () => {
  const problems: string[] = []
  for (const [k, s] of everyStage()) {
    expect(s.control).toBeUndefined()
    for (const b of solves(s)) for (const step of b.steps) {
      if (step.ask?.kind !== 'choose' || !step.ask.yesNo) continue
      for (const w of step.ask.wrong) if (/\b(yes|no)\b/i.test(w.why)) problems.push(`section ${k}: ${w.why}`)
    }
  }
  expectNone(problems)
})

it('uses the plain words: place, never "position", "index", "coefficient", "constant" or "integer"', () => {
  const problems: string[] = []
  for (const [, s] of everyStage()) for (const t of strings({ ...s, check: [] })) {
    if (/\b(position|index|coefficient|constant|integer|substitute)\b/i.test(t)) problems.push(t)
  }
  expectNone(problems)
})

describe('where a wrong answer goes', () => {
  const at = (q: string, tag?: string) => sectionForQuestion(inv, q, tag)

  it('is the section on it, whatever slip the trap names', () => {
    expect(at(Q_NTH)).toBe(0)
    expect(at(Q_NTH, 'omitted_a_final_step')).toBe(0)
    expect(at(Q_USE)).toBe(1)
    expect(at(Q_USE, 'omitted_a_final_step')).toBe(1)
    expect(at(Q_ANY)).toBe(2)
    expect(at(Q_ANY, 'omitted_a_final_step')).toBe(2)
    for (const tag of ['stopped_at_an_intermediate', 'sign_error', 'omitted_a_final_step']) expect(at(Q_TWO_TERMS, tag)).toBe(2)
    for (const tag of ['stopped_at_an_intermediate', 'sign_error']) expect(at(Q_WHICH, tag)).toBe(3)
    expect(at(Q_WHICH)).toBe(3)
    expect(at(Q_IS_IT, 'sign_error')).toBe(3)
    expect(at(Q_TILES)).toBe(3)
  })

  it('and the track opens the skill with the lesson, which Sequences leads on to', () => {
    expect(openingFor('finding_the_nth_term')?.kind).toBe('investigation')
    const [p] = allDraws(sequencesInvestigation.parameters)
    expect(sequencesInvestigation.build(p).at(-1)!.links?.map(l => l.skillId)).toEqual(['finding_the_nth_term'])
  })
})
