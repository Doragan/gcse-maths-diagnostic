import type { Block, Params, ParameterSpec } from '../investigations/types'

// ─────────────────────────────────────────────────────────────────────────────
// A worked-example stop — the opening for a PROCEDURE skill on the learning
// track (docs/audit/35, D3 and §4).
//
// An investigation suits an idea to discover. A procedure of several steps is
// learnt better from a worked example than from a guess, and better still when
// the examples FADE: the first is shown line by line, the next leaves the last
// lines to the student, and the last is all theirs. Then practice, where the
// skill is mastered by the same rule as everywhere else.
//
// The steps are the investigation's own blocks (data/investigations/types,
// `Block`), drawn by app/skill/[slug]/investigate/Blocks.tsx, so a worked
// example and a section of the linear-equations investigation are marked the
// same way. Only the blocks a procedure needs are allowed: a solution, a
// solution with a slip in it, and two solutions side by side.
//
// The shape of the fading is held by lib/skills/workedExample.test.ts.
// ─────────────────────────────────────────────────────────────────────────────

/** The blocks a worked-example stop is made of. */
export type WorkedBlock = Extract<Block, { kind: 'solve' | 'mistake' | 'compare' }>

export type WorkedExample = {
  /** Must exist in data/skills.ts. */
  skillId: string
  /** The page's heading: the skill's own name, as the track shows it. */
  title: string
  /**
   * What the skill is and where it turns up on the paper, in one or two
   * sentences, said to the student. Not the method: that is the examples' job.
   */
  lead: string
  /**
   * What the student will DO here, finishing "There's a worked example for
   * this one — …" on the card after a wrong answer. Second person, ending with
   * a full stop.
   */
  invite: string
  /**
   * Shown above the page while it is still being reviewed. Deleting the line
   * is how a worked example stops being under construction.
   */
  underConstruction?: string
  /**
   * What the thing is, and what it is for, before the first part: for a skill
   * whose method makes no sense until you know why anyone would do it
   * (review, 2026-12-21: standard form began straight on converting a number,
   * with nothing to say what standard form is or why it is used). Fixed
   * content, never the drawn numbers, so it can't give a part away.
   */
  opening?: Opening
  /**
   * The letters of algebra the page uses, set in italic wherever they stand
   * alone (components/lesson/prose.tsx, algebraLetters), so x is never taken
   * for ×. Never "a": it is a word as well.
   */
  letters?: string
  /** The numbers drawn afresh each visit, as an investigation's are. */
  parameters: ParameterSpec
  /**
   * The steps, in order: worked first, then faded, then the student's own.
   * Each opens once the one before it is done.
   */
  build: (p: Params) => readonly WorkedBlock[]
}

/** A worked example's opening: a heading, then paragraphs and tables in order. */
export type Opening = {
  heading: string
  parts: readonly OpeningPart[]
}

export type OpeningPart =
  | { text: string; table?: undefined }
  | { table: { head: readonly string[]; rows: readonly (readonly string[])[] }; text?: undefined }

/** A worked example with its numbers drawn, ready to render. */
export type ResolvedWorkedExample = {
  skillId: string
  title: string
  params: Params
  blocks: readonly WorkedBlock[]
}
