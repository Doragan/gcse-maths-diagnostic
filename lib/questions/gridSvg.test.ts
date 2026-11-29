import { describe, it, expect } from 'vitest'
import { gridGeometry, buildGridSvg, buildGridFrame, buildLabelsLayer, labelExtent, CELL, PAD } from './gridSvg'
import type { RenderedAxis, RenderedGrid } from './gridDraw'

const ax = (min: number, max: number, step = 1, label = ''): RenderedAxis => ({ min, max, step, label })

describe('gridGeometry', () => {
  const geo = gridGeometry(ax(0, 4), ax(0, 12))

  it('sizes the viewBox from cols/rows', () => {
    expect(geo.cols).toBe(4)
    expect(geo.rows).toBe(12)
    expect(geo.W).toBe(PAD.left + 4 * CELL + PAD.right)
    expect(geo.H).toBe(PAD.top + 12 * CELL + PAD.bottom)
  })

  it('px/py round-trip through snap', () => {
    // The viewBox position of (2, 5) must snap back to (2, 5).
    expect(geo.snap(geo.px(2), geo.py(5))).toEqual({ x: 2, y: 5 })
    // Origin and far corner too.
    expect(geo.snap(geo.px(0), geo.py(0))).toEqual({ x: 0, y: 0 })
    expect(geo.snap(geo.px(4), geo.py(12))).toEqual({ x: 4, y: 12 })
  })

  it('snap picks the NEAREST lattice point from an off-lattice tap', () => {
    expect(geo.snap(geo.px(2) + CELL * 0.4, geo.py(5))).toEqual({ x: 2, y: 5 })
    expect(geo.snap(geo.px(2) + CELL * 0.6, geo.py(5))).toEqual({ x: 3, y: 5 })
  })

  it('snap clamps just-outside taps and nulls far-outside taps', () => {
    // Slightly left of the plot → clamps to x=0.
    expect(geo.snap(PAD.left - CELL * 0.4, geo.py(3))).toEqual({ x: 0, y: 3 })
    // More than half a cell outside → null.
    expect(geo.snap(PAD.left - CELL, geo.py(3))).toBeNull()
    expect(geo.snap(geo.px(2), PAD.top - CELL)).toBeNull()
  })

  it('respects non-unit steps', () => {
    const g2 = gridGeometry(ax(0, 8, 2), ax(0, 20, 5))
    expect(g2.cols).toBe(4)
    expect(g2.rows).toBe(4)
    expect(g2.snap(g2.px(6), g2.py(15))).toEqual({ x: 6, y: 15 })
  })

  it('snapCell floors to the containing cell, not the nearest lattice point', () => {
    // A tap at 0.7 across cell (2,5) belongs to cell (2,5), even though the
    // nearest lattice point is (3,5).
    expect(geo.snapCell(geo.px(2) + CELL * 0.7, geo.py(5) - CELL * 0.3)).toEqual({ x: 2, y: 5 })
  })

  it('snapCell handles edge cells and is null outside the plot', () => {
    // Just inside the far corner → the last cell (3, 11).
    expect(geo.snapCell(geo.px(4) - 1, geo.py(12) + 1)).toEqual({ x: 3, y: 11 })
    // On the right edge exactly, just BELOW the y=6 gridline → clamped into
    // the last column, cell beneath the line.
    expect(geo.snapCell(geo.px(4), geo.py(6) + 2)).toEqual({ x: 3, y: 5 })
    // Outside → null (no half-cell grace for cells).
    expect(geo.snapCell(PAD.left - 2, geo.py(5))).toBeNull()
    expect(geo.snapCell(geo.px(2), PAD.top - 2)).toBeNull()
  })
})

describe('buildGridSvg', () => {
  const grid: RenderedGrid = {
    mode: 'line',
    x: ax(0, 4, 1, 'x'),
    y: ax(0, 12, 1, 'y'),
    background: '',
    elements: [{ x: 0, y: 3, marks: 1 }, { x: 4, y: 11, marks: 1 }],
    tolerance: 0,
  }

  it('produces a standalone SVG with gridlines, ticks and labels', () => {
    const svg = buildGridSvg(grid)
    expect(svg).toMatch(/^<svg viewBox="0 0 \d+ \d+"/)
    expect(svg).toContain('<line') // gridlines
    expect(svg).toContain('>4<') // an x tick numeral
    expect(svg).toContain('>12<') // a y tick numeral
  })

  // Measured on a real sheet: without this attribute svg2pdf fell back to
  // Times and drew the six diagram labels in serif against helvetica body
  // text. Set on the ROOT so every <text> inherits it — the tests below
  // anchor on '<text x=' and must keep matching.
  it('names a sans font the PDF renderer can resolve', () => {
    expect(buildGridSvg(grid)).toContain('font-family="Helvetica, Arial, sans-serif"')
  })

  it('draws the canonical ghost only when asked', () => {
    expect(buildGridSvg(grid)).not.toContain('circle')
    const withGhost = buildGridSvg(grid, { showCanonical: true })
    expect(withGhost).toContain('circle')
    expect(withGhost).toContain('stroke-dasharray') // ghosted line
  })

  it('draws student points on top', () => {
    const svg = buildGridSvg(grid, { student: [{ x: 1, y: 5 }, { x: 3, y: 9 }] })
    expect((svg.match(/circle/g) ?? []).length).toBe(2)
  })

  it('cells mode renders rects (no markers); ghost cells are dashed outlines', () => {
    const cellsGrid = { ...grid, mode: 'cells', elements: [{ x: 1, y: 2, marks: 1 }, { x: 3, y: 4, marks: 1 }] }
    const student = buildGridSvg(cellsGrid, { student: [{ x: 1, y: 2 }] })
    expect(student).toContain('fill-opacity="0.45"')
    expect(student).not.toContain('circle')
    const ghost = buildGridSvg(cellsGrid, { showCanonical: true })
    expect((ghost.match(/stroke-dasharray/g) ?? []).length).toBe(2)
    expect(ghost).toContain('fill="none"')
  })

  it('polygon mode renders a closed path with vertex markers', () => {
    const polyGrid = { ...grid, mode: 'polygon', elements: [{ x: 1, y: 1, marks: 1 }, { x: 3, y: 1, marks: 1 }, { x: 1, y: 4, marks: 1 }] }
    const svg = buildGridSvg(polyGrid, { student: [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 1, y: 4 }] })
    expect(svg).toMatch(/<path d="M [\d. ]+L [\d. ]+L [\d. ]+ Z"/)
    expect((svg.match(/circle/g) ?? []).length).toBe(3)
  })

  it('bars render as rects rising from the baseline, at their slot width', () => {
    const barGrid: RenderedGrid = {
      mode: 'bars', x: ax(0, 4, 1, ''), y: ax(0, 8, 1, ''), background: '',
      elements: [{ x: 0, y: 3, marks: 1 }, { x: 1, x2: 3, y: 5, marks: 1 }],
      tolerance: 0,
    }
    const svg = buildGridSvg(barGrid, { student: [{ x: 0, y: 3 }, { x: 1, y: 5 }] })
    expect(svg).not.toContain('circle')
    const rects = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)]
      .map(m => m.slice(1).map(Number))
    // Skip the white background rect (x=0,y=0).
    const bars = rects.filter(r => r[0] > 0)
    expect(bars).toHaveLength(2)
    // Default width = one step; the x2 bar spans two steps.
    expect(bars[1][2]).toBeCloseTo(bars[0][2] * 2)
    // Taller bar has the greater height.
    expect(bars[1][3]).toBeGreaterThan(bars[0][3])
  })

  it('bars mode draws the slot boundaries so the columns are visible', () => {
    // Without these the student cannot tell which column a click lands in.
    const barGrid: RenderedGrid = {
      mode: 'bars', x: ax(0, 4, 1, ''), y: ax(0, 8, 1, ''), background: '',
      elements: [{ x: 0, x2: 1, y: 3, marks: 1 }, { x: 2, x2: 4, y: 5, marks: 1 }],
      tolerance: 0,
    }
    // Edges at 0, 1, 2, 4 → four dashed dividers.
    expect((buildGridSvg(barGrid).match(/stroke-dasharray="4 3"/g) ?? []).length).toBe(4)
    // bars_free must NOT get them — there the widths are the answer.
    const free = buildGridSvg({ ...barGrid, mode: 'bars_free' })
    expect(free).not.toContain('stroke-dasharray="4 3"')
  })

  it('bars_free reads each bar\'s width off the point, not the slots', () => {
    const freeGrid: RenderedGrid = {
      mode: 'bars_free', x: ax(0, 40, 10, ''), y: ax(0, 3, 0.5, ''), background: '',
      elements: [{ x: 0, x2: 10, y: 1, marks: 1 }, { x: 20, x2: 40, y: 0.5, marks: 1 }],
      tolerance: 0,
    }
    const svg = buildGridSvg(freeGrid, { student: [{ x: 0, y: 1, x2: 10 }, { x: 20, y: 0.5, x2: 40 }] })
    const bars = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)]
      .map(m => m.slice(1).map(Number)).filter(r => r[0] > 0)
    expect(bars).toHaveLength(2)
    expect(bars[1][2]).toBeCloseTo(bars[0][2] * 2) // 20 wide vs 10 wide
    // A half-drawn bar has no width yet, so it is not drawn as a bar at all.
    const partial = buildGridSvg(freeGrid, { student: [{ x: 0, y: 1 }] })
    expect([...partial.matchAll(/<rect x="([\d.]+)"/g)].map(m => Number(m[1])).filter(x => x > 0)).toHaveLength(0)
  })

  it('number line draws a hollow circle and an arrow ray', () => {
    const nlGrid: RenderedGrid = {
      mode: 'number_line', x: ax(-5, 5, 1, ''), y: ax(0, 0, 1, ''), background: '',
      elements: [{ x: -1, y: 0, marks: 1, style: 'open', dir: 'right' }],
      tolerance: 0,
    }
    const svg = buildGridSvg(nlGrid, { student: [{ x: -1, y: 0, style: 'open', dir: 'right' }] })
    expect(svg).toContain('circle')
    expect(svg).toContain('fill="#ffffff"') // hollow
    expect(svg).toContain('<path d="M') // arrowhead
    // Solid endpoint fills with the colour instead.
    const solid = buildGridSvg(nlGrid, { student: [{ x: -1, y: 0, style: 'closed', dir: 'none' }] })
    expect(solid).not.toContain('<path d="M') // no arrow when dir is none
  })

  it('snapBar identifies the slot and snaps the height', () => {
    const geo2 = gridGeometry(ax(0, 4), ax(0, 8))
    const slots = [{ x: 0 }, { x: 1, x2: 3 }]
    // A tap two-thirds across the wide slot still belongs to that slot.
    expect(geo2.snapBar(geo2.px(2.4), geo2.py(5), slots)).toEqual({ x: 1, y: 5 })
    expect(geo2.snapBar(geo2.px(0.5), geo2.py(3), slots)).toEqual({ x: 0, y: 3 })
    // Outside any declared slot → null.
    expect(geo2.snapBar(geo2.px(3.5), geo2.py(3), slots)).toBeNull()
  })

  it('snapLine ignores the vertical position entirely', () => {
    const geo2 = gridGeometry(ax(-5, 5), ax(0, 0))
    expect(geo2.snapLine(geo2.px(-1))).toEqual({ x: -1, y: 0 })
    // Nearest-value snapping between ticks.
    expect(geo2.snapLine(geo2.px(-1) + CELL * 0.6)).toEqual({ x: 0, y: 0 })
  })

  it('solution overlay renders ONLY on the answer reveal', () => {
    const withSolution: RenderedGrid = { ...grid, solution: '<line x1="0" y1="0" x2="4" y2="8" stroke="#94a3b8"/>' }
    // Not revealed → the working stays hidden.
    expect(buildGridSvg(withSolution)).not.toContain('#94a3b8')
    // Revealed with the answer → the working shows, wrapped in the axis transform.
    const revealed = buildGridSvg(withSolution, { showCanonical: true })
    expect(revealed).toContain('#94a3b8')
    expect(revealed).toContain('scale(') // axis-coordinate group
  })
})

describe('categorical x-axis (bar charts)', () => {
  const axis = (over: Partial<RenderedAxis> = {}): RenderedAxis =>
    ({ min: 0, max: 4, step: 1, label: '', ...over })

  it('centres each category under its own bar, not on a gridline', () => {
    // A bar occupies the space BETWEEN gridlines, so a numeral sitting on a
    // gridline names a boundary. Four bars under "0 1 2 3 4" read as an
    // off-by-one, which is exactly what a student reported.
    const grid = { mode: 'bars', x: axis({ categories: ['Ali', 'Ben', 'Cara', 'Priya'] }), y: axis({ max: 8 }), background: '', elements: [] } as unknown as RenderedGrid
    const svg = buildGridFrame(grid, gridGeometry(grid.x, grid.y))
    const xs = [...svg.matchAll(/<text x="([\d.]+)"[^>]*>(Ali|Ben|Cara|Priya)</g)].map(m => Number(m[1]))
    expect(xs).toHaveLength(4)
    // Half a cell in from the left edge, then one cell apart.
    expect(xs[0]).toBeCloseTo(PAD.left + CELL / 2)
    expect(xs[1] - xs[0]).toBeCloseTo(CELL)
    expect(xs[3] - xs[0]).toBeCloseTo(3 * CELL)
  })

  it('drops the numeric ticks that named the boundaries', () => {
    const grid = { mode: 'bars', x: axis({ categories: ['A', 'B', 'C', 'D'] }), y: axis({ max: 8 }), background: '', elements: [] } as unknown as RenderedGrid
    const svg = buildGridFrame(grid, gridGeometry(grid.x, grid.y))
    // The y-axis still needs its numerals, and its "0" shares this y-band, so
    // select on x too: y ticks sit LEFT of the plot, x labels inside it.
    const belowAxis = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)</g)]
      .filter(m => Number(m[2]) > PAD.top + 8 * CELL && Number(m[1]) >= PAD.left)
      .map(m => m[3])
    expect(belowAxis).toEqual(['A', 'B', 'C', 'D'])
  })

  it('keeps numerals when there are no categories', () => {
    const grid = { mode: 'points', x: axis(), y: axis(), background: '', elements: [] } as unknown as RenderedGrid
    const svg = buildGridFrame(grid, gridGeometry(grid.x, grid.y))
    expect(svg).toContain('>0<')
    expect(svg).toContain('>4<')
  })

  it('escapes author text so an ampersand cannot break the diagram', () => {
    const grid = { mode: 'bars', x: axis({ categories: ['Tom & Jo', 'B', 'C', 'D'] }), y: axis(), background: '', elements: [] } as unknown as RenderedGrid
    const svg = buildGridFrame(grid, gridGeometry(grid.x, grid.y))
    expect(svg).toContain('Tom &amp; Jo')
  })
})

describe('author labels', () => {
  // A background fragment CANNOT carry text: axisCoordGroup flips Y so grids
  // grow upward, which mirrors any <text> inside it. Labels exist so a figure
  // can name a vertex or mark a side length, and they go through px/py into
  // plain viewBox space instead — the same path the tick numerals take.
  const grid = (labels: RenderedGrid['labels']): RenderedGrid => ({
    mode: 'polygon', x: ax(0, 8), y: ax(0, 6),
    background: '<polygon points="1,1 5,1 1,4" stroke="#333" />',
    labels, elements: [], tolerance: 0,
  })

  it('places a label at the axis coordinates given', () => {
    const geo = gridGeometry(ax(0, 8), ax(0, 6))
    const svg = buildGridSvg(grid([{ x: 5, y: 1, text: 'B' }]))
    expect(svg).toContain(`<text x="${geo.px(5)}" y="${geo.py(1)}"`)
    expect(svg).toContain('>B</text>')
  })

  it('draws them upright, never inside the flipped group', () => {
    const svg = buildGridSvg(grid([{ x: 2, y: 2, text: 'A' }]))
    // The label must come AFTER the closing tag of every axis-coord group, so
    // it cannot inherit the Y flip that would mirror it.
    const label = svg.indexOf('>A</text>')
    const lastGroupEnd = svg.lastIndexOf('</g>')
    expect(label).toBeGreaterThan(lastGroupEnd)
  })

  it('sits over the shape rather than under it', () => {
    const svg = buildGridSvg(grid([{ x: 1, y: 1, text: 'A' }]))
    expect(svg.indexOf('>A</text>')).toBeGreaterThan(svg.indexOf('<polygon'))
  })

  it('accepts a nudge, so a label can clear the line it names', () => {
    const geo = gridGeometry(ax(0, 8), ax(0, 6))
    const svg = buildGridSvg(grid([{ x: 3, y: 3, text: '8 cm', dx: 4, dy: -6 }]))
    expect(svg).toContain(`<text x="${geo.px(3) + 4}" y="${geo.py(3) - 6}"`)
  })

  it('escapes author text', () => {
    expect(buildGridSvg(grid([{ x: 1, y: 1, text: 'A & B' }]))).toContain('A &amp; B')
  })

  it('fades a label in at its appear time, and draws one without exactly as before', () => {
    const geo = gridGeometry(ax(0, 8), ax(0, 6))
    const plain = buildLabelsLayer(grid([{ x: 4, y: 3, text: '£1.50' }]), geo)
    expect(plain.startsWith('<text')).toBe(true)
    expect(plain).not.toContain('<animate')
    const timed = buildLabelsLayer(grid([{ x: 4, y: 3, text: '£1.50', appear: 0.75 }]), geo)
    // Hidden until 0.75 s, then a quarter-second fade, on a group around the
    // text — so a stacked fraction's tspans fade as one.
    expect(timed).toBe(`<g><animate attributeName="opacity" dur="1s" fill="freeze" values="0;0;1" keyTimes="0;0.75;1"/>${plain}</g>`)
  })

  it('adds nothing when there are none', () => {
    // Asserted on the layer itself: a tick numeral can sit at the same x as a
    // label would, so searching the whole SVG proves nothing either way.
    const geo = gridGeometry(ax(0, 8), ax(0, 6))
    expect(buildLabelsLayer(grid(undefined), geo)).toBe('')
    expect(buildLabelsLayer(grid([]), geo)).toBe('')
  })

  it('draws {n/d} as a stacked fraction: numerator raised and underlined, denominator under it', () => {
    const geo = gridGeometry(ax(0, 8), ax(0, 6))
    const svg = buildLabelsLayer(grid([{ x: 4, y: 3, text: 'boys {3/8} more' }]), geo)
    expect(svg).toContain('<tspan>boys </tspan>')
    // Never the braces or the slash as written.
    expect(svg).not.toMatch(/\{|3\/8/)
    const num = svg.match(/<tspan[^>]*dy="(-?[\d.]+)"[^>]*text-decoration="underline"[^>]*>3<\/tspan>/)!
    const den = svg.match(/<tspan[^>]*dx="(-[\d.]+)" dy="([\d.]+)"[^>]*>8<\/tspan>/)!
    expect(Number(num[1]), 'the numerator is raised').toBeLessThan(0)
    expect(Number(den[2]), 'the denominator drops below the baseline').toBeGreaterThan(-Number(num[1]))
    expect(Number(den[1]), 'the denominator steps back under the numerator').toBeLessThan(0)
    // And the words after it come back up to the baseline.
    const back = Number(num[1]) + Number(den[2])
    expect(svg).toContain(`<tspan dy="${-back}"> more</tspan>`)
  })

  it('pads the shorter of numerator and denominator, so the line spans both', () => {
    const geo = gridGeometry(ax(0, 8), ax(0, 6))
    const svg = buildLabelsLayer(grid([{ x: 4, y: 3, text: '{1/10}' }]), geo)
    const spans = [...svg.matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map(m => m[1])
    expect(spans[0].length).toBe(spans[1].length)
    expect(spans[0]).toContain(' ')
  })

  it('lets the browser centre a label with a fraction on its point', () => {
    // One text element anchored in the middle: the fonts differ by device, and
    // pieces placed at estimated widths left gaps between words and fractions.
    const geo = gridGeometry(ax(0, 8), ax(0, 6))
    const svg = buildLabelsLayer(grid([{ x: 4, y: 3, text: 'girls {5/8}' }]), geo)
    expect(svg.match(/<text /g)).toHaveLength(1)
    expect(svg).toContain(`<text x="${geo.px(4)}" y="${geo.py(3)}" text-anchor="middle"`)
  })

  it('measures a stacked fraction as narrower and taller than its characters', () => {
    const plain = labelExtent('3/8')
    const stacked = labelExtent('{3/8}')
    expect(stacked.width).toBeLessThan(plain.width)
    expect(stacked.above).toBeGreaterThan(plain.above)
    expect(stacked.below).toBeGreaterThan(plain.below)
    // A label with no fraction is measured and drawn exactly as before.
    expect(plain.width).toBeCloseTo(3 * 6.2, 6)
  })
})

describe('showAxes', () => {
  const base: RenderedGrid = {
    mode: 'cells', x: ax(0, 6, 1, 'x'), y: ax(0, 6, 1, 'y'),
    background: '', elements: [], tolerance: 0,
  }

  it('keeps the squares but drops the furniture', () => {
    // A grid to SHADE needs ruling to count by, and numbering its edges 0…6 is
    // a coordinate system the question never asked for.
    const bare = buildGridSvg({ ...base, showAxes: false })
    expect(bare).toContain('<line')            // gridlines survive
    expect(bare).not.toContain('>x</text>')    // axis title gone
    expect(bare).not.toContain('>6</text>')    // tick numerals gone
  })

  it('defaults to drawing them', () => {
    const full = buildGridSvg(base)
    expect(full).toContain('>x</text>')
    expect(full).toContain('>6</text>')
  })
})
