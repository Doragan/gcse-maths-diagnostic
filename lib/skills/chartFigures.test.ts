import { describe, it, expect } from 'vitest'
import { investigations } from '../../data/investigations'
import type { Block } from '../../data/investigations/types'
import { workedExamples } from '../../data/workedExamples'
import { CELL, PAD, buildGridFrame, gridGeometry, labelExtent } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'
import { allDraws } from './investigation'
import { barChart, barSlot, barToDraw, pictogram } from './chartFigures'
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureWidth } from './figureWidth'

const people = (quarters: (number | null)[], mark?: Parameters<typeof pictogram>[0]['mark']) =>
  pictogram({ key: 8, things: 'people', rows: quarters.map((q, k) => ({ name: `R${k}`, quarters: q })), mark })
const words = (g: RenderedGrid) => (g.labels ?? []).map(l => l.text)
const symbols = (g: RenderedGrid) => [...g.background.matchAll(/data-symbol="(\d)"/g)].map(m => Number(m[1]))

describe('a pictogram', () => {
  it('draws whole, half and quarter symbols, then its key', () => {
    expect(symbols(people([14, 4, 1]))).toEqual([4, 4, 4, 2, 4, 1, 4])
    expect(words(people([14]))).toEqual(['R0', 'Key:', '= 8 people'])
  })

  it('draws a part symbol as that part of the circle, by area', () => {
    for (const q of [1, 2, 3]) {
      const d = new RegExp(`data-symbol="${q}" d="M ([\\d.]+) ([\\d.]+) L ([\\d.]+) ([\\d.]+) A ([\\d.]+) [\\d.]+ 0 (\\d) 1 ([\\d.]+) ([\\d.]+) Z"`)
        .exec(people([q]).background)!.slice(1).map(Number)
      const [cx, cy, x1, y1, r, large, x2, y2] = d
      const turn = (Math.atan2(y2 - cy, x2 - cx) - Math.atan2(y1 - cy, x1 - cx) + 2 * Math.PI) % (2 * Math.PI)
      expect(turn / (2 * Math.PI)).toBeCloseTo(q / 4)
      expect(large).toBe(q > 2 ? 1 : 0)
      expect(Math.hypot(x1 - cx, y1 - cy)).toBeCloseTo(r)
    }
  })

  it('writes what the symbols are worth only as the working finds it, and a ? for a row not drawn', () => {
    expect(words(people([14], { row: 0 }))).not.toContain('8')
    expect(words(people([14], { row: 0, whole: true })).filter(t => t === '8')).toHaveLength(3)
    expect(words(people([14], { row: 0, whole: true }))).not.toContain('4')
    expect(words(people([14], { row: 0, whole: true, part: true }))).toContain('4')
    expect(words(people([8, null]))).toContain('?')
    expect(symbols(people([null]))).toEqual([4])
  })

  it('is plain paper, and says its rows and key in words', () => {
    const g = people([14, 1, 4, null])
    expect(g.showAxes).toBe(false)
    expect(g.showGrid).toBe(false)
    expect(g.alt).toBe('Pictogram. Key: 1 symbol is 8 people. R0: 3 and 1/2 symbols. R1: 1/4 of a symbol. R2: 1 symbol. R3: not drawn yet.')
  })

  it('keeps its key inside the figure', () => {
    for (const things of ['people', 'tickets', 'books']) {
      const g = pictogram({ key: 24, things, rows: [{ name: 'Mon', quarters: 4 }] })
      const { W, px } = gridGeometry(g.x, g.y)
      const key = g.labels!.find(l => l.text.startsWith('='))!
      expect(px(key.x) + labelExtent(key.text).width / 2).toBeLessThan(W)
      const box = /<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)"/.exec(g.background)!.slice(1).map(Number)
      expect(px(box[0])).toBeGreaterThan(0)
      expect(px(box[0] + box[2])).toBeLessThan(W)
      expect(-box[1] * CELL).toBeLessThan(PAD.bottom)
      // And the box goes round its writing, with a little room and no more.
      const room = px(box[0] + box[2]) - (px(key.x) + labelExtent(key.text).width / 2)
      expect(room).toBeGreaterThan(2)
      expect(room).toBeLessThan(CELL)
    }
  })
})

describe('a bar chart', () => {
  const g = barChart({
    scale: { unit: 5, every: 4 }, counts: 'Cakes sold',
    bars: [{ name: 'Mon', squares: 3 }, { name: 'Tue', squares: null }], mark: [0], square: true,
  })
  const ticks = (x: RenderedGrid) => [...buildGridFrame(x, gridGeometry(x.x, x.y)).matchAll(/text-anchor="end"[^>]*>([\d.]+)</g)].map(m => Number(m[1]))

  it('numbers only every so many lines of its scale', () => {
    expect(ticks(g)).toEqual([0, 20, 40])
    // And every line, as before, where nothing says otherwise.
    expect(ticks({ ...g, y: { ...g.y, labelEvery: undefined } })).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40])
  })

  it('stands each bar over its own name, at its height, and leaves a missing one out', () => {
    expect(g.x.categories).toEqual(['', 'Mon', 'Tue', ''])
    expect(g.x.categories![barSlot(0)]).toBe('Mon')
    expect([...g.background.matchAll(/data-bar="(\d)"[^>]* height="(\d+)"/g)].map(m => [m[1], m[2]])).toEqual([['0', '15']])
    expect(words(g)).toEqual(['Cakes sold', '5', '15'])
  })

  it('says its scale and its bars in squares, never in values', () => {
    expect(g.alt).toBe('Bar chart. The scale up the side, cakes sold, is numbered 0, 20, 40, with 4 squares from each number to the next. '
      + 'Mon: 3 squares high. Tue: no bar yet.')
    expect(barChart({ scale: { unit: 5, every: 4 }, counts: 'c', bars: [{ name: 'Wed', squares: 1 }] }).alt).toMatch(/Wed: 1 square high\.$/)
  })

  it('can have its missing bar drawn, in that bar\'s column', () => {
    const d = barToDraw(g, 1, 30)
    expect(d.mode).toBe('bars')
    expect(d.elements).toEqual([{ x: 2, y: 30, marks: 1 }])
    expect(d.x.categories![d.elements[0].x]).toBe('Tue')
  })
})

describe('the size of a figure in the working', () => {
  /** A figure's smallest writing on a 375px phone, where the working leaves it 275px. */
  const onAPhone = (g: RenderedGrid) => (10 * Math.min(275, figureWidth(g))) / gridGeometry(g.x, g.y).W

  it('keeps both charts readable on a phone, and no taller than most of a screen', () => {
    for (const g of [people([8, 6, 14, 16]), barChart({
      scale: { unit: 5, every: 4 }, counts: 'c', bars: ['Mon', 'Tue', 'Wed', 'Thu'].map(name => ({ name, squares: 4 })),
    })]) {
      expect(onAPhone(g)).toBeGreaterThanOrEqual(11)
      const { W, H } = gridGeometry(g.x, g.y)
      expect((figureWidth(g) * H) / W).toBeLessThanOrEqual(FIGURE_HEIGHT + 1)
    }
  })

  it('leaves every other stop\'s pictures, and every lesson\'s, the width they were', () => {
    const read = { examples: 0, lessons: 0 }
    const wrong: string[] = []
    const measure = (from: keyof typeof read, skill: string, b: Block) => {
      if (b.kind !== 'solve' || !b.figure) return
      for (let at = 0; at <= b.steps.length; at++) {
        read[from]++
        const w = figureWidth(b.figure(at))
        if (w !== FIGURE_WIDTH) wrong.push(`${skill}, ${b.label}, ${at} lines: ${w}`)
      }
    }
    for (const we of Object.values(workedExamples)) {
      if (we.skillId === 'simple_charts') continue
      for (const b of we.build(allDraws(we.parameters)[0])) measure('examples', we.skillId, b)
    }
    for (const inv of Object.values(investigations)) {
      for (const stage of inv.build(allDraws(inv.parameters)[0])) for (const b of stage.blocks ?? []) measure('lessons', inv.skillId, b)
    }
    expect(wrong).toEqual([])
    expect(read.examples).toBeGreaterThan(10)
    expect(read.lessons).toBeGreaterThan(5)
  })
})
