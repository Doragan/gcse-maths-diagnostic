import { describe, it, expect } from 'vitest'
import { areaModelGrid, areaModelLayout, regionText, termProduct } from './areaModel'
import type { AreaModel } from './areaModel'
import { gridGeometry, labelExtent } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'

/**
 * The area model: the regions tile the rectangle, the words stay on the figure
 * and off each other, and each region's words stay inside it — at the sizes a
 * lesson would really draw.
 */

const t = (...texts: string[]) => texts.map(text => ({ text }))

/** Every model worth drawing: the four in the PR, and the awkward ones. */
const MODELS: Record<string, AreaModel> = {
  '(x + 3)(x + 2)': { cols: t('x', '3'), rows: t('x', '2'), scale: 'schematic' },
  '(x − 3)(x + 2)': { cols: t('x', '−3'), rows: t('x', '2'), scale: 'schematic' },
  '(2x − 5)(3x − 4)': { cols: t('2x', '−5'), rows: t('3x', '−4'), scale: 'schematic' },
  '23 × 14': { cols: t('20', '3'), rows: t('10', '4'), scale: 'proportional' },
  '2×3: (x + 2)(x² + 3x − 4)': { cols: t('x²', '3x', '−4'), rows: t('x', '2'), scale: 'schematic' },
  '3×3: (x² + 2x − 3)(x² − x + 4)': { cols: t('x²', '2x', '−3'), rows: t('x²', '−x', '4'), scale: 'schematic' },
  '3×3: 234 × 156': { cols: t('200', '30', '4'), rows: t('100', '50', '6'), scale: 'schematic' },
  '3×3: (a + b + c)²': { cols: t('a', 'b', 'c'), rows: t('a', 'b', 'c'), scale: 'schematic' },
  'compound L shape, 8 by 5': { cols: t('5', '3'), rows: t('2', '3'), scale: 'proportional' },
  'fractions': {
    cols: [{ text: 'x' }, { text: '{1/2}' }],
    rows: [{ text: '{2/3}x' }, { text: '4' }],
    regions: [[{ text: '{2/3}x²' }, { text: '{1/3}x' }], [{}, { text: '2' }]],
    scale: 'schematic',
  },
  'long terms': { cols: t('−12x²', '15x'), rows: t('−3x', '7'), scale: 'schematic' },
  'one region': { cols: t('7'), rows: t('4'), scale: 'proportional' },
}

const geo = (g: RenderedGrid) => gridGeometry(g.x, g.y)

/** A label's box in viewBox units, from its measured extent, the way the canvas places it. */
const box = (g: RenderedGrid, l: NonNullable<RenderedGrid['labels']>[number]) => {
  const G = geo(g)
  const e = labelExtent(l.text)
  const cx = G.px(l.x) + (l.dx ?? 0)
  const base = G.py(l.y) + (l.dy ?? 0)
  return { x0: cx - e.width / 2, x1: cx + e.width / 2, y0: base - e.above, y1: base + e.below }
}

describe('termProduct', () => {
  it.each([
    ['x', 'x', 'x²'],
    ['x', '3', '3x'],
    ['3', '2x', '6x'],
    ['x', '−4', '−4x'],
    ['-3', 'x', '−3x'],
    ['−3', '−4', '12'],
    ['2x', '−5', '−10x'],
    ['3x', '2x', '6x²'],
    ['x²', '−x', '−x³'],
    ['−x', '−1', 'x'],
    ['x²', '3x', '3x³'],
    ['y', 'x', 'xy'],
    ['20', '10', '200'],
    ['0.5', 'x', '0.5x'],
    ['2', '0', '0'],
  ])('%s × %s = %s', (a, b, out) => {
    expect(termProduct(a, b)).toBe(out)
  })

  it('leaves what it cannot multiply to the author', () => {
    expect(termProduct('{1/2}', 'x')).toBeNull()
    expect(termProduct('(x + 1)', 'x')).toBeNull()
    expect(termProduct('x + 1', '2')).toBeNull()
    expect(termProduct('', '2')).toBeNull()
  })
})

describe('area model geometry', () => {
  it.each(Object.entries(MODELS))('%s: the regions tile the rectangle exactly', (_, m) => {
    const { xs, ys, x, y } = areaModelLayout(m)
    expect(xs).toHaveLength(m.cols.length + 1)
    expect(ys).toHaveLength(m.rows.length + 1)
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1])
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeLessThan(ys[i - 1])
    // The whole rectangle on the axes.
    expect(xs[0]).toBeGreaterThanOrEqual(x.min)
    expect(xs[xs.length - 1]).toBeLessThanOrEqual(x.max + 1e-9)
    expect(ys[ys.length - 1]).toBeGreaterThanOrEqual(y.min - 1e-9)
    expect(ys[0]).toBeLessThanOrEqual(y.max)
    // Whole squares, so the canvas lays it out without rounding.
    expect(Number.isInteger(x.max) && Number.isInteger(y.max)).toBe(true)

    // Drawn, with every region filled: the fills are exactly the grid of cells,
    // their areas add up to the rectangle's, and the outline is the rectangle.
    const filled = areaModelGrid({ ...m, regions: m.rows.map((_, r) => m.cols.map((__, c) => ({
      ...m.regions?.[r]?.[c], fill: 'light' as const,
    }))) })
    const rects = [...filled.background.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)]
      .map(r => r.slice(1).map(Number))
    const outline = rects.pop()!
    expect(rects).toHaveLength(m.rows.length * m.cols.length)
    const area = rects.reduce((s, [, , w, h]) => s + w * h, 0)
    expect(area).toBeCloseTo(outline[2] * outline[3], 3)
    expect(outline[0]).toBeCloseTo(xs[0], 3)
    expect(outline[2]).toBeCloseTo(xs[xs.length - 1] - xs[0], 3)
    expect(outline[3]).toBeCloseTo(ys[0] - ys[ys.length - 1], 3)
    // No two regions overlap.
    for (let a = 0; a < rects.length; a++) {
      for (let b = a + 1; b < rects.length; b++) {
        const [ax, ay, aw, ah] = rects[a]
        const [bx, by, bw, bh] = rects[b]
        const ox = Math.min(ax + aw, bx + bw) - Math.max(ax, bx)
        const oy = Math.min(ay + ah, by + bh) - Math.max(ay, by)
        expect(ox > 1e-3 && oy > 1e-3).toBe(false)
      }
    }
    // One cut between each pair of columns and each pair of rows.
    const cuts = filled.background.match(/<line /g) ?? []
    expect(cuts).toHaveLength(m.cols.length - 1 + m.rows.length - 1)
  })

  it('draws proportional models to scale, at one scale across and down', () => {
    const { xs, ys } = areaModelLayout(MODELS['23 × 14'])
    const w = (i: number) => xs[i + 1] - xs[i]
    const h = (i: number) => ys[i] - ys[i + 1]
    expect(w(0) / w(1)).toBeCloseTo(20 / 3, 6)
    expect(h(0) / h(1)).toBeCloseTo(10 / 4, 6)
    expect(w(0) / h(0)).toBeCloseTo(20 / 10, 6)
    // The whole thing as big as the room allows: 23 across fills the 10 squares.
    expect(xs[2] - xs[0]).toBeCloseTo(10, 6)
  })

  it('draws the same term the same length across and down, in schematic mode', () => {
    for (const name of ['(x + 3)(x + 2)', '3×3: (a + b + c)²']) {
      const { xs, ys } = areaModelLayout(MODELS[name])
      expect(xs[1] - xs[0]).toBeCloseTo(ys[0] - ys[1], 6)
    }
  })

  it('makes a schematic x longer than a number, and widens a region too small for its words', () => {
    const { xs } = areaModelLayout(MODELS['(x + 3)(x + 2)'])
    expect(xs[1] - xs[0]).toBeGreaterThan(xs[2] - xs[1])
    // A tiny budget: the regions grow to hold their products anyway.
    const tight = areaModelLayout({ ...MODELS['long terms'], fit: { width: 2, height: 2 } })
    expect(tight.xs[1] - tight.xs[0]).toBeGreaterThanOrEqual(labelExtent('36x³').width / 28)
  })

  it('refuses a to-scale model whose regions cannot hold their words', () => {
    // 234 × 156 to scale: the 4 is a sliver.
    expect(() => areaModelGrid({ ...MODELS['3×3: 234 × 156'], scale: 'proportional' }))
      .toThrow(/column "4"/)
    expect(() => areaModelGrid({ cols: t('x', '3'), rows: t('x', '2'), scale: 'proportional' }))
      .toThrow(/"x" has no length/)
    expect(() => areaModelGrid({ cols: [{ text: 'x', size: 0 }], rows: t('2'), scale: 'schematic' }))
      .toThrow(/must be positive/)
  })

  it('takes a size for a term it cannot measure, even to scale', () => {
    const { xs } = areaModelLayout({
      cols: [{ text: 'x', size: 6 }, { text: '3' }], rows: t('4'), scale: 'proportional',
    })
    expect((xs[1] - xs[0]) / (xs[2] - xs[1])).toBeCloseTo(2, 6)
  })
})

describe('area model words', () => {
  const drawn = Object.entries(MODELS).map(([name, m]) => ({ name, m, g: areaModelGrid(m) }))

  it.each(drawn.map(d => [d.name, d] as const))('%s: every label on the figure, none on another', (_, { g }) => {
    const { W, H } = geo(g)
    const ls = g.labels ?? []
    const bs = ls.map(l => box(g, l))
    const problems: string[] = []
    bs.forEach((b, i) => {
      if (!(b.x0 >= 0 && b.x1 <= W && b.y0 >= 0 && b.y1 <= H)) problems.push(`"${ls[i].text}" is off the figure`)
    })
    for (let a = 0; a < bs.length; a++) {
      for (let b = a + 1; b < bs.length; b++) {
        const p = bs[a]
        const q = bs[b]
        if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) {
          problems.push(`"${ls[a].text}" overlaps "${ls[b].text}"`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it.each(drawn.map(d => [d.name, d] as const))('%s: each product inside its own region', (_, { m, g }) => {
    const { xs, ys } = areaModelLayout(m)
    const G = geo(g)
    const ls = g.labels ?? []
    m.rows.forEach((_r, r) => m.cols.forEach((_c, c) => {
      const text = regionText(m, r, c)
      if (!text) return
      const l = ls.find(l => l.text === text && Math.abs(l.x - (xs[c] + xs[c + 1]) / 2) < 1e-3
        && Math.abs(l.y - (ys[r] + ys[r + 1]) / 2) < 1e-3)
      expect(l, `${text} at row ${r}, column ${c}`).toBeDefined()
      const b = box(g, l!)
      expect(b.x0).toBeGreaterThan(G.px(xs[c]))
      expect(b.x1).toBeLessThan(G.px(xs[c + 1]))
      expect(b.y0).toBeGreaterThan(G.py(ys[r]))
      expect(b.y1).toBeLessThan(G.py(ys[r + 1]))
    }))
  })

  it.each(drawn.map(d => [d.name, d] as const))('%s: the edge terms sit clear of the rectangle, beside their own column or row', (_, { m, g }) => {
    const { xs, ys } = areaModelLayout(m)
    const G = geo(g)
    const ls = g.labels ?? []
    m.cols.forEach((col, c) => {
      const l = ls.find(l => l.text === col.text && Math.abs(l.x - (xs[c] + xs[c + 1]) / 2) < 1e-3 && Math.abs(l.y - ys[0]) < 1e-3)
      expect(l, `column ${col.text}`).toBeDefined()
      const b = box(g, l!)
      expect(b.y1).toBeLessThan(G.py(ys[0]) - 2)
      expect(b.x0).toBeGreaterThan(G.px(xs[c]))
      expect(b.x1).toBeLessThan(G.px(xs[c + 1]))
    })
    m.rows.forEach((row, r) => {
      const l = ls.find(l => l.text === row.text && Math.abs(l.x - xs[0]) < 1e-3 && Math.abs(l.y - (ys[r] + ys[r + 1]) / 2) < 1e-3)
      expect(l, `row ${row.text}`).toBeDefined()
      const b = box(g, l!)
      expect(b.x1).toBeLessThan(G.px(xs[0]) - 2)
      expect(b.y0).toBeGreaterThan(G.py(ys[r]))
      expect(b.y1).toBeLessThan(G.py(ys[r + 1]))
    })
  })

  it('writes the products, negatives with a real minus sign', () => {
    const texts = (areaModelGrid(MODELS['(x − 3)(x + 2)']).labels ?? []).map(l => l.text)
    expect(texts).toEqual(['x', '−3', 'x', '2', 'x²', '−3x', '2x', '−6'])
  })

  it('draws stacked fractions, centred by their own height', () => {
    const g = areaModelGrid(MODELS.fractions)
    const half = g.labels!.find(l => l.text === '{1/2}')!
    const plain = g.labels!.find(l => l.text === 'x' && l.dy! < 0)!
    // Both column labels sit clear of the top edge, the fraction lifted further for its denominator.
    expect(half.dy!).toBeLessThan(plain.dy!)
    // Its region's own product, worked out where the terms are simple: 4 × x.
    expect(g.labels!.some(l => l.text === '4x')).toBe(true)
  })

  it('leaves a hidden region or edge blank, for the student to fill', () => {
    const g = areaModelGrid({
      cols: [{ text: 'x' }, { text: '5', hidden: true }],
      rows: t('x', '2'),
      regions: [[{ hidden: true }], [undefined, { text: '?' }]],
      scale: 'schematic',
    })
    expect((g.labels ?? []).map(l => l.text)).toEqual(['x', 'x', '2', '5x', '2x', '?'])
  })

  it('tones like terms alike, and fills a region only when asked', () => {
    const tone = '#c2410c'
    const g = areaModelGrid({
      ...MODELS['(x + 3)(x + 2)'],
      regions: [[{}, { tone }], [{ tone }, { fill: 'shaded' }]],
    })
    const fills = [...g.background.matchAll(/fill="(#[0-9a-f]+)" fill-opacity="([\d.]+)"/g)].map(f => [f[1], f[2]])
    expect(fills).toEqual([[tone, '0.16'], [tone, '0.16'], ['#2563eb', '0.45']])
  })
})

describe('area model reveal', () => {
  it('brings the regions in one at a time, row by row, words with their regions', () => {
    const m: AreaModel = {
      ...MODELS['(x + 3)(x + 2)'],
      regions: [[{ fill: 'light' }, { fill: 'light' }], [{ fill: 'light' }, { fill: 'light' }]],
      reveal: { start: 0.5, every: 1 },
    }
    const g = areaModelGrid(m)
    const products = (g.labels ?? []).filter(l => l.appear !== undefined)
    expect(products.map(l => [l.text, l.appear])).toEqual([['x²', 0.5], ['3x', 1.5], ['2x', 2.5], ['6', 3.5]])
    // Edge terms are there from the start.
    expect((g.labels ?? []).filter(l => l.appear === undefined).map(l => l.text)).toEqual(['x', '3', 'x', '2'])
    // Each fill fades in, and its finished state is its own attributes: no
    // opacity set on the rect, so a still figure (print, reduced motion) shows it whole.
    const rects = g.background.match(/<rect [^>]*>(<animate[^>]*\/>)?/g)!
    expect(rects.slice(0, 4).every(r => r.includes('<animate') && !/ opacity=/.test(r))).toBe(true)
  })

  it('goes column by column when asked, and lets a region keep its own time', () => {
    const g = areaModelGrid({
      ...MODELS['(x + 3)(x + 2)'],
      regions: [[undefined, { labelAppear: 9 }]],
      reveal: { by: 'column', start: 0, every: 1 },
    })
    const at = Object.fromEntries((g.labels ?? []).filter(l => l.appear !== undefined).map(l => [l.text, l.appear]))
    expect(at).toEqual({ 'x²': 0, '2x': 1, '3x': 9, '6': 3 })
  })

  it('draws everything at once without a reveal', () => {
    const g = areaModelGrid(MODELS['23 × 14'])
    expect(g.background).not.toContain('<animate')
    expect((g.labels ?? []).every(l => l.appear === undefined)).toBe(true)
  })
})
