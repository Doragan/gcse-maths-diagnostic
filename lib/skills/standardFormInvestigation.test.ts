import { describe, it, expect } from 'vitest'
import {
  standardFormInvestigation as inv, S1_PLANETS, S1_NUMBER, S1_WORDS, S2_SMALL, S2_SIZES, S3_PAIR, S3_SMALL,
  S3_ORDER, S4_SUM, S4_TWO_APART, S4_PASS_TEN, S5_BLOCKS, S5_BOTH, S5_MIA, S5_PASS_TEN, S4_JUST_ADD, addTraps, ord, toStandard, waysToWrite,
} from '../../data/investigations/standardForm'
import { allDraws, lineOptions, markTyped, sectionForQuestion } from './investigation'
import { entryForSkills, openingFor } from './skillEntry'
import { typedReply } from './typedExpression'
import { inRange, readStandardForm, standardFormReply } from './standardForm'
import { comparePieces, addPieces, blocks, WIDTH } from './standardFormFigures'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { Block, Stage } from '../../data/investigations/types'

/**
 * Standard form. Every sum on the page is true, no wrong method lands on the
 * right answer, no number stands for two things in one step, and a wrong
 * answer in practice opens the section, or the worked example, that teaches it.
 */

const expectNone = (problems: string[]) => expect(problems.slice(0, 10)).toEqual([])
const distinct = (xs: readonly (number | string)[]) => new Set(xs).size === xs.length

/** Each section, once per version of it. */
function stages(section: number): Stage[] {
  const seen = new Map<string, Stage>()
  for (const p of allDraws(inv.parameters)) {
    const s = inv.build(p)[section]
    const key = JSON.stringify([s.ask, s.blocks])
    if (!seen.has(key)) seen.set(key, s)
  }
  return [...seen.values()]
}
const block = <K extends Block['kind']>(s: Stage, kind: K, nth = 0) =>
  s.blocks!.filter(b => b.kind === kind)[nth] as Extract<Block, { kind: K }>

/** A section's solve step, by its heading. */
const labelled = (s: Stage, label: string) => {
  const b = s.blocks!.find(x => x.label === label)
  if (b?.kind !== 'solve') throw new Error(`no solve step called "${label}"`)
  return b
}

// ─── Sums on the page ────────────────────────────────────────────────────────

const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** A line of arithmetic as the page writes it, worked out, or null if it is not one. */
function worth(text: string): number | null {
  const js = text.trim()
    .replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, '$1')
    .replace(/⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => `**(${m.startsWith('⁻') ? '-' : ''}${[...m.replace('⁻', '')].map(c => RAISED.indexOf(c)).join('')})`)
    .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
  if (!/^[\d\s+\-*/().]+$/.test(js) || !/\d/.test(js)) return null
  try {
    const v = Function(`return (${js})`)() as number
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

/** Every "this = that" in a piece of text that is not true. */
function falseSums(raw: string): string[] {
  // "10 to the power 6" is how a line with a box in it writes 10⁶; one still waiting for its box is no sum yet.
  const text = raw.replace(/ to the power (\d+)/g, (_, n: string) => [...n].map(c => RAISED[Number(c)]).join(''))
    .replace(/=[^=]*to the power\s*$/, '')
  const out: string[] = []
  const SUM = /[(−\d][\d\s\u00a0.()+−×÷⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*(?:=\s*[(−\d][\d\s\u00a0.()+−×÷⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*)+/g
  for (const chain of text.match(SUM) ?? []) {
    const sides = chain.split('=').map(s => s.trim().replace(/[.\s]+$/, ''))
    const values = sides.map(worth)
    for (let k = 1; k < sides.length; k++) {
      const [l, r] = [values[k - 1], values[k]]
      if (l === null || r === null) continue
      if (Math.abs(l - r) > 1e-9 * Math.max(Math.abs(l), Math.abs(r))) out.push(`"${sides[k - 1]} = ${sides[k]}"`)
    }
  }
  return out
}

/** Every string anywhere in a stage, less Mia's wrong lines, which are wrong on purpose. */
function strings(x: unknown): string[] {
  if (typeof x === 'string') return [x]
  if (Array.isArray(x)) return x.flatMap(strings)
  if (!x || typeof x !== 'object') return []
  const o = x as Record<string, unknown>
  return Object.entries(o).flatMap(([k, v]) => (o.kind === 'mistake' && k === 'lines' ? [] : strings(v)))
}

describe('every sum the page writes', () => {
  it('is true, in every version of every section', () => {
    const problems: string[] = []
    let read = 0
    for (let k = 0; k < 5; k++) {
      for (const s of stages(k)) {
        const texts = strings({ ...s, figure: undefined })
        for (const t of texts) {
          read += (t.match(/=/g) ?? []).length
          problems.push(...falseSums(t).map(f => `section ${k + 1}: ${f} in "${t}"`))
        }
      }
    }
    expectNone(problems)
    expect(read).toBeGreaterThan(150)
  })

  it('is caught when it is not', () => {
    expect(falseSums('2 × 10⁵ = 20 000')).toHaveLength(1)
    expect(falseSums('8 × 10⁻⁶ = 0.00008')).toHaveLength(1)
    expect(falseSums('Written out, 5 000 000 + 30 000 = 5 030 000. Or 500 + 3 = 503.')).toEqual([])
    expect(falseSums('(2 × 10⁸) + (3 × 10⁷) = 2.3 × 10⁸')).toEqual([])
    expect(falseSums('A million is 1 000 000 = 10 to the power 7')).toHaveLength(1)
    expect(falseSums('20 × 10⁴ + 6 × 10⁴ = 25 × 10⁴')).toHaveLength(1)
  })

  it('is written in standard form wherever it is said to be', () => {
    expect(toStandard(2_600_000)).toEqual(['2.6', 6])
    expect(toStandard(1_700_000)).toEqual(['1.7', 6])
    expect(toStandard(7)).toEqual(['7', 0])
    expect(ord('7.8', 11).replace(/\s/g, '')).toBe('780000000000')
  })
})

describe('every typed answer', () => {
  it('is right as written, and each named wrong one is answered as itself, opening with it', () => {
    const problems: string[] = []
    let steps = 0
    for (let k = 0; k < 5; k++) {
      for (const s of stages(k)) {
        for (const b of s.blocks ?? []) {
          if (b.kind !== 'solve') continue
          for (const step of b.steps) {
            const ask = step.ask
            if (ask?.kind !== 'type') continue
            steps++
            if (!typedReply(step, String(ask.answer))?.right) problems.push(`${ask.answer} marked wrong at "${step.line}"`)
            for (const w of ask.wrong ?? []) {
              const r = typedReply(step, String(w.value))
              if (!r || r.right || r.why !== w.why) problems.push(`${w.value} not answered as itself at "${step.line}"`)
              if (!w.why.startsWith(`${w.value} `)) problems.push(`"${w.why}" does not open with ${w.value}`)
            }
          }
        }
        if (s.predict?.on.kind === 'numbers') {
          for (const part of s.predict.on.parts) {
            if (!distinct([part.answer, ...part.traps.map(t => t.value)])) problems.push(`${s.ask}: two values are the same`)
            for (const t of part.traps) {
              const m = markTyped([part], [String(t.value)])
              if (m?.parts[0].text !== t.response || !t.response.startsWith(`${t.value} `)) problems.push(`${t.value}: ${t.response}`)
            }
          }
        }
      }
    }
    expectNone(problems)
    expect(steps).toBeGreaterThan(40)
  })

  it('never tells a try outside standard form that it is right', () => {
    const step = labelled(stages(3)[0], 'Your turn').steps[0]
    const [c, p, d] = S4_TWO_APART[0]
    expect(typedReply(step, `${100 * c + d} × 10^${p - 2}`)).toMatchObject({ right: false, misconception: 'answer_not_in_requested_form' })
  })
})

describe('section 1: what it is, and why', () => {
  it('has the nearer planet start with the bigger figures, so going by those is always wrong', () => {
    for (const [, [nf, np], , [ff, fp]] of S1_PLANETS) {
      expect(fp).toBeGreaterThan(np)
      expect(Number(nf)).toBeGreaterThan(Number(ff))
    }
  })

  it('names the planets only once the question is answered', () => {
    for (const s of stages(0)) {
      const asked = [s.intro, s.ask, s.predict!.prompt, ...(s.predict!.on.kind === 'choice' ? s.predict!.on.options : [])].join(' ')
      expect(asked).not.toMatch(/Mars|Jupiter|Saturn|Uranus|Neptune/)
    }
  })

  it('writes one number three ways: the biggest first number has the smallest power, and only the middle one is standard form', () => {
    for (const n of S1_NUMBER) {
      const [ali, beth, cara] = waysToWrite(n)
      expect(ali.power).toBeLessThan(beth.power)
      expect(beth.power).toBeLessThan(cara.power)
      expect(Number(ali.first)).toBeGreaterThanOrEqual(10)
      expect([beth.first, beth.power]).toEqual([...n])
      expect(Number(beth.first)).toBeGreaterThanOrEqual(1)
      expect(Number(beth.first)).toBeLessThan(10)
      expect(Number(cara.first)).toBeLessThan(1)
      for (const w of [ali, beth, cara]) expect(ord(w.first, w.power)).toBe(ord(n[0], n[1]))
    }
    expect(waysToWrite(S1_NUMBER[0])).toEqual([{ first: '630', power: 2 }, { first: '6.3', power: 4 }, { first: '0.63', power: 5 }])
  })

  it('asks who wrote the biggest, when nobody did, and says so only afterwards', () => {
    for (const s of stages(0)) {
      const b = block(s, 'compare')
      expect(b.methods.map(m => m.name)).toEqual(['Ali', 'Beth', 'Cara'])
      const values = b.methods.map(m => worth(m.lines[0].line))
      expect(new Set(values.map(v => v!.toPrecision(12))).size).toBe(1)
      expect(b.question.options[b.question.correct]).toContain('equal')
      expect([b.intro, b.start].join(' ')).not.toMatch(/same|equal|standard/i)
      // Each is multiplied out, to the one number.
      const ends = b.explain.slice(0, 3).map(t => t.split(' = ')[1])
      expect(new Set(ends).size).toBe(1)
      // A wrong pick is told what is true of it, and the answer stays in the explanation.
      b.question.wrong.forEach((w, k) => {
        if (k !== b.question.correct) expect(w.startsWith(b.question.options[k])).toBe(true)
      })
    }
  })

  it('meets powers of 10 in words before the three ways, and has nothing to try', () => {
    for (const s of stages(0)) {
      expect(s.blocks!.map(b => b.label)).toEqual(['You do it already', 'Three numbers', 'Read a calculator'])
      expect(s.control).toBeUndefined()
      expect(s.observe).toBeUndefined()
      expect(JSON.stringify(s.conclude)).not.toMatch(/your table/i)
    }
  })

  it('has a first number in the words with neither the power, nor the zeros, nor the figures of the word in it', () => {
    for (const [, first, word] of S1_WORDS) {
      const p = word === 'million' ? 6 : 9
      for (const n of [p, p - 1, p + 1]) expect(first, `${first} ${word}`).not.toContain(String(n))
    }
  })
})

describe('section 2: small numbers', () => {
  it('never has the first number equal to the power, or to what a slip counts', () => {
    for (const [, , a, n] of S2_SMALL) expect(distinct([a, n, n - 1, n + 1])).toBe(true)
  })

  it('offers one size that could be real, all with the same first number', () => {
    for (const s of S2_SIZES) {
      expect(distinct([s.power, ...s.wrong.map(w => w.power)])).toBe(true)
      expect(s.wrong.some(w => w.power === -s.power), s.what).toBe(true)
    }
  })

  it('only asks about things that are small', () => {
    for (const s of S2_SIZES) {
      expect(s.power, s.what).toBeLessThan(0)
      expect(s.first, s.what).not.toContain(String(-s.power))
    }
  })

  it('goes down the ladder past 10⁰', () => {
    for (const s of stages(1)) expect(block(s, 'ladder').down).toEqual([1, 0, -1, -2, -3])
  })
})

describe('section 3: bigger or smaller', () => {
  it('always has the bigger number with the smaller first number', () => {
    for (const [a, p, b] of S3_PAIR) {
      expect(a).toBeLessThan(b)
      expect(a * 10 ** p).toBeGreaterThan(b * 10 ** (p - 1))
      expect(distinct([a, b, p, p - 1])).toBe(true)
    }
    for (const [a, p, b] of S3_SMALL) {
      expect(a).toBeLessThan(b)
      expect(distinct([a, b, p, p + 1])).toBe(true)
    }
  })

  it('puts four in the right order, which no wrong method starts the same way', () => {
    for (const set of S3_ORDER) {
      const v = set.map(([a, p]) => a * 10 ** p)
      expect([...v].sort((x, y) => x - y)).toEqual(v)
      const first = (by: (x: readonly [number, number]) => number) => [...set].sort((x, y) => by(x) - by(y))[0]
      expect(first(([a]) => a)).not.toBe(set[0])
      expect(first(([a, p]) => a * 10 ** Math.abs(p))).not.toBe(set[0])
      expect(set[1][1]).toBe(set[2][1])
      expect(distinct([...set.map(([a]) => a), ...new Set(set.map(([, p]) => Math.abs(p)))])).toBe(true)
    }
  })

  it('answers each wrong pick with something true of it', () => {
    const problems: string[] = []
    for (const s of stages(2)) {
      const order = block(s, 'solve', 1)
      order.steps.forEach((step, k) => {
        if (step.ask?.kind !== 'choose') return
        const left = [step.line, ...step.ask.wrong.map(w => w.line)].map(t => readStandardForm(t)!)
        const lowest = Math.min(...left.map(r => r.power))
        for (const w of step.ask.wrong) {
          const r = readStandardForm(w.line)!
          if (/lowest left/.test(w.why) !== (r.power === lowest)) problems.push(`step ${k + 1}: ${w.why}`)
          if (/all less than 1/.test(w.why) && left.some(x => x !== r && x.power > 0 && x.power !== r.power)) problems.push(`step ${k + 1}: ${w.why}`)
          if (/smallest first number, but/.test(w.why) && r.power === lowest) problems.push(`step ${k + 1}: ${w.why}`)
        }
      })
    }
    expectNone(problems)
  })
})

describe('section 4: adding', () => {
  it('never has a wrong method come to the right answer, nor a number that means two things', () => {
    const problems: string[] = []
    const check = (a: number, p: number, b: number, q: number) => {
      const right = a * 10 ** p + b * 10 ** q
      for (const [f, e] of Object.values(addTraps(a, p, b, q))) {
        if (f * 10 ** e === right) problems.push(`${a},${p} + ${b},${q}: ${f} × 10^${e}`)
        if (f >= 10) problems.push(`${a} + ${b} passes 10`)
      }
      if (!distinct([a, b, a + b, p, q])) problems.push(`${a},${p} + ${b},${q} repeats a number`)
    }
    for (const [a, p, b] of S4_SUM) check(a, p, b, p - 1)
    for (const [a, p, b] of S4_TWO_APART) check(a, p, b, p - 2)
    for (const [a, b, p] of S4_PASS_TEN) {
      if (a + b <= 10) problems.push(`${a} + ${b} does not pass 10`)
      if (!distinct([a, b, p, p + 1])) problems.push(`${a}, ${b}, ${p} repeats a number`)
    }
    expectNone(problems)
  })

  it('says why the power goes up when the first numbers pass 10', () => {
    for (const s of stages(3)) {
      const step = labelled(s, 'And one more').steps[0]
      if (step.ask?.kind !== 'type' || !step.ask.standardForm) throw new Error('expected a standard form step')
      const [asIs, kept] = step.ask.wrong!
      for (const w of [asIs, kept]) {
        expect(w.why).toMatch(/is more than 10, and ten pieces of 10. make one piece of the next size up, so the power has to go up\.$/)
        expect(w.why).not.toContain(step.ask.answer)
      }
      // 14 × 10⁶ is what the first numbers come to as they stand: the right value, answered as that and never as right.
      const typed = standardFormReply(step.ask, step.move, String(asIs.value))
      expect(typed).toMatchObject({ right: false, why: asIs.why, misconception: 'answer_not_in_requested_form' })
      expect(asIs.why).toMatch(/has the right value, but it is not in standard form yet/)
      expect(standardFormReply(step.ask, step.move, step.ask.answer).right).toBe(true)
      expect(s.blocks!.find(b => b.label === 'And one more')).toMatchObject({ after: expect.stringContaining('so the power goes up by 1') })
      const past = labelled(s, 'Can you just add?').steps[2].ask
      if (past?.kind !== 'choose') throw new Error('expected a choice')
      expect(past.wrong[0].why).toContain('is more than 10, so the power goes up')
    }
  })

  it('starts with lengths, in the same figures as the sum in pieces', () => {
    for (const s of stages(3)) {
      expect(s.blocks!.map(b => b.label)).toEqual(['Start with lengths', 'Make the pieces match', 'Can you just add?', 'Your turn', 'And one more'])
      expect(s.control).toBeUndefined()
      expect(s.observe).toBeUndefined()
      const mm = labelled(s, 'Start with lengths').steps[0].ask
      const count = labelled(s, 'Make the pieces match').steps[1].ask
      if (mm?.kind !== 'type' || count?.kind !== 'type') throw new Error('expected typed steps')
      expect(mm.answer).toBe(count.answer)
    }
  })

  it('asks yes or no, and yes is right exactly when the powers match', () => {
    const problems: string[] = []
    const sums = new Set<string>()
    for (const s of stages(3)) {
      const answers = labelled(s, 'Can you just add?').steps.map(step => {
        if (step.ask?.kind !== 'choose') throw new Error('expected a choice')
        const [x, y] = step.line.split(':')[0].split(' + ').map(t => readStandardForm(t)!)
        const should = x.power === y.power ? 'Yes' : 'No'
        if (step.ask.yesNo !== should) problems.push(`${step.line} is asked as ${step.ask.yesNo}`)
        if (!step.line.endsWith(`: ${should.toLowerCase()}`)) problems.push(`${step.line} says the wrong thing`)
        if (step.ask.wrong[0].line.split(':')[0] !== step.line.split(':')[0]) problems.push(`${step.line} is two sums`)
        if (!step.ask.prompt!.includes(step.line.split(':')[0])) problems.push(`${step.ask.prompt} is not about ${step.line}`)
        // The student is about to try again, so the reply can't say yes or no for them.
        if (/\b(yes|no|can add|can't add)\b/i.test(step.ask.wrong[0].why)) problems.push(step.ask.wrong[0].why)
        sums.add(step.line)
        expect(lineOptions(step, 'any').map(o => o.label)).toEqual(['Yes', 'No'])
        expect(lineOptions(step, 'any').find(o => o.right)!.label).toBe(should)
        return should
      })
      expect(answers).toEqual(['Yes', 'No', 'Yes', 'Yes', 'No'])
    }
    expectNone(problems)
    expect(sums.size).toBe(20)
  })

  it('tempts each wrong rule with a sum it gets wrong', () => {
    for (const { plain, sameFirst, passTen, bothNegative, oneMinus } of S4_JUST_ADD) {
      expect(plain[0] + plain[2]).toBeLessThan(10)
      expect(sameFirst[0]).toBe(sameFirst[2])
      expect(sameFirst[0] + sameFirst[2]).not.toBe(sameFirst[1])
      expect(passTen[0] + passTen[2]).toBeGreaterThan(10)
      expect(bothNegative[1]).toBeLessThan(0)
      expect(oneMinus[1]).toBe(-oneMinus[3])
      expect(oneMinus[0] + oneMinus[2]).toBeLessThan(10)
      for (const [a, p, b] of [plain, passTen, bothNegative, oneMinus]) expect(distinct([a, b, a + b, Math.abs(p)])).toBe(true)
    }
  })
})

describe('section 5: multiplying', () => {
  it('never repeats a number, or has a wrong power that is right', () => {
    for (const [a, p, b, q] of S5_BLOCKS) {
      expect(a * b).toBeLessThan(10)
      expect(distinct([a, b, a * b, p, q, p + q, p * q])).toBe(true)
    }
    for (const [a, p, b] of S5_BOTH) expect(distinct([a, b, a * b, a + b, p, p - 1, 2 * p - 1])).toBe(true)
    for (const [a, b, p] of S5_MIA) {
      expect(distinct([a, b, a * b, p, 2 * p])).toBe(true)
      expect(2 * p).not.toBe(10)
    }
  })

  it('ends on a product that passes 10, as its check does, and never one that means two things', () => {
    const problems: string[] = []
    S5_PASS_TEN.forEach(([a, p, b, q], k) => {
      if (a * b <= 10 || a * b >= 100 || a * b % 10 === 0) problems.push(`${a} × ${b} is not a two-digit number to put right`)
      if (p + q === 10 || p + q + 1 === 10) problems.push(`${p} + ${q}: 10 as a power`)
      if (!distinct([a, b, a * b, a + b, p, q, p + q, p + q + 1, p * q])) problems.push(`${a},${p} × ${b},${q} repeats a number`)
      // The rule stands on the rectangle, so this is a new product and not that one again.
      if (a * b === S5_BLOCKS[k][0] * S5_BLOCKS[k][2]) problems.push(`${a} × ${b} is the rectangle's`)
    })
    expectNone(problems)
    for (const s of stages(4)) {
      expect(s.control).toBeUndefined()
      expect(s.observe).toBeUndefined()
      expect(s.blocks!.map(b => b.label)).toEqual(['Both ways', 'Spot the mistake', 'Past 10'])
    }
  })

  it('says why the power goes up, whichever way it was missed', () => {
    for (const s of stages(4)) {
      const step = labelled(s, 'Past 10').steps[1]
      if (step.ask?.kind !== 'type' || !step.ask.standardForm) throw new Error('expected a standard form step')
      const [asIs, kept, down] = step.ask.wrong!.map(w => standardFormReply(step.ask as never, step.move, String(w.value)))
      expect(asIs).toMatchObject({ right: false, misconception: 'answer_not_in_requested_form' })
      expect(asIs.why).toMatch(/has the right value, but it is not in standard form yet/)
      for (const r of [asIs, kept, down]) expect(r.why).toMatch(/so the power has to go up/)
      for (const r of [asIs, kept, down]) expect(r.why).not.toContain(String(step.ask.answer))
      const answer = worth(String(step.ask.answer))!
      const [k, d] = step.ask.wrong!.slice(1).map(w => worth(String(w.value))! / answer)
      expect(k).toBeCloseTo(1 / 10, 9)
      expect(d).toBeCloseTo(1 / 100, 9)
    }
  })

  it('has Mia slip on the second line, and only there', () => {
    for (const s of stages(4)) {
      const m = block(s, 'mistake')
      expect(m.wrongAt).toBe(1)
      expect(falseSums(m.lines[0].line)).toEqual([])
      expect(falseSums(m.lines[1].line)).toHaveLength(1)
    }
  })
})

describe('the pictures', () => {
  const rects = (svg: string) => [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/g)].map(m => m.slice(1).map(Number))

  it('draw the pieces to scale, inside the frame, and cut each long one into ten', () => {
    for (const [a, p, b] of S3_PAIR) {
      const whole = rects(comparePieces(a, p, b, false).background)
      expect(whole).toHaveLength(a + b)
      expect(whole[0][2] / whole[a][2]).toBeCloseTo(10, 1)
      expect(rects(comparePieces(a, p, b, true).background)).toHaveLength(a + b + 10 * a)
    }
    for (const [a, p, b] of S4_SUM) {
      const cut = rects(addPieces(a, p, b, 'cut').background)
      expect(cut).toHaveLength(a + b + 10 * a)
      for (const [x, , w] of cut) expect(x + w).toBeLessThanOrEqual(WIDTH + 0.001)
    }
  })

  it('mark the tens with thicker lines once the long pieces are cut, and not before', () => {
    const lines = (svg: string) => [...svg.matchAll(/<line x1="([\d.]+)"[^>]*stroke-width="([\d.]+)"/g)].map(m => m.slice(1).map(Number))
    const thin = (svg: string) => Number(svg.match(/<rect [^>]*stroke-width="([\d.]+)"/)![1])
    for (const [a, p, b] of S3_PAIR) {
      expect(lines(comparePieces(a, p, b, false).background)).toEqual([])
      const svg = comparePieces(a, p, b, true).background
      expect(lines(svg).map(([x]) => x)).toEqual(Array.from({ length: a + 1 }, (_, i) => +((i * WIDTH) / a).toFixed(4)))
      for (const [, w] of lines(svg)) expect(w).toBeGreaterThan(2 * thin(svg))
    }
    for (const [a, p, b] of S4_SUM) {
      expect(lines(addPieces(a, p, b, 'whole').background)).toEqual([])
      expect(lines(addPieces(a, p, b, 'cut').background)).toHaveLength(a + 1)
    }
  })

  it('count the finished bar in tens, coming to the first number of the answer', () => {
    for (const [a, p, b] of S4_SUM) {
      const g = addPieces(a, p, b, 'tens')
      // Every ten is drawn, the last with its missing pieces outlined, and nothing has moved since it was cut.
      expect(rects(g.background)).toHaveLength(a + 10 * (a + 1))
      expect(g.background.match(/stroke-dasharray/g)).toHaveLength(10 - b)
      expect(rects(g.background).slice(0, a + 10 * a + b)).toEqual(rects(addPieces(a, p, b, 'cut').background))
      const parts = g.labels!.map(l => readStandardForm(l.text)).filter(r => r !== null)
      expect(parts.every(r => r.power === p)).toBe(true)
      const texts = g.labels!.filter(l => l.text.includes('×')).map(l => Number(l.text.split(' ')[0]))
      expect(texts.reduce((s, n) => s + n, 0)).toBeCloseTo(Number(toStandard(a * 10 ** p + b * 10 ** (p - 1))[0]), 9)
    }
  })

  it('keep labels on the same line clear of each other', () => {
    const problems: string[] = []
    const drawn = [
      ...S3_PAIR.flatMap(([a, p, b]) => [comparePieces(a, p, b, false), comparePieces(a, p, b, true)]),
      ...S4_SUM.flatMap(([a, p, b]) => [addPieces(a, p, b, 'whole'), addPieces(a, p, b, 'cut'), addPieces(a, p, b, 'tens')]),
    ]
    for (const g of drawn) {
      for (const l of g.labels!) for (const m of g.labels!) {
        if (l === m || l.y !== m.y || l.x > m.x) continue
        if (m.x - l.x < (labelHalfWidth(l.text) + labelHalfWidth(m.text)) / CELL + 0.1) problems.push(`"${l.text}" and "${m.text}"`)
      }
    }
    expectNone(problems)
  })

  it('leave the blocks blank, since what is in them is the question', () => {
    for (const [a, p, b, q] of S5_BLOCKS) {
      const g = blocks(a, p, b, q)
      expect(g.labels).toHaveLength(a + b)
    }
  })
})

it('is no longer under construction, and every section closes with a question', () => {
  expect(inv.underConstruction).toBeUndefined()
  for (let k = 0; k < 5; k++) for (const s of stages(k)) expect(s.check?.length ?? 0).toBeGreaterThan(0)
})

it('has no boxes to try numbers in: every section asks for a decision or an answer', () => {
  for (let k = 0; k < 5; k++) for (const s of stages(k)) expect(s.control).toBeUndefined()
})

describe('where a wrong answer goes', () => {
  const at = (q: string, tag?: string) => sectionForQuestion(inv, q, tag)
  const ADD = '4dd9006d-df3b-45c6-b170-04cf68ec4f7b'
  const MULTIPLY = '9dc18c05-9099-4328-b687-f93cfd2c1374'
  const MULTIPLY_PLAIN = 'a95eebeb-8750-4d9b-8e6c-b46fd4d2acaa'
  const ORDER = '95394239-96e4-4c4b-a569-a2f7a96028c1'
  const DIVIDE = '7aedc199-b3d5-4ac8-81a5-40798ede9728'
  const LIGHT = '5eca9cc8-635c-4be6-98b8-afe0164347ed'

  it('is the section on it, whatever slip the trap names', () => {
    expect(at(ORDER)).toBe(2)
    expect(at(ORDER, 'sign_error')).toBe(2)
    expect(at(ORDER, 'compared_unlike_quantities')).toBe(2)
    expect(at(ADD, 'combined_unlike_terms')).toBe(3)
    expect(at(ADD, 'converted_with_the_wrong_factor')).toBe(3)
    expect(at(MULTIPLY, 'power_confused_with_multiply')).toBe(4)
    expect(at(MULTIPLY_PLAIN, 'added_instead_of_operating')).toBe(4)
    // Not in standard form: the section that says what that is, wherever it happened.
    expect(at(MULTIPLY, 'answer_not_in_requested_form')).toBe(0)
  })

  it('is the worked example for dividing, which only that teaches', () => {
    for (const q of [DIVIDE, LIGHT]) {
      for (const misconception of [null, 'added_instead_of_operating', 'answer_not_in_requested_form']) {
        expect(entryForSkills(['standard_form'], new Set(), { questionId: q, misconception }))
          .toEqual({ kind: 'workedExample', skillId: 'standard_form' })
      }
    }
    expect(entryForSkills(['standard_form'], new Set(), { questionId: ADD })).toMatchObject({ kind: 'investigation', section: 3 })
  })

  it('and the track opens the skill with the lesson', () => {
    expect(openingFor('standard_form')?.kind).toBe('investigation')
  })
})

it('says "first number", never "front number" or "coefficient", as the worked example does', () => {
  const problems: string[] = []
  for (let k = 0; k < 5; k++) for (const s of stages(k)) for (const t of strings(s)) if (/front number|coefficient|mantissa/i.test(t)) problems.push(t)
  expectNone(problems)
  expect(inRange({ negative: false, digits: '1', exp: 0 })).toBe(true)
})
