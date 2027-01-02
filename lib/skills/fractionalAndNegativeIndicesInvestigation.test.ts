import { describe, it, expect } from 'vitest'
import { allDraws } from './investigation'
import { fractionalAndNegativeIndicesInvestigation as inv, sup, vulgar } from '../../data/investigations/fractionalAndNegativeIndices'
import type { Block, Stage } from '../../data/investigations/types'
import { fractionalAndNegativeIndicesBriefing } from '../../data/skillBriefings/fractionalAndNegativeIndices'
import {
  ladderSteps, ladderRowResponse, rowWorking, rowValue, splitRoot, splitStepResponse, splitRowResponse, splitValue,
} from './ladder'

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
  /** A row's number from how the ladder writes it: 9, or {1/9}. */
  const read = (text: string) => {
    const m = /^\{1\/(\d+)\}$/.exec(text)
    return m ? 1 / Number(m[1]) : Number(text)
  }

  it('is the ladder for another base, asking only the rule going down, then the ladder for 0', () => {
    each((stages, where) => {
      const [ladder] = blocks(stages[1])
      if (ladder?.kind !== 'ladder') throw new Error(`${where}: expected the ladder`)
      expect(blocks(stages[1]).map(b => b.kind), where).toEqual(['ladder', 'solve'])
      expect([2, 3, 4, 5], where).toContain(ladder.base)
      expect(stages[1].predict, where).toBeUndefined()
      expect(stages[1].control, where).toBeUndefined()
      expect(ladderSteps(ladder).map(s => (s.kind === 'row' ? s.n : s.dir)), where)
        .toEqual([2, 3, 4, 'down', 1, 0, -1, -2])
    })
  })

  it('works every row out right, a negative power as a fraction and only a fraction', () => {
    const problems: string[] = []
    each((stages, where) => {
      const ladder = blocks(stages[1])[0]
      if (ladder.kind !== 'ladder') return
      const a = ladder.base
      for (const n of [...ladder.up, ...ladder.down]) {
        const working = rowWorking(ladder, n)
        const made = working.includes('÷')
          ? working.split(' ÷ ').map(read).reduce((x, y) => x / y)
          : working.split(' × ').map(Number).reduce((x, y) => x * y)
        if (Math.abs(made - a ** n) > 1e-12) problems.push(`${where} ${a}^${n}: ${working} makes ${made}`)
        const shown = rowValue(ladder, n)
        if (n < 0 && shown !== `{1/${a ** -n}}`) problems.push(`${where} ${a}^${n}: shown as ${shown}`)
        if (Math.abs(read(shown) - a ** n) > 1e-12) problems.push(`${where} ${a}^${n}: ${shown}`)
        if (n < 0) {
          const typed = ladderRowResponse(ladder, n, `1/${a ** -n}`)
          if (!('right' in typed) || !typed.right) problems.push(`${where} ${a}^${n}: 1/${a ** -n} refused`)
        }
      }
    })
    expect(problems).toEqual([])
  })

  it('asks for a fraction again when a rounded decimal is typed', () => {
    const ladder = { kind: 'ladder' as const, label: 'l', intro: 'i', base: 3, up: [2, 3, 4], down: [1, 0, -1, -2] }
    expect(ladderRowResponse(ladder, -1, '0.33')).toEqual({ unread: expect.stringMatching(/fraction/) })
    expect(ladderRowResponse(ladder, -2, '0.11')).toEqual({ unread: expect.stringMatching(/fraction/) })
  })

  it('shows 0 cannot be divided by before the rule leaves it out', () => {
    each((stages, where) => {
      const zero = solve(blocks(stages[1])[1])
      const ask = zero.steps[0].ask
      if (ask?.kind !== 'choose') throw new Error('expected a choice')
      // The two values students give 0⁰ are both offered, and both answered.
      expect(ask.wrong.map(w => w.line), where).toEqual(['0⁰ = 1', '0⁰ = 0'])
      expect(zero.steps[0].line, where).toMatch(/0 ÷ 0/)
      expect(stages[1].conclude!.sentence[0], where).toMatch(/except 0/)
    })
  })

  it('names the reciprocal with the numbers on this ladder', () => {
    each((stages, where) => {
      const ladder = blocks(stages[1])[0]
      if (ladder.kind !== 'ladder') return
      const a = ladder.base
      expect(stages[1].naming!.means, where).toContain(`${a}² = ${a ** 2} and ${a}⁻² = {1/${a ** 2}}`)
    })
  })
})

describe('section 3: half a power', () => {
  const splits = (stage: Stage) => blocks(stage).flatMap(b => (b.kind === 'split' ? [b] : []))

  it('splits a square\'s row in two, then a cube\'s in three, then asks one with no ladder', () => {
    each((stages, where) => {
      expect(blocks(stages[2]).map(b => b.kind), where).toEqual(['split', 'split', 'solve'])
      const [halves, thirds] = splits(stages[2])
      expect([halves.parts, thirds.parts], where).toEqual([2, 3])
      expect(splitRoot(halves) ** 2, where).toBe(halves.base)
      expect(splitRoot(thirds) ** 3, where).toBe(thirds.base)
      expect(stages[2].predict, where).toBeUndefined()
      expect(stages[2].control, where).toBeUndefined()
    })
  })

  it('takes the root as each step, and each row in between as the row below times it', () => {
    const problems: string[] = []
    each((stages, where) => {
      for (const b of splits(stages[2])) {
        const r = splitRoot(b)
        const step = splitStepResponse(b, String(r))
        if (!('right' in step) || !step.right) problems.push(`${where} ${b.base}: × ${r} refused`)
        // The power taken as a multiplier is never the root: 9 ÷ 2, 27 ÷ 3.
        for (const typed of [`${b.base}/${b.parts}`, String(+(b.base / b.parts).toFixed(2))]) {
          const shared = splitStepResponse(b, typed)
          if (!('right' in shared) || shared.right || shared.misconception !== 'power_confused_with_multiply') {
            problems.push(`${where} ${b.base}: ${typed} not named`)
          }
        }
        for (let j = 1; j < b.parts; j++) {
          if (splitValue(b, j) !== r ** j) problems.push(`${where} ${b.base}: row ${j}`)
          const row = splitRowResponse(b, j, String(r ** j))
          if (!('right' in row) || !row.right) problems.push(`${where} ${b.base}: row ${j} refused`)
        }
        if (!b.after.includes(`${Array.from({ length: b.parts }, () => r).join(' × ')} = ${b.base}`)) {
          problems.push(`${where} ${b.base}: after "${b.after}"`)
        }
      }
    })
    expect(problems).toEqual([])
  })

  it('names each root as soon as it is found, and ends on a power of ¼, which neither block named', () => {
    each((stages, where) => {
      const [halves, thirds] = splits(stages[2])
      expect(halves.after, where).toMatch(/a power of ½ is the square root/)
      expect(thirds.after, where).toMatch(/a power of ⅓ is the cube root/)
      const rule = stages[2].conclude!
      expect(rule.slots.map(s => s.options[s.correct]), where).toEqual(['fourth root'])
      expect(rule.sentence.join(''), where).toMatch(/power of ¼/)
    })
  })

  it('has them type a cube root of their own: right, and each wrong number named for what it did', () => {
    each((stages, where) => {
      const own = solve(blocks(stages[2])[2])
      const thirds = splits(stages[2])[1]
      const d = base(own.start)
      expect(d, where).not.toBe(thirds.base)
      const ask = own.steps[0].ask
      if (ask?.kind !== 'type' || ask.expression || ask.clock || ask.standardForm || ask.fraction) throw new Error('expected a typed step')
      expect(ask.answer ** 3, where).toBe(d)
      for (const w of ask.wrong ?? []) expect(w.value, where).not.toBe(ask.answer)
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
      const typed = [...own.steps, ...neg.steps].flatMap(s => (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction ? [s.ask.answer] : []))
      for (const t of typed) expect(Number.isInteger(t), `${where}: ${t}`).toBe(true)
      // own: root then power: e^(m/n) = r^m.
      const [r, value] = own.steps.flatMap(s => (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction ? [s.ask.answer] : []))
      const e = base(own.start)
      expect(own.after, where).toBe(`${e}^{${own.start.match(/\^\{([^}]+)\}/)![1]}} = ${value}`)
      expect(value, where).toBeGreaterThan(r)
      // The negative one ends on 1 over the positive answer.
      const [nr, nvalue] = neg.steps.flatMap(s => (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction ? [s.ask.answer] : []))
      expect(neg.steps.at(-1)!.line, where).toBe(`= {1/${nvalue}}`)
      expect(nvalue, where).toBeGreaterThan(nr)
    })
  })

  it('names the slips at every typed root and power, each opening with its own value (review, 2026-12-24)', () => {
    // These had no named wrongs: 6 for 2³ got the move, though the times-2
    // slip is the one section 5 is built round.
    const typedSteps = (b: Block) => solve(b).steps.flatMap(s =>
      (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction ? [s.ask] : []))
    const problems: string[] = []
    each((stages, where) => {
      for (const b of blocks(stages[3]).slice(1)) {
        const [root, power] = typedSteps(b)
        const r = root.answer
        const m = power.answer === r ** 2 ? 2 : power.answer === r ** 3 ? 3 : 4
        const named = (ask: typeof root) => (ask.wrong ?? []).map(w => w.value)
        if (!named(power).includes(r * m)) problems.push(`${where} ${b.label}: ${r} × ${m} not named at ${r}${sup(m)}`)
        if (!named(power).includes(r)) problems.push(`${where} ${b.label}: the root left as it is not named`)
        if (named(root).length < 2) problems.push(`${where} ${b.label}: the root has ${named(root).length} named`)
        for (const ask of [root, power]) {
          const values = named(ask)
          if (new Set(values).size !== values.length) problems.push(`${where} ${b.label}: a value named twice`)
          if (values.includes(ask.answer)) problems.push(`${where} ${b.label}: the answer named as wrong`)
          for (const w of ask.wrong ?? []) if (!w.why.startsWith(`${w.value} is`)) problems.push(`${where}: "${w.why}"`)
          if (!ask.nudge && ask === root) problems.push(`${where} ${b.label}: no nudge where the move holds the root`)
        }
      }
      // Section 3's own cube root: 8^⅓ named nothing at all.
      const own = solve(blocks(stages[2])[2]).steps[0].ask
      if (own?.kind === 'type' && !own.expression && !own.clock && !own.standardForm && !own.fraction) {
        const d = own.answer ** 3
        const third = (own.wrong ?? []).find(w => Math.abs(w.value - +(d / 3).toFixed(2)) < 1e-9)
        if (!third) problems.push(`${where}: the third of ${d} is not named`)
        for (const w of own.wrong ?? []) if (!w.why.startsWith(`${w.value} is`)) problems.push(`${where}: "${w.why}"`)
      }
    })
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('writes each root as a power on its own line before working it out, in both', () => {
    each((stages, where) => {
      for (const b of blocks(stages[3]).slice(1).map(solve)) {
        // The first typed line comes straight after a line that writes the root: (a^{1/n})ᵐ.
        const k = b.steps.findIndex(s => s.ask?.kind === 'type')
        expect(b.steps[k - 1]?.line, `${where} ${b.label}`).toMatch(/\(\d+\^\{[½⅓¼⅕]\}\)[²³⁴⁵]$/)
        expect(b.steps[k - 1]?.ask?.kind, `${where} ${b.label}`).toBe('choose')
      }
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

describe('wording', () => {
  // A power tells you how many multiply, as shorthand; it does not "count"
  // (the user's review of indices, 2026-12-21, matched here and in the briefing).
  it('never says a power "counts", in the lesson or its briefing', () => {
    const said = /\b(power|index|exponent)s? counts?\b/i
    const problems: string[] = []
    each((stages, where) => {
      for (const s of stages) {
        if (said.test(JSON.stringify(s))) problems.push(`${where} ${s.title}`)
      }
    })
    if (said.test(JSON.stringify(fractionalAndNegativeIndicesBriefing))) problems.push('the briefing')
    expect(problems).toEqual([])
  })
})
