import { describe, it, expect } from 'vitest'
import {
  inverseProportionInvestigation as inv, S1, S2, S3, JO, S4, MOST_WORKERS, FEWEST_WORKERS, num,
  shareFigure, givenFigure, deadlineDomain, graphFigure, shapeShown, graphAxis, ALONG,
} from '../../data/investigations/inverseProportion'
import { allDraws, controlValues, concludeGate, markTyped } from './investigation'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { GridLabel, RenderedGrid } from '../questions/gridDraw'
import type { Block, Stage } from '../../data/investigations/types'

/**
 * Inverse proportion. Sections 1 and 2 draw the job as squares, a row per
 * worker; section 3 is a table and a mistake; section 4 a graph of y = k ÷ x.
 * Every number the page states is checked against the arithmetic it claims, on
 * every scenario, and so is every rule the page states about them.
 */

/** Each section's stage, once per scenario. */
function stages(section: number): Stage[] {
  const seen = new Set<string>()
  return allDraws(inv.parameters)
    .map(p => inv.build(p)[section])
    .filter(s => (seen.has(s.ask) ? false : (seen.add(s.ask), true)))
}

const choice = (s: Stage) => {
  const on = s.predict!.on
  if (on.kind !== 'choice') throw new Error('expected a choice')
  return on
}

/** The numbers a string states, in order: "4.5 days" → 4.5. "…" ends a number that runs on. */
const numbers = (s: string) => [...s.matchAll(/(\d+(?:\.\d+)?)/g)].map(m => Number(m[1]))

/** Every rectangle the figure draws: x, y, width, height, and its attributes. */
function rects(g: RenderedGrid) {
  return [...g.background.matchAll(/<rect x="([\d.]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" ([^>]*)>/g)]
    .map(m => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4], attrs: m[5] }))
}
const light = (g: RenderedGrid) => rects(g).filter(r => r.attrs.includes('fill-opacity="0.14"'))
const dashed = (g: RenderedGrid) => rects(g).filter(r => r.attrs.includes('stroke-dasharray'))

/**
 * The shaded squares, where each starts and where it ends: a carried square's
 * <animate> on x and y gives its start; its own attributes are where it ends
 * (and all that a figure with no motion shows). `at`: when it turns up.
 */
function pieces(g: RenderedGrid) {
  const re = /<rect x="([\d.]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" ([^>]*?)(?:\/>|>(.*?)<\/rect>)/g
  return [...g.background.matchAll(re)]
    .filter(m => m[5].includes('fill-opacity="0.5"'))
    .map(m => {
      const anim = m[6] ?? ''
      const from = (attr: string) => {
        const a = anim.match(new RegExp(`attributeName="${attr}"[^>]*values="([^"]+)"[^>]*keyTimes="([^"]+)"`))
        return a ? { v: +a[1].split(';')[0], ends: a } : null
      }
      const x = from('x')
      const y = from('y')
      const run = anim.match(/attributeName="x" dur="([\d.]+)s"[^>]*keyTimes="([^"]+)"/)
      const keys = run ? run[2].split(';').map(Number) : []
      const op = anim.match(/attributeName="opacity" dur="([\d.]+)s"[^>]*keyTimes="([^"]+)"/)
      return {
        x0: x ? x.v : +m[1], y0: y ? y.v : +m[2], x1: +m[1], y1: +m[2], w: +m[3], h: +m[4],
        moved: !!x,
        /** When it starts to move: the keyframe before its last. */
        go: run ? +run[1] * keys[keys.length - 2] : null,
        stops: run ? +run[1] : null,
        at: op ? +op[1] * +op[2].split(';')[1] : 0,
      }
    })
}

/** Rows of pieces by their bottom edge, each row's pieces in order along it: [y, [x, w][]][]. */
function rowsAt(ps: { x: number; y: number; w: number }[]): [number, [number, number][]][] {
  const by = new Map<number, [number, number][]>()
  for (const p of ps) {
    const key = +p.y.toFixed(3)
    by.set(key, [...(by.get(key) ?? []), [p.x, p.w]])
  }
  return [...by.entries()].sort((a, b) => b[0] - a[0]).map(([y, r]) => [y, r.sort((a, b) => a[0] - b[0])])
}

/** A row that runs from 0 with no gaps and no overlaps, and how long it is; null if it does not. */
function solid(row: [number, number][]): number | null {
  let at = 0
  for (const [x, w] of row) {
    if (Math.abs(x - at) > 1e-3) return null
    at = x + w
  }
  return at
}

function extent(l: GridLabel, step: number): [number, number] {
  const half = (labelHalfWidth(l.text) * step) / CELL
  const dx = ((l.dx ?? 0) * step) / CELL
  return [l.x + dx - half, l.x + dx + half]
}

/** Labels that share a line and run into each other, or hang off the figure. */
function labelProblems(g: RenderedGrid): string[] {
  // A turned label runs up the side, so it shares no line with the rest.
  const ls = (g.labels ?? []).filter(l => !l.turn)
  const out: string[] = []
  const pad = (16 * g.x.step) / CELL
  for (const l of ls) {
    const [a, b] = extent(l, g.x.step)
    if (a < g.x.min - (40 * g.x.step) / CELL || b > g.x.max + pad) out.push(`"${l.text}" runs off the figure`)
  }
  for (let i = 0; i < ls.length; i++) {
    for (let j = i + 1; j < ls.length; j++) {
      const [a, b] = [ls[i], ls[j]]
      if (a.y !== b.y || (a.dy ?? 0) !== (b.dy ?? 0)) continue
      const [a0, a1] = extent(a, g.x.step)
      const [b0, b1] = extent(b, g.x.step)
      if (a0 < b1 && b0 < a1) out.push(`"${a.text}" overlaps "${b.text}"`)
    }
  }
  return out
}

/**
 * Section 3's answers and traps: the days for the school and the classrooms in
 * the same days, then each answered as the other kind, then the classrooms
 * answered in schools.
 */
const s3Values = (n: number, t: number, c: number, b: number) =>
  [(n * t) / b, (c * b) / n, (t * b) / n, (c * n) / b, b / n]

describe('the scenarios', () => {
  it('never gives an answer, or a trap, equal to a number in its own question (lesson 6)', () => {
    for (const [n, d, m] of S1) {
      const k = n * d
      for (const v of [k / m, (d * m) / n, m < n ? d + n - m : d - (m - n)]) {
        expect([n, d, m], `S1 ${[n, d, m]}: ${v}`).not.toContain(v)
      }
    }
    for (const [n, d, T] of S2) {
      const k = n * d
      for (const v of [Math.ceil(k / T), Math.floor(k / T)]) expect([n, d, T], `S2 ${[n, d, T]}: ${v}`).not.toContain(v)
    }
    for (const [n, t, c, b] of S3) {
      for (const v of s3Values(n, t, c, b)) expect([n, t, c, b], `S3 ${[n, t, c, b]}: ${v}`).not.toContain(v)
    }
    for (const [p, h, q] of JO) {
      for (const v of [(p * h) / q, (q * h) / p]) expect([p, h, q], `JO ${[p, h, q]}: ${v}`).not.toContain(v)
    }
  })

  it('keeps every answer the predictions name to two places, so none is shown rounded', () => {
    const stops = (x: number) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9
    for (const [n, d, m] of S1) expect(stops((n * d) / m) && stops((d * m) / n), `S1 ${[n, d, m]}`).toBe(true)
    for (const [n, t, c, b] of S3) expect(s3Values(n, t, c, b).every(stops), `S3 ${[n, t, c, b]}`).toBe(true)
  })

  it('starts every wall with more workers than the box’s fewest, so fewer can be tried', () => {
    for (const [n] of S1) expect(n).toBeGreaterThan(FEWEST_WORKERS)
  })

  it('never sets a wall section 1’s check can draw, so the check is not the question just answered', () => {
    // 7fcbc0e9: workers from [2, 3, 4, 6], days = 12m ÷ workers for m = 2 to 5.
    const W = [2, 3, 4, 6]
    const can = (n: number, d: number, m: number) =>
      W.includes(n) && W.includes(m) && n !== m && [2, 3, 4, 5].some(k => 12 * k === n * d)
    for (const [n, d, m] of S1) expect(can(n, d, m), `${[n, d, m]}`).toBe(false)
    expect(can(4, 6, 3)).toBe(true)
  })

  it('never sets a job or a curve sections 2 and 4’s checks draw, so no row of the table holds a check’s answer (review, 2026-12-24)', () => {
    // 10d8d4b8: workers [8,4,9,6,6,5] × days [10,14,4,10,15,13]. With job 36 and a
    // deadline of 7 tried, the table had the row for "9 workers, 4 days, built in 7 days".
    const jobs = [80, 56, 36, 60, 90, 65]
    for (const [n, d, T] of S2) expect(jobs, `S2 ${[n, d, T]}`).not.toContain(n * d)
    // d4fac2d4: x × y for its 16 curves. With x = 6 tried at k = 24, the table had y at x = 6.
    const curves = [24, 36, 48, 60, 30, 42, 60, 24, 60, 24, 36, 60, 60, 20, 30, 48]
    for (const k of S4) expect(curves, `S4 ${k}`).not.toContain(k)
  })

  it('wants fewer workers in two of section 1’s walls and more in two', () => {
    expect(S1.filter(([n, , m]) => m < n)).toHaveLength(2)
    expect(S1.filter(([n, , m]) => m > n)).toHaveLength(2)
  })

  it('makes section 2’s workers a decimal under .5, where rounding as usual rounds down', () => {
    for (const [n, d, T] of S2) {
      const x = (n * d) / T
      const frac = x - Math.floor(x)
      expect(frac, `S2 ${[n, d, T]}`).toBeGreaterThan(0)
      expect(frac, `S2 ${[n, d, T]}`).toBeLessThan(0.5)
    }
  })

  it('gives sections 1 and 2 different walls on every draw', () => {
    for (const p of allDraws(inv.parameters)) {
      const [one, two] = inv.build(p)
      expect(numbers(one.predict!.explain[0]).at(-1), JSON.stringify(p))
        .not.toBe(numbers(two.predict!.explain[0]).at(-1))
    }
  })
})

describe('section 1: more workers, less time', () => {
  it('names the answer and both traps in its options, and works the answer out in its working', () => {
    for (const s of stages(0)) {
      const [n, d, m] = numbers(s.ask)
      const k = n * d
      const on = choice(s)
      expect(numbers(on.options[0])[0]).toBeCloseTo(k / m, 9)
      expect(numbers(on.options[1])[0]).toBeCloseTo((d * m) / n, 9)
      expect(numbers(on.options[2])[0]).toBe(m < n ? d + n - m : d - (m - n))
      expect(s.predict!.explain.join(' ')).toContain(`${n} × ${d} = ${k}`)
      expect(s.predict!.explain.join(' ')).toContain(`${k} ÷ ${m} = ${num(k / m)}`)
    }
  })

  it('opens every wrong response with the answer it is about (lesson 11)', () => {
    for (const s of stages(0)) {
      const on = choice(s)
      on.options.forEach((o, i) => {
        if (i !== on.correct) expect(on.wrong[i].startsWith(o), `"${on.wrong[i]}"`).toBe(true)
      })
    }
  })

  it('shares the same squares among every number of workers the box allows', () => {
    const problems: string[] = []
    for (const [n, d, m] of S1) {
      const k = n * d
      const s = 66 / (k / FEWEST_WORKERS)
      for (let v = FEWEST_WORKERS; v <= MOST_WORKERS; v++) {
        const g = shareFigure(n, d, v, s)
        const ps = pieces(g)
        const where = `${[n, d, m]} with ${v}`
        // Before: n rows of d. After: v rows of k ÷ v. The same pieces, so the same job.
        const before = rowsAt(ps.map(p => ({ x: p.x0, y: p.y0, w: p.w })))
        const after = rowsAt(ps.map(p => ({ x: p.x1, y: p.y1, w: p.w })))
        if (before.length !== n || before.some(([, r]) => Math.abs((solid(r) ?? -1) - d * s) > 1e-3)) {
          problems.push(`${where}: does not start as ${n} rows of ${d}`)
        }
        if (after.length !== v || after.some(([, r]) => Math.abs((solid(r) ?? -1) - (k / v) * s) > 1e-3)) {
          problems.push(`${where}: does not end as ${v} rows of ${num(k / v)}`)
        }
        const squares = ps.reduce((t, p) => t + p.w / s, 0)
        if (Math.abs(squares - k) > 1e-3) problems.push(`${where}: ${squares} squares, not ${k}`)
        if (ps.some(p => p.x1 + p.w > 66 + 1e-3)) problems.push(`${where}: a row runs past the figure`)
        // Each piece carried is one square, or part of one, from where it started.
        for (const p of ps.filter(q => q.moved)) {
          const first = Math.floor(p.x0 / s + 1e-3)
          if (p.x0 + p.w > (first + 1) * s + 1e-3) problems.push(`${where}: a carried piece spans two squares`)
        }
        if (v === n && ps.some(p => p.moved)) problems.push(`${where}: squares move when the workers do not change`)
        // The words for the result wait for the last square to land.
        const head = g.labels!.find(l => l.text.startsWith(`${v} worker`))!
        const lands = Math.max(0, ...ps.map(p => p.stops ?? 0))
        if ((head.appear ?? 0) < lands - 1e-6) problems.push(`${where}: the result shows before the squares land`)
        // What the picture counts: workers down the side of the rows, days under them.
        const side = g.labels!.filter(l => l.turn)
        if (side.length !== 1 || side[0].text !== 'workers') problems.push(`${where}: no "workers" down the side`)
        if (!g.labels!.some(l => l.text === ALONG)) problems.push(`${where}: no "${ALONG}" under the rows`)
        // The job as it was first done, dashed: n rows of d.
        const out = dashed(g)
        if (out.length !== 1 || Math.abs(out[0].w - d * s) > 1e-6 || Math.abs(out[0].h - n * s) > 1e-6) {
          problems.push(`${where}: no dashed ${n} × ${d} outline`)
        }
        problems.push(...labelProblems(g).map(x => `${where}: ${x}`))
      }
      for (const counted of [false, true]) {
        const g = givenFigure(n, d, s, counted)
        problems.push(...labelProblems(g).map(x => `${[n, d]} given: ${x}`))
        expect(light(g)).toHaveLength(n)
      }
    }
    expect(problems).toEqual([])
  })

  it('carries the same squares: from the old rows to the new, or from the rows that go to the rest', () => {
    // Review 2026-12-11: every row shrank away and new ones grew, so the
    // squares seemed taken away and drawn again. Now the squares themselves
    // move, a source row at a time, and nothing grows or shrinks.
    for (const [n, d] of S1) {
      const s = 66 / (n * d / FEWEST_WORKERS)
      for (let v = FEWEST_WORKERS; v <= MOST_WORKERS; v++) {
        if (v === n) continue
        const g = shareFigure(n, d, v, s)
        expect(g.background).not.toMatch(/attributeName="width"/)
        const ps = pieces(g)
        const ys = [...new Set(ps.map(p => +p.y0.toFixed(3)))].sort((a, b) => b - a)
        const row = (y: number) => ys.findIndex(t => Math.abs(t - y) < 1e-3)
        const tops = [...new Set(ps.map(p => +p.y1.toFixed(3)))].sort((a, b) => b - a)
        const rowAfter = (y: number) => tops.findIndex(t => Math.abs(t - y) < 1e-3)
        const moved = ps.filter(p => p.moved)
        expect(moved.length, `${[n, d]} with ${v}`).toBeGreaterThan(0)
        for (const p of moved) {
          if (v > n) expect(rowAfter(p.y1), `${[n, d]} with ${v}`).toBeGreaterThanOrEqual(n)
          else {
            expect(row(p.y0), `${[n, d]} with ${v}`).toBeGreaterThanOrEqual(v)
            expect(rowAfter(p.y1), `${[n, d]} with ${v}`).toBeLessThan(v)
          }
        }
        // One start time for each row the squares come from, in order down the page.
        const sources = new Set(moved.map(p => row(p.y0)))
        const goes = [...new Set(moved.map(p => +p.go!.toFixed(3)))]
        expect(goes.length, `${[n, d]} with ${v}`).toBe(sources.size)
        for (const a of moved) {
          for (const b of moved) {
            if (row(a.y0) < row(b.y0)) expect(a.go!, `${[n, d]} with ${v}`).toBeLessThan(b.go!)
          }
        }
      }
    }
  })

  it('names part-squares in the caption when the job does not share out into whole days', () => {
    for (const s of stages(0)) {
      const [n, d] = numbers(s.ask)
      for (let v = FEWEST_WORKERS; v <= MOST_WORKERS; v++) {
        const caption = s.control!.stepCaptions!([v], 0)[2]
        expect(caption.includes('part of a day'), `${[n, d]} with ${v}: ${caption}`).toBe(!Number.isInteger(n * d / v))
      }
    }
  })

  it('tabulates the same product on every row', () => {
    for (const s of stages(0)) {
      const [n, d] = numbers(s.ask)
      for (const v of controlValues(s.control!)) {
        expect(s.control!.row!(v)[2].endsWith(`= ${n * d}`)).toBe(true)
      }
    }
  })

  it('opens the rule only once there are more workers AND fewer', () => {
    for (const s of stages(0)) {
      const [n] = numbers(s.ask)
      expect(concludeGate(s, [n + 1, n + 2])).toBeTruthy()
      expect(concludeGate(s, [n - 1])).toBeTruthy()
      expect(concludeGate(s, [n - 1, n + 1])).toBeNull()
    }
  })

  it('says only what is true of every wall: multiplying by the workers is longer than one worker alone', () => {
    for (const [, , m] of S1) expect(m).toBeGreaterThanOrEqual(2)
  })
})

describe('section 2: workers for a deadline', () => {
  it('rounds up in the answer, and down in the trap', () => {
    for (const s of stages(1)) {
      const [n, d, T] = numbers(s.ask)
      const k = n * d
      const on = choice(s)
      expect(numbers(on.options[0])[0]).toBe(Math.ceil(k / T))
      expect(numbers(on.options[1])[0]).toBe(Math.floor(k / T))
      on.options.forEach((o, i) => {
        if (i !== on.correct) expect(on.wrong[i].startsWith(o.replace(/ workers$/, '')), `"${on.wrong[i]}"`).toBe(true)
      })
    }
  })

  it('stacks a row to the deadline for each worker, the leftover in one row more, at every deadline the box allows', () => {
    // Review 2026-12-11: built DOWN the page, a worker at a time, so the
    // workers are what is counted and the short last row is the worker more.
    // It stops there: no squares carried, so none cut into parts.
    const problems: string[] = []
    for (const [n, d, T0] of S2) {
      const k = n * d
      const dom = deadlineDomain(k)
      const stage = stages(1).find(s => s.ask.includes(`${n} workers ${d} days`))!
      expect(stage.control!.domain).toEqual(dom)
      for (let T = dom.min; T <= dom.max; T++) {
        const g = stage.control!.render!([T], 0)
        const where = `${[n, d, T0]} at ${T} days`
        const up = Math.ceil(k / T - 1e-9)
        const down = Math.floor(k / T + 1e-9)
        if (up > MOST_WORKERS || up < 3) problems.push(`${where}: ${up} workers`)
        // The deadline, as a dashed line at T days.
        const guide = g.background.match(/<line x1="([\d.]+)"[^>]*stroke-dasharray/)
        if (!guide) { problems.push(`${where}: no deadline`); continue }
        const at = +guide[1]
        const s = at / T
        const ps = pieces(g)
        // Before: down rows to the deadline, and what is left in one row more.
        const before = rowsAt(ps.map(p => ({ x: p.x0, y: p.y0, w: p.w })))
        const lengths = before.map(([, r]) => solid(r))
        const want = [...Array.from({ length: down }, () => T), ...(up > down ? [k - down * T] : [])]
        if (lengths.length !== want.length || lengths.some((x, j) => x === null || Math.abs(x - want[j] * s) > 1e-3)) {
          problems.push(`${where}: starts as rows of ${lengths.map(x => x === null ? 'gaps' : num(x / s))}, not ${want}`)
        }
        // A row at a time, from the top.
        const turnsUp = before.map(([y]) => Math.min(...ps.filter(p => Math.abs(p.y0 - y) < 1e-3).map(p => p.at)))
        if (turnsUp.some((t, j) => j > 0 && t <= turnsUp[j - 1])) problems.push(`${where}: the rows do not stack in order`)
        if (before.length !== up) problems.push(`${where}: ${before.length} rows, not ${up}`)
        if (ps.some(p => p.moved)) problems.push(`${where}: squares move`)
        if (ps.some(p => p.x0 + p.w > at + 1e-3)) problems.push(`${where}: a row runs past the deadline`)
        // Whole squares only: every row's dividers fall on whole days.
        if (lengths.some(x => x !== null && Math.abs(x / s - Math.round(x / s)) > 1e-3)) problems.push(`${where}: a part-square`)
        // The words name the leftover and the worker it takes.
        const words = (g.labels ?? []).map(l => l.text)
        if (up > down && !words.some(w => w.startsWith(`${k - down * T} left over`) && w.endsWith(`${up} in all`))) {
          problems.push(`${where}: no "${k - down * T} left over … ${up} in all"`)
        }
        if (ps.some(p => p.x1 + p.w > 66 + 1e-3 || p.x0 + p.w > 66 + 1e-3)) problems.push(`${where}: a row runs past the figure`)
        if (Math.abs(ps.reduce((t, p) => t + p.w / s, 0) - k) > 1e-3) problems.push(`${where}: not ${k} squares`)
        problems.push(...labelProblems(g).map(x => `${where}: ${x}`))
      }
    }
    expect(problems).toEqual([])
  })

  it('has a deadline below .5 in every domain, so the rule can always open', () => {
    for (const [n, d] of S2) {
      const k = n * d
      const dom = deadlineDomain(k)
      const ts = Array.from({ length: dom.max - dom.min + 1 }, (_, j) => dom.min + j)
      expect(ts.some(t => k / t % 1 > 0 && k / t % 1 < 0.5), `${k}`).toBe(true)
      expect(ts.some(t => Number.isInteger(k / t)), `${k}`).toBe(true)
    }
  })

  it('will not open the rule on deadlines that only ever round up as usual', () => {
    const s = stages(1)[0]
    const [n, d] = numbers(s.ask)
    const k = n * d
    const dom = deadlineDomain(k)
    const usual = Array.from({ length: dom.max - dom.min + 1 }, (_, j) => dom.min + j)
      .filter(t => k / t % 1 >= 0.5 || Number.isInteger(k / t))
    expect(concludeGate(s, usual)).toBeTruthy()
  })

  it('says only what is true of every wall: the days ÷ the job is under 1', () => {
    for (const [n, d] of S2) expect(deadlineDomain(n * d).max).toBeLessThan(n * d)
  })
})

describe('section 3: direct or inverse', () => {
  /** The scenario a section 3 stage was built from, read back off the page. */
  const scenario = (s: Stage) => {
    const [n, t, c] = numbers(s.ask)
    const [b] = numbers(s.predict!.prompt)
    return { n, t, c, b }
  }
  const typed = (s: Stage) => {
    const on = s.predict!.on
    if (on.kind !== 'numbers') throw new Error('expected typed answers')
    return on.parts
  }

  it('asks the same painters two questions, typed, and marks the days and the classrooms', () => {
    for (const s of stages(2)) {
      const { n, t, c, b } = scenario(s)
      expect(new Set([n, t, c, b]).size, s.ask).toBe(4)
      const [days, rooms] = typed(s)
      expect(days.answer).toBe((n * t) / b)
      expect(rooms.answer).toBe((c * b) / n)
      expect(Number.isInteger(rooms.answer)).toBe(true)
      expect(days.label).toContain(`${b} painters`)
      expect(rooms.label).toContain(`in ${t} days`)
      expect(markTyped(typed(s), [num(days.answer), num(rooms.answer)])?.right).toBe(true)
    }
  })

  it('answers each box under itself, a trap as itself, opening with its value', () => {
    for (const s of stages(2)) {
      const { n, t, c, b } = scenario(s)
      const [days, rooms] = typed(s)
      const [, , daysDirect, roomsInverse, schools] = s3Values(n, t, c, b)
      const parts = typed(s)
      const say = (a: string, z: string) => markTyped(parts, [a, z])!
      const one = say(num(daysDirect), num(rooms.answer))
      expect(one.right).toBe(false)
      expect(one.parts.map(x => x.right)).toEqual([false, true])
      expect(one.parts[0].text.startsWith(`${num(daysDirect)} days`), one.parts[0].text).toBe(true)
      expect(one.parts[0].text).toContain(b > n ? 'more painters finish it sooner' : 'fewer painters take longer')
      expect(one.parts[1].text).toBe(rooms.right)
      const two = say(num(days.answer), num(roomsInverse))
      expect(two.parts.map(x => x.right)).toEqual([true, false])
      expect(two.parts[0].text).toBe(days.right)
      expect(two.parts[1].text.startsWith(`${num(roomsInverse)} classrooms is`)).toBe(true)
      expect(two.parts[1].text).toContain(b > n ? 'more painters paint more' : 'fewer painters paint fewer')
      // Nothing changed: the numbers from the question, typed back.
      expect(say(String(t), String(c)).parts.map(x => x.text.split(' is ')[0])).toEqual([`${t} days`, `${c} classrooms`])
      // Schools, not classrooms (review 2026-12-12): b painters do b ÷ n of the school in t days.
      const sch = say(num(days.answer), num(schools)).parts[1].text
      expect(sch.startsWith(`${num(schools)} is how much of the school`), sch).toBe(true)
      expect(sch).toContain(`has ${c} of them`)
      expect(sch).not.toContain(String(rooms.answer))
      // Anything else opens with what was typed.
      expect(say('0.7', num(rooms.answer)).parts[0].text.startsWith('0.7 days is not it')).toBe(true)
      // All right: each box says so.
      expect(say(num(days.answer), num(rooms.answer)).parts.map(x => x.text)).toEqual([days.right, rooms.right])
    }
  })

  it('waits for both boxes, and reads commas and spaces as a person means them', () => {
    const parts = typed(stages(2)[0])
    expect(markTyped(parts, ['', ''])).toBeNull()
    // A box of spaces is empty, not 0.
    expect(markTyped(parts, ['   ', num(parts[1].answer)])).toBeNull()
    expect(markTyped(parts, ['1,000', num(parts[1].answer)])?.parts[0].text).toMatch(/^1,000 days/)
    expect(markTyped(parts, [num(parts[0].answer), 'ten'])).toBeNull()
    expect(markTyped(parts, [` ${num(parts[0].answer)} `, num(parts[1].answer)])?.right).toBe(true)
  })

  it('says what it is for before it asks: telling the two kinds apart', () => {
    for (const s of stages(2)) expect(s.intro).toMatch(/telling the two kinds of proportion apart/)
  })

  it('sums up the table in the student\'s own rows once they have doubled the painters', () => {
    for (const s of stages(2)) {
      const { n, t, c } = scenario(s)
      const found = s.control!.found!
      const said = found([3, 7, 6])
      expect(said.startsWith('From 3 painters to 6, twice as many,'), said).toBe(true)
      expect(said).toContain(`went from ${num((n * t) / 3)} to ${num((n * t) / 6)}`)
      expect(said).toContain(`went from ${num((c * 3) / n)} to ${num((c * 6) / n)}`)
      expect(said).toContain(`Painters × days stayed at ${n * t}`)
      expect(said).toContain(`Classrooms ÷ painters stayed at ${num(c / n)}`)
      // Shown only once the doubling is in.
      expect(concludeGate(s, [3, 7])).toBeTruthy()
      expect(concludeGate(s, [3, 7, 6])).toBeNull()
    }
  })

  it('wants two with more painters and two with fewer, and never twice or half (the table is for that)', () => {
    expect(S3.filter(([n, , , b]) => b > n)).toHaveLength(2)
    expect(S3.filter(([n, , , b]) => b < n)).toHaveLength(2)
    for (const [n, , , b] of S3) expect(b === 2 * n || n === 2 * b, `${n} → ${b}`).toBe(false)
  })

  it('keeps painters × days, and classrooms ÷ painters, the same on every row', () => {
    for (const s of stages(2)) {
      const { n, t, c } = scenario(s)
      for (const v of controlValues(s.control!)) {
        const [, days, product, rooms, ratio] = s.control!.row!(v)
        expect(product, `${n} painters, ${v}`).toBe(String(n * t))
        expect(ratio).toBe(num(c / n))
        expect(numbers(days)[0] * v).toBeCloseTo(n * t, 1)
        expect(numbers(rooms)[0]).toBeCloseTo((c * v) / n, 1)
      }
    }
  })

  it('wants a doubled number of painters before the rule opens', () => {
    const s = stages(2)[0]
    expect(concludeGate(s, [3, 5, 7])).toBeTruthy()
    expect(concludeGate(s, [3, 6])).toBeNull()
  })

  it('puts Jo’s slip on the line that divides, and every later line follows from it', () => {
    for (const s of stages(2)) {
      const jo = s.blocks!.find((b): b is Extract<Block, { kind: 'mistake' }> => b.kind === 'mistake')!
      const [p, h, q] = numbers(jo.start)
      expect(jo.lines[jo.wrongAt].line).toContain(`${h} ÷ ${p}`)
      // The line after the slip is right, given the slip.
      expect(numbers(jo.lines[2].line).at(-1)).toBeCloseTo((q * h) / p, 2)
      // And the fix gets the real answer.
      expect(jo.fix.join(' ')).toContain(`= ${num((p * h) / q)} hours`)
      expect(jo.notHere[jo.wrongAt]).toBe('')
      expect(jo.reason.wrong[jo.reason.correct]).toBe('')
    }
  })
})

describe('section 4: the graph', () => {
  const stageFor = (k: number) => stages(3).find(st => st.ask.includes(`y = ${k / 2}.`))!

  it('asks as the paper does, with no "Higher only" in the question (the shell says that on its own line)', () => {
    for (const k of S4) {
      const s = stageFor(k)
      expect(s.ask).toBe(`y is inversely proportional to x. When x = 2, y = ${k / 2}. Sketch the graph of y against x.`)
      expect(s.higher).toBe(true)
    }
  })

  it('draws every try as a rectangle from (0, 0) with area k, its corner on the curve, inside the axes', () => {
    const problems: string[] = []
    for (const k of S4) {
      for (const v of controlValues(stageFor(k).control!)) {
        const g = graphFigure(k, [v], 0)
        const r = g.background.match(/data-rect="live" x="0" y="0" width="([\d.]+)" height="([\d.]+)"/)
        if (!r) { problems.push(`${k} at ${v}: no rectangle`); continue }
        // Heights are written to 4 places, so a wide rectangle can be out by width × 0.00005.
        if (Math.abs(+r[1] * +r[2] - k) > +r[1] * 5e-5 + 1e-9) problems.push(`${k} at ${v}: ${r[1]} × ${r[2]} is not ${k}`)
        if (+r[2] > g.y.max + 1e-9 || +r[1] > g.x.max + 1e-9) problems.push(`${k} at ${v}: off the axes`)
        const dot = g.background.match(/data-dot="live" cx="([\d.]+)" cy="([\d.]+)"/)
        if (!dot || Math.abs(+dot[1] - +r[1]) > 1e-3 || Math.abs(+dot[2] - +r[2]) > 1e-3) {
          problems.push(`${k} at ${v}: the corner is not the point`)
        }
        problems.push(...labelProblems(g).map(x => `${k} at ${v}: ${x}`))
      }
    }
    expect(problems).toEqual([])
  })

  it('runs both axes 0 to k, so the corner reaches the top at x = 1 and one step up at x = k', () => {
    for (const k of S4) {
      const s = stageFor(k)
      expect(s.axes).toEqual({ x: graphAxis(k, 'x'), y: graphAxis(k, 'y') })
      expect(s.control!.domain).toMatchObject({ min: 1, max: k })
      expect(graphAxis(k, 'y').max).toBe(k / 1)
    }
  })

  it('reshapes the live rectangle along the curve, keeping its area at every step', () => {
    const k = S4[1]
    const g = graphFigure(k, [2, 6], 1, 0)
    const vals = (attr: string) => {
      const m = g.background.match(new RegExp(`attributeName="${attr}"[^>]*values="([^"]+)"`))
      return m ? m[1].split(';').map(Number) : []
    }
    const w = vals('width')
    const h = vals('height')
    expect(w.length).toBeGreaterThan(10)
    expect(w.length).toBe(h.length)
    expect(w[0]).toBeCloseTo(2, 3)
    expect(w[w.length - 1]).toBeCloseTo(6, 3)
    w.forEach((x, j) => expect(x * h[j]).toBeCloseTo(k, 1))
  })

  it('outlines only the try shown before, keeps the rest as corners, and draws the curve once tall and flat are in', () => {
    const k = S4[0]
    const tried = [2, 5, k / 2, 8]
    const g = graphFigure(k, tried, 3, 2)
    // One outline, the try before: the one to compare with (review 2026-12-12: an outline each got messy).
    const outlines = [...g.background.matchAll(/data-rect="ghost" x="0" y="0" width="([\d.]+)"/g)]
    expect(outlines.map(m => +m[1])).toEqual([k / 2])
    expect((g.background.match(/data-dot="ghost"/g) ?? []).length).toBe(3)
    expect(shapeShown(k, tried)).toBe(true)
    expect(g.background).toMatch(/data-trace="dashed"/)
    expect(graphFigure(k, [3, 5, k / 2], 1, 0).background).not.toMatch(/data-trace="dashed"/)
    expect(shapeShown(k, [2, k / 2])).toBe(false)
    // The first try has nothing before it to outline.
    expect(graphFigure(k, [3], 0).background).not.toMatch(/data-rect="ghost"/)
  })

  it('moves the corner with the rectangle and leaves no line behind it', () => {
    const k = S4[2]
    const g = graphFigure(k, [3, 12], 1, 0)
    expect(g.background).not.toMatch(/data-trace="live"/)
    const dot = g.background.match(/<ellipse data-dot="live"[^>]*>(.*?)<\/ellipse>/)
    expect(dot).toBeTruthy()
    const cx = dot![1].match(/attributeName="cx"[^>]*values="([^"]+)"/)![1].split(';').map(Number)
    const cy = dot![1].match(/attributeName="cy"[^>]*values="([^"]+)"/)![1].split(';').map(Number)
    expect(cx[0]).toBeCloseTo(3, 3)
    expect(cx[cx.length - 1]).toBeCloseTo(12, 3)
    cx.forEach((v, j) => expect(v * cy[j]).toBeCloseTo(k, 1))
  })

  it('wants a doubled width, a tall rectangle and a flat one before the rule opens', () => {
    for (const k of S4) {
      const s = stageFor(k)
      expect(concludeGate(s, [3, 5])).toMatch(/double/)
      expect(concludeGate(s, [3, 6])).toMatch(/tall and thin/)
      expect(concludeGate(s, [3, 6, 2])).toMatch(/long and flat/)
      expect(concludeGate(s, [3, 6, 2, k / 2])).toBeNull()
    }
  })

  it('finds k from the pair it gives, then says in its working only what it proves: y drops by less', () => {
    for (const k of S4) {
      const [kLine, first, second] = stageFor(k).predict!.explain
      expect(kLine).toBe(`x × y is the same for every pair: 2 × ${k / 2} = ${k}, so y = ${k} ÷ x.`)
      const ys = numbers(first).filter((_, j) => j % 2 === 1)
      const drops = numbers(second).slice(1)
      expect(drops).toEqual([ys[0] - ys[1], ys[1] - ys[2], ys[2] - ys[3]])
      expect(drops[0]).toBeGreaterThan(drops[1])
      expect(drops[1]).toBeGreaterThan(drops[2])
    }
  })
})

describe('the investigation', () => {
  it('is no longer under construction: its checks are published, and every section closes with one', () => {
    expect(inv.underConstruction).toBeUndefined()
  })

  it('names the four sections', () => {
    expect(inv.build(allDraws(inv.parameters)[0]).map(s => s.title))
      .toEqual(['More workers, less time', 'Workers for a deadline', 'Direct or inverse', 'The graph (Higher)'])
  })

  it('marks only the graph as Higher, so a Foundation student can finish after section 3', () => {
    for (const p of allDraws(inv.parameters)) {
      expect(inv.build(p).map(s => !!s.higher), JSON.stringify(p)).toEqual([false, false, false, true])
    }
  })

  it('never builds a wall: rows of squares read as the bricks, not the work (review 2026-12-11)', () => {
    for (const p of allDraws(inv.parameters)) {
      // Everything the page says, but not the check questions' ids.
      const said = JSON.stringify(inv.build(p).map(s => ({ ...s, check: undefined })))
      expect(said, JSON.stringify(p)).not.toMatch(/wall/i)
    }
  })

  it('tabulates the last worker’s days in section 2: what is left for them, never more than the deadline', () => {
    for (const s of stages(1)) {
      const [n, d] = numbers(s.ask)
      const k = n * d
      for (const T of controlValues(s.control!)) {
        const need = Math.ceil(k / T - 1e-9)
        const last = numbers(s.control!.row!(T)[3])[0]
        expect(last, `${k} in ${T}`).toBeCloseTo(k - (need - 1) * T, 9)
        expect(last).toBeGreaterThan(0)
        expect(last).toBeLessThanOrEqual(T)
      }
    }
  })

  it('checks each section with the published question that fits it', () => {
    const [one, , , four] = inv.build(allDraws(inv.parameters)[0])
    expect(one.check!.map(c => c.questionId)).toContain('7fcbc0e9-4cc0-4eda-9a30-4ce4d2c00632')
    expect(four.check!.map(c => c.questionId)).toContain('d4fac2d4-b873-4233-a6c5-05dd2955997a')
  })
})
