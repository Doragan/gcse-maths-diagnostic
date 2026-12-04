import { describe, it, expect } from 'vitest'
import { allDraws, controlValues, tableOrder } from './investigation'
import { fractionalAndNegativeIndicesInvestigation as inv, sup, vulgar } from '../../data/investigations/fractionalAndNegativeIndices'
import type { Block, Stage } from '../../data/investigations/types'
import { ladderSteps, ladderRowResponse, rowWorking, rowValue } from './ladder'

// ─────────────────────────────────────────────────────────────────────────────
// Negative and fractional indices: every number it shows is the right number,
// on every draw — and none of them lands on a coincidence that would make a
// slip read as right.
// ─────────────────────────────────────────────────────────────────────────────

const draws = allDraws(inv.parameters)
const each = (fn: (stages: readonly Stage[], where: string) => void) => {
  for (const p of draws) fn(inv.build(p), JSON.stringify(p))
}
const blocks = (stage: Stage) => stage.blocks ?? []
const solve = (b: Block) => {
  if (b.kind !== 'solve') throw new Error(`expected a solution, got ${b.kind}`)
  return b
}
const mistake = (b: Block) => {
  if (b.kind !== 'mistake') throw new Error(`expected a mistake, got ${b.kind}`)
  return b
}
/** The whole numbers written in a line, minus signs and all. */
const numbers = (text: string) => (text.replace(/−/g, '-').match(/-?\d+/g) ?? []).map(Number)
/** The base of a line's power: 27 in 27^{⅔}. */
const base = (text: string) => Number(/^(\d+)/.exec(text)![1])

describe('writing powers', () => {
  it('writes whole powers in superscript, minus signs too', () => {
    expect(sup(3)).toBe('³')
    expect(sup(-2)).toBe('⁻²')
    expect(sup(10)).toBe('¹⁰')
    expect(vulgar(2, 3)).toBe('⅔')
    expect(vulgar(3, 5)).toBe('⅗')
  })
})

describe('section 1: powers of 10', () => {
  const s = inv.build(draws[0])[0]
  const ladder = blocks(s)[0]
  if (ladder?.kind !== 'ladder') throw new Error('expected the ladder')
  const rows = [...ladder.up, ...ladder.down]

  it('is the ladder and nothing else: no chart, no prediction, no box to try a power in', () => {
    expect(blocks(s).map(b => b.kind)).toEqual(['ladder'])
    expect(s.build).toBeUndefined()
    expect(s.predict).toBeUndefined()
    expect(s.control).toBeUndefined()
    expect(s.figure).toBeUndefined()
  })

  it('opens on 10², climbs to 10⁴, then carries on down through 10⁰ to two negative powers', () => {
    expect(ladder.base).toBe(10)
    expect(ladder.up).toEqual([2, 3, 4])
    expect(ladder.down).toContain(0)
    expect(ladder.down.filter(n => n < 0).length).toBeGreaterThanOrEqual(2)
    // The rule up is asked before the rule down, and both before any row below.
    const order = ladderSteps(ladder).map(st => (st.kind === 'row' ? st.n : st.dir))
    expect(order).toEqual([2, 3, 4, 'up', 'down', ...ladder.down])
  })

  it('multiplies 10s all the way down to 10¹, and divides only from 10⁰, where there are none left', () => {
    expect(rows.map(n => rowWorking(ladder, n))).toEqual([
      '10 × 10', '10 × 10 × 10', '10 × 10 × 10 × 10', '10', '10 ÷ 10', '1 ÷ 10', '0.1 ÷ 10', '0.01 ÷ 10',
    ])
    expect(ladderRowResponse(ladder, 1, '1')).toMatchObject({ right: false, why: expect.stringMatching(/^That's 10⁰\. 10¹ is one 10 on its own/) })
    expect(ladderRowResponse(ladder, 1, '90')).toMatchObject({ right: false, why: expect.stringMatching(/^10¹ is one 10 on its own/) })
  })

  it('works every row out right, and shows a negative power as its decimal and its fraction', () => {
    const problems: string[] = []
    for (const n of rows) {
      const working = rowWorking(ladder, n).replace(/−/g, '-')
      const made = working.includes('÷')
        ? working.split(' ÷ ').map(Number).reduce((a, b) => a / b)
        : working.split(' × ').map(Number).reduce((a, b) => a * b)
      if (Math.abs(made - 10 ** n) > 1e-12) problems.push(`10^${n}: ${working} makes ${made}`)
      const [decimal, fraction] = rowValue(ladder, n).split(' = ')
      if (Math.abs(Number(decimal) - 10 ** n) > 1e-12) problems.push(`10^${n}: shown as ${decimal}`)
      if (n < 0 ? fraction !== `{1/${10 ** -n}}` : fraction !== undefined) problems.push(`10^${n}: fraction ${fraction}`)
    }
    expect(problems).toEqual([])
  })

  it('takes each row as a decimal or a fraction, and none of the check question\'s traps', () => {
    const problems: string[] = []
    const reply = (n: number, typed: string) => {
      const r = ladderRowResponse(ladder, n, typed)
      return 'unread' in r ? null : r.right
    }
    for (const n of rows) {
      const v = 10 ** n
      if (reply(n, String(+v.toFixed(6))) !== true) problems.push(`10^${n}: ${v} refused`)
      if (n < 0 && reply(n, `1/${10 ** -n}`) !== true) problems.push(`10^${n}: 1/${10 ** -n} refused`)
      // The check question's traps, here as rows: negative, 10 × n, a place too far or too near.
      for (const trap of [-v, -(10 ** Math.abs(n)), 10 * n, v / 10, v * 10]) {
        if (Math.abs(trap - v) < 1e-12) continue
        if (reply(n, String(+trap.toFixed(8))) !== false) problems.push(`10^${n}: ${trap} not marked wrong`)
      }
    }
    expect(problems).toEqual([])
  })
})

describe('section 2: other bases', () => {
  it('shows every power as the one above divided by the base, and the value right', () => {
    const problems: string[] = []
    each((stages, where) => {
      const s = stages[1]
      const c = s.control!
      const a = Number(s.ask.match(/powers of (\d+)/)![1])
      for (const v of controlValues(c)) {
        const [power, value, above] = c.row!(v)
        if (power !== `${a}${sup(v)}`) problems.push(`${where} ${v}: power "${power}"`)
        const shown = value.includes('/') ? 1 / Number(value.split('/')[1]) : Number(value)
        if (Math.abs(shown - a ** v) > 1e-12) problems.push(`${where} ${v}: ${value} is not ${a ** v}`)
        // "a^(v+1) ÷ a = <the one above> ÷ a", and the one above is right too.
        const up = above.split(' = ')[1].split(' ÷ ')[0]
        const upValue = up.includes('/') ? 1 / Number(up.split('/')[1]) : Number(up)
        if (Math.abs(upValue / a - a ** v) > 1e-12) problems.push(`${where} ${v}: "${above}" does not give ${value}`)
      }
      // At most 30 ones on a bar, and below zero as far as above.
      expect(a ** c.domain.max, where).toBeLessThanOrEqual(30)
      expect(c.domain.min, where).toBe(-c.domain.max)
    })
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('lists the powers highest first, whatever order they were tried in', () => {
    each((stages, where) => {
      const c = stages[1].control!
      expect(c.order, where).toBe('descending')
      expect(tableOrder(c, [2, -2, 0, -1, 2]), where).toEqual([2, 0, -1, -2])
    })
    // And a control that does not say keeps the order tried.
    expect(tableOrder({ ...inv.build(draws[0])[1].control!, order: undefined }, [2, -2, 0])).toEqual([2, -2, 0])
  })

  it('opens the rule only on a power of 0 and a negative one', () => {
    each((stages, where) => {
      const cov = stages[1].control!.coverage
      expect(cov([2, 1, 3]), where).not.toBeNull()
      expect(cov([-1, -2, 1]), where).not.toBeNull()
      expect(cov([2, 0, 1]), where).not.toBeNull()
      expect(cov([2, 0, -1]), where).toBeNull()
    })
  })

  it('draws a positive power as ones and a negative power as one part of 1', () => {
    each((stages, where) => {
      const c = stages[1].control!
      const a = Number(stages[1].ask.match(/powers of (\d+)/)![1])
      const words = (v: number) => (c.render!([v], 0).labels ?? []).map(l => l.text)
      expect(words(2), where).toContain(`${a}² = ${a ** 2}: ${a ** 2} ones`)
      expect(words(-2), where).toContain(`${a}⁻² = {1/${a ** 2}}: one of the ${a ** 2} parts`)
      expect(words(0), where).toContain(`${a}⁰ = 1`)
    })
  })
})

describe('section 3: half a power', () => {
  it('gives every number its power ½, exactly when it is whole', () => {
    const problems: string[] = []
    each((stages, where) => {
      const c = stages[2].control!
      for (const v of controlValues(c)) {
        const root = c.row!(v)[1]
        const r = Number(root.replace('…', ''))
        if (root.endsWith('…') ? Math.abs(r - Math.sqrt(v)) > 0.006 : r * r !== v) problems.push(`${where} ${v}: ${root}`)
      }
      expect(c.coverage([16, 25]), where).not.toBeNull()
      expect(c.coverage([16, 20]), where).toBeNull()
    })
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('predicts on a square number whose root is not a number in the question', () => {
    each((stages, where) => {
      const pr = stages[2].predict!
      if (pr.on.kind !== 'choice') throw new Error('expected a choice')
      const b = base(pr.prompt)
      const right = Number(pr.on.options[pr.on.correct])
      expect(right * right, where).toBe(b)
      expect(numbers(stages[2].ask).filter(n => n !== b && n !== 2 && n !== 3 && n !== 5), where).not.toContain(right)
    })
  })

  it('works the cube root through, then asks for one: right, and each wrong line wrong', () => {
    each((stages, where) => {
      const [worked, own] = blocks(stages[2]).map(solve)
      const c = base(worked.start)
      const rc = Number(/= (\d+)$/.exec(worked.steps.at(-1)!.line)![1])
      expect(rc ** 3, where).toBe(c)
      const d = base(own.start)
      expect(d, where).not.toBe(c)
      const step = own.steps[0]
      const rd = Number(/= (\d+)$/.exec(step.line)![1])
      expect(rd ** 3, where).toBe(d)
      if (step.ask?.kind !== 'choose') throw new Error('expected a choice')
      for (const w of step.ask.wrong) expect(w.line, where).not.toBe(step.line)
      // A third of d is never the cube root (27 ÷ 3 = 9, not 3).
      expect(d / 3, where).not.toBe(rd)
    })
  })
})

describe('section 4: root first', () => {
  it('has Ali and Beth reach the same, right, answer', () => {
    each((stages, where) => {
      const cmp = blocks(stages[3])[0]
      if (cmp.kind !== 'compare') throw new Error('expected the comparison')
      const a = base(cmp.start)
      const [m, n] = [...cmp.start.matchAll(/\^\{(.)\}/g)].map(x => x[1]).flatMap(ch => {
        const pairs: Record<string, [number, number]> = { '⅔': [2, 3], '¾': [3, 4], '⅗': [3, 5] }
        return [pairs[ch]]
      })[0]
      const value = Math.round(a ** (m / n))
      expect(Math.abs(value - a ** (m / n)), where).toBeLessThan(1e-9)
      for (const method of cmp.methods) expect(method.lines.at(-1)!.line, where).toBe(`= ${value}`)
      // Beth's middle number really is a to the m.
      expect(cmp.methods[1].lines[1].line, where).toContain(`${a ** m}^`)
      // The answer is not a number in the question.
      expect([a, m, n], where).not.toContain(value)
    })
  })

  it('types only whole numbers in their own two, and each comes to the right value', () => {
    each((stages, where) => {
      const [own, neg] = blocks(stages[3]).slice(1).map(solve)
      const typed = [...own.steps, ...neg.steps].flatMap(s => (s.ask?.kind === 'type' ? [s.ask.answer] : []))
      for (const t of typed) expect(Number.isInteger(t), `${where}: ${t}`).toBe(true)
      // own: root then power: e^(m/n) = r^m.
      const [r, value] = own.steps.flatMap(s => (s.ask?.kind === 'type' ? [s.ask.answer] : []))
      const e = base(own.start)
      expect(own.after, where).toBe(`${e}^{${own.start.match(/\^\{([^}]+)\}/)![1]}} = ${value}`)
      expect(value, where).toBeGreaterThan(r)
      // The negative one ends on 1 over the positive answer.
      const [nr, nvalue] = neg.steps.flatMap(s => (s.ask?.kind === 'type' ? [s.ask.answer] : []))
      expect(neg.steps.at(-1)!.line, where).toBe(`= {1/${nvalue}}`)
      expect(nvalue, where).toBeGreaterThan(nr)
    })
  })
})

describe('section 5: spot the mistake', () => {
  it('puts the two slips on different lines, and neither reads as right', () => {
    each((stages, where) => {
      const [jo, amir] = blocks(stages[4]).map(mistake)
      expect(jo.wrongAt, where).not.toBe(amir.wrongAt)
      // Jo's −j is not 1/j.
      const j = Number(/= −(\d+)$/.exec(jo.lines.at(-1)!.line)![1])
      expect(-j, where).not.toBe(1 / j)
      // Amir's k × 2 is not k²: a root of 2 would hide the slip (2² = 2 × 2).
      const k = Number(/= (\d+)²$/.exec(amir.lines[1].line)![1])
      expect(k, where).not.toBe(2)
      expect(amir.lines.at(-1)!.line, where).toBe(`= ${2 * k}`)
      expect(k ** 3, where).toBe(base(amir.start))
      expect(amir.fix.join(' '), where).toContain(`= ${k * k}`)
    })
  })

  it('never squares a 2 anywhere, so doubling is never right by accident', () => {
    // 8^⅔ in section 3 worked out 2², which is 2 × 2 — Amir's slip, reading
    // as right (caught 2026-12-03).
    each((stages, where) => {
      for (const stage of stages) {
        for (const b of blocks(stage)) {
          const lines = b.kind === 'solve' ? b.steps.map(s => s.line)
            : b.kind === 'mistake' ? b.lines.map(l => l.line)
              : b.kind === 'compare' ? b.methods.flatMap(m => m.lines.map(l => l.line)) : []
          for (const line of lines) expect(/(^|[^\d])2²/.test(line), `${where}: "${line}"`).toBe(false)
        }
      }
    })
  })
})
