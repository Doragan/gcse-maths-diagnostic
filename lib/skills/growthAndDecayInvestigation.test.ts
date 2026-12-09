import { describe, it, expect } from 'vitest'
import {
  growthAndDecayInvestigation as inv, yearByYear, goneBy, crossing, sup, MAX_YEARS, GROWTH_YEARS, THOUSAND,
} from '../../data/investigations/growthAndDecay'
import { allDraws, controlValues, splitInputs, inputBase, rejectValue, triedValue } from './investigation'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { GridLabel, RenderedGrid } from '../questions/gridDraw'
import type { Block, Stage } from '../../data/investigations/types'

/**
 * Growth and decay. Section 1 is a line graph; section 2 draws a bar a year
 * with a line graph under it; sections 3 and 4 are tables. Every amount is checked against
 * the arithmetic it claims for every value a section allows, and every rule
 * the page states about them — "passes simple interest", "never reaches zero",
 * "the first year past the target" — is checked on all of them.
 */

/** Each section's stage, once per scenario. */
function stages(section: number): Stage[] {
  const seen = new Set<string>()
  return allDraws(inv.parameters)
    .map(p => inv.build(p)[section])
    .filter(s => (seen.has(s.ask) ? false : (seen.add(s.ask), true)))
}

const pounds = (s: string) => Number(s.replace(/[^\d.]/g, ''))
/** Every £ amount in a string, in order. */
/**
 * Review round 3 (user, 2026-12-09): two years was a stub in the corner of an
 * axis to the most years allowed. The years across fit the try — the try over
 * half the width — in 10 columns, so the picture keeps its size.
 */
function fitted(g: RenderedGrid, years: number, where: string): string[] {
  const cols = Math.round((g.x.max - g.x.min) / g.x.step * 1e9) / 1e9
  const out: string[] = []
  if (g.x.max < years) out.push(`${where}: ${years} years off an axis to ${g.x.max}`)
  if (years < g.x.max / 2) out.push(`${where}: ${years} years a stub of ${g.x.max}`)
  if (!Number.isInteger(cols) || cols !== 10) out.push(`${where}: ${cols} columns`)
  return out
}

const amounts = (s: string) => [...s.matchAll(/£([\d,]+(?:\.\d\d)?)/g)].map(m => pounds(m[1]))
const near = (a: number, b: number) => Math.abs(a - b) < 0.005 + 1e-9
const askAmounts = (s: Stage) => amounts(s.ask)
const askPercents = (s: Stage) => [...s.ask.matchAll(/(\d+)%/g)].map(m => Number(m[1]))

function extent(l: GridLabel, step: number): [number, number] {
  const half = (labelHalfWidth(l.text) * step) / CELL
  const dx = ((l.dx ?? 0) * step) / CELL
  return [l.x + dx - half, l.x + dx + half]
}

function overlaps(g: RenderedGrid): string[] {
  const ls = g.labels ?? []
  const out: string[] = []
  for (let i = 0; i < ls.length; i++) {
    for (let j = i + 1; j < ls.length; j++) {
      const a = ls[i]
      const b = ls[j]
      if (a.y !== b.y || (a.dy ?? 0) !== (b.dy ?? 0)) continue
      const [a0, a1] = extent(a, g.x.step)
      const [b0, b1] = extent(b, g.x.step)
      if (a0 < b1 && b0 < a1) out.push(`"${a.text}" overlaps "${b.text}"`)
    }
  }
  return out
}

function offFigure(g: RenderedGrid): string[] {
  const k = g.x.step / CELL
  // A graph's left margin holds its value axis's numbers; a bar model's is empty.
  const lo = g.y.label ? g.x.min : g.x.min - 40 * k
  const hi = g.x.max + 16 * k
  return (g.labels ?? []).flatMap(l => {
    const [a, b] = extent(l, g.x.step)
    return a < lo - 1e-9 || b > hi + 1e-9 ? [`"${l.text}" runs off the figure`] : []
  })
}

/** Pounds per unit up a graph's value axis, from what the axis says it is in. */
const perUnit = (g: RenderedGrid) => (g.y.label === 'value (£1000s)' ? THOUSAND : g.y.label === 'value (£)' ? 1 : NaN)

/** A graph's lines as [x1, y1, x2, y2], for one trace style, with the values in pounds. */
const segments = (g: RenderedGrid, style: string) =>
  [...g.background.matchAll(new RegExp(`<line data-trace="${style}" x1="([\\d.]+)" y1="([\\d.]+)" x2="([\\d.]+)" y2="([\\d.]+)"`, 'g'))]
    .map(m => m.slice(1).map(Number)).map(([a, b, c, d]) => [a, b * perUnit(g), c, d * perUnit(g)])

/** The amount labels down the right, year 0 first: "start: £2,000", then "£2,100 (+£100)". */
const yearLabels = (g: RenderedGrid) => (g.labels ?? []).filter(l => /^start: |^£[\d,.]+ \(/.test(l.text))

describe('the arithmetic underneath', () => {
  it('rounds to the penny every year, so each year is last year plus its change', () => {
    expect(yearByYear(2000, 5, 3)).toEqual([2000, 2100, 2205, 2315.25])
    expect(yearByYear(12000, -20, 2)).toEqual([12000, 9600, 7680])
    expect(yearByYear(1000, 3, 2)).toEqual([1000, 1030, 1060.9])
  })

  it('finds when the same amount off every year leaves nothing, if it does', () => {
    expect(goneBy(20, 5)).toBe(5)
    expect(goneBy(20, 4)).toBeNull()
    expect(goneBy(30, 8)).toBe(4)
  })

  it('writes powers as superscripts', () => {
    expect(sup(4)).toBe('⁴')
    expect(sup(10)).toBe('¹⁰')
  })
})

/**
 * Sections 1 and 2's figures: every rate and every number of years the boxes
 * allow. `which` picks the figure — section 2 has its bars as the scene and a
 * line graph as the render.
 */
/**
 * Every animation's key times run from 0 to 1, never back. Anything else is
 * invalid and a browser drops the whole animation: section 2's dots, whose
 * lines start later, sat at the end before the line was drawn.
 */
function badKeyTimes(g: RenderedGrid): string[] {
  return [...g.background.matchAll(/keyTimes="([^"]+)"/g)]
    .map(m => m[1].split(';').map(Number))
    .filter(k => k[0] !== 0 || k[k.length - 1] !== 1 || k.some((t, i) => i > 0 && t < k[i - 1]))
    .map(k => `keyTimes ${k.join(';')}`)
}

function walkBars(
  section: number,
  check: (g: RenderedGrid, start: number, rate: number, years: number, where: string) => string[],
  which: 'render' | 'scene' = 'render',
) {
  const problems: string[] = []
  let checked = 0
  for (const stage of stages(section)) {
    const c = stage.control!
    const [start] = askAmounts(stage)
    for (const v of controlValues(c)) {
      const [rate, years] = splitInputs(v, 2, inputBase(c))
      const g = c[which]!([v], 0)
      const where = `£${start}, ${rate}% for ${years}`
      problems.push(...check(g, start, rate, years, where))
      problems.push(...overlaps(g).map(o => `${where}: ${o}`), ...offFigure(g).map(o => `${where}: ${o}`))
      problems.push(...badKeyTimes(g).map(o => `${where}: ${o}`))
      checked++
    }
  }
  return { problems, checked }
}

describe('section 1: interest on interest', () => {
  it('graphs the account curving up away from simple interest\'s straight line, the gap growing every year', () => {
    const { problems, checked } = walkBars(0, (g, start, rate, years, where) => {
      const out: string[] = []
      const v = yearByYear(start, rate, years)
      const each = (start * rate) / 100
      const simple = v.map((_, k) => start + k * each)
      const per = perUnit(g)
      // Years across; the value up the side from £0, fitted to the try: the
      // end on the picture, filling most of it, in at most eight round steps.
      const top = g.y.max * per
      if (g.x.min !== 0 || g.y.min !== 0) out.push(`${where}: axes`)
      out.push(...fitted(g, years, where))
      if (v[years] > top + 1e-9) out.push(`${where}: £${v[years]} is off the top, £${top}`)
      if (!(v[years] >= 0.6 * top)) out.push(`${where}: £${v[years]} fills too little of £${top}`)
      if (g.y.max / g.y.step > 8 || !Number.isInteger(Math.round(g.y.max / g.y.step * 1e9) / 1e9)) out.push(`${where}: ${g.y.max} in steps of ${g.y.step}`)
      // Five-figure ticks run into the axis label, so those are in £1000s.
      if ((top >= 10000) !== (per === THOUSAND)) out.push(`${where}: ${g.y.label} for £${top}`)
      const drawn = (a: number, b: number) => Math.abs(a - b) <= 0.00005 * per + 1e-9
      // Both lines, a segment a year, through every year's value.
      const live = segments(g, 'live')
      const dashed = segments(g, 'dashed')
      if (live.length !== years || dashed.length !== years) return [...out, `${where}: ${live.length} / ${dashed.length} segments`]
      for (let i = 0; i < years; i++) {
        const [x1, y1, x2, y2] = live[i]
        if (x1 !== i || x2 !== i + 1 || !drawn(y1, v[i]) || !drawn(y2, v[i + 1])) out.push(`${where}, year ${i + 1}: (${x1}, ${y1}) → (${x2}, ${y2})`)
        const [d1, e1, d2, e2] = dashed[i]
        if (d1 !== i || d2 !== i + 1 || !drawn(e1, simple[i]) || !drawn(e2, simple[i + 1])) out.push(`${where}, simple's year ${i + 1}: (${d1}, ${e1}) → (${d2}, ${e2})`)
      }
      // The same after a year; above from the second year, and further above every year.
      for (let k = 2; k <= years; k++) {
        if (!(v[k] - simple[k] > v[k - 1] - simple[k - 1] + 1e-9)) out.push(`${where}, year ${k}: the gap did not grow`)
      }
      // One label, above the curve's end: its value, and how far past simple interest.
      const ls = g.labels ?? []
      if (ls.length !== 1) return [...out, `${where}: ${ls.length} labels`]
      const [l] = ls
      const gap = Math.round((v[years] - simple[years]) * 100) / 100
      const [left, right] = extent(l, g.x.step)
      if (!(left <= years && years <= right && near(l.y * per, v[years]) && (l.dy ?? 0) < 0)) out.push(`${where}: "${l.text}" is not above the end`)
      if (years === 1) {
        if (!near(amounts(l.text)[0], v[1]) || !l.text.endsWith(': the same as simple')) out.push(`${where}: "${l.text}"`)
      } else if (!near(amounts(l.text)[0], v[years]) || !near(amounts(l.text)[1], gap) || !l.text.endsWith(' more than simple')) {
        out.push(`${where}: "${l.text}"`)
      }
      // A label above a point near the top of the axes would leave the picture.
      for (const l of g.labels ?? []) {
        if ((l.dy ?? 0) < 0 && l.y > 0.85 * g.y.max) out.push(`${where}: "${l.text}" is above the top`)
      }
      return out
    })
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(4 * 25 * GROWTH_YEARS)
  })

  it('works the prediction a year at a time, each year on the value before it', () => {
    for (const stage of stages(0)) {
      const [start] = askAmounts(stage)
      const [r] = askPercents(stage)
      const years = stage.predict!.explain.filter(l => l.startsWith('Year '))
      const v = yearByYear(start, r, years.length)
      years.forEach((line, k) => {
        const [before, interest, before2, after] = amounts(line)
        expect(before, line).toBe(v[k])
        expect(before2, line).toBe(v[k])
        expect(interest, line).toBeCloseTo(v[k + 1] - v[k], 6)
        expect(after, line).toBe(v[k + 1])
        expect(line, line).toContain(`× ${1 + r / 100} =`)
      })
      // The ask is a percentage, so the options are: the rate × the years, and
      // more, exactly or less. The answer is what the working ends on, as a
      // percentage of the start — exactly, and more.
      const n = years.length
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('a choice')
      expect(on.options, stage.ask).toEqual([`more than ${r * n}%`, `exactly ${r * n}%`, `less than ${r * n}%`])
      expect(stage.ask, stage.ask).toContain(`grown by ${r * n}%?`)
      const grown = ((v[n] - start) / start) * 100
      expect(Math.abs(grown * 1e4 - Math.round(grown * 1e4)), stage.ask).toBeLessThan(1e-6)
      expect(grown, stage.ask).toBeGreaterThan(r * n)
      expect(amounts(stage.predict!.right)[0], stage.ask).toBe(v[n])
      expect(stage.predict!.right, stage.ask).toContain(`which is ${+grown.toFixed(4)}% of`)
      expect(stage.predict!.explain.at(-1), stage.ask).toContain(`= ${+grown.toFixed(4)}% — not ${r * n}%`)
    }
  })

  it('says, once, that it could be done through 1% — and works that out right', () => {
    for (const stage of stages(0)) {
      const [start] = askAmounts(stage)
      const [r] = askPercents(stage)
      const body = stage.aside!.body
      expect(stage.aside!.head).toMatch(/1%/)
      const [whole, one, onePct, yearOne] = amounts(body)
      expect(whole, body).toBe(start)
      expect(one, body).toBe(start / 100)
      expect(onePct, body).toBe(start / 100)
      expect(yearOne, body).toBeCloseTo(start * (1 + r / 100), 6)
      expect(body).toContain(`${100 + r} × `)
    }
  })

  it('refuses more years than the picture holds, saying why', () => {
    // Section 1's graph runs to 20 years; section 2's bars, a row a year, to 8.
    for (const [stage, most] of [[stages(0)[0], GROWTH_YEARS], [stages(1)[0], MAX_YEARS]] as const) {
      expect(rejectValue(stage, `5:${most + 1}`)).toMatch(/years/)
      expect(rejectValue(stage, `5:${most}`)).toBeNull()
      expect(splitInputs(triedValue(stage, '5:3'), 2, inputBase(stage.control!))).toEqual([5, 3])
    }
  })
})

describe('section 2: losing value every year', () => {
  it('labels every year with its value and its loss, and never reaches zero', () => {
    const { problems, checked } = walkBars(1, (g, start, rate, years, where) => {
      const out: string[] = []
      const v = yearByYear(start, -rate, years)
      const ls = yearLabels(g)
      if (ls.length !== years + 1) return [`${where}: ${ls.length} year labels`]
      for (let k = 1; k <= years; k++) {
        const [value, loss] = amounts(ls[k].text)
        if (!ls[k].text.includes('(−£')) out.push(`${where}, year ${k}: "${ls[k].text}" is not a loss`)
        if (!near(value, v[k]) || !near(loss, v[k - 1] - v[k])) out.push(`${where}, year ${k}: "${ls[k].text}"`)
        if (Math.abs(loss - (v[k - 1] * rate) / 100) > 0.005 + 1e-9) out.push(`${where}, year ${k}: not ${rate}% of ${v[k - 1]}`)
        // The rule: never zero, and each loss smaller than the last.
        if (!(value > 0)) out.push(`${where}, year ${k}: reaches £${value}`)
        if (k >= 2 && loss > v[k - 2] - v[k - 1]) out.push(`${where}, year ${k}: the loss grew`)
      }
      // The same amount every year, underneath: runs out exactly when it says.
      const trap = (g.labels ?? []).find(l => /^£[\d,.]+ off every year: /.test(l.text))!
      const each = (start * rate) / 100
      const gone = goneBy(rate, years)
      if (!near(amounts(trap.text)[0], each)) out.push(`${where}: "${trap.text}"`)
      if (gone === null) {
        if (!near(amounts(trap.text)[1], start - years * each)) out.push(`${where}: "${trap.text}"`)
      } else {
        if (!trap.text.endsWith(`gone by year ${gone}`)) out.push(`${where}: "${trap.text}"`)
        if (!(start - gone * each <= 1e-9 && start - (gone - 1) * each > 0)) out.push(`${where}: gone by year ${gone} is wrong`)
      }
      return out
    }, 'scene')
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(3 * 50 * MAX_YEARS)
  })

  it('graphs the same years under the bars: a curve that never reaches £0, a dashed line that can', () => {
    const { problems, checked } = walkBars(1, (g, start, rate, years, where) => {
      const out: string[] = []
      const v = yearByYear(start, -rate, years)
      const per = perUnit(g)
      /** The drawing keeps 4 decimal places of the axis's unit: to 5p either way in £1000s. */
      const drawn = (a: number, b: number) => Math.abs(a - b) <= 0.00005 * per + 1e-9
      // Every year a whole number of years across, and the value up the side from 0 to the price new.
      if (g.x.min !== 0 || g.y.min !== 0 || g.y.max * per !== start) out.push(`${where}: axes`)
      out.push(...fitted(g, years, where))
      // Five-figure ticks run into the axis label, so those are in £1000s.
      if ((start >= 10000) !== (per === THOUSAND)) out.push(`${where}: ${g.y.label} for £${start}`)
      // The car's line: one segment a year, through every year's value.
      const live = segments(g, 'live')
      if (live.length !== years) return [...out, `${where}: ${live.length} segments for ${years} years`]
      live.forEach(([x1, y1, x2, y2], i) => {
        if (x1 !== i || x2 !== i + 1 || !drawn(y1, v[i]) || !drawn(y2, v[i + 1])) out.push(`${where}, year ${i + 1}: (${x1}, ${y1}) → (${x2}, ${y2})`)
        if (!(y2 > 0)) out.push(`${where}, year ${i + 1}: reaches £${y2}`)
        // Each year's fall is smaller than the year before's: the curve flattens.
        if (i >= 1 && !(y1 - y2 < live[i - 1][1] - live[i - 1][3])) out.push(`${where}, year ${i + 1}: the fall did not shrink`)
      })
      // The same amount off every year: one straight line, to £0 if it gets there in time.
      const dashed = segments(g, 'dashed')
      const each = (start * rate) / 100
      const ex = Math.min(years, 100 / rate)
      const ey = Math.max(0, start - years * each)
      if (dashed.length !== 1) return [...out, `${where}: ${dashed.length} dashed lines`]
      const [d1, d2, d3, d4] = dashed[0]
      if (d1 !== 0 || !drawn(d2, start) || Math.abs(d3 - ex) > 1e-3 || !drawn(d4, ey)) out.push(`${where}: dashed (${d1}, ${d2}) → (${d3}, ${d4})`)
      // The labels say what the lines end on.
      const texts = (g.labels ?? []).map(l => l.text)
      if (!texts.some(t => near(pounds(t), v[years]) && /^£[\d,.]+$/.test(t))) out.push(`${where}: no "${v[years]}" at the curve's end`)
      if (ey > 0) {
        if (!texts.includes(`same amount off: £${ey.toLocaleString('en-GB', { minimumFractionDigits: ey % 1 ? 2 : 0 })}`)) {
          out.push(`${where}: the dashed line's label is ${JSON.stringify(texts)}`)
        }
      } else {
        // Gone: the words are in the top corner, and the curve under them is
        // well below — just above the axis, it ran through them.
        const l = (g.labels ?? []).find(m => m.text === `same amount off: gone by year ${Math.ceil(100 / rate)}`)
        if (!l || l.y !== g.y.max) return [...out, `${where}: the dashed line's label is ${JSON.stringify(texts)}`]
        const [a] = extent(l, g.x.step)
        // The words hang 12px below the top, so their bottom is about 16px down.
        const bottom = (g.y.max - (16 * g.y.step) / CELL) * per
        // The curve falls, so under the words it is highest at their left edge
        // (between two years there, the straight segment joining them).
        const k = Math.floor(a)
        const atLeft = a >= years ? -Infinity : v[k] + (v[Math.min(k + 1, years)] - v[k]) * (a - k)
        if (atLeft > bottom) out.push(`${where}: the curve is at £${atLeft} under "${l.text}"`)
      }
      return out
    })
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(3 * 50 * MAX_YEARS)
  })

  it('offers £0 and the decrease used as the multiplier, worked out right', () => {
    for (const stage of stages(1)) {
      const [start] = askAmounts(stage)
      const [r] = askPercents(stage)
      const n = Number(stage.ask.match(/after (\d+) years/)![1])
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('a choice')
      const [right, zero, lost] = on.options.map(pounds)
      expect(right, stage.ask).toBeCloseTo(start * (1 - r / 100) ** n, 6)
      expect(zero, stage.ask).toBe(0)
      expect(lost, stage.ask).toBeCloseTo(start * (r / 100) ** n, 6)
      // £0 is the tempting one only because the same amount off really does reach it.
      expect(r * n, stage.ask).toBe(100)
      expect(r, stage.ask).not.toBe(50)
    }
  })

  it('gives Jo different numbers from the section, wrong from the multiplier on, and fixes it', () => {
    for (const stage of stages(1)) {
      const jo = stage.blocks!.find((b): b is Extract<Block, { kind: 'mistake' }> => b.kind === 'mistake')!
      const [joStart] = amounts(jo.start)
      const [jr] = [...jo.start.matchAll(/(\d+)%/g)].map(m => Number(m[1]))
      expect(askPercents(stage), jo.start).not.toContain(jr)
      expect(askAmounts(stage), jo.start).not.toContain(joStart)
      expect(jo.lines[jo.wrongAt].line).toBe(`losing ${jr}% is × ${jr / 100}`)
      const [, , y1, y2] = jo.lines.map(l => amounts(l.line))
      expect(y1[1]).toBeCloseTo((joStart * jr) / 100, 6)
      expect(y2[0]).toBe(y1[1])
      expect(y2[1]).toBeCloseTo((y1[1] * jr) / 100, 6)
      const [f0, f1, f2, f3] = amounts(jo.fix[0])
      const m = 1 - jr / 100
      expect([f0, f2]).toEqual([joStart, f1])
      expect(f1).toBeCloseTo(joStart * m, 6)
      expect(f3).toBeCloseTo(joStart * m * m, 6)
    }
  })
})

describe('section 3: the same multiplier again and again', () => {
  it('tabulates the power and simple interest right, and the power pulls ahead', () => {
    const problems: string[] = []
    for (const stage of stages(2)) {
      const [start] = askAmounts(stage)
      const [r] = askPercents(stage)
      const m = 1 + r / 100
      const c = stage.control!
      for (const n of controlValues(c)) {
        const where = `£${start}, ${r}%, ${n} years`
        const row = c.row!(n)
        if (row.length !== stage.observe!.headers.length) problems.push(`${where}: ${row.length} cells`)
        const [years, mult, value, simple, diff] = row
        if (years !== String(n)) problems.push(`${where}: "${years}"`)
        if (!mult.startsWith(`${m}${sup(n)} `)) problems.push(`${where}: "${mult}"`)
        const shown = Number(mult.split(/[=≈]/)[1])
        if (Math.abs(shown - m ** n) > 0.00005 + 1e-12) problems.push(`${where}: "${mult}" for ${m ** n}`)
        // "≈" exactly when four places do not hold it.
        const exact = Math.abs(m ** n * 10000 - Math.round(m ** n * 10000)) < 1e-6
        if (mult.includes('≈') === exact) problems.push(`${where}: "${mult}"`)
        if (!near(pounds(value), start * m ** n)) problems.push(`${where}: value ${value}`)
        if (!near(pounds(simple), start * (1 + (n * r) / 100))) problems.push(`${where}: simple ${simple}`)
        if (n >= 2 && !(pounds(value) > pounds(simple))) problems.push(`${where}: the power is not ahead`)
        // The difference is the two columns beside it subtracted, as shown — a
        // student checking it gets the same — and it grows every year.
        if (!near(pounds(diff), Math.round((pounds(value) - pounds(simple)) * 100) / 100)) problems.push(`${where}: difference ${diff}`)
        if (n >= 2 && !(pounds(diff) > pounds(c.row!(n - 1)[4]))) problems.push(`${where}: the difference did not grow`)
        // Amounts stay four figures, so the table is as narrow as it can be.
        // Five columns (2026-12-08, the user's difference column) are 415px at
        // 14px type, so on a 375px phone the table scrolls sideways, as
        // ratio's five-column tables already do; five figures would add more.
        if (value.length > '£9,999.99'.length || simple.length > '£9,999.99'.length) {
          problems.push(`${where}: ${value} / ${simple} is too wide for a phone`)
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('offers the multipliers added and the percentages added, worked out right', () => {
    for (const stage of stages(2)) {
      const [r] = askPercents(stage)
      const m = 1 + r / 100
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('a choice')
      const [power, added, simple] = on.options.map(o => o.split(' × ')[1])
      expect(power).toBe(`${m}⁴`)
      expect(Number(added)).toBeCloseTo(4 * m, 9)
      expect(Number(simple)).toBeCloseTo(1 + (4 * r) / 100, 9)
    }
  })
})

describe('section 4: how many years', () => {
  it('finds the first year past the target, the year before it, and simple interest\'s year — all different', () => {
    for (const stage of stages(3)) {
      const [start, target] = askAmounts(stage)
      const [r] = askPercents(stage)
      const falls = /falls/.test(stage.ask)
      const rate = falls ? -r : r
      const { first, simple } = crossing(start, rate, target)
      const m = 1 + rate / 100
      const past = (x: number) => (falls ? x < target : x > target)
      expect(past(start * m ** first), stage.ask).toBe(true)
      expect(past(start * m ** (first - 1)), stage.ask).toBe(false)
      expect(past(start * (1 + (simple * rate) / 100)), stage.ask).toBe(true)
      expect(past(start * (1 + ((simple - 1) * rate) / 100)), stage.ask).toBe(false)
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('a choice')
      expect(on.options.map(o => Number(o.split(' ')[0])), stage.ask).toEqual([first, first - 1, simple])
      expect(new Set([first, first - 1, simple]).size, stage.ask).toBe(3)
      // Not a near thing: a year that passes by pennies reads as a rounding slip.
      expect(Math.abs(start * m ** (first - 1) - target), stage.ask).toBeGreaterThan(1)
    }
  })

  it('marks each row yes or not yet, and opens the rule only on the first year and the one before', () => {
    for (const stage of stages(3)) {
      const [start, target] = askAmounts(stage)
      const [r] = askPercents(stage)
      const falls = /falls/.test(stage.ask)
      const m = 1 + (falls ? -r : r) / 100
      const { first } = crossing(start, falls ? -r : r, target)
      const c = stage.control!
      for (const n of controlValues(c)) {
        const [, value, verdict] = c.row!(n)
        expect(pounds(value)).toBeCloseTo(Math.round(start * m ** n * 100) / 100, 6)
        expect(verdict, `${n}`).toBe(n >= first ? 'yes' : 'not yet')
      }
      expect(c.coverage([first])).not.toBeNull()
      expect(c.coverage([first - 1])).not.toBeNull()
      expect(c.coverage([first + 3, first - 1])).not.toBeNull()
      expect(c.coverage([first - 1, first])).toBeNull()
    }
  })

  it('says the answer under the table once both years either side are tried, in the student\'s own numbers', () => {
    for (const stage of stages(3)) {
      const [start, target] = askAmounts(stage)
      const [r] = askPercents(stage)
      const falls = /falls/.test(stage.ask)
      const rate = falls ? -r : r
      const m = 1 + rate / 100
      const { first } = crossing(start, rate, target)
      const value = (n: number) => Math.round(start * m ** n * 100) / 100
      const word = (n: number) => `${n} year${n === 1 ? '' : 's'}`
      const c = stage.control!
      // The page shows it only where the rule opens: both years tried.
      expect(c.found, stage.ask).toBeDefined()
      expect(c.coverage([first - 1, first]), stage.ask).toBeNull()
      const line = c.found!([first - 1, first])
      // The year before, its value, and not there; the year, its value; the answer.
      expect(line, stage.ask).toMatch(new RegExp(`^You now know that ${word(first - 1)} is not enough`))
      expect(amounts(line), stage.ask).toEqual([value(first - 1), target, value(first)])
      expect(line, stage.ask).toContain(`is not ${falls ? 'less' : 'more'} than`)
      expect(line, stage.ask).toContain(`but ${word(first)} gives`)
      expect(line, stage.ask).toMatch(new RegExp(`So the answer is ${word(first)}\.$`))
    }
  })

  it('concludes on the method, not the answer the line above already said', () => {
    for (const stage of stages(3)) {
      const { sentence, slots } = stage.conclude!
      expect(sentence.join(' '), stage.ask).not.toMatch(/£/)
      expect(sentence.length, stage.ask).toBe(slots.length + 1)
      for (const slot of slots) {
        expect(slot.correct).toBe(0)
        expect(slot.diagnosis.slice(1).every(d => d.length > 0), stage.ask).toBe(true)
      }
      expect(slots[0].options[0]).toBe('first gets past the target')
      expect(slots[1].options[0]).toBe('has not got past it yet')
    }
  })
})

describe('the words', () => {
  it('never shows money as "£76.8"', () => {
    const problems: string[] = []
    for (const p of allDraws(inv.parameters)) {
      for (const stage of inv.build(p)) {
        const on = stage.predict?.on
        const text = [stage.ask, ...(stage.predict?.explain ?? []), stage.predict?.right ?? '',
          stage.aside?.body ?? '',
          ...(on?.kind === 'choice' ? [...on.options, ...on.wrong] : []),
          ...(stage.blocks ?? []).flatMap(b => (b.kind === 'mistake'
            ? [b.start, ...b.lines.map(l => l.line), ...b.notHere, ...b.reason.options, ...b.reason.wrong, ...b.fix]
            : []))]
        for (const t of text) {
          for (const m of t.match(/£[\d,]+\.\d(?!\d)/g) ?? []) problems.push(`${m} in "${t}"`)
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('uses a different rate in each of the first three sections', () => {
    for (const p of allDraws(inv.parameters)) {
      const [s1, s2, s3] = inv.build(p)
      const rates = [askPercents(s1)[0], askPercents(s2)[0], askPercents(s3)[0]]
      expect(new Set(rates).size, rates.join(', ')).toBe(3)
    }
  })

  it('draws every figure with its labels on it before anything is tried', () => {
    for (const s of [...stages(0), ...stages(1)]) {
      expect((s.control!.render!([], 0).labels ?? []).length, s.ask).toBeGreaterThan(0)
    }
  })
})
