import { describe, it, expect } from 'vitest'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { prose } from '../../components/lesson/prose'
import {
  addingFractionsInvestigation as inv, amount, bigger, cutBars, fractionsOf, gcd, improper, lcm, lowest, over, pieces, piecesOf, sumBars,
  swapped, takeMixed, toMixed, value, type Frac,
  S1_SAM, S1_SAME, S1_TAKE, S2_MULT, S2_OWN, S2_PAIR, S2_SIMP, S3_JO, S3_LEFT, S3_TAKE, S4_ASK, S4_CMP, S4_OWN,
  Q_ADD, Q_LEFT, Q_MIXED, Q_MULTIPLE, Q_SAME, Q_SPINNER, Q_TAKE, Q_UNRELATED,
} from '../../data/investigations/addingFractions'
import { allDraws, controlValues, concludeGate, sectionForQuestion } from './investigation'
import { openingFor } from './skillEntry'
import { typedReply } from './typedExpression'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { Block, SolveStep, Stage } from '../../data/investigations/types'

/**
 * Adding and Subtracting Fractions. Every sum on the page is true, the rule
 * the first section states holds for every pair a student can type, no wrong
 * method lands on the right answer, and the pictures show what they say.
 */

const expectNone = (problems: string[]) => expect(problems.slice(0, 10)).toEqual([])
const distinct = (xs: readonly (number | string)[]) => new Set(xs).size === xs.length
const same = (a: Frac, b: Frac) => a[0] * b[1] === b[0] * a[1]

function stages(section: number): Stage[] {
  const seen = new Map<string, Stage>()
  for (const p of allDraws(inv.parameters)) {
    const s = inv.build(p)[section]
    const key = JSON.stringify([s.ask, s.blocks, s.conclude])
    if (!seen.has(key)) seen.set(key, s)
  }
  return [...seen.values()]
}
const everyStage = () => [0, 1, 2, 3].flatMap(k => stages(k).map(s => [k + 1, s] as const))
type Solve = Extract<Block, { kind: 'solve' }>
const solves = (s: Stage) => (s.blocks ?? []).filter((b): b is Solve => b.kind === 'solve')

/** Every string a stage shows, except the line Jo gets wrong, which is meant to be false. */
function strings(x: unknown): string[] {
  if (typeof x === 'string') return [x]
  if (Array.isArray(x)) return x.flatMap(strings)
  if (!x || typeof x !== 'object') return []
  const o = x as Record<string, unknown>
  // A wrong line offered to choose from is false on purpose.
  if (o.kind === 'choose') return strings({ ...o, kind: 'chosen', wrong: (o.wrong as { why: string }[]).map(w => w.why) })
  // What comes before a box is half a line; the line itself is read whole.
  if (o.kind === 'type') return strings({ ...o, kind: 'typed', before: '' })
  if (o.kind === 'mistake' && Array.isArray(o.lines)) {
    const lines = (o.lines as { line: string }[]).map((l, k) => (k === o.wrongAt ? { ...l, line: '' } : l))
    return Object.values({ ...o, lines }).flatMap(strings)
  }
  return Object.values(o).flatMap(strings)
}

/** The value of a side written with the page's markup: 3{1/4} − {5/3}, or null if it is not a sum. */
export function worth(text: string): number | null {
  const js = text.trim()
    .replace(/(\d+)\{(\d+)\/(\d+)\}/g, '($1+$2/$3)')
    .replace(/\{(\d+)\/(\d+)\}/g, '($1/$2)')
    .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
  if (!/^[\d\s+\-*/().]+$/.test(js) || !/\d/.test(js)) return null
  try {
    const v = Function(`return (${js})`)() as number
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

/** Every "this = that" between numbers and fractions that is not true. */
export function falseSums(text: string): string[] {
  const out: string[] = []
  for (const chain of text.match(/[\d{(][\d\s{}/()+−×÷.]*(?:=\s*[\d{(][\d\s{}/()+−×÷.]*)+/g) ?? []) {
    const sides = chain.split('=').map(s => s.trim().replace(/[.\s]+$/, ''))
    for (let k = 1; k < sides.length; k++) {
      const [l, r] = [worth(sides[k - 1]), worth(sides[k])]
      if (l !== null && r !== null && Math.abs(l - r) > 1e-9) out.push(`"${sides[k - 1]} = ${sides[k]}"`)
    }
  }
  return out
}

describe('every sum the page writes', () => {
  it('is true, in every version of every section', () => {
    const problems: string[] = []
    let read = 0
    // Sam's claim, in section 1's question, is false on purpose: tested on its own below.
    for (const [k, s] of everyStage()) for (const t of strings(k === 1 ? { ...s, ask: '', predict: { ...s.predict, prompt: '' } } : s)) {
      read += (t.match(/=/g) ?? []).length
      problems.push(...falseSums(t).map(x => `section ${k}: ${x} in "${t}"`))
    }
    expectNone(problems)
    expect(read).toBeGreaterThan(150)
  })

  it('is caught when it is not, and Jo\'s slip is the only false line', () => {
    expect(falseSums('{1/4} = {1/12}')).toHaveLength(1)
    expect(falseSums('3{1/4} − 1{2/3} = {13/4} − {5/3} = {19/12}')).toEqual([])
    expect(falseSums('{3/4} − {1/3} = {2/1}')).toHaveLength(1)
    expect(falseSums('3 = 2 + {6/6}')).toEqual([])
    for (const s of stages(0)) expect(falseSums(s.ask)).toHaveLength(1)
    for (const s of stages(2)) {
      const jo = s.blocks!.find(b => b.kind === 'mistake')!
      if (jo.kind !== 'mistake') throw new Error('no mistake block')
      expect(jo.lines.map(l => falseSums(l.line).length)).toEqual(jo.lines.map((_, k) => (k === jo.wrongAt ? 1 : 0)))
    }
  })
})

describe('every typed answer', () => {
  const typedSteps = () => everyStage().flatMap(([k, s]) => solves(s).flatMap(b => b.steps.flatMap(step =>
    (step.ask?.kind === 'type' ? [{ k, b, step, ask: step.ask as Extract<SolveStep['ask'], { kind: 'type' }> }] : []))))

  const counts = () => typedSteps().filter(t => !t.ask.fraction)

  it('is right as written, and each named wrong one is answered as itself, opening with it', () => {
    const problems: string[] = []
    for (const { k, step, ask } of typedSteps()) {
      if (!typedReply(step, String(ask.answer))?.right) problems.push(`section ${k}: ${ask.answer} marked wrong at "${step.line}"`)
      if (!distinct([String(ask.answer), ...(ask.wrong ?? []).map(w => String(w.value))])) problems.push(`section ${k}: two values the same at "${step.line}"`)
      for (const w of ask.wrong ?? []) {
        const r = typedReply(step, String(w.value))
        if (!r || r.right || r.why !== w.why) problems.push(`section ${k}: ${w.value} not answered as itself at "${step.line}"`)
        if (!w.why.startsWith(ask.fraction ? `{${w.value}} ` : `${w.value} `)) problems.push(`"${w.why}" does not open with ${w.value}`)
      }
    }
    expectNone(problems)
    expect(typedSteps().length).toBeGreaterThan(40)
  })

  it('is never given in the move beside it, nor in what a wrong answer is told', () => {
    const problems: string[] = []
    for (const { k, step, ask } of typedSteps()) {
      if (ask.fraction) continue
      const has = (t: string) => (t.replace(/\{[^}]*\}/g, ' ').match(/\d+/g) ?? [] as string[]).includes(String(ask.answer))
      for (const w of ask.wrong ?? []) if (has(w.why)) problems.push(`section ${k}, answer ${ask.answer}: "${w.why}"`)
      if (has(step.move)) problems.push(`section ${k}, answer ${ask.answer}: "${step.move}"`)
    }
    expectNone(problems)
  })

  it('is the right fraction, in the fraction box, and in its lowest terms where only that will do', () => {
    const problems: string[] = []
    let checked = 0
    for (const { k, b, step, ask } of typedSteps()) {
      if (!ask.fraction) continue
      const got = worth(`{${ask.answer}}`)!
      const at = b.steps.indexOf(step)
      // "{17/4} − {11/6} = ", or "{29/12} = 2" with the box against the 2.
      const sum = ask.before.replace(/^[^:]*: /, '').match(/^(.+) = (\d*)$/)
      const last = b.steps[at - 1]?.ask
      let want: number | null = null
      if (ask.before === 'vegetables = ') want = 1 - (b.start.match(/\{\d+\/\d+\}/g) ?? []).reduce((t, x) => t + worth(x)!, 0)
      else if (ask.before === 'Simplest form: ') want = last?.kind === 'type' && last.fraction ? worth(`{${last.answer}}`) : null
      else if (sum) want = worth(sum[1])! - Number(sum[2])
      if (want === null) { problems.push(`section ${k}: can't check "${step.line}"`); continue }
      checked++
      if (Math.abs(want - got) > 1e-9) problems.push(`section ${k}: "${step.line}" in ${b.label}`)
      const [n, d] = ask.answer.split('/').map(Number)
      if ((ask.simplest ?? true) && gcd(n, d) !== 1) problems.push(`section ${k}: ${ask.answer} could be simpler`)
    }
    expectNone(problems)
    // Two in section 1, three in section 2, one in section 3, four in section 4, on each of four draws.
    expect(checked).toBe(40)
  })

  it('is the right count: the pieces it names add up to the fraction it is about', () => {
    const size = new Map<string, number>()
    for (let d = 2; d < 100; d++) size.set(pieces(d), d)
    const problems: string[] = []
    let checked = 0
    for (const { k, ask } of counts()) {
      const n = Number(ask.answer)
      const d = size.get(ask.after.trim())
      const about = ask.before.replace(/^.*: /, '').replace(/ is $/, '')
      let want: number | null = null
      let got: number | null = d ? n / d : null
      if (ask.before.startsWith('Whole ones in ')) [want, got] = [Math.floor(worth(ask.before.replace(/^Whole ones in |: $/g, ''))!), n]
      else if (/^\d+ [a-z-]+ and \d+ [a-z-]+ make $/.test(ask.before)) want = (Number(ask.before.split(' ')[0]) + Number(ask.before.split(' and ')[1].split(' ')[0])) / d!
      else if (ask.before.endsWith(' is ')) want = worth(about)
      if (want === null || got === null) { problems.push(`section ${k}: can't check "${ask.before}[${n}]${ask.after}"`); continue }
      checked++
      if (Math.abs(want - got) > 1e-9) problems.push(`section ${k}: "${ask.before}[${n}]${ask.after}"`)
    }
    expectNone(problems)
    expect(checked).toBe(counts().length)
  })

  it('counts pieces, with the pieces named after the box', () => {
    for (const { ask } of counts()) if (!ask.before.startsWith('Whole ones in ')) expect(ask.after).toMatch(/ (halves|quarters|[a-z-]+ths|[a-z-]+sts|[a-z-]+nds|[a-z-]+rds)$/)
  })
})

describe('the words for pieces', () => {
  it('are the ones people say', () => {
    expect([2, 3, 4, 5, 8, 12, 20, 21, 22, 24, 35].map(d => pieces(d)))
      .toEqual(['halves', 'thirds', 'quarters', 'fifths', 'eighths', 'twelfths', 'twentieths', 'twenty-firsts', 'twenty-seconds', 'twenty-fourths', 'thirty-fifths'])
    expect([pieces(2, 1), pieces(4, 1), pieces(7, 1)]).toEqual(['half', 'quarter', 'seventh'])
  })
})

describe('section 1: tops and bottoms', () => {
  const control = stages(0)[0].control!

  it('states a rule true for every pair a student can type: tops and bottoms added is never more than the bigger', () => {
    const all = controlValues(control)
    const problems: string[] = []
    for (const v of all) {
      const [a, b] = fractionsOf(v)
      const sam: Frac = [a[0] + b[0], a[1] + b[1]]
      if (value(sam) > value(bigger(a, b)) + 1e-12) problems.push(`${a} + ${b}`)
      if (value(sam) >= value(a) + value(b)) problems.push(`${a} + ${b} reaches the sum`)
      const row = control.row!(v)
      if (!row[2].startsWith('no')) problems.push(`${a} + ${b}: ${row[2]}`)
    }
    expectNone(problems)
    // Every top below its bottom, for two fractions from 1 to 12: 66 each.
    expect(all).toHaveLength(66 * 66)
  })

  it('opens the rule only once both kinds of pair are tried', () => {
    const v = (a: number, b: number, c: number, d: number) => ((a * 100 + b) * 100 + c) * 100 + d
    expect(control.coverage([v(1, 2, 1, 3)])).toMatch(/same bottom/)
    expect(control.coverage([v(2, 7, 3, 7)])).toMatch(/different bottoms/)
    expect(control.coverage([v(2, 7, 3, 7), v(1, 2, 1, 3)])).toBeNull()
    expect(control.valid!(v(3, 2, 1, 3))).toMatch(/smaller than its bottom/)
    expect(concludeGate(stages(0)[0], [v(1, 2, 1, 3)])).toBeTruthy()
  })

  it('has Sam\'s answer in its lowest terms, less than the bigger, and the working\'s count shows it', () => {
    for (const [a, b] of S1_SAM) {
      const sam: Frac = [a[0] + b[0], a[1] + b[1]]
      expect(lowest(sam)).toEqual(sam)
      const big = bigger(a, b)
      expect(sam[0]).toBeLessThan((big[0] * sam[1]) / big[1])
      expect(value(a)).not.toBe(value(b))
    }
    expect([amount(5, 2), amount(7, 3), amount(27, 4), amount(8, 4), amount(2, 4)]).toEqual(['2{1/2}', '2{1/3}', '6{3/4}', '2', '{1/2}'])
  })

  it('counts pieces of the same size without the answer in its question', () => {
    S1_SAME.forEach(([x, y, n], k) => {
      expect(gcd(x, n)).toBe(1)
      expect(gcd(y, n)).toBe(1)
      expect(gcd(x + y, n)).toBe(1)
      expect([x, y, n, x * y]).not.toContain(x + y)
      const [e, g] = S1_TAKE[k]
      expect(S1_TAKE[k][2]).toBe(n)
      expect([e, g, n, e + g, x, y, x + y]).not.toContain(e - g)
      expect(gcd(e, n) * gcd(g, n)).toBe(1)
    })
  })

  it('draws the second fraction\'s pieces arriving after the first\'s, ending at the real sum', () => {
    const g = sumBars([1, 2], [1, 3])
    const moved = (g.background.match(/<rect [^>]*>(<animate[^>]*\/>)+<\/rect>/g) ?? []).filter(r => r.includes('attributeName="x"'))
    expect(moved).toHaveLength(2)
    const ends = moved.map(r => Number(r.match(/x="([\d.]+)"/)![1]) + Number(r.match(/width="([\d.]+)"/)![1]))
    expect(Math.max(...ends)).toBeCloseTo(0.5 + 5.5 * (1 / 2 + 1 / 3), 3)
    for (const r of moved) expect(r).toMatch(/keyTimes="0;/)
    // Two wholes drawn when the sum passes 1, and said in words.
    expect(sumBars([3, 4], [2, 3]).labels!.map(l => l.text)).toContain('a second whole')
    expect(sumBars([1, 4], [1, 3]).labels!.map(l => l.text)).not.toContain('a second whole')
  })
})

describe('section 2: making the pieces match', () => {
  it('has a common denominator of 12 at most, and the two wrong sizes never work', () => {
    for (const [a, b] of S2_PAIR) {
      const L = lcm(a[1], b[1])
      expect(2 * L).toBeLessThanOrEqual(24)
      for (const wrong of [a[1] + b[1], Math.max(a[1], b[1])]) {
        expect(piecesOf(a, wrong) === null || piecesOf(b, wrong) === null).toBe(true)
        expect(wrong % L).not.toBe(0)
      }
      // The wrong responses each name a fraction whose pieces don't come out exact.
      expect(piecesOf(a, a[1] + b[1])).toBeNull()
      const other = a[1] === Math.max(a[1], b[1]) ? b : a
      expect(piecesOf(other, Math.max(a[1], b[1]))).toBeNull()
      expect(value(a) + value(b)).toBeLessThan(1)
    }
  })

  it('draws a fraction ending on a cut exactly when it is a whole number of pieces', () => {
    const problems: string[] = []
    for (const [a, b] of S2_PAIR) for (let n = 2; n <= 24; n++) {
      const g = cutBars(a, b, n)
      const cuts = new Set((g.background.match(/<line x1="([\d.]+)"/g) ?? []).map(m => Number(m.match(/"([\d.]+)"/)![1]).toFixed(3)))
      for (const fr of [a, b]) {
        const end = (1 + 10 * value(fr)).toFixed(3)
        if (cuts.has(end) !== (piecesOf(fr, n) !== null)) problems.push(`${fr} in ${n}`)
        const said = g.labels!.find(l => l.text.startsWith(`{${fr[0]}/${fr[1]}}`))!.text
        if (said.includes('part of the way') !== (piecesOf(fr, n) === null)) problems.push(`${fr} in ${n}: "${said}"`)
      }
    }
    expectNone(problems)
  })

  it('opens the rule after two sizes that work and one that doesn\'t', () => {
    for (const s of stages(1)) {
      const c = s.control!
      expect(c.coverage([6, 12].map(x => x * (s.ask.includes('{1/2} and {1/3}') ? 1 : 2)))).not.toBeNull()
      const L = [...Array(23)].map((_, k) => k + 2).find(n => c.row!(n)[3] !== 'can\'t add yet')!
      expect(c.coverage([L, 2 * L])).toMatch(/doesn't work/)
      expect(c.coverage([L, L + 1])).toMatch(/second/)
      expect(c.coverage([L + 1, L, 2 * L])).toBeNull()
    }
  })

  it('works its examples in pieces both bottoms go into, with answers in their lowest terms', () => {
    for (const [m1, m2] of S2_MULT) {
      expect(m2[1] % m1[1]).toBe(0)
      expect(lowest([m1[0] * (m2[1] / m1[1]) + m2[0], m2[1]])[1]).toBe(m2[1])
    }
    for (const [o1, o2] of S2_OWN) {
      expect(gcd(o1[1], o2[1])).toBe(1)
      const L = o1[1] * o2[1]
      const sum = o1[0] * o2[1] + o2[0] * o1[1]
      expect(sum).toBeLessThan(L)
      expect(gcd(sum, L)).toBe(1)
      // The sum is not a number in the question.
      expect([...o1, ...o2]).not.toContain(sum)
    }
    for (const [s1, s2] of S2_SIMP) {
      expect(s1[1] % s2[1]).toBe(0)
      const sum = s1[0] + s2[0] * (s1[1] / s2[1])
      expect(gcd(sum, s1[1])).toBeGreaterThan(1)
      // "Take the same off top and bottom" must not land on the right answer.
      const g = gcd(sum, s1[1])
      expect(same([sum - g, s1[1] - g], lowest([sum, s1[1]]))).toBe(false)
      // …and gives a real fraction, not 0 over something.
      expect(sum - g).toBeGreaterThan(0)
    }
  })
})

describe('section 3: taking away, and what\'s left', () => {
  it('has three options of different values, one impossible', () => {
    for (const [a, b] of S3_TAKE) {
      const [xa, xb, L] = over(a, b)
      const right: Frac = [xa - xb, L]
      const both: Frac = [a[0] - b[0], a[1] - b[1]]
      const topNot: Frac = [a[0] - b[0], L]
      expect(same(right, both) || same(right, topNot) || same(both, topNot)).toBe(false)
      expect(lowest(right)).toEqual(right)
      expect(value(both)).toBeGreaterThan(value(a))
      expect(value(a)).toBeGreaterThan(value(b))
    }
  })

  it('has Jo change only the bottom, and her answer differ from the right one', () => {
    for (const [j1, j2] of S3_JO) {
      const [ja, jb, L] = over(j1, j2)
      expect(jb).not.toBe(j2[0])
      expect(same([ja - j2[0], L], [ja - jb, L])).toBe(false)
    }
  })

  it('leaves a part of the garden in its lowest terms, with nothing to spare', () => {
    for (const [g1, g2] of S3_LEFT) {
      const [ga, gb, L] = over(g1, g2)
      const veg = L - ga - gb
      expect(veg).toBeGreaterThan(0)
      expect(gcd(veg, L)).toBe(1)
      expect(veg).not.toBe(ga + gb)
      expect([ga, gb]).not.toContain(veg)
    }
  })
})

it('gives every sum of a section its own answer', () => {
  const sum = (a: Frac, b: Frac) => value(a) + value(b)
  const key = (v: number) => v.toFixed(9)
  for (let k = 0; k < 4; k++) {
    // The garden was once 1 − 2/5 − 1/4, the same 3/5 − 1/4 the section opens with.
    expect(distinct([key(value(S3_TAKE[k][0]) - value(S3_TAKE[k][1])), key(value(S3_JO[k][0]) - value(S3_JO[k][1])), key(1 - sum(...S3_LEFT[k]))])).toBe(true)
    expect(distinct([S2_PAIR, S2_MULT, S2_OWN, S2_SIMP].map(set => key(sum(...set[k]))))).toBe(true)
  }
})

describe('section 4: mixed numbers', () => {
  it('always needs a whole broken up, and the slip never lands on the answer', () => {
    for (const [m1, m2] of [...S4_ASK, ...S4_CMP, ...S4_OWN]) {
      expect(value(m1[1])).toBeLessThan(value(m2[1]))
      const t = takeMixed(m1, m2)
      const ans = toMixed(t.left)
      expect(ans[0]).toBeGreaterThanOrEqual(1)
      expect(ans[1][0]).toBeGreaterThan(0)
      const sw = swapped(m1, m2)
      expect(sw[0] + value(sw[1])).not.toBeCloseTo(ans[0] + value(ans[1]), 9)
      expect(improper(m1)[0]).not.toBe(improper(m2)[0])
    }
    expect(improper([3, [1, 4]])).toEqual([13, 4])
    expect(toMixed([19, 12])).toEqual([1, [7, 12]])
  })

  it('differs from one part of the section to the next', () => {
    for (let k = 0; k < 4; k++) {
      const answers = [S4_ASK[k], S4_CMP[k], S4_OWN[k]].map(([m1, m2]) => JSON.stringify(toMixed(takeMixed(m1, m2).left)))
      expect(distinct(answers)).toBe(true)
    }
  })
})

it('never offers a bare Yes or No to predict, since the page answers a right one with "Yes."', () => {
  for (const [, s] of everyStage()) {
    if (s.predict?.on.kind === 'choice') for (const o of s.predict.on.options) expect(o).not.toMatch(/^(yes|no)\b/i)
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

it('says top and bottom, and names the denominator only once it is defined', () => {
  const problems: string[] = []
  for (const s of stages(0)) {
    for (const t of strings({ ...s, naming: undefined, check: [] })) if (/numerator|denominator/i.test(t)) problems.push(t)
    expect(s.naming!.term).toBe('the denominator')
  }
  expectNone(problems)
})

describe('the pictures', () => {
  it('show something whole before anything is tried, and after', () => {
    const problems: string[] = []
    for (const [k, s] of everyStage()) {
      const c = s.control
      if (!c) continue
      const vs = controlValues(c)
      for (const [drawn, current] of [[[], 0], [[vs[0]], 0], [[vs[vs.length - 1]], 0]] as const) {
        const g = c.render!([...drawn], current)
        const text = JSON.stringify(g)
        if (/NaN|undefined|null pieces/.test(text)) problems.push(`section ${k}, drawn ${JSON.stringify(drawn)}: ${g.alt}`)
        if (!/<rect/.test(g.background)) problems.push(`section ${k}: nothing drawn`)
      }
    }
    expectNone(problems)
  })


  const drawn = () => [
    ...S1_SAM.map(([a, b]) => sumBars(a, b)),
    sumBars([11, 12], [11, 12]),
    sumBars([1, 12], [1, 2]),
    ...S2_PAIR.flatMap(([a, b]) => [2, 5, 7, 12, 24].map(n => cutBars(a, b, n))),
  ]

  it('stay inside their frame, with no two labels on top of each other', () => {
    const problems: string[] = []
    for (const g of drawn()) {
      for (const l of g.labels!) {
        const half = labelHalfWidth(l.text) / CELL
        if (l.x - half < -30 / CELL || l.x + half > g.x.max + 16 / CELL || l.y > g.y.max) problems.push(`${g.alt}: "${l.text}" at ${l.x}, ${l.y}`)
        for (const m of g.labels!) {
          if (l === m || Math.abs(l.y - m.y) > 0.3 || l.x > m.x || (l.dy ?? 0) !== (m.dy ?? 0)) continue
          if (m.x - l.x < half + labelHalfWidth(m.text) / CELL + 0.05) problems.push(`${g.alt}: "${l.text}" and "${m.text}"`)
        }
      }
    }
    expectNone(problems)
  })
})

describe('where a wrong answer goes', () => {
  const at = (q: string, tag?: string) => sectionForQuestion(inv, q, tag)

  it('is the section on it, whatever slip the trap names', () => {
    for (const tag of [undefined, 'fraction_operation_confused']) {
      expect(at(Q_SAME, tag)).toBe(0)
      expect(at(Q_MULTIPLE, tag)).toBe(1)
      expect(at(Q_UNRELATED, tag)).toBe(1)
      expect(at(Q_ADD, tag)).toBe(1)
      expect(at(Q_LEFT, tag)).toBe(2)
      expect(at(Q_TAKE, tag)).toBe(2)
    }
    expect(at(Q_LEFT, 'stopped_at_an_intermediate')).toBe(2)
    expect(at(Q_SPINNER)).toBe(2)
    expect(at(Q_MIXED)).toBe(3)
  })

  it('and the track opens the skill with this lesson', () => {
    expect(openingFor('adding_and_subtracting_fractions')?.kind).toBe('investigation')
  })
})

it('keeps a mixed number on one line: the whole number goes with its fraction', () => {
  const html = renderToStaticMarkup(createElement(Fragment, null, prose('As improper fractions, 3{1/4} = {13/4} and 1{2/3} = {5/3}.')))
  const held = html.match(/<span style="white-space:nowrap">.*?<\/span><\/span><\/span>/g) ?? []
  expect(held.some(h => h.startsWith('<span style="white-space:nowrap">and 1<'))).toBe(true)
  expect(held.some(h => h.startsWith('<span style="white-space:nowrap">fractions, 3<'))).toBe(true)
})
