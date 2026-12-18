import { describe, it, expect } from 'vitest'
import {
  simplifyingExpressionsWorkedExample as we, SIMPLIFYING_SETS, expr, term,
} from '../../data/workedExamples/simplifyingExpressions'
import type { WorkedBlock } from '../../data/workedExamples'
import type { SolveStep } from '../../data/investigations/types'
import { allDraws } from './investigation'
import { unscaffolded } from './workedExample'
import { expressionReply, typedReply, wantsSquareKey } from './typedExpression'
import { normalise } from '../questions/answerChecker'
import { sameAlgebraicValue } from '../questions/expressionEquivalence'

// ─────────────────────────────────────────────────────────────────────────────
// The simplifying-expressions worked example, on every draw: every line true,
// no number standing for two things, every wrong answer named by its own value
// however it is typed, and none of them giving the answer away.
// ─────────────────────────────────────────────────────────────────────────────

const draws = allDraws(we.parameters)

/** Each distinct block once, with its place: a block is drawn from one parameter, so it recurs. */
function distinctBlocks(): { k: number; b: WorkedBlock; where: string }[] {
  const seen = new Set<string>()
  const out: { k: number; b: WorkedBlock; where: string }[] = []
  for (const p of draws) {
    we.build(p).forEach((b, k) => {
      const key = `${k}|${JSON.stringify(b)}`
      if (seen.has(key)) return
      seen.add(key)
      out.push({ k, b, where: `${b.label} ${JSON.stringify(p)}` })
    })
  }
  return out
}
const blocks = distinctBlocks()
const solves = blocks.filter(x => x.b.kind === 'solve')
const labelled = (label: string) => blocks.filter(x => x.b.label === label).map(x => x.b)

/** Every string a student can read in a block. */
function texts(b: WorkedBlock): string[] {
  const out = [b.label, b.intro, b.start]
  if (b.kind === 'solve') {
    for (const s of b.steps) {
      out.push(s.move, s.line)
      if (s.opens) out.push(s.opens)
      if (s.ask?.kind === 'choose') for (const w of s.ask.wrong) out.push(w.line, w.why)
      if (s.ask?.kind === 'type') for (const w of s.ask.wrong ?? []) out.push(w.why)
    }
    if (b.after) out.push(b.after)
  }
  if (b.kind === 'mistake') {
    for (const l of b.lines) out.push(l.move, l.line)
    out.push(...b.notHere, b.reason.prompt, ...b.reason.options, ...b.reason.wrong, ...b.fix)
  }
  if (b.kind === 'compare') {
    for (const m of b.methods) for (const l of m.lines) out.push(m.name, l.move, l.line)
    out.push(b.question.prompt, ...b.question.options, ...b.question.wrong, ...b.explain)
  }
  return out
}

/** A number sum written out, worked left to right with × and ÷ first: 5 × 2 × 3, 12 + 10. */
function evaluate(sum: string): number {
  const tokens = sum.split(' ')
  const terms: number[] = []
  let sign = 1
  let acc = Number(tokens[0])
  for (let k = 1; k < tokens.length; k += 2) {
    const [op, v] = [tokens[k], Number(tokens[k + 1])]
    if (op === '×') acc *= v
    else if (op === '÷') acc /= v
    else {
      terms.push(sign * acc)
      sign = op === '−' ? -1 : 1
      acc = v
    }
  }
  terms.push(sign * acc)
  return terms.reduce((a, b) => a + b, 0)
}

/** Whether two sides of an equals sign are the same: as numbers, or as algebra. */
function equalSides(a: string, b: string): boolean | null {
  // A side with a word in it ("Perimeter") says what the line is, not a value.
  if (/[a-z]{3,}/i.test(a) || /[a-z]{3,}/i.test(b)) return null
  if (!/[a-z]/i.test(a) && !/[a-z]/i.test(b)) return Math.abs(evaluate(a) - evaluate(b)) < 1e-9
  return sameAlgebraicValue(normalise(a), normalise(b))
}

/** Whether every equals sign in a line of working holds. Null when there is nothing to check. */
function lineHolds(line: string): boolean | null {
  const sides = line.split(' = ')
  let checked = false
  for (let k = 1; k < sides.length; k++) {
    const same = equalSides(sides[k - 1], sides[k])
    if (same === false) return false
    if (same) checked = true
  }
  return checked ? true : null
}

/** The typed steps of a block. */
const typedSteps = (b: WorkedBlock): SolveStep[] => (b.kind === 'solve' ? b.steps.filter(s => s.ask?.kind === 'type') : [])

/** An expression as a token in a text: 3y, but not inside −3y, 13y or 3y². */
const mentions = (text: string, value: string) => {
  const esc = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\w.−-])${esc}(?![\\w²³⁴])`).test(text)
}

describe('simplifying expressions: under construction', () => {
  it('says so above the page until it has been reviewed', () => {
    expect(we.underConstruction).toBe('This page is new and still being reviewed, so it may change.')
  })
})

describe('simplifying expressions: the lines', () => {
  it('makes every line of working true, and only Jo\'s slip false, on every draw', () => {
    const problems: string[] = []
    let checked = 0
    for (const { b, where } of blocks) {
      const lines = b.kind === 'solve' ? b.steps.map(s => s.line)
        : b.kind === 'mistake' ? b.lines.map(l => l.line)
          : b.kind === 'compare' ? b.explain.map(e => e.split(':')[0]) : []
      lines.forEach((line, j) => {
        const holds = lineHolds(line)
        if (holds !== null) checked++
        const slip = b.kind === 'mistake' && j === b.wrongAt
        if (slip ? holds !== false : holds === false) problems.push(`${where}: "${line}"`)
      })
    }
    expect(problems).toEqual([])
    // Two solutions of three lines, Jo's three, the multiplying four, the
    // compare's two and the last two: a check that reads nothing passes anything.
    expect(checked).toBeGreaterThan(blocks.length * 2)
  })

  it('works every sum it writes in its words correctly: Jo\'s check, the multiplying, the moves', () => {
    const problems: string[] = []
    let sums = 0
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        for (const m of t.matchAll(/(\d+(?: [×+−÷] \d+)+) = (\d+)(?![\w²])/g)) {
          sums++
          if (Math.abs(evaluate(m[1]) - Number(m[2])) > 1e-9) problems.push(`${where}: "${m[0]}"`)
        }
      }
    }
    expect(problems).toEqual([])
    // Two in each multiplying example and two in each of Jo's checks, four sets of each.
    expect(sums).toBeGreaterThanOrEqual(16)
  })

  it('checks Jo\'s step with numbers that make the two sides different', () => {
    for (const b of labelled('Spot the mistake')) {
      if (b.kind !== 'mistake') throw new Error('not a mistake')
      const check = b.fix[1]
      const m = /= (\d+), but .* = (\d+)\./.exec(check)
      expect(m, check).not.toBeNull()
      expect(Number(m![1])).not.toBe(Number(m![2]))
      expect(check).toMatch(/^Check with numbers, p = \d+ and q = \d+: /)
    }
  })

  it('writes terms as algebra does: no 1 in front, a real minus', () => {
    expect(term(1, 'a')).toBe('a')
    expect(term(5, 'x²')).toBe('5x²')
    expect(expr([[5, 'a'], [3, 'b'], [4, 'a'], [-1, 'b']])).toBe('5a + 3b + 4a − b')
    expect(expr([[-2, 'y'], [5, 'y']])).toBe('−2y + 5y')
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        expect(/(?<![\d.])1[a-z]/.test(t), `${where}: "${t}"`).toBe(false)
        expect(t.includes(' - '), `${where}: "${t}"`).toBe(false)
      }
    }
  })
})

describe('simplifying expressions: the numbers', () => {
  /** Throws when two items that mean different things are the same number. */
  const sameTwice = (label: string, values: readonly number[]) => {
    const seen = new Map<number, number>()
    values.forEach((v, k) => {
      const before = seen.get(v)
      if (before !== undefined) throw new Error(`${label}: ${v} is both item ${before} and item ${k}`)
      seen.set(v, k)
    })
  }
  const { S1, S2, S3, S4, S5, S6, S7, S8 } = SIMPLIFYING_SETS

  it('never lets one number stand for two things in a step (lesson 6)', () => {
    for (const [p, q, r, s] of S1) sameTwice(`${p} ${q} ${r} ${s}`, [p, q, r, s, p + r, q - s])
    for (const [p, q, r, s] of S2) sameTwice(`${p}x − ${q}y − ${r}x + ${s}y`, [p, q, r, s, p - r, s - q])
    for (const [[a, b], [c, d]] of S3) sameTwice(`${a}p × ${b}q, ${c}x × ${d}x`, [a, b, a * b, c, d, c * d])
    // Never 2x + 2x beside 2x × 2x, where both give 4.
    for (const [a, b] of S4) sameTwice(`${a}x and ${b}x`, [a, b, a + b, a * b])
    for (const [p, q, r, s, va, vb] of S5) {
      const [A, B] = [p + r, q - s]
      sameTwice(`Jo ${p} ${q} ${r} ${s}`, [p, q, r, s, A, B, A + B])
      // a = 2 and b = 3 would make 3a and 2b both 6.
      sameTwice(`Jo's check ${va} ${vb}`, [A, B, A + B, va, vb])
      expect(A * va).not.toBe(B * vb)
    }
    // ax × bx + cx² − dx: the right steps and every named wrong one.
    for (const [a, b, c, d] of S6) {
      const P = a * b + c
      sameTwice(`${a}x × ${b}x + ${c}x² − ${d}x`, [a, b, c, d, a * b, P, a + b, P - d, a * b - d, b - d, a * (b - d) + c])
      expect(b - d, 'the x term taken first leaves a number in front').toBeGreaterThan(1)
    }
    // ax − by + cx − dy: the answer's numbers and every named wrong one.
    for (const [a, b, c, d] of S8) {
      sameTwice(`${a}x − ${b}y + ${c}x − ${d}y`, [a, b, c, d, a + c, b + d, b - d, a + c - b - d])
      expect(b - d).toBeGreaterThan(1)
      expect(a + c - b - d).toBeGreaterThan(1)
    }
    // A width of 2y would make the area's number the perimeter's.
    for (const [l, w] of S7) sameTwice(`${l}x by ${w}y`, [l, w, 2 * l, 2 * w, l + w, l * w])
  })

  it('collects to two terms every time, each with a positive number in front', () => {
    for (const [p, q, r, s] of [...S1, ...S5]) {
      expect(q - s).toBeGreaterThan(1)
      expect(p + r).toBeGreaterThan(1)
    }
    for (const [p, q, r, s] of S2) {
      expect(p - r).toBeGreaterThan(1)
      expect(s - q).toBeGreaterThan(1)
    }
  })
})

describe('simplifying expressions: the steps', () => {
  it('narrates the first example, naming like terms and the coefficient where they are met', () => {
    for (const b of labelled('Worked example')) {
      if (b.kind !== 'solve') throw new Error('not a solve')
      expect(b.explained).toBe(true)
      expect(b.intro).toMatch(/\*like terms\*/)
      expect(b.intro).toMatch(/^[^.]*\. The plan: /)
      expect(b.steps[0].move).toMatch(/the coefficients/)
      // And why it stops: p and q are different numbers.
      expect(b.steps[2].move).toMatch(/p and q stand for different numbers/)
      expect(b.steps.every(s => !s.ask)).toBe(true)
    }
  })

  it('finishes one with the next natural step: the y terms, then the answer', () => {
    for (const b of labelled('Now finish one')) {
      if (b.kind !== 'solve') throw new Error('not a solve')
      expect(b.steps).toHaveLength(3)
      const [x, y, all] = b.steps
      expect(x.ask).toBeUndefined()
      if (y.ask?.kind !== 'type' || !y.ask.expression) throw new Error('the y terms are not typed')
      expect(y.ask.before).toMatch(/^−\d+y \+ \d+y = $/)
      expect(y.ask.answer).toMatch(/^\d*y$/)
      if (all.ask?.kind !== 'type' || !all.ask.expression) throw new Error('the answer is not typed')
      expect(all.ask.answer).toMatch(/^\d*x \+ \d*y$/)
      // The sign is the lesson: the intro says what a minus in front of a term means.
      expect(b.intro).toMatch(/^A minus in front of a term means that term is taken away/)
    }
  })

  it('multiplies in a narrated worked example of its own: numbers, then letters, then x × x = x²', () => {
    for (const b of labelled('Worked example: multiplying')) {
      if (b.kind !== 'solve') throw new Error('not a solve')
      expect(b.explained).toBe(true)
      expect(b.steps.every(s => !s.ask)).toBe(true)
      expect(b.steps[1].line).toMatch(/^\d+p × \d+q = \d+pq$/)
      expect(b.steps[3].line).toMatch(/^\d+x × \d+x = \d+x²$/)
      expect(b.steps[3].move).toMatch(/x × x is x squared, written x²/)
      // Two examples, each its own question: the second opens at its first line.
      expect(b.start).toMatch(/^Simplify \d+p × \d+q$/)
      expect(b.steps.map(s => s.opens !== undefined)).toEqual([false, false, true, false])
      const second = /^Simplify (\d+x × \d+x)$/.exec(b.steps[2].opens ?? '')
      expect(second, b.steps[2].opens).not.toBeNull()
      expect(b.steps.slice(2).every(s => s.line.startsWith(`${second![1]} = `))).toBe(true)
      expect(b.steps.slice(0, 2).every(s => s.line.startsWith(b.start.replace('Simplify ', '') + ' = '))).toBe(true)
    }
  })

  it('sets adding beside multiplying, and asks which one makes the square', () => {
    for (const b of labelled('Side by side')) {
      if (b.kind !== 'compare') throw new Error('not a compare')
      expect(b.methods.map(m => m.name)).toEqual(['Adding', 'Multiplying'])
      const product = /^Which one is (\d+x²)\?$/.exec(b.question.prompt)![1]
      const right = b.question.options[b.question.correct]
      expect(lineHolds(`${right} = ${product}`)).toBe(true)
      // The wrong ones say x × x is not 2x, and x + x + x is not x³.
      expect(b.question.wrong.join(' ')).toMatch(/x × x is x², not 2x/)
      expect(b.question.wrong.join(' ')).toMatch(/x \+ x \+ x is 3x, never x³/)
    }
  })

  it('has Jo combine unlike terms in the last step', () => {
    for (const b of labelled('Spot the mistake')) {
      if (b.kind !== 'mistake') throw new Error('not a mistake')
      expect(b.wrongAt).toBe(b.lines.length - 1)
      expect(b.lines[b.wrongAt].line).toMatch(/^\d+p \+ \d*q = \d+pq$/)
      expect(b.reason.options[b.reason.correct]).toMatch(/are not like terms/)
    }
  })

  it('gives the student multiplying and adding together: multiply first, then collect', () => {
    for (const b of labelled('Your turn')) {
      if (b.kind !== 'solve') throw new Error('not a solve')
      expect(b.start).toMatch(/^Simplify \d+x × \d+x \+ \d+x² − \d*x$/)
      const [first, all] = b.steps
      // The first step is the multiplying, chosen; the collecting-first line is offered.
      if (first.ask?.kind !== 'choose') throw new Error('the first step is not chosen')
      expect(first.line).toMatch(/^\d+x × \d+x = \d+x²$/)
      expect(first.ask.wrong.some(w => w.misconception === 'steps_in_wrong_order')).toBe(true)
      if (all.ask?.kind !== 'type' || !all.ask.expression) throw new Error('the answer is not typed')
      expect(all.ask.answer).toMatch(/^\d+x² − \d*x$/)
    }
    // The worked multiplying example says the order, before the student needs it.
    for (const b of labelled('Worked example: multiplying')) {
      if (b.kind !== 'solve') throw new Error('not a solve')
      expect(b.after).toMatch(/multiplying and adding together, multiply first/)
    }
  })

  it('asks one in the page\'s own style on its own, then the same in words: each one box, a move with no working in it', () => {
    for (const b of labelled('On your own')) {
      expect(unscaffolded(b)).toBe(true)
      if (b.kind !== 'solve') throw new Error('not a solve')
      expect(b.start).toMatch(/^Simplify \d+x − \d+y \+ \d+x − \d+y$/)
      expect(b.steps[0].move).not.toMatch(/\d/)
    }
    for (const p of draws) expect(we.build(p).map(b => b.label).slice(-2)).toEqual(['On your own', 'In context'])
    for (const b of labelled('In context')) {
      expect(unscaffolded(b)).toBe(true)
      if (b.kind !== 'solve') throw new Error('not a solve')
      expect(b.start).toMatch(/^A rectangle is \d+x long and \d+y wide\./)
      expect(b.steps[0].move).not.toMatch(/\d/)
    }
  })

  it('puts the ² key beside the box only where the answer has a square: the student\'s own', () => {
    const keyed = solves.flatMap(({ b }) => typedSteps(b).filter(s => wantsSquareKey(s.ask)).map(() => b.label))
    expect(new Set(keyed)).toEqual(new Set(['Your turn']))
  })

  it('says a minus means taken away, never that a sign "belongs" to a term', () => {
    // Said of a negative number, "belongs to it" is not how anyone talks (review, 2026-12-18).
    const problems: string[] = []
    for (const { b, where } of blocks) for (const t of texts(b)) if (/belong/i.test(t)) problems.push(`${where}: "${t}"`)
    expect(problems).toEqual([])
  })

  it('uses only the letters it sets in italic, and never a, which is a word too', () => {
    const letters = we.letters ?? ''
    expect(letters).not.toMatch(/a/)
    const problems: string[] = []
    let terms = 0
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        // A term: a number, or a ×, +, −, = or bracket, then letters, with no other letter after them.
        for (const m of t.matchAll(/(?<=[\d×+−=(] ?|^)([a-z]+)(?=[²³⁴ ,.:;)'`]|$)/g)) {
          if (m[1].length > 2) continue
          terms++
          if ([...m[1]].some(ch => !letters.includes(ch))) problems.push(`${where}: "${m[1]}" in "${t}"`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(terms).toBeGreaterThan(200)
  })

  it('writes numbers as symbols, never words', () => {
    const words = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|halves|thirds?|quarters?)\b|\bone (term|terms|letter)\b/i
    const problems: string[] = []
    for (const { b, where } of blocks) for (const t of texts(b)) if (words.test(t)) problems.push(`${where}: "${t}"`)
    expect(problems).toEqual([])
  })
})

describe('simplifying expressions: the wrong answers', () => {
  it('tags the misreadings the design names, each where it can happen', () => {
    const tagsOf = (label: string) => new Set(labelled(label).flatMap(b => (b.kind === 'solve'
      ? b.steps.flatMap(s => (s.ask?.kind === 'type' ? (s.ask.wrong ?? []).map(w => w.misconception)
        : s.ask?.kind === 'choose' ? s.ask.wrong.map(w => w.misconception) : []))
      : [])))
    expect([...tagsOf('Now finish one')]).toEqual(expect.arrayContaining(['sign_error', 'combined_unlike_terms', 'power_confused_with_multiply']))
    expect([...tagsOf('Your turn')]).toEqual(expect.arrayContaining([
      'sign_error', 'combined_unlike_terms', 'power_confused_with_multiply', 'steps_in_wrong_order', 'added_instead_of_operating',
    ]))
    expect([...tagsOf('On your own')]).toEqual(expect.arrayContaining(['sign_error', 'combined_unlike_terms']))
    expect([...tagsOf('In context')]).toEqual(expect.arrayContaining(['combined_unlike_terms', 'answered_a_different_quantity']))
  })

  it('names the design\'s traps by value on every draw', () => {
    for (const p of draws) {
      const built = we.build(p)
      const values = (label: string) => built.filter(b => b.label === label).flatMap(b => (b.kind === 'solve'
        ? b.steps.flatMap(s => (s.ask?.kind === 'type' ? (s.ask.wrong ?? []).map(w => w.value)
          : s.ask?.kind === 'choose' ? s.ask.wrong.map(w => w.line.split(' = ')[1]) : []))
        : []))
      const [a1, b1, a2, b2] = SIMPLIFYING_SETS.S2[p.s2]
      // The x terms' sign lost (6x − 4x read as 10x), and the y terms' sign dropped.
      expect(values('Now finish one')).toEqual(expect.arrayContaining([`${a1 + a2}x + ${b2 - b1}y`, `${b1 + b2}y`, `−${b1 + b2}y`]))
      const [ma, mb, mc, md] = SIMPLIFYING_SETS.S6[p.s6]
      const P = ma * mb + mc
      // 2x × 7x read as 9x² or 14x, the x term taken before multiplying, and the
      // x term put in with the x² terms, or its minus dropped.
      expect(values('Your turn')).toEqual(expect.arrayContaining([
        `${ma + mb}x²`, `${ma * mb}x`, `${mb - md}x`, `${ma * (mb - md) + mc}x²`, `${P - md}x²`, `${P}x² + ${md}x`,
      ]))
      const [l, w] = SIMPLIFYING_SETS.S7[p.s3]
      expect(values('In context')).toEqual(expect.arrayContaining([`${l + w}xy`, `${l * w}xy`]))
      const [ba, bb, bc, bd] = SIMPLIFYING_SETS.S8[p.s4]
      // Both y terms added, the second given back, and everything put into one term.
      expect(values('On your own')).toEqual(expect.arrayContaining([
        `${ba + bc}x + ${bb + bd}y`, `${ba + bc}x − ${bb - bd}y`, `${ba + bc - bb - bd}xy`,
      ]))
    }
  })

  it('opens every response with the wrong answer\'s own value (lesson 11)', () => {
    const problems: string[] = []
    for (const { b, where } of solves) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps) {
        if (s.ask?.kind === 'type') for (const w of s.ask.wrong ?? []) if (!w.why.startsWith(`${w.value} `)) problems.push(`${where}: "${w.why}"`)
        if (s.ask?.kind === 'choose') {
          for (const w of s.ask.wrong) if (!w.why.startsWith(`${w.line.split(' = ')[1]} `)) problems.push(`${where}: "${w.why}"`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('never gives the answer away: not in a response, nor in the move a wrong answer gets', () => {
    const problems: string[] = []
    let read = 0
    for (const { b, where } of solves) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps) {
        if (s.ask?.kind === 'type' && s.ask.expression) {
          const answer = s.ask.answer
          for (const w of s.ask.wrong ?? []) { read++; if (mentions(w.why, answer)) problems.push(`${where}: "${w.why}"`) }
          // Anything nobody named gets the move.
          const other = typedReply(s, '99z')!.why
          read++
          if (mentions(other, answer)) problems.push(`${where}: "${other}"`)
          // Equal but not simplified, or written number last: neither says it.
          for (const typed of [`${answer} + z − z`, 'z12']) {
            const said = typedReply(s, typed)!.why
            if (mentions(said.replace(typed, ''), answer)) problems.push(`${where}: "${said}"`)
          }
        }
        if (s.ask?.kind === 'choose') {
          const right = s.line.split(' = ')[1]
          for (const w of s.ask.wrong) { read++; if (mentions(w.why, right)) problems.push(`${where}: "${w.why}"`) }
        }
      }
    }
    expect(problems).toEqual([])
    expect(read).toBeGreaterThan(40)
  })

  it('answers a named wrong answer the same however it is typed: letters, terms and powers in another order', () => {
    /** The same expression written the other way round: terms reversed, letters reversed, ^ for ². */
    const otherWays = (v: string): string[] => {
      const terms = v.replace(/ − /g, ' + −').split(' + ')
      const flipLetters = (t: string) => t.replace(/^(−?\d*)([a-z]+)$/, (_, n: string, l: string) => n + [...l].reverse().join(''))
      const reversed = terms.slice().reverse().join(' + ').replace(/\+ −/g, '− ')
      return [
        reversed,
        terms.map(flipLetters).join(' + ').replace(/\+ −/g, '− '),
        v.replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/\s/g, ''),
        v.replace(/−/g, '-'),
      ]
    }
    const problems: string[] = []
    let tried = 0
    for (const { b, where } of solves) {
      for (const s of typedSteps(b)) {
        if (s.ask?.kind !== 'type' || !s.ask.expression) continue
        for (const w of s.ask.wrong ?? []) {
          for (const typed of otherWays(w.value)) {
            tried++
            const r = expressionReply(s.ask, s.move, typed)
            if (r.why !== w.why) problems.push(`${where}: "${typed}" for ${w.value} got "${r.why}"`)
          }
        }
        // And the answer itself, the other way round, is right.
        for (const typed of otherWays(s.ask.answer)) {
          if (!expressionReply(s.ask, s.move, typed).right) problems.push(`${where}: "${typed}" is not right`)
        }
      }
    }
    expect(problems.slice(0, 20)).toEqual([])
    expect(tried).toBeGreaterThan(100)
  })

  it('answers the unlike terms put into one with the letters the other way round, yx for xy, as itself', () => {
    // Numbers from the first draw: combined like Jo, with the letters the other way round.
    const b = we.build(draws[0]).find(x => x.label === 'Now finish one')!
    const final = typedSteps(b)[1]
    if (final.ask?.kind !== 'type' || !final.ask.expression) throw new Error('no expression step')
    const unlike = final.ask.wrong!.find(w => w.misconception === 'combined_unlike_terms')!
    const flipped = unlike.value.replace('xy', 'yx')
    expect(flipped).not.toBe(unlike.value)
    expect(typedReply(final, flipped)).toEqual({ right: false, why: unlike.why, misconception: 'combined_unlike_terms', counted: true })
  })
})
