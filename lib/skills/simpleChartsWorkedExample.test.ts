import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BlockStep, { blankBlock, type BlockState } from '../../app/skill/[slug]/investigate/Blocks'
import { simpleChartsWorkedExample as we, CHART_SETS, pounds } from '../../data/workedExamples/simpleCharts'
import type { WorkedBlock } from '../../data/workedExamples'
import type { DrawBarAsk, SolveStep, TypeNumberAsk } from '../../data/investigations/types'
import type { RenderedGrid } from '../questions/gridDraw'
import { allDraws, typedResponse } from './investigation'
import { shareAsked, unscaffolded } from './workedExample'
import { barHeight, drawReply } from './barDrawing'
import { CHART_SQUARES } from './chartFigures'
import { fmt } from './machine'

// ─────────────────────────────────────────────────────────────────────────────
// The simple-charts worked example, over every number set: every sum true, the
// answers the ones its own CHARTS give, no number standing for two things, no
// wrong answer that is right elsewhere on the page, and the design's mistakes
// named by their own values without giving the answer away.
// ─────────────────────────────────────────────────────────────────────────────

const draws = allDraws(we.parameters)
const LABELS = [
  'Worked example', 'Now finish one', 'Your turn: backwards', 'Worked example: bar charts',
  'Spot the mistake', 'Your turn: the missing bar', 'On your own', 'In context',
]

/** Each distinct block once: a block is drawn from one parameter, so one draw per value has them all. */
const blocks: { k: number; b: WorkedBlock }[] = [0, 1, 2, 3].flatMap(v =>
  we.build({ s1: v, s2: v, s3: v, s4: v, s5: v }).map((b, k) => ({ k, b })))
const part = (label: string) => {
  const found = blocks.filter(x => x.b.label === label).map(x => x.b)
  expect(found, label).toHaveLength(4)
  return found
}
type Solve = Extract<WorkedBlock, { kind: 'solve' }>
const solves = (label: string) => part(label).map((b): Solve => {
  if (b.kind !== 'solve') throw new Error(`${label} is not a solution`)
  return b
})
const typedAsk = (s: SolveStep): TypeNumberAsk => {
  if (s.ask?.kind !== 'type' || s.ask.expression || s.ask.clock || s.ask.standardForm || s.ask.fraction) throw new Error(`${s.line} is not a number step`)
  return s.ask
}
const drawAsk = (s: SolveStep): DrawBarAsk => {
  if (s.ask?.kind !== 'draw') throw new Error(`${s.line} is not a drawing`)
  return s.ask
}
const isTyped = (s: SolveStep) => s.ask?.kind === 'type'
/** What is said to a number typed, by what it is tagged and what it says. */
const reply = (s: SolveStep, v: number) => typedResponse(s, v)

/** Every string a student can read in a block. */
function texts(b: WorkedBlock): string[] {
  const out = [b.label, b.intro, b.start]
  if (b.kind === 'solve') {
    for (const s of b.steps) {
      out.push(s.move, s.line)
      if (s.opens) out.push(s.opens)
      if (s.ask?.kind === 'choose') for (const w of s.ask.wrong) out.push(w.line, w.why)
      if (s.ask?.kind === 'type' || s.ask?.kind === 'draw') for (const w of s.ask.wrong ?? []) out.push(w.why)
      if (s.ask?.kind === 'draw') out.push(s.ask.prompt)
    }
    if (b.after) out.push(b.after)
  }
  if (b.kind === 'mistake') {
    for (const l of b.lines) out.push(l.move, l.line)
    out.push(...b.notHere, b.reason.prompt, ...b.reason.options, ...b.reason.wrong, ...b.fix)
  }
  return out
}

/** A number on its own in a text: not part of a longer one. */
const mentions = (text: string, v: number) => new RegExp(`(?<![\\d.])${fmt(v).replace('.', '\\.')}(?!\\d|\\.\\d)`).test(text)

// ─── Reading the charts back, from what is DRAWN ─────────────────────────────

/** Each row's symbols, in quarters, from the shapes in the picture. */
function drawnRows(g: RenderedGrid): number[] {
  const rows = Array.from({ length: g.y.max }, () => 0)
  for (const m of g.background.matchAll(/data-symbol="(\d)" (?:cx="[\d.]+" cy="(-?[\d.]+)"|d="M [\d.]+ (-?[\d.]+))/g)) {
    const cy = Number(m[2] ?? m[3])
    if (cy > 0) rows[g.y.max - 0.5 - cy] += Number(m[1])
  }
  return rows
}
/** What the picture's key says 1 symbol stands for. */
const keyOf = (g: RenderedGrid) => Number((g.labels ?? []).map(l => /^= (\d+) /.exec(l.text)?.[1]).find(Boolean))
/** Each bar's height on the chart, by its name. */
function drawnBars(g: RenderedGrid): Record<string, number> {
  const out: Record<string, number> = {}
  for (const m of g.background.matchAll(/data-bar="(\d+)" x="([\d.]+)" y="0" width="[\d.]+" height="([\d.]+)"/g)) {
    out[g.x.categories![Math.floor(Number(m[2]))]] = Number(m[3])
  }
  return out
}

describe('simple charts: the eight parts', () => {
  it('is under construction, and has the design\'s parts in order', () => {
    expect(we.underConstruction).toBeTruthy()
    expect(we.build(draws[0]).map(b => b.label)).toEqual(LABELS)
  })

  it('asks for nothing, some, then all: 0, 2 of 3, all, and a narrated example to start again', () => {
    const shares = we.build(draws[0]).map(shareAsked)
    expect(shares[0]).toBe(0)
    expect(shares[1]).toBeCloseTo(2 / 3)
    expect(shares.slice(2)).toEqual([1, 0, 1, 1, 1, 1])
    for (const label of ['Worked example', 'Worked example: bar charts']) for (const b of solves(label)) expect(b.explained).toBe(true)
  })

  it('leaves the last two with their chart and no help', () => {
    for (const label of ['On your own', 'In context']) {
      for (const b of solves(label)) {
        expect(unscaffolded(b)).toBe(true)
        expect(b.chart).toBeDefined()
        // Nothing on the chart works anything out: only its names, title and key.
        for (const l of b.chart!.labels ?? []) expect(l.text).toMatch(/^(Fri|Sat|Sun|Key:|= \d+ tickets|Students)$/)
        expect(b.chart!.background).not.toContain('data-square')
      }
    }
    for (const label of LABELS.slice(0, 6)) for (const b of part(label)) expect(unscaffolded(b), label).toBe(false)
  })

  it('opens the difference as Example 2, with its own picture', () => {
    for (const b of solves('Worked example: bar charts')) {
      expect(b.steps.map(s => s.opens !== undefined)).toEqual([false, false, true, false, false])
      const second = b.steps[2].opensFigure!
      const values = (g: RenderedGrid) => (g.labels ?? []).filter(l => l.dy === -4).map(l => l.text)
      // Example 1's picture stops at Tuesday's bar; Example 2's reads Thursday's, then Monday's.
      expect(values(b.figure!(0))).toEqual([])
      expect(values(b.figure!(2))).toHaveLength(1)
      expect(b.figure!(5)).toEqual(b.figure!(2))
      expect(values(second(2))).toEqual([])
      expect(values(second(3))).toHaveLength(1)
      expect(values(second(5))).toHaveLength(2)
    }
  })
})

describe('simple charts: the numbers', () => {
  const OPS: Record<string, (a: number, b: number) => number> = {
    '÷': (a, b) => a / b, '×': (a, b) => a * b, '−': (a, b) => a - b, '+': (a, b) => a + b,
  }
  it('works every sum it writes out correctly', () => {
    const problems: string[] = []
    let sums = 0
    for (const { b } of blocks) {
      for (const t of texts(b)) {
        for (const m of t.matchAll(/((?:£?\d+(?:\.\d+)? [÷×−+] )+£?\d+(?:\.\d+)?) = £?(\d+(?:\.\d+)?)/g)) {
          sums++
          const [first, ...rest] = m[1].replace(/£/g, '').split(' ')
          let v = Number(first)
          for (let k = 0; k < rest.length; k += 2) v = OPS[rest[k]](v, Number(rest[k + 1]))
          if (Math.abs(v - Number(m[2])) > 1e-9) problems.push(`"${m[0]}" in "${t}"`)
        }
        for (const m of t.matchAll(/\{1\/2\} of (\d+)(?: people, which)? (?:=|is) (\d+)/g)) {
          sums++
          if (Number(m[1]) / 2 !== Number(m[2])) problems.push(`"${m[0]}" in "${t}"`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(sums).toBeGreaterThanOrEqual(4 * 24)
  })

  it('answers what its own pictograms show', () => {
    for (const b of solves('Worked example')) {
      const g = b.figure!(0)
      expect(b.steps[2].line.endsWith(` = ${(drawnRows(g)[2] / 4) * keyOf(g)}`), b.steps[2].line).toBe(true)
      expect(drawnRows(g)[2] % 4).toBe(2)
    }
    for (const b of solves('Now finish one')) {
      const g = b.figure!(1)
      expect(typedAsk(b.steps[2]).answer).toBe((drawnRows(g)[1] / 4) * keyOf(g))
      expect(typedAsk(b.steps[1]).answer).toBe(keyOf(g) / 4)
      expect(drawnRows(g)[1] % 4).toBe(1)
    }
    for (const b of solves('Your turn: backwards')) {
      const cars = Number(/there were (\d+) cars/.exec(b.start)![1])
      const before = b.figure!(0)
      expect(drawnRows(before)[3]).toBe(0)
      expect((before.labels ?? []).map(l => l.text)).toContain('?')
      expect(b.figure!(1)).toEqual(before)
      const g = b.figure!(2)
      expect((drawnRows(g)[3] / 4) * keyOf(g)).toBe(cars)
      expect(typedAsk(b.steps[1]).answer).toBe(cars / keyOf(g))
    }
    for (const b of solves('In context')) {
      const tickets = (drawnRows(b.chart!).reduce((s, r) => s + r, 0) / 4) * keyOf(b.chart!)
      const price = Number(/cost £(\d+)/.exec(b.start)![1])
      expect(typedAsk(b.steps[0]).answer).toBe(tickets * price)
    }
  })

  it('answers what its own bar charts show', () => {
    for (const b of solves('Worked example: bar charts')) {
      const bars = drawnBars(b.figure!(0))
      expect(b.steps[1].line.endsWith(` = ${bars.Tue}`)).toBe(true)
      expect(b.steps[4].line).toBe(`${bars.Thu} − ${bars.Mon} = ${bars.Thu - bars.Mon}`)
    }
    for (const b of solves('Your turn: the missing bar')) {
      const total = Number(/had (\d+) visitors/.exec(b.start)![1])
      const bars = drawnBars(b.figure!(0))
      expect(Object.keys(bars)).toEqual(['Mon', 'Tue', 'Wed'])
      const known = bars.Mon + bars.Tue + bars.Wed
      expect(typedAsk(b.steps[0]).answer).toBe(known)
      expect(typedAsk(b.steps[1]).answer).toBe(total - known)
      expect(barHeight(drawAsk(b.steps[2]))).toBe(total - known)
      // The chart drawn on is the question's, with no bar and nothing worked out on it.
      expect(drawAsk(b.steps[2]).grid.background).toBe(b.figure!(0).background)
      expect(b.figure!(2)).toEqual(b.figure!(0))
      expect(drawnBars(b.figure!(3)).Thu).toBe(total - known)
    }
    for (const b of solves('On your own')) {
      const bars = drawnBars(b.chart!)
      expect(typedAsk(b.steps[0]).answer).toBe(bars.Walk - bars.Bus)
      expect(bars.Walk).toBeGreaterThan(bars.Bus)
    }
    for (const b of part('Spot the mistake')) {
      if (b.kind !== 'mistake') throw new Error('not a slip')
      const bars = drawnBars(b.chart!)
      const jo = Number(/^Wed = (\d+) cakes$/.exec(b.lines[1].line)![1])
      expect(jo * b.chart!.y.step).toBe(bars.Wed)
      expect(b.wrongAt).toBe(1)
      // "The bar goes up past 60, so 7 was too small" holds.
      const past = Number(/goes up past (\d+)/.exec(b.fix[2])![1])
      expect(past % (b.chart!.y.step * b.chart!.y.labelEvery!)).toBe(0)
      expect(jo).toBeLessThan(past)
      expect(bars.Wed).toBeGreaterThan(past)
    }
  })

  it('never has a square worth 1, or numbers every line of a scale', () => {
    let charts = 0
    for (const { b } of blocks) {
      const all = b.kind === 'solve' ? [b.chart, b.figure?.(0)] : b.kind === 'mistake' ? [b.chart] : []
      for (const g of all) {
        if (!g?.x.categories) continue
        charts++
        expect(g.y.step).toBeGreaterThan(1)
        expect(g.y.labelEvery).toBeGreaterThan(1)
        expect(CHART_SQUARES % g.y.labelEvery!).toBe(0)
      }
    }
    expect(charts).toBe(16)
  })

  it('shows whole people, books, cars and tickets on every row of a pictogram', () => {
    let rows = 0
    for (const { b } of blocks) {
      if (b.kind !== 'solve') continue
      const g = b.chart ?? b.figure?.(0)
      if (!g || g.x.categories) continue
      for (const r of drawnRows(g)) {
        rows++
        expect(Number.isInteger((r / 4) * keyOf(g)), `${b.label}: ${r} quarters of ${keyOf(g)}`).toBe(true)
      }
    }
    expect(rows).toBe(4 * (4 + 4 + 4 + 3))
  })

  it('never lets one number stand for two things in a part (lesson 6)', () => {
    const distinct = (where: string, values: number[]) =>
      expect(values.filter((v, k) => values.indexOf(v) !== k), `${where}: ${values.join(', ')}`).toEqual([])
    const { S1, S2, S3, S4, S5, S6, S7, S8 } = CHART_SETS
    for (const [key, w] of S1) distinct('1', [key, w, w * key, key / 2, w * key + key / 2])
    for (const [key, w] of S2) distinct('2', [key, w, w * key, key / 4, w * key + key / 4, key / 2, (w + 1) * key, w * key + 1])
    for (const [key, cars] of S3) distinct('3', [key, cars, cars / key, Math.floor(cars / key), key / 2, cars - key / 2])
    for (const [u, e, a, b, c] of S4) distinct('4', [u, e, u * e, a, b, c, a * u, b * u, c * u, (b - c) * u])
    for (const [u, e, k] of S5) distinct('5', [u, e, u * e, k, k * u])
    for (const [u, e, a, b, c, d] of S6) {
      const known = (a + b + c) * u
      distinct('6', [u, e, u * e, a, b, c, d, a + b + c, known, d * u, known + d * u])
    }
    for (const [u, e, w, b] of S7) distinct('7', [u, e, u * e, w, b, w - b, w * u, b * u, (w - b) * u, (w + b) * u])
    for (const [key, price, ...rows] of S8) {
      const symbols = rows.reduce((s, r) => s + r, 0) / 4
      distinct('8', [key, price, symbols, symbols * key, symbols * price, symbols * key * price])
    }
  })

  it('never names a wrong answer that is the right answer to another part', () => {
    const right: { k: number; v: number }[] = []
    const wrong: { k: number; v: number }[] = []
    for (const { k, b } of blocks) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps.filter(isTyped)) {
        right.push({ k, v: typedAsk(s).answer })
        for (const w of typedAsk(s).wrong ?? []) wrong.push({ k, v: w.value })
      }
    }
    expect(right).toHaveLength(4 * 7)
    const both = wrong.filter(w => right.some(r => r.k !== w.k && r.v === w.v)).map(w => `${w.v}, named in part ${w.k + 1}`)
    expect(both).toEqual([])
  })
})

describe('simple charts: the wrong answers', () => {
  it('names every slip on every number set: none of them comes to the right answer', () => {
    // A slip that gives the answer, or the same number as another slip, is left
    // out as the block is built. 25 cars at 10 a symbol lost one that way: "2
    // symbols and 5 left over, so 2.5" was marked right (review, 2026-12-24).
    const named = (label: string) => solves(label).map(b => b.steps.filter(isTyped).map(s => typedAsk(s).wrong!.length))
    const everySet = (...counts: number[]) => [counts, counts, counts, counts]
    expect(named('Now finish one')).toEqual(everySet(3, 4))
    expect(named('Your turn: backwards')).toEqual(everySet(3))
    expect(named('Your turn: the missing bar')).toEqual(everySet(2, 3))
    expect(named('On your own')).toEqual(everySet(4))
    expect(named('In context')).toEqual(everySet(6))
  })

  it('names the cars left over written after the point', () => {
    for (const b of solves('Your turn: backwards')) {
      const [key, cars] = [keyOf(b.figure!(0)), Number(/there were (\d+) cars/.exec(b.start)![1])]
      const slip = Number(`${Math.floor(cars / key)}.${cars % key}`)
      expect(reply(b.steps[1], slip)).toMatchObject({ right: false })
      expect(reply(b.steps[1], slip).why).toMatch(/cars left over after the point/)
    }
  })

  it('names the key ignored, and a part symbol counted as a whole one or as 1', () => {
    for (const b of solves('Now finish one')) {
      const g = b.figure!(0)
      const [key, symbols] = [keyOf(g), drawnRows(g)[1] / 4]
      const whole = Math.floor(symbols)
      expect(reply(b.steps[1], key).why).toMatch(/is what a whole symbol stands for/)
      expect(reply(b.steps[1], 1).why).toMatch(/^1 counts the part of a symbol as 1 book/)
      expect(reply(b.steps[2], symbols)).toMatchObject({ right: false, misconception: 'misread_the_scale' })
      expect(reply(b.steps[2], (whole + 1) * key).why).toMatch(/counts the part of a symbol as a whole one/)
      expect(reply(b.steps[2], whole * key + 1).why).toMatch(/counts the part of a symbol as 1 book/)
      expect(reply(b.steps[2], whole * key).misconception).toBe('stopped_at_an_intermediate')
    }
    for (const b of solves('In context')) {
      const [s, rows, key] = [b.steps[0], drawnRows(b.chart!), keyOf(b.chart!)]
      const price = Number(/cost £(\d+)/.exec(b.start)![1])
      const symbols = rows.reduce((t, r) => t + r, 0) / 4
      const whole = rows.reduce((t, r) => t + Math.floor(r / 4), 0)
      const partial = rows.filter(r => r % 4).length
      expect(partial).toBeGreaterThan(0)
      expect(reply(s, symbols * price)).toMatchObject({ right: false, misconception: 'misread_the_scale' })
      expect(reply(s, symbols)).toMatchObject({ right: false, misconception: 'misread_the_scale' })
      expect(reply(s, (whole + partial) * key * price).why).toMatch(/counts each part of a symbol as a whole one/)
      expect(reply(s, (whole * key + partial) * price).why).toMatch(/counts each part of a symbol as 1 ticket/)
      expect(reply(s, whole * key * price).why).toMatch(/leaves out the parts of a symbol/)
      expect(reply(s, symbols * key).misconception).toBe('stopped_at_an_intermediate')
    }
  })

  it('names squares counted as 1 each, and one bar given for the difference', () => {
    for (const b of solves('On your own')) {
      const { Walk, Bus } = drawnBars(b.chart!)
      const u = b.chart!.y.step
      expect(reply(b.steps[0], (Walk - Bus) / u)).toMatchObject({ right: false, misconception: 'misread_the_scale' })
      for (const v of [Walk, Bus, Walk + Bus]) {
        expect(reply(b.steps[0], v)).toMatchObject({ right: false, misconception: 'answered_a_different_quantity' })
      }
    }
    for (const b of solves('Your turn: the missing bar')) {
      const { Mon, Tue, Wed } = drawnBars(b.figure!(0))
      expect(reply(b.steps[0], (Mon + Tue + Wed) / b.figure!(0).y.step)).toMatchObject({ right: false, misconception: 'misread_the_scale' })
    }
  })

  it('names the total of the other bars given as the missing one', () => {
    for (const b of solves('Your turn: the missing bar')) {
      const { Mon, Tue, Wed } = drawnBars(b.figure!(0))
      const r = reply(b.steps[1], Mon + Tue + Wed)
      expect(r).toMatchObject({ right: false, misconception: 'stopped_at_an_intermediate' })
      expect(r.why).toMatch(/is the other 3 days together/)
    }
  })

  it('names a bar drawn at the height a wrong scale gives, on every chart, and both ways somewhere', () => {
    const ways = { one: 0, numbered: 0 }
    for (const b of solves('Your turn: the missing bar')) {
      const ask = drawAsk(b.steps[2])
      const { step: u, labelEvery: every } = ask.grid.y
      const v = barHeight(ask)
      const at = (y: number) => drawReply(ask, b.steps[2].move, [{ x: ask.grid.elements[0].x, y }])
      expect(at(v)).toEqual({ right: true, why: '', misconception: '', counted: true })
      expect(ask.wrong!.length).toBeGreaterThan(0)
      // v squares up, as if each were 1; or as many squares as v has numbered steps in it.
      if (v <= CHART_SQUARES) {
        ways.one++
        expect(at(v * u)).toMatchObject({ right: false, misconception: 'misread_the_scale', counted: true })
        expect(at(v * u).why).toMatch(/counts each square as 1 visitor/)
      }
      if (Number.isInteger(v / u / every!)) {
        ways.numbered++
        expect(at(v / every!)).toMatchObject({ right: false, misconception: 'misread_the_scale', counted: true })
        expect(at(v / every!).why).toContain(`counts each square as ${u * every!} visitors`)
      }
    }
    expect(ways.one).toBeGreaterThan(0)
    expect(ways.numbered).toBeGreaterThan(0)
  })

  it('opens every response with the wrong answer\'s own value (lesson 11)', () => {
    let read = 0
    for (const { b } of blocks) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps) {
        if (s.ask?.kind === 'choose') {
          for (const w of s.ask.wrong) {
            read++
            expect(w.why.startsWith(`${w.line.split(' = ')[1]} `), w.why).toBe(true)
          }
        } else if (s.ask) {
          const wrong = s.ask.kind === 'draw' ? s.ask.wrong! : typedAsk(s).wrong!
          for (const w of wrong) {
            read++
            const money = s.line.includes('£')
            expect(w.why.startsWith(`${money ? pounds(w.value) : fmt(w.value)} `), w.why).toBe(true)
          }
        }
      }
    }
    expect(read).toBeGreaterThan(4 * 20)
  })

  it('never gives the answer away in a response, or in the move an unnamed answer gets', () => {
    const problems: string[] = []
    for (const { b } of blocks) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps) {
        if (!s.ask || s.ask.kind === 'choose' || s.ask.kind === 'rule') continue
        const answer = s.ask.kind === 'draw' ? barHeight(s.ask) : typedAsk(s).answer
        const said = [s.move, ...(s.ask.wrong ?? []).map(w => w.why)]
        for (const t of said) if (mentions(t, answer)) problems.push(`${b.label}, ${answer}: "${t}"`)
      }
    }
    expect(problems).toEqual([])
  })

  it('writes numbers as symbols, and fractions as fractions', () => {
    const words = /\b(one|two|three|four|five|six|seven|eight|nine|ten|half|halves|quarters?|third)\b/i
    // "a whole one", "this one", "each one", "finish one": the pronoun, not the number.
    const pronoun = /\b(whole|this|each|finish) one\b/gi
    const problems = blocks.flatMap(({ b }) => texts(b)).filter(t => words.test(t.replace(pronoun, '')))
    expect(problems).toEqual([])
  })
})

describe('simple charts: on the page', () => {
  /** A block drawn as the page draws it. */
  const html = (b: WorkedBlock, state: Partial<BlockState> = {}) => renderToStaticMarkup(createElement(BlockStep, {
    block: b, state: { ...blankBlock(b), ...state }, n: 1, seed: 's', update: () => {}, onMove: () => {},
    prose: (t: string) => t, styles: {}, stepWord: 'step' as const,
  }))
  const svgs = (h: string) => h.match(/<svg /g)?.length ?? 0

  it('draws the question\'s chart on its own parts and on Jo\'s', () => {
    for (const label of ['On your own', 'In context', 'Spot the mistake']) for (const b of part(label)) expect(svgs(html(b)), label).toBe(1)
  })

  it('gives Example 2 its own picture once it opens', () => {
    const [b] = solves('Worked example: bar charts')
    expect([0, 2, 3, 5].map(at => svgs(html(b, { at })))).toEqual([1, 1, 2, 2])
  })

  it('draws the bar on the chart in place of the picture, never beside it', () => {
    const [b] = solves('Your turn: the missing bar')
    const typing = html(b, { at: 1 })
    expect(svgs(typing)).toBe(1)
    expect(typing).not.toContain('Tap a column')
    const drawing = html(b, { at: 2 })
    expect(svgs(drawing)).toBe(1)
    expect(drawing).toContain('Tap a column')
    expect(drawing).toContain('No bar drawn yet')
    expect(drawing).toContain('>Check<')
    expect(drawing).not.toContain('<input')
    expect(svgs(html(b, { at: 3 }))).toBe(1)
  })

  it('draws the student\'s bar as wide as the chart\'s own, and does not read the scale out', () => {
    const [b] = solves('Your turn: the missing bar')
    const ask = drawAsk(b.steps[2])
    const drawn = html(b, { at: 2, drawn: [{ x: ask.grid.elements[0].x, y: ask.grid.y.step }] })
    // 0.7 of a 28-unit column.
    const bar = /<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="[\d.]+" fill="[^"]+" fill-opacity="0.45"/.exec(drawn)
    expect(Number(bar?.[1])).toBeCloseTo(0.7 * 28)
    expect(drawn).toContain('Bar drawn')
    expect(drawn).not.toContain('Height')
  })

  it('offers to show the bar after 2 wrong tries, not before', () => {
    const [b] = solves('Your turn: the missing bar')
    expect(html(b, { at: 2, misses: 1 })).not.toContain('Show me')
    expect(html(b, { at: 2, misses: 2 })).toContain('Show me')
  })

  it('says what each chart shows to a screen reader', () => {
    const [b] = solves('In context')
    expect(html(b)).toMatch(/<svg [^>]*aria-label="Pictogram\. Key: 1 symbol is \d+ tickets\. Fri: /)
  })
})
