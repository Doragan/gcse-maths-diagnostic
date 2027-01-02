import { checkGridDraw, type GridPoint } from '../questions/gridDraw'
import type {
  Block, BlockChoice, Control, Investigation, Params, ParameterSpec, ResolvedInvestigation, SolveStep, Stage,
  TypedPart,
} from '../../data/investigations/types'

// ─────────────────────────────────────────────────────────────────────────────
// The rules an investigation runs by, kept out of the page so they can be
// tested without rendering anything — the same split briefingQuiz.ts makes for
// the briefing's decisions.
// ─────────────────────────────────────────────────────────────────────────────

/** Every combination of a parameter spec's values, constraint applied. */
export function allDraws(spec: ParameterSpec): Params[] {
  const names = Object.keys(spec.values)
  let draws: Params[] = [{}]
  for (const name of names) {
    const next: Params[] = []
    for (const partial of draws) {
      for (const v of spec.values[name]) next.push({ ...partial, [name]: v })
    }
    draws = next
  }
  return spec.valid ? draws.filter(spec.valid) : draws
}

/**
 * One draw, at random from the legal ones.
 *
 * Rejection-free by construction: allDraws has already applied the constraint,
 * so a spec whose rule excludes everything fails loudly here rather than
 * looping. The harness walks allDraws in full, so nothing a student can be
 * given is unverified.
 */
export function drawParams(spec: ParameterSpec, random: () => number = Math.random): Params {
  const legal = allDraws(spec)
  if (legal.length === 0) throw new Error('parameter spec has no legal draw')
  return legal[Math.floor(random() * legal.length) % legal.length]
}

/** An investigation with its numbers chosen, ready to render. */
export function resolveInvestigation(
  inv: Investigation,
  random: () => number = Math.random,
): ResolvedInvestigation {
  return resolveAt(inv, drawParams(inv.parameters, random))
}

/**
 * The investigation at one draw already chosen: everything resolveInvestigation
 * does after picking the numbers.
 *
 * Split out so the tests can walk every draw from one allDraws list. Reaching
 * draw k through resolveInvestigation re-enumerates the whole space for each
 * draw (drawParams calls allDraws), which made those walks quadratic: 720
 * straight-line draws cost ~0.75s of enumeration alone.
 */
export function resolveAt(inv: Investigation, params: Params): ResolvedInvestigation {
  const seed = `${inv.skillId}|${JSON.stringify(params)}`
  return {
    skillId: inv.skillId,
    title: inv.title,
    params,
    stages: inv.build(params).map((stage, i) => shuffleChoices(stage, `${seed}|${i}`)),
    transferQuestionIds: inv.transferQuestionIds,
  }
}

/**
 * A fixed shuffle of 0…n−1 for this seed: the same draw always gets the same
 * order, so options never move under a student mid-visit, while different
 * draws get different orders.
 */
export function seededOrder(n: number, seed: string): number[] {
  // FNV-1a for the seed, then xorshift for the stream.
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h = h || 1
  const next = () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return (h >>> 0) / 4294967296
  }
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

/**
 * The stage as a student sees it: every set of options in a fixed shuffle.
 *
 * Both investigations are AUTHORED with the right answer first — every choice
 * prediction and almost every rule blank — and a reviewer noticed the pattern:
 * the answer to every selection was the first option. Shuffled here, once per
 * draw, so authoring keeps its readable convention and no student meets it.
 *
 * Everything indexed by option moves with it: a prediction's per-option wrong
 * responses, and a slot's diagnoses and misconception ids.
 */
export function shuffleChoices(stage: Stage, seed: string): Stage {
  let predict = stage.predict
  const on = predict?.on
  if (predict && on?.kind === 'choice') {
    const o = seededOrder(on.options.length, `${seed}|predict`)
    predict = {
      ...predict,
      on: {
        ...on,
        options: o.map(k => on.options[k]),
        correct: o.indexOf(on.correct),
        wrong: o.map(k => on.wrong[k]),
      },
    }
  }
  const conclude = stage.conclude && {
    ...stage.conclude,
    slots: stage.conclude.slots.map((slot, s) => {
      const o = seededOrder(slot.options.length, `${seed}|slot${s}`)
      return {
        ...slot,
        options: o.map(k => slot.options[k]),
        correct: o.indexOf(slot.correct),
        diagnosis: o.map(k => slot.diagnosis[k]),
        misconception: o.map(k => slot.misconception[k]),
      }
    }),
  }
  const blocks = stage.blocks && shuffleBlocks(stage.blocks, seed)
  return {
    ...stage,
    ...(predict ? { predict } : {}),
    ...(conclude ? { conclude } : {}),
    ...(blocks ? { blocks } : {}),
  }
}

/**
 * Blocks as a student sees them. They are authored right-answer-first too: a
 * reason or a question's options move here, and a choose step's lines when the
 * page asks for them. Shared with the worked-example stop
 * (lib/skills/workedExample.ts), whose blocks are the same blocks.
 */
export function shuffleBlocks<B extends Block>(blocks: readonly B[], seed: string): B[] {
  return blocks.map((b, k): B => {
    if (b.kind === 'mistake') return { ...b, reason: shuffleChoice(b.reason, `${seed}|block${k}`) }
    if (b.kind === 'compare') return { ...b, question: shuffleChoice(b.question, `${seed}|block${k}`) }
    return b
  })
}

/** A block's choice in a fixed shuffle, with its responses moved alongside. */
function shuffleChoice(c: BlockChoice, seed: string): BlockChoice {
  const o = seededOrder(c.options.length, seed)
  return {
    ...c,
    options: o.map(k => c.options[k]),
    correct: o.indexOf(c.correct),
    wrong: o.map(k => c.wrong[k]),
    misconception: o.map(k => c.misconception[k]),
  }
}

/** One line offered at a choose step: the line, and what to say when it is picked. */
export type LineOption = {
  line: string
  right: boolean
  why: string
  misconception: string
  /** The button's words, where they are not the line itself: a yes-or-no question, or a kind to sort into. */
  label?: string
}

/**
 * The lines a 'choose' step offers, the right one among them, in a fixed
 * shuffle for this seed — authored right-first, like every other option set.
 * Yes and No are never shuffled: Yes first. Nor are kinds to sort into. Empty for a step that is not a choice.
 */
export function lineOptions(step: SolveStep, seed: string): LineOption[] {
  if (step.ask?.kind !== 'choose') return []
  const all: LineOption[] = [
    { line: step.line, right: true, why: '', misconception: '' },
    ...step.ask.wrong.map(w => ({ line: w.line, right: false, why: w.why, misconception: w.misconception })),
  ]
  const { yesNo, sort, wrong } = step.ask
  if (sort) {
    const kindOf = [sort.is, ...wrong.map(w => w.kind)]
    return sort.kinds.map(kind => ({ ...all[kindOf.indexOf(kind)], label: kind }))
  }
  if (yesNo) {
    const labelled = all.map((o): LineOption => ({ ...o, label: o.right === (yesNo === 'Yes') ? 'Yes' : 'No' }))
    return labelled[0].label === 'Yes' ? labelled : labelled.reverse()
  }
  return seededOrder(all.length, seed).map(k => all[k])
}

/**
 * What to say to a number typed at a 'type' step, or '' when it is right.
 * A wrong number someone named gets its own response; any other gets the move,
 * so the student is never left with only "no" — or the step's nudge, where the
 * move has the answer in it. A test holds every step of every lesson and worked
 * example to that, on every draw (investigationBlocks.test.ts).
 */
export function typedResponse(step: SolveStep, typed: number): { right: boolean; why: string; misconception: string } {
  // An expression step is marked by expressionReply (lib/skills/typedExpression.ts),
  // a clock time by clockReply (lib/skills/clockTime.ts), and standard form by
  // standardFormReply (lib/skills/standardForm.ts), and a fraction by fractionReply
  // (lib/skills/typedFraction.ts).
  if (step.ask?.kind !== 'type' || step.ask.expression || step.ask.clock || step.ask.standardForm || step.ask.fraction) return { right: false, why: '', misconception: '' }
  if (Math.abs(typed - step.ask.answer) < 1e-9) return { right: true, why: '', misconception: '' }
  const named = step.ask.wrong?.find(w => Math.abs(w.value - typed) < 1e-9)
  if (named) return { right: false, why: named.why, misconception: named.misconception }
  return { right: false, why: step.ask.nudge ?? `${step.move}, then work out the new number.`, misconception: '' }
}

/**
 * Whether a predicted drawing is right, graded by the same function that marks
 * a grid_draw part rather than by a comparison written for this page.
 */
export function predictionCorrect(
  stage: Stage,
  placed: readonly GridPoint[],
): boolean {
  const on = stage.predict?.on
  if (on?.kind !== 'grid') return false
  // A grid prediction is marked against the stage's own step sizes, so a
  // stage carrying one must carry axes too.
  if (!stage.axes) return false
  const result = checkGridDraw(
    [...placed],
    on.grid.elements,
    'points',
    on.grid.tolerance,
    { xStep: stage.axes.x.step, yStep: stage.axes.y.step },
  )
  return result.correct
}

/**
 * A typed answer as a number, or null for a box that is empty or not a number.
 * Commas are thousands separators; a unit is never expected, as it sits after
 * the box.
 */
export function typedNumber(s: string): number | null {
  const t = s.replace(/,/g, '').trim()
  if (t === '') return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

/** Equal to the part's answer, or to a trap's value, allowing for floating point. */
const same = (a: number, b: number) => Math.abs(a - b) < 1e-9

/**
 * Marks a typed prediction: right only when every box is. Each box gets its
 * own response, shown under it — a trap answered as itself, any other wrong
 * value by `other`, a right one by `right` — since one paragraph about two
 * answers read as a muddle (review 2026-12-12). Null until every box holds a
 * number.
 */
export function markTyped(
  parts: readonly TypedPart[],
  typed: readonly string[],
): { right: boolean; parts: { right: boolean; text: string }[] } | null {
  const values = parts.map((_, k) => typedNumber(typed[k] ?? ''))
  if (values.some(v => v === null)) return null
  const marked = parts.map((part, k) => {
    const v = values[k]!
    if (same(v, part.answer)) return { right: true, text: part.right }
    const trap = part.traps.find(x => same(v, x.value))
    return { right: false, text: trap ? trap.response : part.other((typed[k] ?? '').trim()) }
  })
  return { right: marked.every(m => m.right), parts: marked }
}

/**
 * What is still missing before the rule may be stated, or null when nothing is.
 *
 * A stage with no control has nothing to cover, so its conclusion opens as
 * soon as the prediction is in.
 */
export function concludeGate(stage: Stage, drawn: readonly number[]): string | null {
  if (!stage.control) return null
  return stage.control.coverage(drawn)
}

/** Why a typed value cannot be drawn, or null when it can. */
/**
 * How much one box is worth in a several-box control's stored value: room for
 * the largest number its domain allows, and never less than two digits a box.
 *
 * Fixed at two digits once, which capped every box at 99 — fine for a ratio,
 * and no use for grams (proportion section 4 takes two stocks up to 1,500 g).
 */
export const baseFor = (max: number): number => Math.max(100, 10 ** String(Math.ceil(max)).length)
export const inputBase = (control: Pick<Control, 'domain'>): number => baseFor(control.domain.max)

/** A several-box control's numbers as the one value its history stores: `base` a box. */
export const joinInputs = (values: readonly number[], base = 100): number =>
  values.reduce((v, x) => v * base + x, 0)
/** The numbers back out of a several-box control's value. */
export function splitInputs(v: number, n: number, base = 100): number[] {
  const out: number[] = []
  for (let k = 0; k < n; k++) { out.unshift(v % base); v = Math.floor(v / base) }
  return out
}

/**
 * The tried values in the order the table lists them: the order tried, unless
 * the control says otherwise (`order`). A value tried twice is listed once.
 */
export function tableOrder(control: Control, drawn: readonly number[]): number[] {
  const once = [...new Set(drawn)]
  return control.order === 'descending' ? once.sort((x, y) => y - x) : once
}

/**
 * What else a section has put on screen by the time its check is drawn, besides
 * its question, one piece at a time: each row of the student's own table, each
 * worked block, the card and the aside right above the check. Only the question
 * was compared, so a check could draw the card's own example (ratio's "2/5 of a
 * class are boys") and have its answer on screen (review, 2026-12-24).
 *
 * Pieces, not one text: a check is refused when every number in it is in ONE
 * of them. Pooled, the numbers of a whole section refused fresh questions that
 * only shared small numbers with it — "y = 2x + 5" under a 2 in one place and a
 * 5 in another — and left two checks with no draw at all (measured on the bank).
 */
export function sectionShows(stage: Stage, drawn: readonly number[]): string[] {
  const c = stage.control
  const rows = !c ? [] : c.rows ? c.rows(drawn) : tableOrder(c, drawn).map(v => c.row?.(v) ?? [])
  const blocks = (stage.blocks ?? []).map(b => {
    if (b.kind === 'solve') return [b.start, ...b.steps.map(s => s.line)].join('\n')
    if (b.kind === 'mistake') return [b.start, ...b.lines.map(l => l.line), ...b.fix].join('\n')
    if (b.kind === 'compare') return [b.start, ...b.methods.flatMap(m => m.lines.map(l => l.line))].join('\n')
    return ''
  })
  const n = stage.naming
  return [
    ...rows.map(r => r.join(' ')),
    ...blocks,
    // The card's paragraphs one by one: pooled, "3² = 9 and 3⁻² = 1/9" and
    // "Write 5⁻² as a fraction" left fractional indices' check nothing to draw.
    ...(n ? [n.term, n.means, n.elsewhere, n.onThePaper] : []),
    ...(stage.aside ? [`${stage.aside.head}\n${stage.aside.body}`] : []),
  ].filter(t => t !== '')
}

/** Every value a control allows: each number of its domain, or each set of them that is valid. */
export function controlValues(control: Control): number[] {
  const { min, max, step } = control.domain
  const one: number[] = []
  for (let v = min; v <= max + 1e-9; v += step) one.push(+v.toFixed(6))
  if (!control.inputs) return one
  let sets: number[][] = [[]]
  for (let k = 0; k < control.inputs.length; k++) sets = sets.flatMap(s => one.map(x => [...s, x]))
  const base = inputBase(control)
  return sets.map(s => joinInputs(s, base)).filter(v => !control.valid?.(v))
}

/**
 * The value a typed entry stands for, once rejectValue has passed it. A
 * several-box control's entry is its boxes joined with ":", in order.
 */
export function triedValue(stage: Stage, raw: string): number {
  if (!stage.control?.inputs) return Number(raw.trim())
  return joinInputs(raw.split(':').map(x => Number(x.trim())), inputBase(stage.control))
}

/** "boys and girls", "Amy, Ben and Cara". */
const listOf = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export function rejectValue(stage: Stage, raw: string): string | null {
  const control = stage.control
  if (!control) return 'Nothing to change on this one.'
  if (control.inputs) {
    const names = control.inputs
    const parts = raw.split(':')
    if (names.some((_, k) => (parts[k] ?? '').trim() === '')) return `Type a number for each of ${listOf(names)}.`
    for (let k = 0; k < names.length; k++) {
      const why = rejectNumber({ ...control, name: names[k] }, parts[k].trim())
      if (why) return why
    }
    return control.valid?.(triedValue(stage, raw)) ?? null
  }
  const trimmed = raw.trim()
  if (trimmed === '') return `Type a number for ${control.name} first.`

  return rejectNumber(control, trimmed)
}

/** One number checked against a control's domain, named as `control.name`. */
function rejectNumber(control: Control, trimmed: string): string | null {
  const v = Number(trimmed)
  if (!Number.isFinite(v)) return `${trimmed} is not a number.`

  const { min, max, step } = control.domain
  if (v < min || v > max) {
    // The reason only where there is a line to keep on the axes: a bar model
    // or a ratio has none, and the clause read as nonsense there.
    const why = control.render && (control.verb ?? 'draw') === 'draw' ? ', so the line stays on these axes' : ''
    return `Keep ${control.name} between ${fmtNum(min)} and ${fmtNum(max)}${why}.`
  }
  // Rounded before comparing: 0.1 + 0.2 arithmetic makes an exact multiple
  // test reject values the domain plainly allows.
  const steps = v / step
  if (Math.abs(steps - Math.round(steps)) > 1e-9) {
    return step === 1
      ? `Whole numbers only for ${control.name} here.`
      : `Use steps of ${fmtNum(step)} for ${control.name}.`
  }
  return null
}

/** A number with a real minus sign. */
function fmtNum(n: number): string {
  return String(n).replace('-', '−')
}

/**
 * The drawn history after a value is added.
 *
 * A repeat is not appended — it makes the existing line live again. Otherwise
 * a student who types 3 twice gets two identical rows in the table and the
 * coverage rule counts a value it has already seen.
 */
export function addValue(drawn: readonly number[], v: number): { drawn: number[]; current: number } {
  const at = drawn.indexOf(v)
  if (at > -1) return { drawn: [...drawn], current: at }
  return { drawn: [...drawn, v], current: drawn.length }
}

/**
 * Moving the figure to try `k`: the try on screen until now becomes the one
 * shown before it — unless it is the same value, when nothing has changed.
 *
 * The figure compares with the try the student was LOOKING AT, not the one
 * typed last: after trying 2, 6 and 4, going back to 2 and then to 6 has to
 * compare 6 with 2. Reading "last" off the order typed compared it with 4.
 * Indices into the history are stable: `addValue` only ever appends.
 */
export function showTry(
  drawn: readonly number[],
  current: number,
  before: number | undefined,
  k: number,
): { current: number; before: number | undefined } {
  const shown = drawn[current]
  if (shown === undefined || shown === drawn[k]) return { current: k, before }
  return { current: k, before: current }
}

/** Which slots are answered, and whether the sentence is complete and right. */
export function sentenceState(
  stage: Stage,
  picks: Readonly<Record<number, number>>,
): { complete: boolean; correct: boolean; firstWrong: number } {
  const slots = stage.conclude?.slots ?? []
  let firstWrong = -1
  let complete = true
  slots.forEach((slot, i) => {
    const pick = picks[i]
    if (pick === undefined) { complete = false; return }
    if (pick !== slot.correct && firstWrong === -1) firstWrong = i
  })
  return { complete, correct: complete && firstWrong === -1, firstWrong }
}

/**
 * Whether a block is finished, from what the student has done in it: `at`
 * lines in for a solution; the slip found and its reason right for a mistake;
 * the question answered, right or wrong, for a comparison — like a prediction,
 * committing is the point, and a wrong answer gets the explanation too.
 */
export function blockDone(
  block: Block,
  st: { at: number; found: boolean; reasoned: boolean; answered: boolean; reached?: boolean },
): boolean {
  if (block.kind === 'solve') return st.at >= block.steps.length
  if (block.kind === 'mistake') return st.found && st.reasoned
  if (block.kind === 'ratioTable' || block.kind === 'ladder' || block.kind === 'split' || block.kind === 'machine'
    || block.kind === 'pattern') {
    return st.reached === true
  }
  return st.answered
}

// ─── A ratio table, one new column a step at a time ──────────────────────────

type RatioTable = Extract<Block, { kind: 'ratioTable' }>

/** A number as a table shows it: real minus, no trailing float noise. */
const cell = (v: number) => String(+v.toFixed(6)).replace('-', '−')

/**
 * What a student typed, as a number: a decimal, or a fraction written
 * "3/2" or "12 ÷ 8". A multiplier like 12 ÷ 8 is worth typing as it is. Null
 * for anything else.
 */
export function readNumber(raw: string): number | null {
  const s = raw.trim().replace(/[−–]/g, '-')
  if (s === '') return null
  const frac = /^(-?\d+(?:\.\d+)?)\s*[/÷]\s*(\d+(?:\.\d+)?)$/.exec(s)
  if (frac) {
    const den = Number(frac[2])
    return den === 0 ? null : Number(frac[1]) / den
  }
  const v = Number(s)
  return Number.isFinite(v) ? v : null
}

/**
 * Whether what a student typed is a sum written out — "11+7", "18 ÷ 3",
 * "2 × (4 + 1)" — rather than a number: only digits, points, brackets, spaces
 * and the four operations, with an operation between two numbers. A "work it
 * out" box answers that with "work it out", where a number box used to throw
 * the "+" away and do nothing at all (review, 2026-12-01).
 */
export function typedSum(raw: string): boolean {
  const s = raw.trim()
  return /^[\d\s.()+\-−×*x÷/]+$/.test(s) && /\d\)?\s*[-−+×*x÷/]\s*\(?\d/.test(s)
}

/** A response to one typed box: right, and if not, why not and which mistake. */
export type TableReply = { right: boolean; why: string; misconception: string }
const RIGHT: TableReply = { right: true, why: '', misconception: '' }
const close = (a: number, b: number) => Math.abs(a - b) < 1e-6
/** Whether a number stops within two decimal places. */
const stops = (x: number) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9
/** The multiplier from n to m as it should be read: 1.5, or "4 ÷ 6" where it never stops. */
export const multiplierText = (m: number, n: number) => (stops(m / n) ? cell(m / n) : `${cell(m)} ÷ ${cell(n)}`)

/**
 * The backwards column, step 1: the multiplier from the recipe's amount in
 * `back.row` to the amount given. Named: the division the wrong way round,
 * and the difference between the amounts.
 */
export function tableBackMultiplierResponse(table: RatioTable, typed: number): TableReply {
  if (!table.back) return { right: false, why: '', misconception: '' }
  const { row, amount } = table.back
  const was = table.start[row]
  const { name, unit } = table.rows[row]
  const u = unit ? ` ${unit}` : ''
  if (close(typed, amount / was)) return RIGHT
  if (close(typed, was / amount)) {
    return {
      right: false,
      why: `${cell(typed)} is ${cell(was)} ÷ ${cell(amount)}, the recipe's ${name} over this column's — the wrong `
        + `way round. What do you multiply ${cell(was)}${u} by to get ${cell(amount)}${u}?`,
      misconception: 'divided_the_wrong_way_round',
    }
  }
  if (close(typed, amount - was)) {
    return {
      right: false,
      why: `${cell(typed)}${u} is how much MORE ${name} there is — Sam's way. How many TIMES as much is `
        + `${cell(amount)}${u} as ${cell(was)}${u}?`,
      misconception: 'added_instead_of_operating',
    }
  }
  return {
    right: false,
    why: `${cell(was)} × ${cell(typed)} is ${cell(was * typed)}, not ${cell(amount)}. What do you multiply `
      + `${cell(was)}${u} by to get ${cell(amount)}${u}?`,
    misconception: '',
  }
}

/**
 * The backwards column, step 2: the first row — the recipe's, times the same
 * multiplier. Named: stopping at the multiplier, and dividing by it.
 */
export function tableBackPeopleResponse(table: RatioTable, typed: number): TableReply {
  if (!table.back) return { right: false, why: '', misconception: '' }
  const { row, amount } = table.back
  const [n] = table.start
  const k = amount / table.start[row]
  const first = table.rows[0].name
  const { name } = table.rows[row]
  if (close(typed, n * k)) return RIGHT
  if (close(typed, k)) {
    return {
      right: false,
      why: `${cell(typed)} is the multiplier — the right thing to find first. The recipe is for ${cell(n)} ${first}: `
        + `multiply them by it too.`,
      misconception: 'stopped_at_an_intermediate',
    }
  }
  if (close(typed, n / k)) {
    return {
      right: false,
      why: `${cell(typed)} divides the ${cell(n)} ${first} by the multiplier. The ${first} change by the same `
        + `multiplier as the ${name}: multiply, don't divide.`,
      misconception: 'divided_the_wrong_way_round',
    }
  }
  return {
    right: false,
    why: `The ${first} are multiplied by the same number as the ${name}: ${cell(n)} × ${multiplierText(amount, table.start[row])}.`,
    misconception: '',
  }
}

/**
 * The student's own column: any whole number of the first row from 1 to
 * `own.max`, other than the recipe's and the question's (those columns are
 * already there).
 */
export function tableOwnTargetResponse(table: RatioTable, typed: number): TableReply {
  const unit = table.rows[0].name
  const max = table.own?.max ?? 0
  if (!Number.isInteger(typed) || typed < 1 || typed > max) {
    return { right: false, why: `Choose a whole number of ${unit} from 1 to ${max}.`, misconception: '' }
  }
  if (typed === table.start[0] || typed === table.target) {
    return { right: false, why: `There is a column for ${typed} ${unit} already. Choose a different number.`, misconception: '' }
  }
  return RIGHT
}

/** Step 1: the first row of the new column — the number the question asks about. */
export function tableTargetResponse(table: RatioTable, typed: number): TableReply {
  if (close(typed, table.target)) return RIGHT
  const unit = table.rows[0].name
  if (close(typed, table.start[0])) {
    return {
      right: false,
      why: `${cell(typed)} ${unit} is the recipe you have. The new column is for the number of ${unit} in the question.`,
      misconception: '',
    }
  }
  return { right: false, why: `Read the question again: how many ${unit} is it asking about?`, misconception: '' }
}

/**
 * Step 2: the multiplier from the given column to the new one, the new first
 * row ÷ the old. Named: the division the wrong way round, and the difference
 * — how many MORE, which is Sam's way.
 */
export function tableMultiplierResponse(table: RatioTable, typed: number, m: number = table.target): TableReply {
  const [n] = table.start
  if (close(typed, m / n)) return RIGHT
  const unit = table.rows[0].name
  // A multiplier that does not stop, rounded: right in spirit, but the amounts
  // need it exact. Said, not marked as a mistake.
  if (!stops(m / n) && Math.abs(typed - m / n) < 0.01) {
    return {
      right: false,
      why: `${cell(typed)} is ${cell(m)} ÷ ${cell(n)} rounded, and it does not stop. Type it as a division, `
        + `${cell(m)} ÷ ${cell(n)}, so the amounts come out exact.`,
      misconception: '',
    }
  }
  if (close(typed, n / m)) {
    return {
      right: false,
      why: `${cell(typed)} is ${cell(n)} ÷ ${cell(m)}, the old ${unit} over the new — the wrong way round. `
        + `What do you multiply ${cell(n)} by to get ${cell(m)}?`,
      misconception: 'divided_the_wrong_way_round',
    }
  }
  if (close(typed, m - n)) {
    return {
      right: false,
      why: `${cell(typed)} is how many MORE ${unit} there are — Sam's way. How many TIMES as many is ${cell(m)} as ${cell(n)}?`,
      misconception: 'added_instead_of_operating',
    }
  }
  return {
    right: false,
    why: `${cell(n)} × ${cell(typed)} is ${cell(n * typed)}, not ${cell(m)}. What do you multiply ${cell(n)} by to get ${cell(m)}?`,
    misconception: '',
  }
}

/**
 * Step 3: row `row` of the new column, the given value times the multiplier.
 * Named: Sam's way (the change in the first row added on), and the multiplier
 * used the wrong way round.
 */
export function tableCellResponse(table: RatioTable, row: number, typed: number, m: number = table.target): TableReply {
  const [n] = table.start
  const was = table.start[row]
  if (close(typed, (was * m) / n)) return RIGHT
  const { name } = table.rows[row]
  const first = table.rows[0].name
  const gap = m - n
  if (close(typed, was + gap)) {
    return {
      right: false,
      why: `${cell(typed)} ${gap > 0 ? 'adds' : 'takes off'} ${cell(Math.abs(gap))}, the change in ${first} — `
        + `Sam's mistake. Multiply the ${name} by the same number as the ${first}.`,
      misconception: 'added_instead_of_operating',
    }
  }
  if (close(typed, (was * n) / m)) {
    return {
      right: false,
      why: `${cell(typed)} divides by the multiplier instead of multiplying. The new column is ${cell(m)} ${first}: `
        + `multiply the ${name} the same way.`,
      misconception: 'divided_the_wrong_way_round',
    }
  }
  return {
    right: false,
    why: `Multiply the ${name} by the same number as the ${first}: ${cell(was)} × ${multiplierText(m, n)}.`,
    misconception: '',
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Section checks
// ─────────────────────────────────────────────────────────────────────────────

/** Has every check on this stage been attempted at least once? */
export function checksAttempted(
  stage: Stage,
  answered: Readonly<Record<number, boolean>>,
): boolean {
  const checks = stage.check ?? []
  // A CHALLENGE never holds anyone up. It is flagged as harder than the
  // section needs precisely so that not doing it is a fair outcome, and
  // requiring it anyway contradicts the label the student is reading.
  return checks.every((c, i) => c.challenge === true || answered[i] === true)
}

/**
 * Is this section finished — rule stated, and every check had a go?
 *
 * "Had a go", not "got right": the investigation is low stakes by design and a
 * student stuck on a check is exactly the one who must not be trapped on the
 * page.
 */
export function stageComplete(
  stage: Stage,
  ruleCorrect: boolean,
  answered: Readonly<Record<number, boolean>>,
): boolean {
  return ruleCorrect && checksAttempted(stage, answered)
}

/**
 * The step numbers a stage actually has.
 *
 * Numbered from what is PRESENT rather than from a fixed list. A stage with
 * nothing to vary has no "draw your own" step, and with the numbers hard-coded
 * that stage ran 1, 3, 4 — which reads as a step that failed to load rather
 * than one that does not exist. 0 means the step is absent.
 */
export function stepNumbers(stage: Stage): {
  yours: number; predict: number; draw: number; blocks: number[]; rule: number; check: number
} {
  let n = 0
  return {
    yours: stage.build?.yours ? ++n : 0,
    predict: stage.predict ? ++n : 0,
    draw: stage.control ? ++n : 0,
    blocks: (stage.blocks ?? []).map(() => ++n),
    rule: stage.conclude ? ++n : 0,
    check: (stage.check ?? []).length ? ++n : 0,
  }
}

// ─── Arriving at one section ─────────────────────────────────────────────────
//
// A wrong answer can open the ONE section that teaches its mistake, rather than
// the whole investigation from the start (docs/audit/33). The page reads that
// from its URL: ?section=3&from=<the question's id>.

/** A section opened directly: which (0-based), and the question that sent the student, if any. */
export type SectionEntry = { section: number; from: string | null }

const QUESTION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The section a URL's query asks for, or null for the normal start.
 *
 * `section` is 1-based, as the page numbers them. Anything out of range, or not
 * a whole number, is the normal start rather than an error. `from` is kept only
 * when it is a question id: it becomes a link back, so nothing else is trusted.
 */
export function parseSectionEntry(search: string, stageCount: number): SectionEntry | null {
  const query = new URLSearchParams(search)
  const n = Number(query.get('section'))
  if (!Number.isInteger(n) || n < 1 || n > stageCount) return null
  const from = query.get('from')
  return { section: n - 1, from: from && QUESTION_ID.test(from) ? from : null }
}

/**
 * Whether section `i` may be opened: the first always, any whose previous
 * section is complete, and — when the student arrived at a section directly —
 * every section up to that one, so the earlier ones can be read but are not
 * required (docs/audit/33, D2). Sections after it open as they always have.
 */
export function sectionOpen(i: number, previousComplete: boolean, entry: SectionEntry | null): boolean {
  return i === 0 || previousComplete || (entry !== null && i <= entry.section)
}

/**
 * Where the button at the foot of a complete section goes: the next section,
 * or from the last one, the first section not yet complete — and 'finish' only
 * when every section is. "Last section done" used to mean finished, which a
 * student who came straight to the last section would have been, having done
 * none of the others.
 *
 * `optional`: sections this student need not do — Higher-only ones for a
 * student sitting Foundation (Stage.higher). They are stepped over and never
 * hold up 'finish', but stay open to anyone who goes to them.
 */
export function nextSection(
  i: number,
  complete: readonly boolean[],
  optional: readonly boolean[] = [],
): number | 'finish' {
  for (let k = i + 1; k < complete.length; k++) if (!optional[k]) return k
  const gap = complete.findIndex((c, k) => !c && !optional[k])
  return gap === -1 ? 'finish' : gap
}

/** Sections a student need not do: the Higher-only ones, for a student who sits Foundation. */
export function optionalSections(stages: readonly { higher?: boolean }[], tier: 'foundation' | 'higher' | null): boolean[] {
  return stages.map(s => !!s.higher && tier === 'foundation')
}

// ─── Which section teaches a question ────────────────────────────────────────

/** What an investigation's sections are, read once: titles, checks and rule tags. */
type SectionFacts = { titles: string[]; checks: Map<string, number>; claims: Map<string, Set<number>> }
const factsCache = new WeakMap<Investigation, SectionFacts>()

function sectionFacts(inv: Investigation): SectionFacts {
  const hit = factsCache.get(inv)
  if (hit) return hit
  // Titles and checks do not change with the draw; every draw is walked
  // anyway, so a check that only some draws carry is still found.
  const draws = allDraws(inv.parameters)
  const titles = inv.build(draws[0]).map(s => s.title)
  const checks = new Map<string, number>()
  const claims = new Map<string, Set<number>>()
  for (const p of draws) {
    inv.build(p).forEach((stage, i) => {
      for (const c of stage.check ?? []) if (!checks.has(c.questionId)) checks.set(c.questionId, i)
      const claim = (tag: string) => { if (tag) claims.set(tag, (claims.get(tag) ?? new Set()).add(i)) }
      for (const slot of stage.conclude?.slots ?? []) slot.misconception.forEach(claim)
      // A block's tags say what the section teaches as much as a rule's do.
      for (const b of stage.blocks ?? []) {
        if (b.kind === 'solve') {
          for (const s of b.steps) {
            if (s.ask?.kind === 'choose') s.ask.wrong.forEach(w => claim(w.misconception))
            if (s.ask?.kind === 'type' || s.ask?.kind === 'draw') s.ask.wrong?.forEach(w => claim(w.misconception))
          }
        } else if (b.kind === 'machine') {
          for (const ws of [...b.wrongBoxes, ...b.wrongValues]) ws.forEach(w => claim(w.misconception))
        } else if (b.kind === 'pattern') {
          for (const r of b.rows) r.wrong.forEach(w => claim(w.misconception))
          b.step.wrong.forEach(w => claim(w.misconception))
        } else if (b.kind === 'mistake' || b.kind === 'compare') {
          (b.kind === 'mistake' ? b.reason : b.question).misconception.forEach(claim)
        }
      }
    })
  }
  const facts = { titles, checks, claims }
  factsCache.set(inv, facts)
  return facts
}

/** Each section's title, in order. */
export const sectionTitles = (inv: Investigation): readonly string[] => sectionFacts(inv).titles

/**
 * The section (0-based) that teaches what went wrong on `questionId`, or null
 * for the investigation from the start (docs/audit/33, D1).
 *
 * In order:
 *   1. the matched trap's misconception, when exactly ONE section's rule is
 *      tagged with it — the most specific thing known about the mistake;
 *   2. the question, when it is one of a section's own checks;
 *   3. the question in the investigation's authored `questionSections`.
 * Tags alone cannot do the work: most wrong answers carry none, and most tags
 * belong to several sections (measured in doc 33).
 */
export function sectionForQuestion(
  inv: Investigation,
  questionId: string,
  misconception?: string | null,
): number | null {
  const { titles, checks, claims } = sectionFacts(inv)
  const claimed = misconception ? claims.get(misconception) : undefined
  if (claimed?.size === 1) return [...claimed][0]
  const check = checks.get(questionId)
  if (check !== undefined) return check
  const authored = inv.questionSections?.[questionId]
  if (authored == null) return null
  return authored >= 1 && authored <= titles.length ? authored - 1 : null
}

/**
 * Board mode, from ?board=1: a section put in front of a class on a projector
 * (docs/audit/34, increment 1). Exactly "1", so a stray parameter never
 * quietly turns a student's page into a teacher's.
 */
export const parseBoardMode = (search: string): boolean => new URLSearchParams(search).get('board') === '1'

/**
 * How much bigger board mode draws the page in a window `width` px wide: up to
 * 1.35×, so the back row can read it, but never wider than the window, so a
 * section is never cut off at the right. The page is 760px wide, plus 32px of
 * gutter; below that it stays at 1×.
 */
export function boardScale(width: number): number {
  return Math.max(1, Math.min(1.35, (width - 32) / 760))
}
