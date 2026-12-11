import { describe, it, expect } from 'vitest'
import {
  parsePlaceNumber, placeDigits, placeHeadings, placeText, placeTimeline, placeValueGrid, placeValueLayout,
  powerNumeral, powerOfTen,
} from './placeValue'
import type { PlaceValueStrip } from './placeValue'
import { CELL, gridGeometry, labelExtent } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'

/**
 * The place-value strip: the columns tile the strip, the point stays put, the
 * digits land in the right columns after a shift — and the picture a still
 * figure shows (print, reduced motion) is the finished one.
 */

const cols = (high: number, low: number) => ({ high, low })

/** Every strip worth drawing: the four in the PR, and the awkward ones. */
const MODELS: Record<string, PlaceValueStrip> = {
  '3.4 × 100': { columns: cols(3, -2), headings: 'words', number: '3.4', shift: { by: 2, label: '× 100' } },
  '5600 ÷ 1000': { columns: cols(3, -3), headings: 'numerals', number: '5600', shift: { by: -3, label: '÷ 1000' } },
  '4.5 × 10⁻³': { columns: cols(1, -4), headings: 'powers', number: '4.5', shift: { by: -3, label: '× 10⁻³' } },
  '250 cm → 2.5 m': {
    columns: cols(2, -2), headings: 'short', number: '250', unit: 'cm',
    shift: { by: -2, label: 'cm → m', unit: 'm', stacked: true },
  },
  '0.045 × 1000': { columns: cols(3, -3), headings: 'short', number: '0.045', shift: { by: 3, label: '× 1000' } },
  '7 × 1000': { columns: cols(3, 0), headings: 'numerals', number: '7', shift: { by: 3, label: '× 1000' } },
  '1.05 × 10': { columns: cols(2, -2), headings: 'words', number: '1.05', shift: { by: 1, label: '× 10' } },
  '0.6 ÷ 100': { columns: cols(0, -3), headings: 'numerals', number: '0.6', shift: { by: -2, label: '÷ 100' } },
  '3.2 km → m, one strip': {
    columns: cols(3, -1), headings: 'short', number: '3.2', unit: 'km', shift: { by: 3, label: 'km → m', unit: 'm' },
  },
  'no shift': { columns: cols(2, -2), headings: 'words', number: '30.05' },
  'fraction headings': {
    columns: cols(1, -2), headings: ['10', '1', '{1/10}', '{1/100}'], number: '2.07', shift: { by: 1, label: '× 10' },
  },
}

/** What each shift ends at. */
const RESULTS: Record<string, string> = {
  '3.4 × 100': '340',
  '5600 ÷ 1000': '5.6',
  '4.5 × 10⁻³': '0.0045',
  '250 cm → 2.5 m': '2.5',
  '0.045 × 1000': '45',
  '7 × 1000': '7000',
  '1.05 × 10': '10.5',
  '0.6 ÷ 100': '0.006',
  '3.2 km → m, one strip': '3200',
  'no shift': '30.05',
  'fraction headings': '20.7',
}

const geo = (g: RenderedGrid) => gridGeometry(g.x, g.y)

/** The figure as a still shows it: every animation gone, as the page strips them for reduced motion. */
const still = (svg: string) => svg.replace(/<animate\b[^>]*\/>/g, '')

type Drawn = { power: number | null; x: number; text: string; visible: boolean; bold: boolean; box: string | null; ink: string }

/**
 * Each strip's digits and units, read back out of the background: the strip
 * groups in order (top first), and in each the digit groups with where their
 * text sits — the column read off the x, not off anything the figure says.
 */
function strips(m: PlaceValueStrip, background: string): Drawn[][] {
  const { xs } = placeValueLayout(m)
  return background.split('<g transform="translate(').slice(1).map(chunk => {
    const out: Drawn[] = []
    for (const g of chunk.matchAll(/<g( opacity="0")?>((?:(?!<\/g>).)*)<\/g>/g)) {
      const inner = g[2]
      const t = /<text x="([-\d.]+)"[^>]*?(font-weight="bold" )?fill="([^"]+)"[^>]*>([^<]*)/.exec(inner)
      const rect = /<rect [^>]*?(stroke-dasharray="3 2"|fill="#2563eb"|fill="#f59e0b")/.exec(inner)
      // The arrow's group follows the last strip's: no digit in it.
      if (!t && !rect) continue
      const box = rect ? { 'stroke-dasharray="3 2"': 'blank', 'fill="#2563eb"': 'highlight', 'fill="#f59e0b"': 'placeholder' }[rect[1]]! : null
      const x = t ? Number(t[1]) : Number(/<rect x="([-\d.]+)" [^>]*width="([\d.]+)"/.exec(inner)!.slice(1).reduce((a, b) => String(+a + +b / 2)))
      const col = Math.floor(x / CELL / (xs[1] - xs[0]))
      const isDigit = t ? /^\d$/.test(t[4]) : true
      out.push({
        power: isDigit ? m.columns.high - col : null,
        x,
        text: t ? t[4] : '',
        visible: !g[1],
        bold: !!t?.[2],
        box,
        ink: t ? t[3] : '',
      })
    }
    return out
  })
}

/**
 * The number a strip's visible digits spell, exactly as drawn: nothing filled
 * in or tidied away (placeText would quietly add a missing zero and drop a
 * stranded one — the very things under test). An empty column inside the
 * number, or before the point, shows as '_'.
 */
function spelled(ds: Drawn[]): string {
  const map = new Map<number, string>()
  for (const d of ds) {
    if (!d.visible || d.power === null) continue
    expect(map.has(d.power), `two digits in the 10^${d.power} column`).toBe(false)
    map.set(d.power, d.text || '□')
  }
  const powers = [...map.keys()]
  let s = ''
  for (let p = Math.max(0, ...powers); p >= Math.min(0, ...powers); p--) s += (p === -1 ? '.' : '') + (map.get(p) ?? '_')
  return s
}

/** A label's box in viewBox units, from its measured extent, the way the canvas places it. */
const box = (g: RenderedGrid, l: NonNullable<RenderedGrid['labels']>[number]) => {
  const G = geo(g)
  const e = labelExtent(l.text)
  const cx = G.px(l.x) + (l.dx ?? 0)
  const base = G.py(l.y) + (l.dy ?? 0)
  return { x0: cx - e.width / 2, x1: cx + e.width / 2, y0: base - e.above, y1: base + e.below }
}

describe('numbers in columns', () => {
  it('reads a number into its columns as written', () => {
    expect([...parsePlaceNumber('0.045')]).toEqual([[0, 0], [-1, 0], [-2, 4], [-3, 5]])
    expect([...parsePlaceNumber('5600')]).toEqual([[3, 5], [2, 6], [1, 0], [0, 0]])
    expect([...parsePlaceNumber('10,000')]).toHaveLength(5)
  })

  it.each([['.5'], ['5.'], ['−2'], ['1.2.3'], ['3e4'], ['']])('refuses %s', s => {
    expect(() => parsePlaceNumber(s)).toThrow(/not a number to put in columns/)
  })

  it.each([
    ['340', '340'], ['0340', '340'], ['5.600', '5.6'], ['0.0045', '0.0045'], ['000.50', '0.5'], ['0', '0'], ['30.05', '30.05'],
  ])('writes %s properly as %s', (written, proper) => {
    expect(placeText(parsePlaceNumber(written))).toBe(proper)
  })
})

describe('headings', () => {
  it('heads the columns in words, short, numerals or powers, highest first', () => {
    const m = (headings: PlaceValueStrip['headings']) => placeHeadings({ columns: cols(3, -3), headings, number: '1' })
    expect(m('words')).toEqual(['Thousands', 'Hundreds', 'Tens', 'Ones', 'Tenths', 'Hundredths', 'Thousandths'])
    expect(m('short')).toEqual(['Th', 'H', 'T', 'O', 't', 'h', 'th'])
    expect(m('numerals')).toEqual(['1000', '100', '10', '1', '0.1', '0.01', '0.001'])
    expect(m('powers')).toEqual(['10³', '10²', '10¹', '10⁰', '10⁻¹', '10⁻²', '10⁻³'])
  })

  it('writes big numerals with commas and powers past nine', () => {
    expect(powerNumeral(4)).toBe('10,000')
    expect(powerNumeral(6)).toBe('1,000,000')
    expect(powerOfTen(-12)).toBe('10⁻¹²')
  })

  it('refuses a heading it has no word for, or the wrong number of headings', () => {
    expect(() => placeHeadings({ columns: cols(0, -4), headings: 'short', number: '1' })).toThrow(/no short heading for 10\^-4/)
    expect(() => placeHeadings({ columns: cols(1, -1), headings: ['a', 'b'], number: '1' })).toThrow(/2 headings for 3 columns/)
  })
})

describe('place-value strip geometry', () => {
  it.each(Object.entries(MODELS))('%s: equal columns tile each strip, all on the figure', (_, m) => {
    const { xs, strips: ss, x, y, pointX } = placeValueLayout(m)
    expect(xs).toHaveLength(m.columns.high - m.columns.low + 2)
    const w = xs[1] - xs[0]
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(w, 9)
    expect(xs[0]).toBeGreaterThanOrEqual(x.min)
    expect(xs[xs.length - 1]).toBeLessThanOrEqual(x.max)
    for (const s of ss) {
      expect(s.y0).toBeGreaterThanOrEqual(y.min)
      expect(s.y1).toBeLessThanOrEqual(y.max)
    }
    for (let i = 1; i < ss.length; i++) expect(ss[i].y1).toBeLessThan(ss[i - 1].y0)
    expect(Number.isInteger(x.max) && Number.isInteger(y.max)).toBe(true)
    // The point on the line after the ones column.
    expect(pointX).toBeCloseTo(xs[m.columns.high + 1], 9)
    // Drawn: one cut between each pair of columns, in every strip.
    const g = placeValueGrid(m)
    const lines = g.background.match(/<line x1="([\d.]+)" y1="[\d.]+" x2="\1"/g) ?? []
    expect(lines).toHaveLength(ss.length * (xs.length - 2))
  })

  it.each(Object.entries(MODELS))('%s: the point and the columns never move', (_, m) => {
    const { pointX, strips: ss } = placeValueLayout(m)
    const g = placeValueGrid(m)
    const points = [...g.background.matchAll(/<circle cx="([\d.]+)"[^>]*\/>/g)]
    expect(points).toHaveLength(ss.length)
    for (const p of points) expect(Number(p[1])).toBeCloseTo(pointX, 3)
    // Nothing of the strip itself is animated: only digits (in the strip
    // groups), units, and the arrow are.
    const frame = g.background.split('<g')[0]
    expect(frame).not.toContain('<animate')
  })
})

describe('place-value strip digits', () => {
  it.each(Object.entries(MODELS))('%s: the still figure shows the answer, in the right columns', (name, m) => {
    const g = placeValueGrid(m)
    const after = strips(m, still(g.background)).at(-1)!
    expect(spelled(after)).toBe(RESULTS[name])
    // And with the animation left in, the finished state is the same: the
    // digit's own x is where it ends.
    expect(spelled(strips(m, g.background).at(-1)!)).toBe(RESULTS[name])
  })

  it.each(Object.entries(MODELS).filter(([, m]) => m.shift))('%s: each digit starts in its own column and slides by the shift', (_, m) => {
    const g = placeValueGrid(m)
    const { xs } = placeValueLayout(m)
    const colW = (xs[1] - xs[0]) * CELL
    const by = m.shift!.by
    const slides = [...g.background.matchAll(/<text x="([\d.]+)"[^>]*>(\d)<animate attributeName="x" [^>]*values="([\d.]+);\1?[\d.;]*"/g)]
    const moving = placeDigits(m).filter(d => d.fate !== 'created')
    if (by === 0) return
    expect(slides).toHaveLength(moving.length)
    for (const s of slides) {
      const end = Number(s[1])
      const start = Number(s[3])
      // Left for ×, right for ÷: by columns, every one.
      expect((start - end) / colW).toBeCloseTo(by, 3)
    }
    // The number they start as is the number as written.
    const startMap = new Map<number, number>()
    for (const s of slides) startMap.set(m.columns.high - Math.floor(Number(s[3]) / colW), Number(s[2]))
    expect(placeText(startMap)).toBe(placeText(parsePlaceNumber(m.number)))
  })

  it('adds the zeros a shift needs, after the digits arrive, as placeholders', () => {
    const m = MODELS['3.4 × 100']
    const ds = placeDigits(m)
    expect(ds.map(d => [d.digit, d.from, d.to, d.fate, d.placeholder])).toEqual([
      [3, 0, 2, 'kept', false], [4, -1, 1, 'kept', false], [0, 0, 0, 'created', true],
    ])
    const after = strips(m, still(placeValueGrid(m).background))[0]
    const zero = after.find(d => d.power === 0)!
    expect(zero.box).toBe('placeholder')
    expect(zero.ink).toBe('#92400e')
    // Fades in when the digits have landed.
    const t = placeTimeline(m)!
    const fade = placeValueGrid(m).background.match(/<g><animate attributeName="opacity" dur="([\d.]+)s"[^>]*\/><rect [^>]*fill="#f59e0b"/)!
    expect(Number(fade[1])).toBeCloseTo(t.settle + 0.25, 3)
  })

  it('fades out the zeros a shift strands, and draws them as the placeholders they were', () => {
    const m = MODELS['5600 ÷ 1000']
    const ds = placeDigits(m)
    expect(ds.filter(d => d.fate === 'dropped').map(d => [d.from, d.to, d.placeholder])).toEqual([[1, -2, true], [0, -3, true]])
    const drawn = strips(m, placeValueGrid(m).background)[0]
    expect(drawn.filter(d => !d.visible).map(d => d.power)).toEqual([-2, -3])
    // 0.045 × 1000: the leading zeros go the same way.
    const lead = placeDigits(MODELS['0.045 × 1000']).filter(d => d.fate === 'dropped')
    expect(lead.map(d => d.to)).toEqual([3, 2])
  })

  it('marks every zero that holds a place, and no other', () => {
    const marked = (number: string) => placeDigits({ columns: cols(3, -3), headings: 'short', number })
      .filter(d => d.placeholder).map(d => d.to)
    expect(marked('305')).toEqual([1])
    expect(marked('0.45')).toEqual([0])
    expect(marked('3.05')).toEqual([-1])
    expect(marked('1.50')).toEqual([])
    expect(marked('1000')).toEqual([2, 1, 0])
    // Without a shift the number stays as written, its trailing zero too.
    const g = placeValueGrid({ columns: cols(1, -2), headings: 'short', number: '1.50' })
    const drawn = strips({ columns: cols(1, -2), headings: 'short', number: '1.50' }, g.background)[0]
    expect(drawn.map(d => [d.power, d.text, d.box])).toEqual([[0, '1', null], [-1, '5', null], [-2, '0', null]])
  })

  it('takes the author’s word on a placeholder, a blank and a highlight, by the column the digit ends in', () => {
    const m: PlaceValueStrip = {
      ...MODELS['3.4 × 100'],
      digits: { 2: { highlight: true }, 1: { blank: true }, 0: { placeholder: false } },
    }
    const drawn = strips(m, still(placeValueGrid(m).background))[0]
    const at = (p: number) => drawn.find(d => d.power === p)!
    expect(at(2)).toMatchObject({ text: '3', bold: true, box: 'highlight' })
    // A blank is an answer box with no digit in it — moving with the digit it hides.
    expect(at(1)).toMatchObject({ text: '', box: 'blank' })
    expect(placeValueGrid(m).background).toMatch(/stroke-dasharray="3 2"><animate attributeName="x"/)
    expect(at(0)).toMatchObject({ text: '0', box: null, ink: '#111827' })
  })

  it('refuses a digit with no column to go to, and a part-column shift', () => {
    expect(() => placeValueGrid({ ...MODELS['3.4 × 100'], columns: cols(1, -2) })).toThrow(/the 3 of 3.4 needs the 10\^2 column/)
    expect(() => placeValueGrid({ ...MODELS['4.5 × 10⁻³'], columns: cols(1, -3) })).toThrow(/10\^-4 column/)
    expect(() => placeValueGrid({ ...MODELS['3.4 × 100'], shift: { by: 1.5 } })).toThrow(/must be whole/)
    expect(() => placeValueGrid({ columns: cols(-1, -3), headings: 'numerals', number: '0.5' })).toThrow(/ones are in it/)
  })
})

describe('place-value strip before and after', () => {
  it('stacks the number as it was above the shifted copy, each with its unit', () => {
    const m = MODELS['250 cm → 2.5 m']
    const [top, bottom] = strips(m, still(placeValueGrid(m).background))
    expect(spelled(top)).toBe('250')
    expect(top.find(d => d.power === 0)!.box).toBe('placeholder')
    expect(top.filter(d => d.power === null).map(d => d.text)).toEqual(['cm'])
    expect(spelled(bottom)).toBe('2.5')
    expect(bottom.filter(d => d.power === null && d.visible).map(d => d.text)).toEqual(['m'])
    // The top strip never moves.
    const topSvg = placeValueGrid(m).background.split('<g transform="translate(')[1]
    expect(topSvg).not.toContain('<animate')
  })

  it('swaps the unit on a single strip as the digits land', () => {
    const m = MODELS['3.2 km → m, one strip']
    const [only] = strips(m, still(placeValueGrid(m).background))
    expect(only.filter(d => d.power === null).map(d => [d.text, d.visible])).toEqual([['km', false], ['m', true]])
  })
})

describe('place-value strip words', () => {
  const drawn = Object.entries(MODELS).map(([name, m]) => ({ name, m, g: placeValueGrid(m) }))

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
        if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) problems.push(`"${ls[a].text}" overlaps "${ls[b].text}"`)
      }
    }
    expect(problems).toEqual([])
  })

  it.each(drawn.map(d => [d.name, d] as const))('%s: headings sit over their own column, clear of the strip', (_, { m, g }) => {
    const { xs, strips: ss } = placeValueLayout(m)
    const G = geo(g)
    const hs = placeHeadings(m)
    hs.forEach((h, i) => {
      const l = g.labels!.find(l => l.text === h && Math.abs(l.x - (xs[i] + xs[i + 1]) / 2) < 1e-3)
      expect(l, h).toBeDefined()
      const b = box(g, l!)
      expect(b.x0).toBeGreaterThan(G.px(xs[i]))
      expect(b.x1).toBeLessThan(G.px(xs[i + 1]))
      expect(b.y1).toBeLessThan(G.py(ss[0].y1) - 2)
    })
  })

  it.each(drawn.map(d => [d.name, d] as const))('%s: the units and the operation stay on the figure, clear of the strip', (_, { m, g }) => {
    const { W } = geo(g)
    const { xs } = placeValueLayout(m)
    const G = geo(g)
    // A unit is drawn from just after the strip; its width at 13px, generously.
    for (const s of strips(m, g.background)) {
      for (const d of s.filter(d => d.power === null)) {
        const x0 = G.px(xs[0]) + d.x
        expect(x0).toBeGreaterThan(G.px(xs[xs.length - 1]))
        expect(x0 + d.text.length * 13 * 0.62).toBeLessThanOrEqual(W)
      }
    }
    if (m.shift?.label) {
      const l = g.labels!.find(l => l.text === m.shift!.label)!
      const b = box(g, l)
      const { arrowY } = placeValueLayout(m)
      // Level with the arrow, which sits off the strip.
      expect((b.y0 + b.y1) / 2).toBeCloseTo(G.py(arrowY!), 0)
    }
  })

  it('points the arrow the way the digits go: left for ×, right for ÷', () => {
    const tipAndTail = (m: PlaceValueStrip) => {
      const g = placeValueGrid(m).background
      const [tip, back] = /<polygon points="([\d.]+),[\d.]+ ([\d.]+),/.exec(g)!.slice(1).map(Number)
      return tip < back ? 'left' : 'right'
    }
    expect(tipAndTail(MODELS['3.4 × 100'])).toBe('left')
    expect(tipAndTail(MODELS['5600 ÷ 1000'])).toBe('right')
    // Under the leading digit, as long as the shift: 5 goes from thousands to ones.
    const m = MODELS['5600 ÷ 1000']
    const { xs } = placeValueLayout(m)
    const line = /<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="\2" stroke="#2563eb"/.exec(placeValueGrid(m).background)!
    expect(Number(line[1])).toBeCloseTo((xs[0] + xs[1]) / 2, 3)
  })
})

describe('place-value strip timing', () => {
  it('brings in the operation, then moves the digits, then settles the zeros', () => {
    const m = { ...MODELS['3.4 × 100'], shift: { ...MODELS['3.4 × 100'].shift!, at: 1 } }
    const t = placeTimeline(m)!
    expect(t.appear).toBe(1)
    expect(t.move).toBeGreaterThan(t.appear)
    expect(t.settle).toBeGreaterThan(t.move)
    const g = placeValueGrid(m)
    expect(g.labels!.find(l => l.text === '× 100')!.appear).toBe(1)
    // A slide holds still until `move`, then arrives at `settle`.
    const slide = /<animate attributeName="x" dur="([\d.]+)s"[^>]*keyTimes="0;([\d.]+);1"/.exec(g.background)!
    expect(Number(slide[1])).toBeCloseTo(t.settle, 3)
    expect(Number(slide[2]) * Number(slide[1])).toBeCloseTo(t.move, 2)
    // A longer shift takes longer.
    expect(placeTimeline(MODELS['5600 ÷ 1000'])!.settle - placeTimeline(MODELS['5600 ÷ 1000'])!.move)
      .toBeGreaterThan(placeTimeline(MODELS['1.05 × 10'])!.settle - placeTimeline(MODELS['1.05 × 10'])!.move)
  })

  it('draws everything at once without a shift', () => {
    const g = placeValueGrid(MODELS['no shift'])
    expect(g.background).not.toContain('<animate')
    expect(g.background).not.toContain('opacity="0"')
    expect((g.labels ?? []).every(l => l.appear === undefined)).toBe(true)
    expect(placeTimeline(MODELS['no shift'])).toBeNull()
  })
})
