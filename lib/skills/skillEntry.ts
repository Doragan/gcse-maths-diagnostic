import { hasBriefing } from '../../data/skillBriefings'
import { getInvestigation, hasInvestigation } from '../../data/investigations'
import { hasWorkedExample } from '../../data/workedExamples'
import { examplePath, investigatePath } from './slug'
import { sectionForQuestion } from './investigation'

// ─────────────────────────────────────────────────────────────────────────────
// Which teaching surface to offer a stuck student.
//
// Two layers now answer different questions for the same skill — a briefing
// says how to spot and work it, an investigation builds the idea underneath —
// and a question can be tagged with several skills. Choosing between them is a
// decision, so it lives here with a test rather than inline in a page.
// ─────────────────────────────────────────────────────────────────────────────

export type SkillEntry =
  /** The investigation, at `section` (0-based) when one teaches the mistake, else from the start. */
  | { kind: 'investigation'; skillId: string; section: number | null }
  /**
   * An investigation the student has FINISHED, whose section teaches this
   * mistake: offered again as a revisit, beside the briefing where there is
   * one, and the student chooses (docs/audit/33, D4).
   */
  | { kind: 'revisit'; skillId: string; section: number; briefing: boolean }
  /**
   * The worked-example stop, for a procedure skill with no investigation
   * (docs/audit/35, D3). Not tracked as finished: it is short, and a student
   * who has slipped on the procedure is well served by seeing it again.
   */
  | { kind: 'workedExample'; skillId: string }
  | { kind: 'briefing'; skillId: string }

/** What is known about the wrong answer: the question, and the misconception its trap named. */
export type WrongAnswer = { questionId: string; misconception?: string | null }

/**
 * The best surface for a question's skills, or null when neither exists.
 *
 * **Investigation first.** A wrong answer is the moment a missing concept
 * shows, and sending a student who has not got the idea to a page that assumes
 * it is how the briefing fails them — the briefing is written for someone
 * about to sit a paper. A worked example comes before the briefing for the
 * same reason (docs/audit/35, D3); the briefing stays the offer when there is
 * neither.
 *
 * **At the section that teaches the mistake**, when the wrong answer is known
 * and one does (docs/audit/33) — not four sections from the start.
 *
 * Where several tagged skills qualify, the FIRST in the question's own list
 * wins rather than the first investigated one: `skill_ids` is ordered by the
 * author, so its head is the skill the question is mainly about.
 */
export function entryForSkills(
  skillIds: readonly string[],
  /**
   * Skills whose investigation this student has already finished
   * (lib/investigationCompletions.ts). One they have done is not offered from
   * the start again: a mistake its section teaches offers that section as a
   * revisit, with the briefing beside it; otherwise the briefing alone
   * (docs/audit/32 D3, extended by doc 33 D4). Empty for a student who is not
   * signed in.
   */
  finished: ReadonlySet<string> = new Set(),
  wrong?: WrongAnswer,
): SkillEntry | null {
  for (const id of skillIds) {
    const inv = hasInvestigation(id) ? getInvestigation(id) : null
    if (!inv) {
      if (hasWorkedExample(id)) return { kind: 'workedExample', skillId: id }
      continue
    }
    // A skill with both (standard form, 2026-12-22): the lesson marks with null a
    // question none of its sections teaches, and there the worked example, which
    // does teach it (dividing), is the offer rather than the lesson from the start.
    if (wrong && inv.questionSections?.[wrong.questionId] === null && hasWorkedExample(id)) {
      return { kind: 'workedExample', skillId: id }
    }
    const section = wrong ? sectionForQuestion(inv, wrong.questionId, wrong.misconception) : null
    if (!finished.has(id)) return { kind: 'investigation', skillId: id, section }
    if (section !== null) return { kind: 'revisit', skillId: id, section, briefing: hasBriefing(id) }
  }
  const briefed = skillIds.find(hasBriefing)
  if (briefed) return { kind: 'briefing', skillId: briefed }
  return null
}

/**
 * The worked example a lesson hands on to, for a skill with both: the lesson
 * teaches what the idea is, and the worked example then goes through the steps.
 * Null for a skill with only one of them. The lesson's last page and the skill
 * page both read this (standard form, 2026-12-22).
 */
export const followOnFor = (skillId: string): string | null =>
  hasInvestigation(skillId) && hasWorkedExample(skillId) ? examplePath(skillId) : null

/** Does this skill have anything beyond practice to send a student to? */
export function hasTeaching(skillId: string): boolean {
  return hasInvestigation(skillId) || hasWorkedExample(skillId) || hasBriefing(skillId)
}

/**
 * A skill's OPENING on the learning track (docs/audit/35, D3): what a stop
 * starts with on a first visit, or null for a stop that is practice only.
 *
 * An investigation where there is one, else a worked example. Never the
 * briefing: that is written for revising, so on a first visit it is only a
 * quiet link (2026-12-15). The track page, "next stop" and the briefing
 * page's "new to this?" line all read this, so they cannot disagree.
 */
export function openingFor(skillId: string): { kind: 'investigation' | 'workedExample'; href: string } | null {
  if (hasInvestigation(skillId)) return { kind: 'investigation', href: investigatePath(skillId) }
  if (hasWorkedExample(skillId)) return { kind: 'workedExample', href: examplePath(skillId) }
  return null
}
