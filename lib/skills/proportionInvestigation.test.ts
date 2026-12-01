import { describe, it, expect } from 'vitest'
import { proportionInvestigation as inv, BUILD_START, BUILD_STEP } from '../../data/investigations/proportion'
import { allDraws, controlValues, inputBase, joinInputs, splitInputs, readNumber, tableTargetResponse, tableMultiplierResponse, tableCellResponse, tableBackPeopleResponse } from './investigation'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'

/**
 * Proportion. Sections 1 and 3 draw rows of items with what one costs in every
 * box; sections 2 and 4 are tables. Every number the student is shown is
 * checked against the arithmetic it claims, for every value every section
 * allows — the argument is that the boxes are all the same, and a box that
 * says the wrong price would be the one thing the student believes.
 */

/** Each section's stage, once per scenario. */
function stages(section: number) {
  const seen = new Set<string>()
  return allDraws(inv.parameters)
    .map(p => inv.build(p)[section])
    .filter(s => (seen.has(s.ask) ? false : (seen.add(s.ask), true)))
}

const rects = (g: RenderedGrid) =>
  [...g.background.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/g)].map(m => m.slice(1).map(Number))
const words = (g: RenderedGrid) => (g.labels ?? []).map(l => l.text)
/**
 * Section 3's packs, read off its question, which sets them out a line each:
 * [whole match, rolls in A, A's price in £, rolls in B, B's price in £].
 */
const packs = (ask: string): number[] =>
  ask.match(/\nPack A: (\d+) rolls for £(\d+\.\d\d)\nPack B: (\d+) rolls for £(\d+\.\d\d)\n/)!.map(Number)

/** A number as the page prints it, thousands comma, unit and all: "1,500 g" → 1500. */
const num = (s: string) => Number(s.replace(/[^\d.]/g, ''))
const BOX = 7.2
const boxPx = BOX * (CELL / 6)
const figureWidthPx = (g: RenderedGrid) => (g.x.max - g.x.min) * (CELL / g.x.step)

/** Every label inside the figure's width, and every value inside its box. */
function expectFits(where: string, g: RenderedGrid, inBoxes: readonly string[]) {
  for (const w of words(g)) {
    expect(2 * labelHalfWidth(w), `${where}: "${w}" is wider than the figure`).toBeLessThanOrEqual(figureWidthPx(g))
  }
  for (const t of inBoxes) {
    expect(2 * labelHalfWidth(t), `${where}: "${t}" does not fit an item's box`).toBeLessThanOrEqual(boxPx - 1)
  }
}

describe('the words', () => {
  it('never ends a sentence on "…." — a number that does not stop, then a full stop', () => {
    for (const p of allDraws(inv.parameters)) {
      for (const stage of inv.build(p)) {
        const on = stage.predict?.on
        const text = [stage.ask, ...(stage.predict?.explain ?? []), stage.predict?.right ?? '',
          ...(on?.kind === 'choice' ? on.wrong : []),
          ...(stage.blocks ?? []).flatMap(b => (b.kind === 'compare' ? [...b.question.wrong, ...b.explain]
            : b.kind === 'ratioTable' ? b.after : []))]
        for (const t of text) expect(t, stage.ask).not.toMatch(/…\./)
      }
    }
  })
})

describe('the row being worked out builds itself (review lessons, 2026-11-29)', () => {
  it('grows from the left, each price arriving as the edge reaches its box, then the total', () => {
    const problems: string[] = []
    let checked = 0
    for (const section of [0, 2]) {
      for (const stage of stages(section)) {
        const c = stage.control!
        for (const v of controlValues(c)) {
          const where = `${stage.ask} — ${v}`
          const g = c.render!([v], 0)
          const end = BUILD_START + BUILD_STEP * v
          // One row grows, the one being worked out, and it is the only animation.
          const grows = [...g.background.matchAll(/attributeName="width" dur="([\d.]+)s"/g)].map(m => Number(m[1]))
          if (grows.length !== 1 || Math.abs(grows[0] - end) > 1e-3) problems.push(`${where}: grows ${JSON.stringify(grows)}, not once to ${end}`)
          const timed = (g.labels ?? []).filter(l => l.appear !== undefined)
          // Its boxes' prices, in order along the row, each when the edge gets there.
          const boxes = timed.filter(l => l.dx === undefined && l.dy === 4).sort((p, q) => p.x - q.x)
          if (boxes.length !== v) problems.push(`${where}: ${boxes.length} timed prices for ${v} boxes`)
          boxes.forEach((l, j) => {
            if (Math.abs(l.x - (j + 0.5) * BOX) > 1e-6) problems.push(`${where}: price ${j} at x ${l.x}`)
            if (Math.abs(l.appear! - (BUILD_START + BUILD_STEP * (j + 0.5))) > 1e-9) problems.push(`${where}: price ${j} at ${l.appear}s`)
          })
          // Everything else timed — the total, the working line about the row —
          // waits for the row to finish, and nothing outlasts it.
          for (const l of timed.filter(l => !boxes.includes(l))) {
            if (Math.abs(l.appear! - end) > 1e-9) problems.push(`${where}: "${l.text}" at ${l.appear}s, row done at ${end}s`)
          }
          if (timed.length !== v + (section === 0 ? 2 : 1)) problems.push(`${where}: ${timed.length} timed labels`)
          checked++
        }
      }
    }
    expect(problems.slice(0, 5)).toEqual([])
    expect(checked).toBe(2 * 4 * 8)
  })
})

describe('section 1: the price split down, a step at a time (review, 2026-11-29)', () => {
  it('shows the whole price as one bar, then that bar cut into a price each, then the pens wanted', () => {
    for (const stage of stages(0)) {
      const [, n, total] = stage.ask.match(/^(\d+) pens cost £(\d+(?:\.\d+)?)\./)!.map(Number)
      const each = total / n
      const price = `£${each.toFixed(2).replace(/\.00$/, '')}`
      const c = stage.control!
      expect(c.steps, stage.ask).toHaveLength(3)

      // 1: one bar, the given price in it, no boxes and nothing else drawn.
      const whole = c.render!([], 0, undefined, 0)
      expect(rects(whole).map(r => +r[2].toFixed(4)), stage.ask).toEqual([+(n * BOX).toFixed(4)])
      expect(whole.background, stage.ask).not.toMatch(/<line/)
      expect(words(whole), stage.ask).toContain(`£${total.toFixed(2).replace(/\.00$/, '')}`)
      expect(words(whole).filter(w => w === price), stage.ask).toHaveLength(n === 1 ? 1 : 0)

      // 2: the same bar, its cuts fading in, then each box's price in turn, then
      // the line that says what one pen costs — and still no second row.
      const split = c.render!([], 0, undefined, 1)
      expect(rects(split).length, stage.ask).toBe(2)   // the bar, and the outline carrying the cuts
      expect(split.background, stage.ask).toMatch(/attributeName="opacity"/)
      const prices = (split.labels ?? []).filter(l => l.text === price).sort((p, q) => p.x - q.x)
      expect(prices.map(l => l.appear !== undefined), stage.ask).toEqual(prices.map(() => true))
      for (let j = 1; j < prices.length; j++) expect(prices[j].appear!, stage.ask).toBeGreaterThan(prices[j - 1].appear!)
      const line = (split.labels ?? []).find(l => l.text.startsWith('One pen:'))!
      expect(line.appear!, stage.ask).toBeGreaterThan(prices[prices.length - 1].appear!)
      expect(words(split).some(w => /pens?$/.test(w) && !/cost/.test(w)), `${stage.ask}: a second row`).toBe(false)

      // 3: the finished figure, as before this was stepped.
      expect(JSON.stringify(c.render!([], 0, undefined, 2))).toBe(JSON.stringify(c.render!([], 0)))
    }
  })
})

describe('section 1: going through one', () => {
  it('draws the row you were told about and the row you want, the same price in every box', () => {
    let checked = 0
    for (const stage of stages(0)) {
      const [, n, total] = stage.ask.match(/^(\d+) pens cost £(\d+(?:\.\d+)?)\./)!.map(Number)
      const each = total / n
      const c = stage.control!
      for (const v of controlValues(c)) {
        const where = `${stage.ask} — ${v} pens`
        const g = c.render!([v], 0)
        expect(rects(g).map(r => +r[2].toFixed(4)), where).toEqual([n, v].map(k => +(k * BOX).toFixed(4)))
        const price = `£${each.toFixed(2).replace(/\.00$/, '')}`
        const inBoxes = words(g).filter(w => w === price)
        expect(inBoxes.length, `${where}: not every pen has its price`).toBeGreaterThanOrEqual(n + v)
        // The row's total is v times the price of one, to the penny.
        const after = words(g).filter(w => /^£[\d.]+$/.test(w) && w !== price)
        const totals = after.length ? after : [price]
        expect(totals.some(t => Math.abs(Number(t.slice(1)) - v * each) < 0.005), where).toBe(true)
        expect(c.row!(v)[2], `${where}: cost ÷ pens is not the price of one`).toBe(price)
        expectFits(where, g, inBoxes)
        checked++
      }
    }
    expect(checked).toBe(4 * 8)
  })

  it('never lets the additive answer equal the right one', () => {
    for (const stage of stages(0)) {
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('section 1 predicts from options')
      expect(new Set(on.options).size, stage.ask).toBe(3)
    }
  })
})

describe('section 2: scaling a recipe (rebuilt at review, 2026-11-30)', () => {
  /** The recipe a section 2 asks about: [people, flour, milk, eggs, people wanted]. */
  const recipe = (ask: string) => ask
    .match(/recipe for (\d+) people uses (\d+) g of flour, (\d+) ml of milk and (\d+) eggs\.\nHow much of each is needed for (\d+) people/)!
    .slice(1).map(Number)

  it('opens on the two cooks, then the table the student builds — no prediction, no try-it', () => {
    for (const stage of stages(1)) {
      expect(stage.predict, stage.ask).toBeUndefined()
      expect(stage.control, stage.ask).toBeUndefined()
      expect(stage.blocks!.map(b => b.kind), stage.ask).toEqual(['compare', 'ratioTable'])
    }
  })

  it('gives Sam the change in people added to every amount, and Ali the same multiplier for every one', () => {
    for (const stage of stages(1)) {
      const [n, flour, milk, eggs, m] = recipe(stage.ask)
      const cooks = stage.blocks![0]
      if (cooks.kind !== 'compare') throw new Error('expected the two cooks')
      // Grams print with a thousands comma: "1,200 g".
      const [sam, ali] = cooks.methods.map(c => c.lines.map(l => Number(l.line.replace(/,/g, '').match(/([\d.]+)/)![1])))
      expect(sam, stage.ask).toEqual([flour, milk, eggs].map(v => v + m - n))
      ali.forEach((v, r) => expect(v, stage.ask).toBeCloseTo([flour, milk, eggs][r] * m / n, 9))
    }
  })

  it('makes the reason true for every recipe: Ali keeps the mix, Sam more than doubles the eggs', () => {
    for (const stage of stages(1)) {
      const [n, flour, , eggs, m] = recipe(stage.ask)
      const gap = m - n
      // The same flour to every egg, scaled; a different one, added.
      expect((flour * m / n) / (eggs * m / n), stage.ask).toBeCloseTo(flour / eggs, 9)
      expect((flour + gap) / (eggs + gap), stage.ask).toBeLessThan((flour / eggs) / 2)
      // "Adding more than doubles the eggs": gap ≥ eggs.
      expect(gap, stage.ask).toBeGreaterThanOrEqual(eggs)
      // No number standing in for two: the eggs are neither the people added nor the people wanted.
      expect([gap, m], stage.ask).not.toContain(eggs)
    }
  })

  it('uses a multiplier that stops, named in Ali\'s line, and whole amounts for Ali (review, 2026-11-30)', () => {
    for (const stage of stages(1)) {
      const [n, flour, milk, eggs, m] = recipe(stage.ask)
      const k = m / n
      expect(Math.abs(k * 100 - Math.round(k * 100)), `${stage.ask}: × ${k}`).toBeLessThan(1e-9)
      for (const v of [flour, milk, eggs]) expect(Number.isInteger(v * k), `${stage.ask}: ${v} × ${k}`).toBe(true)
      const cooks = stage.blocks![0]
      if (cooks.kind !== 'compare') throw new Error('expected the two cooks')
      expect(cooks.methods[1].name, stage.ask).toContain(`multiplies every amount by ${+k.toFixed(2)}`)
      // And the table takes the same multiplier, typed either way.
      const table = stage.blocks![1]
      if (table.kind !== 'ratioTable') throw new Error('expected the table')
      expect(tableMultiplierResponse(table, k).right, stage.ask).toBe(true)
      expect(tableMultiplierResponse(table, readNumber(`${m} ÷ ${n}`)!).right, stage.ask).toBe(true)
    }
  })

  it('starts the table on the recipe and aims it at the people wanted', () => {
    for (const stage of stages(1)) {
      const [n, flour, milk, eggs, m] = recipe(stage.ask)
      const table = stage.blocks![1]
      if (table.kind !== 'ratioTable') throw new Error('expected the table')
      expect([...table.start], stage.ask).toEqual([n, flour, milk, eggs])
      expect(table.target, stage.ask).toBe(m)
      expect(table.rows.map(r => r.name)).toEqual(['people', 'flour', 'milk', 'eggs'])
    }
  })

  it('marks the new column right only at the recipe × the multiplier, and names Sam\'s way in it', () => {
    const problems: string[] = []
    for (const stage of stages(1)) {
      const [n, flour, milk, eggs, m] = recipe(stage.ask)
      const table = stage.blocks![1]
      if (table.kind !== 'ratioTable') continue
      if (!tableTargetResponse(table, m).right) problems.push(`${stage.ask}: ${m} people refused`)
      ;[flour, milk, eggs].forEach((v, k) => {
        const r = k + 1
        if (!tableCellResponse(table, r, (v * m) / n).right) problems.push(`${stage.ask}: row ${r} right refused`)
        if (tableCellResponse(table, r, v + m - n).misconception !== 'added_instead_of_operating') {
          problems.push(`${stage.ask}: row ${r} Sam's way not named`)
        }
      })
    }
    expect(problems).toEqual([])
  })

  it('names every amount in the other routes correctly', () => {
    for (const stage of stages(1)) {
      const [n, flour, , eggs, m] = recipe(stage.ask)
      const table = stage.blocks![1]
      if (table.kind !== 'ratioTable') throw new Error('expected the table')
      expect(table.after[0], stage.ask).toContain(`${flour} ÷ ${n} = ${flour / n} g`)
      expect(table.after[0], stage.ask).toContain(`= ${flour * m / n} g`)
      expect(table.after[0], stage.ask).toContain(`${eggs} ÷ ${n} = ${eggs / n} of an egg`)
    }
  })

  it('checks the recipe forwards, then backwards', () => {
    for (const stage of stages(1)) {
      expect(stage.check!.map(c => c.questionId)).toEqual([
        'a653ffa7-038e-434e-90a5-d692e9fa8675',
        '5f25e590-4ab3-4f49-8cb4-43c7cbcc31c1',
      ])
      expect(stage.check![1].note).toMatch(/backwards/)
    }
  })
})

describe('round of review, 2026-11-30', () => {
  it('never makes the best-buy question, or any size of pack B tried, a tie', () => {
    const problems: string[] = []
    for (const stage of stages(2)) {
      const on = stage.predict!.on
      if (on.kind === 'choice' && on.options[on.correct] === 'They are the same value') problems.push(`${stage.ask}: a tie`)
      for (const v of controlValues(stage.control!)) {
        if (stage.control!.row!(v)[3] === 'the same') problems.push(`${stage.ask}: ${v} rolls ties`)
      }
    }
    expect(problems).toEqual([])
  })

  it('ends section 2\'s table with a column read backwards, from flour to people (2026-12-01)', () => {
    for (const stage of stages(1)) {
      const [, n, flour, m] = stage.ask
        .match(/recipe for (\d+) people uses (\d+) g of flour.*\nHow much of each is needed for (\d+) people/)!.map(Number)
      const table = stage.blocks![1]
      if (table.kind !== 'ratioTable') throw new Error('expected the table')
      const back = table.back!
      expect(back.row, stage.ask).toBe(1)
      expect(Number.isInteger(back.amount), `${stage.ask}: ${back.amount} g`).toBe(true)
      const k = back.amount / flour
      const people = n * k
      expect(Math.abs(k * 100 - Math.round(k * 100)), `${stage.ask}: × ${k}`).toBeLessThan(1e-9)
      expect(Number.isInteger(people), `${stage.ask}: ${people} people`).toBe(true)
      expect([n, m], stage.ask).not.toContain(people)
      expect(tableBackPeopleResponse(table, people).right, stage.ask).toBe(true)
    }
  })

  it('gives section 2\'s table a column of the student\'s own', () => {
    for (const stage of stages(1)) {
      const table = stage.blocks![1]
      if (table.kind !== 'ratioTable') throw new Error('expected the table')
      expect(table.own?.max, stage.ask).toBe(30)
    }
  })

  it('shows, in section 4, stocks where the ingredient you have least of is NOT the one to run out', () => {
    const problems: string[] = []
    for (const stage of stages(3)) {
      const [, fl, bu] = stage.ask.match(/uses ([\d,]+) g of flour and ([\d,]+) g of butter/)!.map(x => Number(x.replace(/,/g, '')))
      const slot = stage.conclude!.slots[0]
      expect(slot.options).toContain('the ingredient you have least of')
      const diag = slot.diagnosis[slot.options.indexOf('the ingredient you have least of')]
      const [, f, b] = diag.match(/With ([\d,]+) g of flour and ([\d,]+) g of butter/)!.map(x => Number(x.replace(/,/g, '')))
      const less = f < b ? 'flour' : 'butter'
      const first = b / bu < f / fl ? 'butter' : 'flour'
      if (less === first) problems.push(`${stage.ask}: less of ${less}, and it does run out first`)
      if (!diag.includes(`there is less ${less}`) || !diag.includes(`The ${first} runs out first`)) problems.push(`${stage.ask}: ${diag}`)
      // A suggestion takes the student to the same stocks, inside the domain.
      const c = stage.control!
      if (!c.suggest!.some(v => splitInputs(v, 2, inputBase(c)).join(',') === `${f},${b}`)) problems.push(`${stage.ask}: not suggested`)
      if (![f, b].every(x => x >= 10 && x <= 1500 && x % 10 === 0)) problems.push(`${stage.ask}: ${f}, ${b} outside the domain`)
    }
    expect(problems).toEqual([])
  })
})

describe('section 3: best buys', () => {
  it('decides from the price of one, and shows two different prices whenever one pack wins', () => {
    let checked = 0
    for (const stage of stages(2)) {
      const [, a, pa, , pb] = packs(stage.ask)
      const c = stage.control!
      for (const v of controlValues(c)) {
        const where = `${stage.ask} — ${v} rolls in B`
        const [, oneA, oneB, verdict] = c.row!(v)
        const exact = pa / a - pb / v
        const want = Math.abs(exact) < 1e-9 ? 'the same' : exact > 0 ? 'pack B' : 'pack A'
        expect(verdict, where).toBe(want)
        if (want !== 'the same') expect(oneA, `${where}: rounding hides the difference`).not.toBe(oneB)
        const g = c.render!([v], 0)
        expect(rects(g).map(r => +r[2].toFixed(4)), where).toEqual([a, v].map(k => +(k * BOX).toFixed(4)))
        const inBoxes = words(g).filter(w => w === oneA || w === oneB)
        expect(inBoxes.length, `${where}: not every roll has its price`).toBeGreaterThanOrEqual(a + v)
        expect(words(g).some(w => w.includes(want === 'the same' ? 'The same value' : `Pack ${want.slice(-1)} is better`)), where).toBe(true)
        expectFits(where, g, inBoxes)
        checked++
      }
    }
    expect(checked).toBe(4 * 8)
  })

  it('can always be made to flip, so the rule can open', () => {
    for (const stage of stages(2)) {
      expect(stage.control!.coverage(controlValues(stage.control!)), stage.ask).toBeNull()
    }
  })

  it('says what a wrong pick was, and leaves the working to the explanation', () => {
    // The working once sat in every wrong response as well as under it, and
    // printed twice on the page.
    for (const stage of stages(2)) {
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('section 3 predicts from options')
      const [, a, pa, b, pb] = packs(stage.ask)
      on.wrong.forEach((w, i) => {
        if (i === on.correct) return
        expect(w, stage.ask).not.toMatch(/÷/)
        if (i === 2) return
        // A pack picked wrongly is the cheaper one with fewer rolls, or the
        // dearer one with more — what its response claims.
        const [mine, theirs, myPrice, theirPrice] = i === 0 ? [a, b, pa, pb] : [b, a, pb, pa]
        if (/cheaper PACK/.test(w)) expect(myPrice < theirPrice && mine < theirs, `${stage.ask}: ${w}`).toBe(true)
        else expect(myPrice > theirPrice && mine > theirs, `${stage.ask}: ${w}`).toBe(true)
      })
    }
  })

  it('marks the prediction the same way the table decides', () => {
    for (const stage of stages(2)) {
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('section 3 predicts from options')
      const b = packs(stage.ask)[3]
      const verdict = stage.control!.row!(b)[3]
      expect(on.options[on.correct], stage.ask)
        .toBe(verdict === 'the same' ? 'They are the same value' : `Pack ${verdict.slice(-1)}`)
    }
  })
})

describe('section 4: the most you can make, from both stocks', () => {
  /** Section 4's numbers, read off its question: per batch and in stock. */
  const read = (ask: string) => {
    const [, fl, bu, F, B] = ask
      .match(/uses ([\d,]+) g of flour and ([\d,]+) g of butter\. Sam has ([\d,]+) g of flour and ([\d,]+) g of butter/)!
      .map(num)
    return { fl, bu, F, B }
  }

  it('takes the smaller number of batches, rounded down, for every pair of stocks', () => {
    // Collected, not expected one by one: 22,500 pairs a scenario.
    const problems: string[] = []
    let checked = 0
    for (const stage of stages(3)) {
      const { fl, bu } = read(stage.ask)
      const c = stage.control!
      for (const v of controlValues(c)) {
        const [f, b] = splitInputs(v, 2, inputBase(c))
        const [flour, butter, byFlour, byButter, whole] = c.row!(v)
        if (num(flour) !== f || num(butter) !== b) problems.push(`${stage.ask}: ${v} reads as ${flour}, ${butter}`)
        if (Math.abs(Number(byFlour.replace('…', '')) - f / fl) > 0.005) problems.push(`${stage.ask}: ${f} g flour → ${byFlour}`)
        if (Math.abs(Number(byButter.replace('…', '')) - b / bu) > 0.005) problems.push(`${stage.ask}: ${b} g butter → ${byButter}`)
        if (Number(whole) !== Math.floor(Math.min(f / fl, b / bu))) problems.push(`${stage.ask}: ${f}, ${b} → ${whole}`)
        checked++
      }
    }
    expect(problems.slice(0, 5)).toEqual([])
    expect(checked).toBe(4 * 150 * 150)
  })

  it('keeps grams of 1,500 in a box, and gets both stocks back', () => {
    const c = stages(3)[0].control!
    expect(c.inputs).toEqual(['flour', 'butter'])
    expect(inputBase(c)).toBe(10000)
    for (const [f, b] of [[10, 10], [1500, 10], [10, 1500], [1500, 1500], [990, 1000]]) {
      const v = joinInputs([f, b], inputBase(c))
      expect(splitInputs(v, 2, inputBase(c))).toEqual([f, b])
    }
  })

  it('has the right answer, the other ingredient and rounding up as three different options', () => {
    for (const stage of stages(3)) {
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('section 4 predicts from options')
      expect(new Set(on.options).size, stage.ask).toBe(3)
      const { F, B } = read(stage.ask)
      const c = stage.control!
      expect(on.options[on.correct], stage.ask).toBe(`${c.row!(joinInputs([F, B], inputBase(c)))[4]} batches`)
    }
  })

  it('opens the rule only once each ingredient has run out first, and the hints do both', () => {
    for (const stage of stages(3)) {
      const c = stage.control!
      const at = (f: number, b: number) => joinInputs([f, b], inputBase(c))
      expect(c.coverage([at(1500, 10)]), stage.ask).toMatch(/flour run out first/)
      expect(c.coverage([at(10, 1500)]), stage.ask).toMatch(/butter run out first/)
      expect(c.coverage([at(1500, 10), at(10, 1500)]), stage.ask).toBeNull()
      // The two suggestions alone open it, in every scenario, and each makes
      // at least one batch.
      expect(c.coverage([...(c.suggest ?? [])]), stage.ask).toBeNull()
      for (const v of c.suggest ?? []) expect(Number(c.row!(v)[4]), stage.ask).toBeGreaterThanOrEqual(1)
      // Amounts, so named with their unit rather than set out as a ratio.
      expect(c.inputUnit, stage.ask).toBe('g')
    }
  })
})
