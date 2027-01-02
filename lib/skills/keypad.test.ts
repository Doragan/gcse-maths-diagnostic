import { describe, it, expect } from 'vitest'
import { investigations } from '../../data/investigations'
import { workedExamples } from '../../data/workedExamples'
import type { Block, Stage } from '../../data/investigations/types'
import { allDraws, resolveAt } from './investigation'
import { machineValues } from './machineBlock'
import { ladderRowResponse } from './ladder'
import { blockNumbers, ladderKeypad, numberBoxKeypad, numberKeypad, partNumbers, takesNegative } from './keypad'

// ─────────────────────────────────────────────────────────────────────────────
// An iPhone's decimal pad has no minus key, so a box that can hold a negative
// must not ask for it (lesson review, 2026-12-24: four sections could not be
// finished on an iPhone). See lib/skills/keypad.ts.
// ─────────────────────────────────────────────────────────────────────────────

describe('the keyboard a number box asks for', () => {
  it('asks for a minus key only when a number can be negative', () => {
    expect(takesNegative([3, 0, 2.5])).toBe(false)
    expect(takesNegative([3, -1])).toBe(true)
    expect(numberKeypad([4, 9])).toBe('decimal')
    expect(numberKeypad([4, -9])).toBe('text')
  })

  it('leaves a number box with no pad at all below 0, so an iPhone shows the keyboard with a minus', () => {
    expect(numberBoxKeypad(0)).toBe('decimal')
    expect(numberBoxKeypad(1, 'numeric')).toBe('numeric')
    expect(numberBoxKeypad(-5)).toBeUndefined()
    expect(numberBoxKeypad(-5, 'numeric')).toBeUndefined()
  })

  it('gives a ladder\'s negative powers a minus, which ladder.ts answers by name', () => {
    expect(ladderKeypad(2)).toBe('decimal')
    expect(ladderKeypad(0)).toBe('decimal')
    expect(ladderKeypad(-2)).toBe('text')
    // The trap that needs it: 10⁻² typed as −100.
    const ladder = { kind: 'ladder', label: '', intro: '', base: 10, up: [2, 3], down: [1, 0, -1, -2] } as const
    const reply = ladderRowResponse(ladder, -2, '-100')
    expect(reply).toMatchObject({ right: false })
    expect('why' in reply && reply.why).toMatch(/minus in the power/)
  })
})

/** Every block and section of every draw of every lesson and worked example. */
function everything(): { where: string; stage?: Stage; block?: Block }[] {
  const out: { where: string; stage?: Stage; block?: Block }[] = []
  for (const inv of Object.values(investigations)) {
    for (const p of allDraws(inv.parameters)) {
      resolveAt(inv, p).stages.forEach((stage, i) => {
        const where = `${inv.skillId} §${i + 1} ${JSON.stringify(p)}`
        out.push({ where, stage })
        for (const block of stage.blocks ?? []) out.push({ where: `${where} ${block.label}`, block })
      })
    }
  }
  for (const we of Object.values(workedExamples)) {
    for (const p of allDraws(we.parameters)) {
      for (const block of we.build(p)) out.push({ where: `${we.skillId} ${JSON.stringify(p)} ${block.label}`, block })
    }
  }
  return out
}

describe('no box that can hold a negative asks for the pad without a minus', () => {
  const all = everything()

  it('walks every lesson and worked example', () => {
    expect(all.length).toBeGreaterThan(1000)
  })

  it('typed steps, pattern rows and machine outputs: a negative answer or named wrong one gets the text keyboard', () => {
    const problems: string[] = []
    for (const { where, block } of all) {
      if (!block) continue
      const negatives: number[] = []
      if (block.kind === 'solve') {
        for (const s of block.steps) {
          if (s.ask?.kind !== 'type' || s.ask.expression || s.ask.clock || s.ask.standardForm || s.ask.fraction) continue
          negatives.push(...[s.ask.answer, ...(s.ask.wrong ?? []).map(w => w.value)].filter(v => v < 0))
        }
      } else if (block.kind === 'pattern') {
        for (const r of block.rows) negatives.push(...[r.answer, ...r.wrong.map(w => w.value)].filter(v => v < 0))
      } else if (block.kind === 'machine') {
        negatives.push(...[...machineValues(block), ...block.wrongValues.flat().map(w => w.value)].filter(v => v < 0))
      }
      if (negatives.length && numberKeypad(blockNumbers(block)) !== 'text') problems.push(`${where}: ${negatives.join(', ')}`)
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('the boxes that keep the decimal pad never need a minus', () => {
    // A recipe table's amounts, and a split ladder row's step, are always above 0:
    // if either kind ever takes a negative, give it a keyboard in Blocks.tsx.
    const problems: string[] = []
    for (const { where, block } of all) {
      if (block?.kind === 'ratioTable') {
        const values = [...block.start, block.target, ...(block.back ? [block.back.amount] : [])]
        if (takesNegative(values)) problems.push(where)
      }
      if (block?.kind === 'split' && block.base <= 0) problems.push(where)
    }
    expect(problems).toEqual([])
  })

  it('a typed prediction with a negative answer or trap gets the text keyboard', () => {
    const problems: string[] = []
    for (const { where, stage } of all) {
      const on = stage?.predict?.on
      if (on?.kind !== 'numbers') continue
      if (takesNegative(partNumbers(on.parts)) && numberKeypad(partNumbers(on.parts)) !== 'text') problems.push(where)
    }
    expect(problems).toEqual([])
  })

  it('every try-it that can go below 0 asks for no pad, including the sections that need a negative to open', () => {
    const needsNegative: string[] = []
    const problems: string[] = []
    for (const { where, stage } of all) {
      const c = stage?.control
      if (!c || c.pick) continue
      if (c.domain.min < 0 && numberBoxKeypad(c.domain.min) !== undefined) problems.push(where)
      // A section going below 0 whose coverage turns away a run of positives alone.
      if (c.coverage && c.domain.min < 0 && c.domain.max > 0 && c.coverage([c.domain.max, c.domain.max - c.domain.step]) !== null
        && c.coverage([c.domain.max, c.domain.max - c.domain.step, c.domain.min]) === null) needsNegative.push(where.split(' {')[0])
    }
    expect(problems).toEqual([])
    // The four the review found are among them, and each one's domain does go below 0.
    const found = [...new Set(needsNegative)]
    for (const s of ['function_machines §2', 'understanding_straight_line_graphs §1', 'understanding_straight_line_graphs §2']) {
      expect(found).toContain(s)
    }
  })

  it('substitution §3: its tables go below 0, so they get the text keyboard', () => {
    const tables = all.filter(x => x.where.startsWith('substitution §3') && x.block?.kind === 'pattern')
    expect(tables.length).toBeGreaterThan(0)
    for (const t of tables) expect(numberKeypad(blockNumbers(t.block!))).toBe('text')
  })
})
