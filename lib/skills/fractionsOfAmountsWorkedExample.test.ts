import { describe, it, expect } from 'vitest'
import {
  fractionsOfAmountsWorkedExample as we, AX, FRACTION_SETS, backwardsBar, fractionBar, parts,
} from '../../data/workedExamples/fractionsOfAmounts'
import type { WorkedBlock } from '../../data/workedExamples'
import type { SolveStep } from '../../data/investigations/types'
import { allDraws, typedResponse } from './investigation'
import { fmt } from './investigationFigures'
import { CELL, labelExtent } from '../questions/gridSvg'

// ─────────────────────────────────────────────────────────────────────────────
// The pilot worked example's numbers, on every draw: every sum true, every
// fraction in its simplest form, no number standing for two things, and every
// wrong answer named by its own value without giving the right one away.
// ─────────────────────────────────────────────────────────────────────────────

const draws = allDraws(we.parameters)
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/** Every string a student can read in a block. */
function texts(b: WorkedBlock): string[] {
  const out = [b.intro, b.start]
  if (b.kind === 'solve') {
    for (const s of b.steps) {
      out.push(s.move, s.line)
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

const OPS: Record<string, (a: number, b: number) => number> = {
  '÷': (a, b) => a / b, '×': (a, b) => a * b, '−': (a, b) => a - b, '+': (a, b) => a + b,
}

/** Typed numbers with what they stand for, from a typed step. */
const typedSteps = (b: WorkedBlock): SolveStep[] =>
  b.kind === 'solve' ? b.steps.filter(s => s.ask?.kind === 'type') : []

/** A number on its own in a text: not part of a longer one. */
const mentions = (text: string, v: number) => new RegExp(`(?<![\\d.])${fmt(v).replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(text)

describe('fractions of amounts: finished', () => {
  it('has no under-construction notice: reviewed in three rounds (#404, #406, #407)', () => {
    expect(we.underConstruction).toBeUndefined()
  })
})

describe('fractions of amounts: the numbers', () => {
  it('works every sum it writes out correctly, on every draw', () => {
    // Jo's lines too: the slip is the method, never the arithmetic.
    const problems: string[] = []
    let sums = 0
    for (const p of draws) {
      for (const b of we.build(p)) {
        for (const t of texts(b)) {
          for (const m of t.matchAll(/(\d+(?:\.\d+)?) ([÷×−+]) (\d+(?:\.\d+)?) = (\d+(?:\.\d+)?)/g)) {
            sums++
            const got = OPS[m[2]](Number(m[1]), Number(m[3]))
            if (Math.abs(got - Number(m[4])) > 1e-9) problems.push(`${JSON.stringify(p)} "${m[0]}" in "${t}"`)
          }
        }
      }
    }
    expect(problems.slice(0, 20)).toEqual([])
    // Every line of working in every step, at the least: a check that reads nothing passes anything.
    expect(sums).toBeGreaterThan(draws.length * 10)
  })

  it('asks for the right fraction of the amount wherever the answer is typed', () => {
    let checked = 0
    for (const p of draws) {
      for (const b of we.build(p)) {
        const frac = /\{(\d+)\/(\d+)\}/.exec(b.start)
        // The amount is the first number in the question once the fraction is out of it.
        const amount = /\d+/.exec(b.start.replace(/\{\d+\/\d+\}/, ''))
        if (!frac || !amount) continue
        const [n, d, a] = [Number(frac[1]), Number(frac[2]), Number(amount[0])]
        // Run backwards, the number given is the n parts and the whole is asked for.
        const expected = b.label === 'Working backwards' ? (a / n) * d : (a * n) / d
        for (const s of typedSteps(b)) {
          if (s.ask?.kind === 'type') {
            expect(s.ask.answer, `${b.label} ${JSON.stringify(p)}`).toBe(expected)
            checked++
          }
        }
      }
    }
    // Four typed answers a draw: the faded example's, the student's own, the
    // one run backwards and the question alone.
    expect(checked).toBe(draws.length * 4)
  })

  it('writes every fraction in its simplest form, with one part a whole number', () => {
    for (const [name, sets] of Object.entries(FRACTION_SETS)) {
      for (const [n, d, a] of sets) {
        expect(gcd(n, d), `${name} ${n}/${d}`).toBe(1)
        expect(n < d, `${name} ${n}/${d}`).toBe(true)
        expect(Number.isInteger(a / d), `${name} ${a} ÷ ${d}`).toBe(true)
      }
    }
  })

  it('never lets one number stand for two different things (lesson 6)', () => {
    // A part worth 5 when 5 parts are left reads as one number, not two.
    const sameTwice = (label: string, values: number[]) => {
      const seen = new Map<number, number>()
      values.forEach((v, k) => {
        const before = seen.get(v)
        if (before !== undefined) throw new Error(`${label}: ${v} is both item ${before} and item ${k}`)
        seen.set(v, k)
      })
    }
    const { S1, S2, S3, S4, S5, S6, S7 } = FRACTION_SETS
    for (const [n, d, a] of [...S6]) {
      // Children, one part, everyone, the adults, and the two wrong ways round.
      const one = a / n
      sameTwice(`${n}/${d} are ${a} children`, [n, d, a, one, one * d, one * (d - n), a / d, (a * n) / d])
    }
    for (const [n, d, a] of [...S1, ...S3, ...S5, ...S7]) sameTwice(`${n}/${d} of ${a}`, [n, d, a, a / d, (a / d) * n])
    for (const [n, d, a] of S2) {
      const one = a / d
      sameTwice(`${n}/${d} of ${a} walk`, [n, d, a, one, one * n, a - one * n, d - n])
    }
    for (const [n, d, a] of S4) sameTwice(`Jo, ${n}/${d} of ${a}`, [n, d, a, a / n, (a / n) * d, a / d, (a / d) * n])
  })

  it('makes Jo\'s answer more than the amount, so the check at the end is true', () => {
    for (const [n, d, a] of FRACTION_SETS.S4) expect((a / n) * d).toBeGreaterThan(a)
  })
})

describe('fractions of amounts: the wrong answers', () => {
  it('names the misreadings on every typed answer: one part, added, and the rest where the question is answered (lesson 12)', () => {
    let sums = 0
    for (const p of draws) {
      for (const b of we.build(p)) {
        for (const s of typedSteps(b)) {
          if (s.ask?.kind !== 'type') continue
          const tags = (s.ask.wrong ?? []).map(w => w.misconception)
          // A box after "7 × 3 =" is a multiplication: the part left over is
          // not a way to misread it. A box that answers the question is.
          const isSum = / × \d+ = $/.test(s.ask.before)
          if (isSum) sums++
          expect(tags, `${b.label} ${JSON.stringify(p)}`).toEqual(expect.arrayContaining([
            'stopped_at_an_intermediate', 'added_instead_of_operating',
            ...(isSum ? [] : ['answered_a_different_quantity']),
          ]))
        }
      }
    }
    expect(sums).toBe(draws.length)
  })

  it('finishes the faded example the way the worked ones go: the multiplication, not the answer straight off', () => {
    // Review, 2026-12-16: the faded example asked for "n/d of a = ?", a step
    // the worked examples never take.
    for (const p of draws) {
      const blocks = we.build(p)
      const first = blocks.find(b => b.label === 'Worked example')!
      const faded = blocks.find(b => b.label === 'Now finish one')!
      if (first.kind !== 'solve' || faded.kind !== 'solve') throw new Error('not solves')
      expect(faded.steps).toHaveLength(first.steps.length)
      const typed = faded.steps[1]
      if (typed.ask?.kind !== 'type' || typed.ask.expression || typed.ask.clock || typed.ask.standardForm || typed.ask.fraction) throw new Error('the second step is not typed')
      // One part from the given line; the answer is n of them.
      const one = Number(faded.steps[0].line.split(' = ')[1])
      const n = typed.ask.answer / one
      expect(Number.isInteger(n) && n > 1).toBe(true)
      expect(typed.ask.before).toBe(`${one} × ${n} = `)
      expect(typed.line).toBe(`${one} × ${n} = ${typed.ask.answer}`)
    }
  })

  it('explains the first example the way a teacher would: what the bottom and top numbers do', () => {
    // Review, 2026-12-16: the first example is where the idea is met.
    for (const p of draws) {
      const first = we.build(p).find(b => b.label === 'Worked example')!
      if (first.kind !== 'solve') throw new Error('not a solve')
      expect(first.explained).toBe(true)
      // Named with their words where they are first met (review, 2026-12-16).
      expect(first.intro).toMatch(/bottom number \(denominator\)/)
      expect(first.intro).toMatch(/top number \(numerator\)/)
      expect(first.steps[0].move).toMatch(/^The bottom number \(denominator\) is \d+, so split/)
      expect(first.steps[1].move).toMatch(/^The top number \(numerator\) is \d+, so we want/)
      expect(first.after).toMatch(/divide by the bottom number \(denominator\) .* multiply by the top number \(numerator\)/)
    }
  })

  it('opens every response with the wrong answer\'s own value (lesson 11)', () => {
    const problems: string[] = []
    for (const p of draws) {
      for (const b of we.build(p)) {
        if (b.kind !== 'solve') continue
        for (const s of b.steps) {
          if (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction) {
            for (const w of s.ask.wrong ?? []) {
              // Money keeps its pound sign: "£9 is one eighth…".
              if (!w.why.startsWith(`${fmt(w.value)} `) && !w.why.startsWith(`£${fmt(w.value)} `)) problems.push(`${b.label}: "${w.why}" for ${w.value}`)
            }
          }
          if (s.ask?.kind === 'choose') {
            for (const w of s.ask.wrong) {
              const value = w.line.split(' = ')[1]
              if (!w.why.startsWith(`${value} `)) problems.push(`${b.label}: "${w.why}" for "${w.line}"`)
            }
          }
        }
      }
    }
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('never gives the answer away in a response, or in the move a wrong number gets', () => {
    const problems: string[] = []
    for (const p of draws) {
      for (const b of we.build(p)) {
        if (b.kind !== 'solve') continue
        for (const s of b.steps) {
          if (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction) {
            const answer = s.ask.answer
            for (const w of s.ask.wrong ?? []) if (mentions(w.why, answer)) problems.push(`${b.label}: "${w.why}"`)
            // An answer nobody named gets the move instead.
            const other = typedResponse(s, answer + 1000).why
            if (mentions(other, answer)) problems.push(`${b.label}: "${other}"`)
          }
          if (s.ask?.kind === 'choose') {
            const answer = Number(s.line.split(' = ')[1])
            for (const w of s.ask.wrong) if (mentions(w.why, answer)) problems.push(`${b.label}: "${w.why}"`)
          }
        }
      }
    }
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('marks the right answer right and a named one with its own response', () => {
    const b = we.build(draws[0]).find(x => x.label === 'Now finish one')!
    const s = typedSteps(b)[0]
    if (s.ask?.kind !== 'type' || s.ask.expression || s.ask.clock || s.ask.standardForm || s.ask.fraction) throw new Error('no typed step')
    expect(typedResponse(s, s.ask.answer).right).toBe(true)
    const one = s.ask.wrong!.find(w => w.misconception === 'stopped_at_an_intermediate')!
    expect(typedResponse(s, one.value)).toEqual({ right: false, why: one.why, misconception: one.misconception })
  })
})

describe('fractions of amounts: the bar model', () => {
  const k = 6 / CELL  // axis units per viewBox unit: the bar's x step is 6

  it('fits one part\'s value inside its part, however many parts', () => {
    for (const [name, sets] of Object.entries(FRACTION_SETS)) {
      for (const [n, d, a] of sets) {
        // Run backwards, the number in the set is the n parts, not the whole.
        const grid = name === 'S6'
          ? backwardsBar({ part: a, n, d, stage: 1, unit: 'people', shadedName: 'children' })
          : fractionBar({ total: a, n, d, stage: 1 })
        const one = name === 'S6' ? a / n : a / d
        const width = AX.max / d
        const inParts = (grid.labels ?? []).filter(l => l.text === fmt(one))
        expect(inParts, `${name}: one part's value in each of the ${d} parts`).toHaveLength(d)
        for (const l of inParts) {
          expect(labelExtent(l.text).width * k, `${name} ${l.text} in a ${d}th`).toBeLessThan(width)
        }
      }
    }
  })

  it('shows only the whole until one part is found, then the parts, then the shading and its value', () => {
    const at = (stage: 0 | 1 | 2 | 3) => fractionBar({
      total: 35, n: 2, d: 5, stage, unit: 'students', shadedName: 'walk', restName: 'do not',
    })
    const words = (stage: 0 | 1 | 2 | 3) => (at(stage).labels ?? []).map(l => l.text)
    expect(words(0)).toEqual(['35 students'])
    expect(at(0).background).not.toContain('<line')
    expect(words(1).filter(t => t === '7')).toHaveLength(5)
    expect(at(1).background).toContain('<line')
    expect(words(2)).toContain('2/5 walk = 14')
    expect(words(2)).not.toContain('3/5 do not = 21')
    expect(words(3)).toContain('3/5 do not = 21')
  })

  it('knows the parts and not the whole, run backwards, until the last line', () => {
    const at = (stage: 0 | 1 | 2) => backwardsBar({ part: 20, n: 2, d: 5, stage, unit: 'people', shadedName: 'children' })
    const words = (stage: 0 | 1 | 2) => (at(stage).labels ?? []).map(l => l.text)
    expect(words(0)).toEqual(['? people', '2/5 children = 20'])
    expect(at(0).background).toContain('<line')
    expect(words(1).filter(t => t === '10')).toHaveLength(5)
    expect(words(1)).toContain('? people')
    expect(words(2)).toContain('50 people')
  })

  it('draws the answer on the last line of every solution that has a figure', () => {
    const seen = new Set<string>()
    for (const p of draws) {
      for (const b of we.build(p)) {
        if (b.kind !== 'solve' || !b.figure || seen.has(`${b.label}|${b.start}`)) continue
        seen.add(`${b.label}|${b.start}`)
        const last = b.steps[b.steps.length - 1]
        const answer = last.ask?.kind === 'type' && !last.ask.expression && !last.ask.clock && !last.ask.standardForm && !last.ask.fraction ? last.ask.answer : Number(last.line.split(' = ').pop())
        const labels = (b.figure(b.steps.length).labels ?? []).map(l => l.text)
        // "3/5 = 24", or the whole found: "50 people".
        expect(labels.some(t => t.endsWith(`= ${fmt(answer)}`) || t.startsWith(`${fmt(answer)} `)), `${b.label} ${JSON.stringify(p)}: ${labels.join(' | ')}`)
          .toBe(true)
      }
    }
  })

  it('says the tank\'s size as what it holds when full, not what is in it', () => {
    // "A tank holds 72 litres. It is 5/12 full." read as 72 litres in it now
    // (review, 2026-12-16).
    for (const p of draws) {
      const tank = we.build(p).find(b => b.label === 'Your turn')!
      if (tank.kind !== 'solve' || !tank.figure) throw new Error('no tank')
      expect(tank.start).toMatch(/^When it is full, a tank holds \d+ litres\. It is \{\d+\/\d+\} full now\./)
      expect((tank.figure(0).labels ?? []).map(l => l.text)).toContainEqual(expect.stringMatching(/^\d+ litres when full$/))
    }
  })

  it('writes a fraction as a fraction, never in words', () => {
    // "three fifths" beside "3 lots of 8" mixed words and symbols (review,
    // 2026-12-16): every fraction a student reads is a symbol.
    expect(parts(1, 9)).toBe('{1/9}')
    expect(parts(5, 12)).toBe('{5/12}')
    const words = /\b(halfs?|halves|thirds?|quarters?|fifths?|sixths?|sevenths?|eighths?|ninths?|tenths?|twelfths?)\b/i
    const problems: string[] = []
    const drawn = new Set<string>()
    let read = 0
    for (const p of draws) {
      for (const b of we.build(p)) {
        for (const t of [...texts(b), b.label]) {
          read++
          if (words.test(t)) problems.push(`${b.label}: "${t}"`)
        }
        // A figure comes from its question's numbers: each question's once.
        if (b.kind === 'solve' && b.figure && !drawn.has(`${b.label}|${b.start}`)) {
          drawn.add(`${b.label}|${b.start}`)
          for (let at = 0; at <= b.steps.length; at++) {
            for (const l of b.figure(at).labels ?? []) if (words.test(l.text)) problems.push(`${b.label} figure: "${l.text}"`)
          }
        }
      }
      if (problems.length > 20) break
    }
    expect(problems.slice(0, 20)).toEqual([])
    expect(read).toBeGreaterThan(draws.length * 30)
  })
})
