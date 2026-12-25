import { describe, it, expect } from 'vitest'
import { workedExamples, hasWorkedExample, getWorkedExample } from '../../data/workedExamples'
import type { WorkedBlock } from '../../data/workedExamples'
import { hasInvestigation } from '../../data/investigations'
import { followOnFor } from './skillEntry'
import { skillsById } from './skillGraph'
import { allDraws, blockDone } from './investigation'
import {
  fadingProblems, openSteps, resolveWorkedExample, resolveWorkedExampleAt, shareAsked, unscaffolded,
} from './workedExample'
import { checkBlock } from './blockRules'
import { examplePath } from './slug'
import { workedExampleMetadata } from '../seo/pageMetadata'
import { hasRouteTitle, normalizePath, titleForPath } from '../pageTitles'

// ─────────────────────────────────────────────────────────────────────────────
// The worked-example stop (docs/audit/35, §4): the rules every one keeps,
// whichever skill it is for. The pilot's own numbers are held by
// fractionsOfAmountsWorkedExample.test.ts.
// ─────────────────────────────────────────────────────────────────────────────

const every = () => Object.values(workedExamples)

/** Every draw of every worked example, with where it is. */
function* draws(): Generator<{ where: string; blocks: readonly WorkedBlock[] }> {
  for (const we of every()) {
    for (const p of allDraws(we.parameters)) {
      yield { where: `${we.skillId} ${JSON.stringify(p)}`, blocks: we.build(p) }
    }
  }
}

const shown = (label: string): WorkedBlock => ({
  kind: 'solve', label, intro: 'i', start: 's',
  steps: [{ move: 'm', line: 'a' }, { move: 'm', line: 'b' }],
})
const faded = (label: string): WorkedBlock => ({
  kind: 'solve', label, intro: 'i', start: 's',
  steps: [{ move: 'm', line: 'a' }, { move: 'm', line: 'b', ask: { kind: 'type', before: 'b', answer: 1, after: '' } }],
})
const theirs = (label: string): WorkedBlock => ({
  kind: 'solve', label, intro: 'i', start: 's',
  steps: [
    { move: 'm', line: 'a1', ask: { kind: 'type', before: 'a', answer: 1, after: '' } },
    { move: 'm', line: 'b1', ask: { kind: 'type', before: 'b', answer: 1, after: '' } },
  ],
})
/** The question on its own: one answer to type, nothing else. */
const alone = (label: string): WorkedBlock => ({
  kind: 'solve', label, intro: 'i', start: 's',
  steps: [{ move: 'm', line: 'a1', ask: { kind: 'type', before: 'a', answer: 1, after: '' } }],
})
const slip: WorkedBlock = {
  kind: 'mistake', label: 'slip', intro: 'i', start: 's', lines: [{ move: 'm', line: 'a' }],
  wrongAt: 0, notHere: [''], reason: { prompt: 'p', options: ['a', 'b'], correct: 0, wrong: ['', 'no'], misconception: ['', ''] },
  fix: ['f'],
}

describe('the examples fade', () => {
  it('passes worked, faded, a slip, then the student\'s own', () => {
    expect(fadingProblems([shown('w'), faded('f'), slip, theirs('o'), alone('a')])).toEqual([])
  })

  it('needs a worked example first, with every line shown', () => {
    expect(fadingProblems([faded('f'), alone('o')])).toContain('the first step is not a worked example with every line shown')
    expect(fadingProblems([slip, shown('w'), faded('f'), alone('o')]))
      .toContain('the first step is not a worked example with every line shown')
  })

  it('needs the last step to be all the student\'s', () => {
    expect(fadingProblems([shown('w'), faded('f')])).toContain('the last step is not a solution that is all the student\'s')
  })

  it('ends on the question on its own: no line given, no choices, no picture (review, 2026-12-15)', () => {
    const help = 'the last step still has help: it should be the question on its own'
    expect(fadingProblems([shown('w'), faded('f'), theirs('o')])).toContain(help)
    const chosen: WorkedBlock = {
      kind: 'solve', label: 'c', intro: 'i', start: 's',
      steps: [{ move: 'm', line: 'a', ask: { kind: 'choose', wrong: [{ line: 'b', why: 'b is not it', misconception: '' }] } }],
    }
    expect(fadingProblems([shown('w'), faded('f'), chosen])).toContain(help)
    const pictured = { ...alone('p'), figure: () => ({ background: '', labels: [] }) } as unknown as WorkedBlock
    expect(fadingProblems([shown('w'), faded('f'), pictured])).toContain(help)
    expect(fadingProblems([shown('w'), faded('f'), alone('a')])).toEqual([])
    expect(unscaffolded(alone('a'))).toBe(true)
    expect(unscaffolded(theirs('o'))).toBe(false)
    expect(unscaffolded(slip)).toBe(false)
  })

  it('allows the question its own chart, and still no picture of the working (simple charts, 2026-12-23)', () => {
    const help = 'the last step still has help: it should be the question on its own'
    const grid = { background: '', labels: [] }
    const charted = { ...alone('c'), chart: grid } as unknown as WorkedBlock
    expect(unscaffolded(charted)).toBe(true)
    expect(fadingProblems([shown('w'), faded('f'), charted])).toEqual([])
    // A figure is help, whether or not there is a chart as well.
    const both = { ...alone('b'), chart: grid, figure: () => grid } as unknown as WorkedBlock
    expect(unscaffolded(both)).toBe(false)
    expect(fadingProblems([shown('w'), faded('f'), both])).toContain(help)
    // And a chart does not make up for the other kinds of help.
    expect(unscaffolded({ ...theirs('t'), chart: grid } as unknown as WorkedBlock)).toBe(false)
  })

  it('needs a faded example in between', () => {
    expect(fadingProblems([shown('w'), alone('o')]))
      .toContain('no faded example: none asks for some of the lines and shows the rest')
  })

  it('never asks for less than the solution before', () => {
    expect(fadingProblems([shown('w'), theirs('a'), faded('f'), alone('o')]))
      .toContain('"f" asks for less than "a" before it')
  })

  it('starts the fading again at a narrated worked example for a new idea (simplifying expressions, 2026-12-16)', () => {
    // Collect like terms, worked then faded; then multiplying, worked again.
    const narrated = { ...shown('n'), explained: true } as WorkedBlock
    expect(fadingProblems([shown('w'), faded('f'), narrated, slip, theirs('o'), alone('a')])).toEqual([])
    // An unnarrated worked example after a faded one is still a step back.
    expect(fadingProblems([shown('w'), faded('f'), shown('s'), theirs('o'), alone('a')]))
      .toContain('"s" asks for less than "f" before it')
    // And a narrated one that asks for lines is not a new worked example.
    const narratedFaded = { ...faded('nf'), explained: true } as WorkedBlock
    expect(fadingProblems([shown('w'), theirs('t'), narratedFaded, alone('a')]))
      .toContain('"nf" asks for less than "t" before it')
  })

  it('measures how much of a solution is the student\'s', () => {
    expect(shareAsked(shown('w'))).toBe(0)
    expect(shareAsked(faded('f'))).toBe(0.5)
    expect(shareAsked(theirs('o'))).toBe(1)
    expect(shareAsked(slip)).toBe(1)
  })

  it('holds every worked example to it, on every draw', () => {
    const problems: string[] = []
    for (const { where, blocks } of draws()) {
      for (const p of fadingProblems(blocks)) problems.push(`${where}: ${p}`)
    }
    expect(problems.slice(0, 20)).toEqual([])
  })
})

describe('every worked example', () => {
  it('is for a real skill, with no investigation to compete with unless the lesson hands on to it', () => {
    // A skill with an investigation opens with it (openingFor), so a worked
    // example for one is only reached if the lesson and the skill page link on
    // to it (followOnFor). On purpose for the skills named here, and no others.
    const both = ['standard_form']
    for (const we of every()) {
      expect(skillsById[we.skillId], we.skillId).toBeDefined()
      expect(hasInvestigation(we.skillId), we.skillId).toBe(both.includes(we.skillId))
      expect(followOnFor(we.skillId), we.skillId).toBe(both.includes(we.skillId) ? examplePath(we.skillId) : null)
      expect(hasWorkedExample(we.skillId)).toBe(true)
      expect(getWorkedExample(we.skillId)).toBe(we)
    }
    expect(hasWorkedExample('simple_arithmetic')).toBe(false)
  })

  it('keeps every block to the rules an investigation\'s blocks keep, on every draw', () => {
    const problems: string[] = []
    // Each distinct block once: a block is drawn from one parameter, so the
    // same block recurs in hundreds of draws, and an expression step's rules
    // run the grader on every named answer (18s, walked draw by draw).
    const seen = new Set<string>()
    for (const { where, blocks } of draws()) {
      blocks.forEach((b, k) => {
        const key = `${k}|${JSON.stringify(b)}`
        if (seen.has(key)) return
        seen.add(key)
        checkBlock(b, `${where} step ${k + 1}`, problems)
      })
    }
    expect(problems.slice(0, 20)).toEqual([])
    // Every draw of every stop: over 4 of the default 5 seconds in a full run.
  }, 20_000)

  it('puts no numbers in a step\'s instructions: the numbers are the question\'s', () => {
    // Hints with an example number in them have given the answer away before
    // (proportion's "like 15 ÷ 5", 2026-11-30).
    const problems: string[] = []
    for (const { where, blocks } of draws()) {
      for (const b of blocks) if (/\d/.test(b.label)) problems.push(`${where}: label "${b.label}"`)
      for (const b of blocks) {
        if (b.kind === 'solve' && /\d/.test(b.intro)) problems.push(`${where}: intro "${b.intro}"`)
      }
    }
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('has a figure for every line of a solution that draws one', () => {
    // A block's figure is drawn from its own numbers, which are all in its
    // question: the same question twice is the same figure, so each is drawn once.
    const seen = new Set<string>()
    for (const { where, blocks } of draws()) {
      for (const b of blocks) {
        if (b.kind !== 'solve' || !b.figure || seen.has(`${b.label}|${b.start}`)) continue
        seen.add(`${b.label}|${b.start}`)
        for (let at = 0; at <= b.steps.length; at++) {
          expect(() => b.figure!(at), `${where} ${b.label} at ${at}`).not.toThrow()
        }
      }
    }
  })

  it('answers a wrong number on the question alone without its working', () => {
    // Any wrong answer nobody named gets the move, so on the question alone a
    // move with numbers in it is the working, and the answer (review, 2026-12-15).
    const problems: string[] = []
    for (const { where, blocks } of draws()) {
      for (const b of blocks) {
        if (b.kind === 'solve' && unscaffolded(b) && /\d/.test(b.steps[0].move)) problems.push(`${where}: "${b.steps[0].move}"`)
      }
    }
    expect(problems.slice(0, 20)).toEqual([])
  })

  it('says what the student will do, as a sentence finishing the wrong-answer card', () => {
    for (const we of every()) {
      expect(we.invite, we.skillId).toMatch(/^[a-z].*\.$/)
      expect(we.lead.trim().length, we.skillId).toBeGreaterThan(40)
    }
  })

  it('has its own page title and metadata', () => {
    for (const we of every()) {
      const path = examplePath(we.skillId)
      expect(titleForPath(path)).toMatch(/^Worked example — /)
      // The skill slug never reaches analytics, and the server layout owns the <title>.
      expect(normalizePath(path)).toBe('/skill/[slug]/example')
      expect(hasRouteTitle(path)).toBe(true)
      const meta = workedExampleMetadata(examplePath(we.skillId).split('/')[2])
      expect(JSON.stringify(meta.title)).toContain(we.title)
    }
    expect(workedExampleMetadata('simple-arithmetic').robots).toBeDefined()
  })
})

describe('resolving and opening the steps', () => {
  it('draws the same blocks a draw builds, with every option still lined up with its response', () => {
    for (const we of every()) {
      const r = resolveWorkedExample(we, () => 0)
      const built = we.build(r.params)
      expect(r.blocks.map(b => b.label)).toEqual(built.map(b => b.label))
      r.blocks.forEach((b, k) => {
        const o = built[k]
        if (b.kind === 'mistake' && o.kind === 'mistake') {
          expect(b.reason.options[b.reason.correct]).toBe(o.reason.options[o.reason.correct])
          b.reason.options.forEach((opt, j) => {
            expect(b.reason.wrong[j]).toBe(o.reason.wrong[o.reason.options.indexOf(opt)])
          })
        }
      })
    }
  })

  it('does not always put the right reason first', () => {
    for (const we of every()) {
      const firsts = new Set(allDraws(we.parameters).map(p => {
        const m = resolveWorkedExampleAt(we, p).blocks.find(b => b.kind === 'mistake')
        return m && m.kind === 'mistake' ? m.reason.correct : 0
      }))
      if (we.build(allDraws(we.parameters)[0]).some(b => b.kind === 'mistake')) expect(firsts.size).toBeGreaterThan(1)
    }
  })

  it('opens each step once the one before it is done, and none after', () => {
    expect(openSteps([false, false, false])).toBe(1)
    expect(openSteps([true, false, false])).toBe(2)
    expect(openSteps([true, true, false])).toBe(3)
    expect(openSteps([true, true, true])).toBe(3)
    expect(openSteps([])).toBe(0)
  })

  it('counts a step done as the investigation does: every line in, the slip found and said why', () => {
    const r = resolveWorkedExample(every()[0], () => 0)
    for (const b of r.blocks) {
      const base = { at: 0, found: false, reasoned: false, answered: false }
      expect(blockDone(b, base)).toBe(false)
      if (b.kind === 'solve') expect(blockDone(b, { ...base, at: b.steps.length })).toBe(true)
      if (b.kind === 'mistake') {
        expect(blockDone(b, { ...base, found: true })).toBe(false)
        expect(blockDone(b, { ...base, found: true, reasoned: true })).toBe(true)
      }
    }
  })
})
