import { describe, it, expect } from 'vitest'
import {
  allDraws, resolveAt, lineOptions, typedResponse, blockDone, stepNumbers, stageComplete, readNumber, tableTargetResponse, tableMultiplierResponse, tableCellResponse,
  tableOwnTargetResponse, multiplierText, tableBackMultiplierResponse, tableBackPeopleResponse, sectionShows,
} from './investigation'
import { repeatsNumbers } from './checkValues'
import { investigations } from '../../data/investigations'
import { checkBlock } from './blockRules'
import { fmt } from './investigationFigures'
import type { Block, BlockChoice, SolveStep, Stage } from '../../data/investigations/types'

// ─────────────────────────────────────────────────────────────────────────────
// The rules every block keeps, whichever investigation it is in — the same
// kind of rules investigation.test.ts holds a prediction and a rule to.
// ─────────────────────────────────────────────────────────────────────────────

const every = () => Object.values(investigations)
const expectNone = (problems: string[]) => expect(problems.slice(0, 20)).toEqual([])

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

  it('offers Yes then No, whichever is right, for a yes-or-no question', () => {
    const asked = (yesNo: 'Yes' | 'No'): SolveStep => ({
      move: 'Because', line: `the sum: ${yesNo}`,
      ask: { kind: 'choose', prompt: 'Can you?', yesNo, wrong: [{ line: 'the other', why: 'Look at the sizes.', misconception: '' }] },
    })
    for (let k = 0; k < 20; k++) {
      expect(lineOptions(asked('Yes'), `s${k}`).map(o => [o.label, o.right])).toEqual([['Yes', true], ['No', false]])
      expect(lineOptions(asked('No'), `s${k}`).map(o => [o.label, o.right])).toEqual([['Yes', false], ['No', true]])
    }
    expect(lineOptions(step, 'seed').every(o => o.label === undefined)).toBe(true)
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

  it('says the nudge, not the move, to an unnamed number where the move holds the answer', () => {
    const typed: SolveStep = {
      move: '4 × 4 × 4 = 64', line: '= 4',
      ask: { kind: 'type', before: '= ', answer: 4, after: '', nudge: 'Which number, three times over, multiplies to make 64?' },
    }
    expect(typedResponse(typed, 5).why).toBe('Which number, three times over, multiplies to make 64?')
    expect(typedResponse(typed, 4).right).toBe(true)
  })
})

describe('what a section shows, for its check to keep off (review, 2026-12-24)', () => {
  const stageOf = (id: string, n: number) => {
    const inv = investigations[id as keyof typeof investigations]
    return inv.build(allDraws(inv.parameters)[0])[n - 1]
  }

  it('holds the card above the check: ratio section 3 works "2/5 of a class … 2 : 3"', () => {
    const shown = sectionShows(stageOf('ratio', 3), [])
    expect(shown.some(t => repeatsNumbers('2/5 of the counters are red. Write down the ratio of red to blue.', t))).toBe(true)
    expect(shown.some(t => repeatsNumbers('4/7 of the counters are red. Write down the ratio of red to blue.', t))).toBe(false)
  })

  it('holds each row of the student\'s own table, and each worked block', () => {
    const ip = stageOf('inverse_proportion', 2)
    const tried = ip.control!.suggest!.slice(0, 1) as number[]
    const rows = sectionShows(ip, tried)
    const row = ip.control!.row!(tried[0]).join(' ')
    expect(rows).toContain(row)
    expect(sectionShows(ip, [])).not.toContain(row)
    // Jo's slip and its fix, in indices section 5.
    const jo = sectionShows(stageOf('indices', 5), [])
    expect(jo.some(t => /√/.test(t) && repeatsNumbers('Work out √(10² − 8²)', t))).toBe(true)
  })
})

/** A number on its own in a text: not part of a longer one, and not the size of a negative. */
const mentions = (text: string, v: number) =>
  new RegExp(`(?<![\\d.−-])${fmt(v).replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(text)

describe('a typed step never gives the answer away (review, 2026-12-24)', () => {
  // Ported from the worked examples' own test. An unnamed wrong number got the
  // move back, and some moves hold the answer: ∛64 typed as 5 was told
  // "4 × 4 × 4 = 64" (indices, 3,072 of 10,240 step draws; fractional indices,
  // 768 of 1,280). Every typed step of every lesson, on every draw.
  //
  // An answer already on screen at that step (the question, the lines above,
  // the box's own line) is not given away by saying it: x = 4 after 4x = 16,
  // or 1⁶ = 1 × 1 × … × 1. Another draw of the same step still catches a move
  // that states its answer.
  it('says the answer in no named response, and not in what any other number is told', () => {
    const problems: string[] = []
    let read = 0
    for (const { where, stage } of sections()) {
      for (const b of stage.blocks ?? []) {
        if (b.kind !== 'solve') continue
        b.steps.forEach((s, k) => {
          if (s.ask?.kind !== 'type' || s.ask.expression || s.ask.clock || s.ask.standardForm || s.ask.fraction) return
          const answer = s.ask.answer
          const onScreen = [b.start, ...b.steps.slice(0, k).map(x => x.line), s.ask.before].join(' ')
          if (mentions(onScreen, answer)) return
          read++
          for (const w of s.ask.wrong ?? []) if (mentions(w.why, answer)) problems.push(`${where} "${b.label}": "${w.why}"`)
          const other = typedResponse(s, answer + 1000).why
          if (mentions(other, answer)) problems.push(`${where} "${b.label}": "${other}"`)
        })
      }
    }
    expect(read).toBeGreaterThan(1000)
    expectNone(problems)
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
