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
 *
 * A `figure` is a picture of the WORKING, which fills in as the lines go in, so
 * it is help. A `chart` is part of the question, the same from start to finish,
 * as the paper prints it: a question about a chart cannot be asked without one
 * (simple charts, 2026-12-23).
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
 *
 * A stop may teach two ideas, one after the other: simplifying expressions
 * collects like terms, then multiplies terms (approved 2026-12-16). The second
 * idea opens with its own worked example, narrated as the first one is
 * (`explained`), and the fading starts again from it. An unnarrated example
 * after a faded one is still a step back.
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
    if (newIdea(solves[k])) continue
    if (shareAsked(solves[k]) < shareAsked(solves[k - 1])) {
      problems.push(`"${solves[k].label}" asks for less than "${solves[k - 1].label}" before it`)
    }
  }
  return problems
}

/** A worked example that opens a new idea: every line shown, and narrated. */
const newIdea = (block: WorkedBlock): boolean => block.kind === 'solve' && block.explained === true && shareAsked(block) === 0

/** Which step is open: every step up to the first not yet done, and none after it. */
export function openSteps(done: readonly boolean[]): number {
  const k = done.indexOf(false)
  return k < 0 ? done.length : k + 1
}
