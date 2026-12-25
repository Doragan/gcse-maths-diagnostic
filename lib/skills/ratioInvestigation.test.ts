import { describe, it, expect } from 'vitest'
import { ratioInvestigation as inv } from '../../data/investigations/ratio'
import { allDraws, controlValues, splitInputs } from './investigation'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'

/**
 * Sharing in a ratio. Sections 1 and 3 draw the WHOLE as one bar cut into
 * equal parts and coloured by whose they are; sections 2 and 4 draw a row of
 * parts per person, to show a difference. The argument rests on the parts being equal
 * and the shares adding back up, so both are checked on what is drawn, for
 * every value every section allows.
 */

/** Every section, every value its control allows, once per scenario. */
function figures() {
  const seen = new Set<string>()
  const out: { where: string; section: number; v: number; ask: string; grid: RenderedGrid }[] = []
  for (const p of allDraws(inv.parameters)) {
    inv.build(p).forEach((stage, i) => {
      const c = stage.control
      if (!c?.render || seen.has(`${i}:${stage.ask}`)) return
      seen.add(`${i}:${stage.ask}`)
      for (const v of controlValues(c)) {
        out.push({ where: `section ${i + 1}: ${stage.ask} — ${c.name} = ${v}`, section: i, v, ask: stage.ask, grid: c.render([v], 0) })
      }
    })
  }
  return out
}

/** The pieces drawn, as [x, y, width]. */
const rects = (g: RenderedGrid) =>
  [...g.background.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/g)].map(m => m.slice(1).map(Number))
/** Divider positions, grouped by the row they cut. */
const dividers = (g: RenderedGrid) => {
  const byRow = new Map<number, number[]>()
  for (const m of g.background.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="\1"/g)) {
    const y = Number(m[2])
    byRow.set(y, [...(byRow.get(y) ?? []), Number(m[1])])
  }
  return byRow
}
const pounds = (t: string) => Number(t.replace('£', ''))
const words = (g: RenderedGrid) => (g.labels ?? []).map(l => l.text)
/** The amount written after a name under its colour: "Amy £15" → 15. */
const shareOf = (g: RenderedGrid, who: string) => pounds(words(g).find(w => w.startsWith(`${who} £`))!.split(' ')[1])

/** One bar of the whole: full width, cut into `parts` equal parts, the first `first` of them dark. */
function expectWholeBar(where: string, grid: RenderedGrid, first: number, parts: number) {
  const width = grid.x.max
  const [whole, dark, light] = rects(grid)
  expect(whole[2], `${where}: the bar is not the whole width`).toBe(width)
  expect(dark[2], `${where}: the first colour`).toBeCloseTo((width * first) / parts, 3)
  expect(light[0] + light[2], `${where}: the second colour does not reach the end`).toBeCloseTo(width, 3)
  // Only the cuts inside the bar are drawn, so its two ends are added here.
  const cuts = [0, ...new Set([...dividers(grid).values()].flat()), width].sort((p, q) => p - q)
  expect(cuts.length, `${where}: not cut into ${parts} parts`).toBe(parts + 1)
  for (let k = 1; k < cuts.length; k++) expect(cuts[k] - cuts[k - 1], where).toBeCloseTo(width / parts, 3)
}

describe('section 1: one bar of the amount, and the split changed', () => {
  it('cuts the whole amount into equal parts, and the shares add back up to it', () => {
    let checked = 0
    for (const { where, section, v, ask, grid } of figures()) {
      if (section !== 0) continue
      const [, amount, a] = ask.match(/£(\d+) in the ratio (\d+) : \d+/)!.map(Number)
      expectWholeBar(where, grid, a, a + v)
      expect(shareOf(grid, 'Amy'), where).toBeCloseTo((amount * a) / (a + v), 2)
      expect(shareOf(grid, 'Ben'), where).toBeCloseTo((amount * v) / (a + v), 2)
      expect(shareOf(grid, 'Amy') + shareOf(grid, 'Ben'), where).toBeCloseTo(amount, 1)
      checked++
    }
    // Ben's number runs to 10 − Amy's: 7 + 6 + 5 + 7 splits over the four questions.
    expect(checked).toBe(25)
  })
})

/** The dashed guide's x, if one is drawn. */
const guideX = (g: RenderedGrid) =>
  [...g.background.matchAll(/<line x1="([\d.]+)"[^>]*stroke-opacity="0\.6" stroke-width="[\d.]+" stroke-dasharray/g)]
    .map(m => Number(m[1]))

describe('section 2: a row of parts each, with Ben’s share known and Amy’s number changed', () => {
  const PART = 7.2

  it('keeps one part the same, and shows the gap between the shares in parts and in pounds', () => {
    let checked = 0
    for (const { where, section, v: x, ask, grid } of figures()) {
      if (section !== 1) continue
      const [, , b, known] = ask.match(/ratio (\d+) : (\d+)\. Ben gets £(\d+)/)!.map(Number)
      const each = known / b
      // A row each, as many parts as their number, every part the same size.
      expect(rects(grid).map(r => +r[2].toFixed(4)), where).toEqual([x, b].map(n => +(n * PART).toFixed(4)))
      for (const xs of dividers(grid).values()) {
        const sorted = [...new Set(xs)].sort((p, q) => p - q)
        for (let k = 1; k < sorted.length; k++) expect(sorted[k] - sorted[k - 1], where).toBeCloseTo(PART, 6)
      }
      // One part is Ben's share over HIS parts, written in every part, and fits.
      const inParts = (grid.labels ?? []).filter(l => l.text === `£${each}`)
      expect(inParts.length, `${where}: not every part has its value`).toBeGreaterThanOrEqual(x + b)
      const partPx = (rects(grid)[1][2] / b) * (CELL / grid.x.step)
      for (const l of inParts) expect(2 * labelHalfWidth(l.text), where).toBeLessThanOrEqual(partPx - 1)
      // Both shares written after their rows.
      expect(words(grid), where).toContain(`£${known}`)
      expect(words(grid), where).toContain(`£${x * each}`)
      // The gap: the dashed line ends the shorter row, and the working says
      // how many parts are past it and what they are worth.
      if (x === b) {
        expect(guideX(grid), where).toEqual([])
        expect(words(grid).some(w => /no difference/.test(w)), where).toBe(true)
      } else {
        expect(guideX(grid).map(g => +g.toFixed(4)), where).toEqual([+(Math.min(x, b) * PART).toFixed(4)])
        const line = words(grid).find(w => / more parts?: /.test(w))!
        const [, who, n, money] = line.match(/^(Amy|Ben) has (\d+) more parts?: .*£([\d.]+) more$/)!
        expect(who, where).toBe(b > x ? 'Ben' : 'Amy')
        expect(Number(n), where).toBe(Math.abs(b - x))
        expect(Number(money), where).toBeCloseTo(Math.abs(b - x) * each, 2)
      }
      // Nothing written runs past the figure.
      const widthPx = grid.x.max * (CELL / grid.x.step)
      for (const w of words(grid)) expect(2 * labelHalfWidth(w), `${where}: "${w}"`).toBeLessThanOrEqual(widthPx)
      checked++
    }
    // Amy's number 1 to 7, in each of the four questions.
    expect(checked).toBe(4 * 7)
  })

  it('has the same "each part" on every row of the table, and the difference in parts and pounds', () => {
    for (const p of allDraws(inv.parameters).slice(0, 8)) {
      const stage = inv.build(p)[1]
      const [, , b, known] = stage.ask.match(/ratio (\d+) : (\d+)\. Ben gets £(\d+)/)!.map(Number)
      const rows = controlValues(stage.control!).map(v => stage.control!.row!(v))
      expect(new Set(rows.map(r => r[1])), stage.ask).toEqual(new Set([`£${known / b}`]))
      for (const [k, r] of rows.entries()) {
        const x = k + 1
        expect(r[3], stage.ask).toBe(x === b ? 'none' : `${Math.abs(b - x)} ${Math.abs(b - x) === 1 ? 'part' : 'parts'} = £${(Math.abs(b - x) * known) / b}`)
      }
    }
  })
})

describe('the value in every part', () => {
  it('writes each part’s value in it, and it fits inside the part', () => {
    // The bar was widened so it would: a value spilling into the next part
    // reads as one number across two parts.
    let checked = 0
    // Every split tried, and the question's own split before any is.
    // Section 1's bar only: section 2 is drawn as rows, and checked above.
    const asked = allDraws(inv.parameters).flatMap(p => inv.build(p).slice(0, 1).map((stage, section) =>
      ({ where: `${stage.ask} — as asked`, section, grid: stage.control!.render!([], 0) })))
    for (const { where, section, grid } of [...figures(), ...asked]) {
      if (section > 0) continue
      const parts = [...new Set([...dividers(grid).values()].flat())].length + 1
      const partPx = (grid.x.max / parts) * (CELL / grid.x.step)
      const inParts = (grid.labels ?? []).filter(l => /^£[\d.]+$/.test(l.text))
      expect(inParts.length, `${where}: not every part has its value`).toBe(parts)
      expect(new Set(inParts.map(l => l.text)).size, `${where}: the parts are not all worth the same`).toBe(1)
      for (const l of inParts) {
        expect(2 * labelHalfWidth(l.text), `${where}: "${l.text}" does not fit a part ${partPx.toFixed(1)} wide`)
          .toBeLessThanOrEqual(partPx - 1)
      }
      checked++
    }
    expect(checked).toBeGreaterThan(25)
  })
})

describe('section 3: both numbers of the ratio', () => {
  it('cuts one bar into all the parts, and writes fractions that make a whole', () => {
    let checked = 0
    for (const { where, section, v, grid } of figures()) {
      if (section !== 2) continue
      const [f, s] = splitInputs(v, 2)
      const n = f + s
      expectWholeBar(where, grid, f, n)
      // Stacked fractions in the diagram, as on the rest of the page (review, 2026-11-24).
      expect(words(grid), where).toContain(`boys {${f}/${n}}`)
      expect(words(grid), where).toContain(`girls {${s}/${n}}`)
      expect(words(grid).join(' | '), where).toContain(`{${f}/${n}} + {${s}/${n}} = {${n}/${n}} = 1`)
      checked++
    }
    // Every pair from 1 : 1 to 9 : 9, in each of the four classes.
    expect(checked).toBe(4 * 81)
  })
})

describe('section 4: a row of parts per person, the whole ratio changed', () => {
  const PART = 7.2

  it('gives every person as many parts as their number, all the same size', () => {
    let checked = 0
    for (const { where, section, v, grid } of figures()) {
      if (section !== 3) continue
      const ratio = splitInputs(v, 3)
      expect(rects(grid).map(r => +r[2].toFixed(4)), where).toEqual(ratio.map(n => +(n * PART).toFixed(4)))
      for (const xs of dividers(grid).values()) {
        // Once each: the dashed guide starts level with Cara's row and stands
        // on one of her dividers.
        const sorted = [...new Set(xs)].sort((a, b) => a - b)
        for (let k = 1; k < sorted.length; k++) expect(sorted[k] - sorted[k - 1], where).toBeCloseTo(PART, 6)
      }
      checked++
    }
    // Every ratio with Cara above Amy, 1 to 7 each: 21 × 7, in four questions.
    expect(checked).toBe(4 * 21 * 7)
  })

  it('finds one part from the difference, and writes it in every part where it fits', () => {
    for (const { where, section, v, ask, grid } of figures()) {
      if (section !== 3) continue
      const [x, y, z] = splitInputs(v, 3)
      expect(z, `${where}: Cara does not have more parts than Amy`).toBeGreaterThan(x)
      const diff = Number(ask.match(/Cara gets £(\d+) more/)![1])
      const one = diff / (z - x)
      const inParts = (grid.labels ?? []).filter(l => /^£[\d.]+$/.test(l.text) && Math.abs(pounds(l.text) - one) < 0.005)
      expect(inParts.length, `${where}: not every part has its value`).toBeGreaterThanOrEqual(x + y + z)
      // Measured off the drawing — Amy's row over her parts — not assumed.
      const partPx = (rects(grid)[0][2] / x) * (CELL / grid.x.step)
      for (const l of inParts) {
        expect(2 * labelHalfWidth(l.text), `${where}: "${l.text}" does not fit a part`).toBeLessThanOrEqual(partPx - 1)
      }
    }
  })

  it('refuses a ratio where Cara does not get more than Amy', () => {
    const stage = inv.build(allDraws(inv.parameters)[0])[3]
    // 5 : 3 : 2 and 3 : 2 : 3 give Cara no more than Amy; 2 : 3 : 5 does.
    expect(stage.control!.valid!(50302)).toMatch(/more parts than Amy/)
    expect(stage.control!.valid!(30203)).toMatch(/more parts than Amy/)
    expect(stage.control!.valid!(20305)).toBeNull()
  })
})

describe('what the sections ask about', () => {
  it('brings up no kind of question that is not then tested', () => {
    // Sections 2 and 3 once had asides on a known difference and on going from
    // a fraction back to a ratio, which no check then asked (review,
    // 2026-11-23). Finding parts FROM a known difference is section 4's, so section 2 has no
    // aside on it — its rows only show the gap its own trap is about. Going
    // back from a fraction is in section 3's one card (review, 2026-11-24),
    // with a question of its own (02fc16a0).
    const stages = inv.build(allDraws(inv.parameters)[0])
    expect(stages[1].aside, 'section 2').toBeUndefined()
    expect(stages[2].aside, 'section 3 has its card AND an aside again').toBeUndefined()
    expect(stages[2].naming?.elsewhere, 'section 3').toMatch(/works backwards/)
    expect(stages[2].check?.map(c => c.questionId), 'section 3 does not test going backwards')
      .toContain('02fc16a0-8ec3-4ae8-bd94-630553c05fef')
  })

  it('has algebra only in section 3, under "Using algebra"', () => {
    const stages = inv.build(allDraws(inv.parameters)[0])
    expect(stages[0].conclude!.algebra).toBeUndefined()
    expect(stages[1].conclude!.algebra).toBeUndefined()
    expect(stages[3].conclude!.algebra).toBeUndefined()
    for (const s of stages) if (s.conclude?.algebraLead) expect(s.conclude.algebraLead, s.title).toMatch(/^Using algebra/)
  })

  it('calls them parts, never boxes', () => {
    for (const p of allDraws(inv.parameters).slice(0, 4)) {
      for (const s of inv.build(p)) {
        const text = JSON.stringify([s.ask, s.predict, s.conclude, s.naming, s.aside, s.control?.prompt, s.control?.hint])
        expect(text, s.title).not.toMatch(/\bbox/i)
      }
    }
  })
})

describe('the predictions', () => {
  it('offers three different answers, the first of them right', () => {
    const seen = new Set<string>()
    for (const p of allDraws(inv.parameters)) {
      inv.build(p).forEach((stage, i) => {
        if (seen.has(stage.ask)) return
        seen.add(stage.ask)
        const on = stage.predict!.on
        if (on.kind !== 'choice') throw new Error('choice predictions only')
        expect(new Set(on.options).size, stage.ask).toBe(on.options.length)
        const n = stage.ask.match(/\d+(\.\d+)?/g)!.map(Number)
        const right = on.options[on.correct]
        if (i === 0) {
          const [a, b, total] = [n[1], n[2], n[0]]
          expect(right, stage.ask).toBe(`£${(a * total) / (a + b)} and £${(b * total) / (a + b)}`)
        } else if (i === 1) {
          const [a, b, known] = n
          expect(right, stage.ask).toBe(`£${(a * known) / b}`)
        } else if (i === 2) {
          const [boys, girls] = n
          expect(right, stage.ask).toBe(`${boys}/${boys + girls}`)
        } else {
          const [a, b, c, diff] = n
          expect(right, stage.ask).toBe(`£${(b * diff) / (c - a)}`)
        }
      })
    }
    expect(seen.size).toBe(16)
  })
})

describe('the numbers each section opens on', () => {
  it('never makes one part, or the answer, a number already in the question (2026-12-01)', () => {
    // 3 : 5 sharing £40 made one part £5, the same 5 as Ben's; 2 : 3 : 5 with
    // Cara £12 ahead made Ben's share that same £12, so copying the question's
    // number was right. Two numbers that mean different things read as one —
    // as linear equations' x never equals the number added.
    const problems: string[] = []
    const nums = (t: string) => (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)
    for (const p of allDraws(inv.parameters)) {
      const stages = inv.build(p)
      const check = (i: number, part: number, answer: number[]) => {
        const ask = nums(stages[i].ask)
        if (ask.includes(part)) problems.push(`section ${i + 1}: "${stages[i].ask}" — one part is £${part}`)
        for (const v of answer) {
          if (ask.includes(v)) problems.push(`section ${i + 1}: "${stages[i].ask}" — an answer is £${v}`)
        }
      }
      const s1 = /share £(\d+) in the ratio (\d+) : (\d+)/.exec(stages[0].ask)!.slice(1).map(Number)
      const each1 = s1[0] / (s1[1] + s1[2])
      check(0, each1, [s1[1] * each1, s1[2] * each1])
      const s2 = /ratio (\d+) : (\d+)\. Ben gets £(\d+)/.exec(stages[1].ask)!.slice(1).map(Number)
      const each2 = s2[2] / s2[1]
      check(1, each2, [s2[0] * each2])
      const s4 = /ratio (\d+) : (\d+) : (\d+)\. Cara gets £(\d+) more/.exec(stages[3].ask)!.slice(1).map(Number)
      const each4 = s4[3] / (s4[2] - s4[0])
      check(3, each4, [s4[1] * each4])
    }
    expect([...new Set(problems)]).toEqual([])
  })
})

describe('the working beside the bar (review, 2026-12-24)', () => {
  it('writes = for a part that stops at a penny and ≈ for one that does not', () => {
    const problems: string[] = []
    let read = 0
    for (const f of figures()) {
      for (const text of words(f.grid)) {
        for (const m of text.matchAll(/£([\d.]+) ÷ (\d+) ([=≈]) £([\d.]+)/g)) {
          read++
          const exact = Number(m[1]) / Number(m[2])
          const stops = Math.abs(exact * 100 - Math.round(exact * 100)) < 1e-9
          if (m[3] !== (stops ? '=' : '≈') || Math.abs(Number(m[4]) - exact) > 0.005) problems.push(`${f.where}: ${text}`)
        }
      }
    }
    expect(read).toBeGreaterThan(100)
    expect([...new Set(problems)]).toEqual([])
  })

  it('names the ratio it is about in section 4’s diagnosis, since the figure shows the last try', () => {
    const problems: string[] = []
    for (const p of allDraws(inv.parameters)) {
      const text = JSON.stringify(inv.build(p)[3])
      const m = text.match(/In (\d+) : (\d+) : (\d+), Cara's extra is (\d+) parts/)
      if (!m || Number(m[3]) - Number(m[1]) !== Number(m[4])) problems.push(JSON.stringify(p))
    }
    expect(problems).toEqual([])
  })
})
