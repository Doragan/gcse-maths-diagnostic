import type { Tier } from '../../lib/skills/examProfile'
import type { Figure } from '../../lib/skills/briefingFigures'

export type { Figure }

// ─────────────────────────────────────────────────────────────────────────────
// Tier 2 — the decision commentary for a skill.
//
// The authored half of a skill page. Structured fields rather than prose,
// because the value is in the fields nobody else writes: how you RECOGNISE the
// question, what it is CONFUSABLE with, and how you CHECK yourself. `steps.do`
// is the commodity part — it is free everywhere. `because` and `watch` are not.
//
// Tier-aware: a guide holds the shared material plus an optional `higher`
// block. Higher candidates see the shared content with the Higher additions
// merged in; Foundation candidates never see the Higher material, because it
// is not on their paper.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Something to notice, and — where it helps — what it actually looks like on
 * the paper.
 *
 * A cue on its own describes a pattern in the abstract ("words that mean
 * splitting one thing up"), which is exactly the kind of advice a student nods
 * along to and then fails to spot in the exam. The fragment shows the pattern
 * in situ.
 *
 * Keep `example` to a SHORT fragment in the style of the paper — a phrase or a
 * single sentence, not a full question with numbers to work. Full questions
 * belong in `examples`, where the student judges them. Fragments here are
 * original, never transcribed from a real paper.
 */
export type Cue = {
  text: string
  example?: string
  /**
   * A diagram showing the pattern as it appears on the paper.
   *
   * For a skill whose questions ARE diagrams — a printed tree, a number line to
   * mark — a prose description asks the student to recognise something they
   * cannot see. Built with the helpers in lib/skills/briefingFigures.
   */
  figure?: Figure
}

/**
 * A near neighbour, and how to tell it apart.
 *
 * Split into three labelled fields rather than one paragraph. A paragraph that
 * names both skills ("Ratio splits one total into parts, proportion scales
 * between two quantities") makes the reader track which clause belongs to which
 * skill while also learning the distinction. Splitting it lets the UI put each
 * skill's name directly against its own line, so the referent is never in doubt.
 */
export type ConfusableWith = {
  /** Skill id from data/skills.ts — the name is resolved for display. */
  skillId: string
  /** What THIS skill looks like. Rendered against this skill's name. */
  thisOne: string
  /** What the OTHER skill looks like. Rendered against the other skill's name. */
  theOther: string
  /** The question to ask yourself to decide between them. */
  ask: string
  /**
   * A MINIMAL PAIR: two questions that look almost the same and differ only in
   * the thing that decides which skill they are.
   *
   * The labelled rows describe the distinction; this shows it. Two questions
   * about the same counters, the same 24, where one compares the parts and the
   * other names a share of the whole, settle the difference in a way no
   * sentence does — and they are what a student actually confuses.
   *
   * Keep both sides in the SAME context, so the only visible difference is the
   * one that matters. A pair set in two unrelated contexts teaches nothing: the
   * student sorts them by the story, not by the structure.
   *
   * Mirrored across a pairing — where both skills have a page, both show the
   * same two questions, swapped round to sit against their own skill.
   */
  pair?: {
    /** The one that IS this skill. Rendered against this skill's name. */
    thisOne: string
    /** The one that is the OTHER skill. Rendered against the other's name. */
    theOther: string
  }
}

export type MethodStep = {
  /** What to write down. */
  do: string
  /**
   * This step carried out on the page’s running question — the right-hand
   * column beside the method.
   *
   * The steps describe the method in the abstract, which is what makes a
   * briefing read as something to agree with rather than something to do.
   * One question worked down the side turns it into a demonstration.
   *
   * All of a tier’s steps carry one or none: a column with gaps in it reads
   * as missing content. Where a step is an alternative route rather than the
   * next move — "if it asked for the percentage instead" — the line says so,
   * using the same numbers.
   */
  example?: string
  /** Why this step and not another — the metacognitive content. */
  because: string
  /** Where it goes wrong. */
  watch: string
  /**
   * Two plausible WRONG next moves, which turn this step's reveal into a
   * decision: the student picks between these and the real `do` before the
   * step opens.
   *
   * The section used to be a list the student read and agreed with, which is
   * the same failure briefingQuiz.ts was written to fix one section further up
   * the page — nothing they did could be right or wrong and nothing came back.
   *
   * Rules, enforced by skillBriefings.test.ts:
   *
   *  • Both must be PLAUSIBLE. A joke option makes the question free and
   *    teaches the student to skim rather than decide. The best source is this
   *    step's own `watch`, or the step AFTER this one — "start squaring before
   *    you have decided which side you want" is exactly what a real candidate
   *    does.
   *  • Neither may restate the `do`, nor each other.
   *  • Keep them the same shape as the `do`: an instruction, comparable length.
   *    An option that is visibly shorter or longer than the others is the
   *    answer, whatever it says.
   *
   * Optional, and sparse by design: a step without them renders exactly as it
   * did before, so a briefing can gate some steps and not others — a closing
   * "check what the question asked" step is usually not a decision worth
   * posing.
   */
  nextMoveDistractors?: readonly [string, string]
}

/**
 * A question stem the student judges BEFORE being told what it is — the
 * recognition cues turned into a drill.
 *
 * At least one example in every set is a deliberate near-miss: a question that
 * looks like this skill and isn't. Without that, the set only ever confirms
 * what the student already assumed, and the selection problem is exactly what
 * these pages exist to teach.
 *
 * Stems are ORIGINAL, written in the style of the paper. Nothing is transcribed
 * from a real exam — the coded audit deliberately holds no question text, and
 * these pages must not reintroduce it.
 */
export type SkillExample = {
  stem: string
  /**
   * The diagram the stem refers to.
   *
   * A stem that says "from the tree diagram" without one is not judgeable and
   * not answerable. Either the figure is here, or the stem carries its own
   * numbers in words.
   */
  figure?: Figure
  /** False for a near-miss — a question that resembles this skill but isn't. */
  isThisSkill: boolean
  /**
   * How the question is actually answered, one line per step of working,
   * ending on the answer.
   *
   * Required on every stem that IS the skill. Without it the page shows a
   * student four questions, tells them which ones count, and never once shows
   * the work — the method steps say what to do in the abstract and nothing
   * demonstrates it. A near-miss carries none: it belongs to another skill, and
   * `cue` already says what it is instead.
   *
   * Written against the method THIS page teaches, so the lines read as that
   * method running rather than as a different route to the same number.
   */
  worked?: string[]
  /** Which recognition cue fires, or which one fails to. */
  cue: string
  /** For a near-miss: the skill it actually is, so the tell has somewhere to land. */
  actuallySkillId?: string
}

/**
 * One way INTO a skill, with the method for that way.
 *
 * Most skills have a single method and use `steps` on its own. A few are
 * one skill reached from genuinely different starting points: understanding
 * straight line graphs is asked from a drawn line, from two coordinates, and
 * from an equation that is not in y = mx + c form yet, and the first move is
 * different in each. Threading those through one numbered list produced a
 * method whose steps kept changing subject — "rearrange the equation" above
 * "read it off the grid" — and the student could not tell which steps were
 * for the question in front of them.
 *
 * A route is not a difficulty level or an alternative method for the same
 * question. It is a different QUESTION, and the student picks their route by
 * looking at what they have been given, which is the same recognition the
 * rest of the page teaches.
 */
export type MethodRoute = {
  /** The question type, named as the student meets it on the paper. */
  name: string
  /** How to tell this is the route you are on, in a phrase. */
  when: string
  /** The question these steps are worked on. */
  example: string
  /** The diagram that question needs, where it is a question about a picture. */
  figure?: Figure
  steps: MethodStep[]
}

export type SkillBriefing = {
  skillId: string
  /**
   * Shown as a banner at the top of the page while the briefing is still being
   * checked, as an investigation's is. Deleting the line is how it stops being
   * under construction (first used by fractional and negative indices,
   * 2026-12-04).
   */
  underConstruction?: string
  /** One line under the title: what this skill actually is. */
  summary: string
  recognise: Cue[]
  confusableWith: ConfusableWith[]
  /** Stems to judge against the cues above, including at least one near-miss. */
  examples: SkillExample[]
  /**
   * The method, as one numbered list. Exactly one of `steps` and `routes`:
   * a page either has a single method or splits into routes, never both.
   */
  steps?: MethodStep[]
  /**
   * The question the step examples are worked on, stated once above them.
   * Required when any step carries an example, so the column has a subject.
   */
  methodExample?: string
  /** The method, split by the kind of question being asked. See MethodRoute. */
  routes?: MethodRoute[]
  /** Questions to ask before writing the answer down. The 'evaluate' phase. */
  check: string[]
  /**
   * Additional material that applies only on Higher. Merged onto the shared
   * content, never replacing it — the Foundation method is still the method.
   */
  higher?: {
    /** Shown above the Higher additions to explain what changes at this tier. */
    note?: Cue
    recognise?: Cue[]
    confusableWith?: ConfusableWith[]
    examples?: SkillExample[]
    steps?: MethodStep[]
    /** The question the Higher step examples are worked on. */
    methodExample?: string
    /** A route that only exists on Higher — appended after the shared ones. */
    routes?: MethodRoute[]
    check?: string[]
  }
}

/** A route flattened for one tier, with whether it is Higher-only. */
export type ResolvedRoute = MethodRoute & { higher: boolean }

/** A guide flattened for one tier, ready to render. */
export type ResolvedBriefing = {
  skillId: string
  summary: string
  recognise: Cue[]
  confusableWith: ConfusableWith[]
  examples: SkillExample[]
  steps: MethodStep[]
  /**
   * The same steps, grouped by the question they answer — null on a page
   * with a single method, which is most of them.
   */
  routes: ResolvedRoute[] | null
  check: string[]
  higherNote: Cue | null
  /** How many of the steps came from the Higher block, for labelling. */
  higherStepCount: number
  /** The question the shared step examples are worked on. */
  methodExample: string | null
  /** The question the Higher step examples are worked on. */
  higherMethodExample: string | null
}

/**
 * Every authored step of a guide, both tiers, grouped or not.
 *
 * The guards care about steps wherever they live; only the page cares which
 * route a step belongs to.
 */
export function allSteps(guide: SkillBriefing): MethodStep[] {
  return [
    ...(guide.steps ?? []),
    ...(guide.routes ?? []).flatMap(r => r.steps),
    ...(guide.higher?.steps ?? []),
    ...(guide.higher?.routes ?? []).flatMap(r => r.steps),
  ]
}

export function resolveBriefing(guide: SkillBriefing, tier: Tier): ResolvedBriefing {
  const h = tier === 'higher' ? guide.higher : undefined

  // Routes carry their own worked question, so the shared methodExample and
  // the Higher boundary label do not apply to them.
  const routes: ResolvedRoute[] | null = guide.routes
    ? [
        ...guide.routes.map(r => ({ ...r, higher: false })),
        ...(h?.routes ?? []).map(r => ({ ...r, higher: true })),
      ]
    : null

  return {
    skillId: guide.skillId,
    summary: guide.summary,
    recognise: [...guide.recognise, ...(h?.recognise ?? [])],
    confusableWith: [...guide.confusableWith, ...(h?.confusableWith ?? [])],
    examples: [...guide.examples, ...(h?.examples ?? [])],
    steps: routes
      ? routes.flatMap(r => r.steps)
      : [...(guide.steps ?? []), ...(h?.steps ?? [])],
    routes,
    check: [...guide.check, ...(h?.check ?? [])],
    higherNote: h?.note ?? null,
    higherStepCount: h?.steps?.length ?? 0,
    methodExample: guide.methodExample ?? null,
    higherMethodExample: h?.methodExample ?? null,
  }
}
