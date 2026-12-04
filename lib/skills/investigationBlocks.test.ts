import { describe, it, expect } from 'vitest'
import {
  allDraws, resolveAt, lineOptions, typedResponse, blockDone, stepNumbers, stageComplete, readNumber, tableTargetResponse, tableMultiplierResponse, tableCellResponse,
  tableOwnTargetResponse, multiplierText, tableBackMultiplierResponse, tableBackPeopleResponse,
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
  if (!Number.isInteger(b.target) || b.target === first) problems.push(`${where}: target ${b.target}`)
  // The multiplier is typed, so it has to stop; and so does every amount it makes.
  const k = b.target / first
  if (Math.abs(k * 100 - Math.round(k * 100)) > 1e-9) problems.push(`${where}: the multiplier ${k} does not stop`)
  b.start.forEach((v, r) => {
    const made = v * k
    if (Math.abs(made * 100 - Math.round(made * 100)) > 1e-9) problems.push(`${where}: the new ${b.rows[r].name} ${made} does not stop`)
  })
  if (b.after.length === 0) problems.push(`${where}: nothing shown after`)
}

/**
 * A ladder climbs from its first row, one power at a time, then carries on
 * down from just below it without a gap — each row is the one above ÷ the base.
 */
function checkLadder(b: Extract<Block, { kind: 'ladder' }>, where: string, problems: string[]) {
  if (!Number.isInteger(b.base) || b.base < 2) problems.push(`${where}: base ${b.base}`)
  if (b.up.length < 2) problems.push(`${where}: fewer than two rows going up, so no rule to find`)
  if (b.up.some((n, j) => !Number.isInteger(n) || n < 2 || (j > 0 && n !== b.up[j - 1] + 1))) {
    problems.push(`${where}: up rows ${b.up.join(', ')}`)
  }
  if (b.down.length === 0 || b.down[0] !== b.up[0] - 1) problems.push(`${where}: the down rows do not start just below the first`)
  if (b.down.some((n, j) => j > 0 && n !== b.down[j - 1] - 1)) problems.push(`${where}: down rows ${b.down.join(', ')}`)
  // Going down is what carries the ladder past b¹, so it is always asked.
  if (b.rules && (!b.rules.includes('down') || new Set(b.rules).size !== b.rules.length)) problems.push(`${where}: rules ${b.rules.join(', ')}`)
}

function checkBlock(b: Block, where: string, problems: string[]) {
  if (!b.label.trim() || !b.intro.trim()) problems.push(`${where}: no label or intro`)
  if (b.kind !== 'ratioTable' && b.kind !== 'ladder' && b.kind !== 'split' && !b.start.trim()) problems.push(`${where}: nothing to start from`)
  if (b.kind === 'ratioTable') checkTable(b, where, problems)
  if (b.kind === 'ladder') checkLadder(b, where, problems)
  if (b.kind === 'split') {
    // Every step a whole number, so the rows in between can be typed exactly.
    const r = Math.round(b.base ** (1 / b.parts))
    if (r < 2 || r ** b.parts !== b.base) problems.push(`${where}: ${b.base} is not a whole number to the power ${b.parts}`)
    if (!b.after.trim()) problems.push(`${where}: nothing said after`)
  }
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
  it('opens with something to do: a prediction, a block, or bars to build', () => {
    const problems: string[] = []
    for (const { where, stage } of sections()) {
      if (!stage.predict && !stage.blocks?.length && !stage.build?.yours) problems.push(`${where} opens with nothing`)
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
    expect(stepNumbers(stage)).toEqual({ yours: 0, predict: 0, draw: 0, blocks: [1, 2], rule: 3, check: 4 })
    const ruleless = { ...stage, conclude: undefined }
    expect(stepNumbers(ruleless)).toEqual({ yours: 0, predict: 0, draw: 0, blocks: [1, 2], rule: 0, check: 3 })
  })
})

describe('a picture built up before the question (review, 2026-12-01)', () => {
  it('draws every step, on axes, with a caption each', () => {
    const problems: string[] = []
    for (const { where, stage } of sections()) {
      if (!stage.build) continue
      if (!stage.axes) problems.push(`${where}: a build-up with no axes`)
      if (stage.build.steps.length < 2) problems.push(`${where}: a build-up of one step`)
      stage.build.steps.forEach((caption, k) => {
        if (!caption.trim()) problems.push(`${where}: step ${k + 1} has no caption`)
        if (!/<rect|<line/.test(stage.build!.render(k).background)) problems.push(`${where}: step ${k + 1} draws nothing`)
      })
    }
    expect(problems.slice(0, 20)).toEqual([])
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

describe('a ratio table: people, then the multiplier, then the amounts (review, 2026-11-30)', () => {
  const table: Extract<Block, { kind: 'ratioTable' }> = {
    kind: 'ratioTable', label: 'l', intro: 'i',
    rows: [{ name: 'people', unit: '' }, { name: 'flour', unit: 'g' }, { name: 'eggs', unit: '' }],
    start: [8, 400, 2], target: 12, after: ['a'],
  }

  it('reads a number typed as a decimal or as a division', () => {
    expect(readNumber('1.5')).toBe(1.5)
    expect(readNumber('12 ÷ 8')).toBe(1.5)
    expect(readNumber('12/8')).toBe(1.5)
    expect(readNumber(' 3 / 2 ')).toBe(1.5)
    expect(readNumber('−2')).toBe(-2)
    expect(readNumber('')).toBeNull()
    expect(readNumber('12 ÷ 0')).toBeNull()
    expect(readNumber('twelve')).toBeNull()
  })

  it('asks for the number in the question first, and names the recipe\'s own number', () => {
    expect(tableTargetResponse(table, 12).right).toBe(true)
    expect(tableTargetResponse(table, 8).why).toMatch(/^8 people is the recipe you have/)
    expect(tableTargetResponse(table, 4).right).toBe(false)
  })

  it('takes the multiplier as new ÷ old, and names the wrong way round and the difference', () => {
    expect(tableMultiplierResponse(table, 1.5).right).toBe(true)
    const wrongWay = tableMultiplierResponse(table, 8 / 12)
    expect(wrongWay.misconception).toBe('divided_the_wrong_way_round')
    const gap = tableMultiplierResponse(table, 4)
    expect(gap.misconception).toBe('added_instead_of_operating')
    expect(gap.why).toMatch(/^4 is how many MORE people/)
    expect(tableMultiplierResponse(table, 2).why).toBe('8 × 2 is 16, not 12. What do you multiply 8 by to get 12?')
  })

  it('lets the student choose their own column: a whole number not already in the table', () => {
    const own = { ...table, own: { max: 30 } }
    expect(tableOwnTargetResponse(own, 4).right).toBe(true)
    expect(tableOwnTargetResponse(own, 8).why).toMatch(/already/)
    expect(tableOwnTargetResponse(own, 12).why).toMatch(/already/)
    expect(tableOwnTargetResponse(own, 31).why).toBe('Choose a whole number of people from 1 to 30.')
    expect(tableOwnTargetResponse(own, 2.5).right).toBe(false)
    // Its multiplier and amounts, for the number chosen.
    expect(tableMultiplierResponse(own, 0.5, 4).right).toBe(true)
    expect(tableCellResponse(own, 1, 200, 4).right).toBe(true)
  })

  it('works backwards from an amount: the multiplier, then the people (review, 2026-12-01)', () => {
    const back = { ...table, back: { row: 1, amount: 600 } }
    expect(tableBackMultiplierResponse(back, 1.5).right).toBe(true)
    expect(tableBackMultiplierResponse(back, readNumber('600 ÷ 400')!).right).toBe(true)
    expect(tableBackMultiplierResponse(back, 400 / 600).misconception).toBe('divided_the_wrong_way_round')
    const more = tableBackMultiplierResponse(back, 200)
    expect(more.misconception).toBe('added_instead_of_operating')
    expect(more.why).toMatch(/^200 g is how much MORE flour/)
    expect(tableBackPeopleResponse(back, 12).right).toBe(true)
    const stopped = tableBackPeopleResponse(back, 1.5)
    expect(stopped.misconception).toBe('stopped_at_an_intermediate')
    expect(stopped.why).toMatch(/^1\.5 is the multiplier/)
    expect(tableBackPeopleResponse(back, 8 / 1.5).misconception).toBe('divided_the_wrong_way_round')
    expect(tableBackPeopleResponse(back, 10).why).toBe('The people are multiplied by the same number as the flour: 8 × 1.5.')
  })

  it('asks for a multiplier that does not stop as a division, not a rounded decimal', () => {
    const six = { ...table, start: [6, 360, 3], target: 12 }
    const rounded = tableMultiplierResponse(six, 0.67, 4)
    expect(rounded.right).toBe(false)
    expect(rounded.why).toBe('0.67 is 4 ÷ 6 rounded, and it does not stop. Type it as a division, 4 ÷ 6, so the amounts come out exact.')
    expect(tableMultiplierResponse(six, readNumber('4 ÷ 6')!, 4).right).toBe(true)
    expect(tableCellResponse(six, 1, 241.2, 4).why).toBe('Multiply the flour by the same number as the people: 360 × 4 ÷ 6.')
    expect(multiplierText(4, 6)).toBe('4 ÷ 6')
    expect(multiplierText(12, 8)).toBe('1.5')
  })

  it('marks each amount, and names Sam\'s way and the multiplier used backwards', () => {
    expect(tableCellResponse(table, 1, 600).right).toBe(true)
    const sam = tableCellResponse(table, 2, 6)
    expect(sam.misconception).toBe('added_instead_of_operating')
    expect(sam.why).toMatch(/^6 adds 4, the change in people/)
    expect(tableCellResponse(table, 1, 400 / 1.5).misconception).toBe('divided_the_wrong_way_round')
    expect(tableCellResponse(table, 2, 5).why).toBe('Multiply the eggs by the same number as the people: 2 × 1.5.')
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
