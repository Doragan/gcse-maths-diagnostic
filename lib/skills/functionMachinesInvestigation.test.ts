import { describe, it, expect } from 'vitest'
import {
  functionMachinesInvestigation as inv, S1, S2, S3, S4, S1_DOMAIN, S2_DOMAIN, S3_DOMAIN, backwardsTraps, missingTraps,
} from '../../data/investigations/functionMachines'
import { allDraws, controlValues, markTyped } from './investigation'
import {
  apply, arrivals, expressions, fmt, inputFor, inverse, machineGrid, machineLayout, MACHINE_WIDTH, run, runBack,
  type Op,
} from './machine'
import type { Stage } from '../../data/investigations/types'

/**
 * Function machines. Every number the page states is the machine's own
 * arithmetic, every rule it states holds for every value a student can try,
 * and every trap is a different number that answers as itself — on every draw.
 */

const expectNone = (problems: string[]) => expect(problems.slice(0, 10)).toEqual([])

/** Each section's stage, once per draw of its own numbers. */
function stages(section: number): Stage[] {
  const seen = new Set<string>()
  return allDraws(inv.parameters)
    .map(p => inv.build(p)[section])
    .filter(s => (seen.has(s.ask) ? false : (seen.add(s.ask), true)))
}

const times = (by: number): Op => ({ kind: '×', by })
const plus = (by: number): Op => ({ kind: '+', by })
const minus = (by: number): Op => ({ kind: '−', by })

/** The value of "3n + 2" or "3(n + 2)" at n, read the way a paper means it. */
function evaluate(expr: string, n: number): number {
  const js = expr
    .replace(/(\d)\(/g, '$1*(')
    .replace(/(\d)n/g, '$1*n')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/n/g, `(${n})`)
  if (!/^[\d\s+\-*/().]+$/.test(js)) throw new Error(`cannot read ${expr}`)
  return Function(`return ${js}`)() as number
}

describe('the machine itself', () => {
  it('does each operation, and undoes it with its inverse', () => {
    for (const op of [plus(4), minus(3), times(5), { kind: '÷', by: 2 } as Op]) {
      for (const v of [-7, 0, 3, 12.5]) expect(apply(inverse(op), apply(op, v))).toBeCloseTo(v, 9)
    }
    expect(apply(minus(3), 10)).toBe(7)
    expect(apply({ kind: '÷', by: 4 }, 10)).toBe(2.5)
  })

  it('runs the boxes in order, and back in reverse order', () => {
    const ops = [times(4), minus(3)]
    expect(run(ops, 7)).toEqual([7, 28, 25])
    // From the output: the − 3 is undone first.
    expect(runBack(ops, 25)).toEqual([25, 28, 7])
    expect(inputFor(ops, -10)).toBe(-1.75)
  })

  it('writes a multiply first without a bracket, and an add first with one', () => {
    expect(expressions([times(3), plus(2)])).toEqual(['n', '3n', '3n + 2'])
    expect(expressions([plus(2), times(3)])).toEqual(['n', 'n + 2', '3(n + 2)'])
    expect(expressions([minus(5), times(4)])[2]).toBe('4(n − 5)')
  })

  it('writes every expression so it means what the machine does, for any n', () => {
    const problems: string[] = []
    for (const a of [2, 3, 7, 12]) {
      for (const b of [1, 5, 12]) {
        for (const ops of [[times(a), plus(b)], [plus(b), times(a)]]) {
          const e = expressions(ops)[2]
          for (const n of [-4, 0, 1, 6, 10.5]) {
            if (Math.abs(evaluate(e, n) - run(ops, n)[2]) > 1e-9) problems.push(`${e} at n = ${n}`)
          }
        }
      }
    }
    expectNone(problems)
  })

  it('writes numbers with a real minus sign, and says when one runs on', () => {
    expect(fmt(-1.75)).toBe('−1.75')
    expect(fmt(7)).toBe('7')
    expect(fmt(19 / 3)).toBe('6.33…')
  })

  it('lays out one or two boxes inside the figure, and no more', () => {
    for (const boxes of [1, 2]) {
      const { boxAt, valueAt } = machineLayout(boxes)
      expect(Math.min(...valueAt) - 1).toBeGreaterThanOrEqual(0)
      expect(Math.max(...valueAt) + 1).toBeLessThanOrEqual(MACHINE_WIDTH)
      // Each number sits between the boxes either side of it.
      boxAt.forEach((b, k) => {
        expect(valueAt[k]).toBeLessThan(b)
        expect(valueAt[k + 1]).toBeGreaterThan(b + 2)
      })
    }
    expect(() => machineLayout(3)).toThrow()
  })

  it('refuses a row whose numbers do not match its boxes', () => {
    expect(() => machineGrid([{ boxes: ['× 3'], values: ['1'] }])).toThrow()
  })

  it('sends a number through forwards left to right, and backwards right to left', () => {
    const forward = arrivals({ boxes: ['× 3', '+ 4'], values: ['1', '3', '7'], start: 0.3 })
    const back = arrivals({ boxes: ['÷ 3', '− 4'], values: ['1', '3', '7'], start: 0.3, back: true })
    expect(forward[0]).toBeLessThan(forward[2]!)
    expect(back[2]).toBeLessThan(back[0]!)
    expect(arrivals({ boxes: ['× 3'], values: ['1', '3'] })).toEqual([undefined, undefined])
  })

  it('draws an arrowhead pointing the way the number goes', () => {
    const tip = (back: boolean) => {
      const g = machineGrid([{ boxes: ['× 3'], values: ['1', '3'], back }])
      const [first] = [...g.background.matchAll(/<polygon points="([\d.]+),[\d.]+ ([\d.]+),/g)]
      return Number(first[2]) - Number(first[1])
    }
    // Forwards the head's back corners are left of its tip; backwards, right.
    expect(tip(false)).toBeLessThan(0)
    expect(tip(true)).toBeGreaterThan(0)
  })

  it('leaves a hidden box out at either end, with the arrow on its far side', () => {
    const count = (hidden: number[]) => {
      const bg = machineGrid([{ boxes: ['× 2', '+ 3'], values: ['', '5', ''], hidden }]).background ?? ''
      return [bg.match(/<rect/g)?.length ?? 0, bg.match(/<polygon/g)?.length ?? 0]
    }
    expect(count([])).toEqual([2, 3])
    expect(count([0])).toEqual([1, 2])
    expect(count([1])).toEqual([1, 2])
  })
})

describe('section 1: through the machine', () => {
  it('has B give more than A by the same amount, for every input a student can try', () => {
    const problems: string[] = []
    for (const [a, b] of S1) {
      for (let v = S1_DOMAIN.min; v <= S1_DOMAIN.max; v++) {
        const A = run([times(a), plus(b)], v)[2]
        const B = run([plus(b), times(a)], v)[2]
        if (B - A !== b * (a - 1) || B <= A) problems.push(`a ${a}, b ${b}, input ${v}`)
      }
    }
    expectNone(problems)
  })

  it('never makes an answer a number already in its own machine', () => {
    const problems: string[] = []
    for (const [a, b, x] of S1) {
      const given: number[] = [a, b, x]
      const outs = [a * x + b, a * (x + b)]
      if (a === b || a === x || b === x) problems.push(`${[a, b, x]}: two givens the same`)
      for (const o of outs) if (given.includes(o)) problems.push(`${[a, b, x]}: output ${o} is a given`)
    }
    expectNone(problems)
  })

  it('states the outputs the machines really give', () => {
    for (const [k, s] of stages(0).entries()) {
      const [a, b, x] = S1[k]
      expect(s.predict!.right).toBe(`B gives ${a * (x + b)} and A gives ${a * x + b}.`)
    }
  })

  it('lets a negative input in, and writes it with a real minus sign', () => {
    expect(S1_DOMAIN.min).toBeLessThan(0)
    const c = stages(0)[0].control!
    expect(c.hint).toContain('−50')
    expect(c.suggest!.some(v => v < 0)).toBe(true)
    expect(c.label!(-5)).toBe('input −5')
    expect(c.row!(-5)[0]).toBe('−5')
  })

  it('says only that the order changes the output, never by how much', () => {
    for (const [k, s] of stages(0).entries()) {
      const [a, b] = S1[k]
      const c = s.control!
      expect(c.found!([1, 2, 3])).toContain('gave different outputs')
      expect(c.coverage([1])).toContain('ever give the same output')
      expect(c.coverage([1, 2])).toContain('ever give the same output')
      const said = [c.found!([1, 2, 3]), s.conclude!.because!, c.coverage([1])!, c.coverage([1, 2])!].join(' ')
      expect(said).not.toContain(`${b * (a - 1)} more`)
      expect(said).not.toContain('lots of')
      expect(said).not.toContain('bigger')
    }
  })

  it('keeps the rule shut until three different inputs are tried', () => {
    const c = stages(0)[0].control!
    expect(c.coverage([5, 5, 5])).not.toBeNull()
    expect(c.coverage([5, 6])).not.toBeNull()
    expect(c.coverage([5, 6, 0])).toBeNull()
  })
})

describe('section 2: backwards', () => {
  it('names the word itself, inverse, and says what it is the inverse of', () => {
    for (const [k, s] of stages(1).entries()) {
      const [a, b] = S2[k]
      expect(s.naming!.term).toBe('inverse')
      expect(s.naming!.means).toContain(`+ ${b} is the inverse of − ${b}`)
      expect(s.naming!.means).toContain(`÷ ${a} is the inverse of × ${a}`)
    }
  })

  it('finds an input that runs forwards to the output given', () => {
    for (const [a, b, x] of S2) {
      const ops = [times(a), minus(b)]
      const y = run(ops, x)[2]
      expect(inputFor(ops, y)).toBe(x)
    }
  })

  it('names six different wrong inputs, none of them the answer, every one exact to 2 places', () => {
    const problems: string[] = []
    for (const [a, b, x] of S2) {
      const y = a * x - b
      const values = Object.values(backwardsTraps(a, b, y))
      if (new Set(values).size !== values.length) problems.push(`${[a, b, x]}: two traps are the same number`)
      if (values.includes(x)) problems.push(`${[a, b, x]}: a trap is the answer`)
      for (const v of values) if (fmt(v).includes('…')) problems.push(`${[a, b, x]}: trap ${v} runs on`)
      if ([a, b, y].includes(x)) problems.push(`${[a, b, x]}: the answer is a number in its own machine`)
      if (a === b) problems.push(`${[a, b, x]}: the two boxes share a number`)
    }
    expectNone(problems)
  })

  it('answers each trap as itself, opening with its own value', () => {
    const problems: string[] = []
    for (const s of stages(1)) {
      const on = s.predict!.on
      if (on.kind !== 'numbers') throw new Error('expected typed numbers')
      const part = on.parts[0]
      for (const t of part.traps) {
        const verdict = markTyped([part], [fmt(t.value).replace('−', '-')])
        if (!verdict || verdict.right) problems.push(`${s.ask}: ${t.value} marked right`)
        else if (verdict.parts[0].text !== t.response) problems.push(`${s.ask}: ${t.value} answered by another response`)
        if (!t.response.startsWith(fmt(t.value))) problems.push(`${s.ask}: "${t.response}" does not open with ${fmt(t.value)}`)
      }
      expect(markTyped([part], [String(part.answer)])!.right).toBe(true)
    }
    expectNone(problems)
  })

  it('wants a negative output tried before the rule opens', () => {
    const c = stages(1)[0].control!
    expect(c.coverage([10, 20])).toMatch(/negative/)
    expect(c.coverage([-10])).not.toBeNull()
    expect(c.coverage([-10, 20])).toBeNull()
  })

  it('checks every output a student can try forwards in its table, and draws the backwards boxes in reverse', () => {
    const problems: string[] = []
    for (const s of stages(1)) {
      const c = s.control!
      for (let v = S2_DOMAIN.min; v <= S2_DOMAIN.max; v += 7) {
        const [, input, check] = c.row!(v)
        if (!check.startsWith(input) || !check.endsWith(`= ${fmt(v)}`)) problems.push(`${s.ask}: ${check}`)
      }
      const g = c.render!([c.domain.min], 0)
      // The backwards row's boxes are the inverses: + then ÷ reading right to left means ÷ drawn first.
      const boxTexts = (g.labels ?? []).map(l => l.text).filter(t => /^[+−×÷] \d/.test(t))
      const [, , backLeft, backRight] = boxTexts
      if (!backLeft.startsWith('÷') || !backRight.startsWith('+')) problems.push(`${s.ask}: backwards boxes ${boxTexts}`)
    }
    expectNone(problems)
  })
})


describe('section 3: the missing box', () => {
  it('has only the missing number make the output, of every number a student can put in the box', () => {
    const problems: string[] = []
    for (const [x, k, b] of S3) {
      const y = x * k + b
      for (let v = S3_DOMAIN.min; v <= S3_DOMAIN.max; v++) {
        if ((x * v + b === y) !== (v === k)) problems.push(`${[x, k, b]}: × ${v}`)
      }
      if (new Set([x, k, b]).size !== 3) problems.push(`${[x, k, b]}: two givens the same`)
      if (k === y || k === y - b) problems.push(`${[x, k, b]}: the answer is a number on the page`)
    }
    expectNone(problems)
  })

  it('names six different wrong numbers, none of them the answer, every one exact to 2 places', () => {
    const problems: string[] = []
    for (const [x, k, b] of S3) {
      const values = Object.values(missingTraps(x, b, x * k + b))
      if (new Set(values).size !== values.length) problems.push(`${[x, k, b]}: two traps are the same number`)
      if (values.includes(k)) problems.push(`${[x, k, b]}: a trap is the answer`)
      for (const v of values) if (fmt(v).includes('…')) problems.push(`${[x, k, b]}: trap ${v} runs on`)
    }
    expectNone(problems)
  })

  it('answers each trap as itself, opening with its own value', () => {
    const problems: string[] = []
    for (const s of stages(2)) {
      const on = s.predict!.on
      if (on.kind !== 'numbers') throw new Error('expected typed numbers')
      const part = on.parts[0]
      expect(part.traps).toHaveLength(6)
      expect(part.label).toBe('missing number =')
      for (const t of part.traps) {
        const verdict = markTyped([part], [fmt(t.value).replace('−', '-')])
        if (!verdict || verdict.right) problems.push(`${s.ask}: ${t.value} marked right`)
        else if (verdict.parts[0].text !== t.response) problems.push(`${s.ask}: ${t.value} answered by another response`)
        if (!t.response.startsWith(fmt(t.value))) problems.push(`${s.ask}: "${t.response}" does not open with ${fmt(t.value)}`)
      }
      expect(markTyped([part], [String(part.answer)])!.right).toBe(true)
    }
    expectNone(problems)
  })

  it('keeps the rule shut until the box that works has been tried, and one that does not', () => {
    for (const [i, s] of stages(2).entries()) {
      const [, k] = S3[i]
      const c = s.control!
      expect(c.coverage([10, 1])).not.toBeNull()
      expect(c.coverage([k])).not.toBeNull()
      expect(c.coverage([k, k])).not.toBeNull()
      expect(c.coverage([10, k])).toBeNull()
    }
  })

  it('tables every number a student can put in the box, and says yes only for the missing one', () => {
    const problems: string[] = []
    for (const [i, s] of stages(2).entries()) {
      const [x, k, b] = S3[i]
      const c = s.control!
      for (let v = S3_DOMAIN.min; v <= S3_DOMAIN.max; v++) {
        const row = c.row!(v)
        const want = [`× ${fmt(v)}`, fmt(x * v), fmt(x * v + b), v === k ? 'yes' : 'no']
        if (row.join('|') !== want.join('|')) problems.push(`${s.ask}: ${row.join('|')}`)
      }
      if (c.label!(-5) !== '× −5') problems.push(`${s.ask}: label ${c.label!(-5)}`)
      if (!c.hint.includes(fmt(S3_DOMAIN.min)) || S3_DOMAIN.min >= 0) problems.push(`${s.ask}: no negatives`)
      if (c.suggest!.includes(k)) problems.push(`${s.ask}: a suggestion is the answer`)
      if (c.found!([10, k]).indexOf(`× ${k}`) < 0) problems.push(`${s.ask}: found does not name × ${k}`)
    }
    expectNone(problems)
  })

  it('works the output back to the gap, under the missing box, with no box of its own there', () => {
    const problems: string[] = []
    for (const [i, s] of stages(2).entries()) {
      const [x, , b] = S3[i]
      const y = run([times(S3[i][1]), plus(b)], x)[2]
      const g = s.control!.render!([10], 0)
      const labels = g.labels ?? []
      const at = (text: string) => labels.filter(l => l.text === text).map(l => l.x)
      // The number out of the student's box, and the number the output works back to, one over the other.
      const [over] = at(fmt(10 * x))
      const [under] = at(fmt(y - b))
      if (over === undefined || under === undefined || Math.abs(over - under) > 1e-6) {
        problems.push(`${s.ask}: gap ${under} not under ${over}`)
      }
      // Three boxes (the student's two, and − b), five arrows: the hidden box draws nothing.
      const rects = (g.background ?? '').match(/<rect/g)?.length
      const heads = (g.background ?? '').match(/<polygon/g)?.length
      if (rects !== 3 || heads !== 5) problems.push(`${s.ask}: ${rects} boxes, ${heads} arrows`)
      if (!labels.some(l => l.text === `− ${b}`)) problems.push(`${s.ask}: no − ${b} box`)
      if (labels.some(l => l.text === '')) problems.push(`${s.ask}: an empty label`)
    }
    expectNone(problems)
  })
})

describe('section 4: letters in', () => {
  it('offers the bracket as the answer, and two wrong expressions that really differ from it', () => {
    const problems: string[] = []
    for (const s of stages(3)) {
      const on = s.predict!.on
      if (on.kind !== 'choice') throw new Error('expected a choice')
      const right = on.options[on.correct]
      if (!/^\d+\(n \+ \d+\)$/.test(right)) problems.push(`${s.ask}: answer ${right}`)
      for (const [k, o] of on.options.entries()) {
        if (k === on.correct) continue
        // Different from the answer for some n — not merely written differently.
        if ([0, 1, 5].every(n => evaluate(o, n) === evaluate(right, n))) problems.push(`${s.ask}: ${o} equals ${right}`)
      }
    }
    expectNone(problems)
  })

  it('works its check number through to the same value the expression gives', () => {
    for (const [k, s] of stages(3).entries()) {
      const [a, b] = S4[k]
      const last = s.predict!.explain.at(-1)!
      const n = Number(last.match(/put in (\d+)/)![1])
      expect([a, b]).not.toContain(n)
      expect(last).toContain(`= ${a * (n + b)} too`)
    }
  })

  it('draws both orders for every pair of boxes a student can set, and refuses multiplying by 1', () => {
    const problems: string[] = []
    for (const s of stages(3).slice(0, 1)) {
      const c = s.control!
      const values = controlValues(c)
      for (const v of values) {
        const [, mf, pf] = c.row!(v)
        if (mf.includes('(') || !pf.includes('(')) problems.push(`${v}: ${mf} / ${pf}`)
      }
      expect(c.valid!(100 + 5)).toMatch(/Multiplying by 1/)
      expect(c.valid!(300 + 5)).toBeNull()
      expect(values.length).toBe(11 * 12)
    }
    expectNone(problems)
  })
})

describe('the checks and the handover', () => {
  it('closes every section with its own question, and hands over the paper\'s two-way question', () => {
    const p = allDraws(inv.parameters)[0]
    const ids = inv.build(p).map(s => s.check?.[0]?.questionId)
    expect(new Set(ids).size).toBe(4)
    expect(inv.transferQuestionIds).toHaveLength(1)
    expect(inv.questionSections?.[inv.transferQuestionIds[0]]).toBe(2)
  })

  it('is marked as still being checked', () => {
    expect(inv.underConstruction).toBeTruthy()
  })
})
