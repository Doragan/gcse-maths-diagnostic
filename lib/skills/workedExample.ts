import type { Params } from '../../data/investigations/types'
import type { ResolvedWorkedExample, WorkedBlock, WorkedExample } from '../../data/workedExamples/types'
import { drawParams, shuffleBlocks } from './investigation'

// ─────────────────────────────────────────────────────────────────────────────
// The rules a worked-example stop runs by (docs/audit/35, §4), kept out of the
// page so they can be tested without rendering, as investigation.ts is.
// ─────────────────────────────────────────────────────────────────────────────

/** A worked example with its numbers chosen at random, ready to render. */
export function resolveWorkedExample(
  we: WorkedExample,
  random: () => number = Math.random,
): ResolvedWorkedExample {
  return resolveWorkedExampleAt(we, drawParams(we.parameters, random))
}

/** The worked example at one draw: every option in a fixed shuffle for that draw. */
export function resolveWorkedExampleAt(we: WorkedExample, params: Params): ResolvedWorkedExample {
  return {
    skillId: we.skillId,
    title: we.title,
    params,
    blocks: shuffleBlocks(we.build(params), `${we.skillId}|${JSON.stringify(params)}`),
  }
}

/**
 * How much of a solution the student is asked to do: 0 when every line is
 * shown, 1 when every line is theirs.
 */
export function shareAsked(block: WorkedBlock): number {
  if (block.kind !== 'solve') return 1
  return block.steps.filter(s => s.ask).length / block.steps.length
}

/**
 * The question on its own: one answer to type, and no line given, no choices
 * and no picture to lean on. What the student does in the exam.
 */
export function unscaffolded(block: WorkedBlock): boolean {
  return block.kind === 'solve' && block.steps.length === 1 && block.steps[0].ask?.kind === 'type'
    && !block.figure
}

/**
 * What is wrong with the order of the steps, or [] when the examples fade as
 * a worked example should (§4): a worked example first, with every line
 * shown; then each solution asking at least as much of the student as the
 * one before it, with at least one in between that asks for SOME of it — the
 * faded one; and last, the question on its own, with nothing to lean on
 * (review, 2026-12-15: the pilot ended on a solution that was all the
 * student's but still had its choices and its picture). A slip to find or two
 * methods to compare may sit anywhere after the first.
 */
export function fadingProblems(blocks: readonly WorkedBlock[]): string[] {
  const problems: string[] = []
  const first = blocks[0]
  const last = blocks[blocks.length - 1]
  if (!first || first.kind !== 'solve' || shareAsked(first) !== 0) {
    problems.push('the first step is not a worked example with every line shown')
  }
  if (!last || last.kind !== 'solve' || shareAsked(last) !== 1) {
    problems.push('the last step is not a solution that is all the student\'s')
  } else if (!unscaffolded(last)) {
    problems.push('the last step still has help: it should be the question on its own')
  }
  const solves = blocks.filter(b => b.kind === 'solve')
  if (!solves.some(b => shareAsked(b) > 0 && shareAsked(b) < 1)) {
    problems.push('no faded example: none asks for some of the lines and shows the rest')
  }
  for (let k = 1; k < solves.length; k++) {
    if (shareAsked(solves[k]) < shareAsked(solves[k - 1])) {
      problems.push(`"${solves[k].label}" asks for less than "${solves[k - 1].label}" before it`)
    }
  }
  return problems
}

/**
 * What the student does in each part, for the page's opening: what is coming,
 * before it starts (review, 2026-12-15: the page began straight on the first
 * example, with nothing to say what the page was for).
 */
export function partPlan(blocks: readonly WorkedBlock[]): { label: string; what: string }[] {
  return blocks.map(b => {
    if (b.kind === 'mistake') return { label: b.label, what: 'find the mistake and say what went wrong' }
    if (b.kind === 'compare') return { label: b.label, what: 'compare two ways of doing it' }
    if (unscaffolded(b)) return { label: b.label, what: 'just the question: you work it out' }
    const share = shareAsked(b)
    if (share === 0) return { label: b.label, what: 'read it through, a step at a time' }
    if (share < 1) return { label: b.label, what: 'some of it is done: you finish it' }
    return { label: b.label, what: 'you do every step, with some help' }
  })
}

/** Which step is open: every step up to the first not yet done, and none after it. */
export function openSteps(done: readonly boolean[]): number {
  const k = done.indexOf(false)
  return k < 0 ? done.length : k + 1
}
