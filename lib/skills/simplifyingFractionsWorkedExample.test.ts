import { describe, it, expect } from 'vitest'
import {
  simplifyingFractionsWorkedExample as we, AX, SIMPLIFYING_SETS, simplifyBars,
} from '../../data/workedExamples/simplifyingFractions'
import type { WorkedBlock } from '../../data/workedExamples'
import type { SolveStep } from '../../data/investigations/types'
import { allDraws } from './investigation'
import { fractionBoxes, fractionReply, hcf } from './typedFraction'

// ─────────────────────────────────────────────────────────────────────────────
// The simplifying fractions worked example, on every draw: every "=" between
// two fractions true, every simplest form simplest, no divisor standing for a
// number in the fractions it makes, every wrong answer named as itself, and
// nothing that gives the answer away before it is typed.
// ─────────────────────────────────────────────────────────────────────────────

const draws = allDraws(we.parameters)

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

const FRAC = /\{(\d+)\/(\d+)\}/g
const fracs = (t: string) => [...t.matchAll(FRAC)].map(m => ({ n: Number(m[1]), d: Number(m[2]) }))

/** The fraction steps of a block. */
const fractionSteps = (b: WorkedBlock): SolveStep[] =>
  b.kind === 'solve' ? b.steps.filter(s => s.ask?.kind === 'type' && s.ask.fraction) : []

describe('simplifying fractions: under construction', () => {
  it('says so until it has been reviewed', () => {
    expect(we.underConstruction).toBeTruthy()
  })

  it('fades in the approved seven parts', () => {
    expect(we.build(draws[0]).map(b => b.label)).toEqual([
      'Worked example', 'Worked example: when halving won\'t work', 'Now finish one', 'Spot the mistake',
      'Your turn', 'A fraction from a question', 'On your own',
    ])
  })
})

describe('simplifying fractions: the numbers', () => {
  it('writes every "=" between two fractions between two the same size, on every draw', () => {
    // Jo's lines too: the slip is stopping, never the arithmetic.
    const problems: string[] = []
    let checked = 0
    for (const p of draws) {
      for (const b of we.build(p)) {
        const lines = b.kind === 'solve' ? b.steps.map(s => s.line) : b.kind === 'mistake' ? [...b.lines.map(l => l.line), ...b.fix] : []
        for (const t of [...lines, ...(b.kind === 'solve' && b.after ? [b.after] : [])]) {
          for (const m of t.matchAll(/\{(\d+)\/(\d+)\} = \{(\d+)\/(\d+)\}/g)) {
            checked++
            const [a, c, e, g] = m.slice(1).map(Number)
            if (a * g !== e * c) problems.push(`${b.label}: ${m[0]}`)
          }
        }
      }
    }
    expect(problems).toEqual([])
    expect(checked).toBeGreaterThan(draws.length * 6)
  })

  it('calls a fraction the simplest form only when it is, and types only simplest forms', () => {
    const problems: string[] = []
    for (const p of draws) {
      for (const b of we.build(p)) {
        const lines = b.kind === 'solve' ? b.steps.map(s => s.line) : b.kind === 'mistake' ? b.fix : []
        for (const t of lines) {
          for (const m of t.matchAll(/Simplest form: \{(\d+)\/(\d+)\}/g)) {
            if (hcf(Number(m[1]), Number(m[2])) !== 1) problems.push(`${b.label}: ${m[0]}`)
          }
        }
        for (const s of fractionSteps(b)) {
          if (s.ask?.kind !== 'type' || !s.ask.fraction) continue
          const [n, d] = s.ask.answer.split('/').map(Number)
          if (hcf(n, d) !== 1) problems.push(`${b.label}: answer ${s.ask.answer}`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('only ever divides exactly, and by a number that is in no fraction it makes', () => {
    // "3 goes into both" beside an answer of 3/4 reads as if the 3 came from the dividing.
    const { S1, S2, S3, S4, S5 } = SIMPLIFYING_SETS
    const chains: [number, number, number[]][] = [
      ...S1.map(([n, d, a, b]) => [n, d, [a, b]] as [number, number, number[]]),
      ...S2.map(([n, d, k]) => [n, d, [k]] as [number, number, number[]]),
      ...S3.map(([n, d, a, b]) => [n, d, [a, b]] as [number, number, number[]]),
      ...S4.map(([n, d, a, b]) => [n, d, [a, b]] as [number, number, number[]]),
      ...S5.map(([n, d, k]) => [n, d, [2, k]] as [number, number, number[]]),
    ]
    for (const [n, d, divisors] of chains) {
      let [t, u] = [n, d]
      const made: number[] = []
      for (const k of divisors) {
        expect(t % k === 0 && u % k === 0, `${n}/${d} ÷ ${k}`).toBe(true)
        ;[t, u] = [t / k, u / k]
        made.push(t, u)
      }
      expect(hcf(t, u), `${n}/${d} ends in its lowest terms`).toBe(1)
      for (const k of divisors) expect(made, `${n}/${d}: ${k}`).not.toContain(k)
    }
  })

  it('makes the one-step number the highest common factor, where the page says it is', () => {
    for (const p of draws) {
      for (const b of we.build(p)) {
        if (b.kind !== 'solve' || !b.after) continue
        const m = /(\d+) is the biggest number that goes into both (\d+) and (\d+)|In one step: (\d+) goes into both (\d+) and (\d+)/.exec(b.after)
        if (!m) continue
        const [k, n, d] = (m[1] ? m.slice(1, 4) : m.slice(4, 7)).map(Number)
        expect(hcf(n, d), `${b.label}: ${m[0]}`).toBe(k)
      }
    }
  })

  it('makes the fraction from the question: minutes out of 60, girls out of the whole class', () => {
    for (const p of draws) {
      const blocks = we.build(p)
      const fromQ = blocks[5]
      const alone = blocks[6]
      if (fromQ.kind !== 'solve' || alone.kind !== 'solve') throw new Error('not solve blocks')
      const m = Number(/Write (\d+) minutes/.exec(fromQ.start)![1])
      expect(fromQ.steps[0].line).toBe(`Fraction of an hour = {${m}/60}`)
      const ans = fromQ.steps[1].ask
      if (ans?.kind !== 'type' || !ans.fraction) throw new Error('not a fraction step')
      const [n, d] = ans.answer.split('/').map(Number)
      expect(n * 60).toBe(m * d)
      const [, all, boys] = /There are (\d+) students in a class\. (\d+) of them are boys/.exec(alone.start)!.map(Number)
      const last = alone.steps[0].ask
      if (last?.kind !== 'type' || !last.fraction) throw new Error('not a fraction step')
      const [g, c] = last.answer.split('/').map(Number)
      expect(g * all).toBe((all - boys) * c)
    }
  })
})

describe('simplifying fractions: the wrong answers', () => {
  it('names every wrong fraction as itself, and never one the answer\'s size except the line before', () => {
    const problems: string[] = []
    for (const p of draws) {
      for (const b of we.build(p)) {
        for (const s of fractionSteps(b)) {
          if (s.ask?.kind !== 'type' || !s.ask.fraction) continue
          const [an, ad] = s.ask.answer.split('/').map(Number)
          for (const w of s.ask.wrong ?? []) {
            const [n, d] = w.value.split('/').map(Number)
            if (fractionReply(s.ask, s.move, fractionBoxes(String(n), String(d))).why !== w.why) problems.push(`${b.label}: ${w.value}`)
            if (n * ad === an * d && !w.why.includes('is the line before')) problems.push(`${b.label}: ${w.value} is the answer's size`)
          }
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('answers an equal fraction not simplified yet without giving the answer away', () => {
    const problems: string[] = []
    for (const p of draws) {
      for (const b of we.build(p)) {
        for (const s of fractionSteps(b)) {
          if (s.ask?.kind !== 'type' || !s.ask.fraction) continue
          const [n, d] = s.ask.answer.split('/').map(Number)
          const named = new Set((s.ask.wrong ?? []).map(w => w.value))
          for (let k = 2; k <= 12; k++) {
            if (named.has(`${n * k}/${d * k}`)) continue
            const r = fractionReply(s.ask, s.move, fractionBoxes(String(n * k), String(d * k)))
            if (r.right || !r.counted || r.why.includes(`{${s.ask.answer}}`) || r.misconception !== 'answer_not_in_requested_form') {
              problems.push(`${b.label}: ${n * k}/${d * k} → ${r.why}`)
            }
          }
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('gives no wrong answer\'s reply the answer, and asks nothing on the question alone with the working in it', () => {
    const problems: string[] = []
    for (const p of draws) {
      for (const b of we.build(p)) {
        for (const s of fractionSteps(b)) {
          if (s.ask?.kind !== 'type' || !s.ask.fraction) continue
          for (const w of s.ask.wrong ?? []) if (w.why.includes(`{${s.ask.answer}}`)) problems.push(`${b.label}: ${w.value}`)
        }
      }
      const last = we.build(p)[6]
      if (last.kind === 'solve' && /\d/.test(last.steps[0].move)) problems.push(`the last move has numbers: ${last.steps[0].move}`)
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('makes Jo stop where a number bigger than 1 still goes into both, and offers a reason that says which', () => {
    for (const p of draws) {
      const jo = we.build(p)[3]
      if (jo.kind !== 'mistake') throw new Error('no slip')
      const [stop] = fracs(jo.lines[jo.wrongAt].line)
      expect(hcf(stop.n, stop.d)).toBeGreaterThan(1)
      const k = Number(/^(\d+) goes into both/.exec(jo.reason.options[jo.reason.correct])![1])
      expect(stop.n % k === 0 && stop.d % k === 0).toBe(true)
    }
  })
})

describe('simplifying fractions: every word', () => {
  it('uses stacked fractions in braces only, well formed', () => {
    const problems: string[] = []
    for (const p of draws) {
      for (const b of we.build(p)) {
        for (const t of texts(b)) {
          if (t.replace(FRAC, '').match(/[{}]/)) problems.push(`${b.label}: ${t}`)
          if (/\d\/\d/.test(t.replace(FRAC, ''))) problems.push(`${b.label}: an unstacked fraction in "${t}"`)
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })
})

describe('simplifying fractions: the picture', () => {
  it('adds a bar for each division, cut into fewer parts, with the shading the same length', () => {
    const grid = (done: number) => simplifyBars(24, 30, [2, 3], done)
    // Drawn from the bars' own SVG: one "shaded" fill each, at the same width.
    for (const done of [0, 1, 2]) {
      const svg = grid(done).background
      const widths = [...svg.matchAll(/<rect[^>]*width="([\d.]+)"[^>]*fill-opacity="0.5"/g)].map(m => m[1])
      expect(widths, `after ${done}`).toHaveLength(done + 1)
      expect(new Set(widths).size).toBe(1)
    }
    expect((grid(0).labels ?? []).map(l => l.text)).toEqual(['24/30'])
    expect((grid(2).labels ?? []).map(l => l.text)).toEqual(['24/30', '12/15', '4/5'])
    // Its full height from the start, so the working below it never moves.
    expect(grid(0).background.match(/viewBox="([^"]+)"/)?.[1]).toBe(grid(2).background.match(/viewBox="([^"]+)"/)?.[1])
  })

  it('draws it only in the two worked examples, where the bars can still be cut finely enough to see', () => {
    for (const p of draws) {
      const blocks = we.build(p)
      expect(blocks.map(b => b.kind === 'solve' && b.figure !== undefined)).toEqual([true, true, false, false, false, false, false])
      for (const b of blocks.slice(0, 2)) {
        if (b.kind !== 'solve') continue
        const [{ d }] = fracs(b.start)
        // At least one unit of the axis a part: about 7px on a 400px-wide figure.
        expect(AX.max / d, b.start).toBeGreaterThanOrEqual(1)
      }
    }
  })
})
