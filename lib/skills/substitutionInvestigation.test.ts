import { describe, it, expect } from 'vitest'
import {
  substitutionInvestigation as inv, S1, S1_OWN, S2, S2_ROWS, S2_STEP_AFTER, S3, S4, JO,
  readingTraps, negativeTraps, squareTraps, formulaTraps,
} from '../../data/investigations/substitution'
import { allDraws, markTyped } from './investigation'
import { boxResponse, valueResponse, machineFigure, machineSteps } from './machineBlock'
import { patternStep, patternSteps, rowResponse, rowsShown, stepResponse } from './patternBlock'
import { apply, expressions, fmt, inverse, opText, run, type Op } from './machine'
import type { Block, Stage, TypedPart } from '../../data/investigations/types'

/**
 * Substitution. Every sum the page writes is true, every rule it states holds
 * for every value a student can try, and every trap is a different number that
 * answers as itself and is not a number in its own question — on every draw.
 */

const expectNone = (problems: string[]) => expect(problems.slice(0, 10)).toEqual([])

/** Each section's stage, once per draw of its own numbers. */
function stages(section: number): Stage[] {
  const seen = new Set<string>()
  return allDraws(inv.parameters)
    .map(p => inv.build(p)[section])
    .filter(s => (seen.has(s.ask) ? false : (seen.add(s.ask), true)))
}

const square: Op = { kind: '²', by: 2 }
const times = (by: number): Op => ({ kind: '×', by })

/** The value of a line of arithmetic as the page writes it: "7 + 3 × (−4)". Null if it is not one. */
function value(text: string): number | null {
  const js = text.trim().replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
  if (!/^[\d\s+\-*/().]+$/.test(js) || /[+\-*/(]\s*$/.test(js) || /^\s*[+*/)]/.test(js)) return null
  try {
    const v = Function(`return (${js})`)() as number
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

/**
 * Every chain of sums in a piece of text — "3 × 4 = 12", "15 − (−8) = 15 + 8 = 23" —
 * with any side that is not all arithmetic (a letter, a word) ending the chain.
 */
function falseSums(text: string): string[] {
  const out: string[] = []
  const plain = text.replace(/<[^>]+>/g, '')
  for (const chain of plain.match(/[−\d(][\d\s+−×÷().]*(?:=\s*[−\d(][\d\s+−×÷().]*)+/g) ?? []) {
    const sides = chain.split('=').map(s => s.trim().replace(/[.,:]+$/, '').trim())
    // A side cut short by a word ("… = 7 when") is not a sum; nor is "x = 4".
    const values = sides.map(value)
    for (let k = 1; k < values.length; k++) {
      const [l, r] = [values[k - 1], values[k]]
      if (l === null || r === null) continue
      if (Math.abs(l - r) > 1e-9) out.push(`"${sides[k - 1]} = ${sides[k]}" in "${plain}"`)
    }
  }
  return out
}

/** Everything a stage writes that may carry a sum. */
function prose(stage: Stage): string[] {
  const p = stage.predict
  const typed = p?.on.kind === 'numbers' ? p.on.parts.flatMap((x: TypedPart) => [x.right, ...x.traps.map(t => t.response)]) : []
  const blocks = (stage.blocks ?? []).flatMap((b: Block) => {
    if (b.kind === 'solve') return [b.intro, b.after ?? '', ...b.steps.map(s => s.move)]
    // Jo's lines are wrong on purpose; her fix and the notes on each line are not.
    if (b.kind === 'mistake') return [b.intro, ...b.notHere, ...b.reason.wrong, ...b.fix]
    if (b.kind === 'pattern') {
      return [b.intro, b.after, b.step.prompt, b.step.other, ...b.step.wrong.map(w => w.why),
        ...b.rows.flatMap(r => r.wrong.map(w => w.why))]
    }
    if (b.kind === 'machine') return [b.intro, b.after, ...[...b.wrongBoxes, ...b.wrongValues].flatMap(ws => ws.map(w => w.why))]
    return []
  })
  return [stage.ask, p?.right ?? '', ...(p?.explain ?? []), ...typed, ...blocks,
    ...(stage.conclude?.slots.flatMap(s => s.diagnosis) ?? []), stage.conclude?.because ?? '',
    stage.naming?.means ?? '', stage.naming?.onThePaper ?? '']
}

/** A typed prediction's one part. */
function partOf(stage: Stage): TypedPart {
  const on = stage.predict!.on
  if (on.kind !== 'numbers') throw new Error('expected a typed prediction')
  return on.parts[0]
}

/** Each trap marked as itself, opening with its own value, and the answer marked right. */
function trapsAnswerAsThemselves(stage: Stage, problems: string[]) {
  const part = partOf(stage)
  for (const t of part.traps) {
    const verdict = markTyped([part], [fmt(t.value).replace('−', '-')])
    if (!verdict || verdict.right) problems.push(`${stage.ask}: ${t.value} marked right`)
    else if (verdict.parts[0].text !== t.response) problems.push(`${stage.ask}: ${t.value} answered by another response`)
    if (!t.response.startsWith(fmt(t.value))) problems.push(`${stage.ask}: "${t.response}" does not open with ${fmt(t.value)}`)
  }
  if (!markTyped([part], [fmt(part.answer).replace('−', '-')])!.right) problems.push(`${stage.ask}: the answer is marked wrong`)
}

/** No two traps the same, none the answer, none a number in the question, every one exact to 2 places. */
function trapsDistinct(where: string, answer: number, traps: number[], givens: readonly number[], problems: string[]) {
  if (new Set(traps).size !== traps.length) problems.push(`${where}: two traps are the same number: ${traps}`)
  if (traps.includes(answer)) problems.push(`${where}: a trap is the answer`)
  for (const v of [answer, ...traps]) if (givens.includes(v)) problems.push(`${where}: ${v} is a number in the question`)
  for (const v of traps) if (fmt(v).includes('…')) problems.push(`${where}: trap ${v} runs on`)
}

describe('the square box', () => {
  it('squares, is written "square", and cannot be undone to one number', () => {
    expect(apply(square, -4)).toBe(16)
    expect(opText(square)).toBe('square')
    expect(() => inverse(square)).toThrow()
    expect(run([square, times(3)], -4)).toEqual([-4, 16, 48])
  })

  it('writes a square of a letter with no bracket, and the multiply after it in front', () => {
    expect(expressions([square, times(3)], 'x')).toEqual(['x', 'x²', '3x²'])
    expect(expressions([{ kind: '+', by: 2 }, square], 'x')[2]).toBe('(x + 2)²')
  })
})

describe('every sum the page writes', () => {
  it('is true, on every draw', () => {
    const problems: string[] = []
    for (const p of allDraws(inv.parameters)) {
      for (const stage of inv.build(p)) for (const t of prose(stage)) problems.push(...falseSums(t))
    }
    expectNone(problems)
  })

  it('is caught when it is not', () => {
    expect(falseSums('Then 3 × 16 = 46.')).toHaveLength(1)
    expect(falseSums('15 − (−8) = 15 + 8 = 23')).toEqual([])
    expect(falseSums('x = 4, and 2 × (−4) = −8.')).toEqual([])
  })
})

describe('every trap is the misreading it names, worked as the student would write it', () => {
  /** A number as it goes into a line: a negative in brackets. */
  const put = (v: number) => (v < 0 ? `(${fmt(v)})` : fmt(v))

  it('section 1: left to right, side by side, all added, stopped at ax', () => {
    for (const [a, b, x] of [...S1, ...S1_OWN]) {
      expect(readingTraps(a, b, x)).toEqual({
        leftToRight: value(`(${b} + ${a}) × ${x}`),
        sideBySide: value(`${b} + ${a}${x}`),
        addedAll: value(`${a} + ${b} + ${x}`),
        stopped: value(`${a} × ${x}`),
      })
    }
  })

  it('section 2: the sign dropped, the letters swapped, no bracket, left to right', () => {
    for (const [p, q, a, b] of S2) {
      expect(negativeTraps(p, q, a, b)).toEqual({
        signDropped: value(`${p} × ${a} − ${q} × ${Math.abs(b)}`),
        swapped: value(`${p} × ${put(b)} − ${q} × ${a}`),
        // −4 written straight in after the 2: "− 2 −4".
        noBracket: value(`${p} × ${a} − ${q} ${fmt(b)}`),
        leftToRight: value(`(${p} × ${a} − ${q}) × ${put(b)}`),
      })
    }
  })

  it('section 3: all of kx squared, the minus kept, x² as 2x, and both', () => {
    for (const [k, x] of S3) {
      expect(squareTraps(k, x)).toEqual({
        bracketAll: value(`(${k} × ${put(x)}) × (${k} × ${put(x)})`),
        keptNegative: value(`${k} × (−1) × ${put(x)} × ${put(x)}`),
        asDouble: value(`${k} × 2 × ${put(x)}`),
        bracketAllNegative: value(`(−1) × (${k} × ${put(x)}) × (${k} × ${put(x)})`),
      })
    }
  })

  it('section 4: v and u swapped, one step, u added, the formula\'s order, ÷ t only, × t', () => {
    for (const [v, u, t] of S4) {
      expect(formulaTraps(v, u, t)).toEqual({
        swapped: value(`(${u} − ${v}) ÷ ${t}`),
        oneStep: value(`${v} − ${u}`),
        addedU: value(`(${v} + ${u}) ÷ ${t}`),
        formulaOrder: value(`${v} ÷ ${t} − ${u}`),
        divideOnly: value(`${v} ÷ ${t}`),
        timesT: value(`(${v} − ${u}) × ${t}`),
      })
    }
  })
})

describe('section 1: reading the machine', () => {
  it('names four different wrong values, none of them the answer or a number in the question', () => {
    const problems: string[] = []
    for (const sets of [S1, S1_OWN]) {
      for (const [a, b, x] of sets) {
        if (x < 1 || x > 9) problems.push(`${[a, b, x]}: x is not one digit, so ${a}x read as two digits is no number`)
        trapsDistinct(`${[a, b, x]}`, b + a * x, Object.values(readingTraps(a, b, x)), [a, b, x], problems)
      }
    }
    // The student's own is a different question from the prediction's.
    S1.forEach((s, k) => { if (S1_OWN[k].join() === s.join()) problems.push(`own ${S1_OWN[k]} is the prediction again`) })
    expectNone(problems)
  })

  it('answers each trap as itself, opening with its own value', () => {
    const problems: string[] = []
    for (const s of stages(0)) trapsAnswerAsThemselves(s, problems)
    expectNone(problems)
  })

  it('writes the add first, so left to right is wrong', () => {
    for (const [k, s] of stages(0).entries()) {
      const [a, b] = S1[k]
      expect(s.ask).toContain(`${b} + ${a}x`)
    }
  })

  it('links back to the function machines lesson, where it says it carries on from', () => {
    for (const s of stages(0)) {
      expect(s.links).toEqual([{ text: 'the function machines lesson', skillId: 'function_machines' }])
      expect(s.ask).toMatch(/^In the function machines lesson,/)
    }
  })

  it('has the student build the machine × a then + b, and answers each named box as itself', () => {
    const problems: string[] = []
    for (const [k, s] of stages(0).entries()) {
      const [a, b, y] = S1_OWN[k]
      const block = s.blocks![0]
      if (block.kind !== 'machine') throw new Error('expected a machine to build')
      expect(block.ops).toEqual([times(a), { kind: '+', by: b }])
      expect(block.input).toBe(y)
      // Each box right on its own operation and number, typed with a real or a plain minus.
      block.ops.forEach((op, j) => {
        const r = boxResponse(block, j, op.kind, String(op.by))
        if (!('right' in r) || !r.right) problems.push(`box ${j + 1} marks ${opText(op)} wrong`)
      })
      block.wrongBoxes.forEach((ws, j) => ws.forEach(w => {
        const r = boxResponse(block, j, w.value.kind, String(w.value.by))
        if (!('right' in r) || r.right || r.why !== w.why) problems.push(`box ${j + 1}: ${opText(w.value)} not answered as itself`)
      }))
      // Any other box: said what it is, and pointed back at the expression, with no number given away.
      const other = boxResponse(block, 0, '−', '1')
      if (!('right' in other) || other.right || !other.why.startsWith('− 1 isn\'t it.')) problems.push(`any other box: ${JSON.stringify(other)}`)
      // The add-first box is the order-of-operations slip, and says so.
      const addFirst = block.wrongBoxes[0].find(w => w.value.kind === '+' && w.value.by === b)
      if (addFirst?.misconception !== 'steps_in_wrong_order' || !/order of operations/.test(addFirst.why)) problems.push(`${b} + ${a}y: the add-first box`)
      // Unread, not counted: no operation picked, or no number.
      expect('unread' in boxResponse(block, 0, '', String(a))).toBe(true)
      expect('unread' in boxResponse(block, 0, '×', '')).toBe(true)
      // Then the numbers through it.
      const values = run(block.ops, y)
      expect(values).toEqual([y, a * y, b + a * y])
      block.ops.forEach((_, j) => {
        const r = valueResponse(block, j, String(values[j + 1]))
        if (!('right' in r) || !r.right) problems.push(`out of box ${j + 1}: ${values[j + 1]} marked wrong`)
        for (const w of block.wrongValues[j]) {
          const r2 = valueResponse(block, j, String(w.value))
          if (!('right' in r2) || r2.right || r2.why !== w.why) problems.push(`out of box ${j + 1}: ${w.value} not answered as itself`)
        }
      })
      expect(machineSteps(block)).toBe(4)
      // The whole machine's output typed for the first box is named, not "isn't it".
      const whole = valueResponse(block, 0, String(b + a * y))
      if (!('right' in whole) || whole.right || whole.misconception !== 'answered_a_different_quantity'
        || !whole.why.startsWith(`${b + a * y} has been through both boxes`)) {
        problems.push(`out of box 1: ${b + a * y}, the whole machine, ${JSON.stringify(whole)}`)
      }
    }
    expectNone(problems)
  })

  it('labels the number going in with its letter, at every step', () => {
    for (const [k, s] of stages(0).entries()) {
      const y = S1_OWN[k][2]
      const block = s.blocks![0]
      if (block.kind !== 'machine') throw new Error('expected a machine to build')
      for (let at = 0; at <= 4; at++) {
        const texts = (machineFigure(block, at).labels ?? []).map(l => l.text)
        expect(texts).toContain(`y = ${y}`)
        expect(texts).not.toContain(String(y))
      }
    }
  })

  it('draws a box only once it is found, the numbers only once they are typed, and runs it at the end', () => {
    for (const [k, s] of stages(0).entries()) {
      const [a, b, y] = S1_OWN[k]
      const block = s.blocks![0]
      if (block.kind !== 'machine') throw new Error('expected a machine to build')
      const texts = (at: number) => (machineFigure(block, at).labels ?? []).map(l => l.text)
      const boxes = (at: number) => texts(at).filter(t => /^[+−×÷] \d/.test(t))
      expect(boxes(0)).toEqual([])
      expect(boxes(1)).toEqual([`× ${a}`])
      expect(boxes(2)).toEqual([`× ${a}`, `+ ${b}`])
      expect(texts(2)).not.toContain(String(a * y))
      expect(texts(3)).toContain(String(a * y))
      expect(texts(3)).not.toContain(String(b + a * y))
      expect(texts(4)).toContain(String(b + a * y))
      expect(machineFigure(block, 4).background).toMatch(/<rect/)
    }
  })

  it('states the rule as multiplied by and the order of operations', () => {
    for (const s of stages(0)) {
      const [first, second] = s.conclude!.slots
      expect(first.options[first.correct]).toBe('multiplied by')
      expect(second.options[second.correct]).toBe('using the order of operations')
    }
  })
})

describe('section 2: negative numbers in', () => {
  it('states the rule as taking away a negative is like adding, and leaves the brackets to the working', () => {
    for (const [k, s] of stages(1).entries()) {
      const [p, q, a, b] = S2[k]
      const c = s.conclude!
      expect(c.sentence.join('…')).toBe('Taking away a negative number is like … the same number without its minus sign.')
      expect(c.slots).toHaveLength(1)
      expect(c.slots[0].options[c.slots[0].correct]).toBe('adding')
      expect(s.naming!.onThePaper).toContain(`${p} × ${a} − ${q} × (${fmt(b)})`)
      expect(s.naming!.onThePaper).toMatch(/negative number in brackets/)
      expect(s.naming!.elsewhere).not.toMatch(/school/)
    }
  })

  it('names four different wrong values, none of them the answer or a number in the question', () => {
    const problems: string[] = []
    for (const [p, q, a, b] of S2) {
      if (b >= 0 || a <= 0) problems.push(`${[p, q, a, b]}: a must be positive and b negative`)
      trapsDistinct(`${[p, q, a, b]}`, p * a - q * b, Object.values(negativeTraps(p, q, a, b)), [p, q, a, b], problems)
    }
    expectNone(problems)
  })

  it('answers each trap as itself, opening with its own value', () => {
    const problems: string[] = []
    for (const s of stages(1)) trapsAnswerAsThemselves(s, problems)
    expectNone(problems)
  })

  it('has the student work every row, the negative in brackets, and each row comes to its value', () => {
    const problems: string[] = []
    for (const [k, s] of stages(1).entries()) {
      const [p, q, a] = S2[k]
      const block = s.blocks![0]
      if (block.kind !== 'pattern') throw new Error('expected the pattern table')
      expect(s.control).toBeUndefined()
      expect(block.rows.map(r => r.value)).toEqual([...S2_ROWS])
      for (const row of block.rows) {
        const v = row.value
        if (v < 0 && !row.line.includes(`(${fmt(v)})`)) problems.push(`b = ${v}: "${row.line}" has no bracket`)
        if (value(row.line) !== p * a - q * v || row.answer !== p * a - q * v) problems.push(`b = ${v}: "${row.line}" is not ${row.answer}`)
      }
    }
    expectNone(problems)
  })

  it('goes through 0 and below it, asking the change between rows at b = 0, and the change is + q all the way', () => {
    for (const [k, s] of stages(1).entries()) {
      const q = S2[k][1]
      const block = s.blocks![0]
      if (block.kind !== 'pattern') throw new Error('expected the pattern table')
      expect(block.rows[S2_STEP_AFTER - 1].value).toBe(0)
      expect(block.rows.slice(S2_STEP_AFTER).every(r => r.value < 0)).toBe(true)
      expect(block.step.op).toEqual({ kind: '+', by: q })
      expect(patternSteps(block)).toBe(S2_ROWS.length + 1)
      expect(patternStep(block, S2_STEP_AFTER)).toEqual({ kind: 'step' })
      expect(patternStep(block, S2_STEP_AFTER + 1)).toEqual({ kind: 'row', row: S2_STEP_AFTER })
      // The rows past the step stay hidden until it is answered.
      expect(rowsShown(block, S2_STEP_AFTER)).toBe(S2_STEP_AFTER)
      expect(rowsShown(block, S2_STEP_AFTER + 1)).toBe(S2_STEP_AFTER + 1)
    }
  })

  it('answers every row and step as itself: right, named, or pointed back at the line', () => {
    const problems: string[] = []
    for (const [k, s] of stages(1).entries()) {
      const [p, q, a] = S2[k]
      const block = s.blocks![0]
      if (block.kind !== 'pattern') throw new Error('expected the pattern table')
      block.rows.forEach((row, r) => {
        const ok = rowResponse(block, r, String(row.answer))
        if (!('right' in ok) || !ok.right) problems.push(`b = ${row.value}: ${row.answer} marked wrong`)
        for (const w of row.wrong) {
          const x = rowResponse(block, r, String(w.value))
          if (!('right' in x) || x.right || x.why !== w.why) problems.push(`b = ${row.value}: ${w.value} not answered as itself`)
        }
        // Below 0, the sign dropped is named: the slip this section is about.
        if (row.value < 0) {
          const dropped = rowResponse(block, r, String(p * a + q * row.value))
          if (!('right' in dropped) || dropped.misconception !== 'sign_error') problems.push(`b = ${row.value}: the sign dropped is not named`)
        }
        const other = rowResponse(block, r, '1000')
        if (!('right' in other) || other.right || !other.why.startsWith('1000 isn\'t it.')) problems.push(`b = ${row.value}: any other`)
      })
      const right = stepResponse(block, '+', String(q))
      if (!('right' in right) || !right.right) problems.push(`+ ${q} marked wrong`)
      const down = stepResponse(block, '−', String(q))
      if (!('right' in down) || down.right || !down.why.startsWith(`− ${q} is how ${q}b changes`)) problems.push(`− ${q}: ${JSON.stringify(down)}`)
      expect('unread' in stepResponse(block, '', String(q))).toBe(true)
      expect('unread' in stepResponse(block, '+', '')).toBe(true)
      expect('unread' in rowResponse(block, 0, '')).toBe(true)
    }
    expectNone(problems)
  })

  it('carries the rule from the table, and says it in symbols before the rule is asked', () => {
    for (const [k, s] of stages(1).entries()) {
      const [p, q, a] = S2[k]
      const pa = p * a
      const block = s.blocks![0]
      if (block.kind !== 'pattern') throw new Error('expected the pattern table')
      expect(block.after).toContain(`${pa} − (${fmt(-q)}) = ${pa + q}`)
      expect(block.after).not.toMatch(/adding/)
      expect(s.conclude!.slots[0].diagnosis[1]).toContain(`${pa} − (${fmt(-q)}) came to ${pa + q}`)
    }
  })
})

describe('section 3: squares', () => {
  it('names four different wrong values, and never uses x = −2, where two of them are one number', () => {
    const problems: string[] = []
    for (const [k, x] of S3 as readonly (readonly [number, number])[]) {
      if (x >= 0) problems.push(`${[k, x]}: x must be negative`)
      if (x === -2) problems.push(`${[k, x]}: x = −2 makes 2x and −x² the same`)
      if (k === Math.abs(x)) problems.push(`${[k, x]}: k and x the same size`)
      trapsDistinct(`${[k, x]}`, k * x * x, Object.values(squareTraps(k, x)), [k, x], problems)
    }
    expectNone(problems)
  })

  it('answers each trap as itself, opening with its own value', () => {
    const problems: string[] = []
    for (const s of stages(2)) trapsAnswerAsThemselves(s, problems)
    expectNone(problems)
  })

  it('works up to x × x in two tables: n × 2 … n × (−2), then x × 2 … x × x', () => {
    const problems: string[] = []
    for (const [k, s] of stages(2).entries()) {
      const x = S3[k][1]
      const n = -x
      expect(s.control).toBeUndefined()
      const [first, second] = s.blocks!
      if (first.kind !== 'pattern' || second.kind !== 'pattern') throw new Error('expected two pattern tables')
      expect(first.rows.map(r => r.line)).toEqual([`${n} × 2`, `${n} × 1`, `${n} × 0`, `${n} × (−1)`, `${n} × (−2)`])
      expect(first.step.op).toEqual({ kind: '−', by: n })
      const last = second.rows[second.rows.length - 1]
      expect(last.line).toBe(`(${fmt(x)}) × (${fmt(x)})`)
      expect(last.answer).toBe(x * x)
      expect(second.step.op).toEqual({ kind: '+', by: n })
      // Both tables have every sign pairing their rows say: pos × neg in the first, neg × pos and neg × neg in the second.
      for (const r of [...first.rows, ...second.rows]) {
        if (value(r.line) !== r.answer) problems.push(`${r.line} is not ${r.answer}`)
      }
      for (const b of [first, second]) expect(b.letter).toBeUndefined()
    }
    expectNone(problems)
  })

  it('names the sign slip on every row with a sign, and anything × 0 kept', () => {
    const problems: string[] = []
    for (const s of stages(2)) {
      for (const b of s.blocks!) {
        if (b.kind !== 'pattern') continue
        b.rows.forEach((r, i) => {
          if (r.value === 0) {
            if (!r.wrong.some(w => w.value !== 0 && /as if × 0 changed nothing/.test(w.why) && !w.why.includes(` is 0`))) problems.push(`${r.line}: × 0 kept not named`)
            return
          }
          // Positive times positive has no sign to drop.
          if (!r.line.includes('(')) return
          const flipped = rowResponse(b, i, String(-r.answer))
          if (!('right' in flipped) || flipped.right || flipped.misconception !== 'sign_error') problems.push(`${r.line}: ${-r.answer} not named`)
          const right = rowResponse(b, i, String(r.answer))
          if (!('right' in right) || !right.right) problems.push(`${r.line}: ${r.answer} marked wrong`)
        })
      }
    }
    expectNone(problems)
  })

  it('states the rule as negative times negative, and points it at the second table', () => {
    for (const [k, s] of stages(2).entries()) {
      const x = S3[k][1]
      const c = s.conclude!
      expect(c.sentence[1]).toBe(' squared. A negative number times a negative number is ')
      expect(c.slots[1].options[c.slots[1].correct]).toBe('positive')
      expect(c.slots[1].diagnosis[1]).toContain(`(${fmt(x)}) × (${fmt(x)}) to ${x * x}`)
      expect(c.slots[0].diagnosis[1]).not.toMatch(/machine/)
      // The working before the tables does not state the rule they are there to find.
      expect(s.predict!.explain.join(' ')).not.toMatch(/negative times a negative|a plus|positive/)
    }
  })
})

describe('section 4: formulas', () => {
  it('puts "Work out a." on its own line', () => {
    for (const s of stages(3)) expect(s.ask).toMatch(/ m\/s\.\nWork out a\.$/)
  })

  it('answers any other a by checking it in the formula, with the number that comes out', () => {
    for (const [k, s] of stages(3).entries()) {
      const [v, u, t] = S4[k]
      const part = partOf(s)
      expect(part.other('1')).toBe(`1 isn't it. Check it in the formula: with a = 1, u + at is ${u} + 1 × ${t} = ${u + t}, not ${v}.`)
      expect(part.other('−2')).toContain(`= ${fmt(u - 2 * t)}, not ${v}.`)
    }
  })

  it('names six different wrong values for a, none of them the answer or a given', () => {
    const problems: string[] = []
    for (const [v, u, t] of S4) {
      const a = (v - u) / t
      if (!Number.isInteger(a)) problems.push(`${[v, u, t]}: a = ${a} is not whole`)
      if (u + a * t !== v) problems.push(`${[v, u, t]}: a does not give v`)
      trapsDistinct(`${[v, u, t]}`, a, Object.values(formulaTraps(v, u, t)), [v, u, t], problems)
    }
    expectNone(problems)
  })

  it('answers each trap as itself, opening with its own value', () => {
    const problems: string[] = []
    for (const s of stages(3)) trapsAnswerAsThemselves(s, problems)
    expectNone(problems)
  })

  it('gives Jo a slip that changes her answer, in the line with the numbers in', () => {
    const problems: string[] = []
    for (const [k, s] of stages(3).entries()) {
      const [u, a, t] = JO[k]
      if (u === a) problems.push(`${JO[k]}: swapping u and a changes nothing`)
      const jo = s.blocks!.find(b => b.kind === 'mistake')
      if (jo?.kind !== 'mistake') throw new Error('expected Jo')
      const rhs = jo.lines.map(l => value(l.line.split('=').pop()!))
      // Her slip is the line with the numbers in: a + u × t, not u + a × t.
      if (rhs[1] !== a + u * t || rhs[1] === u + a * t) problems.push(`${JO[k]}: Jo's line 2 is ${jo.lines[1].line}`)
      // Every line after it follows from the one before.
      if (rhs[2] !== rhs[1] || rhs[3] !== rhs[1]) problems.push(`${JO[k]}: Jo's later lines do not follow`)
      if (!jo.fix.join(' ').includes(`= ${u + a * t}`)) problems.push(`${JO[k]}: the fix does not reach ${u + a * t}`)
    }
    expectNone(problems)
  })
})

describe('the checks', () => {
  it('puts a check on every section, and maps the bank\'s other questions on the skill', () => {
    const built = inv.build(allDraws(inv.parameters)[0])
    built.forEach((s, i) => expect(s.check?.length ?? 0, `section ${i + 1}`).toBeGreaterThan(0))
    expect(inv.questionSections).toEqual({
      '54a0901b-a61f-40bb-a4a8-b03869a56155': 3,
      '0f10dbc9-68d5-4dd6-ad64-eed2a1218ca5': 4,
    })
    expect(inv.underConstruction).toBeUndefined()
  })
})

describe('the tables', () => {
  it('print a header with algebra in it as written, since 5a − 2b in capitals is another expression', () => {
    const problems: string[] = []
    for (const p of allDraws(inv.parameters)) {
      inv.build(p).forEach((s, i) => {
        if (!s.observe) return
        const algebra = s.observe.headers.some(h => /(^|[\d\s(])[a-z](²|\b)/.test(h) && !/^[a-z]{2,}/.test(h))
        if (algebra && !s.observe.asWritten) problems.push(`section ${i + 1}: ${s.observe.headers.join(' | ')}`)
      })
    }
    expectNone(problems)
  })
})
