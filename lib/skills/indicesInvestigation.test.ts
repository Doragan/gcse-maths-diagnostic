import { describe, it, expect } from 'vitest'
import {
  indicesInvestigation as inv, S1, S1_OWN, S2, S3, S4, S5, S5_MORE, CUBES_TYPED, ladderFor,
  cubeTraps, cubeRootWrong, decimalTraps, orderTraps,
} from '../../data/investigations/indices'
import { allDraws, markTyped } from './investigation'
import { typedReply } from './typedExpression'
import { repeatsNumbers } from './checkValues'
import { cubeGrid, hundredthsGrid, isSquare, tileGrid, tileSquare, TILE_MAX, CUBE_MAX } from './indicesFigures'
import type { Block, Stage, TypedPart } from '../../data/investigations/types'

/**
 * Indices. Every sum the page writes is true, every rule it states holds for
 * every value a student can try, every trap is a different number that answers
 * as itself, and no draw lets a wrong method land on the right answer.
 */

const expectNone = (problems: string[]) => expect(problems.slice(0, 10)).toEqual([])

/** Each section's stage, once per draw of its own numbers. */
function stages(section: number): Stage[] {
  const seen = new Set<string>()
  return allDraws(inv.parameters)
    .map(p => inv.build(p)[section])
    .filter(s => (seen.has(JSON.stringify(s.ask) + JSON.stringify(s.blocks ?? [])) ? false
      : (seen.add(JSON.stringify(s.ask) + JSON.stringify(s.blocks ?? [])), true)))
}

const show = (v: number) => String(+v.toFixed(6)).replace('-', '−')

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/**
 * The page's powers and roots in a form the checker reads: 7⁴ as 7^4, √49 and
 * √(100 − 64) as q(…), ∛27 as c(…). Done before the sums are found, so 7⁴ is
 * one side of a sum rather than a 7 followed by a word.
 */
function plainMaths(text: string): string {
  return text
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => `^${[...m].map(ch => SUPERSCRIPT.indexOf(ch)).join('')}`)
    .replace(/√\(([^)]*)\)/g, 'q($1)')
    .replace(/√(\d+(?:\.\d+)?)/g, 'q($1)')
    .replace(/∛(\d+(?:\.\d+)?)/g, 'c($1)')
}

/** The value of a line of arithmetic as the page writes it: "2 × 2 × 2". Null if it is not one. */
function value(text: string): number | null {
  const js = text.trim().replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
  if (!/^[\d\s+\-*/().^qc]+$/.test(js) || /[+\-*/(^]\s*$/.test(js) || /^\s*[+*/)^]/.test(js)) return null
  const run = js
    // A power binds to the number or bracket it is written on: −4^2 is −(4²).
    .replace(/(\d+(?:\.\d+)?|\([^()]*\))\^(\d+)/g, '(($1)**$2)')
    .replace(/q\(/g, 'Math.sqrt(').replace(/c\(/g, 'Math.cbrt(')
  try {
    const v = Function(`return (${run})`)() as number
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

/** Every chain of sums in a piece of text whose sides are all arithmetic, and false. */
function falseSums(text: string): string[] {
  const out: string[] = []
  const plain = plainMaths(text.replace(/<[^>]+>/g, ''))
  for (const chain of plain.match(/[−\d(qc][\d\s+−×÷().^qc]*(?:=\s*[−\d(qc][\d\s+−×÷().^qc]*)+/g) ?? []) {
    const sides = chain.split('=').map(s => s.trim().replace(/[.,:]+$/, '').trim())
    const values = sides.map(value)
    for (let k = 1; k < values.length; k++) {
      const [l, r] = [values[k - 1], values[k]]
      if (l === null || r === null) continue
      if (Math.abs(l - r) > 1e-9) out.push(`"${sides[k - 1]} = ${sides[k]}" in "${plain}"`)
    }
  }
  return out
}

/** Everything a stage writes that may carry a sum. Jo's and Ravi's wrong lines are wrong on purpose. */
function prose(stage: Stage): string[] {
  const p = stage.predict
  const typed = p?.on.kind === 'numbers' ? p.on.parts.flatMap((x: TypedPart) => [x.right, ...x.traps.map(t => t.response)]) : []
  const choice = p?.on.kind === 'choice' ? p.on.wrong : []
  const blocks = (stage.blocks ?? []).flatMap((b: Block) => {
    if (b.kind === 'solve') {
      return [b.intro, b.after ?? '', ...b.steps.flatMap(s => [s.move, s.line,
        ...(s.ask?.kind === 'type' && !s.ask.expression && !s.ask.clock && !s.ask.standardForm && !s.ask.fraction ? s.ask.wrong?.map(w => w.why) ?? [] : [])])]
    }
    if (b.kind === 'mistake') return [b.intro, ...b.notHere, ...b.reason.wrong, ...b.fix]
    if (b.kind === 'compare') return [b.intro, ...b.methods.flatMap(m => m.lines.map(l => l.line)), ...b.question.wrong, ...b.explain]
    return []
  })
  return [stage.ask, p?.right ?? '', ...(p?.explain ?? []), ...typed, ...choice, ...blocks,
    ...(stage.conclude?.slots.flatMap(s => s.diagnosis) ?? []), stage.conclude?.because ?? '',
    stage.naming?.means ?? '', stage.naming?.onThePaper ?? '']
}

/** A typed prediction's one part. */
function partOf(stage: Stage): TypedPart {
  const on = stage.predict!.on
  if (on.kind !== 'numbers') throw new Error('expected a typed prediction')
  return on.parts[0]
}

/** Each trap marked as itself, opening "<value> is", none the answer or each other, and the answer marked right. */
function typedTraps(stage: Stage, problems: string[]) {
  const part = partOf(stage)
  const values = part.traps.map(t => t.value)
  if (new Set(values).size !== values.length) problems.push(`${stage.ask}: two traps are the same number: ${values}`)
  for (const t of part.traps) {
    if (Math.abs(t.value - part.answer) < 1e-9) problems.push(`${stage.ask}: trap ${t.value} is the answer`)
    const verdict = markTyped([part], [show(t.value).replace('−', '-')])
    if (!verdict || verdict.right) problems.push(`${stage.ask}: ${t.value} marked right`)
    else if (verdict.parts[0].text !== t.response) problems.push(`${stage.ask}: ${t.value} answered by another response`)
    if (!t.response.startsWith(`${show(t.value)} is `)) problems.push(`${stage.ask}: "${t.response}" does not open "${show(t.value)} is"`)
  }
  if (!markTyped([part], [show(part.answer)])!.right) problems.push(`${stage.ask}: the answer is marked wrong`)
}

/** Every typed step in a block: the answer right, each named wrong one answered as itself, opening with its value. */
function typedSteps(b: Block, where: string, problems: string[]) {
  if (b.kind !== 'solve') return
  for (const s of b.steps) {
    if (s.ask?.kind !== 'type' || s.ask.expression || s.ask.clock || s.ask.standardForm || s.ask.fraction) continue
    const right = typedReply(s, show(s.ask.answer).replace('−', '-'))
    if (!right?.right) problems.push(`${where}: ${s.ask.answer} marked wrong`)
    for (const w of s.ask.wrong ?? []) {
      if (Math.abs(w.value - s.ask.answer) < 1e-9) problems.push(`${where}: named wrong ${w.value} is the answer`)
      const r = typedReply(s, show(w.value).replace('−', '-'))
      if (!r || r.right || r.why !== w.why) problems.push(`${where}: ${w.value} not answered as itself`)
      if (!w.why.startsWith(`${show(w.value)} is `)) problems.push(`${where}: "${w.why}" does not open "${show(w.value)} is"`)
    }
  }
}

describe('every sum the page writes', () => {
  it('is true, on every draw', () => {
    const problems: string[] = []
    for (let k = 0; k < 5; k++) for (const s of stages(k)) for (const t of prose(s)) problems.push(...falseSums(t))
    expectNone(problems)
  })

  it('is caught when it is not', () => {
    expect(falseSums('2 × 2 × 2 = 6')).toHaveLength(1)
    expect(falseSums('0.3 × 0.3 = 0.09, and 3 × 3 = 9')).toEqual([])
    // Powers and roots are read, not skipped.
    expect(falseSums('2⁵ = 25')).toHaveLength(1)
    expect(falseSums('√(100 − 64) = 4')).toHaveLength(1)
    expect(falseSums('∛27 = 9')).toHaveLength(1)
    expect(falseSums('−4² = −(4 × 4) = −16, and (−4)² = 16')).toEqual([])
  })
})

describe('every typed answer', () => {
  it('answers each named wrong number as itself, opening with it, on every draw', () => {
    const problems: string[] = []
    for (let k = 0; k < 5; k++) {
      for (const s of stages(k)) {
        if (s.predict?.on.kind === 'numbers') typedTraps(s, problems)
        s.blocks?.forEach((b, j) => typedSteps(b, `section ${k + 1} block ${j + 1}`, problems))
      }
    }
    expectNone(problems)
  })
})

describe('section 1: powers', () => {
  it('never compares two powers that are equal, and the bigger one is the answer', () => {
    for (const [a, b] of S1) expect(a ** b).not.toBe(b ** a)
    for (const s of stages(0)) {
      const on = s.predict!.on
      if (on.kind !== 'choice') throw new Error('expected a choice')
      const [a, b] = S1.find(([x, y]) => s.ask.startsWith(`${x}`) && s.ask.includes(`${y} to the power ${x}`))!
      const bigger = a ** b > b ** a ? `${a}` : `${b}`
      expect(on.options[on.correct].startsWith(bigger)).toBe(true)
    }
  })

  it('never says a power "counts": it tells you how many multiply, as shorthand (review, 2026-12-21)', () => {
    const problems: string[] = []
    for (let k = 0; k < 5; k++) {
      for (const s of stages(k)) {
        const words = [...prose(s), ...(s.conclude?.sentence ?? []), s.naming?.elsewhere ?? '']
        for (const t of words) if (/\b(power|index|it|exponent)s? counts?\b/i.test(t)) problems.push(t)
      }
    }
    expectNone(problems)
  })

  it('names the other words for a power rather than defining index', () => {
    const naming = stages(0)[0].naming!
    expect(naming.label).toBe('Other words for it')
    for (const w of ['power', 'index', 'exponent']) expect(naming.means).toContain(w)
  })

  it('has the bigger power lose at least once, so "the bigger index wins" is not a rule', () => {
    expect(S1.some(([a, b]) => (a ** b > b ** a) !== (b > a))).toBe(true)
  })

  it('answers "the same" as the power taken for a multiplier', () => {
    for (const s of stages(0)) {
      const on = s.predict!.on
      if (on.kind !== 'choice') throw new Error('expected a choice')
      const same = on.options.indexOf('They are the same')
      expect(on.wrong[same]).toMatch(/would be the same if a power multiplied/)
    }
  })

  it('climbs a ladder that shows a power is not the base times the power, then carries on down to the power 0', () => {
    for (const s of stages(0)) {
      const ladder = s.blocks!.find(b => b.kind === 'ladder')
      if (ladder?.kind !== 'ladder') throw new Error('expected a ladder')
      // A row past 2² must exist, where the power and "times the power" part company.
      expect(ladder.up.some(n => ladder.base ** n !== ladder.base * n)).toBe(true)
      expect(ladder.down).toEqual([1, 0])
    }
    expect(ladderFor(2).up.at(-1)).toBeGreaterThanOrEqual(4)
  })

  it('never writes a multiplication as a power where the base is the power, or one sign short', () => {
    for (const [c, k] of S1_OWN) {
      expect(c).not.toBe(k)
      expect(c).not.toBe(k - 1)
    }
  })
})

describe('the try-it figures', () => {
  it('draw before anything is tried, and draw the row picked rather than the last one', () => {
    for (const k of [1, 3]) {
      for (const s of stages(k)) {
        const c = s.control!
        expect(() => c.render!([], 0)).not.toThrow()
        const [lo, hi] = k === 1 ? [20, 50] : [0.3, 1.5]
        expect(JSON.stringify(c.render!([lo, hi], 0))).toBe(JSON.stringify(c.render!([lo], 0)))
      }
    }
  })
})

describe('section 2: squares and square roots', () => {
  it('lays every number of tiles the control allows, filled and empty places adding up', () => {
    const problems: string[] = []
    for (let n = 1; n <= TILE_MAX; n++) {
      const g = tileGrid(n)
      const filled = (g.background.match(/fill-opacity="0.3"/g) ?? []).length
      const empty = (g.background.match(/stroke-dasharray/g) ?? []).length
      const { side, left } = tileSquare(n)
      const outer = left > 0 ? side + 1 : side
      if (filled !== n) problems.push(`${n}: ${filled} tiles drawn`)
      if (filled + empty !== outer * outer) problems.push(`${n}: ${filled + empty} places, not ${outer * outer}`)
      if (side + 1 > g.x.max) problems.push(`${n}: wider than its frame`)
    }
    expectNone(problems)
  })

  it('grows each square from its corner a whole square at a time, not row by row (review, 2026-12-21)', () => {
    const problems: string[] = []
    for (let side = 1; side <= 10; side++) {
      // A filled tile's fadeIn: dur is its start + 0.25 (or 0.25 from the start).
      const starts = [...tileGrid(side * side).background.matchAll(/fill-opacity="0.3"[^>]*><animate[^>]*dur="([\d.]+)s"/g)]
        .map(m => Math.round((Number(m[1]) - 0.25) * 1000))
      const times = [...new Set(starts)].sort((p, q) => p - q)
      if (times.length !== side) problems.push(`${side}: ${times.length} steps, not ${side}`)
      // By the end of each step, the tiles in make a square: 1, 4, 9 …
      times.forEach((t, j) => {
        const inBy = starts.filter(s => s <= t).length
        if (inBy !== (j + 1) ** 2) problems.push(`${side}: ${inBy} tiles after step ${j + 1}, not ${(j + 1) ** 2}`)
      })
    }
    expectNone(problems)
  })

  it('says a square or cube number is what you get when you multiply a whole number (review, 2026-12-21)', () => {
    for (const [k, kind, by] of [[1, 'square', 'by itself'], [2, 'cube', 'by itself, then by itself again']] as const) {
      for (const s of stages(k)) {
        const c = s.conclude!
        expect(c.sentence[0]).toBe(`A ${kind} number is what you get when you multiply a whole number `)
        expect(c.slots[0].options[c.slots[0].correct]).toBe(by)
      }
    }
  })

  it('calls a number square exactly when it is a whole number times itself', () => {
    const squares = new Set(Array.from({ length: 10 }, (_, k) => (k + 1) ** 2))
    for (let n = 1; n <= TILE_MAX; n++) expect(isSquare(n)).toBe(squares.has(n))
  })

  it('opens the rule only with a square and a non-square tried', () => {
    const c = stages(1)[0].control!
    expect(c.coverage([36])).not.toBeNull()
    expect(c.coverage([20, 50])).not.toBeNull()
    expect(c.coverage([36, 20])).toBeNull()
  })

  it('writes a row that is true for every number of tiles', () => {
    const c = stages(1)[0].control!
    for (let n = 1; n <= TILE_MAX; n++) {
      const [tiles, sq, side] = c.row!(n)
      expect(tiles).toBe(String(n))
      expect(sq).toBe(isSquare(n) ? 'yes' : 'no')
      const r = Math.floor(Math.sqrt(n))
      expect(side).toBe(isSquare(n) ? `${r}, as ${r} × ${r} = ${n}` : `between ${r} and ${r + 1}`)
    }
  })

  it('never predicts a square where halving or sharing round the sides would be right', () => {
    for (const n of S2) {
      const r = Math.sqrt(n)
      expect(Number.isInteger(r)).toBe(true)
      expect(n / 2).not.toBe(r)
      expect(n / 4).not.toBe(r)
    }
  })
})

describe('section 3: cubes and cube roots', () => {
  it('never predicts a side where two of its traps, or a trap and the answer, are one number', () => {
    for (const [s] of S3) {
      const t = Object.values(cubeTraps(s))
      expect(new Set([...t, s ** 3]).size).toBe(t.length + 1)
    }
    // The two sides left out, and why.
    expect(cubeTraps(3).timesThree).toBe(cubeTraps(3).oneLayer)
    expect(cubeTraps(6).outside).toBe(6 ** 3)
  })

  it('builds the cube a layer at a time as each cube number is typed', () => {
    for (const s of stages(2)) {
      const build = s.blocks![0]
      if (build.kind !== 'solve' || !build.figure) throw new Error('expected a solve block with a figure')
      build.steps.forEach((_, at) => {
        const layers = (build.figure!(at).background.match(/<g /g) ?? []).length
        expect(layers).toBe(CUBES_TYPED[at])
        // Drawn while that cube number is being typed, so it never says it.
        const words = (build.figure!(at).labels ?? []).map(l => l.text).join(' ')
        expect(words).not.toMatch(new RegExp(`\\b${CUBES_TYPED[at] ** 3}\\b`))
      })
    }
    for (let side = 1; side <= CUBE_MAX; side++) expect(cubeGrid(side).background).not.toBe('')
  })

  it('gives Ravi a number that divides by 3 exactly, to an answer that is not the cube root', () => {
    for (const [, R] of S3) {
      expect(Number.isInteger(R / 3)).toBe(true)
      expect(R / 3).not.toBe(Math.round(Math.cbrt(R)))
      expect(Math.round(Math.cbrt(R)) ** 3).toBe(R)
    }
  })

  it('names a third of the student\'s own cube number however it is typed, and the square root where there is one', () => {
    expect(cubeRootWrong(64).map(w => w.value)).toEqual([21.33, 21.3, 32, 8])
    expect(cubeRootWrong(125).map(w => w.value)).toEqual([41.67, 41.7, 62.5])
  })
})

describe('section 4: squaring a decimal', () => {
  it('never squares 0.2 or 0.1, where two traps, or a trap and the answer, are one number', () => {
    for (const [, b] of S4) {
      const t = Object.values(decimalTraps(b))
      expect(new Set([...t, (b * b) / 100]).size).toBe(t.length + 1)
    }
    expect(decimalTraps(2).onePlace).toBe(decimalTraps(2).doubled)
  })

  it('draws every side the control allows, and says smaller exactly below 1', () => {
    const c = stages(3)[0].control!
    for (let t = 1; t <= 20; t++) {
      const side = t / 10
      expect(hundredthsGrid(side).background).toContain('<rect')
      const [shown, sq, verdict] = c.row!(side)
      expect(shown).toBe(String(side))
      expect(Number(sq)).toBeCloseTo(side * side, 9)
      expect(verdict).toBe(side < 1 ? 'smaller' : side > 1 ? 'bigger' : 'the same')
    }
  })

  it('opens the rule only with a side below 1 and one above it', () => {
    const c = stages(3)[0].control!
    expect(c.coverage([0.3, 0.5])).not.toBeNull()
    expect(c.coverage([1.5])).not.toBeNull()
    expect(c.coverage([0.3, 1.5])).toBeNull()
  })

  it('predicts bigger or smaller, then works out a different decimal with the traps (review, 2026-12-21)', () => {
    const drawn = stages(3)
    expect(drawn).toHaveLength(S4.length)
    for (const s of drawn) {
      const [a, b, h] = S4.find(([aa]) => s.ask === `Is 0.${aa}² bigger or smaller than 0.${aa}?`)!
      const on = s.predict!.on
      if (on.kind !== 'choice') throw new Error('expected a choice')
      expect(on.options[on.correct]).toBe('Smaller')
      // Its own decimal: not the one predicted (the picture shows that), nor the root the next block asks for.
      expect(b).not.toBe(a)
      expect(b * b).not.toBe(h)
      const own = s.blocks![0]
      if (own.kind !== 'solve') throw new Error('expected a solution')
      expect(own.start).toBe(`0.${b}²`)
      const ask = own.steps[0].ask!
      if (ask.kind !== 'type') throw new Error('expected a typed step')
      expect(ask.answer).toBeCloseTo((b * b) / 100, 9)
      expect(new Set(ask.wrong!.map(w => w.value))).toEqual(new Set(Object.values(decimalTraps(b))))
    }
  })

  it('never suggests a side whose row in the table answers one of the section\'s questions', () => {
    const asked = S4.flatMap(([a, b, h]) => [a, b, Math.round(Math.sqrt(h))].map(t => t / 10))
    for (const s of stages(3)) {
      for (const v of s.control!.suggest ?? []) expect(asked).not.toContain(v)
    }
  })

  it('square-roots a decimal that is not the one squared', () => {
    for (const [a, , h] of S4) {
      expect(Number.isInteger(Math.sqrt(h))).toBe(true)
      expect(h).not.toBe(a * a)
    }
  })
})

describe('section 5: powers first', () => {
  it('never squares a 2, where a² and a × 2 are one number', () => {
    for (const [k, a] of S5) {
      expect(a).not.toBe(2)
      const { squaredK, ...rest } = orderTraps(k, a)
      const t = Object.values(rest)
      expect(new Set([...t, k * a * a]).size).toBe(t.length + 1)
      // Squaring the 2 in 2 × a² gives 4a, which is the doubling trap's number too: one response is enough.
      if (k !== 2) expect([...t, k * a * a]).not.toContain(squaredK)
      else expect(squaredK).toBe(rest.asDouble)
    }
    // And the prediction names it only where it is a number of its own.
    for (const s of stages(4)) {
      const on = s.predict!.on
      if (on.kind !== 'numbers') throw new Error('expected a typed prediction')
      const [k] = S5.find(([kk, aa]) => s.ask.startsWith(`Work out ${kk} × ${aa}²`))!
      expect(on.parts[0].traps).toHaveLength(k === 2 ? 2 : 3)
    }
  })

  it('gives Jo a take-away of two squares that is a square, and a slip that changes the answer', () => {
    for (const [, [X, Y]] of S5_MORE) {
      const [x, y, z] = [X, Y, X - Y].map(Math.sqrt)
      for (const v of [x, y, z]) expect(Number.isInteger(v)).toBe(true)
      expect(x - y).not.toBe(z)
    }
  })

  it('links to the substitution lesson from its ask', () => {
    for (const s of stages(4)) expect(s.links).toEqual([{ text: 'the substitution lesson', skillId: 'substitution' }])
  })
})

describe('the checks', () => {
  it('puts a check on every section, and maps the bank\'s other questions on the skill', () => {
    const [first] = allDraws(inv.parameters)
    for (const s of inv.build(first)) expect(s.check?.length ?? 0).toBeGreaterThan(0)
    // The six original questions on the skill as the bank stood on 2026-12-21:
    // two are checks, the rest are mapped (or deliberately null).
    const checks = new Set(inv.build(first).flatMap(s => s.check ?? []).map(c => c.questionId))
    for (const id of [
      '5636b618-8d68-4eaa-a290-9eb94d4c4376', 'c3c59e29-b5ca-41f6-805a-5469fa6ad2f8',
      'e5a4987d-4435-4070-b31d-60386f834b50', '54a0901b-a61f-40bb-a4a8-b03869a56155',
      '034f3789-97cb-4e41-8411-2da35525f352', '5bedc561-259d-4d22-a443-4ab78b0e4aa9',
    ]) expect(checks.has(id) || id in (inv.questionSections ?? {})).toBe(true)
  })

  it('is finished: the under-construction notice is off (the user, 2026-12-23)', () => {
    expect(inv.underConstruction).toBeUndefined()
  })
})

describe('review round 3 (2026-12-21)', () => {
  it('climbs a second ladder on another number, finding both rules again', () => {
    for (const s of stages(0)) {
      const ladders = s.blocks!.filter(b => b.kind === 'ladder')
      expect(ladders).toHaveLength(2)
      const [first, second] = ladders
      if (first.kind !== 'ladder' || second.kind !== 'ladder') throw new Error('expected ladders')
      expect(second.base).not.toBe(first.base)
      expect(second.rules).toBeUndefined()
      expect(second.down).toEqual([1, 0])
    }
  })

  it('says the fractional and negative indices lesson comes once this one is secure', () => {
    for (const s of stages(0)) {
      expect(s.conclude!.because).toMatch(/later, once you are sure of everything in this lesson, in the fractional and negative indices lesson/)
    }
  })

  it('grows the tile square slowly enough to see: at least 3 seconds to a 10 by 10', () => {
    const starts = [...tileGrid(100).background.matchAll(/<animate[^>]*dur="([\d.]+)s"/g)].map(m => Number(m[1]) - 0.25)
    expect(Math.max(...starts)).toBeGreaterThanOrEqual(3)
  })

  it('says how fast the cube numbers climb, after the cubes are typed and in the definition', () => {
    for (const s of stages(2)) {
      const build = s.blocks![0]
      if (build.kind !== 'solve') throw new Error('expected a solution')
      expect(build.after).toMatch(/climb far faster than the square numbers, 1, 4, 9, 16, 25/)
      expect(s.naming!.means).toMatch(/10² is 100, but 10³ is 1000/)
    }
  })

  it('never calls both the number and its root "it" in the square or cube rule', () => {
    for (const k of [1, 2]) {
      for (const s of stages(k)) {
        for (const o of s.conclude!.slots[1].options) expect(o).not.toMatch(/\bit\b/)
      }
    }
  })

  it('keeps the cube root check off the cube roots the section asks, and leaves it two to choose from', () => {
    // The live check's cubes, as published on 2026-12-21: ∛ of one of these.
    const live = [27, 64, 125, 1000]
    for (const s of stages(2)) {
      const avoid = s.check![0].avoidNumbersOf!
      const asked = (s.blocks ?? []).flatMap(b => (b.kind === 'solve' || b.kind === 'mistake' ? [b.start] : []))
        .filter(start => start.startsWith('∛'))
      expect(asked).toHaveLength(2)
      for (const start of asked) expect(`${avoid} `).toContain(`${start} `)
      const left = live.filter(c => !repeatsNumbers(`<mroot><mn>${c}</mn><mn>3</mn></mroot>`, `${s.ask} ${avoid}`))
      expect(left.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('answers "bigger" on 0.a² with multiplying by a number between 0 and 1, and likens it to a fraction', () => {
    for (const s of stages(3)) {
      const on = s.predict!.on
      if (on.kind !== 'choice') throw new Error('expected a choice')
      const bigger = on.options.indexOf('Bigger')
      expect(on.wrong[bigger]).toMatch(/When you multiply a positive number by a number between 0 and 1, like 0\.\d, it gets smaller/)
      expect(on.wrong[bigger]).toMatch(/squaring a number between 0 and 1 makes it smaller too/)
      expect(s.conclude!.because).toMatch(/like multiplying by a fraction: × 0\.\d is × \{\d\/10\}/)
    }
  })
})

describe('the decimal-square check', () => {
  it('keeps off the decimals section 4 works, and leaves it at least two', () => {
    // The live check's decimals, as published on 2026-12-21: 0.d² for one of these.
    const live = [3, 4, 6, 7, 8, 9]
    for (const s of stages(3)) {
      const [a, b, h] = S4.find(([aa]) => s.ask === `Is 0.${aa}² bigger or smaller than 0.${aa}?`)!
      const avoid = `${s.ask} ${s.check![0].avoidNumbersOf ?? ''}`
      const left = live.filter(d => !repeatsNumbers(`Work out 0.${d}<sup>2</sup>`, avoid))
      for (const d of [a, b, Math.round(Math.sqrt(h))]) expect(left).not.toContain(d)
      expect(left.length).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('review round 4 (2026-12-22)', () => {
  it('gives section 4\'s reason first, on a line of its own with no decimal in it, and never as a corner', () => {
    for (const s of stages(3)) {
      const lines = s.conclude!.because.split('\n')
      expect(lines.length).toBeGreaterThan(1)
      expect(lines[0]).toMatch(/^Multiplying by a number between 0 and 1 takes only part of what you started with/)
      expect(lines[0]).not.toMatch(/0\.\d/)
      expect(s.conclude!.because).not.toMatch(/corner/)
      // The fraction it is likened to is another one: 5/10 is not "just as" a half.
      for (const [, n] of s.conclude!.because.matchAll(/\{(\d)\/10\}/g)) {
        const [, den] = /just as × \{1\/(\d)\}/.exec(s.conclude!.because)!
        expect(Number(n) / 10).not.toBe(1 / Number(den))
      }
    }
  })

  it('says the sum or the decimal once in the opening of sections 4 and 5, not again in the prompt, label or options', () => {
    for (const s of [...stages(3), ...stages(4)]) {
      const { prompt, on } = s.predict!
      const again = [prompt, ...(on.kind === 'choice' ? on.options : on.kind === 'numbers' ? on.parts.map(p => p.label) : [])]
      for (const t of again) expect(t).not.toMatch(/\d/)
    }
  })

  it('squares a negative number only in its brackets, never against −m²', () => {
    const problems: string[] = []
    for (const s of stages(4)) {
      const b = s.blocks![0]
      if (b.kind !== 'solve') throw new Error('expected a solution')
      expect(b.start).toMatch(/^\(−\d\)²$/)
      for (const t of prose(s)) if (/−\d²/.test(t)) problems.push(t)
    }
    for (const p of inv.outcomes!.points) if (/−\d²/.test(p)) problems.push(p)
    expectNone(problems)
  })
})

describe('the square-or-cube check in section 1 (2026-12-23)', () => {
  it('keeps off the cubes the ladders show and the powers in the ask, and leaves plenty', () => {
    // The live check's draws, as published on 2026-12-23: squares to 15², cubes to 5³.
    const live = [[11, 2], [12, 2], [13, 2], [14, 2], [15, 2], [2, 3], [3, 3], [4, 3], [5, 3]]
    for (const s of stages(0)) {
      const check = s.check!.find(c => c.questionId === 'af8ebb07-d041-44de-8af6-aecb5a87224e')!
      const left = live.filter(([a, b]) => !repeatsNumbers(`Work out ${a}<sup>${b}</sup>`, `${s.ask} ${check.avoidNumbersOf}`))
      for (const gone of ['2^3', '3^3']) expect(left.map(l => l.join('^'))).not.toContain(gone)
      expect(left.length).toBeGreaterThanOrEqual(6)
      // The older check, aᵇ with a from 3 to 10 and b 2 or 3: not 3² or 3³ either.
      const older = s.check!.find(c => c.questionId === '5636b618-8d68-4eaa-a290-9eb94d4c4376')!
      for (const b of [2, 3]) expect(repeatsNumbers(`Calculate <strong>3<sup>${b}</sup></strong>`, `${s.ask} ${older.avoidNumbersOf}`)).toBe(true)
      expect(repeatsNumbers('Calculate <strong>7<sup>2</sup></strong>', `${s.ask} ${older.avoidNumbersOf}`)).toBe(false)
    }
  })
})

describe('review round 5 (2026-12-23)', () => {
  it('says on section 4\'s picture that each small square is 1/100, for every side', () => {
    for (let t = 1; t <= 20; t++) {
      expect(hundredthsGrid(t / 10).labels!.filter(l => l.text === 'Each small square is 1/100')).toHaveLength(1)
    }
  })

  it('says everything under a root sign is rooted together, and answers "separately" with Jo\'s slip', () => {
    for (const s of stages(4)) {
      const { sentence, slots } = s.conclude!
      expect(`${sentence[2]}${slots[2].options[slots[2].correct]}${sentence[3]}`)
        .toBe('. A root sign over more than one thing means everything under it needs to be rooted together.')
      expect(slots[2].diagnosis[1]).toMatch(/^Separately is what Jo did/)
    }
  })
})
