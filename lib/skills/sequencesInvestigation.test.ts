import { describe, it, expect } from 'vitest'
import {
  sequencesInvestigation as inv, addsTwo, isSquare, isTriangular, ruleText, undoneInOrder,
  S1_DOWN, S1_GAP, S1_START, S2_BACK, S2_ON, S2_OWN, S3_BACK, S3_NEGATIVE, S3_ON, S4_CLAIMS, S5_PATTERN, S5_ROWS,
  Q_BACK, Q_COUNTERS, Q_FIRST, Q_GAME, Q_GAP, Q_LETTERS, Q_PATTERN, Q_TRIANGULAR, Q_TWO_STEP,
} from '../../data/investigations/sequences'
import { allDraws, lineOptions, markTyped, sectionForQuestion } from './investigation'
import { entryForSkills, openingFor } from './skillEntry'
import { Q_NTH, Q_WHICH } from '../../data/investigations/nthTerm'
import { typedReply } from './typedExpression'
import { run } from './machine'
import {
  GAP, growTriangle, oneSquare, pairRow, pairsToSquares, patternRows, patterns, patternTable, spiral, spiralSquares, squares, termsRow, triangles, triangular,
} from './sequenceFigures'
import { labelHalfWidth } from './investigationFigures'
import { CELL } from '../questions/gridSvg'
import type { RenderedGrid } from '../questions/gridDraw'
import type { Stage } from '../../data/investigations/types'

/**
 * Sequences. Every sum on the page is true, every sequence follows the rule it
 * is said to, no wrong method lands on the right answer, and a wrong answer in
 * practice opens the section that teaches it.
 */

const expectNone = (problems: string[]) => expect(problems.slice(0, 10)).toEqual([])
const distinct = (xs: readonly (number | string)[]) => new Set(xs).size === xs.length
const steps = (xs: readonly number[]) => xs.slice(1).map((x, k) => x - xs[k])

/** Each section, once per version of it. */
function stages(section: number): Stage[] {
  const seen = new Map<string, Stage>()
  for (const p of allDraws(inv.parameters)) {
    const s = inv.build(p)[section]
    const key = JSON.stringify([s.ask, s.blocks, s.conclude])
    if (!seen.has(key)) seen.set(key, s)
  }
  return [...seen.values()]
}
const SECTIONS = [0, 1, 2, 3, 4]
const everyStage = () => SECTIONS.flatMap(k => stages(k).map(s => [k + 1, s] as const))

const labelled = (s: Stage, label: string) => {
  const b = s.blocks!.find(x => x.label === label)
  if (b?.kind !== 'solve') throw new Error(`no solve step called "${label}"`)
  return b
}
const typedAnswer = (s: Stage, label: string, step = 0) => {
  const ask = labelled(s, label).steps[step].ask
  if (ask?.kind !== 'type') throw new Error(`"${label}" step ${step + 1} is not typed`)
  return ask
}

// ─── Sums on the page ────────────────────────────────────────────────────────

function worth(text: string): number | null {
  const js = text.trim().replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
  if (!/^[\d\s+\-*/().]+$/.test(js) || !/\d/.test(js)) return null
  try {
    const v = Function(`return (${js})`)() as number
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

/** Every "this = that" in a piece of text that is not true. One with a gap in it, □, is no sum yet. */
function falseSums(text: string): string[] {
  const out: string[] = []
  for (const chain of text.match(/[(−□\d][\d\s()+−×÷.□]*(?:=\s*[(−□\d][\d\s()+−×÷.□]*)+/g) ?? []) {
    const sides = chain.split('=').map(s => s.trim().replace(/[.\s]+$/, ''))
    for (let k = 1; k < sides.length; k++) {
      const [l, r] = [worth(sides[k - 1]), worth(sides[k])]
      if (l !== null && r !== null && Math.abs(l - r) > 1e-9) out.push(`"${sides[k - 1]} = ${sides[k]}"`)
    }
  }
  return out
}

/** "x is a + b" in a wrong answer's reply: what was typed, and the sum it is said to come from. */
function falseReply(text: string): string | null {
  const m = /^(−?\d+(?:\.\d+)?) is (\(?−?\d+\)? [+−×÷] \(?−?\d+\)?)(?=[,.])/.exec(text)
  if (!m) return null
  return worth(m[1]) === worth(m[2]) ? null : m[0]
}

/** Every string anywhere in a stage, less Jo's wrong line, which is wrong on purpose. */
function strings(x: unknown): string[] {
  if (typeof x === 'string') return [x]
  if (Array.isArray(x)) return x.flatMap(strings)
  if (!x || typeof x !== 'object') return []
  return Object.entries(x).flatMap(([k, v]) => (k === 'figure' ? [] : strings(v)))
}

describe('every sum the page writes', () => {
  it('is true, in every version of every section', () => {
    const problems: string[] = []
    let read = 0
    let replies = 0
    for (const [k, s] of everyStage()) {
      for (const t of strings(s)) {
        read += (t.match(/=/g) ?? []).length
        if (/^−?\d+ is \(?−?\d+\)? [+−×÷]/.test(t)) replies++
        problems.push(...falseSums(t).map(f => `section ${k}: ${f} in "${t}"`))
        const reply = falseReply(t)
        if (reply) problems.push(`section ${k}: ${reply}`)
      }
    }
    expectNone(problems)
    expect(read).toBeGreaterThan(200)
    expect(replies).toBeGreaterThan(10)
  })

  it('is caught when it is not', () => {
    expect(falseSums('(12 + 6) × 3 = 30')).toHaveLength(1)
    expect(falseSums('42 ÷ 3 = 14, and 14 − 6 = 9.')).toHaveLength(1)
    expect(falseSums('6 + (−10) = −4. Or 5 + 9 × 3 = 5 + 27 = 32.')).toEqual([])
    expect(falseReply('16 is 6 + 11, with the minus sign left off.')).not.toBeNull()
    expect(falseReply('16 is 6 + 10, with the minus sign left off.')).toBeNull()
  })
})

describe('every typed answer', () => {
  it('is right as written, and each named wrong one is answered as itself, opening with it', () => {
    const problems: string[] = []
    let count = 0
    const says = (v: number) => (v < 0 ? `−${-v}` : String(v))
    for (const [, s] of everyStage()) {
      for (const b of s.blocks ?? []) {
        if (b.kind !== 'solve') continue
        for (const step of b.steps) {
          const ask = step.ask
          if (ask?.kind !== 'type') continue
          count++
          if (!typedReply(step, String(ask.answer))?.right) problems.push(`${ask.answer} marked wrong at "${step.line}"`)
          for (const w of ask.wrong ?? []) {
            const r = typedReply(step, String(w.value))
            if (!r || r.right || r.why !== w.why) problems.push(`${w.value} not answered as itself at "${step.line}"`)
            if (!w.why.startsWith(`${says(Number(w.value))} is `) && !new RegExp(`^${says(Number(w.value))} (adds|uses|goes|has|undoes|multiplies|takes) `).test(w.why)) {
              problems.push(`"${w.why}" does not open with ${w.value}`)
            }
          }
        }
      }
      if (s.predict?.on.kind === 'numbers') {
        for (const part of s.predict.on.parts) {
          if (!distinct([part.answer, ...part.traps.map(t => t.value)])) problems.push(`${s.ask}: two values are the same`)
          for (const t of part.traps) {
            const m = markTyped([part], [String(t.value)])
            if (m?.parts[0].text !== t.response || !t.response.startsWith(`${says(t.value)} `)) problems.push(`${t.value}: ${t.response}`)
          }
        }
      }
    }
    expectNone(problems)
    expect(count).toBeGreaterThan(40)
  })

  it('is not a number already in its question, or the box looks like that number', () => {
    const problems: string[] = []
    for (const [k, s] of everyStage()) for (const b of s.blocks!) {
      // Testing Ali's and Beth's answers is the exception: Beth's is meant to come to the second term.
      if (b.kind !== 'solve' || b.label === 'Who is right?') continue
      for (const { ask } of b.steps) {
        if (ask?.kind !== 'type') continue
        const given = [b.start, ask.before, ask.after].join(' ').match(/−?\d+/g)!.map(n => Number(n.replace('−', '-')))
        if (given.includes(Number(ask.answer))) problems.push(`section ${k}: ${ask.before}[${ask.answer}]${ask.after}`)
      }
    }
    expectNone(problems)
  })

  it('loses no trap to another one in any version, except where the numbers make it the same slip', () => {
    // Each block keeps the same number of named wrong answers whatever numbers it draws.
    const problems: string[] = []
    for (const k of SECTIONS) {
      const counts = new Map<string, Set<number>>()
      for (const s of stages(k)) for (const b of s.blocks!) {
        if (b.kind !== 'solve') continue
        b.steps.forEach((step, i) => {
          if (step.ask?.kind !== 'type') return
          const key = `${b.label} ${i + 1}`
          counts.set(key, (counts.get(key) ?? new Set()).add(step.ask.wrong?.length ?? 0))
        })
      }
      for (const [key, sizes] of counts) if (sizes.size > 1) problems.push(`section ${k + 1} ${key}: ${[...sizes]}`)
    }
    expectNone(problems)
  })
})

describe('section 1: the rule', () => {
  it('starts with two terms that fit adding and multiplying, and the third settles it', () => {
    stages(0).forEach(s => {
      const on = s.predict!.on
      if (on.kind !== 'choice') throw new Error('not a choice')
      expect(on.options[on.correct]).toContain('can\'t tell')
    })
    for (const a of S1_START) expect(steps([a, 2 * a, 4 * a])).not.toEqual([a, a])
  })

  it('goes past 0 at the term it asks for and not before', () => {
    for (const [top, less] of S1_DOWN) {
      expect(top - 3 * less).toBeGreaterThan(0)
      expect(top - 4 * less).toBeLessThan(0)
      // "The first term would be 1 − 6 = −5" must not be the next term.
      expect(1 - less).not.toBe(top - 4 * less)
    }
  })

  it('has a gap that neither adding again nor going halfway fills', () => {
    for (const s of stages(0)) {
      const fill = typedAnswer(s, 'A term missing', 1)
      expect(fill.wrong).toHaveLength(2)
    }
    for (const [, m] of S1_GAP) expect(m).toBeGreaterThan(2)
  })
})

describe('section 2: two steps', () => {
  it('gives whole numbers forwards and back, and undoing in the wrong order a different one', () => {
    for (const [ops, t] of S2_ON) expect(run([...ops, ...ops], t).every(Number.isInteger)).toBe(true)
    for (const [ops, t] of [...S2_BACK, ...S2_OWN]) {
      const second = run(ops, t)[2]
      const wrong = undoneInOrder(ops, second)
      expect(Number.isInteger(wrong)).toBe(true)
      expect(wrong).toBeGreaterThan(0)
      expect(wrong).not.toBe(t)
    }
  })

  it('has the reader find out who is right: Beth\'s comes to the second term and Ali\'s does not', () => {
    for (const s of stages(1)) {
      const b = labelled(s, 'Who is right?')
      const second = Number(b.start.match(/(\d+)$/)![1])
      expect(typedAnswer(s, 'Who is right?', 0).answer).not.toBe(second)
      expect(typedAnswer(s, 'Who is right?', 1).answer).toBe(second)
      expect(b.intro).not.toMatch(/right|wrong/)
    }
  })

  it('multiplies nothing hard without a calculator: 11 × 3 or 15 × 2, not 18 × 3', () => {
    for (const [ops, t] of S2_BACK) {
      const [, , second] = run(ops, t)
      for (const first of [t, undoneInOrder(ops, second)]) {
        const bracket = run(ops, first)[1]
        expect(bracket <= 12 || ops[1].by === 2, `${bracket} × ${ops[1].by}`).toBe(true)
      }
    }
    // Section 1's gap: the term before it ends in a 0.
    for (const [g, m] of S1_GAP) expect((g * m * m) % 10).toBe(0)
  })

  it('says a rule in words, in its own order', () => {
    expect(ruleText(S2_ON[0][0])).toBe('multiply by 2, then add 3')
    expect(ruleText(S2_BACK[0][0])).toBe('add 6, then multiply by 3')
  })

  it('has the student\'s own rule multiply first, so it is not the example again', () => {
    for (const [ops] of S2_BACK) expect(ops[1].kind).toBe('×')
    for (const [ops] of S2_OWN) expect(ops[0].kind).toBe('×')
  })
})

describe('section 3: the two before', () => {
  it('fits neither rule from section 1', () => {
    for (const pair of S3_ON) {
      const t = addsTwo(pair, 4)
      expect(new Set(steps(t)).size).toBe(3)
      expect(t[1] / t[0]).not.toBe(t[2] / t[1])
    }
  })

  it('shows three terms after the gap, and the one before it is found by subtracting', () => {
    for (const s of stages(2)) {
      const [b, c] = labelled(s, 'The one before').start.split(', ').slice(1).map(Number)
      expect(typedAnswer(s, 'The one before', 1).answer).toBe(c - b)
    }
    for (const [x, y] of S3_BACK) expect(2 * y - (x + y)).not.toBe(x)
  })

  it('has both sums with a negative come out below 0', () => {
    for (const pair of S3_NEGATIVE) for (const t of addsTwo(pair, 4).slice(2)) expect(t).toBeLessThan(0)
  })

  it('uses different numbers in each part', () => {
    for (let k = 0; k < 4; k++) expect(new Set([S3_ON[k], S3_BACK[k], S3_NEGATIVE[k]].map(String)).size).toBe(3)
  })
})

describe('section 4: squares and triangles', () => {
  it('sorts each list by what is in it: one square, one triangular and two neither', () => {
    for (const set of S4_CLAIMS) {
      expect(set.map(c => c.is).sort()).toEqual(['neither', 'neither', 'square', 'triangular'])
      for (const c of set) {
        expect(c.terms.every(isSquare), c.terms.join()).toBe(c.is === 'square')
        expect(c.terms.every(isTriangular), c.terms.join()).toBe(c.is === 'triangular')
        // A true one is a run with none left out.
        if (c.is !== 'neither') expect(new Set(steps(steps(c.terms))).size).toBe(1)
        // One that is neither has something right in it, or it tempts nobody.
        else expect(c.terms.some(t => isSquare(t) || isTriangular(t)), c.terms.join()).toBe(true)
      }
    }
  })

  it('offers the three kinds in the same order every time, with the right one marked', () => {
    for (const s of stages(3)) for (const step of labelled(s, 'Which kind?').steps) {
      const options = lineOptions(step, 'any')
      expect(options.map(o => o.label)).toEqual(['Square', 'Triangular', 'Neither'])
      const right = options.filter(o => o.right)
      expect(right).toHaveLength(1)
      expect(right[0].line).toBe(step.line)
      expect(step.line.endsWith(right[0].label!.toLowerCase())).toBe(true)
      for (const o of options) expect(o.line.endsWith(o.label!.toLowerCase())).toBe(true)
    }
  })

  it('never names the right kind in the reply to a wrong one', () => {
    for (const s of stages(3)) for (const step of labelled(s, 'Which kind?').steps) {
      if (step.ask?.kind !== 'choose') throw new Error('not a choice')
      for (const w of step.ask.wrong) expect(w.why).not.toMatch(/\b(square|triangular|neither)\b/i)
    }
  })

  it('goes over square numbers before asking about them', () => {
    for (const s of stages(3)) {
      const names = s.blocks!.map(b => b.label)
      expect(names.indexOf('Square numbers')).toBeLessThan(names.indexOf('Which kind?'))
      expect(typedAnswer(s, 'Square numbers').answer).toBe(25)
    }
  })

  it('adds two triangular numbers to make a square', () => {
    for (const n of [2, 3, 4]) expect(triangular(n - 1) + triangular(n)).toBe(n * n)
    expect([1, 2, 3, 4, 5, 6, 7].map(triangular)).toEqual([1, 3, 6, 10, 15, 21, 28])
  })
})

describe('section 5: pictures and numbers', () => {
  it('adds on to Pattern 8, and no slip gets there', () => {
    const answers = stages(4).map(s => typedAnswer(s, 'Use the numbers'))
    expect(answers.map(x => x.answer).sort()).toEqual(S5_PATTERN.map(([a, d]) => a + 7 * d).sort())
    for (const x of answers) expect(distinct([x.answer, ...x.wrong!.map(w => w.value)])).toBe(true)
  })

  it('never doubles to a right answer', () => {
    for (const [a, d] of S5_PATTERN) {
      const at = (n: number) => a + (n - 1) * d
      expect(2 * at(1)).not.toBe(at(2))
      expect(2 * at(2)).not.toBe(at(4))
      expect(2 * at(4)).not.toBe(at(8))
    }
  })

  it('has one row of pictures for the numbers, and it is the one marked right', () => {
    for (const s of stages(4)) {
      const block = labelled(s, 'From numbers to pictures')
      const wanted = block.start.match(/\d+/g)!.join()
      const rows = [...block.figure!(0).alt!.matchAll(/(Row [ABC]): (\d+), (\d+) and (\d+) dots/g)]
      expect(rows).toHaveLength(3)
      const options = lineOptions(block.steps[0], 'any')
      expect(options.map(o => o.label)).toEqual(['Row A', 'Row B', 'Row C'])
      rows.forEach((r, k) => expect(options[k].right).toBe(r.slice(2, 5).join() === wanted))
    }
    expect(new Set(S5_ROWS.map(r => r[2])).size).toBe(3)
  })

  it('leaves counting steps from the first term to the nth term lesson', () => {
    const problems: string[] = []
    for (const s of stages(4)) for (const t of strings(s)) if (/\b(9|nine) steps\b|Pattern 1 to Pattern/i.test(t)) problems.push(t)
    expectNone(problems)
  })
})

describe('the pictures', () => {
  const dots = (g: RenderedGrid) => [...g.background.matchAll(/<circle cx="([-\d.]+)" cy="([\d.]+)" r="[\d.]+" [^>]*fill="(\w+)"/g)]
    .map(m => ({ x: Number(m[1]), y: Number(m[2]), filled: m[3] === 'currentColor' }))
  const filled = (g: RenderedGrid) => dots(g).filter(d => d.filled).length

  it('have as many dots as they say', () => {
    expect(dots(triangles(4))).toHaveLength(1 + 3 + 6 + 10)
    for (const n of [5, 6, 7]) {
      expect(dots(growTriangle(n, true))).toHaveLength(triangular(n))
      expect(filled(growTriangle(n, true))).toBe(n)
      expect(filled(growTriangle(n, false))).toBe(0)
    }
    for (const [a, d] of S5_PATTERN) {
      expect(dots(patterns(a, d))).toHaveLength(3 * a + 3 * d)
      expect(filled(patterns(a, d))).toBe(3 * d)
    }
    expect(dots(squares(4))).toHaveLength(1 + 4 + 9 + 16)
    expect(dots(oneSquare(5))).toHaveLength(25)
  })

  it('leave a box for each pattern still to find', () => {
    const g = patternTable([5, 8, 11, 14, 17, 20, 23, 26], 4)
    expect(g.background.match(/<rect/g)).toHaveLength(4)
    expect(g.labels!.map(l => l.text)).not.toContain('26')
  })

  it('fit the spiral\'s squares together with no gap and no overlap', () => {
    const sides = [1, 1, 2, 3, 5, 8]
    const all = spiralSquares(sides)
    const xs = all.flatMap(s => [s.x, s.x + s.side])
    const ys = all.flatMap(s => [s.y, s.y + s.side])
    // They fill a rectangle exactly, and no two share any inside.
    expect((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))).toBe(sides.reduce((sum, s) => sum + s * s, 0))
    all.forEach((p, i) => all.slice(i + 1).forEach(q => {
      const over = p.x < q.x + q.side && q.x < p.x + p.side && p.y < q.y + q.side && q.y < p.y + p.side
      expect(over).toBe(false)
    }))
    expect(spiral().labels!.map(l => l.text)).toEqual(sides.map(String))
  })

  it('fit two triangles together into a full square, with no dot on another', () => {
    const g = dots(pairsToSquares(3, false))
    expect(g).toHaveLength(4 + 9 + 16)
    expect(new Set(g.map(d => `${d.x},${d.y}`)).size).toBe(g.length)
    // Left to right: 2 by 2, 3 by 3, 4 by 4, a gap wider than a dot's between them.
    const xs = [...new Set(g.map(d => d.x))].sort((a, b) => a - b)
    const blocks: number[][] = [[]]
    xs.forEach((x, k) => (k && x - xs[k - 1] > GAP + 0.01 ? blocks.push([x]) : blocks.at(-1)!.push(x)))
    expect(blocks.map(b => b.length)).toEqual([2, 3, 4])
    for (const b of blocks) {
      const square = g.filter(d => b.includes(d.x))
      expect(square).toHaveLength(b.length ** 2)
      expect(square.filter(d => d.filled)).toHaveLength(triangular(b.length))
    }
  })

  it('show the two triangles being added at the step that adds them', () => {
    for (const s of stages(3)) {
      const block = labelled(s, 'Two triangles together')
      block.steps.forEach((step, at) => {
        if (step.ask?.kind !== 'type') return
        const [a, b] = String(step.ask.before).match(/\d+/g)!.map(Number)
        const g = block.figure!(at)
        expect(g.labels!.slice(-3).map(l => l.text)).toEqual([String(a), '+', String(b)])
        // Those two, and the squares already made.
        const made = Array.from({ length: at }, (_, k) => (k + 2) ** 2).reduce((x, y) => x + y, 0)
        expect(dots(g)).toHaveLength(made + a + b)
      })
    }
  })

  it('draw as many dots in each row of pictures as its numbers', () => {
    for (const [a, d] of S5_ROWS) expect(dots(patternRows([[a, d], [d, a], [a, a]]))).toHaveLength(3 * (a + d) + 3 * (d + a) + 6 * a)
  })

  /** Every picture the lesson draws, at every step. */
  const drawn = (): RenderedGrid[] => {
    const out: RenderedGrid[] = []
    for (const [, s] of everyStage()) {
      if (s.figure) out.push(s.figure)
      for (const b of s.blocks!) if (b.kind === 'solve' && b.figure) for (let at = 0; at <= b.steps.length; at++) out.push(b.figure(at))
    }
    return out
  }

  it('stay inside their frame, with labels clear of each other and of the dots', () => {
    const problems: string[] = []
    for (const g of drawn()) {
      for (const d of dots(g)) {
        // The canvas keeps 40 units on the left for an axis, so a dot may sit a little past 0.
        if (d.x < -1 || d.x > g.x.max - 0.2 || d.y > g.y.max - 0.2) problems.push(`${g.alt}: a dot at ${d.x}, ${d.y}`)
        for (const l of g.labels!) {
          if (Math.abs(l.x - d.x) < labelHalfWidth(l.text) / CELL && Math.abs(l.y - d.y) < 0.45) problems.push(`${g.alt}: "${l.text}" on a dot`)
        }
      }
      for (const l of g.labels!) for (const m of g.labels!) {
        if (l === m || l.y !== m.y || l.x > m.x) continue
        if (m.x - l.x < (labelHalfWidth(l.text) + labelHalfWidth(m.text)) / CELL + 0.05) problems.push(`${g.alt}: "${l.text}" and "${m.text}"`)
      }
    }
    expectNone(problems)
    expect(drawn().length).toBeGreaterThan(50)
  })

  it('never show an answer before it is given', () => {
    const problems: string[] = []
    for (const [k, s] of everyStage()) for (const b of s.blocks!) {
      if (b.kind !== 'solve' || !b.figure) continue
      b.steps.forEach((step, at) => {
        const ask = step.ask
        if (ask?.kind !== 'type') return
        const says = Number(ask.answer) < 0 ? `−${-Number(ask.answer)}` : String(ask.answer)
        if (b.start.split(/[^\d−]+/).includes(says)) return
        const texts = b.figure!(at).labels!.flatMap(l => l.text.split(' '))
        if (texts.includes(says)) problems.push(`section ${k} "${b.label}" step ${at + 1} shows ${says}`)
      })
    }
    expectNone(problems)
  })

  it('mark a row of terms with one label per step', () => {
    expect(() => termsRow(['1', '2'], [])).toThrow()
    expect(termsRow(['1', '3', '9'], ['× 3', '× 3']).background.match(/<path/g)).toHaveLength(2)
    expect(pairRow(['□', '9', '13', '22'], 0).labels!.map(l => l.text)).toEqual(['9', '13', '22', '+'])
    // A term still to find is a box, not a character.
    expect(pairRow(['□', '9', '13', '22'], 0).background.match(/<rect/g)).toHaveLength(1)
  })
})

it('is no longer under construction, and every section closes with a question', () => {
  expect(inv.underConstruction).toBeUndefined()
  for (const [k, s] of everyStage()) expect(s.check?.length ?? 0, `section ${k}`).toBeGreaterThan(0)
})

it('ends on the pictures, with no rule to fill in, and says that every row is a sequence', () => {
  for (const s of stages(4)) {
    expect(s.conclude).toBeUndefined()
    const block = labelled(s, 'From numbers to pictures')
    const rows = [...block.figure!(0).alt!.matchAll(/(Row [ABC]): (\d+), (\d+) and (\d+) dots/g)]
    for (const [, name, ...n] of rows) expect(`${block.steps[0].line} ${block.after}`).toContain(`${name} goes with ${n.join(', ')}, …`)
  }
})

it('has no boxes to try numbers in: every section asks for a decision or an answer', () => {
  for (const [, s] of everyStage()) expect(s.control).toBeUndefined()
})

it('uses the plain words: place in the sequence, never "index", "successive" or "consecutive"', () => {
  const problems: string[] = []
  for (const [, s] of everyStage()) for (const t of strings(s)) if (/\bindex\b|successive|consecutive|recursive|recurrence/i.test(t)) problems.push(t)
  expectNone(problems)
})

describe('where a wrong answer goes', () => {
  const at = (q: string, tag?: string) => sectionForQuestion(inv, q, tag)

  it('is the section on it, whatever slip the trap names', () => {
    expect(at(Q_GAP)).toBe(0)
    expect(at(Q_TWO_STEP, 'stopped_one_step_early')).toBe(1)
    expect(at(Q_BACK, 'steps_in_wrong_order')).toBe(1)
    expect(at(Q_BACK, 'answered_a_different_quantity')).toBe(1)
    expect(at(Q_FIRST, 'answered_a_different_quantity')).toBe(2)
    expect(at(Q_FIRST, 'subtracted_in_the_wrong_order')).toBe(2)
    expect(at(Q_LETTERS)).toBe(2)
    expect(at(Q_TRIANGULAR)).toBe(3)
    expect(at(Q_PATTERN, 'stopped_at_an_intermediate')).toBe(4)
    expect(at(Q_COUNTERS)).toBe(3)
    expect(at(Q_GAME)).toBe(4)
    expect(at(Q_GAME, 'stopped_at_an_intermediate')).toBe(4)
  })

  it('is nowhere for the two nth term questions, which moved to the next lesson\'s skill (the user, 2027-01-02)', () => {
    for (const q of [Q_NTH, Q_WHICH]) {
      expect(at(q)).toBeNull()
      expect(Object.keys(inv.questionSections!)).not.toContain(q)
    }
    expect(entryForSkills(['finding_the_nth_term'], new Set(), { questionId: Q_NTH }))
      .toEqual({ kind: 'investigation', skillId: 'finding_the_nth_term', section: 0 })
    expect(entryForSkills(['finding_the_nth_term', 'solving_linear_equations'], new Set(), { questionId: Q_WHICH }))
      .toEqual({ kind: 'investigation', skillId: 'finding_the_nth_term', section: 3 })
  })

  it('and the track opens the skill with the lesson', () => {
    expect(openingFor('sequences')?.kind).toBe('investigation')
  })
})
