import { describe, it, expect } from 'vitest'
import { standardFormWorkedExample as we, STANDARD_FORM_SETS, ordinary } from '../../data/workedExamples/standardForm'
import type { WorkedBlock } from '../../data/workedExamples'
import type { SolveStep } from '../../data/investigations/types'
import { allDraws } from './investigation'
import { shareAsked, unscaffolded } from './workedExample'
import { typedReply } from './typedExpression'
import { boxes, inRange, numberText, ordinaryText, readStandardForm, sfText, timesTen } from './standardForm'

// ─────────────────────────────────────────────────────────────────────────────
// The standard-form worked example, on every draw: every line of working
// true, worked exactly; every sum in its words right; no number standing for
// two things; and the design's mistakes named by their own values, each with
// its misconception, without giving the answer away.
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
const labelled = (label: string) => blocks.filter(x => x.b.label === label).map(x => x.b)
const solveOf = (b: WorkedBlock) => {
  if (b.kind !== 'solve') throw new Error(`${b.label} is not a solution`)
  return b
}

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
  return out
}

// ─── Exact arithmetic, to check the lines ────────────────────────────────────
//
// A fraction of two whole numbers, so 6.1 ÷ 10 000 = 0.00061 is checked
// exactly: in floating point it is not.

type Q = { n: bigint; d: bigint }
const big = (x: number) => BigInt(x)
const gcd = (a: bigint, b: bigint): bigint => (b === big(0) ? (a < big(0) ? -a : a) : gcd(b, a % b))
const q = (n: bigint, d: bigint = big(1)): Q => {
  const g = gcd(n, d) || big(1)
  const s = d < big(0) ? big(-1) : big(1)
  return { n: (s * n) / g, d: (s * d) / g }
}
const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d)
const div = (a: Q, b: Q) => q(a.n * b.d, a.d * b.n)
const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d)
const sub = (a: Q, b: Q) => add(a, q(-b.n, b.d))
const same = (a: Q, b: Q) => a.n === b.n && a.d === b.d
const pow10 = (p: number): Q => (p >= 0 ? q(big(10) ** big(p)) : q(big(1), big(10) ** big(-p)))

/** A number as written, 34 000 000 or 0.00061 or 6.1, as an exact fraction. */
function decimal(text: string): Q {
  const [whole, frac = ''] = text.replace(/\s/g, '').split('.')
  return q(BigInt(`${whole}${frac}`), big(10) ** big(frac.length))
}

const SUPS: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' }

/**
 * One side of a line as an exact value: numbers (grouped in threes or not),
 * × ÷ + −, brackets, and 10 to a raised power. Null for a side with words in it.
 */
function valueOf(side: string): Q | null {
  const tokens = side.match(/\d{1,3}(?:\s\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+|[×÷+−()]|\S/g)
  if (!tokens || tokens.some(t => /^[^\d⁰¹²³⁴⁵⁶⁷⁸⁹⁻×÷+−()]/.test(t))) return null
  let at = 0
  const atom = (): Q => {
    const t = tokens[at++]
    if (t === '(') {
      const v = sum()
      if (tokens[at++] !== ')') throw new Error(`no ) in ${side}`)
      return v
    }
    const n = decimal(t)
    const next = tokens[at]
    if (next && /^[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+$/.test(next)) {
      at++
      if (t !== '10') throw new Error(`a power of ${t} in ${side}`)
      return pow10(Number(next.split('').map(c => SUPS[c]).join('')))
    }
    return n
  }
  const product = (): Q => {
    let v = atom()
    while (tokens[at] === '×' || tokens[at] === '÷') v = tokens[at++] === '×' ? mul(v, atom()) : div(v, atom())
    return v
  }
  const sum = (): Q => {
    let v = product()
    while (tokens[at] === '+' || tokens[at] === '−') v = tokens[at++] === '+' ? add(v, product()) : sub(v, product())
    return v
  }
  const v = sum()
  if (at !== tokens.length) throw new Error(`left over in ${side}`)
  return v
}

/** Whether every equals sign in a line holds; null when there is nothing to check. */
function lineHolds(line: string): boolean | null {
  const sides = line.split(' = ').map(valueOf)
  let checked = false
  for (let k = 1; k < sides.length; k++) {
    const [a, b] = [sides[k - 1], sides[k]]
    if (!a || !b) continue
    if (!same(a, b)) return false
    checked = true
  }
  return checked ? true : null
}

/** The typed steps of a block. */
const typedSteps = (b: WorkedBlock): SolveStep[] => (b.kind === 'solve' ? b.steps.filter(s => s.ask?.kind === 'type') : [])

/** What a typed step's answer is, as the page writes it. */
const answerOf = (s: SolveStep): string => {
  if (s.ask?.kind !== 'type') throw new Error('not typed')
  return s.ask.standardForm || s.ask.fraction || s.ask.expression || s.ask.clock ? s.ask.answer : numberText(s.ask.answer)
}
/** A typed step's named wrong answers, as the page writes them. */
const wrongOf = (s: SolveStep): { value: string; why: string; misconception: string }[] => {
  if (s.ask?.kind !== 'type') return []
  const a = s.ask
  if (a.standardForm || a.fraction || a.clock || a.expression) return [...(a.wrong ?? [])]
  return (a.wrong ?? []).map(w => ({ ...w, value: numberText(w.value) }))
}
/** Typed into the step's own box: standard form into its two boxes. */
const typeIn = (s: SolveStep, value: string) => {
  if (s.ask?.kind === 'type' && s.ask.standardForm) {
    const r = readStandardForm(value)!
    return boxes(value.split(' × ')[0], String(r.power))
  }
  return value
}

/** A value as a token in a text: 3.7 × 10⁻⁵ but not inside 3.7 × 10⁻⁵⁵ or 13.7 × 10⁻⁵; 52 000, but not inside 520 000. */
const mentions = (text: string, value: string) => {
  const esc = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\d.])${esc}(?![\\d⁰¹²³⁴⁵⁶⁷⁸⁹]|[.,]\\d|\\s\\d{3})`).test(text)
}

describe('standard form: under construction', () => {
  it('shows the notice while it is being reviewed', () => {
    expect(we.underConstruction).toMatch(/still being reviewed/)
  })
})

describe('standard form: the opening', () => {
  const opening = we.opening!
  const tables = opening.parts.flatMap(p => (p.table ? [p.table] : []))
  const said = opening.parts.flatMap(p => (p.text !== undefined ? [p.text] : p.table.rows.flat()))

  it('says what standard form is and what it is for before any part, with real sizes written both ways', () => {
    expect(opening.heading).toBe('What standard form is for')
    expect(tables).toHaveLength(1)
    const [table] = tables
    expect(table.head).toHaveLength(3)
    // Big and small, so both signs of power are shown.
    const powers = table.rows.map(r => readStandardForm(r[2].replace(/ (km|m)$/, ''))!.power)
    expect(powers.some(n => n > 0) && powers.some(n => n < 0)).toBe(true)
    for (const row of table.rows) {
      expect(row, row[0]).toHaveLength(3)
      const unit = / (km|m)$/.exec(row[1])?.[0] ?? ''
      expect(row[2].endsWith(unit), row[0]).toBe(true)
      const written = row[1].slice(0, row[1].length - unit.length)
      const sf = row[2].slice(0, row[2].length - unit.length)
      // The same number both ways, worked exactly, and the second in standard form.
      expect(same(decimal(written), valueOf(sf)!), row[0]).toBe(true)
      const r = readStandardForm(sf)!
      expect(inRange(r.first), row[0]).toBe(true)
    }
  })

  it('writes its numbers as the parts do: grouped with spaces that never break, powers raised, no numbers in words', () => {
    const words = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|hundred|thousand|million|billion|tens)\b/i
    const problems = said.filter(t => /\d \d{3}(?!\d)/.test(t) || /\d{5}/.test(t.replace(/\.\d+/g, '')) || /\^/.test(t) || words.test(t))
    expect(problems).toEqual([])
  })

  it('gives no part away: none of the answers typed in a part is in it', () => {
    const all = said.join(' ')
    const given = blocks.flatMap(({ b, where }) => typedSteps(b).map(s => ({ where, answer: answerOf(s) })))
      .filter(({ answer }) => mentions(all, answer))
    expect(given).toEqual([])
  })
})

describe('standard form: the lines', () => {
  it('checks lines exactly, and a check that reads nothing would fail', () => {
    expect(lineHolds('34 000 000 = 3.4 × 10 000 000 = 3.4 × 10⁷')).toBe(true)
    expect(lineHolds('0.00061 = 6.1 × 10⁻⁴')).toBe(true)
    expect(lineHolds('0.00061 = 6.1 × 10⁴')).toBe(false)
    expect(lineHolds('(8 × 10⁹) ÷ (2 × 10³) = (8 ÷ 2) × (10⁹ × 10³)')).toBe(false)
    expect(lineHolds('The first number is 3.4')).toBeNull()
    expect(lineHolds('Time = 2.1 × 10⁴ seconds')).toBeNull()
  })

  it('makes every line of working true, every line offered to choose false, and Jo\'s slip false, on every draw', () => {
    const problems: string[] = []
    let checked = 0
    for (const { b, where } of blocks) {
      if (b.kind === 'solve') {
        for (const s of b.steps) {
          const holds = lineHolds(s.line)
          if (holds !== null) checked++
          if (holds === false) problems.push(`${where}: "${s.line}"`)
          if (s.ask?.kind === 'choose') for (const w of s.ask.wrong) if (lineHolds(w.line) !== false) problems.push(`${where}: offered "${w.line}"`)
        }
      }
      if (b.kind === 'mistake') {
        checked++
        if (lineHolds(b.lines[b.wrongAt].line) !== false) problems.push(`${where}: Jo's slip "${b.lines[b.wrongAt].line}" holds`)
        for (const f of b.fix) if (lineHolds(f.replace(/^(So|Check:) /, '').replace(/\.$/, '')) === false) problems.push(`${where}: fix "${f}"`)
      }
    }
    expect(problems).toEqual([])
    // Three worked lines, two faded, five small, five multiplying, two
    // dividing, and the question on its own.
    expect(checked).toBeGreaterThan(blocks.length * 2)
  })

  it('works every sum it writes in its words correctly', () => {
    const problems: string[] = []
    let sums = 0
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        for (const m of t.matchAll(/(?<![\d.⁰¹²³⁴⁵⁶⁷⁸⁹])(\d+(?:\.\d+)? [×+−÷] \d{1,3}(?:\s\d{3})*(?:\.\d+)?) = (\d{1,3}(?:\s\d{3})*(?:\.\d+)?)(?![\d⁰¹²³⁴⁵⁶⁷⁸⁹])/g)) {
          sums++
          if (!same(valueOf(m[1])!, valueOf(m[2])!)) problems.push(`${where}: "${m[0]}"`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(sums).toBeGreaterThan(blocks.length)
  })
})

describe('standard form: the numbers', () => {
  /** Throws when two items that mean different things are the same number. */
  const sameTwice = (label: string, values: readonly number[]) => {
    const seen = new Map<number, number>()
    values.forEach((v, k) => {
      const before = seen.get(v)
      if (before !== undefined) throw new Error(`${label}: ${v} is both item ${before} and item ${k}`)
      seen.set(v, k)
    })
  }
  const { S1, S2, S3, S4, S5, S6, S7, S8, PROBE_POWER } = STANDARD_FORM_SETS
  const figures = (m: number) => [Math.floor(m / 10), m % 10]

  it('never lets one number stand for two things in a part (lesson 6)', () => {
    // A big number: its figures, the power, and the count of figures the after warns of.
    for (const [m, n] of S1) sameTwice(`worked ${m} ${n}`, [...figures(m), n, n + 1])
    // Back to an ordinary number: the figures and power, and the slips' answers.
    for (const [m, n] of S2) {
      const v = (p: number) => Number(ordinary(`${m / 10}`, p).replace(/\s/g, ''))
      sameTwice(`finish ${m} ${n}`, [...figures(m), m / 10, n, n - 1, n + 1, v(n), v(n + 1), v(n - 1), v(-n)])
    }
    // Small numbers: each figure, the power, the zeros after the point and the
    // places after it (the slips), and the second example's number and power.
    for (const [m, n, b, k] of S3) sameTwice(`small ${m} ${n} ${b} ${k}`, [...figures(m), n, n - 1, n + 1, b, k])
    // Jo: the figures, the power, and the count the reason offers.
    for (const [m, n] of S4) sameTwice(`Jo ${m} ${n}`, [...figures(m), n, n + 1])
    // Multiplying: within each example, every number and power; across them,
    // no number of one is a power of the other, and the answers' powers differ.
    for (const [a, pa, b, pb, c, pc, d, pd] of S5) {
      const [s1, s2] = [pa + pb, pc + pd]
      sameTwice(`multiplying ${a} ${b}`, [a, b, a * b, pa, pb, s1])
      sameTwice(`multiplying ${c} ${d}`, [c, d, c * d, (c * d) / 10, pc, pd, s2, s2 + 1])
      for (const x of [a, b, a * b]) expect([pc, pd, s2, s2 + 1], `${a} ${b} ${c} ${d}`).not.toContain(x)
      for (const x of [c, d, (c * d) / 10]) expect([pa, pb, s1], `${a} ${b} ${c} ${d}`).not.toContain(x)
      expect([s2, s2 + 1]).not.toContain(s1)
      // No power is 10, the number being raised.
      expect([pa, pb, s1, pc, pd, s2, s2 + 1]).not.toContain(10)
    }
    // Dividing: the numbers, the powers, and the answers the slips give.
    for (const [a, pa, b, pb] of S6) sameTwice(`dividing ${a} ${b}`, [a, b, a / b, pa, pb, pa - pb, pa + pb])
    // On its own: the figures, the power, and the powers the slips give.
    for (const [m, n] of S7) sameTwice(`own ${m} ${n}`, [...figures(m), n, n - 1, n + 1])
    // The probe: the distance's number and power, the speed's, the time's, and
    // the slips' powers.
    for (const d of S8) sameTwice(`probe ${d}`, [d / 10, PROBE_POWER, 3, 5, d / 30, PROBE_POWER - 5, PROBE_POWER + 5])
  })

  it('keeps every number exact: figures with no 0 at the end, and the probe\'s time a whole number of tenths', () => {
    for (const [m] of [...S1, ...S2, ...S3, ...S4, ...S7]) {
      expect(m % 10).not.toBe(0)
      expect(m).toBeGreaterThan(10)
      expect(m).toBeLessThan(100)
    }
    for (const d of S8) {
      expect(d % 3).toBe(0)
      // The time's first number is in standard form with nothing to put right.
      expect(d / 3).toBeGreaterThanOrEqual(10)
      expect(d / 3).toBeLessThan(100)
    }
    for (const [a, , b] of S6) expect(a % b).toBe(0)
    for (const [a, , b, , c, , d] of S5) {
      expect(a * b).toBeLessThan(10)
      // The second comes to a whole number of tens, 20 × 10⁹, to put right.
      expect((c * d) % 10).toBe(0)
    }
  })

  it('draws different numbers in different parts of one visit', () => {
    // A small number in part 3 and the same figures in part 7 would read as
    // the same question twice.
    const smalls = [...S3.map(s => s[0]), ...S4.map(s => s[0]), ...S7.map(s => s[0])]
    expect(new Set(smalls).size).toBe(smalls.length)
  })
})

describe('standard form: the parts', () => {
  it('is the design\'s eight parts, in order', () => {
    expect(we.build(draws[0]).map(b => b.label)).toEqual([
      'Worked example', 'Now finish one', 'Worked example: small numbers', 'Spot the mistake',
      'Worked example: multiplying', 'Your turn', 'On your own', 'In context',
    ])
  })

  it('narrates the first example: the plan in one sentence, the first number, then how many times × 10', () => {
    for (const b of labelled('Worked example').map(solveOf)) {
      expect(b.explained).toBe(true)
      expect(shareAsked(b)).toBe(0)
      expect(b.intro.split('. ')).toHaveLength(2)
      expect(b.intro).toMatch(/Read each step, then show the next\.$/)
      const [, big] = /^Write ([\d\s]+) in standard form$/.exec(b.start)!
      expect(b.steps[0].line).toMatch(/^The first number is \d\.\d$/)
      expect(b.steps[1].line).toMatch(new RegExp(`^${big} = \\d\\.\\d × 1[0\\s]+$`))
      expect(b.steps[2].line).toMatch(new RegExp(`^${big} = \\d\\.\\d × 10[⁰¹²³⁴⁵⁶⁷⁸⁹]$`))
      // How many times × 10, said as the count of places.
      expect(b.steps[1].move).toMatch(/So multiply by 10, \d times/)
      // The power is not the count of figures, said once the answer is in.
      expect(b.after).toMatch(/which is 1 too many/)
    }
  })

  it('finishes one with the next natural step: the power shown as an ordinary number, then the multiplying typed', () => {
    for (const b of labelled('Now finish one').map(solveOf)) {
      expect(shareAsked(b)).toBe(0.5)
      expect(b.steps[0].ask).toBeUndefined()
      const typed = b.steps[1].ask
      expect(typed?.kind === 'type' && !typed.standardForm && !typed.fraction && !typed.clock && !typed.expression).toBe(true)
      expect(b.showMe).toBe(true)
      // The line shows the answer as the page writes big numbers: 52 000.
      expect(b.steps[1].line).toMatch(/= \d{1,3}(?:\u00a0\d{3})+$|= \d{4}$/)
    }
  })

  it('works small numbers in narrated examples, each under its own heading: a negative power each way', () => {
    for (const b of labelled('Worked example: small numbers').map(solveOf)) {
      expect(b.explained).toBe(true)
      expect(shareAsked(b)).toBe(0)
      expect(b.steps.map(s => s.opens !== undefined)).toEqual([false, false, false, true, false])
      expect(b.steps[2].line).toMatch(/^0\.0+\d+ = \d\.\d × 10⁻[¹²³⁴⁵⁶⁷⁸⁹]$/)
      expect(b.steps[2].move).toMatch(/the minus in the power means divide/)
      expect(b.steps[3].opens).toMatch(/^Write \d × 10⁻[¹²³⁴⁵⁶⁷⁸⁹] as an ordinary number$/)
      expect(b.steps[4].line).toMatch(/= 0\.0*\d$/)
    }
  })

  it('has Jo leave the minus off the power of a small number, and puts it right', () => {
    for (const b of labelled('Spot the mistake')) {
      if (b.kind !== 'mistake') throw new Error('not a mistake')
      const [, tiny, a, n] = /^(0\.0+\d+) = (\d\.\d) × 10([¹²³⁴⁵⁶⁷⁸⁹])$/.exec(b.lines[b.wrongAt].line)!
      // Jo's first number and count are right: only the sign is wrong.
      expect(b.lines[0].line).toBe(`The first number is ${a}`)
      const power = '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(n)
      expect(b.lines[1].line).toBe(`The point moves ${power} places`)
      expect(b.fix[1]).toBe(`So ${tiny} = ${sfText(a, -power)}.`)
      expect(b.reason.options[b.reason.correct]).toMatch(/less than 1, so the power should be negative/)
    }
  })

  it('works multiplying in narrated examples, the second coming to 20 × 10⁹ or the like, put right', () => {
    for (const b of labelled('Worked example: multiplying').map(solveOf)) {
      expect(b.explained).toBe(true)
      expect(shareAsked(b)).toBe(0)
      expect(b.steps.filter(s => s.opens !== undefined)).toHaveLength(1)
      // The second example's first answer is not standard form, and the next lines put it right.
      const tens = /= ([1-9]0) × 10[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/.exec(b.steps[2].line)
      expect(tens, b.steps[2].line).not.toBeNull()
      expect(b.steps[3].move).toMatch(new RegExp(`^But ${tens![1]} is not less than 10, so .* is not in standard form yet`))
      const last = readStandardForm(b.steps[4].line.split(' = ')[1])!
      expect(last.first.digits).toHaveLength(1)
    }
  })

  it('gives the student the dividing: choose the first step, then type the answer in standard form', () => {
    for (const b of labelled('Your turn').map(solveOf)) {
      expect(b.steps.map(s => s.ask?.kind)).toEqual(['choose', 'type'])
      const last = b.steps[1].ask
      expect(last?.kind === 'type' && last.standardForm).toBe(true)
      expect(b.start).toMatch(/Give your answer in standard form\.$/)
      expect(b.showMe).toBe(true)
    }
  })

  it('asks a plain question on its own, then one in words: each one box, a move with no working in it', () => {
    const [plain, worded] = [labelled('On your own').map(solveOf), labelled('In context').map(solveOf)]
    expect(plain.length).toBe(4)
    expect(worded.length).toBe(4)
    for (const b of [...plain, ...worded]) {
      expect(unscaffolded(b), b.label).toBe(true)
      expect(b.steps[0].move, b.label).not.toMatch(/\d/)
      const a = b.steps[0].ask
      expect(a?.kind === 'type' && a.standardForm, b.label).toBe(true)
    }
    for (const b of plain) expect(b.start).toMatch(/^Write 0\.0+\d+ in standard form$/)
    for (const b of worded) expect(b.start).toMatch(/km a second\. How many seconds .* Give your answer in standard form\.$/)
  })

  it('writes numbers as symbols, never words', () => {
    const words = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|hundred|thousand|million|billion|tens)\b/i
    const problems: string[] = []
    for (const { b, where } of blocks) {
      for (const t of texts(b)) if (words.test(t)) problems.push(`${where}: "${t}"`)
    }
    expect(problems.slice(0, 10)).toEqual([])
  })

  it('writes every big number grouped in threes with spaces that never break, and every power raised', () => {
    const problems: string[] = []
    for (const { b, where } of blocks) {
      for (const t of texts(b)) {
        // 4 900 000 with ordinary spaces can be split across two lines.
        if (/\d \d{3}(?!\d)/.test(t)) problems.push(`${where}: "${t}" breaks`)
        // 52000 run together, or 10^4 with a caret.
        if (/\d{5}/.test(t.replace(/\.\d+/g, ''))) problems.push(`${where}: "${t}"`)
        if (/\^/.test(t)) problems.push(`${where}: "${t}"`)
      }
    }
    expect(problems.slice(0, 10)).toEqual([])
  })
})

describe('standard form: the wrong answers', () => {
  it('names the design\'s mistakes by value on every draw, each with its misconception', () => {
    const { S2, S6, S7, S8, PROBE_POWER } = STANDARD_FORM_SETS
    const problems: string[] = []
    for (const p of draws) {
      const parts = we.build(p)
      const want = (label: string, value: string, misconception: string) => {
        const b = parts.find(x => x.label === label)!
        const w = typedSteps(b).flatMap(wrongOf).find(x => x.value === value)
        if (!w) problems.push(`${label} ${JSON.stringify(p)}: ${value} not named`)
        else if (w.misconception !== misconception) problems.push(`${label}: ${value} tagged "${w.misconception}"`)
      }
      // Back to an ordinary number: the point moved the wrong way, and the
      // power out by 1 either way.
      const [m2, n2] = S2[p.s2]
      const a2 = `${m2 / 10}`
      want('Now finish one', ordinary(a2, -n2), 'converted_with_the_wrong_factor')
      want('Now finish one', ordinary(a2, n2 + 1), 'converted_with_the_wrong_factor')
      want('Now finish one', ordinary(a2, n2 - 1), 'converted_with_the_wrong_factor')
      // Dividing: the powers added, and taken away the wrong way round.
      const [a, pa, b, pb] = S6[p.s2]
      want('Your turn', sfText(String(a / b), pa + pb), 'added_instead_of_operating')
      want('Your turn', sfText(String(a / b), pb - pa), 'sign_error')
      // On its own: the minus left off, and the power out by 1 either way.
      const [m7, n7] = S7[p.s3]
      const a7 = `${m7 / 10}`
      want('On your own', sfText(a7, n7), 'sign_error')
      want('On your own', sfText(a7, -(n7 - 1)), 'converted_with_the_wrong_factor')
      want('On your own', sfText(a7, -(n7 + 1)), 'converted_with_the_wrong_factor')
      // In context: the powers added, and the distance multiplied by the speed.
      const d = S8[p.s4]
      want('In context', sfText(`${d / 30}`, PROBE_POWER + 5), 'added_instead_of_operating')
      want('In context', sfText(`${(d * 3) / 10}`, PROBE_POWER + 5), 'multiplied_instead_of_divided')
    }
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('answers a first number outside 1 to 10 in every standard-form box, the right value and the wrong', () => {
    // 20 × 10⁹ left as it is: no typed step multiplies, so this is the box's
    // own reply, on every standard-form step.
    let read = 0
    for (const { b, where } of blocks) {
      for (const s of typedSteps(b)) {
        if (s.ask?.kind !== 'type' || !s.ask.standardForm) continue
        const r = readStandardForm(s.ask.answer)!
        read++
        // The answer's first number × 10, and the power 1 less: 21 × 10³ for 2.1 × 10⁴, 40 × 10⁵ for 4 × 10⁶.
        const figures = ordinaryText(timesTen(r.first, 1))
        const ten = boxes(figures, String(r.power - 1))
        const right = typedReply(s, ten)!
        expect(right, where).toMatchObject({ right: false, counted: true, misconception: 'answer_not_in_requested_form' })
        expect(right.why, where).toMatch(/has the right value, but it is not in standard form yet: the first number must be at least 1 and less than 10\.$/)
        const wrong = typedReply(s, boxes(figures, String(r.power + 5)))!
        expect(wrong.why, where).toMatch(/is not in standard form: the first number must be at least 1 and less than 10\.$/)
        expect(wrong.counted).toBe(true)
      }
    }
    expect(read).toBeGreaterThan(8)
  })

  it('opens every response with the wrong answer\'s own value (lesson 11)', () => {
    const problems: string[] = []
    let read = 0
    for (const { b, where } of blocks) {
      if (b.kind !== 'solve') continue
      for (const s of b.steps) {
        if (s.ask?.kind === 'choose') {
          for (const w of s.ask.wrong) {
            read++
            if (!w.why.startsWith(`${w.line.split(' = ')[1]} `)) problems.push(`${where}: "${w.why}"`)
          }
        }
        for (const w of wrongOf(s)) {
          read++
          if (!w.why.startsWith(`${w.value} is what you get if `)) problems.push(`${where}: "${w.why}"`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(read).toBeGreaterThan(30)
  })

  it('never gives the answer away: not in a response, nor in the move a wrong answer gets', () => {
    const problems: string[] = []
    let read = 0
    for (const { b, where } of blocks) {
      for (const s of typedSteps(b)) {
        const answer = answerOf(s)
        for (const w of wrongOf(s)) {
          read++
          if (mentions(w.why, answer)) problems.push(`${where}: "${w.why}"`)
        }
        // An answer nobody named, and the replies of the box itself.
        const sf = s.ask?.kind === 'type' && s.ask.standardForm
        const tries = sf
          ? [boxes('1', '1'), boxes('9.9', '-9'), boxes('', '4'), boxes('2', ''), boxes('x', '2'), boxes('2', 'y'), boxes('99', '1')]
          : ['1', '999', '52 00', 'abc', '3 × 4']
        for (const typed of tries) {
          const r = typedReply(s, typed)
          if (r && !r.right && mentions(r.why, answer)) problems.push(`${where} "${typed}": "${r.why}"`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(read).toBeGreaterThan(30)
  })

  it('marks the right answer right and each named one with its own response, typed into its box', () => {
    for (const { b, where } of blocks) {
      for (const s of typedSteps(b)) {
        expect(typedReply(s, typeIn(s, answerOf(s)))?.right, where).toBe(true)
        for (const w of wrongOf(s)) {
          const r = typedReply(s, typeIn(s, w.value))
          expect(r?.why, `${where} ${w.value}`).toBe(w.why)
          expect(r?.counted).toBe(true)
        }
      }
    }
  })

  it('takes an ordinary-number answer with its thousands grouped or not', () => {
    for (const b of labelled('Now finish one')) {
      const s = typedSteps(b)[0]
      const answer = answerOf(s)
      for (const t of [answer, answer.replace(/\s/g, ''), answer.replace(/\s/g, ','), answer.replace(/\s/g, ' ')]) expect(typedReply(s, t)?.right, t).toBe(true)
    }
  })
})
