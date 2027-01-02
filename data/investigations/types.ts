import type { RenderedGrid, RenderedAxis, GridPoint } from '../../lib/questions/gridDraw'
import type { Op } from '../../lib/skills/machine'

// ─────────────────────────────────────────────────────────────────────────────
// An investigation — the concept layer under a skill briefing.
//
// A briefing addresses a student about to sit a paper: how to recognise the
// question, work it, and check it. An investigation addresses one who does not
// yet have the idea, and it builds the idea the only way that survives
// digitisation: the student COMMITS to a prediction, changes one thing, watches
// what happens, and then states the rule.
//
// Scoped in docs/audit/31-tutorial-content-plan.md. The two rules that decide
// the shape of everything below:
//
//   • Every student action is constrained enough to mark. No free text — not
//     because writing is worthless, but because an unanswered box teaches
//     nothing and a wrong verdict at the moment a concept forms teaches the
//     misconception (§6.1.1).
//   • The student picks the VALUES. The control is a domain, not a list of
//     frames, for the same reason a question's numbers are parameters rather
//     than an enumeration — and the harness samples it the same way (§6.3).
// ─────────────────────────────────────────────────────────────────────────────

/** One draw of an investigation's parameters: name to value. */
export type Params = Readonly<Record<string, number>>

/**
 * The numbers an investigation draws afresh for each visit.
 *
 * Deliberately a small enumerable space rather than a range: it is tiny, so
 * the harness can walk ALL of it and the degenerate draws have nowhere to
 * hide. Enumerating the pilot's stage-3 space is what found that 4 of its 24
 * combinations made a distractor render identically to the right answer.
 */
export type ParameterSpec = {
  /** Candidate values per parameter. */
  values: Readonly<Record<string, readonly number[]>>
  /**
   * False for a draw that must never reach a student.
   *
   * A CONSTRAINT, not rejection sampling after the fact: where a rule removes
   * every degenerate case, verify-question.ts demands the rule, and the same
   * applies here.
   */
  valid?: (p: Params) => boolean
}

/**
 * What the student varies, and the rules around it.
 *
 * `render` takes the WHOLE history rather than one value, which is the one
 * place this departs from the type sketch in docs/audit/31 §6. The figure is
 * cumulative — every line drawn stays on the axes, which is what makes the
 * pattern visible at all — so it is a function of everything drawn plus which
 * one is live, not of a single value. It lands naturally on the four layers a
 * RenderedGrid already has (§6.2): the ghosts go in `background`, which is
 * display-only, and the live one in `elements`.
 */
/**
 * A control the student drives by TAPPING THE LINE rather than typing a value.
 *
 * Some things cannot be asked for in a number box. "Pick two points and work
 * out the gradient between them" is one: the whole idea is that the pair is
 * the student's own choice and the answer comes out the same anyway, which a
 * slider over one number quietly does for them.
 *
 * Each tap contributes its x-coordinate to the same `drawn` list a typed
 * control fills, so everything downstream — the figure, the table, the
 * coverage rule — is unchanged.
 */
export type PickOnLine = {
  kind: 'onLine'
  /** The line taps have to land on. */
  m: number
  c: number
  /** The grid tapped on. */
  /** Said when a tap misses the line. */
  offLine: string
  /** How many points may be on the grid at once. */
  maxPoints: number
}

export type Control = {
  /** The letter the student is changing. 'c' */
  name: string
  /** Present when the student picks points instead of typing a value. */
  pick?: PickOnLine
  /** Shown above the input. */
  prompt: string
  /** The domain in the student's words, under the input. */
  hint: string
  /** What may be typed. Enforced in the UI, sampled by the harness. */
  domain: { min: number; max: number; step: number }
  /** Offered when nothing has been drawn yet. A nudge, never the path. */
  suggest?: readonly number[]
  /**
   * The figure for a history of drawn values, with one of them live.
   *
   * OPTIONAL, because not every concept is a picture. docs/audit/31 §5 says a
   * skill whose behaviour shows up in a TABLE needs no figure at all, but the
   * type demanded one anyway, so the whole table-native half of the candidate
   * list — percentages, indices, proportion, sequences, the mean — could not
   * be expressed. A control with no `render` is tabulated and not drawn.
   */
  render?: (drawn: readonly number[], current: number, before?: number, step?: number) => RenderedGrid
  /**
   * A figure the student steps through, one caption per step in order: the
   * page puts Back and Next under the figure, and `render` is passed the step
   * on show (0-based) and draws that step, animating only what that step adds.
   * Without `steps`, `render` gets no step and draws its finished figure — as
   * does a render called with none, so a test of the figure sees it whole.
   *
   * For a method shown in stages a student may want to go back over: four
   * pens' price as one bar, that bar split into a price each, then the pens
   * wanted (proportion, section 1; review, 2026-11-29).
   */
  steps?: readonly string[]
  /**
   * With `steps`: a value tried starts the steps again from the first, rather
   * than jumping to the last. For a figure whose EVERY step is worked from the
   * value — reverse percentage's two changes undone one at a time — so a new
   * value is stepped through like the first. Without it, a try shows the last
   * step, where proportion's pens are the only step the value changes.
   */
  restartSteps?: boolean
  /**
   * With `steps`: the captions in the value on show's own numbers, one per
   * step — "£780 is 80% of the price after the rise" rather than "(100 − the
   * fall)%" (review, 2026-12-08). `steps` stays the count and the wording
   * with no numbers in it.
   */
  stepCaptions?: (drawn: readonly number[], current: number) => readonly string[]
  /**
   * A line over `render`'s figure saying which value it is showing — "Your
   * changes: up 25%, then down 20%". For a figure whose value is not in it
   * anywhere a glance would find (review, 2026-12-08: "it's not clear what
   * changes you're doing currently").
   */
  figureHeading?: (drawn: readonly number[], current: number) => string
  /**
   * A second figure drawn ABOVE `render`, of the same value: the real thing
   * the graph is a record of — a car on a road above its distance–time graph.
   *
   * The two are mounted together, so their animations share a clock, and the
   * scene is only worth having when they do: a car that moves while the line
   * draws is the argument that the line's steepness IS the speed. A scene that
   * merely decorates belongs nowhere. Needs `render`.
   *
   * `before` (on both) is the index of the try shown just before this one —
   * the one the student was looking at, which is not the same thing as the one
   * typed last once they go back to an earlier try. Absent before a second.
   */
  scene?: (drawn: readonly number[], current: number, before?: number) => RenderedGrid
  /**
   * Set when the value typed is not a coordinate on the stage's axes — a
   * percentage lost a year, on a graph of years against pounds — so the suite
   * does not hold its domain inside them. Leave it out for a value read off
   * the figure: a time, a distance, a point's x.
   */
  offAxes?: true
  /**
   * What the student is doing, for the page's wording.
   *
   * 'draw' — the default when there is a `render` — is plotting lines that
   * stay on the axes: "Draw your own", "Draw it". 'try' is for a figure that
   * only pictures the value just typed, like percentage change's bar models:
   * the student is trying a percentage and the page draws it, so the page
   * keeps "Try it yourself".
   */
  verb?: 'draw' | 'try'
  /** How the equation reads at this value. */
  label: (v: number) => string
  /**
   * This value's row in the observation table, one cell per header.
   *
   * Optional, because a stage can observe through its figure instead: the
   * percentage-change bar models carry the numbers in their labels, and the
   * table beside them was dropped as repetition. A stage with `observe` needs
   * this or `rows`; a test holds that, and a stage with neither a table nor a
   * figure is refused.
   */
  row?: (v: number) => readonly string[]
  /**
   * The whole table at once, when a row is about a RELATIONSHIP between
   * values rather than about one value.
   *
   * A gradient measured between two points is the case: there is nothing to
   * say about a single point, and the row only exists once there is a pair.
   * Takes precedence over `row` when present.
   */
  rows?: (drawn: readonly number[]) => readonly (readonly string[])[]
  /**
   * The order `row`'s table lists the values in: as tried (the default), or
   * highest first. Powers going down are a pattern only in order — each row
   * the one above divided by the base — and typed out of order it did not
   * show (negative and fractional indices, 2026-12-03).
   */
  order?: 'descending'
  /**
   * null when the conclusion may open, else what is still missing, said to the
   * student.
   *
   * A teaching move rather than a counter: three positive values of c do not
   * show what c does, so the rule stays shut until a negative one is drawn.
   */
  coverage: (drawn: readonly number[]) => string | null
  /**
   * What the tries have settled, said under the table once `coverage` is
   * satisfied — the answer the trying was for, in the student's own numbers.
   *
   * For a control whose trying FINDS something: growth and decay's "how many
   * years" closes in on a year from both sides, and the table alone left the
   * student to say what it meant (review, 2026-12-09: "doesn't really sum it
   * up"). Absent where the trying shows a pattern for the rule to name.
   */
  found?: (drawn: readonly number[]) => string
  /**
   * Several numbers instead of one — a ratio, typed `a : b` or `a : b : c`
   * in a box each, named here in order. `domain` then applies to each.
   *
   * Stored as ONE number, each box given as many decimal digits as the
   * domain's largest value needs and never fewer than two (inputBase,
   * joinInputs / splitInputs in lib/skills/investigation.ts), so the history,
   * the table, the chips and `coverage` all keep working on numbers. Every
   * function given a value here gets the joined number and splits it, with
   * the same base.
   */
  inputs?: readonly string[]
  /**
   * With `inputs`: the boxes are separate AMOUNTS in this unit, not a ratio —
   * each is named and followed by the unit ("flour = [ ] g"), with no colons
   * between. Proportion's two stocks are not a ratio, and colons said they were.
   *
   * One unit per box, in order, when the boxes are different KINDS of amount:
   * a rate and a time, "rate = [ ] % a year  time = [ ] years" (growth and
   * decay, 2026-12-07).
   */
  inputUnit?: string | readonly string[]
  /**
   * With `inputs`: the boxes sit inside a line of maths, "[ ] × 10^[ ]", one
   * entry a box, in order: what is written before it, and whether it is raised
   * as a power is. Two numbers in standard form to add are four boxes, the
   * third with ' + ' before it (standard form, 2026-12-22). The names in
   * `inputs` are then for error messages and screen readers only.
   *
   * `fraction` draws this box and the next one as a fraction, the first over
   * the second, in the fraction box (components/lesson/FractionInput.tsx). It
   * says which fraction it is, for a screen reader: "first fraction" (adding
   * fractions, 2027-01-02).
   */
  inputLayout?: readonly { before?: string; raised?: true; fraction?: string }[]
  /**
   * A rule the boxes must keep TOGETHER, which no one box's domain can say —
   * Cara needing more parts than Amy. null when the value is fine, else what
   * to tell the student. Values it refuses are not part of the control.
   */
  valid?: (v: number) => string | null
}

/**
 * One typed answer in a `numbers` prediction.
 *
 * Typed, not picked, where options would let the student check each finished
 * answer against common sense instead of working one out (inverse proportion's
 * section 3, review 2026-12-11). Each wrong value gets its own response, so a
 * trap is answered as itself and anything else gets `other`.
 */
export type TypedPart = {
  /** Before the box: "days to paint the school =". */
  label: string
  /** After the box, so nobody types it in: "days". */
  unit?: string
  answer: number
  /** Said under this box when it is right. */
  right: string
  /** Particular wrong values, each response opening with its own value. */
  traps: readonly { value: number; response: string }[]
  /** Any other wrong value, given the value as typed so it can open with it. */
  other: (typed: string) => string
}

/** The commitment, made before anything moves. */
export type Prediction = {
  prompt: string
  /**
   * What the question gives, one thing to a line, set out in a box under the
   * prompt: "First term | 4", "Rule | multiply by 2, then add 3". For a
   * question whose facts ran together in a sentence (review, 2026-12-31).
   */
  given?: readonly { name: string; value: string }[]
  /**
   * Answered on the grid, or from options.
   *
   * The grid form is graded by checkGridDraw — the same function that marks a
   * grid_draw part — so a prediction is marked by the machinery that already
   * marks drawings, not by a comparison written for this page.
   *
   * `wrong` lives here because its shape depends on the kind. A choice has one
   * response PER OPTION, aligned with `options` and '' at `correct` — the same
   * convention as a conclusion slot's `diagnosis` — so the verdict talks about
   * the answer the student actually picked, not every distractor at once. A
   * grid placement can land anywhere, so it gets a single response.
   *
   * Never scolds: a wrong response says what the chosen answer actually was
   * (the percentage read as pounds, one step short, the other direction). The
   * working itself belongs in `explain`, not here.
   */
  on:
    | { kind: 'grid'; grid: RenderedGrid; expect: readonly GridPoint[]; wrong: string }
    | {
        kind: 'choice'
        options: readonly string[]
        correct: number
        wrong: readonly string[]
      }
    | { kind: 'numbers'; parts: readonly TypedPart[] }
  /** The verdict when they got it right: short, because `explain` follows. */
  right: string
  /**
   * How to work it out, shown under the verdict whether they were right or
   * wrong — a lucky guess needs the working as much as a miss does. One line
   * per step, each rendered on its own line.
   *
   * In THIS draw's numbers, never the general rule. Stating the rule here
   * would hand over the answer to the conclusion sentence two steps later,
   * which is the student's to put into words. A teacher works an example on
   * the board before asking the class what the rule is; this is the example.
   */
  explain: readonly string[]
  /**
   * The figure shown AFTER committing, with the answer on it.
   *
   * This is the moment the whole predict step exists for: the student has
   * said where the line will cross, and now sees whether it does. Without it
   * the page takes their guess, prints a sentence and moves on — the figure
   * that would settle it disappears at exactly the point it becomes useful.
   *
   * Its `elements` are the canonical answer, drawn ghosted via
   * `showCanonical`, and the student's own placement is drawn over the top.
   * A choice prediction has nothing of the student's to put back on a figure.
   * For a `numbers` one it takes the place of the stage's own `figure`: the
   * nth term's arrows, with "+ 4" on them where there were question marks.
   */
  reveal?: RenderedGrid
}

/**
 * The word for the thing the student has just built.
 *
 * Shown AFTER `because`, never before: a name lands on a concept that already
 * exists. The slots above deliberately say "how much y changes for every 1
 * across" rather than "the gradient", so the word arrives as a label for
 * something they hold rather than as the lesson itself.
 *
 * `elsewhere` is the field doing the unusual work and is not decoration — a
 * road sign's 1-in-5 gradient is the same rise over run the student has been
 * measuring. The repo already has the principle, from the one-line gloss added
 * to the set-notation stems: this is the one place our content should say more
 * than the paper does.
 */
export type Naming = {
  /**
   * The card's label. 'Definition' when omitted — set it when what the card
   * holds is not a definition. Percentage change's last section names an idea
   * worth carrying away ("changes in a row multiply"), not a term the exam
   * uses, and labelling that a definition dressed up a phrase as vocabulary.
   */
  label?: string
  /** 'the gradient' */
  term: string
  /** What they have just built, pointing at their own table. */
  means: string
  /** The same word doing work outside mathematics. */
  elsewhere: string
  /** How the paper words it, so the term is recognisable in an exam. */
  onThePaper: string
  /**
   * A formula triangle drawn under `means`: `top` over `left` and `right`,
   * with the three ways of covering one letter and the formula each gives.
   */
  triangle?: { top: string; left: string; right: string }
  /** A picture under `means`, for `elsewhere` to talk about: the spiral a Fibonacci sequence draws. */
  figure?: RenderedGrid
}

/** One slot in the conclusion sentence. */
export type Slot = {
  options: readonly string[]
  correct: number
  /**
   * Per wrong option, what to say. Indexed with `options`; the correct
   * option's entry is unused and authored as ''.
   */
  diagnosis: readonly string[]
  /**
   * Per wrong option, the misconception id from data/misconceptions.ts.
   *
   * '' where none fits — never mint one to fill a gap, which is the
   * taxonomy's own rule. A tagged wrong answer reaches the teacher's Common
   * mistakes surface, so this is worth getting right.
   */
  misconception: readonly string[]
}

/**
 * One bar as the student has set it: how many letter pieces, then the number
 * on the end (0 for none). One number, not a list: pieces added one at a time
 * drew 3 + 4 as two pieces and let an x land after the number, neither of
 * which the rest of the section ever says (review, 2026-12-01).
 */
export type BuiltSide = { letters: number; number: number }

/** Two bars as the student has set them, top then bottom. */
export type BuiltBars = { top: BuiltSide; bottom: BuiltSide }

/**
 * Bars the student builds for an equation: on each bar, how many letter
 * pieces and what number, then checked. The figure redraws as they go.
 */
export type BarBuild = {
  /** What to build: "Now build the bars for 2x + 5 = 17 yourself." */
  prompt: string
  /** The letter on the pieces, "x". */
  letter: string
  /**
   * The bars as set. Until they are `right`, a letter piece is drawn at a
   * length that means nothing: the student cannot know how long x is, so the
   * picture should not know either — drawn true, it showed bars that were
   * wrong as visibly wrong before they were checked (review, 2026-12-01).
   * Once right, the pieces stretch to the length the equation makes them.
   */
  render: (bars: BuiltBars, right: boolean) => RenderedGrid
  /** What is wrong with the bars as set, or null when they are right. */
  mark: (bars: BuiltBars) => string | null
  /** Said once they are right. */
  right: string
}

export type Stage = {
  /**
   * A few words naming what this stage is about — "Up, then down". Shown after
   * the stage number ("Stage 4 · Up, then down") and on the numbered section
   * buttons, which otherwise said only "4". Short, and no full stop: it is a
   * heading, not a sentence.
   */
  title: string
  /**
   * Higher-tier content only. A student who has said they sit Foundation can
   * finish the investigation without it: "Finish" comes at the end of the last
   * section they need, and this one stays open as an extra. Everyone else —
   * Higher, or no tier stated — meets it as usual (inverse proportion's graph,
   * review 2026-12-11).
   */
  higher?: boolean
  /**
   * What the section is FOR, above the question, where that is not plain from
   * the question itself — a section that teaches a decision rather than a
   * method (inverse proportion's "direct or inverse", review 2026-12-12).
   */
  intro?: string
  /** What to notice. One sentence, above the figure. */
  ask: string
  /**
   * `ask` for a student who arrived at this section directly, without the
   * one before (docs/audit/33, D2) — the same question and the same numbers,
   * minus the "we now know" or "now the other way" that leans back on a
   * section they have not seen. Only where `ask` leans back; a test holds that.
   */
  coldAsk?: string
  /**
   * Phrases that open another lesson: "the function machines lesson" in
   * substitution, which carries on from it (review, 2026-12-18). In a new tab,
   * so this one keeps its place. A phrase is in `ask` (and `coldAsk`), or in
   * `conclude.because` for a lesson the rule leads on to — indices' ladder
   * carrying on below 2⁰ into the negative powers (2026-12-21), or in a
   * block's `after`, for a section with no rule (sequences' last, 2027-01-01).
   * Each phrase must be in exactly one of them, once, and the skill must have
   * an investigation; a test holds both.
   */
  links?: readonly { text: string; skillId: string }[]
  /**
   * The axes every figure in this stage is drawn on.
   *
   * Absent on a stage that draws nothing — there are no axes to put a table
   * on. Required as soon as the stage has a figure, a grid prediction or a
   * drawing control, and the test suite holds it to that.
   */
  axes?: { x: RenderedAxis; y: RenderedAxis }
  /**
   * A fixed figure for a stage with nothing to vary.
   *
   * A stage with a `control` builds its figure from the drawn history, and a
   * grid prediction carries its own. A stage that is neither — the pilot's
   * third, where the student READS a line rather than building one — still
   * needs something on screen, or its options refer to a graph that is not
   * there.
   */
  figure?: RenderedGrid
  /**
   * A figure built up a step at a time BEFORE anything is asked, with Back
   * and Next and a caption per step, so the student sees where the picture
   * comes from before being asked about it — an equation's bars drawn piece
   * by piece (review, 2026-12-01). The prediction opens once the last step
   * has been reached. Its last step stands in for `figure`.
   */
  build?: {
    steps: readonly string[]
    render: (step: number) => RenderedGrid
    /**
     * Then the student builds a picture of their own, the same way, before
     * the prediction opens: watching bars built is not the same as building
     * them (review, 2026-12-01). See `BarBuild`.
     */
    yours?: BarBuild
  }
  /**
   * The commitment before anything moves. Absent on a section that does not
   * open with a guess — one that opens on a worked example, say — which then
   * needs `blocks` (a test holds that).
   */
  predict?: Prediction
  /** Absent on a stage with nothing to vary — stage 3 of the pilot. */
  control?: Control
  /** Absent when there is no control to tabulate. */
  observe?: {
    headers: readonly string[]
    /**
     * Print the headers as written, not in the page's small capitals. For a
     * header with letters in it as algebra: "5a − 2b" in capitals reads as
     * 5A − 2B, a different expression (substitution, 2026-12-18).
     */
    asWritten?: true
  }
  /**
   * Other kinds of step, in order, after the prediction and the control (when
   * there are any) and before the rule (when there is one). See `Block`.
   *
   * The first five investigations gave every section one shape — predict, try
   * it, rule, check — and it suits a section whose idea is a RELATIONSHIP, seen
   * by changing a number. It suits a procedure less (a novice learns one better
   * from a worked example than from guessing), and a decision less still
   * (review, 2026-11-29). A section now takes the steps its idea needs.
   */
  blocks?: readonly Block[]
  /**
   * The rule, in a sentence with blanks. Absent on a section with no rule worth
   * stating in one — which then finishes when its last block does.
   */
  conclude?: {
    /**
     * The sentence, split at the slots: N + 1 chunks around N slots.
     *
     * Split rather than templated, because a template needs a parser and the
     * only thing it would buy is writing the sentence on one line.
     */
    sentence: readonly string[]
    slots: readonly Slot[]
    /** Why — shown once every slot is right. */
    because: string
    /**
     * The same reason in algebra, on its own line under `because`.
     *
     * The words carry the idea and the line carries the proof; a student who
     * has the first still has to meet the second, because the exam is written
     * in it.
     */
    algebra?: string
    /**
     * One sentence introducing `algebra`, above it.
     *
     * Without it the block arrives as bare symbols: a student who has just
     * read the reason in words has no way of knowing whether the lines under
     * it are a restatement, a proof or a new rule to memorise — and the
     * second one introduces y₁ and y₂, which nothing else on the page has
     * used.
     */
    algebraLead?: string
  }
  /** Shown with `because`. Optional. */
  naming?: Naming
  /**
   * Applied questions closing the section, shown AFTER `naming` so the
   * student meets the word before being asked to use it.
   *
   * Answering one wrong never blocks the section: the student sees the
   * authored trap's explanation, and may take the same question on fresh
   * numbers.
   */
  check?: readonly Check[]
  /**
   * Something true that the slots had to flatten in order to have one answer.
   *
   * Shown with `because`, asked about never. Stage 1's is that moving a line
   * up by k is the same line as moving it left by k over m — the option set
   * cannot admit it, and a student who noticed deserves to see it named rather
   * than marked wrong.
   */
  aside?: { head: string; body: string }
}

// ─────────────────────────────────────────────────────────────────────────────
// Blocks — the other kinds of step a section can be made of.
//
// Each one is still marked: the student picks a line, a reason or an answer,
// or types a number, and is told whether it is right. What changes is where the
// idea comes from — a worked example to study, a solution with a slip in it, or
// two methods side by side — rather than a guess and a number to vary.
//
// Built for solving equations (the sixth investigation), where the idea is a
// METHOD: lines of working, each one an equation. A line is prose, so it may
// use the page's markup ({x/4} is a stacked fraction).
// ─────────────────────────────────────────────────────────────────────────────

/** One line of working: the move made, and the line it leaves. */
export type WorkingLine = {
  /** Beside the line once it is there: 'Subtract 5 from both sides'. */
  move: string
  /** '3x = 15' */
  line: string
}

/** A next line offered that does not follow from the one before. */
export type WrongLine = {
  line: string
  /** Said when it is picked: what that line did instead. Never scolds. */
  why: string
  /** From data/misconceptions.ts, or '' where none fits. */
  misconception: string
}

/**
 * One line of a solution, and how the student meets it.
 *
 * With no `ask` the line is SHOWN when the student asks for the next one: a
 * worked example. 'choose' — the student picks the next line from it and the
 * `wrong` lines (shuffled) before it appears. 'type' — the line is shown with
 * one number missing, `before` [box] `after`, and the student types it (or
 * an expression, or a clock time).
 * Mixing them is a faded example: the first lines shown, the rest theirs.
 */
export type SolveStep = WorkingLine & {
  /**
   * A second example starts at this step: its question, 'Simplify 3x × 2x',
   * shown under an "Example 2" heading with a rule above it, so two examples
   * in one part are seen to be two (review, 2026-12-18). Never on the first
   * step, nor on a step the student is asked.
   */
  opens?: string
  /**
   * With `opens`: the second example's own picture, under its question, moving
   * on as the block's `figure` does with `at` still counting every line of the
   * block. One question's bars are marked in one picture and the next one's in
   * another, beside the lines that read them (simple charts, 2026-12-23).
   */
  opensFigure?: (at: number) => RenderedGrid
  ask?:
    /**
     * `prompt` replaces "Which line comes next?" where the lines are not lines of working: an order picked one at a time.
     *
     * `yesNo` is the right answer to a yes-or-no `prompt`. The buttons then say Yes and No, always in that order,
     * and `line` is what the answer leaves behind; `wrong` holds the other answer (standard form's "can you just
     * add?", review, 2026-12-27).
     *
     * `sort` is for a thing to sort into one of a few kinds: the buttons say the kinds, always in `kinds` order,
     * `is` being the right one and each wrong line's `kind` the others (sequences' "square, triangular or neither?").
     */
    | {
      kind: 'choose'
      prompt?: string
      yesNo?: 'Yes' | 'No'
      sort?: { kinds: readonly string[]; is: string }
      wrong: readonly (WrongLine & { kind?: string })[]
    }
    | TypeNumberAsk
    | TypeExpressionAsk
    | TypeClockAsk
    | TypeStandardFormAsk
    | TypeFractionAsk
    | DrawBarAsk
    | RuleAsk
}

/**
 * A step whose box takes a sequence's term-to-term rule in the student's own
 * words: "subtract 7", "- 7", "take away seven" (review, 2026-12-31, after the
 * powers ladder, whose rules are typed the same way). `terms` are the terms on
 * screen, which a wrong rule is tried on (lib/skills/typedRule.ts).
 */
export type RuleAsk = {
  kind: 'rule'
  before: string
  op: '×' | '÷' | '+' | '−'
  by: number
  terms: readonly number[]
}

/** A wrong answer worth naming, with what it did and its misconception ('' where none fits). */
export type NamedWrong<V> = { value: V; why: string; misconception: string }

/** A typed step whose box takes a number. */
export type TypeNumberAsk = {
  kind: 'type'
  expression?: undefined
  clock?: undefined
  standardForm?: undefined
  fraction?: undefined
  before: string
  answer: number
  after: string
  /** Wrong numbers worth naming, with what each one did. Anything else gets the move. */
  wrong?: readonly NamedWrong<number>[]
  /**
   * What any other wrong number is told, in place of the move, where the move
   * would give the answer away: "4 × 4 × 4 = 64" beside ∛64 is the right move
   * once the line is in, but said to a wrong 5 it hands over the 4 (review,
   * 2026-12-24). A question about the step, with no answer in it.
   */
  nudge?: string
}

/**
 * A typed step whose box takes an algebraic expression, marked by the bank's
 * own grader in its simplest form: `12ba` is `12ab`, and `3a + 2b + a` is equal
 * but not simplified yet (simplifying expressions, 2026-12-16). `answer` is
 * written as the line shows it — `6x² + 2x` — and each named wrong one too, so
 * `5ba` is answered as `5ab` is (lib/skills/typedExpression.ts).
 */
export type TypeExpressionAsk = {
  kind: 'type'
  expression: true
  clock?: undefined
  standardForm?: undefined
  fraction?: undefined
  before: string
  answer: string
  after: string
  wrong?: readonly NamedWrong<string>[]
}

/**
 * A typed step whose box takes a time on the 24-hour clock, read as minutes
 * past midnight: `9:05` and `09:05` are the same answer (time calculations,
 * 2026-12-19). `answer` is written as the line shows it, `22:15`, and each
 * named wrong one as a student would type it: `10:15` (the 12-hour clock
 * left), or `21:75`, which is no time at all but is what an hour of 100
 * minutes gives (lib/skills/clockTime.ts).
 */
export type TypeClockAsk = {
  kind: 'type'
  clock: true
  expression?: undefined
  standardForm?: undefined
  fraction?: undefined
  before: string
  answer: string
  after: string
  wrong?: readonly NamedWrong<string>[]
}

/**
 * A typed step whose box takes a number in standard form, laid out as two
 * boxes, "□ × 10^□": the number, and a small raised one for the power
 * (standard form, 2026-12-20). Compared exactly, so 3.2 × 10⁵ is right, 32 ×
 * 10⁴ is the right value not yet in standard form, and 3.2 × 10⁴ is wrong.
 * `answer` is written as the line shows it, `3.2 × 10⁵`, and each named wrong
 * one too, matched only as written: `4.5 × 10⁴` names the sign left off, and
 * `45 × 10³` is not it (lib/skills/standardForm.ts).
 */
export type TypeStandardFormAsk = {
  kind: 'type'
  standardForm: true
  expression?: undefined
  clock?: undefined
  fraction?: undefined
  before: string
  answer: string
  after: string
  wrong?: readonly NamedWrong<string>[]
}

/**
 * A typed step whose box takes a fraction, laid out as two boxes stacked over
 * a fraction line: the top number (numerator) and the bottom number
 * (denominator), so nobody has to type a / (simplifying fractions, 2027-01-02).
 * Compared as whole numbers, so 3/4 is right and, where the step wants its
 * simplest form (the default), 6/8 is the right size not yet simplified: a
 * try, answered as that. `simplest: false` takes any equal fraction, for a
 * working line that comes before the simplifying. `answer` is written as it
 * goes inside the page's braces, `3/4` (the line shows `{3/4}`), and each
 * named wrong one too, matched exactly as written before anything is
 * compared by size (lib/skills/typedFraction.ts).
 */
export type TypeFractionAsk = {
  kind: 'type'
  fraction: true
  expression?: undefined
  clock?: undefined
  standardForm?: undefined
  before: string
  answer: string
  after: string
  wrong?: readonly NamedWrong<string>[]
  /** Only the fraction in its lowest terms is right. Default true. */
  simplest?: boolean
}

/**
 * A step whose answer is a bar DRAWN on the chart, in place of the picture
 * above the working (simple charts, 2026-12-23). `grid` is the chart in the
 * site's own `bars` mode, its one element the bar wanted, and the drawing is
 * marked by the checker that marks a grid_draw question. Each named wrong one
 * is a height, in the chart's own units (lib/skills/barDrawing.ts).
 */
export type DrawBarAsk = {
  kind: 'draw'
  /** Beside the Check button: 'Draw the bar for Thu on the chart'. */
  prompt: string
  grid: RenderedGrid
  wrong?: readonly NamedWrong<number>[]
}

/** A choice with one right option, a response per wrong one, and their misconceptions. */
export type BlockChoice = {
  prompt: string
  options: readonly string[]
  correct: number
  /** Per option, '' at `correct`. */
  wrong: readonly string[]
  /** Per option, '' at `correct` and wherever none fits. */
  misconception: readonly string[]
}

export type Block =
  /** A solution, line by line: a worked example, a faded one, or the student's own. */
  | {
      kind: 'solve'
      /** The step's heading after its number: 'Worked example', 'Your turn'. */
      label: string
      /** Above the equation: what to notice, or what to do. */
      intro: string
      /** The equation being solved. */
      start: string
      steps: readonly SolveStep[]
      /** Said once the last line is in. */
      after?: string
      /**
       * Draw the lines as bars (lib/skills/equationBars.ts): each side as
       * pieces of the letter and numbers, at the letter's true value, so a
       * true line has two bars of one length and a slip does not (review,
       * 2026-12-01). A line that cannot be a bar says why instead.
       */
      bars?: { letter: string }
      /**
       * The paper's picture of the working, moving on with it: the figure
       * when `at` lines are in, from 0 (only the question) to steps.length.
       * Drawn above the working, where `bars` would be, for the same reason:
       * the choices under the newest line stay put (worked-example stop,
       * 2026-12-15 — a bar model cut into a fraction's parts).
       */
      figure?: (at: number) => RenderedGrid
      /**
       * A picture that is part of the QUESTION: the chart to read. One picture,
       * not one a step, so it cannot fill in with the working, and a question
       * on its own may have it (lib/skills/workedExample.ts, unscaffolded).
       * Never beside `figure`, which is help.
       */
      chart?: RenderedGrid
      /**
       * After two wrong tries at a typed step, offer to show the line. A
       * worked-example stop teaches by example: a student stuck on one line
       * is shown it and carries on, as the ladder does (doc 35, §4).
       */
      showMe?: boolean
      /**
       * Each move is the teacher's explanation of its line, a sentence or two,
       * so it sits under the line at reading size rather than beside it as a
       * short grey note (review, 2026-12-16: the first worked example).
       */
      explained?: boolean
    }
  /**
   * Someone's solution with one slip in it. The student finds the FIRST wrong
   * line, then says what went wrong there, then sees it put right.
   */
  | {
      kind: 'mistake'
      label: string
      intro: string
      start: string
      lines: readonly WorkingLine[]
      /** The picture the question is about, under it: the chart Jo read. */
      chart?: RenderedGrid
      /** The index into `lines` of the first line that does not follow. */
      wrongAt: number
      /**
       * Per line, said when the student picks it and it is NOT the slip — why
       * it is fine, or why it follows from the slip before it. '' at `wrongAt`.
       */
      notHere: readonly string[]
      reason: BlockChoice
      /** The slip put right and the answer checked, one line each. */
      fix: readonly string[]
      /**
       * Draw the lines as bars (lib/skills/equationBars.ts): each side as
       * pieces of the letter and numbers, at the letter's true value, so a
       * true line has two bars of one length and a slip does not (review,
       * 2026-12-01). A line that cannot be a bar says why instead.
       */
      bars?: { letter: string }
    }
  /** Two (or more) solutions of the same equation, side by side, and a question about them. */
  | {
      kind: 'compare'
      label: string
      intro: string
      start: string
      methods: readonly { name: string; lines: readonly WorkingLine[] }[]
      question: BlockChoice
      /** Shown once answered, right or wrong, one line each. */
      explain: readonly string[]
      /**
       * Draw the lines as bars (lib/skills/equationBars.ts): each side as
       * pieces of the letter and numbers, at the letter's true value, so a
       * true line has two bars of one length and a slip does not (review,
       * 2026-12-01). A line that cannot be a bar says why instead.
       */
      bars?: { letter: string }
    }
  /**
   * A ratio table with one new column, filled in a step at a time, each step
   * marked before the next opens:
   *
   *   1. the first row of the new column — how many people it is for, the
   *      number the question asks about;
   *   2. the multiplier from the given column to the new one;
   *   3. every other row's value.
   *
   * The new column always comes from the given one (review, 2026-11-30). An
   * earlier version let the student build columns by any route — × or ÷ from
   * any column, or two added — and it was too open: which column to start
   * from was a choice nobody needed, and "multiply by what?" was asked before
   * the student had said where they were going. Now the target comes first,
   * and the multiplier is theirs to find.
   */
  | {
      kind: 'ratioTable'
      label: string
      intro: string
      /** One per row, the first being the one asked for first: 'people', 'flour'. */
      rows: readonly { name: string; unit: string }[]
      /** The given column, one value per row. */
      start: readonly number[]
      /** The first row of the new column: the number the question asks about. */
      target: number
      /**
       * Then a column of the student's own: they choose the first row (any
       * whole number up to `max`, not one already in the table), and find the
       * multiplier and the other rows the same way (review, 2026-11-30).
       */
      own?: { max: number }
      /**
       * Last, a column read backwards: `amount` is given in row `row`, and the
       * student finds the multiplier from the recipe's amount, then the first
       * row — how many people that amount is for (review, 2026-12-01). The
       * people must come out whole, and the multiplier must stop.
       */
      back?: { row: number; amount: number }
      /** Once the column is right: other ways to the same column, one line each. */
      after: readonly string[]
    }
  /**
   * The powers of one base as a ladder, highest at the top, each row typed by
   * the student (review, 2026-12-04 — it replaced a place-value chart whose
   * strict grid of digits confused more than it showed, and could not hold
   * another base):
   *
   *   1. the `up` rows, in order, each written out as the base multiplied by
   *      itself: b² = b × b = [box], then the row above it, and so on;
   *   2. in words or symbols, what takes a row to the one ABOVE it — then,
   *      only once that is right, to the one BELOW;
   *   3. the `down` rows, one at a time below the lowest typed: b¹ as one b
   *      on its own, like the rows above it, then from b⁰ on each worked as
   *      the row above ÷ the base, where there are no b's left to multiply.
   *
   * lib/skills/ladder.ts marks every step and reads the free text.
   */
  | {
      kind: 'ladder'
      label: string
      intro: string
      base: number
      /** The powers typed first, going up, from the one on screen at the start: [2, 3, 4]. */
      up: readonly number[]
      /** Then the powers carried on downward, from the row below the lowest of `up`: [1, 0, −1]. */
      down: readonly number[]
      /**
       * The rules asked for, in order — both by default. A ladder after the
       * first may ask only the way it is going: down, for another base.
       */
      rules?: readonly ('up' | 'down')[]
    }
  /**
   * One row of a ladder — base⁰ = 1 to base¹ = base, × base in one go — split
   * into `parts` equal steps, each multiplying by the same number (review,
   * 2026-12-04). The student finds that number, then types each row in
   * between: 9^½ = 1 × 3. Two equal steps that make × 9 are × 3 twice, which is
   * why a power of ½ is a square root — and three, a cube root.
   *
   * lib/skills/ladder.ts marks it. `base` must be a perfect square or cube.
   */
  | {
      kind: 'split'
      label: string
      intro: string
      base: number
      parts: 2 | 3
      /** Said once the last row is in. */
      after: string
    }
  /**
   * A function machine the student builds for an expression, then runs
   * (substitution, review 2026-12-18 — the line-by-line "Your turn" showed a
   * machine but asked for a whole line of working, so the machine was only
   * ever watched). In two passes, each box marked before the next opens:
   *
   *   1. what each box does, in order: the operation picked, its number typed;
   *   2. the number coming out of each box, for the letter's value.
   *
   * The machine above is drawn from what is found so far, unknown boxes
   * dashed. lib/skills/machineBlock.ts marks it.
   */
  | {
      kind: 'machine'
      label: string
      intro: string
      /** The expression and the letter's value: "5 + 2y, when y = 4". */
      start: string
      /** The letter's value, going in. */
      input: number
      /** The letter, so the number going in is labelled "y = 4" and not a bare 4. */
      letter: string
      /** The boxes, in order, each + − × or ÷. */
      ops: readonly Op[]
      /** Per box, wrong boxes worth naming; each `why` opens with the box as written: "+ 5 first…". */
      wrongBoxes: readonly (readonly NamedWrong<Op>[])[]
      /** Per box, said after any other wrong box: where to look, with no number in it. */
      otherBox: readonly string[]
      /** Per box, wrong numbers coming out of it worth naming, the boxes being right. */
      wrongValues: readonly (readonly NamedWrong<number>[])[]
      /** Said once the last number is in. */
      after: string
    }
  /**
   * A pattern carried on past where it is comfortable (substitution, review
   * 2026-12-19 — the try-it before it let the student choose b and filled the
   * table in for them, so all they did was watch). One letter goes down a row
   * at a time; the student works out each row, then partway down says how the
   * answer changes from row to row, then carries on — through 0 and below.
   * lib/skills/patternBlock.ts marks it.
   */
  | {
      kind: 'pattern'
      label: string
      intro: string
      /** What every row shares: "4a − 3b, with a = 5". */
      start: string
      /**
       * The letter that changes down the rows, each row labelled "b = 2". Absent:
       * the rows are bare sums, labelled by their own line ("4 × (−1)").
       */
      letter?: string
      /** Top to bottom: the letter's value, the line with it in, and its answer. */
      rows: readonly {
        value: number
        line: string
        answer: number
        /** Wrong answers worth naming; each `why` opens with the value. */
        wrong: readonly NamedWrong<number>[]
      }[]
      /** How many rows are worked before the change between rows is asked for. */
      stepAfter: number
      step: {
        prompt: string
        /** The change from one row to the next: + 3. */
        op: Op
        wrong: readonly NamedWrong<Op>[]
        /** Said after any other change: where to look, with no number in it. */
        other: string
      }
      /** Said once the last row is in. */
      after: string
    }

export type Investigation = {
  /** Must exist in data/skills.ts. */
  skillId: string
  title: string
  /**
   * What the student will DO in it, finishing "There's an investigation for
   * this one — …" on the card after a wrong answer (components/practice/
   * TeachingPrompt.tsx). One sentence, in the second person, ending with a
   * full stop. Per investigation because the card used to say "you draw the
   * graphs yourself" under every one, and only the first draws graphs.
   */
  invite: string
  /**
   * What this is and what they will be able to do, said TO them.
   *
   * The second thing on the page, so it is doing the work an opening does:
   * `lead` says what the topic IS and where it turns up, and `points` are
   * what they will be able to do, one per bullet. A paragraph of four
   * outcomes run together reads as a wall and gets skipped — which is the
   * same reason an exercise book has a list of objectives at the top.
   *
   * Each point opens with ONE measurable verb from Bloom's taxonomy
   * (lib/skills/bloom.ts) — "calculate", "explain", "deduce", never "understand"
   * or "look at… and say" — and the list as a whole reaches past procedure:
   * every section ends with the student stating a rule, which is
   * understanding, and the outcomes should say so. Tests hold all three.
   *
   * It was once a note to the author about why the concept needs varying
   * rather than telling, which meant the page opened by talking about "the
   * student" to the student.
   */
  outcomes: {
    lead: string
    points: readonly string[]
  }
  /**
   * Shown as a banner at the top of the page, before anything else.
   *
   * Per INVESTIGATION rather than per route, because the route is shared: the
   * straight-line pilot is finished enough to show people, and a notice over
   * it would undersell it. A new one being worked on says so in its own
   * words, and deleting the line is how it stops being under construction.
   */
  underConstruction?: string
  parameters: ParameterSpec
  /** The stages for one draw. Called once per visit. */
  build: (p: Params) => readonly Stage[]
  /**
   * PUBLISHED question ids on this skill, walked one at a time through
   * /practice/question/[id] — real grader, real attempts, real mastery.
   *
   * An authored list rather than a practice run on purpose: skill-focused
   * practice is a PAID focus mode (app/practice/page.tsx sends free and
   * anonymous students to /student/upgrade), and the students an investigation
   * exists for are exactly the ones who would bounce off it. Individual
   * question pages work signed out, with attempts held in localStorage and
   * migrated on login. Opening the paid mode to them is a pricing decision,
   * not part of this scope.
   *
   * Empty is legal: the page then links to practice on the skill instead,
   * which is the honest fallback while the bank has nothing suitable.
   */
  transferQuestionIds: readonly string[]
  /**
   * Which section teaches each published question on this skill, 1-based,
   * so that a wrong answer on it can open THAT section (docs/audit/33, D1).
   *
   * A section's own checks map to it without being listed here. `null` says,
   * on purpose, that no section teaches the question — its hard part is
   * another skill (simplifying a ratio, bounds, similar solids) — and the card
   * then offers the investigation from the start, as it always did.
   * scripts/audit-question-sections.ts lists any published question on the
   * skill that is neither a check nor listed, so none goes unmapped silently.
   */
  questionSections?: Readonly<Record<string, number | null>>
}

/** An investigation with its parameters drawn, ready to render. */
export type ResolvedInvestigation = {
  skillId: string
  title: string
  params: Params
  stages: readonly Stage[]
  transferQuestionIds: readonly string[]
}

// ─────────────────────────────────────────────────────────────────────────────
// The check at the end of a section.
//
// The conclusion sentence teaches, but it is weak evidence: two slots of two
// options means a student guessing blind states the whole rule correctly one
// time in four. A couple of applied questions afterwards is what turns "they
// clicked the right words" into "they can use it", and it gives per-section
// measurement, which the end-of-investigation transfer question cannot.
//
// These are QUESTIONS FROM THE BANK, not questions authored here. An earlier
// version wrote its own, which duplicated content the bank already had and
// threw away everything that makes a bank question good: drawn parameters, the
// verification harness, and the authored traps that name WHY a particular
// wrong answer is wrong and carry the misconception id feeding the teacher's
// Common mistakes surface. Where no suitable question exists, the fix is to
// author one into the bank — where every other surface can use it too — rather
// than to write a private one here.
// ─────────────────────────────────────────────────────────────────────────────

export type Check = {
  /** A PUBLISHED question id. A check that cannot load is simply not shown. */
  questionId: string
  /**
   * Harder than the section needs, and labelled as such.
   *
   * A student who cannot do it has still understood the section; saying so on
   * the question is what stops it reading as a failure.
   */
  challenge?: boolean
  /**
   * Said to the student above the question, when the question asks for
   * something the section has not shown them.
   *
   * Not the same as `challenge`. A challenge is harder than the section needs;
   * this is a question the section's idea covers but whose method it never
   * demonstrated — the same relationship read backwards, say. Asking it without
   * saying so reads as "you should have known this", so the page says it first.
   */
  note?: string
  /**
   * Why this question closes this section. Author-facing only: it is the note
   * that stops someone swapping in a question about the wrong half of the
   * skill, which is easy to do when one skill covers gradient AND intercept.
   */
  because: string
  /**
   * More text whose numbers the check must not simply repeat, besides the
   * section's ask: numbers the section's blocks worked through. Indices
   * section 3 has Ravi's cube root and the student's own, and its check drew
   * the same ∛27 or ∛216 again (review, 2026-12-21).
   */
  avoidNumbersOf?: string
  /**
   * Only draws with a negative number in the answer. For a section on
   * negatives whose bank question is wider than it: the nth term's section 3
   * could draw 4n + 3, which section 1 already covers (review, 2027-01-02).
   * The question itself is untouched, so practice still has every draw.
   */
  negativeAnswer?: boolean
}
