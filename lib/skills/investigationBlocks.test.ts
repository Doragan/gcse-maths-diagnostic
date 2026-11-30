import { describe, it, expect } from 'vitest'
import {
  allDraws, resolveAt, lineOptions, typedResponse, blockDone, stepNumbers, stageComplete, makeColumn, tableCellResponse,
} from './investigation'
import { investigations } from '../../data/investigations'
import { misconceptions } from '../../data/misconceptions'
import type { Block, BlockChoice, SolveStep, Stage } from '../../data/investigations/types'

// ─────────────────────────────────────────────────────────────────────────────
// The rules every block keeps, whichever investigation it is in — the same
// kind of rules investigation.test.ts holds a prediction and a rule to.
// ─────────────────────────────────────────────────────────────────────────────

const every = () => Object.values(investigations)
const known = new Set(misconceptions.map(m => m.id))

/** Every section of every draw, with where it is. */
function* sections(): Generator<{ where: string; stage: Stage }> {
  for (const inv of every()) {
    for (const p of allDraws(inv.parameters)) {
      for (const [i, stage] of inv.build(p).entries()) {
        yield { where: `${inv.skillId} section ${i + 1} ${JSON.stringify(p)}`, stage }
      }
    }
  }
}

function checkChoice(c: BlockChoice, where: string, problems: string[]) {
  if (new Set(c.options).size !== c.options.length) problems.push(`${where}: two options read the same`)
  if (c.correct < 0 || c.correct >= c.options.length) problems.push(`${where}: no right option`)
  if (c.wrong.length !== c.options.length) problems.push(`${where}: ${c.wrong.length} responses, ${c.options.length} options`)
  if (c.misconception.length !== c.options.length) problems.push(`${where}: misconceptions do not line up`)
  c.options.forEach((_, k) => {
    if (k === c.correct) {
      if (c.wrong[k] !== '') problems.push(`${where}: the right option has a wrong response`)
      if (c.misconception[k] !== '') problems.push(`${where}: the right option is tagged`)
    } else if ((c.wrong[k] ?? '').trim().length < 10) {
      problems.push(`${where}: option ${k} has no response`)
    }
    const tag = c.misconception[k]
    if (tag && !known.has(tag)) problems.push(`${where}: unknown misconception "${tag}"`)
  })
}

function checkStep(s: SolveStep, where: string, problems: string[]) {
  if (!s.move.trim() || !s.line.trim()) problems.push(`${where}: a line or move is empty`)
  const ask = s.ask
  if (ask?.kind === 'choose') {
    const lines = [s.line, ...ask.wrong.map(w => w.line)]
    if (ask.wrong.length === 0) problems.push(`${where}: a choice with nothing to choose between`)
    if (new Set(lines).size !== lines.length) problems.push(`${where}: two lines offered read the same: ${lines.join(' | ')}`)
    for (const w of ask.wrong) {
      if (w.why.trim().length < 10) problems.push(`${where}: "${w.line}" has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
    }
  }
  if (ask?.kind === 'type') {
    // The box sits where the number goes, so the line has to read the same.
    if (`${ask.before}${ask.answer}${ask.after}` !== s.line) {
      problems.push(`${where}: "${ask.before}[${ask.answer}]${ask.after}" is not "${s.line}"`)
    }
    // A number a student can type exactly: no recurring decimals.
    if (Math.abs(ask.answer * 100 - Math.round(ask.answer * 100)) > 1e-9) {
      problems.push(`${where}: ${ask.answer} cannot be typed exactly`)
    }
    const values = (ask.wrong ?? []).map(w => w.value)
    if (values.includes(ask.answer)) problems.push(`${where}: a named wrong number is the answer`)
    if (new Set(values).size !== values.length) problems.push(`${where}: a wrong number named twice`)
    for (const w of ask.wrong ?? []) {
      if (w.why.trim().length < 10) problems.push(`${where}: ${w.value} has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
    }
  }
}

function checkTable(b: Extract<Block, { kind: 'ratioTable' }>, where: string, problems: string[]) {
  if (b.rows.length < 2 || b.rows.length !== b.start.length) problems.push(`${where}: rows and the given column do not line up`)
  const [first] = b.start
  if (!Number.isInteger(first) || first < 2) problems.push(`${where}: the given column must start at a whole number from 2`)
  if (!Number.isInteger(b.target) || b.target === first || b.target > b.max) problems.push(`${where}: target ${b.target}`)
  // Every cell is the first row times one of it, so a value per one that stops
  // keeps every column the student can build stopping too.
  b.start.forEach((v, r) => {
    if (Math.abs((v / first) * 100 - Math.round((v / first) * 100)) > 1e-9) problems.push(`${where}: one ${b.rows[0].name}'s ${b.rows[r].name} does not stop`)
  })
  // Reachable: through one, then up to the target.
  const one = makeColumn(b, [b.start], { from: 0, op: '÷', by: first })
  const there = 'values' in one ? makeColumn(b, [b.start, one.values], { from: 1, op: '×', by: b.target }) : one
  if (!('values' in there)) problems.push(`${where}: the target cannot be reached through one`)
  else if (there.values.some((v, r) => Math.abs(v - (b.start[r] * b.target) / first) > 1e-9)) problems.push(`${where}: the target column is wrong`)
  if (b.after.length === 0) problems.push(`${where}: no other routes shown`)
}

function checkBlock(b: Block, where: string, problems: string[]) {
  if (!b.label.trim() || !b.intro.trim()) problems.push(`${where}: no label or intro`)
  if (b.kind !== 'ratioTable' && !b.start.trim()) problems.push(`${where}: nothing to start from`)
  if (b.kind === 'ratioTable') checkTable(b, where, problems)
  if (b.kind === 'solve') {
    if (b.steps.length === 0) problems.push(`${where}: a solution with no lines`)
    b.steps.forEach((s, k) => checkStep(s, `${where} step ${k + 1}`, problems))
  }
  if (b.kind === 'mistake') {
    if (b.wrongAt < 0 || b.wrongAt >= b.lines.length) problems.push(`${where}: the slip is not one of the lines`)
    if (b.notHere.length !== b.lines.length) problems.push(`${where}: notHere does not line up with the lines`)
    b.notHere.forEach((t, k) => {
      if (k === b.wrongAt ? t !== '' : t.trim().length < 10) problems.push(`${where}: line ${k + 1}'s response`)
    })
    checkChoice(b.reason, `${where} reason`, problems)
    if (b.fix.length === 0) problems.push(`${where}: the slip is never put right`)
  }
  if (b.kind === 'compare') {
    if (b.methods.length < 2) problems.push(`${where}: nothing to compare`)
    for (const m of b.methods) if (m.lines.length === 0) problems.push(`${where}: ${m.name} has no lines`)
    checkChoice(b.question, `${where} question`, problems)
    if (b.explain.length === 0) problems.push(`${where}: no explanation`)
  }
}

describe('a section made of blocks', () => {
  it('opens with something to do: a prediction, or a block', () => {
    const problems: string[] = []
    for (const { where, stage } of sections()) {
      if (!stage.predict && !stage.blocks?.length) problems.push(`${where} opens with nothing`)
      // With no rule, the blocks are what finish it — so there must be some.
      if (!stage.conclude && !stage.blocks?.length) problems.push(`${where} can never be finished`)
    }
    expect(problems).toEqual([])
  })

  it('keeps every block to the rules on every draw', () => {
    const problems: string[] = []
    for (const { where, stage } of sections()) {
      stage.blocks?.forEach((b, k) => checkBlock(b, `${where} block ${k + 1}`, problems))
    }
    expect(problems.slice(0, 40)).toEqual([])
  })

  it('never opens a response with the words the page puts in front of it', () => {
    // A wrong move is shown after "Not quite."; a line someone picks wrongly
    // as the slip is shown the same way.
    const problems: string[] = []
    for (const { where, stage } of sections()) {
      for (const b of stage.blocks ?? []) {
        const said = b.kind === 'solve'
          ? b.steps.flatMap(s => (s.ask?.kind === 'choose' ? s.ask.wrong.map(w => w.why)
            : s.ask?.kind === 'type' ? (s.ask.wrong ?? []).map(w => w.why) : []))
          : b.kind === 'mistake' ? [...b.notHere, ...b.reason.wrong]
            : b.kind === 'compare' ? b.question.wrong : []
        for (const t of said) if (/^(not quite|no\b|look\b|wrong)/i.test(t)) problems.push(`${where}: "${t}"`)
      }
    }
    expect(problems.slice(0, 40)).toEqual([])
  })

  it('numbers each block as a step of its own, after the prediction and before the rule', () => {
    const stage: Stage = {
      title: 't', ask: 'a',
      blocks: [
        { kind: 'solve', label: 'Worked example', intro: 'i', start: '2x = 4', steps: [{ move: 'Halve', line: 'x = 2' }] },
        { kind: 'solve', label: 'Your turn', intro: 'i', start: '3x = 6', steps: [{ move: 'Divide by 3', line: 'x = 2' }] },
      ],
      conclude: { sentence: ['a ', '.'], slots: [{ options: ['b', 'c'], correct: 0, diagnosis: ['', 'd'], misconception: ['', ''] }], because: 'e' },
      check: [{ questionId: 'q', because: 'f' }],
    }
    expect(stepNumbers(stage)).toEqual({ predict: 0, draw: 0, blocks: [1, 2], rule: 3, check: 4 })
    const ruleless = { ...stage, conclude: undefined }
    expect(stepNumbers(ruleless)).toEqual({ predict: 0, draw: 0, blocks: [1, 2], rule: 0, check: 3 })
  })
})

describe('what a block counts as done', () => {
  const solve: Block = {
    kind: 'solve', label: 'l', intro: 'i', start: '2x + 1 = 7',
    steps: [{ move: 'Subtract 1', line: '2x = 6' }, { move: 'Halve', line: 'x = 3' }],
  }
  const blank = { at: 0, found: false, reasoned: false, answered: false }

  it('finishes a solution once every line is in', () => {
    expect(blockDone(solve, { ...blank, at: 1 })).toBe(false)
    expect(blockDone(solve, { ...blank, at: 2 })).toBe(true)
  })

  it('finishes a mistake only when the slip is found AND said why', () => {
    const m = { kind: 'mistake', label: 'l', intro: 'i', start: 's', lines: [], wrongAt: 0, notHere: [], fix: [],
      reason: { prompt: 'p', options: [], correct: 0, wrong: [], misconception: [] } } as Block
    expect(blockDone(m, { ...blank, found: true })).toBe(false)
    expect(blockDone(m, { ...blank, found: true, reasoned: true })).toBe(true)
  })

  it('finishes a comparison on an answer, right or wrong', () => {
    const c = { kind: 'compare', label: 'l', intro: 'i', start: 's', methods: [], explain: [],
      question: { prompt: 'p', options: [], correct: 0, wrong: [], misconception: [] } } as Block
    expect(blockDone(c, blank)).toBe(false)
    expect(blockDone(c, { ...blank, answered: true })).toBe(true)
  })

  it('still asks for the checks on a section with no rule', () => {
    const stage: Stage = { title: 't', ask: 'a', blocks: [solve], check: [{ questionId: 'q', because: 'b' }] }
    expect(stageComplete(stage, true, {})).toBe(false)
    expect(stageComplete(stage, true, { 0: true })).toBe(true)
  })
})

describe('a choose step and a typed one', () => {
  const step: SolveStep = {
    move: 'Subtract 5 from both sides',
    line: '3x = 15',
    ask: {
      kind: 'choose',
      wrong: [
        { line: '3x = 25', why: 'That adds 5.', misconception: 'sign_error' },
        { line: 'x + 5 = {20/3}', why: 'That divides only the 3x.', misconception: '' },
      ],
    },
  }

  it('offers the right line once, among the wrong ones, in the same order every time', () => {
    const a = lineOptions(step, 'seed')
    expect(a.filter(o => o.right).map(o => o.line)).toEqual(['3x = 15'])
    expect(a.map(o => o.line).sort()).toEqual(['3x = 15', '3x = 25', 'x + 5 = {20/3}'])
    expect(lineOptions(step, 'seed')).toEqual(a)
  })

  it('does not always put the right line first', () => {
    const firsts = Array.from({ length: 60 }, (_, k) => lineOptions(step, `s${k}`)[0].right)
    expect(firsts.filter(Boolean).length).toBeLessThan(40)
  })

  it('answers a typed number: right, a named slip, or the move', () => {
    const typed: SolveStep = {
      move: 'Divide both sides by 3', line: 'x = 5',
      ask: { kind: 'type', before: 'x = ', answer: 5, after: '', wrong: [{ value: 12, why: 'That takes 3 away.', misconception: '' }] },
    }
    expect(typedResponse(typed, 5).right).toBe(true)
    expect(typedResponse(typed, 12)).toEqual({ right: false, why: 'That takes 3 away.', misconception: '' })
    expect(typedResponse(typed, 7).why).toBe('Divide both sides by 3, then work out the new number.')
  })
})

describe('a ratio table the student builds', () => {
  const table: Extract<Block, { kind: 'ratioTable' }> = {
    kind: 'ratioTable', label: 'l', intro: 'i',
    rows: [{ name: 'people', unit: '' }, { name: 'flour', unit: 'g' }, { name: 'eggs', unit: '' }],
    start: [4, 300, 2], target: 10, max: 30, after: ['a'],
  }
  const cols = [[4, 300, 2]]

  it('makes a column by ×, ÷ or + and computes every row', () => {
    expect(makeColumn(table, cols, { from: 0, op: '÷', by: 2 })).toEqual({ values: [2, 150, 1], how: '÷ 2' })
    expect(makeColumn(table, cols, { from: 0, op: '×', by: 3 })).toEqual({ values: [12, 900, 6], how: '× 3' })
    expect(makeColumn(table, [...cols, [2, 150, 1]], { from: 0, op: '+', by: 1 }))
      .toEqual({ values: [6, 450, 3], how: '4 people + 2 people' })
  })

  it('takes any number that keeps the people whole: × 1.5 straight there (review, 2026-11-30)', () => {
    expect(makeColumn(table, cols, { from: 0, op: '×', by: 1.5 })).toEqual({ values: [6, 450, 3], how: '× 1.5' })
    expect(makeColumn(table, cols, { from: 0, op: '÷', by: 0.5 })).toEqual({ values: [8, 600, 4], how: '÷ 0.5' })
    expect(makeColumn(table, cols, { from: 0, op: '×', by: 1.25 })).toEqual({ values: [5, 375, 2.5], how: '× 1.25' })
    const part = makeColumn(table, cols, { from: 0, op: '×', by: 1.3 })
    expect(part).toHaveProperty('refused')
    expect((part as { refused: string }).refused).toMatch(/whole number of people/)
    // And says how to get there, not only why not.
    expect((part as { refused: string }).refused).toMatch(/Try dividing first, to a number of people that goes into 10\.$/)
    const toTwelve = { ...table, target: 12 }
    expect((makeColumn(toTwelve, cols, { from: 0, op: '×', by: 2.9 }) as { refused: string }).refused)
      .toMatch(/12 ÷ 4 tells you what to multiply by\.$/)
    expect(makeColumn(table, cols, { from: 0, op: '×', by: 0 })).toHaveProperty('refused')
  })

  it('refuses a split into part-people, a column past the limit, a repeat and a × 1', () => {
    expect(makeColumn(table, cols, { from: 0, op: '÷', by: 3 })).toHaveProperty('refused')
    expect(makeColumn(table, cols, { from: 0, op: '×', by: 8 })).toHaveProperty('refused')
    expect(makeColumn(table, [...cols, [2, 150, 1]], { from: 0, op: '÷', by: 2 })).toHaveProperty('refused')
    expect(makeColumn(table, cols, { from: 0, op: '×', by: 1 })).toHaveProperty('refused')
  })

  it('marks a typed cell, and names adding the change in people as Sam\'s mistake', () => {
    const move = { from: 0, op: '+' as const, by: 0 }
    const made = [8, 600, 4]
    expect(tableCellResponse(table, cols, move, made, 1, 600).right).toBe(true)
    const added = tableCellResponse(table, cols, move, made, 2, 6)
    expect(added.right).toBe(false)
    expect(added.misconception).toBe('added_instead_of_operating')
    expect(added.why).toMatch(/^6 adds 4, the change in people/)
    expect(tableCellResponse(table, cols, move, made, 2, 5).why).toBe('Do to the eggs what you did to the people: 2 + 2.')
  })
})

describe('shuffling a block', () => {
  it('moves every response and tag with the option it belongs to', () => {
    const problems: string[] = []
    for (const inv of every()) {
      for (const p of allDraws(inv.parameters)) {
        const authored = inv.build(p)
        resolveAt(inv, p).stages.forEach((stage, i) => {
          stage.blocks?.forEach((b, k) => {
            const a = authored[i].blocks![k]
            const pairs: [BlockChoice, BlockChoice][] = b.kind === 'mistake' && a.kind === 'mistake'
              ? [[b.reason, a.reason]]
              : b.kind === 'compare' && a.kind === 'compare' ? [[b.question, a.question]] : []
            for (const [got, was] of pairs) {
              if (got.options[got.correct] !== was.options[was.correct]) problems.push(`${inv.skillId} ${i + 1}.${k + 1}: answer moved`)
              got.options.forEach((opt, j) => {
                const o = was.options.indexOf(opt)
                if (got.wrong[j] !== was.wrong[o] || got.misconception[j] !== was.misconception[o]) {
                  problems.push(`${inv.skillId} ${i + 1}.${k + 1}: "${opt}" lost its response`)
                }
              })
            }
          })
        })
      }
    }
    expect(problems.slice(0, 40)).toEqual([])
  })
})
