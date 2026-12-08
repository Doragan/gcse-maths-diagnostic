import { describe, it, expect } from 'vitest'
import { reversePercentageInvestigation as inv, GUIDE_GAP } from '../../data/investigations/reversePercentage'
import { allDraws, controlValues, splitInputs, inputBase, joinInputs } from './investigation'
import { labelHalfWidth } from './investigationFigures'
import { numbersIn } from './checkValues'
import { money } from '../../data/investigations/percentageChange'
import { CELL } from '../questions/gridSvg'
import type { GridLabel, RenderedGrid } from '../questions/gridDraw'
import type { Block, Stage } from '../../data/investigations/types'

/**
 * Reverse percentage. Sections 1 to 3 are bar models whose labels carry every
 * number, and sections 3 and 4 have tables that put two routes back side by side.
 * Every number the student is shown is checked against the arithmetic it
 * claims, for every value every section allows — and every rule the page
 * states about those numbers ("stops short", "never lands back") is checked
 * on all of them, not on the few a reviewer happens to try.
 */

/** A bar model's rectangles, with their attributes and any animation in them. */
const rectsOf = (g: RenderedGrid) =>
  [...g.background.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"([^>]*?)(\/>|>(<animate[^]*?)<\/rect>)/g)]
    .map(m => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), attrs: m[4], anim: m[6] ?? '' }))

/**
 * Why the bar at `y`, `w` long, does not grow from nothing after `after` and
 * finish by `by` — or null when it does.
 */
function growsIn(rs: ReturnType<typeof rectsOf>, y: number, w: number, after: number | undefined, by: number | undefined): string | null {
  const p = rs.find(q => q.y === y && q.x === 0 && Math.abs(q.w - w) < 1e-6 && /attributeName="width"/.test(q.anim))
  if (!p) return `no bar of ${w} growing at y ${y}`
  const vals = p.anim.match(/values="([^"]+)"/)![1].split(';').map(Number)
  const dur = Number(p.anim.match(/dur="([\d.]+)s"/)![1])
  const start = Number(p.anim.match(/keyTimes="([^"]+)"/)![1].split(';')[1]) * dur
  if (vals[0] !== 0 || Math.abs(vals.at(-1)! - w) > 1e-6) return `the bar at y ${y} grows ${vals.join('→')}`
  if (after === undefined || !(after < start)) return `the bar at y ${y} grows before its 1%`
  if (by === undefined || !(dur <= by + 1e-9)) return `the bar at y ${y} is named before it is whole`
  return null
}

/** Each section's stage, once per scenario. */
function stages(section: number): Stage[] {
  const seen = new Set<string>()
  return allDraws(inv.parameters)
    .map(p => inv.build(p)[section])
    .filter(s => (seen.has(s.ask) ? false : (seen.add(s.ask), true)))
}

/** "£1,234.50" → 1234.5; "≈ £59.71" → 59.71. */
const pounds = (s: string) => Number(s.replace(/[^\d.]/g, ''))
/** Every £ amount in a string, in order. */
const amounts = (s: string) => [...s.matchAll(/£([\d,]+(?:\.\d\d)?)/g)].map(m => pounds(m[1]))
const near = (a: number, b: number) => Math.abs(a - b) < 0.005 + 1e-9
const words = (g: RenderedGrid) => (g.labels ?? []).map(l => l.text)
const find = (g: RenderedGrid, re: RegExp) => (g.labels ?? []).find(l => re.test(l.text))
/** Rectangles as [x, y, width]. */
const rects = (g: RenderedGrid) =>
  [...g.background.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/g)].map(m => m.slice(1).map(Number))

/** The asks' amounts, so a section's numbers can be read back. */
const askAmounts = (s: Stage) => amounts(s.ask)
const askPercents = (s: Stage) => [...s.ask.matchAll(/(\d+)%/g)].map(m => Number(m[1]))

/** A label's left and right edges, in axis units. */
function extent(l: GridLabel, step: number): [number, number] {
  const half = (labelHalfWidth(l.text) * step) / CELL
  const dx = ((l.dx ?? 0) * step) / CELL
  return [l.x + dx - half, l.x + dx + half]
}

/** Every pair of labels on the same line that overlap, said in words. */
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

/** Every label wider than the figure, or hanging off it. */
function offFigure(g: RenderedGrid): string[] {
  const k = g.x.step / CELL
  const lo = g.x.min - 40 * k
  const hi = g.x.max + 16 * k
  return (g.labels ?? []).flatMap(l => {
    const [a, b] = extent(l, g.x.step)
    return a < lo - 1e-9 || b > hi + 1e-9 ? [`"${l.text}" runs off the figure`] : []
  })
}

describe('section 1: putting the sale back on', () => {
  it('works every percentage through in pounds, and always ends short of the start', () => {
    const problems: string[] = []
    let checked = 0
    for (const stage of stages(0)) {
      const [start] = askAmounts(stage)
      const c = stage.control!
      for (const v of controlValues(c)) {
        const g = c.render!([v], 0)
        const where = `£${start}, ${v}%`
        const sale = (start * (100 - v)) / 100
        const backOn = (sale * v) / 100
        const back = sale + backOn
        const down = find(g, /^down /)!
        const [d0, d1] = amounts(down.text)
        if (!near(d0, start) || !near(d1, sale)) problems.push(`${where}: "${down.text}"`)
        const off = find(g, /^−£/)!
        if (!near(amounts(off.text)[0], start - sale)) problems.push(`${where}: "${off.text}"`)
        const on = find(g, /^\+£/)!
        if (!near(amounts(on.text)[0], backOn)) problems.push(`${where}: "${on.text}"`)
        const up = find(g, /^up /)!
        const [u0, u1] = amounts(up.text)
        if (!near(u0, sale) || !near(u1, back)) problems.push(`${where}: "${up.text}"`)
        const short = find(g, / short of /)!
        const [s0, s1] = amounts(short.text)
        if (!near(s0, start - back) || !near(s1, start)) problems.push(`${where}: "${short.text}"`)
        // The argument: less goes back on than came off, every time — the
        // conclusion's "below where it started" is true of ALL of them.
        if (!(back < start)) problems.push(`${where}: ends on £${back}, not below £${start}`)
        // And the lower bar is drawn short of the dashed line at 100.
        const lower = rects(g).filter(r => r[1] === 10)
        const end = Math.max(...lower.map(r => r[0] + r[2]))
        if (!(end < 100)) problems.push(`${where}: the lower bar reaches ${end}`)
        problems.push(...overlaps(g).map(o => `${where}: ${o}`), ...offFigure(g).map(o => `${where}: ${o}`))
        checked++
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(4 * 100)
  })

  it('keeps the labels beside the dashed line clear of it', () => {
    const problems: string[] = []
    for (const stage of stages(0)) {
      const c = stage.control!
      for (const v of controlValues(c)) {
        const g = c.render!([v], 0)
        // The two labels in the gap the line runs down: the part taken off,
        // and the part put back on.
        for (const l of [find(g, /^−£/)!, find(g, /^\+£/)!]) {
          const [, right] = extent(l, g.x.step)
          if (right > 100 - (GUIDE_GAP * g.x.step) / CELL + 1e-9) problems.push(`${v}%: "${l.text}" reaches ${right}`)
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('cuts the lower bar into tenths of the SALE price, so they are shorter than the top bar\'s', () => {
    for (const stage of stages(0)) {
      const g = stage.control!.render!([30], 0)
      const lower = [...g.background.matchAll(/<line x1="([\d.]+)" y1="10"/g)].map(m => Number(m[1]))
      expect(lower.slice(0, 3)).toEqual([7, 14, 21])
    }
  })

  it('animates the sale, then the rise, one after the other', () => {
    const g = stages(0)[0].control!.render!([20], 0)
    const grows = [...g.background.matchAll(/attributeName="width" dur="([\d.]+)s"/g)].map(m => Number(m[1]))
    // The top bar shrinks, then the bottom one grows, ending later.
    expect(grows).toHaveLength(2)
    expect(grows[1]).toBeGreaterThan(grows[0])
  })
})

describe('section 1: the wording', () => {
  it('says it is the SALE price that goes up', () => {
    for (const stage of stages(0)) {
      expect(stage.ask).toMatch(/increases the sale price by \d+%/)
      expect(stage.predict!.prompt).toMatch(/the sale price up by \d+%/)
      expect(stage.control!.prompt).toMatch(/the sale price goes up/)
    }
  })
})

describe('section 2: back from a sale price', () => {
  it('finds the same original from every sale price, through the same 1%', () => {
    const problems: string[] = []
    let checked = 0
    for (const stage of stages(1)) {
      const [sale] = askAmounts(stage)
      const [q] = askPercents(stage)
      const original = (sale * 100) / (100 - q)
      const c = stage.control!
      for (const v of controlValues(c)) {
        const g = c.render!([v], 0)
        const where = `£${original}, ${v}% off`
        const left = 100 - v
        const s = (original * left) / 100
        const part = find(g, new RegExp(`^${left}% = £`))!
        if (!near(amounts(part.text)[0], s)) problems.push(`${where}: "${part?.text}"`)
        // 1% is the sale price ÷ what is left, and it is the same 1% every time
        // — except at 99% off, where what is left IS 1%, said once.
        const one = find(g, /^1% = .* ÷ /)
        if (left === 1) {
          if (one) problems.push(`${where}: "${one.text}" says the line above again`)
          if (!near(s, original / 100)) problems.push(`${where}: 1% is not £${original / 100}`)
        } else if (!one) {
          problems.push(`${where}: no 1% line`)
        } else {
          const [o0, o1] = amounts(one.text)
          if (!near(o0, s) || !one.text.includes(`÷ ${left} =`) || !near(o1, original / 100)) problems.push(`${where}: "${one.text}"`)
          if (!near(o0 / left, o1)) problems.push(`${where}: "${one.text}" does not divide`)
        }
        const whole = find(g, /^100% = /)!
        const [w0, w1] = amounts(whole.text)
        if (!near(w0, original / 100) || !near(w1, original)) problems.push(`${where}: "${whole.text}"`)
        // The part built back, with the part left, makes the original.
        // The label on the part built back: an amount, no working — at 1% off,
        // "1% = £118.80 ÷ 99 = …" is the working, not this.
        const off = [...(g.labels ?? [])].reverse().find(l => new RegExp(`^${v}% = £[\\d,.]+$`).test(l.text))!
        if (!near(amounts(off.text)[0] + s, original)) problems.push(`${where}: "${off.text}" and "${part.text}"`)
        // The section's trap, on the same numbers: v% of the SALE price added
        // back, shown as it is (≈ when the pence do not stop) and always short.
        const trap = find(g, /^adding /)
        const back = (s * (100 + v)) / 100
        if (!trap) {
          problems.push(`${where}: no "adding back" line`)
        } else {
          const [t0, t1, t2] = amounts(trap.text)
          const exact = Math.abs(back * 100 - Math.round(back * 100)) < 1e-6
          if (!trap.text.startsWith(`adding ${v}% of `) || !near(t0, s) || !near(t2, original)) problems.push(`${where}: "${trap.text}"`)
          if (Math.abs(t1 - back) > 0.005 + 1e-9 || trap.text.includes('≈') === exact) problems.push(`${where}: "${trap.text}" for ${back}`)
          if (!(t1 < original)) problems.push(`${where}: "${trap.text}" is not short`)
          if (!(trap.appear! > find(g, /^100% = /)!.appear!)) problems.push(`${where}: the trap comes before the answer`)
        }
        problems.push(...overlaps(g).map(o => `${where}: ${o}`), ...offFigure(g).map(o => `${where}: ${o}`))
        checked++
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(4 * 99)
  })

  it('works the answer out a line at a time: what is left, then 1%, then 100%', () => {
    const g = stages(1)[0].control!.render!([30], 0)
    const at = (re: RegExp) => find(g, re)!.appear!
    expect(at(/^70% = /)).toBeLessThan(at(/^1% = .* ÷ /))
    expect(at(/^1% = .* ÷ /)).toBeLessThan(at(/^100% = /))
  })

  /**
   * The figure runs BACKWARDS, as the question has to (review, 2026-12-06):
   * it never acts out the cut. It starts from the sale price, turns 1% amber
   * as the 1% line arrives, then grows from the sale price back to 100% before
   * the original is named.
   */
  it('starts from the sale price, finds 1%, then builds back to 100%, for every discount', () => {
    const problems: string[] = []
    for (const stage of stages(1)) {
      const c = stage.control!
      for (const v of controlValues(c)) {
        const g = c.render!([v], 0)
        const left = 100 - v
        const where = `${v}% off`
        const pieces = [...g.background.matchAll(/<rect x="([\d.]+)" y="20" width="([\d.]+)"[^>]*?fill="([^"]+)"[^>]*?(\/>|>(<animate[^]*?)<\/rect>|>(<animate[^>]*?\/>))/g)]
          .map(m => ({ x: Number(m[1]), w: Number(m[2]), fill: m[3], anim: m[5] ?? m[6] ?? '' }))
        // Nothing ever shrinks: the cut is not acted out.
        for (const p of pieces) {
          const grow = p.anim.match(/attributeName="width"[^>]*values="([^"]+)"/)
          if (grow) {
            const vals = grow[1].split(';').map(Number)
            if (vals.some((x, k) => k > 0 && x < vals[k - 1])) problems.push(`${where}: a piece shrinks`)
          }
        }
        // The sale price is there from the start, unanimated, up to its last 1%.
        const still = pieces.filter(p => !p.anim && p.fill !== 'none')
        if (left > 1 && !still.some(p => p.x === 0 && Math.abs(p.w - (left - 1)) < 1e-9)) problems.push(`${where}: no still sale-price bar`)
        // The amber 1%, the sale price's last part, where the bar grows from.
        const amber = pieces.find(p => p.fill !== '#2563eb' && p.fill !== 'none' && p.w === 1 && Math.abs(p.x - (left - 1)) < 1e-9)
        const one = find(g, /^1% = .* ÷ /)
        if (!amber) problems.push(`${where}: no 1% piece`)
        // The part built back grows from nothing at the sale price's end to 100.
        const back = pieces.find(p => Math.abs(p.x - left) < 1e-9 && /attributeName="width"/.test(p.anim))
        if (!back || Math.abs(back.w - v) > 1e-9) { problems.push(`${where}: no piece growing back to 100%`); continue }
        const [, dur] = back.anim.match(/dur="([\d.]+)s"/)!
        const [, kt] = back.anim.match(/keyTimes="([^"]+)"/)!
        const growStart = Number(kt.split(';')[1]) * Number(dur)
        const growEnd = Number(dur)
        const whole = find(g, /^100% = /)!.appear!
        if (one && !(one.appear! < growStart)) problems.push(`${where}: grows back before 1% is found`)
        if (!(growEnd <= whole + 1e-9)) problems.push(`${where}: the original is named before the bar gets there`)
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('never has 1% of the original read the same as the multiplier (80p and × 0.8)', () => {
    for (const stage of stages(1)) {
      const [sale] = askAmounts(stage)
      const [q] = askPercents(stage)
      const original = (sale * 100) / (100 - q)
      expect(original / 100, stage.ask).not.toBe((100 - q) / 100)
      expect(original, stage.ask).not.toBe(100)
    }
  })
})

describe('section 3: undoing a rise', () => {
  it('lands back on the start by dividing, every time, and never by taking the percentage off', () => {
    const problems: string[] = []
    let checked = 0
    for (const stage of stages(2)) {
      const c = stage.control!
      const start = pounds(c.prompt.match(/from (£[\d,.]+)/)![1])
      for (const v of controlValues(c)) {
        const [rise, now, division, takenOff] = c.row!(v)
        const where = `£${start}, ${v}%`
        if (rise !== `${v}%`) problems.push(`${where}: rise "${rise}"`)
        if (!near(pounds(now), start * (1 + v / 100))) problems.push(`${where}: new price ${now}`)
        // "÷ 107 × 100 = £60": through 1% — ÷ (100 + the rise), then × 100.
        const [divided] = amounts(division)
        if (!division.startsWith(`÷ ${100 + v} × 100 = `)) problems.push(`${where}: "${division}"`)
        if (!near(divided, (pounds(now) / (100 + v)) * 100)) problems.push(`${where}: "${division}" does not follow from ${now}`)
        if (!near(divided, start)) problems.push(`${where}: through 1% gives ${divided}`)
        const off = start * (1 + v / 100) * (1 - v / 100)
        if (!near(pounds(takenOff), off)) problems.push(`${where}: taking the % off gives ${takenOff}, not ${off}`)
        // The conclusion says this column NEVER lands back: true on every row.
        if (amounts(takenOff)[0] === divided) problems.push(`${where}: taking the % off lands back`)
        // "≈" exactly where the pence do not stop.
        const exact = Math.abs(off * 100 - Math.round(off * 100)) < 1e-6
        if (takenOff.startsWith('≈') === exact) problems.push(`${where}: "${takenOff}" for ${off}`)
        checked++
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(4 * 100)
  })

  it('offers each of the three wrong ways back, worked out right', () => {
    for (const stage of stages(2)) {
      const [now] = askAmounts(stage)
      const [q] = askPercents(stage)
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('a choice')
      const [right, takenOff, decrease, byPercent] = on.options.map(pounds)
      expect(right * (1 + q / 100), stage.ask).toBeCloseTo(now, 6)
      expect(takenOff, stage.ask).toBeCloseTo(Math.round(now * (100 - q)) / 100, 6)
      expect(decrease, stage.ask).toBeCloseTo(Math.round((now / (1 - q / 100)) * 100) / 100, 6)
      expect(byPercent, stage.ask).toBeCloseTo(Math.round((now / q) * 100) / 100, 6)
      // An answer equal to a number in its own question reads as a coincidence.
      expect(numbersIn(stage.ask), stage.ask).not.toContain(right)
    }
  })

  it('gives Sam a different question from the section\'s, worked through truly up to the slip', () => {
    for (const stage of stages(2)) {
      const sam = stage.blocks!.find((b): b is Extract<Block, { kind: 'mistake' }> => b.kind === 'mistake')!
      const [samNow] = amounts(sam.start)
      const [r] = [...sam.start.matchAll(/(\d+)%/g)].map(m => Number(m[1]))
      expect(numbersIn(stage.ask), sam.start).not.toContain(samNow)
      expect(r, sam.start).not.toBe(50)
      const [, partLine, takeLine, answerLine] = sam.lines.map(l => amounts(l.line))
      // The slip: r% of the NEW price — true arithmetic, wrong amount.
      expect(partLine[1]).toBeCloseTo((samNow * r) / 100, 6)
      expect(takeLine).toEqual([samNow, partLine[1]])
      expect(answerLine[0]).toBeCloseTo(samNow - partLine[1], 6)
      // And run forwards it misses, which is what the fix says.
      const fwd = Math.round(answerLine[0] * (1 + r / 100) * 100) / 100
      expect(fwd).not.toBeCloseTo(samNow, 2)
      // Put right through 1%, a line per move (review, 2026-12-08):
      // why not, what percentage, 1% and 100%, the check, and Sam's answer failing it.
      expect(sam.fix, sam.start).toHaveLength(5)
      const [why, whatPct, onePct, check, fails] = sam.fix
      expect(amounts(why), sam.start).toEqual([samNow])
      expect(whatPct, sam.start).toBe(`Instead: £${samNow} is 100% + ${r}% = ${100 + r}% of the price before.`)
      // "1% = £200 ÷ 125 = £1.60, so 100% = £160."
      const put = amounts(onePct)
      expect(onePct, sam.start).toMatch(new RegExp(`^1% = £${samNow} ÷ ${100 + r} = £[\\d.]+, so 100% = £`))
      expect(put[1], sam.start).toBeCloseTo(samNow / (100 + r), 6)
      expect(put[2], sam.start).toBeCloseTo(put[1] * 100, 6)
      // Checked by adding the rise back on: "20% of £50 is £10, and £50 + £10 = £60 ✓".
      const [c0, c1, c2, c3, c4] = amounts(check)
      expect([c0, c2], sam.start).toEqual([put[2], put[2]])
      expect(c1, sam.start).toBeCloseTo((c0 * r) / 100, 6)
      expect([c3, c4], sam.start).toEqual([c1, samNow])
      // And Sam's answer, run forwards the same way, misses.
      const [s0, s1, s2, s3] = amounts(fails)
      expect(s0, sam.start).toBe(answerLine[0])
      expect(s1, sam.start).toBeCloseTo(Math.round(answerLine[0] * r) / 100, 6)
      expect([s2, s3], sam.start).toEqual([fwd, samNow])
      expect(sam.lines[sam.wrongAt].line).toContain(`${r}% of £`)
      expect(sam.notHere[sam.wrongAt]).toBe('')
      // No number that reads as another: "find 75%" beside "£75" (seen live).
      expect([r, 100 - r], sam.start).not.toContain(partLine[1])
    }
  })

  it('never offers, as a wrong price, the answer to the section before', () => {
    for (const p of allDraws(inv.parameters)) {
      const [, s2, s3] = inv.build(p)
      const on2 = s2.predict!.on
      const on3 = s3.predict!.on
      if (on2.kind !== 'choice' || on3.kind !== 'choice') throw new Error('choices')
      expect(on3.options, s3.ask).not.toContain(on2.options[on2.correct])
    }
  })
})

describe('section 3: two bars, section 2 for a rise', () => {
  it('steps through its figure, from the question’s own rise, and from the start again for each try', () => {
    for (const stage of stages(2)) {
      const c = stage.control!
      const [q] = askPercents(stage)
      const [now] = stage.ask.match(/costs (£[\d,]+(?:\.\d\d)?)/)!.slice(1)
      // Two steps, as section 4's three (review, 2026-12-08): the new price, then undoing the rise.
      expect(c.steps!.length, stage.ask).toBe(2)
      expect(c.restartSteps, stage.ask).toBe(true)
      expect(c.render!([], 0, undefined, 1), stage.ask).toEqual(c.render!([q], 0, undefined, 1))
      expect(words(c.render!([], 0, undefined, 1))[0], stage.ask).toBe(`new price: ${now}`)
      expect(c.stepCaptions!([], 0), stage.ask).toEqual(c.stepCaptions!([q], 0))
      expect(c.figureHeading!([], 0), stage.ask).toBe(`The question’s rise: ${q}%`)
      expect(c.figureHeading!([60, q], 0), stage.ask).toBe('Your rise: 60%')
    }
  })

  /** Every rise from 1% to 100%, for every scenario. */
  it('captions both steps in the rise’s own numbers, worked true, and says whose 100% it is', () => {
    const problems: string[] = []
    for (const stage of stages(2)) {
      const c = stage.control!
      const before = pounds(c.prompt.match(/from (£[\d,.]+)/)![1])
      for (const v of controlValues(c)) {
        const where = `£${before}, ${v}% rise`
        const now = (before * (100 + v)) / 100
        const said = c.stepCaptions!([v], 0)
        const [c0, c1] = said
        if (said.length !== 2 || !c0.includes(`after a ${v}% rise. The rise was ${v}% of the price before`)
          || !c0.includes(` is 100% + ${v}% = ${100 + v}% of it.`) || !near(amounts(c0)[0], now)) {
          problems.push(`${where}: "${c0}"`)
        }
        const x = amounts(c1)
        if (!c1?.startsWith('Undo the rise. Here 100% means the price before, because the rise was a percentage of it.')
          || !c1.includes(` is ${100 + v}% of it, so 1% of it is £`) || !c1.includes(` ÷ ${100 + v} = £`)
          || !c1.includes(`The red part is the rise — ${v}% of the price before, not of £`)
          || !near(x[0], now) || !near(x[1], now) || !near(x[2], before / 100) || !near(x[4], before) || !near(x[5], now)) {
          problems.push(`${where}: "${c1}"`)
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  /** Every rise from 1% to 100%, for every scenario. */
  it('draws the two bars named, the rise on its end and red as it is undone, worked under the price before', () => {
    const TOP = 80
    const LOW = 40
    const RED = /fill="#f44336"/
    const problems: string[] = []
    let checked = 0
    for (const stage of stages(2)) {
      const c = stage.control!
      const before = pounds(c.prompt.match(/from (£[\d,.]+)/)![1])
      for (const v of controlValues(c)) {
        const g = c.render!([v], 0)
        const where = `£${before}, ${v}% rise`
        const all = 100 + v
        const now = (before * all) / 100
        const labels = g.labels ?? []
        const said = (text: string, ls: GridLabel[] = labels) => ls.find(l => l.text === text)
        // Named over each bar: the WHOLE new price over the top one.
        const known = said(`new price: ${money(now)}`)
        if (!known || known.y !== TOP + 20 || !((known.dy ?? 0) < 0)) problems.push(`${where}: the new price is not named over its bar`)
        const name = said('price before')
        if (!name || name.y !== LOW + 20 || !((name.dy ?? 0) < 0)) problems.push(`${where}: the price before is not named`)
        // The rise beside the end of its bar, clear of it.
        const rise = said(`+${v}% rise`)
        if (!rise || rise.y !== TOP + 10 || extent(rise, g.x.step)[0] < all) problems.push(`${where}: the rise "${rise?.text}"`)
        if (said('?')) problems.push(`${where}: a "?" on the finished figure`)
        // Nothing under the new price; under the price before, its own working, "of it".
        if (labels.some(l => l.y === TOP && (l.dy ?? 0) > 0)) problems.push(`${where}: working under the new price`)
        const lines = labels.filter(l => l.y === LOW && (l.dy ?? 0) > 0).sort((p, q) => (p.dy ?? 0) - (q.dy ?? 0))
        const [l1, l2, l3] = lines
        if (lines.length !== 3 || l1.text !== `${money(now)} is ${all}% of it`
          || l2.text !== `1% of it = ${money(now)} ÷ ${all} = ${money(before / 100)}`
          || l3.text !== `100% of it = 100 × ${money(before / 100)} = ${money(before)}`) {
          problems.push(`${where}: under the price before ${JSON.stringify(lines.map(l => l.text))}`)
        }
        // The arithmetic those lines claim: the new price ÷ (100 + v) is 1% of the price before.
        if (l2 && !near(amounts(l2.text)[0] / all, amounts(l2.text)[1])) problems.push(`${where}: "${l2.text}" does not divide`)
        // No trap line: the table's last column shows it (review, 2026-12-08).
        if (labels.some(l => /taking|off/.test(l.text))) problems.push(`${where}: the taking-off line is still drawn`)
        // In order: what the new price is of it, then 1%, then 100%; nothing of step 1 moves.
        // NaN for a line that is missing or still, so the comparison fails.
        const when = (l?: GridLabel) => l?.appear ?? NaN
        if (!(when(l1) < when(l2) && when(l2) < when(l3))) problems.push(`${where}: out of order`)
        if ([known, rise, name].some(l => l?.appear !== undefined)) problems.push(`${where}: step 1 moves on step 2`)
        // The bars: the new price as 100% and the rise — two pieces, so 100%
        // ends on a firm edge — the rise red on top of it as it is undone, the
        // price before's outline, and the price before growing into it.
        const rects = rectsOf(g)
        const has = (x: number, y: number, w: number, attrs: RegExp, moving = false) =>
          rects.some(q => q.x === x && q.y === y && Math.abs(q.w - w) < 1e-4 && attrs.test(q.attrs) && !!q.anim === moving)
        if (!has(0, TOP, 100, /fill-opacity="0.14"/) || !has(100, TOP, v, /fill-opacity="0.14"/)
          || !has(100, TOP, v, RED, true) || !has(0, LOW, 100, /fill="none"/) || rects.length !== 5) {
          problems.push(`${where}: drawn ${JSON.stringify(rects.map(q => [q.x, q.y, q.w, !!q.anim]))}`)
        }
        const e = growsIn(rects, LOW, 100, l2?.appear, l3?.appear)
        if (e) problems.push(`${where}: ${e}`)
        // Step 1: the new price, then the rise on its end, then the price to find as "?".
        const g0 = c.render!([v], 0, undefined, 0)
        const l0 = g0.labels ?? []
        const t = (text: string) => said(text, l0)?.appear
        const r0 = rectsOf(g0)
        if (l0.length !== 4 || !(t(known?.text ?? '')! < t(rise?.text ?? '')! && t(rise?.text ?? '')! < t('price before')!)
          || t('?') !== t('price before') || r0.length !== 3 || r0.some(q => RED.test(q.attrs)) || r0.filter(q => q.anim).length !== 2) {
          problems.push(`${where}: step 1 draws ${JSON.stringify(l0.map(l => [l.text, l.appear]))}`)
        }
        // A divider every 10% of the price before, to the new price's end, and none finer.
        const marks = (y: number) => [...new Set([...g.background.matchAll(new RegExp(`<line x1="([\\d.]+)" y1="${y}"`, 'g'))].map(m => Number(m[1])))]
        const tens = Array.from({ length: Math.ceil(all / 10) - 1 }, (_, k) => (k + 1) * 10)
        if (JSON.stringify(marks(TOP)) !== JSON.stringify(tens)) problems.push(`${where}: top dividers ${marks(TOP)}`)
        if (JSON.stringify(marks(LOW)) !== JSON.stringify([10, 20, 30, 40, 50, 60, 70, 80, 90])) problems.push(`${where}: lower dividers ${marks(LOW)}`)
        for (const gs of [g0, g]) problems.push(...overlaps(gs).map(o => `${where}: ${o}`), ...offFigure(gs).map(o => `${where}: ${o}`))
        checked++
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(4 * 100)
  })

  it('works the prediction through section 2’s 1%, checks it by adding the rise, and keeps the multiplier for the aside', () => {
    for (const stage of stages(2)) {
      const [now] = askAmounts(stage)
      const [q] = askPercents(stage)
      const [route, check] = stage.predict!.explain!
      expect(route, stage.ask).toMatch(/^As in section 2, through 1%/)
      // "£90 is … of the price before, so 1% = £90 ÷ 150 = £0.60, and 100% = £60."
      const am = amounts(route)
      const [r0, r1, r2] = [am[0], am[am.length - 2], am[am.length - 1]]
      expect(r0, stage.ask).toBe(now)
      expect(route, stage.ask).toContain(`= ${100 + q}% of the price before`)
      expect(route, stage.ask).toContain(`÷ ${100 + q} =`)
      expect(r1, stage.ask).toBeCloseTo(now / (100 + q), 6)
      expect(r2, stage.ask).toBeCloseTo(r1 * 100, 6)
      // "Check it forwards: 50% of £60 is £30, and £60 + £30 = £90."
      const [k0, k1, k2, k3, k4] = amounts(check)
      expect([k0, k2], stage.ask).toEqual([r2, r2])
      expect(k1, stage.ask).toBeCloseTo((r2 * q) / 100, 6)
      expect([k3, k4], stage.ask).toEqual([k1, now])
      // The shortcut, in the aside: "÷ 1.5 … £90 ÷ 1.5 = £60".
      const body = stage.aside!.body
      expect(body, stage.ask).toContain(`÷ ${100 + q} and then × 100`)
      expect(body, stage.ask).toContain(`÷ ${1 + q / 100} = ${stage.predict!.on.kind === 'choice' ? stage.predict!.on.options[0] : ''}`)
    }
  })
})

describe('section 4: two changes, one at a time', () => {
  /** Every pair of changes a student can set: 99 × 99, per scenario. */
  it('lands back by undoing each change in turn, and never by adding the percentages', () => {
    const problems: string[] = []
    let checked = 0
    for (const stage of stages(3)) {
      const c = stage.control!
      const start = pounds(c.prompt.match(/from (£[\d,.]+)/)![1])
      const base = inputBase(c)
      for (const v of controlValues(c)) {
        const [r, f] = splitInputs(v, 2, base)
        const [changes, now, undoFall, undoRise, added] = c.row!(v)
        const where = `£${start}, +${r}% −${f}%`
        const k = (1 + r / 100) * (1 - f / 100)
        if (changes !== `+${r}%, −${f}%`) problems.push(`${where}: "${changes}"`)
        if (!near(pounds(now), start * k)) problems.push(`${where}: price now ${now}`)
        // "÷ 90 × 100 = £660": through 1% of the price after the rise.
        const [afterRise] = amounts(undoFall)
        if (!undoFall.startsWith(`÷ ${100 - f} × 100 = `)) problems.push(`${where}: "${undoFall}"`)
        if (!near(afterRise, start * (1 + r / 100))) problems.push(`${where}: undoing the fall gives ${afterRise}`)
        // "÷ 120 × 100 = £550": through 1% of the price before both, from the price in between.
        const [before] = amounts(undoRise)
        if (!undoRise.startsWith(`÷ ${100 + r} × 100 = `)) problems.push(`${where}: "${undoRise}"`)
        if (!near((afterRise / (100 + r)) * 100, before) || !near(before, start)) problems.push(`${where}: "${undoRise}" from ${afterRise}`)
        const wrong = (start * k) / (1 + (r - f) / 100)
        if (!near(pounds(added), wrong)) problems.push(`${where}: adding gives ${added}, not ${wrong}`)
        // "Never lands back — not even when the two percentages are the same."
        if (amounts(added)[0] === before) problems.push(`${where}: adding the percentages lands back`)
        checked++
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(3 * 99 * 99)
  })

  it('works the answer one change at a time, the fall first, each through 1%, with multipliers in the aside', () => {
    for (const stage of stages(3)) {
      const [now] = askAmounts(stage)
      const [a, b] = askPercents(stage)
      const [fall, rise] = stage.predict!.explain!
      // "£594 is … = 90% of the price after the rise, so 1% = £594 ÷ 90 = £6.60, and 100% = £660."
      const fa = amounts(fall)
      expect(fall, stage.ask).toContain(`= ${100 - b}% of the price after the rise, so 1% = `)
      expect(fall, stage.ask).toContain(`÷ ${100 - b} = `)
      expect(fa[0], stage.ask).toBe(now)
      expect(fa.at(-2)!, stage.ask).toBeCloseTo(now / (100 - b), 6)
      expect(fa.at(-1)!, stage.ask).toBeCloseTo(fa.at(-2)! * 100, 6)
      // "£660 is … = 120% of the price before both, so 1% = £660 ÷ 120 = £5.50, and 100% = £550."
      const ra = amounts(rise)
      expect(rise, stage.ask).toContain(`= ${100 + a}% of the price before both, so 1% = `)
      expect(ra[0], stage.ask).toBe(fa.at(-1))
      expect(ra.at(-2)!, stage.ask).toBeCloseTo(ra[0] / (100 + a), 6)
      expect(ra.at(-1)!, stage.ask).toBeCloseTo(ra.at(-2)! * 100, 6)
      // Multipliers are the aside, never the method.
      expect(stage.predict!.explain!.join(' '), stage.ask).not.toMatch(/÷ \d\.\d/)
      const body = stage.aside!.body
      const both = Number(((1 + a / 100) * (1 - b / 100)).toFixed(6))
      expect(body, stage.ask).toContain(`÷ ${100 - b} then × 100 is ÷ ${1 - b / 100}`)
      expect(body, stage.ask).toContain(`÷ ${100 + a} then × 100 is ÷ ${1 + a / 100}`)
      expect(body, stage.ask).toContain(`(${1 + a / 100} × ${1 - b / 100}) = £`)
      expect(body, stage.ask).toContain(`÷ ${both} = `)
      const xs = amounts(body)
      expect(xs[0], stage.ask).toBe(now)
      expect(xs.at(-1)!, stage.ask).toBeCloseTo(now / both, 6)
      expect(xs.at(-1)!, stage.ask).toBe(ra.at(-1))
      // One change is fine when it is the multipliers multiplied: the aside says
      // what that change is, against the percentages added (review, 2026-12-08).
      const one = Math.round((both - 1) * 100)
      const sign = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)
      expect(both, stage.ask).toBeCloseTo(1 + one / 100, 9)
      expect(body, stage.ask).toContain(`a change of ${sign(one)}%, not the ${sign(a - b)}% that adding the percentages gives`)
      // And the rule's wrong blank is the adding, not the doing it in one go.
      const [how] = stage.conclude!.slots
      expect(how.options[1 - how.correct], stage.ask).toMatch(/add the two percentages/)
      expect(how.diagnosis[1 - how.correct], stage.ask).toMatch(/one go is not the trouble[\s\S]*shortcut/)
    }
  })

  it('heads section 3’s run-it-forwards card as the check it is', () => {
    for (const stage of stages(2)) {
      expect(stage.naming?.label).toBe('Check your answer')
      expect(stage.naming?.term).toBe('run it forwards')
    }
  })

  it('states its rule, and section 3’s, through 1% — the multiplier only in the aside', () => {
    for (const stage of [...stages(2), ...stages(3)]) {
      const c = stage.conclude!
      const said = [...c.sentence, ...c.slots.map(s => s.options[s.correct]), c.because, c.algebra ?? ''].join(' ')
      expect(said, stage.ask).toContain('1%')
      expect(said, stage.ask).not.toMatch(/multiplier|÷ \d\.\d/)
      expect(stage.aside!.body, stage.ask).toMatch(/÷ \d\.\d/)
    }
    // Section 3's first blank is the idea: what percentage of the original the new price is.
    for (const stage of stages(2)) {
      const [slot, of] = stage.conclude!.slots
      expect(slot.options[slot.correct]).toBe('(100 + the rise)%')
      // The reviewer's wording, filled in (2026-12-08).
      const c = stage.conclude!
      expect(c.sentence[0] + slot.options[slot.correct] + c.sentence[1] + of.options[of.correct] + c.sentence[2]).toBe(
        'To find the original price of something before a price rise: the new price is (100 + the rise)% '
        + 'of the original value, so divide by that percentage to find 1% of the original value. Then '
        + 'multiply that by 100 to find the original price. The rise was a percentage of the original price.')
      // And not only prices, though that is how it turns up most.
      expect(c.because).toMatch(/not only prices/)
    }
  })

  it('steps through its figure, from the question’s own changes, and from the start again for each try', () => {
    for (const stage of stages(3)) {
      const c = stage.control!
      const [a, b] = askPercents(stage)
      const now = stage.ask.match(/costs (£[\d,]+(?:\.\d\d)?)/)![1]
      // Three steps: the price now, undo the fall, undo the rise — the
      // percentages added, a fourth, was cut (review, 2026-12-08).
      expect(c.steps!.length, stage.ask).toBe(3)
      expect(c.restartSteps, stage.ask).toBe(true)
      // Nothing tried yet: the question's own rise and fall, worked.
      const own = joinInputs([a, b], inputBase(c))
      expect(c.render!([], 0, undefined, 2), stage.ask).toEqual(c.render!([own], 0, undefined, 2))
      expect(words(c.render!([], 0, undefined, 2))[0], stage.ask).toBe(`price now: ${now}`)
      // Its captions too, in those numbers (review, 2026-12-08).
      expect(c.stepCaptions!([], 0), stage.ask).toEqual(c.stepCaptions!([own], 0))
      expect(c.stepCaptions!([], 0)[0], stage.ask).toContain(`The price now is ${now}, after a ${a}% rise and then a ${b}% fall.`)
      // And over the figure, which changes it is showing (review, 2026-12-08).
      expect(c.figureHeading!([], 0), stage.ask).toBe(`The question’s changes: up ${a}%, then down ${b}%`)
      expect(c.figureHeading!([joinInputs([25, 20], inputBase(c)), own], 0), stage.ask).toBe('Your changes: up 25%, then down 20%')
    }
  })

  /** Every pair of changes, every scenario: the captions say the figure's numbers, worked true. */
  it('captions every step in the pair’s own numbers, worked true, and says whose 100% each is', () => {
    const exactly = (s: string) => [...s.matchAll(/£([\d,]+(?:\.\d+)?)/g)].map(m => Number(m[1].replace(/,/g, '')))
    const same = (a: number, b: number) => Math.abs(a - b) < 1e-6
    const problems: string[] = []
    for (const stage of stages(3)) {
      const c = stage.control!
      const before = pounds(c.prompt.match(/from (£[\d,.]+)/)![1])
      for (const v of controlValues(c)) {
        const [r, f] = splitInputs(v, 2, inputBase(c))
        const where = `£${before}, +${r}% −${f}%`
        const now = (before * (100 + r) * (100 - f)) / 10000
        const mid = (before * (100 + r)) / 100
        const said = c.stepCaptions!([v], 0)
        if (said.length !== 3) problems.push(`${where}: ${said.length} captions`)
        const [c0, c1, c2] = said
        if (!c0.includes(`after a ${r}% rise and then a ${f}% fall`) || !c0.includes(`is the ${100 - f}% of it that was left`)
          || !same(exactly(c0)[0], now)) problems.push(`${where}: "${c0}"`)
        // Whose 100%: the price after the rise, then a different one.
        if (!c1.startsWith('Undo the fall. Here 100% means the price after the rise, because the fall was a percentage of it.')) {
          problems.push(`${where}: "${c1}"`)
        }
        if (!c2.startsWith('Undo the rise. Now 100% means a different price: the price before both, because the rise was a percentage of that.')) {
          problems.push(`${where}: "${c2}"`)
        }
        // "£594 is 90% of it, so 1% of it is £594 ÷ 90 = £6.60, and 100% of it is 100 × £6.60 = £660."
        const x1 = exactly(c1)
        if (f === 99
          ? !(c1.includes('is the 1% of it that was left') && same(x1[0], now) && same(x1.at(-1)!, mid))
          : !(c1.includes(` is ${100 - f}% of it, so 1% of it is £`) && c1.includes(` ÷ ${100 - f} = £`)
            && c1.includes(', and 100% of it is 100 × £') && same(x1[0], now)
            && same(x1[2], now / (100 - f)) && same(x1[2], mid / 100) && same(x1.at(-1)!, mid))) {
          problems.push(`${where}: "${c1}"`)
        }
        // "£660 is 100% + 20% = 120% of it. The red part is the rise — 20% of the price before both, not of £660. …"
        const x2 = exactly(c2)
        if (!c2.includes(`is 100% + ${r}% = ${100 + r}% of it. The red part is the rise — ${r}% of the price before both, not of £`)
          || !same(x2[0], mid) || !same(x2[1], mid) || !same(x2[3], before / 100) || !same(x2.at(-1)!, before)) {
          problems.push(`${where}: "${c2}"`)
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  }, 60_000)

  /** Every pair of changes, every scenario: three bars, each built from the 1% of it the bar above gives. */
  it('draws the bars named, the changes on their ends, each worked out under itself through 1%, for every pair of changes', () => {
    /** Amounts past the penny too: "£7.315", "£1,083.555". */
    const exactly = (s: string) => [...s.matchAll(/£([\d,]+(?:\.\d+)?)/g)].map(m => Number(m[1].replace(/,/g, '')))
    const same = (a: number, b: number) => Math.abs(a - b) < 1e-6
    // Where the bars sit: the price now, after the rise, before both.
    const TOP = 150
    const MID = 110
    const LOW = 40
    const RED = /fill="#f44336"/
    const problems: string[] = []
    let checked = 0
    for (const stage of stages(3)) {
      const c = stage.control!
      const before = pounds(c.prompt.match(/from (£[\d,.]+)/)![1])
      const base = inputBase(c)
      for (const v of controlValues(c)) {
        const [r, f] = splitInputs(v, 2, base)
        const where = `£${before}, +${r}% −${f}%`
        const g = c.render!([v], 0)
        const mid = 100 + r
        const top = (mid * (100 - f)) / 100
        const midPounds = (before * mid) / 100
        const nowPounds = (before * top) / 100
        const labels = g.labels ?? []
        const said = (text: string, ls: GridLabel[] = labels) => ls.find(l => l.text === text)
        // Each bar named over it.
        const now = labels.find(l => l.text.startsWith('price now: '))
        if (!now || !same(exactly(now.text)[0], nowPounds) || now.y !== TOP + 20 || !((now.dy ?? 0) < 0)) {
          problems.push(`${where}: "${now?.text}"`)
        }
        const nowSaid = now?.text.slice('price now: '.length)
        const midName = said('price after the rise')
        const lowName = said('price before both')
        if (midName?.y !== MID + 20 || lowName?.y !== LOW + 20 || !((midName.dy ?? 0) < 0) || !((lowName.dy ?? 0) < 0)) {
          problems.push(`${where}: the bars are not named`)
        }
        // Each change beside the end of its bar, clear of it.
        const fall = said(`−${f}% fall`)
        const rise = said(`+${r}% rise`)
        if (!fall || fall.y !== TOP + 10 || extent(fall, g.x.step)[0] < mid) problems.push(`${where}: the fall "${fall?.text}"`)
        if (!rise || rise.y !== MID + 10 || extent(rise, g.x.step)[0] < mid) problems.push(`${where}: the rise "${rise?.text}"`)
        // Pounds and pence, or exact past them: never "£76.8".
        for (const l of labels) if (/£[\d,]+\.\d(?!\d)/.test(l.text)) problems.push(`${where}: "${l.text}"`)
        // Nothing left to find on the last step, and no percentages added.
        if (said('?')) problems.push(`${where}: a "?" on the finished figure`)
        if (labels.some(l => /added/.test(l.text))) problems.push(`${where}: the percentages added are still drawn`)
        // Under each bar found, its own working, every line "of it": what the
        // bar above is of it, 1% of it, 100% of it.
        const lines = (y: number) => labels.filter(l => l.y === y && (l.dy ?? 0) > 0).sort((p, q) => (p.dy ?? 0) - (q.dy ?? 0))
        const midLines = lines(MID)
        if (f === 99) {
          const [l1, l3] = midLines
          if (midLines.length !== 2 || l1.text !== `${nowSaid} is the 1% of it that was left`
            || !l3.text.startsWith(`100% of it = 100 × ${nowSaid} = £`)
            || !same(exactly(l3.text)[1], midPounds)) {
            problems.push(`${where}: under the middle bar ${JSON.stringify(midLines.map(l => l.text))}`)
          }
        } else {
          const [l1, l2, l3] = midLines
          if (midLines.length !== 3 || l1.text !== `${nowSaid} is ${100 - f}% of it`
            || !l2.text.startsWith(`1% of it = ${nowSaid} ÷ ${100 - f} = £`) || !same(exactly(l2.text)[1], midPounds / 100)
            || !l3.text.startsWith('100% of it = 100 × £') || !same(exactly(l3.text)[0], midPounds / 100)
            || !same(exactly(l3.text)[1], midPounds)) {
            problems.push(`${where}: under the middle bar ${JSON.stringify(midLines.map(l => l.text))}`)
          }
        }
        const lowLines = lines(LOW)
        const [k1, k2, k3] = lowLines
        if (lowLines.length !== 3 || !k1.text.endsWith(` is ${mid}% of it`) || !same(exactly(k1.text)[0], midPounds)
          || !k2.text.startsWith('1% of it = £') || !k2.text.includes(` ÷ ${mid} = £`)
          || !same(exactly(k2.text)[0], midPounds) || !same(exactly(k2.text)[1], before / 100)
          || !k3.text.startsWith('100% of it = 100 × £') || !same(exactly(k3.text)[0], before / 100) || !same(exactly(k3.text)[1], before)) {
          problems.push(`${where}: under the bottom bar ${JSON.stringify(lowLines.map(l => l.text))}`)
        }
        // Nothing under the price now: its working is under the price it finds.
        if (lines(TOP).length) problems.push(`${where}: working under the price now`)
        // The finished figure is the last step: the bars before it still, and
        // the rise turning red, the firm edge and the price before both coming in.
        const rects = rectsOf(g)
        const has = (x: number, y: number, w: number, attrs: RegExp, moving = false) =>
          // Widths are written to 4 places.
          rects.some(q => same(q.x, x) && q.y === y && Math.abs(q.w - w) < 1e-4 && attrs.test(q.attrs) && !!q.anim === moving)
        const DASHED = /stroke-dasharray/
        const EMPTY = /fill="none"/
        if (!has(0, TOP, top, /fill-opacity="0.14"/) || !has(top, TOP, mid - top, DASHED)
          || !has(0, MID, mid, EMPTY) || !has(0, MID, mid, /fill-opacity="0.14"/) || !has(0, MID, 100, EMPTY, true)
          || !has(100, MID, r, RED, true) || !has(0, LOW, 100, EMPTY) || !has(0, LOW, 100, /fill-opacity="0.5"/, true)
          || rects.length !== 8) {
          problems.push(`${where}: the finished figure is ${JSON.stringify(rects.map(q => [q.x, q.y, q.w, !!q.anim]))}`)
        }
        // Stepped through (review, 2026-12-08): each step adds its own move,
        // on its own clock, over what the steps before it left, still.
        const step = (s: number) => {
          const gs = c.render!([v], 0, undefined, s)
          return { r: rectsOf(gs), l: gs.labels ?? [] }
        }
        // 1: the price now, then the fall on its end, then the two prices to find, as "?".
        const s0 = step(0)
        const t = (text?: string) => said(text ?? '', s0.l)?.appear
        const qs = s0.l.filter(l => l.text === '?')
        const order = [t(now?.text), t(fall?.text), t('price after the rise')]
        if (s0.r.length !== 4 || s0.l.length !== 6 || qs.length !== 2 || order.some(x => x === undefined)
          || !(order[0]! < order[1]! && order[1]! < order[2]!) || qs.some(q => q.appear !== order[2])
          || t('price before both') !== order[2] || s0.r.filter(q => q.anim).length !== 3 || s0.r.some(q => RED.test(q.attrs))) {
          problems.push(`${where}: step 1 draws ${JSON.stringify(s0.l.map(l => [l.text, l.appear]))}`)
        }
        // 2: what the price now is of the price after the rise, 1% of it, then
        // it grown into its outline, then 100% of it.
        const s1 = step(1)
        const appearOf = (ls: GridLabel[], l?: GridLabel) => (l ? ls.find(x => x.text === l.text)?.appear : undefined)
        const [m1, m2, m3] = f === 99 ? [midLines[0], midLines[0], midLines[1]] : midLines
        const e1 = growsIn(s1.r, MID, mid, appearOf(s1.l, m2), appearOf(s1.l, m3))
        const moving1 = s1.l.filter(l => l.appear !== undefined)
        if (e1 || s1.r.length !== 5 || s1.r.filter(q => q.anim).length !== 1 || s1.r.some(q => RED.test(q.attrs))
          || moving1.length !== (f === 99 ? 2 : 3) || !(appearOf(s1.l, m1)! <= appearOf(s1.l, m2)!)
          || s1.l.filter(l => l.text === '?').length !== 1 || said('?', s1.l)?.y !== LOW + 10) {
          problems.push(`${where}: step 2 ${e1 ?? JSON.stringify(moving1.map(l => l.text))}`)
        }
        // 3 (the last): the firm edge, the rise red and named, then the price before both.
        const e2 = growsIn(rects, LOW, 100, appearOf(labels, k2), appearOf(labels, k3))
        const redAt = rects.find(q => RED.test(q.attrs))
        if (e2 || !redAt || !/attributeName="opacity"/.test(redAt.anim) || rise?.appear === undefined
          || !(appearOf(labels, k1)! < appearOf(labels, k2)!) || rects.some(q => q.y === MID && /attributeName="width"/.test(q.anim))
          || [now, fall, midName, lowName, ...midLines].some(l => l?.appear !== undefined)) {
          problems.push(`${where}: step 3 ${e2 ?? JSON.stringify(labels.map(l => [l.text, l.appear]))}`)
        }
        // Each bar marked in tenths of the price before it — the price now
        // across the fall on its end too, so the part left is counted in tenths.
        const marks = (y: number) => [...new Set([...g.background.matchAll(new RegExp(`<line x1="([\\d.]+)" y1="${y}"`, 'g'))].map(m => Number(m[1])))]
        const want = (step: number, end: number) => Array.from({ length: 20 }, (_, k) => (k + 1) * step).filter(x => x < end - 1e-6)
        const match = (got: number[], exp: number[]) => got.length === exp.length && got.every((x, k) => Math.abs(x - exp[k]) < 1e-3)
        if (!match(marks(TOP), want(mid / 10, mid))) problems.push(`${where}: price now marked ${marks(TOP)}`)
        if (!match(marks(MID), want(10, mid))) problems.push(`${where}: price after the rise marked ${marks(MID)}`)
        if (!match(marks(LOW), want(10, 100))) problems.push(`${where}: price before marked ${marks(LOW)}`)
        for (const s of [0, 1, 2]) {
          const gs = c.render!([v], 0, undefined, s)
          problems.push(...overlaps(gs).map(o => `${where} step ${s + 1}: ${o}`), ...offFigure(gs).map(o => `${where} step ${s + 1}: ${o}`))
        }
        checked++
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
    expect(checked).toBe(3 * 99 * 99)
  }, 180_000)

  it('offers adding the percentages and undoing each the wrong way, worked out right', () => {
    for (const stage of stages(3)) {
      const [now] = askAmounts(stage)
      const [a, b] = askPercents(stage)
      const on = stage.predict!.on
      if (on.kind !== 'choice') throw new Error('a choice')
      const [right, added, eachBack] = on.options.map(pounds)
      expect(right * (1 + a / 100) * (1 - b / 100), stage.ask).toBeCloseTo(now, 6)
      expect(added, stage.ask).toBeCloseTo(now / (1 + (a - b) / 100), 6)
      expect(eachBack, stage.ask).toBeCloseTo(now * (1 + b / 100) * (1 - a / 100), 6)
      // Whole pounds, every one: a wrong answer that looks like a slip is not tempting.
      for (const x of [right, added]) expect(Number.isInteger(x), stage.ask).toBe(true)
      expect(right, stage.ask).not.toBe(now)
    }
  })
})

describe('the words', () => {
  it('names every amount at the places the page shows money, never "£76.8"', () => {
    const problems: string[] = []
    for (const p of allDraws(inv.parameters)) {
      for (const stage of inv.build(p)) {
        const on = stage.predict?.on
        const text = [stage.ask, ...(stage.predict?.explain ?? []), stage.predict?.right ?? '',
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

  it('uses three different percentages in the first three sections', () => {
    for (const p of allDraws(inv.parameters)) {
      const [s1, s2, s3] = inv.build(p)
      const pcs = [askPercents(s1)[0], askPercents(s2)[0], askPercents(s3)[0]]
      expect(new Set(pcs).size, pcs.join(', ')).toBe(3)
    }
  })

  it('draws every figure with its labels on it', () => {
    for (const s of [...stages(0), ...stages(1), ...stages(2)]) {
      const g = s.control!.render!([], 0)
      expect(words(g).length, s.ask).toBeGreaterThan(0)
    }
  })
})
