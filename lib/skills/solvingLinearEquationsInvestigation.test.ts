import { describe, it, expect } from 'vitest'
import { allDraws, controlValues, concludeGate, typedSum } from './investigation'
import { holdsAt, solutionOf, evaluateSide } from './equationLines'
import { solvingLinearEquationsInvestigation as inv } from '../../data/investigations/solvingLinearEquations'
import type { Block, Stage } from '../../data/investigations/types'
import { colors } from '../styles'
import { labelHalfWidth } from './investigationFigures'
import { gridGeometry } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'
import { equationBars, barsLength, barsMissing, barEnds } from './equationBars'

// ─────────────────────────────────────────────────────────────────────────────
// The maths of every line of working, on every draw: read back as an equation
// and checked with the solution put in. The author's arithmetic is trusted
// nowhere — a worked example with a slip in it would teach the slip.
// ─────────────────────────────────────────────────────────────────────────────

const draws = allDraws(inv.parameters)
const each = (fn: (stages: readonly Stage[], where: string) => void) => {
  for (const p of draws) fn(inv.build(p), JSON.stringify(p))
}
/** A section's blocks that start from an equation — all of them here; a ratio table and a ladder have none. */
const equationBlocks = (stage: Stage) =>
  (stage.blocks ?? []).filter((b): b is Exclude<Block, { kind: 'ratioTable' | 'ladder' | 'split' | 'machine' | 'pattern' }> =>
    b.kind !== 'ratioTable' && b.kind !== 'ladder' && b.kind !== 'split' && b.kind !== 'machine' && b.kind !== 'pattern')

/**
 * The equation section 1 is about once its build-up is over: the one the
 * student builds the bars for (review, 2026-12-01), not the one watched.
 */
const ownEquation = (stage: Stage): string => /bars for (.+?) yourself/.exec(stage.build!.yours!.prompt)![1]

/** The equation a stage opens on, and section 1's own as well. */
const opening = (stage: Stage): string[] =>
  [stage.ask.split('\n')[0], ...(stage.build?.yours ? [ownEquation(stage)] : [])]

/** The x a last line names: "x = 5" or "5 = x". */
const named = (line: string): number | null => {
  const m = /^x = (−?\d+(?:\.\d+)?)$/.exec(line) ?? /^(−?\d+(?:\.\d+)?) = x$/.exec(line)
  return m ? Number(m[1].replace('−', '-')) : null
}

describe('reading a line of working', () => {
  it('reads the page\'s own notation', () => {
    expect(evaluateSide('3x + 5', 'x', 4)).toBe(17)
    expect(evaluateSide('−3x + 18', 'x', 5)).toBe(3)
    expect(evaluateSide('{x/4} + 3', 'x', 20)).toBe(8)
    expect(evaluateSide('{5/3}', 'x', 0)).toBeCloseTo(5 / 3)
    expect(evaluateSide('2(x − 1)', 'x', 4)).toBe(6)
    expect(holdsAt('5x + 4 = 2x + 22', 'x', 6)).toBe(true)
    expect(solutionOf('4x − 6 = 18', 'x')).toBe(6)
  })

  it('refuses what it cannot read, rather than passing it', () => {
    expect(() => evaluateSide('3y + 1', 'x', 1)).toThrow()
    expect(() => holdsAt('x = 2 = 2', 'x', 2)).toThrow()
  })
})

describe('section 1: the bars', () => {
  it('shows what is taken off as a red piece of its own — pure red — that then shrinks away (2026-12-01)', () => {
    // When a <animate> on attribute `attr` gets to `to`, in seconds: [start, end] of its change.
    const change = (rect: string, attr: string): [number, number] | null => {
      const m = new RegExp(`<animate attributeName="${attr}" dur="([0-9.]+)s"[^>]*values="([^"]+)"[^>]*keyTimes="([^"]+)"`).exec(rect)
      if (!m) return null
      const dur = Number(m[1])
      const vals = m[2].split(';').map(Number)
      const times = m[3].split(';').map(t => Number(t) * dur)
      const first = vals.findIndex((v, i) => i > 0 && v !== vals[i - 1])
      return [times[first - 1], times[vals.length - 1]]
    }
    const problems: string[] = []
    each((stages, where) => {
      const c = stages[0].control!
      const [, a, b, cc] = ownEquation(stages[0]).match(/^(\d+)x \+ (\d+) = (\d+)$/)!.map(Number)
      const x = (cc - b) / a
      for (const k of controlValues(c)) {
        const rects = c.render!([k], 0)!.background.match(/<rect[^>]*>(?:<animate[^>]*\/>)*(?:<\/rect>)?/g) ?? []
        // The solid red: one per bar — and on the top bar, split where the
        // number ends and at each x piece it runs into, when more than the
        // number is taken off. (The red OUTLINES of what came off the x pieces
        // are not solid, and are tested below.)
        const red = rects.filter(r => r.includes(`fill="${colors.danger}" fill-opacity="0.5"`))
        const expected = k > b ? 2 + Math.ceil((k - b) / x - 1e-9) : 2
        if (red.length !== expected) { problems.push(`${where} k=${k}: ${red.length} red pieces, not ${expected}`); continue }
        for (const r of red) {
          // Ends gone (no width), and fades in BEFORE it starts to shrink.
          if (!/width="0"/.test(r)) problems.push(`${where} k=${k}: the red piece does not end gone`)
          const shows = change(r, 'opacity')
          const shrinks = change(r, 'width')
          if (!shows || !shrinks || shrinks[0] < shows[1]) problems.push(`${where} k=${k}: shrinks before it has shown`)
        }
        // Nothing amber or blue left under the red while it shows: whatever it
        // covers has stepped aside by the time it appears.
        const [redShows, redIn] = change(red[0], 'opacity')!
        // And no blank moment between: the red is fully in within a frame of
        // whatever it covers stepping aside — a quarter-second fade-in left the
        // bar empty, then pale, there (a flicker, review 2026-12-01).
        if (redIn - redShows > 0.02) problems.push(`${where} k=${k}: the red takes ${redIn - redShows}s to come in`)
        for (const r of rects) {
          if (!r.includes(`fill="${colors.warning}"`) && !r.includes(`fill="${colors.primary}"`)) continue
          const moved = change(r, 'width')
          if (moved && moved[1] > redShows + 0.02) problems.push(`${where} k=${k}: a piece still under the red at ${redShows}s`)
          if (moved && moved[0] < redShows - 0.02) problems.push(`${where} k=${k}: a piece steps aside before the red is there`)
        }
        if (!rects.some(r => r.includes(`fill="${colors.primary}"`))) problems.push(`${where} k=${k}: no blue x pieces`)
      }
    })
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('cuts into an x piece when more than the number added is taken off, and says so (2026-12-01)', () => {
    each((stages, where) => {
      const c = stages[0].control!
      const own = ownEquation(stages[0])
      const [, a, b] = own.match(/^(\d+)x \+ (\d+) =/)!.map(Number)
      expect(c.domain.max, where).toBe(10)
      const k = b + 1
      expect(c.row!(k)[1], where).toBe(`${a}x − 1 = ${Number(own.match(/= (\d+)/)![1]) - k}`)
      const words = (c.render!([k], 0).labels ?? []).map(l => l.text)
      expect(words.some(w => /Too much: the 1 outlined in red came off an x piece/.test(w)), where).toBe(true)
      // The cut x piece loses its name: only the whole ones keep "x".
      expect(words.filter(w => w === 'x').length, where).toBe(a - 1)
    })
  })

  it('marks what taking off too much ate out of the x piece, in red, once the bars have shrunk (2026-12-01)', () => {
    type Rect = { x: number; y: number; w: number; svg: string }
    const rects = (svg: string): Rect[] =>
      [...svg.matchAll(/<rect x="([0-9.]+)" y="([0-9.]+)" width="([0-9.]+)"[^>]*>(?:<animate[^>]*\/>)*/g)]
        .map(m => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), svg: m[0] }))
    /** The red outline: dashed, and in red rather than ink. */
    const marked = (r: Rect) => r.svg.includes(`stroke="${colors.danger}"`) && r.svg.includes('stroke-dasharray')
    /** When an animation on `attr` starts changing, in seconds. */
    const starts = (r: Rect, attr: string) => {
      const m = new RegExp(`attributeName="${attr}" dur="([0-9.]+)s"[^>]*values="([^"]+)"[^>]*keyTimes="([^"]+)"`).exec(r.svg)!
      const vals = m[2].split(';').map(Number)
      const at = vals.findIndex((v, i) => i > 0 && v !== vals[i - 1]) - 1
      return Number(m[3].split(';')[at]) * Number(m[1])
    }
    each((stages, where) => {
      const c = stages[0].control!
      const [, a, b, cc] = ownEquation(stages[0]).match(/^(\d+)x \+ (\d+) = (\d+)$/)!.map(Number)
      const s = 60 / cc
      for (const k of controlValues(c)) {
        const all = rects(c.render!([k], 0).background)
        const outline = all.filter(marked)
        if (k <= b) {
          expect(outline, `${where} k=${k}`).toHaveLength(0)
          continue
        }
        // On the top bar, exactly the part of the x pieces taken — from the
        // bar's new end to where the x pieces ended — as one outline per x
        // piece it came off: taking more than one x shows each x (review,
        // 2026-12-01).
        const x = (cc - b) / a
        const pieces = Math.ceil((k - b) / x - 1e-9)
        expect(outline, `${where} k=${k}`).toHaveLength(pieces)
        // And the caption counts them.
        const caption = (c.render!([k], 0).labels ?? []).map(l => l.text).find(t => t.startsWith('Too much'))
        expect(caption, `${where} k=${k}`).toBe(`Too much: the ${k - b} outlined in red came off ${pieces === 1 ? 'an x piece' : `${pieces} x pieces`}.`)
        const sorted = [...outline].sort((p, q) => p.x - q.x)
        expect(sorted.every(o => o.y === 20), `${where} k=${k}`).toBe(true)
        expect(sorted[0].x, `${where} k=${k}`).toBeCloseTo((cc - k) * s, 3)
        expect(sorted.at(-1)!.x + sorted.at(-1)!.w, `${where} k=${k}`).toBeCloseTo(a * x * s, 3)
        sorted.forEach((o, i) => {
          // No wider than one x, end to end, and every edge but the first on an x piece's edge.
          expect(o.w, `${where} k=${k}`).toBeLessThanOrEqual(x * s + 1e-3)
          if (i > 0) {
            expect(o.x, `${where} k=${k}`).toBeCloseTo(sorted[i - 1].x + sorted[i - 1].w, 3)
            expect((o.x / (x * s)) % 1 < 1e-3 || (o.x / (x * s)) % 1 > 1 - 1e-3, `${where} k=${k}: ${o.x}`).toBe(true)
          }
          // Shown once the bars have shrunk, not over the red.
          expect(starts(o, 'opacity'), `${where} k=${k}`).toBeCloseTo(2.2, 3)
        })
        // And the red goes off a piece at a time, right to left: the number first.
        const solid = all.filter(r => r.y === 20 && r.svg.includes(`fill="${colors.danger}" fill-opacity="0.5"`))
        expect(solid, `${where} k=${k}`).toHaveLength(pieces + 1)
        const inTurn = [...solid].sort((p, q) => starts(p, 'width') - starts(q, 'width'))
        inTurn.slice(1).forEach((p, i) => expect(p.x, `${where} k=${k}`).toBeLessThan(inTurn[i].x))
      }
    })
  })

  it('builds the bars up first: the x pieces, then the number added, then the other side (2026-12-01)', () => {
    each((stages, where) => {
      const s1 = stages[0]
      const build = s1.build!
      expect(build.steps, where).toHaveLength(3)
      const rects = (k: number) => (build.render(k).background.match(/<rect/g) ?? []).length
      const [a] = stages[0].ask.match(/^(\d+)x/)!.slice(1).map(Number)
      // Step 1: the x pieces alone; step 2: and the number added; step 3: and the right-hand bar.
      expect(rects(0), where).toBe(a)
      expect(rects(1), where).toBe(a + 1)
      expect(rects(2), where).toBe(a + 2)
      // The last step is the picture the question is asked about: no separate figure.
      expect(s1.figure, where).toBeUndefined()
      // And no definition card (review, 2026-12-01).
      expect(s1.naming, where).toBeUndefined()
    })
  })

  it('has the student build bars of their own after the build-up, for a different equation (2026-12-01)', () => {
    const side = (letters: number, number: number) => ({ letters, number })
    each((stages, where) => {
      const yours = stages[0].build!.yours!
      const own = ownEquation(stages[0])
      const [, a, b, c] = own.match(/^(\d+)x \+ (\d+) = (\d+)$/)!.map(Number)
      // Not the equation just watched, nor the same number of x pieces.
      const watched = stages[0].ask.split('\n')[0]
      expect(own, where).not.toBe(watched)
      expect(Number(watched.match(/^(\d+)x/)![1]), where).not.toBe(a)

      expect(yours.mark({ top: side(a, b), bottom: side(0, c) }), where).toBeNull()

      // Every likely slip is caught, and named.
      const slips: [string, Parameters<typeof yours.mark>[0], RegExp][] = [
        ['nothing on top', { top: side(0, 0), bottom: side(0, c) }, /needs \d+ x pieces/],
        ['one x piece short', { top: side(a - 1, b), bottom: side(0, c) }, new RegExp(`it has ${a - 1}`)],
        ['one x piece over', { top: side(a + 1, b), bottom: side(0, c) }, new RegExp(`it has ${a + 1}`)],
        ['the number left off', { top: side(a, 0), bottom: side(0, c) }, new RegExp(`the ${b} on the end is missing`)],
        ['the wrong number', { top: side(a, b + 1), bottom: side(0, c) }, new RegExp(`number is ${b + 1}`)],
        ['an x on the bottom', { top: side(a, b), bottom: side(1, c) }, /no x in it/],
        ['the bottom left empty', { top: side(a, b), bottom: side(0, 0) }, /no number yet/],
        ['the bottom too short', { top: side(a, b), bottom: side(0, c - b) }, new RegExp(`number is ${c - b}`)],
        ['the sides swapped', { top: side(0, c), bottom: side(a, b) }, /needs \d+ x pieces/],
      ]
      for (const [what, bars, says] of slips) {
        const said = yours.mark(bars)
        expect(said, `${where}: ${what}`).not.toBeNull()
        expect(said!, `${where}: ${what}`).toMatch(says)
        // The bars are top and bottom on the page, never left and right.
        expect(said!, `${where}: ${what}`).not.toMatch(/(left|right) bar/)
      }
    })
  })

  it('draws x pieces any length while the bars are built, then stretches them to fit once right (2026-12-01)', () => {
    const side = (letters: number, number: number) => ({ letters, number })
    type Rect = { x: number; y: number; w: number; fill: string; svg: string }
    /** Each rect, in its finished state, with its own markup. */
    const rects = (svg: string): Rect[] =>
      [...svg.matchAll(/<rect x="([0-9.]+)" y="([0-9.]+)" width="([0-9.]+)"[^>]*fill="([^"]+)"[^>]*>(?:<animate[^>]*\/>)*/g)]
        .map(m => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), fill: m[4], svg: m[0] }))
    const xPieces = (svg: string) => rects(svg).filter(r => r.fill === colors.primary)
    const onBar = (svg: string, y: number) => rects(svg).filter(r => r.y === y)
    const end = (rs: Rect[]) => Math.max(...rs.map(r => r.x + r.w))
    each((stages, where) => {
      const yours = stages[0].build!.yours!
      const [, a, b, c] = ownEquation(stages[0]).match(/^(\d+)x \+ (\d+) = (\d+)$/)!.map(Number)
      const x = (c - b) / a
      const truth = (x * 60) / c

      // Empty: nothing drawn, and each side says so.
      const empty = yours.render({ top: side(0, 0), bottom: side(0, 0) }, false)
      expect(empty.background, where).not.toMatch(/<rect/)
      expect((empty.labels ?? []).filter(l => /nothing yet/.test(l.text)), where).toHaveLength(2)

      // Set right but not yet checked: an x piece is the same length whatever
      // the equation, well away from its true length — the picture does not
      // know x, so it cannot show whether the bars match.
      const set = yours.render({ top: side(a, b), bottom: side(0, c) }, false).background
      const widths = new Set(xPieces(set).map(r => r.w))
      expect(widths.size, where).toBe(1)
      const any = [...widths][0]
      expect(xPieces(yours.render({ top: side(a + 1, 1), bottom: side(0, 1) }, false).background)[0].w, where).toBe(any)
      expect(Math.abs(any - truth), where).toBeGreaterThan(3)
      expect(set, where).not.toMatch(/<animate/)
      // The number sits after the x pieces, as one piece.
      const topSet = onBar(set, 20)
      expect(topSet.filter(r => r.fill === colors.warning), where).toHaveLength(1)
      expect(topSet.find(r => r.fill === colors.warning)!.x, where).toBeCloseTo(a * any, 3)

      // Once right: both bars end together at the full width; the x pieces
      // stretch to their true length and the number is carried along.
      const done = yours.render({ top: side(a, b), bottom: side(0, c) }, true)
      expect(end(onBar(done.background, 20)), where).toBeCloseTo(60, 3)
      expect(end(onBar(done.background, 7)), where).toBeCloseTo(60, 3)
      for (const r of xPieces(done.background)) {
        expect(r.w, where).toBeCloseTo(truth, 3)
        expect(r.svg, where).toMatch(new RegExp(`attributeName="width"[^>]*values="${any};${any};`))
      }
      const number = onBar(done.background, 20).find(r => r.fill === colors.warning)!
      expect(number.svg, where).toMatch(/attributeName="x"/)
      // What is inside the pieces shows once they have stopped moving.
      for (const l of (done.labels ?? []).filter(l => l.text === 'x' || l.text === String(b))) {
        expect(l.appear ?? 0, where).toBeGreaterThanOrEqual(1.3)
      }

      // Set as large as the controls allow: still on the page.
      const huge = yours.render({ top: side(9, 99), bottom: side(9, 99) }, false).background
      for (const y of [20, 7]) expect(end(onBar(huge, y)), where).toBeLessThanOrEqual(60 + 1e-3)
    })
  })

  it('calls the bars top and bottom, as the page draws them, never left and right', () => {
    each((stages, where) => {
      // Functions drop out of JSON, so this is every string the section shows outright.
      expect(JSON.stringify(stages[0]), where).not.toMatch(/(left|right) bar/)
      const c = stages[0].control!
      for (const v of controlValues(c)) {
        expect(c.coverage!([v]) ?? '', where).not.toMatch(/(left|right) bar/)
      }
    })
  })

  it('writes a true equation in every row, for every amount taken off', () => {
    const problems: string[] = []
    each((stages, where) => {
      const c = stages[0].control!
      const x = solutionOf(ownEquation(stages[0]), 'x')!
      for (const v of controlValues(c)) {
        const eq = c.row!(v)[1]
        if (!holdsAt(eq, 'x', x)) problems.push(`${where}: "${eq}" is false at x = ${x}`)
      }
    })
    expect(problems).toEqual([])
  })

  it('leaves the x terms alone at exactly one amount, and only opens the rule once it is tried', () => {
    each((stages, where) => {
      const c = stages[0].control!
      const alone = controlValues(c).filter(v => /^\d*x = \d+$/.test(c.row!(v)[1]))
      expect(alone, where).toHaveLength(1)
      expect(concludeGate(stages[0], [alone[0]]), where).toBeTruthy()
      const other = controlValues(c).find(v => v !== alone[0])!
      expect(concludeGate(stages[0], [other]), where).toBeTruthy()
      expect(concludeGate(stages[0], [other, alone[0]]), where).toBeNull()
    })
  })

  it('takes 2 off and still leaves something beside the x terms', () => {
    each((stages, where) => {
      expect(controlValues(stages[0].control!).length, where).toBeGreaterThanOrEqual(3)
    })
  })
})

describe('every block\'s lines', () => {
  it('hold at the solution, and every wrong line or number offered fails', () => {
    const problems: string[] = []
    each((stages, where) => {
      stages.forEach((stage, i) => equationBlocks(stage).forEach((b, k) => {
        const at = `${where} section ${i + 1} block ${k + 1}`
        const x = solutionOf(b.start, 'x')
        if (x === null) { problems.push(`${at}: "${b.start}" has no solution`); return }
        if (b.kind === 'solve') {
          b.steps.forEach((s, j) => {
            if (!holdsAt(s.line, 'x', x)) problems.push(`${at} step ${j + 1}: "${s.line}" is false at x = ${x}`)
            if (s.ask?.kind === 'choose') {
              for (const w of s.ask.wrong) {
                if (holdsAt(w.line, 'x', x)) problems.push(`${at} step ${j + 1}: "${w.line}" is offered as wrong but is TRUE`)
              }
            }
            if (s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction) {
              for (const w of s.ask.wrong ?? []) {
                const line = `${s.ask.before}${w.value < 0 ? `−${-w.value}` : w.value}${s.ask.after}`
                if (holdsAt(line, 'x', x)) problems.push(`${at} step ${j + 1}: ${w.value} is offered as wrong but is TRUE`)
              }
            }
          })
          if (named(b.steps.at(-1)!.line) !== x) problems.push(`${at}: does not end on x = ${x}`)
        }
        if (b.kind === 'compare') {
          for (const m of b.methods) {
            m.lines.forEach((l, j) => {
              if (!holdsAt(l.line, 'x', x)) problems.push(`${at} ${m.name} line ${j + 1}: "${l.line}" is false`)
            })
            if (named(m.lines.at(-1)!.line) !== x) problems.push(`${at} ${m.name}: does not end on x = ${x}`)
          }
        }
      }))
    })
    expect(problems.slice(0, 40)).toEqual([])
  })

  it('puts each slip exactly where it is said to be, with every later line following from it', () => {
    const problems: string[] = []
    each((stages, where) => {
      stages.forEach((stage, i) => stage.blocks?.forEach((b, k) => {
        if (b.kind !== 'mistake') return
        const at = `${where} section ${i + 1} block ${k + 1}`
        const x = solutionOf(b.start, 'x')!
        // The last line names the slipped answer — a whole number, or a fraction:
        // Amir's divide the wrong way round ends x = 1/6 (2026-12-02).
        const last = b.lines.at(-1)!.line
        const frac = /^x = \{(\d+)\/(\d+)\}$/.exec(last)
        const slipped = frac ? Number(frac[1]) / Number(frac[2]) : named(last)
        if (slipped === null || slipped === x) { problems.push(`${at}: the wrong answer is not wrong`); return }
        b.lines.forEach((l, j) => {
          if (j < b.wrongAt && !holdsAt(l.line, 'x', x)) problems.push(`${at} line ${j + 1} is wrong before the slip`)
          if (j === b.wrongAt && holdsAt(l.line, 'x', x)) problems.push(`${at} line ${j + 1} is not a slip`)
          // From the slip on, the working is right — about the wrong equation.
          if (j >= b.wrongAt && !holdsAt(l.line, 'x', slipped)) problems.push(`${at} line ${j + 1} does not follow`)
        })
        // Put right, it reaches the real answer.
        if (!b.fix.some(f => f.includes(`x = ${x}`))) problems.push(`${at}: the fix never reaches x = ${x}`)
      }))
    })
    expect(problems).toEqual([])
  })

  it('ends every solution a student types on a whole number', () => {
    each((stages, where) => {
      for (const stage of stages) {
        for (const b of equationBlocks(stage)) {
          const x = solutionOf(b.start, 'x')!
          expect(Number.isInteger(x), `${where}: ${b.start}`).toBe(true)
        }
      }
    })
  })
})

describe('the bars in sections 2–4 (review, 2026-12-01)', () => {
  it('draws every line a solution shows: true lines as two bars of one length', () => {
    const problems: string[] = []
    each((stages, where) => {
      stages.forEach((stage, i) => equationBlocks(stage).forEach((b, k) => {
        if (i === 0) return
        if (!b.bars) { problems.push(`${where} section ${i + 1} block ${k + 1}: no bars`); return }
        const x = solutionOf(b.start, 'x')!
        const lines = b.kind === 'solve' ? [b.start, ...b.steps.map(s => s.line)]
          : b.kind === 'mistake' ? [b.start, ...b.lines.slice(0, b.wrongAt).map(l => l.line)]
            : [b.start, ...b.methods.map(m => m.lines[0].line)]
        for (const line of lines) {
          if (barsMissing(line, 'x')) continue
          const ends = barEnds(line, 'x', x)!
          if (Math.abs(ends[0] - ends[1]) > 1e-9) problems.push(`${where}: "${line}" draws ${ends.join(' against ')}`)
          const g = equationBars(line, 'x', x, barsLength(lines, 'x', x))
          if (!g) problems.push(`${where}: "${line}" has no picture`)
          // What is DRAWN, not only the arithmetic: a true line is never called out.
          else if (g.labels!.some(l => /Not the same length/.test(l.text))) problems.push(`${where}: "${line}" drawn as untrue`)
        }
      }))
    })
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('draws each slip as two bars that do not match, and says so', () => {
    const problems: string[] = []
    each((stages, where) => {
      for (const b of stages[2].blocks ?? []) {
        if (b.kind !== 'mistake') continue
        const x = solutionOf(b.start, 'x')!
        const slip = b.lines[b.wrongAt].line
        const ends = barEnds(slip, 'x', x)
        if (!ends || Math.abs(ends[0] - ends[1]) < 1e-9) { problems.push(`${where}: "${slip}" looks true`); continue }
        const g = equationBars(slip, 'x', x, barsLength([b.start, ...b.lines.map(l => l.line)], 'x', x))!
        if (!g.labels!.some(l => /Not the same length/.test(l.text))) problems.push(`${where}: "${slip}" is not called out`)
      }
    })
    expect(problems).toEqual([])
  })

  it('draws every line of both methods in section 4, Beth\'s negatives too (2026-12-01)', () => {
    // Beth's lines had no picture: "a bar can't be that". Negatives are now
    // drawn as section 1 draws taking away — red dashed — and a side below
    // zero matches only another below zero by the same amount.
    const problems: string[] = []
    each((stages, where) => {
      const compare = stages[3].blocks![0]
      if (compare.kind !== 'compare') throw new Error('expected the comparison')
      const x = solutionOf(compare.start, 'x')!
      const all = [compare.start, ...compare.methods.flatMap(m => m.lines.map(l => l.line))]
      const length = barsLength(all, 'x', x)
      let below = 0
      let dashed = 0
      for (const line of all) {
        const g = equationBars(line, 'x', x, length)
        if (!g) { problems.push(`${where}: "${line}" has no picture (${barsMissing(line, 'x', x)})`); continue }
        if (g.labels!.some(l => /Not the same length/.test(l.text))) problems.push(`${where}: "${line}" drawn as untrue`)
        if (g.labels!.some(l => /Both sides below zero/.test(l.text))) below++
        if (g.background.includes(`stroke="${colors.danger}"`)) dashed++
        // Nothing runs off the page.
        for (const m of g.background.matchAll(/<rect x="([0-9.]+)" y="[0-9.]+" width="([0-9.]+)"/g)) {
          if (Number(m[1]) + Number(m[2]) > 60 + 1e-3) problems.push(`${where}: "${line}" runs off the page`)
        }
      }
      // Beth's method reaches a line with both sides below zero, and has taking away in it.
      if (below === 0) problems.push(`${where}: no line drawn below zero`)
      if (dashed === 0) problems.push(`${where}: nothing drawn as taken away`)
    })
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('keeps every label of every line\'s bars on the figure, and never on top of another', () => {
    // As barModel.test does for the controls' figures: a box per label, the
    // way the layout code places it. The total under a part-taken-off bar is
    // new, and sits between the two bars (2026-12-02).
    const problems: string[] = []
    const box = (g: RenderedGrid, l: NonNullable<RenderedGrid['labels']>[number]) => {
      const geo = gridGeometry(g.x, g.y)
      const cx = geo.px(l.x) + (l.dx ?? 0)
      const base = geo.py(l.y) + (l.dy ?? 0)
      return { x0: cx - labelHalfWidth(l.text), x1: cx + labelHalfWidth(l.text), y0: base - 9, y1: base + 2, W: geo.W, H: geo.H }
    }
    each((stages, where) => {
      stages.forEach((stage, i) => equationBlocks(stage).forEach(b => {
        if (i === 0 || !b.bars) return
        const x = solutionOf(b.start, 'x')!
        const lines = b.kind === 'solve' ? [b.start, ...b.steps.map(s => s.line)]
          : b.kind === 'mistake' ? [b.start, ...b.lines.map(l => l.line)]
            : [b.start, ...b.methods.flatMap(m => m.lines.map(l => l.line))]
        const length = barsLength(lines, 'x', x)
        for (const line of lines) {
          const g = equationBars(line, 'x', x, length)
          if (!g) continue
          const ls = g.labels ?? []
          const bs = ls.map(l => box(g, l))
          bs.forEach((p, a) => {
            if (!(p.x0 >= 0 && p.x1 <= p.W && p.y0 >= 0 && p.y1 <= p.H)) problems.push(`${where} "${line}": "${ls[a].text}" is off the figure`)
            for (let c = a + 1; c < bs.length; c++) {
              const q = bs[c]
              if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) problems.push(`${where} "${line}": "${ls[a].text}" overlaps "${ls[c].text}"`)
            }
          })
        }
      }))
    })
    expect([...new Set(problems)].slice(0, 20)).toEqual([])
  })

  it('draws −3x + 22 as 22 with three x\'s taken off its end, and −18 = −3x as two sides below zero', () => {
    type Rect = { x: number; w: number; y: number; svg: string }
    const rects = (svg: string): Rect[] =>
      [...svg.matchAll(/<rect x="([0-9.]+)" y="([0-9.]+)" width="([0-9.]+)"[^>]*\/?>/g)]
        .map(m => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), svg: m[0] }))
    const isDashed = (r: Rect) => r.svg.includes(`stroke="${colors.danger}"`) && r.svg.includes('stroke-dasharray')
    const x = 6
    const s = 60 / 22

    // −3x + 22 on the bottom (y 7): an amber 4, then three dashed x's — 22 in all.
    const mixed = equationBars('4 = −3x + 22', 'x', x, 22)!
    const bottom = rects(mixed.background).filter(r => r.y === 7)
    const solid = bottom.filter(r => !isDashed(r))
    const taken = bottom.filter(isDashed)
    expect(solid).toHaveLength(1)
    expect(solid[0].svg).toContain(`fill="${colors.warning}"`)
    expect(solid[0].w).toBeCloseTo(4 * s, 3)
    expect(taken).toHaveLength(3)
    taken.forEach(r => expect(r.w).toBeCloseTo(x * s, 3))
    expect(Math.max(...bottom.map(r => r.x + r.w))).toBeCloseTo(22 * s, 3)
    const words = mixed.labels!.map(l => l.text)
    // Named over the bar, not inside it, where "22" landed on the dashed x's.
    expect(words).toContain('right side: 22, with 3x taken off')
    expect(words.some(w => /Not the same length/.test(w))).toBe(false)

    // −18 = −3x: both sides wholly dashed, the same length, and said to be below zero.
    const neg = equationBars('−18 = −3x', 'x', x, 22)!
    const all = rects(neg.background)
    expect(all.every(isDashed)).toBe(true)
    const end = (y: number) => Math.max(...all.filter(r => r.y === y).map(r => r.x + r.w))
    expect(end(20)).toBeCloseTo(18 * s, 3)
    expect(end(7)).toBeCloseTo(18 * s, 3)
    expect(neg.labels!.map(l => l.text)).toContain('Both sides below zero, by the same amount')

    // And the whole 22 named underneath, on a bracket the length of the whole
    // bar, solid and taken off together (review, 2026-12-02).
    const total = mixed.labels!.find(l => l.text === '22')!
    expect(total).toBeDefined()
    expect(total.x).toBeCloseTo((22 * s) / 2, 3)
    expect(total.y).toBeLessThan(7)
    const bracket = rects(mixed.background).find(r => r.y < 7)!
    expect(bracket.x).toBe(0)
    expect(bracket.w).toBeCloseTo(22 * s, 3)

    // Below zero only matches below zero: −6 = 6 is the same length, but not true.
    const opposite = equationBars('−6 = 6', 'x', x, 22)!
    expect(opposite.labels!.some(l => /Not the same length/.test(l.text))).toBe(true)

    // Taking off from x pieces is dashed too, a piece at a time — never solid red over blue.
    const xs = equationBars('4x − 7 = 17', 'x', x, 24)!
    expect(rects(xs.background).some(r => r.svg.includes(`fill="${colors.danger}" fill-opacity="0.5"`))).toBe(false)
    const cut = rects(xs.background).filter(r => r.y === 20 && isDashed(r))
    expect(cut.length).toBeGreaterThanOrEqual(2)
    expect(cut.reduce((t, r) => t + r.w, 0)).toBeCloseTo(7 * (60 / 24), 3)

    // More taken off than is there has no picture.
    expect(barsMissing('x − 10 = −4', 'x', x)).toBe('more taken off than is there')
  })

  it('keeps one scale across a block, so a bar that is multiplied is seen to grow', () => {
    each((stages, where) => {
      const finish = stages[1].blocks![1]
      if (finish.kind !== 'solve') throw new Error('expected the faded example')
      const x = solutionOf(finish.start, 'x')!
      // {x/d} + e = f ends at f; x = d·q ends at x — the longest, the full width.
      expect(barsLength([finish.start, ...finish.steps.map(s => s.line)], 'x', x), where).toBe(x)
    })
  })
})

describe('no two slips read alike', () => {
  it('never has an answer that is already a number in its own equation', () => {
    // 3x + 5 = 20 with x = 5 drew each x piece the length of the 5 beside it,
    // and the two read as one (review, 2026-12-01). The same coincidence was
    // in 4x − 7 = 21 and 4x − 6 = 18.
    const problems: string[] = []
    each((stages, where) => {
      for (const stage of stages) {
        for (const eq of [...opening(stage), ...equationBlocks(stage).map(b => b.start)]) {
          if (!eq.includes('=')) continue
          const x = solutionOf(eq, 'x')
          const nums = (eq.match(/\d+/g) ?? []).map(Number)
          if (x !== null && nums.includes(x)) problems.push(`${where}: ${eq} has x = ${x}`)
        }
      }
    })
    expect(problems).toEqual([])
  })

  it('never repeats a number in an equation a block starts from', () => {
    // "5x − 5 = 15" made Jo's slip "the 5 was taken from 15" against "divide by
    // 5", and "6x + 2 = 2x + 22" put "subtract 2x" beside "subtract 2" (review
    // lessons, 2026-11-29): a repeated number makes two different moves read alike.
    const problems: string[] = []
    each((stages, where) => {
      for (const stage of stages) {
        for (const b of [...opening(stage), ...equationBlocks(stage).map(b => b.start)]) {
          if (!b.includes('=')) continue
          const nums = b.match(/\d+/g) ?? []
          if (new Set(nums).size !== nums.length) problems.push(`${where}: ${b}`)
        }
      }
    })
    expect(problems).toEqual([])
  })

  it('never names two different typed slips in one solution with the same words', () => {
    // "12 takes 4 away" and "16 takes 4 away" were two DIFFERENT slips in one
    // solution once, when the number taken away and the x coefficient were both 4.
    const problems: string[] = []
    each((stages, where) => {
      for (const stage of stages) {
        for (const b of stage.blocks ?? []) {
          if (b.kind !== 'solve') continue
          const heads = b.steps.flatMap(s => (s.ask?.kind === 'type'
            ? (s.ask.wrong ?? []).map(w => w.why.split('.')[0].replace(/^\S+ /, ''))
            : []))
          if (new Set(heads).size !== heads.length) problems.push(`${where}: ${heads.join(' | ')}`)
        }
      }
    })
    expect(problems).toEqual([])
  })
})

describe('the sections\' shapes', () => {
  it('predicts nowhere: section 1 opens on building bars instead (review, 2026-12-01)', () => {
    const stages = inv.build(draws[0])
    expect(stages.map(s => !!s.predict)).toEqual([false, false, false, false])
    expect(stages.map(s => !!s.build?.yours)).toEqual([true, false, false, false])
    expect(stages.map(s => (s.blocks ?? []).map(b => b.kind))).toEqual([
      [], ['solve', 'solve', 'solve', 'solve'], ['mistake', 'mistake'], ['compare', 'solve'],
    ])
  })

  it('fades the help in section 2: two shown, then one finished, then their own', () => {
    for (const p of draws) {
      const [worked, workedDivide, finish, own] = inv.build(p)[1].blocks!
      for (const b of [worked, workedDivide, finish, own]) if (b.kind !== 'solve') throw new Error('expected solutions')
      if (worked.kind !== 'solve' || workedDivide.kind !== 'solve' || finish.kind !== 'solve' || own.kind !== 'solve') return
      expect(worked.steps.every(s => !s.ask)).toBe(true)
      expect(workedDivide.steps.every(s => !s.ask)).toBe(true)
      expect(!finish.steps[0].ask && finish.steps.some(s => !!s.ask)).toBe(true)
      expect(own.steps.every(s => !!s.ask)).toBe(true)
    }
  })

  it('never asks section 2\'s student for a move a worked example has not shown first (2026-12-01)', () => {
    // "Now finish one" was x/3 + 4 = 9, the first divide the student met — and
    // they were asked to undo it unshown (review, 2026-12-01).
    const verb = (move: string) => move.split(' ')[0]
    for (const p of draws) {
      const blocks = inv.build(p)[1].blocks!.filter((b): b is Extract<Block, { kind: 'solve' }> => b.kind === 'solve')
      const shown = new Set<string>()
      for (const b of blocks) {
        for (const s of b.steps) {
          if (s.ask) expect(shown, `${JSON.stringify(p)}: "${s.move}" asked unshown`).toContain(verb(s.move))
          else shown.add(verb(s.move))
        }
      }
    }
  })

  it('works every sum out on a line of its own: 4x − 7 = 25, 4x = 25 + 7, 4x = 32, x = 32 ÷ 4, x = 8 (2026-12-01)', () => {
    // Divides and multiplies first; then adds and subtracts too, which went
    // straight from 4x − 7 = 25 to 4x = 32 (review, 2026-12-01). Every
    // section's working: solutions, mistakes and both methods compared.
    const problems: string[] = []
    for (const p of draws) {
      inv.build(p).slice(1).forEach((stage, si) => {
        for (const b of stage.blocks ?? []) {
          const runs = b.kind === 'solve' ? [b.steps]
            : b.kind === 'mistake' ? [b.lines]
              : b.kind === 'compare' ? b.methods.map(m => m.lines) : []
          for (const run of runs) {
            run.forEach((s, i) => {
              // A number added or taken off, or both sides multiplied or divided — not an x term moved.
              if (!/^((Add|Subtract) \d+ |(Divide|Multiply) both sides)/.test(s.move)) return
              const where = `section ${si + 2} ${JSON.stringify(p)}: "${s.line}"`
              // The line keeps the sum un-done…
              if (!/\d \+ \d|\d − \d|\d × \d|\{−?\d+\/−?\d+\}/.test(s.line)) problems.push(`${where} is already worked out`)
              // …and the next works it out.
              const next = run[i + 1]
              if (!next || !/^Work out /.test(next.move)) problems.push(`${where} is not followed by working it out`)
            })
          }
        }
      })
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('puts section 3\'s two slips on different lines (2026-12-01)', () => {
    // Every slip used to be the first line of working, the middle line shown.
    for (const p of draws) {
      const [jo, amir] = inv.build(p)[2].blocks!
      if (jo.kind !== 'mistake' || amir.kind !== 'mistake') throw new Error('expected mistakes')
      expect(jo.wrongAt, JSON.stringify(p)).not.toBe(amir.wrongAt)
      // Amir solves in the order expected — the number off first, then divide
      // (halving first was fair, but not expected: review, 2026-12-02) — and
      // slips at the divide, after two right lines.
      expect(amir.lines[0].move, JSON.stringify(p)).toMatch(/^Subtract \d+ from both sides/)
      expect(amir.lines[amir.wrongAt].move, JSON.stringify(p)).toMatch(/^Divide both sides/)
      expect(amir.wrongAt, JSON.stringify(p)).toBeGreaterThanOrEqual(2)
      expect(amir.reason.options[amir.reason.correct], JSON.stringify(p)).toMatch(/the wrong way round/)
      // Every line that is not the slip says why, when picked.
      amir.lines.forEach((_, i) => { if (i !== amir.wrongAt) expect(amir.notHere[i], `${JSON.stringify(p)} line ${i}`).not.toBe('') })
      jo.lines.forEach((_, i) => { if (i !== jo.wrongAt) expect(jo.notHere[i], `${JSON.stringify(p)} line ${i}`).not.toBe('') })
    }
  })

  it('says "work it out" to a sum typed into a box, not nothing (2026-12-01)', () => {
    for (const sum of ['11+7', '11 + 7', '18 ÷ 3', '18/3', '6×3', '2 × (4 + 1)', '20 − 4', '20-4']) {
      expect(typedSum(sum), sum).toBe(true)
    }
    for (const notSum of ['18', '−4', '-4', '3.5', 'eighteen', 'x + 1', '', '+']) {
      expect(typedSum(notSum), notSum).toBe(false)
    }
  })
})
