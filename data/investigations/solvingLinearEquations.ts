import type { Block, BuiltBars, BuiltSide, Investigation, Params, Stage } from './types'
import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { barModelGrid, fitLabel } from '../../lib/skills/investigationFigures'
import { colors } from '../../lib/styles'
import type { BarModel } from '../../lib/skills/investigationFigures'

// ─────────────────────────────────────────────────────────────────────────────
// Solving linear equations — the sixth investigation, and the first whose
// sections are not all one shape.
//
// The first five gave every section the same four steps: predict, try a value,
// state the rule, check. That shape suits an idea that is a RELATIONSHIP, seen
// by changing a number and watching what follows. Solving an equation is a
// METHOD, and a method is learned better from a worked example than from a
// guess — a student who cannot yet solve 3x + 5 = 20 has nothing to predict
// with (review, 2026-11-29). So each section takes the steps its idea needs:
//
//   1. Keeping it balanced — the one idea here that IS a relationship: take the
//      same amount off both sides, and the equation stays true. The old shape:
//      predict, try it, rule.
//   2. Undoing it backwards — a worked example, then one to finish (the first
//      line given), then one of their own: the order of inverse operations.
//   3. Spot the mistake — two solutions with a slip in each, the two the coded
//      papers' traps are full of: a number moved across without its sign
//      changing, and a divide done the wrong way round. Then the rule that
//      catches both: check against the equation you were GIVEN.
//   4. x on both sides — two correct solutions compared, then one of their own:
//      take off the smaller x term, and nothing is negative.
//
// Every line of working is an equation, and the tests read each one back and
// put the solution in (lib/skills/equationLines.ts): the worked lines all hold,
// every wrong line offered fails, and each slip is exactly where it is said to
// be — on every draw.
//
// Brackets and fractions over several terms are left to the Higher briefing:
// the paper's first job there is clearing them, which is expanding_brackets'
// work, not this skill's.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** "Solve ax + b = c" (d1, numeric): section 1's equation, solved; traps the sign and dividing first. */
const Q_TWO_STEP = '66a8b913-93d4-491c-8710-fe6466fdeab1'
/**
 * "Solve x/a + b = c" (d2, numeric) — written for section 2
 * (scripts/draft-linear-equations-divide.ts), in place of the taxi question:
 * that one is in words, and nothing here shows how to make an equation from a
 * story first (review, 2026-12-01). Its traps multiply first, slip the sign,
 * divide again, or stop at x/a. A draft until the reviewer publishes it; an
 * unpublished check simply does not show.
 */
const Q_DIVIDE_THEN_ADD = '318ac128-277e-445a-af52-efabef3ac653'
/**
 * "Solve ax − b = c" (d2, numeric) — written for section 3
 * (scripts/draft-linear-equations.ts). Its traps are section 3's sign slip —
 * the b taken away rather than added — dividing only the ax, and stopping
 * before the divide.
 */
const Q_TAKE_AWAY = '04369be6-719e-4442-8834-e520f3a30aca'
/** "Solve ax + b = cx + d" (d2, numeric): section 4; traps the sign of b and adding the x terms. */
const Q_BOTH_SIDES = 'df13027d-ef98-4a5b-b7bb-6ff701ce9738'

// ─── Writing lines ───────────────────────────────────────────────────────────

/** A number with a real minus sign. */
const n = (v: number) => (v < 0 ? `−${-v}` : String(v))
/** An x term: 3x, x, −x, −3x. */
const xs = (k: number) => (k === 1 ? 'x' : k === -1 ? '−x' : `${n(k)}x`)
/** "+ 5" or "− 5", after a term. */
const plus = (v: number) => (v < 0 ? `− ${-v}` : `+ ${v}`)

// ─── Stage 1: keeping it balanced ────────────────────────────────────────────
//
// Each side of ax + b = c drawn as a bar: a pieces marked x and a piece b long
// on the left, one bar c long on the right — the same length, because that is
// what = says. The student takes the same amount off both and watches the
// equation change around x pieces that never move. Taking off exactly b leaves
// them on their own, and the bottom bar then splits under them into a equal
// parts: the divide, seen.

/**
 * [a, b, x]: ax + b = c with c = ax + b. b ≥ 4, so section 1's "take 2 off"
 * leaves some. x is never b: 3x + 5 = 20 had x = 5, so each x piece was the
 * same length as the 5 beside it and the two read as one (review, 2026-12-01).
 */
const S1 = [[3, 8, 5], [2, 7, 4], [4, 6, 3], [3, 4, 6]] as const

/**
 * [a, b, x] for the bars the student builds next, after watching S1's built
 * (review, 2026-12-01) — paired by index, with a different number of x pieces
 * so it is not a copy. The rest of section 1 is about these: the student's
 * own bars. The same rules as S1: b ≥ 4, x never b, no answer among its numbers.
 */
const S1_YOURS = [[2, 5, 6], [3, 7, 4], [2, 9, 5], [4, 5, 2]] as const

/** 12 squares, the widest the page shows at full size; rows as proportion lays them out. */
const AX: RenderedAxis = { min: 0, max: 72, step: 6, label: '' }
const AY: RenderedAxis = { min: 0, max: 30, step: 6, label: '' }
const BAR_H = 5
const BAR_Y = [20, 7] as const
/** The bars' full length in axis units, whatever c is. */
const BAR_W = 60

/**
 * Colours for the kinds of piece (review, 2026-12-01): an unknown, a number,
 * and an amount being taken away. Every piece keeps its label too, so the
 * colour is never the only way to tell them apart.
 */
const UNKNOWN = colors.primary
const NUMBER = colors.warning
const TAKEN = colors.danger

/**
 * Taking k off both bars, in time. The k shows on the end of each bar as a
 * piece of its own, in red — and only red: what was under it steps aside the
 * moment it shows, or the half-transparent red over the amber read as orange
 * (review, 2026-12-01). Then the red piece shrinks back to the bar's new end,
 * leaving a dashed outline where it was. When the x pieces are left on their
 * own, the bottom bar then splits under them.
 *
 * Taking off MORE than the number added cuts into the x pieces: the red runs
 * past the number into the last x piece, and the left side becomes ax minus
 * something — still true, but the x pieces are no longer whole (review,
 * 2026-12-01: the box allows up to 10, past b, to show it).
 */
const TAKE_SHOW = 0.3
const SHRINK_START = 1.4
const SHRINK_END = 2.2
const SPLIT_AT = 2.5
/** The most the student may take off: past the number added, so too much can be tried. */
const TAKE_MAX = 10

/** The left side once k has been taken off: ax + (b − k), ax alone, or ax − (k − b). */
const leftAfter = (a: number, b: number, k: number) =>
  (k === b ? xs(a) : k < b ? `${xs(a)} + ${b - k}` : `${xs(a)} − ${k - b}`)

/** The equation once k has been taken off both sides. */
const balanced = (a: number, b: number, c: number, k: number) => `${leftAfter(a, b, k)} = ${c - k}`

function balanceBars(a: number, b: number, x: number, k: number, animate: boolean): RenderedGrid {
  const c = a * x + b
  const s = BAR_W / c
  const moving = animate && k > 0
  const cut = (c - k) * s
  /**
   * A piece clipped at the cut: whatever lay under the red steps aside the
   * moment the red shows, so the red is never seen over it.
   */
  const clipped = (from: number, to: number, fill: 'light' | 'shaded', tone: string) => {
    const end = Math.min(to, Math.max(from, cut))
    return {
      from, to: end, fill, tone,
      ...(moving && end < to ? { grow: { from: to - from, start: TAKE_SHOW, end: TAKE_SHOW + 0.001 } } : {}),
    }
  }
  /** What is taken off, on the end of a bar: red, then shrinking back to the new end; then an outline. */
  const taken = (): BarModel['pieces'][number][] => (k > 0
    ? [
        ...(moving ? [{
          from: cut, to: cut, fill: 'shaded' as const, tone: TAKEN, appear: TAKE_SHOW, snap: true,
          grow: { from: k * s, start: SHRINK_START, end: SHRINK_END },
        }] : []),
        { from: cut, to: c * s, fill: 'removed' as const, ...(moving ? { appear: SHRINK_END } : {}) },
      ]
    : [])
  /**
   * The top bar's, when more than b is taken off: the red split where the
   * number ends, and again at every edge between x pieces it runs past. It
   * shrinks off a piece at a time, the number first, at the bottom bar's pace;
   * and what it took from the x pieces stays outlined in red, one outline per
   * x piece, so taking off more than one x shows each x it ate into (review,
   * 2026-12-01).
   */
  const xEnd = a * x * s
  /** When the shrinking end of the top bar passes `p`. */
  const passes = (p: number) => SHRINK_START + ((SHRINK_END - SHRINK_START) * (c * s - p)) / (k * s)
  /** [from, to] of each part taken off the top bar, right to left: the number, then each x piece cut. */
  const parts = (): [number, number][] => {
    const edges = [c * s, xEnd]
    for (let j = a - 1; j >= 0 && j * x * s > cut + 1e-9; j--) edges.push(j * x * s)
    edges.push(cut)
    return edges.slice(1).map((lo, i) => [lo, edges[i]] as [number, number]).filter(([lo, hi]) => hi - lo > 1e-9)
  }
  const takenTop = (): BarModel['pieces'][number][] => (k > b
    ? parts().flatMap(([lo, hi]) => [
        ...(moving ? [{
          from: lo, to: lo, fill: 'shaded' as const, tone: TAKEN, appear: TAKE_SHOW, snap: true,
          grow: { from: hi - lo, start: passes(hi), end: passes(lo) },
        }] : []),
        {
          from: lo, to: hi, fill: 'removed' as const,
          // Red where it came off an x piece; the number's, the usual outline.
          ...(hi <= xEnd + 1e-9 ? { tone: TAKEN } : {}),
          ...(moving ? { appear: SHRINK_END } : {}),
        },
      ])
    : taken())
  const left: BarModel = {
    y: BAR_Y[0],
    height: BAR_H,
    pieces: [
      ...Array.from({ length: a }, (_, j) => clipped(j * x * s, (j + 1) * x * s, 'light', UNKNOWN)),
      clipped(a * x * s, c * s, 'shaded', NUMBER),
      ...takenTop(),
    ],
  }
  const right: BarModel = {
    y: BAR_Y[1],
    height: BAR_H,
    pieces: [clipped(0, c * s, 'shaded', NUMBER), ...taken()],
  }
  const bars: BarModel[] = [left, right]
  const alone = k === b
  if (alone) {
    // The bottom bar cut where the x pieces end: each part is one x.
    bars.push({
      y: BAR_Y[1],
      height: BAR_H,
      pieces: [{ from: 0, to: (c - b) * s, fill: 'empty' }],
      dividers: Array.from({ length: a + 1 }, (_, j) => j * x * s),
      ...(animate ? { appear: SPLIT_AT } : {}),
    })
  }
  const leftSide = k === 0 ? `${xs(a)} + ${b}` : leftAfter(a, b, k)
  // The sides' new names once the bars have shrunk, not before: "3x + 7" over
  // a bar still showing the 8 read as the change already made (seen live).
  const after = moving ? { appear: SHRINK_END } : {}
  // Centred over what is LEFT of each bar: over the whole width, a big take-off
  // put the name on top of its "−10" (seen in the label test).
  const labels: GridLabel[] = [
    { x: fitLabel(cut / 2, `left side: ${leftSide}`, AX), y: BAR_Y[0] + BAR_H, text: `left side: ${leftSide}`, dy: -6, ...after },
    { x: fitLabel(cut / 2, `right side: ${c - k}`, AX), y: BAR_Y[1] + BAR_H, text: `right side: ${c - k}`, dy: -6, ...after },
  ]
  // What is taken off, named over the end of each bar as it shows.
  if (k > 0) {
    for (const y of BAR_Y) {
      labels.push({
        x: fitLabel(((c - k / 2) * s), `−${k}`, AX), y: y + BAR_H, text: `−${k}`, dy: -6,
        ...(moving ? { appear: TAKE_SHOW } : {}),
      })
    }
  }
  // An x piece keeps its name only while it is whole.
  for (let j = 0; j < a; j++) {
    if ((j + 1) * x * s <= cut + 1e-9) labels.push({ x: (j + 0.5) * x * s, y: BAR_Y[0] + BAR_H / 2, text: 'x', dy: 4 })
  }
  if (b - k > 0) {
    labels.push({
      x: (a * x + (b - k) / 2) * s, y: BAR_Y[0] + BAR_H / 2, text: String(b - k), dy: 4,
      ...(moving ? { appear: SHRINK_END } : {}),
    })
  }
  if (alone) {
    for (let j = 0; j < a; j++) {
      labels.push({
        x: (j + 0.5) * x * s, y: BAR_Y[1] + BAR_H / 2, text: String(x), dy: 4,
        ...(animate ? { appear: SPLIT_AT + 0.2 * (j + 1) } : {}),
      })
    }
  } else {
    labels.push({
      x: ((c - k) / 2) * s, y: BAR_Y[1] + BAR_H / 2, text: String(c - k), dy: 4,
      ...(moving ? { appear: SHRINK_END } : {}),
    })
  }
  /** How many x pieces taking off too much ate into. */
  const cutInto = Math.ceil((k - b) / x - 1e-9)
  const working = k === 0
    ? `${xs(a)} + ${b} = ${c}: the bars are the same length`
    : alone
      ? `${xs(a)} = ${c - b}, so each x is ${c - b} ÷ ${a} = ${x}`
      : k > b
        // The equation is over the top bar and in the table; the caption is the warning.
        ? `Too much: the ${k - b} outlined in red came off ${cutInto === 1 ? 'an x piece' : `${cutInto} x pieces`}.`
        : `${k} off both: ${balanced(a, b, c, k)}`
  labels.push({
    x: fitLabel(AX.max / 2, working, AX), y: BAR_Y[1], text: working, dy: 15,
    ...(moving ? { appear: alone ? SPLIT_AT + 0.2 * (a + 1) : SHRINK_END } : {}),
  })
  return barModelGrid({ x: AX, y: AY, bars, labels })
}

/** When each piece of the build-up arrives, in seconds. */
const PIECE_EVERY = 0.35
const GROW_FOR = 0.8

/**
 * The bars built a step at a time, before section 1 asks anything (review,
 * 2026-12-01): first the x pieces, one by one — ax is a lots of the same
 * unknown amount; then the number added on the end; then the other side, a
 * bar grown to the same length, because that is what = says.
 */
function buildBars(a: number, b: number, x: number, step: number): RenderedGrid {
  const c = a * x + b
  const s = BAR_W / c
  const xPieces = Array.from({ length: a }, (_, j) => ({
    from: j * x * s, to: (j + 1) * x * s, fill: 'light' as const, tone: UNKNOWN,
    ...(step === 0 ? { appear: 0.2 + PIECE_EVERY * j } : {}),
  }))
  const left: BarModel = {
    y: BAR_Y[0],
    height: BAR_H,
    pieces: step === 0 ? xPieces : [
      ...xPieces,
      {
        from: a * x * s, to: c * s, fill: 'shaded' as const, tone: NUMBER,
        ...(step === 1 ? { grow: { from: 0, start: 0.2, end: 0.2 + GROW_FOR } } : {}),
      },
    ],
  }
  const bars: BarModel[] = [left]
  const labels: GridLabel[] = []
  const leftHead = step === 0 ? xs(a) : `${xs(a)} + ${b}`
  labels.push({ x: fitLabel(BAR_W / 2, `left side: ${leftHead}`, AX), y: BAR_Y[0] + BAR_H, text: `left side: ${leftHead}`, dy: -6 })
  for (let j = 0; j < a; j++) {
    labels.push({
      x: (j + 0.5) * x * s, y: BAR_Y[0] + BAR_H / 2, text: 'x', dy: 4,
      ...(step === 0 ? { appear: 0.2 + PIECE_EVERY * j } : {}),
    })
  }
  if (step >= 1) {
    labels.push({
      x: (a * x + b / 2) * s, y: BAR_Y[0] + BAR_H / 2, text: String(b), dy: 4,
      ...(step === 1 ? { appear: 0.2 + GROW_FOR } : {}),
    })
  }
  if (step >= 2) {
    bars.push({
      y: BAR_Y[1],
      height: BAR_H,
      pieces: [{ from: 0, to: c * s, fill: 'shaded', tone: NUMBER, grow: { from: 0, start: 0.2, end: 0.2 + GROW_FOR } }],
    })
    labels.push(
      { x: fitLabel(BAR_W / 2, `right side: ${c}`, AX), y: BAR_Y[1] + BAR_H, text: `right side: ${c}`, dy: -6 },
      { x: (c / 2) * s, y: BAR_Y[1] + BAR_H / 2, text: String(c), dy: 4, appear: 0.2 + GROW_FOR },
    )
    const working = `${xs(a)} + ${b} = ${c}: the bars are the same length`
    labels.push({ x: fitLabel(AX.max / 2, working, AX), y: BAR_Y[1], text: working, dy: 15, appear: 0.4 + GROW_FOR })
  }
  // Where both bars end, once there are two: the same place.
  const guides = step >= 2 ? [{ x: c * s, from: BAR_Y[1] - 1, to: BAR_Y[0] + BAR_H + 1 }] : []
  return barModelGrid({ x: AX, y: AY, bars, guides, labels })
}

/**
 * How long an x piece is drawn while the student builds, in axis units: a
 * length that means nothing. Nobody building the bars knows how long x is, so
 * the picture does not show it — drawn true, bars set wrong were visibly the
 * wrong length before they were checked (review, 2026-12-01). Short of every
 * true length, so the stretch once they are right is always seen.
 */
const X_ANY = 5
/** When the x pieces stretch to their true length, once the bars are right. */
const STRETCH_START = 0.3
const STRETCH_END = 1.3

/** A bar as set, written the way the equation writes it: "2x + 5", "2x", "5", "nothing yet". */
function builtSide(side: BuiltSide): string {
  const terms = [...(side.letters ? [xs(side.letters)] : []), ...(side.number ? [String(side.number)] : [])]
  return terms.length ? terms.join(' + ') : 'nothing yet'
}

/**
 * The bars the student is setting for ax + b = c: on each, the x pieces then
 * the number. Numbers are drawn to scale against c; x pieces at X_ANY, since
 * their length is not known. Once `right`, the x pieces stretch to their true
 * length — x is whatever makes the bars the same length — carrying the number
 * along, and the bars end together.
 */
function builtBars(a: number, b: number, x: number, bars: BuiltBars, right: boolean): RenderedGrid {
  const c = a * x + b
  const s = BAR_W / c
  // As built: shrunk to fit if a bar runs past the page.
  const wide = (side: BuiltSide) => side.letters * X_ANY + side.number * s
  const k = Math.min(1, BAR_W / Math.max(wide(bars.top), wide(bars.bottom)))
  const before = { xw: X_ANY * k, s: s * k }
  // Once right, x pieces their true length, and both bars exactly BAR_W.
  const after = right ? { xw: x * s, s } : before
  const moving = right
  const stretch = (from: number, to: number) =>
    (moving && Math.abs(from - to) > 1e-9 ? { start: STRETCH_START, end: STRETCH_END, from } : null)
  const settled = moving ? { appear: STRETCH_END } : {}
  const labels: GridLabel[] = []
  const draw = (side: BuiltSide, y: number, name: string): BarModel => {
    const pieces: BarModel['pieces'][number][] = []
    for (let j = 0; j < side.letters; j++) {
      const grow = stretch(before.xw, after.xw)
      const slide = stretch(j * before.xw, j * after.xw)
      pieces.push({
        from: j * after.xw, to: (j + 1) * after.xw, fill: 'light', tone: UNKNOWN,
        ...(grow ? { grow } : {}), ...(slide ? { slide } : {}),
      })
      labels.push({ x: (j + 0.5) * after.xw, y: y + BAR_H / 2, text: 'x', dy: 4, ...settled })
    }
    if (side.number > 0) {
      const at = side.letters * after.xw
      const grow = stretch(side.number * before.s, side.number * after.s)
      const slide = stretch(side.letters * before.xw, at)
      pieces.push({
        from: at, to: at + side.number * after.s, fill: 'shaded', tone: NUMBER,
        ...(grow ? { grow } : {}), ...(slide ? { slide } : {}),
      })
      labels.push({ x: at + (side.number * after.s) / 2, y: y + BAR_H / 2, text: String(side.number), dy: 4, ...settled })
    }
    const head = `${name}: ${builtSide(side)}`
    labels.push({ x: fitLabel(BAR_W / 2, head, AX), y: y + BAR_H, text: head, dy: -6 })
    return { y, height: BAR_H, pieces }
  }
  const top = draw(bars.top, BAR_Y[0], 'left side')
  const bottom = draw(bars.bottom, BAR_Y[1], 'right side')
  if (right) {
    const working = `${xs(a)} + ${b} = ${c}: so the bars are the same length`
    labels.push({ x: fitLabel(AX.max / 2, working, AX), y: BAR_Y[1], text: working, dy: 15, ...settled })
  }
  return barModelGrid({ x: AX, y: AY, bars: [top, bottom], labels })
}

/** What is wrong with bars set for ax + b = c, top bar first, or null when they are right. */
function markBuiltBars(a: number, b: number, c: number, { top, bottom }: BuiltBars): string | null {
  if (top.letters !== a) {
    return top.letters === 0
      ? `The left side starts with ${xs(a)}: the top bar needs ${a} x pieces.`
      : `${xs(a)} is ${a} lots of x, so the top bar needs ${a} x pieces — it has ${top.letters}.`
  }
  if (top.number !== b) {
    return top.number === 0
      ? `The left side is ${xs(a)} + ${b}: the ${b} on the end is missing from the top bar.`
      : `The top bar's number is ${top.number}, but the left side adds ${b}.`
  }
  if (bottom.letters > 0) return `The right side, ${c}, has no x in it: the bottom bar needs no x pieces.`
  if (bottom.number !== c) {
    return bottom.number === 0
      ? `The bottom bar is the right side, ${c}, and it has no number yet.`
      : `The bottom bar's number is ${bottom.number}, but the right side is ${c}.`
  }
  return null
}

function stageOne(p: Params): Stage {
  // The equation whose bars are built for the student to watch…
  const [da, db, dx] = S1[p.s1]
  const dc = da * dx + db
  // …and the one they then build themselves, which the rest of the section is about.
  const [a, b, x] = S1_YOURS[p.s1]
  const c = a * x + b
  const eq = `${xs(a)} + ${b} = ${c}`
  return {
    title: 'Keeping it balanced',
    ask: `${xs(da)} + ${db} = ${dc}\nAn equation says two things are worth the same, so each side can be `
      + 'drawn as a bar, both the same length. What can you do to both bars, and keep them the same length?',
    axes: { x: AX, y: AY },
    // Built up before the question, so the bars do not arrive from nowhere
    // (review, 2026-12-01) — then the student builds a pair of their own.
    build: {
      steps: [
        `${xs(da)} is ${da} lots of x: the same unknown amount, ${da} times`,
        `${xs(da)} + ${db}: and ${db} more on the end. That is the left side.`,
        `= ${dc} says the right side is worth the same, so its bar is just as long`,
      ],
      render: step => buildBars(da, db, dx, step),
      yours: {
        prompt: `Now build the bars for ${eq} yourself: the left side on the top bar, the right side on the bottom. `
          + 'Nobody knows yet how long an x piece is, so for now they are drawn any length.',
        letter: 'x',
        render: (bars, right) => builtBars(a, b, x, bars, right),
        mark: bars => markBuiltBars(a, b, c, bars),
        right: `That is ${eq} as bars: ${a} x pieces and ${b} on top, ${c} underneath. The two sides are equal, `
          + 'so the bars must be the same length — and that settles how long an x piece is.',
      },
    },
    // No prediction (review, 2026-12-01): building the bars is how the section
    // opens, and the box below is where taking off is tried.
    control: {
      name: 'taken off',
      verb: 'try',
      prompt: 'Enter a number into the box below to take off both bars. Watch what happens to the bars when it is taken off.',
      // Up to 10, past the number added: the hint does not give that number
      // away, and taking off too much shows what goes wrong (review, 2026-12-01).
      hint: `A whole number from 1 to ${TAKE_MAX}.`,
      domain: { min: 1, max: TAKE_MAX, step: 1 },
      suggest: [1, b - 1],
      // Before a try, the bars as they started: nothing has been taken off yet.
      render: (drawn, current) => balanceBars(a, b, x, drawn[current] ?? 0, true),
      label: v => balanced(a, b, c, v),
      row: v => [String(v), balanced(a, b, c, v)],
      coverage: drawn => {
        if (!drawn.includes(b)) {
          return 'Now find the amount that leaves the x pieces on their own in the top bar.'
        }
        return new Set(drawn).size < 2 ? 'Try one other amount as well, to compare the two.' : null
      },
    },
    observe: { headers: ['taken off both bars', 'the equation now'] },
    conclude: {
      sentence: ['Taking the same amount off both sides ', '. Taking off ', ' leaves the x terms on their own.'],
      slots: [
        {
          options: ['keeps them equal', 'changes what x is'],
          correct: 0,
          diagnosis: [
            '',
            `Every row of your table still has the same ${a} x pieces, and the bars stayed the same `
              + 'length as each other, so x has not changed.',
          ],
          misconception: ['', ''],
        },
        {
          options: ['the number added to them', 'the number on the other side'],
          correct: 0,
          diagnosis: [
            '',
            `Taking ${c} off would take the whole bottom bar — and the whole top bar too, x pieces and `
              + `all. The ${b} is what sits beside the x pieces.`,
          ],
          misconception: ['', ''],
        },
      ],
      because: `An equation is a balance: do the same to both sides and it stays true. Taking off the `
        + `${b} left ${xs(a)} = ${c - b}, and ${a} equal pieces make ${c - b}, so each is `
        + `${c - b} ÷ ${a} = ${x}.`,
    },
    // No definition card: "the solution" was not worth one (review, 2026-12-01).
    check: [{
      questionId: Q_TWO_STEP,
      because: 'ax + b = c: take b off both sides, then share between the x pieces — section 1 exactly.',
    }],
  }
}

// ─── Stage 2: undoing it backwards ───────────────────────────────────────────
//
// Two worked examples, one to finish, then one of their own — the order a
// teacher fades help on the board. The worked examples between them show every
// move the student is then asked for: undoing a multiply, and undoing a divide.
// The finished one used to be the first divide the student met, and they were
// asked to undo it unshown (review, 2026-12-01).
//
// A divide is its own line, then worked out on the next — 4x = 32, x = 32 ÷ 4,
// x = 8 — rather than 4x = 32 straight to x = 8 (review, 2026-12-01).

/**
 * [worked: a, b, x for ax − b = c] [worked: d, e, y for x/d + e = f]
 * [finish: m, r, w for x/m − r = t] [own: g, h, z for gx + h = k].
 * No answer is a number in its own equation (4x − 7 = 21 had x = 7; 2026-12-01).
 */
const S2 = [
  [[4, 7, 8], [3, 4, 15], [2, 3, 14], [5, 8, 7]],
  [[3, 5, 6], [2, 6, 14], [4, 2, 20], [6, 5, 4]],
  [[5, 4, 3], [4, 3, 20], [3, 5, 21], [3, 11, 6]],
  [[2, 9, 8], [5, 3, 20], [6, 1, 30], [4, 9, 5]],
] as const

function stageTwo(p: Params): Stage {
  const [[a, b, x], [d, e, y], [m, r, w], [g, h, z]] = S2[p.s2]
  const c = a * x - b
  const q = y / d
  const f = q + e
  const u = w / m
  const t = u - r
  const k = g * z + h
  const worked: Block = {
    kind: 'solve',
    label: 'Worked example',
    intro: 'Read each line and the move beside it, then show the next.',
    // In bars too (review, 2026-12-01): each line drawn at x's true value.
    bars: { letter: 'x' },
    start: `${xs(a)} − ${b} = ${c}`,
    steps: [
      { move: `Add ${b} to both sides`, line: `${xs(a)} = ${c} + ${b}` },
      { move: `Work out ${c} + ${b}`, line: `${xs(a)} = ${c + b}` },
      { move: `Divide both sides by ${a}`, line: `x = {${c + b}/${a}}` },
      { move: `Work out ${c + b} ÷ ${a}`, line: `x = ${x}` },
    ],
    after: `Check: ${a} × ${x} − ${b} = ${c} ✓`,
  }
  const workedDivide: Block = {
    kind: 'solve',
    label: 'Worked example: a divide',
    intro: `This time x is divided by ${d}. A divide is undone by a multiply — and the ${e}, added `
      + 'after it, still comes off first.',
    bars: { letter: 'x' },
    start: `{x/${d}} + ${e} = ${f}`,
    steps: [
      { move: `Subtract ${e} from both sides`, line: `{x/${d}} = ${f} − ${e}` },
      { move: `Work out ${f} − ${e}`, line: `{x/${d}} = ${q}` },
      { move: `Multiply both sides by ${d}`, line: `x = ${q} × ${d}` },
      { move: `Work out ${q} × ${d}`, line: `x = ${y}` },
    ],
    after: `Check: ${y} ÷ ${d} + ${e} = ${f} ✓`,
  }
  const finish: Block = {
    kind: 'solve',
    label: 'Now finish one',
    intro: 'The first lines are done for you. Choose the line that comes next.',
    bars: { letter: 'x' },
    start: `{x/${m}} − ${r} = ${t}`,
    steps: [
      { move: `Add ${r} to both sides`, line: `{x/${m}} = ${t} + ${r}` },
      { move: `Work out ${t} + ${r}`, line: `{x/${m}} = ${u}` },
      {
        move: `Multiply both sides by ${m}`,
        line: `x = ${u} × ${m}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `x = {${u}/${m}}`,
              why: `That divides by ${m} again. {x/${m}} is x divided by ${m}, so multiply by ${m} to undo it.`,
              misconception: '',
            },
            {
              line: `x = ${u} − ${m}`,
              why: `That takes ${m} away. {x/${m}} is x divided by ${m}: a divide is undone by a multiply.`,
              misconception: '',
            },
          ],
        },
      },
      { move: `Work out ${u} × ${m}`, line: `x = ${w}` },
    ],
    after: `Check: ${w} ÷ ${m} − ${r} = ${t} ✓`,
  }
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'All of it this time: choose each line, then type the number it comes to.',
    bars: { letter: 'x' },
    start: `${xs(g)} + ${h} = ${k}`,
    steps: [
      {
        move: `Subtract ${h} from both sides`,
        line: `${xs(g)} = ${k} − ${h}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${xs(g)} = ${k} + ${h}`,
              why: `That adds ${h}. It was added to ${xs(g)}, so take it off both sides.`,
              misconception: 'sign_error',
            },
            {
              line: `x + ${h} = {${k}/${g}}`,
              why: `That divides only the ${xs(g)} by ${g}. Dividing first would mean dividing the ${h} `
                + `too — take the ${h} off first instead.`,
              misconception: '',
            },
            {
              line: `${xs(g + h)} = ${k}`,
              why: `${xs(g)} and ${h} can't be added together: ${xs(g)} is ${g} lots of x, and ${h} is `
                + 'just a number.',
              misconception: '',
            },
          ],
        },
      },
      {
        move: `Work out ${k} − ${h}`,
        line: `${xs(g)} = ${k - h}`,
        ask: { kind: 'type', before: `${xs(g)} = `, answer: k - h, after: '' },
      },
      {
        move: `Divide both sides by ${g}`,
        line: `x = {${k - h}/${g}}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `x = ${k - h} − ${g}`,
              why: `That takes ${g} away. ${xs(g)} means ${g} × x, so divide by ${g}.`,
              misconception: '',
            },
            {
              line: `x = ${k - h} × ${g}`,
              why: `That multiplies by ${g}. ${xs(g)} is already ${g} × x: a multiply is undone by a divide.`,
              misconception: '',
            },
          ],
        },
      },
      {
        move: `Work out ${k - h} ÷ ${g}`,
        line: `x = ${z}`,
        ask: { kind: 'type', before: 'x = ', answer: z, after: '' },
      },
    ],
    after: `Check: ${g} × ${z} + ${h} = ${k} ✓`,
  }
  return {
    title: 'Undoing it backwards',
    ask: `${xs(a)} − ${b} = ${c}\nx was multiplied by ${a}, and then ${b} was taken away. To get back `
      + 'to x, which do you undo first?',
    blocks: [worked, workedDivide, finish, own],
    conclude: {
      sentence: ['Undo what was done to x in ', ' order, so the ', ' is undone first.'],
      slots: [
        {
          options: ['reverse', 'the same'],
          correct: 0,
          diagnosis: [
            '',
            `x was multiplied by ${a} first and had ${b} taken away second — but the first line of `
              + 'the worked example undid the taking away.',
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
        {
          // Not 'the adding or subtracting': in (x + 3)/2 = 5 the adding was done first, so
          // it is undone last (review, 2026-12-24).
          options: ['last thing done to x', 'first thing done to x'],
          correct: 0,
          diagnosis: [
            '',
            `In ${xs(g)} + ${h}, x is multiplied by ${g} first and the ${h} is added after it — so `
              + `the ${h} is the last thing done to x, and the first to undo.`,
          ],
          misconception: ['', 'steps_in_wrong_order'],
        },
      ],
      because: 'It is like getting dressed: socks go on before shoes, so shoes come off first. '
        + `In ${xs(a)} − ${b}, x is multiplied and then ${b} is taken away — so add the ${b} back, `
        + `then divide by ${a}.`,
    },
    // A concept, not a definition (review, 2026-12-01): the idea every line
    // here was made with, more than a word to learn.
    naming: {
      label: 'Concept',
      term: 'inverse operations',
      means: 'Each move undoes one thing that was done to x: adding undoes subtracting, multiplying '
        + 'undoes dividing, and the other way round. Solving is undoing them all, the last one first.',
      elsewhere: '*Inverse* is from the Latin for turned around, as in *invert*: an inverse operation '
        + 'turns the last one back.',
      onThePaper: 'The paper just says "Solve". It won\'t name inverse operations — it expects them, '
        + 'one line at a time.',
    },
    // A plain equation, not the taxi in words: nothing here shows how to make an
    // equation from a story first (review, 2026-12-01).
    check: [{
      questionId: Q_DIVIDE_THEN_ADD,
      because: 'x/a + b = c: take b off first, then multiply — this section\'s order. Its traps multiply '
        + 'first, slip the sign, divide again, or stop at x/a.',
    }],
  }
}

// ─── Stage 3: spot the mistake ───────────────────────────────────────────────
//
// Two slips the coded papers' traps keep finding, each in someone else's
// working — easier to see there than in your own, and the student has to say
// WHERE before saying why. The line AFTER each slip follows correctly from it,
// which is the point the rule then makes: a wrong answer fits every line after
// the slip, and only the equation you were given catches it.

/**
 * [a, b, x]: ax − b = c, with a dividing 2b so the slipped answer is whole,
 * and x never a number in the equation (4x − 6 = 18 had x = 6; 2026-12-01).
 */
const S3_SIGN = [[4, 6, 8], [3, 6, 5], [6, 3, 4], [2, 7, 9]] as const
/**
 * [a, b, x]: ax + b = c, solved in the order a teacher expects — take the b
 * off, then divide — with the slip at the divide: a ÷ (c − b), the wrong way
 * round. So Amir's slip is not where Jo's is (review, 2026-12-01: every slip
 * was on the same line), and comes after two right lines. Halving first, the
 * slip it replaces, was a fair move but not the one expected (review,
 * 2026-12-02).
 */
const S3_ROUND = [[5, 8, 6], [4, 9, 7], [3, 5, 8], [6, 4, 5]] as const

function stageThree(p: Params): Stage {
  const [a, b, x] = S3_SIGN[p.s3]
  const c = a * x - b
  const w = (c - b) / a
  const [ra, rb, rx] = S3_ROUND[p.s3]
  const rc = ra * rx + rb
  const rd = rc - rb
  const sign: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Jo solved this one. Which is the first line that is wrong?',
    // In bars too (review, 2026-12-01): each line drawn at x's true value.
    bars: { letter: 'x' },
    start: `${xs(a)} − ${b} = ${c}`,
    lines: [
      { move: `Move the ${b} to the other side`, line: `${xs(a)} = ${c} − ${b}` },
      { move: `Work out ${c} − ${b}`, line: `${xs(a)} = ${c - b}` },
      { move: `Divide both sides by ${a}`, line: `x = {${c - b}/${a}}` },
      { move: `Work out ${c - b} ÷ ${a}`, line: `x = ${w}` },
    ],
    wrongAt: 0,
    notHere: [
      '',
      `${c} − ${b} is ${c - b}, so that follows from the line before. The slip is earlier.`,
      `That follows from ${xs(a)} = ${c - b}: divide both sides by ${a}. The slip is earlier.`,
      `${c - b} ÷ ${a} is ${w}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `The ${b} was taken from ${c}, when it should have been added`,
        `Both sides should have been divided by ${a} first`,
        `The ${b} should have been taken from the ${xs(a)}`,
      ],
      correct: 0,
      wrong: [
        '',
        'Dividing first is allowed, if every term is divided — but it is not what went wrong here. '
          + `Follow the ${b}.`,
        `${xs(a)} is ${a} lots of x, not a number to take ${b} from — and nothing was taken from it.`,
      ],
      misconception: ['', '', ''],
    },
    fix: [
      `${b} was taken away from ${xs(a)}, so add ${b} to both sides: ${xs(a)} = ${c + b}, and x = ${x}.`,
      `Check: ${a} × ${x} − ${b} = ${c} ✓ — and Jo's answer fails it: ${a} × ${w} − ${b} = `
        + `${n(a * w - b)}, not ${c}.`,
    ],
  }
  const round: Block = {
    kind: 'mistake',
    label: 'And another',
    intro: 'Amir solved this one. Which is the first line that is wrong?',
    // In bars too (review, 2026-12-01): each line drawn at x's true value.
    bars: { letter: 'x' },
    start: `${xs(ra)} + ${rb} = ${rc}`,
    lines: [
      { move: `Subtract ${rb} from both sides`, line: `${xs(ra)} = ${rc} − ${rb}` },
      { move: `Work out ${rc} − ${rb}`, line: `${xs(ra)} = ${rd}` },
      { move: `Divide both sides by ${ra}`, line: `x = {${ra}/${rd}}` },
      { move: `Work out ${ra} ÷ ${rd}`, line: `x = {1/${rx}}` },
    ],
    wrongAt: 2,
    notHere: [
      `That one is right: ${rb} was added to ${xs(ra)}, so it comes off both sides. Look further on.`,
      `${rc} − ${rb} is ${rd}, so that one is right too. Look further on.`,
      '',
      `${ra} ÷ ${rd} is {1/${rx}}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `It divides ${ra} by ${rd} — the wrong way round: ${rd} should be divided by ${ra}`,
        `The ${rb} should have been added, not taken away`,
        `It should have multiplied by ${ra}, not divided`,
      ],
      correct: 0,
      wrong: [
        '',
        `${rb} was added to ${xs(ra)}, so taking it off both sides was right — that line is fine.`,
        `${xs(ra)} means ${ra} × x, and a multiply is undone by a divide — so dividing was right. `
          + 'Which way round was it done?',
      ],
      // Tagged on the wrong choices, as every reason is: thinking a multiply
      // is undone by a multiply.
      misconception: ['', '', 'multiplied_instead_of_divided'],
    },
    fix: [
      `${xs(ra)} = ${rd} says ${ra} lots of x make ${rd}, so divide ${rd} by ${ra}: x = ${rx}.`,
      `Check: ${ra} × ${rx} + ${rb} = ${rc} ✓ — and Amir's answer fails it: ${ra} × {1/${rx}} + ${rb} = `
        + `{${ra}/${rx}} + ${rb}, not ${rc}.`,
    ],
  }
  return {
    title: 'Spot the mistake',
    ask: 'Two solutions, each with a slip in it. Find where each one goes wrong — and how you could '
      + 'have caught it.',
    blocks: [sign, round],
    conclude: {
      sentence: ['To check an answer, put it back into ', '.'],
      slots: [{
        options: ['the equation you started with', 'the last line of working'],
        correct: 0,
        diagnosis: [
          '',
          `The last line comes after any slip, so a wrong answer fits it: Jo's x = ${w} makes `
            + `${xs(a)} = ${c - b} true. Only the first line catches it.`,
        ],
        misconception: ['', ''],
      }],
      because: 'The first line is the only one you were given — every other line is yours, and a slip '
        + `carries into every line after it. Jo's x = ${w} fits every line from the slip on, and fails the first.`,
    },
    check: [{
      questionId: Q_TAKE_AWAY,
      because: 'ax − b = c: its traps take the b away, divide only the ax, or stop before the divide.',
    }],
  }
}

// ─── Stage 4: x on both sides ────────────────────────────────────────────────
//
// Two solutions, both right, one with negatives all the way through: the
// comparison is the lesson, so nothing is predicted first. Then one of their
// own, with a take-away in it, so the sign matters on the second line too.

/** [a, b, c, x]: ax + b = cx + d with d = (a − c)x + b; a − c ≥ 2 so no "1x". */
const S4_COMPARE = [[5, 4, 2, 6], [6, 3, 2, 5], [7, 5, 3, 4], [5, 1, 3, 8]] as const
/**
 * [a, b, c, x]: ax − b = cx + d with d = (a − c)x − b > 0, and b ≠ a − c. Two of
 * the slips named are "takes b away" and "takes a − c away", and with the two
 * equal they read as one slip (seen live, 2026-11-29).
 */
const S4_OWN = [[7, 6, 3, 5], [6, 5, 2, 4], [8, 4, 5, 6], [5, 7, 2, 6]] as const

function stageFour(p: Params): Stage {
  const [a, b, c, x] = S4_COMPARE[p.s4]
  const d = (a - c) * x + b
  const m = a - c
  const [oa, ob, oc, ox] = S4_OWN[p.s4]
  const od = (oa - oc) * ox - ob
  const om = oa - oc
  const compare: Block = {
    kind: 'compare',
    label: 'Two ways',
    intro: `Ali takes ${xs(c)} off both sides. Beth takes ${xs(a)} off both sides.`,
    // In bars too (review, 2026-12-01): each line drawn at x's true value.
    bars: { letter: 'x' },
    start: `${xs(a)} ${plus(b)} = ${xs(c)} ${plus(d)}`,
    methods: [
      {
        name: `Ali: take off ${xs(c)}`,
        lines: [
          { move: `Subtract ${xs(c)} from both sides`, line: `${xs(m)} ${plus(b)} = ${d}` },
          { move: `Subtract ${b} from both sides`, line: `${xs(m)} = ${d} − ${b}` },
          { move: `Work out ${d} − ${b}`, line: `${xs(m)} = ${d - b}` },
          { move: `Divide both sides by ${m}`, line: `x = {${d - b}/${m}}` },
          { move: `Work out ${d - b} ÷ ${m}`, line: `x = ${x}` },
        ],
      },
      {
        name: `Beth: take off ${xs(a)}`,
        lines: [
          { move: `Subtract ${xs(a)} from both sides`, line: `${b} = ${xs(-m)} ${plus(d)}` },
          { move: `Subtract ${d} from both sides`, line: `${b} − ${d} = ${xs(-m)}` },
          { move: `Work out ${b} − ${d}`, line: `${n(b - d)} = ${xs(-m)}` },
          { move: `Divide both sides by −${m}`, line: `{${n(b - d)}/−${m}} = x` },
          { move: `Work out ${n(b - d)} ÷ −${m}`, line: `${x} = x` },
        ],
      },
    ],
    question: {
      prompt: 'Which of them is right?',
      options: ['Both of them', 'Only Ali', 'Only Beth'],
      correct: 0,
      wrong: [
        '',
        `Beth is right too: ${x} = x says the same as x = ${x}. Dividing by −${m} turned both negatives `
          + 'positive.',
        'Ali is right too — and got there without a single negative.',
      ],
      misconception: ['', '', ''],
    },
    explain: [
      `Both took the same x term off BOTH sides, so both equations stayed balanced, and both found x = ${x}.`,
      `Ali took off the smaller x term, ${xs(c)}, which left ${xs(m)}: positive.`,
      `Beth took off the larger, ${xs(a)}, which left ${xs(-m)} — and had to divide by a negative, `
        + 'where one dropped minus sign makes the answer wrong.',
      // Review, 2026-12-01.
      'Keeping the numbers positive is usually easier: there are fewer minus signs to lose.',
    ],
  }
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Choose each line, then type the number it comes to.',
    // In bars too (review, 2026-12-01): each line drawn at x's true value.
    bars: { letter: 'x' },
    start: `${xs(oa)} − ${ob} = ${xs(oc)} + ${od}`,
    steps: [
      {
        move: `Subtract ${xs(oc)} from both sides`,
        line: `${xs(om)} − ${ob} = ${od}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${xs(oa + oc)} − ${ob} = ${od}`,
              why: `That adds ${xs(oc)} to the left. Take ${xs(oc)} off both sides: ${xs(oa)} − ${xs(oc)} = ${xs(om)}.`,
              misconception: 'sign_error',
            },
            {
              line: `${xs(om)} − ${ob} = ${xs(oc)} + ${od}`,
              why: `That takes ${xs(oc)} off the left only. The right side needs it taken off too.`,
              misconception: '',
            },
          ],
        },
      },
      {
        move: `Add ${ob} to both sides`,
        line: `${xs(om)} = ${od} + ${ob}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${xs(om)} = ${od} − ${ob}`,
              why: `That takes ${ob} away. It was taken away from ${xs(om)}, so add it to both sides.`,
              misconception: 'sign_error',
            },
            {
              line: `x − ${ob} = {${od}/${om}}`,
              why: `That divides only the ${xs(om)} by ${om}. Dividing first would mean dividing the ${ob} `
                + `too — add the ${ob} first instead.`,
              misconception: '',
            },
          ],
        },
      },
      {
        move: `Work out ${od} + ${ob}`,
        line: `${xs(om)} = ${od + ob}`,
        ask: { kind: 'type', before: `${xs(om)} = `, answer: od + ob, after: '' },
      },
      {
        move: `Divide both sides by ${om}`,
        line: `x = {${od + ob}/${om}}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `x = ${od + ob} − ${om}`,
              why: `That takes ${om} away. ${xs(om)} means ${om} × x, so divide by ${om}.`,
              misconception: '',
            },
            {
              line: `x = ${od + ob} × ${om}`,
              why: `That multiplies by ${om}. ${xs(om)} is already ${om} × x: a multiply is undone by a divide.`,
              misconception: '',
            },
          ],
        },
      },
      {
        move: `Work out ${od + ob} ÷ ${om}`,
        line: `x = ${ox}`,
        ask: { kind: 'type', before: 'x = ', answer: ox, after: '' },
      },
    ],
    after: `Check: ${oa} × ${ox} − ${ob} = ${oa * ox - ob}, and ${oc} × ${ox} + ${od} = ${oc * ox + od} ✓`,
  }
  return {
    title: 'x on both sides',
    ask: `${xs(a)} ${plus(b)} = ${xs(c)} ${plus(d)}\nThere is an x term on both sides, so the first job `
      + 'is to get the x terms onto one side. Which one?',
    blocks: [compare, own],
    conclude: {
      sentence: ['Taking ', ' off both sides first keeps the x term positive.'],
      slots: [{
        options: ['the smaller x term', 'the larger x term'],
        correct: 0,
        diagnosis: [
          '',
          `Taking off the larger, ${xs(a)}, left Beth with ${xs(-m)}: a negative x term.`,
        ],
        misconception: ['', ''],
      }],
      because: `Either way is right — but taking off ${xs(c)} leaves ${xs(a)} − ${xs(c)} = ${xs(m)}, and `
        + `taking off ${xs(a)} leaves ${xs(c)} − ${xs(a)} = ${xs(-m)}. A positive x term means never `
        + 'dividing by a negative — and keeping the numbers positive is usually the easier way.',
    },
    check: [{
      questionId: Q_BOTH_SIDES,
      because: 'ax + b = cx + d with a > c: take off cx, then the two steps of section 2.',
    }],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const solvingLinearEquationsInvestigation: Investigation = {
  skillId: 'solving_linear_equations',
  title: 'Solving Linear Equations',
  invite: 'you balance two bars yourself, work through solutions line by line, and find the slips '
    + 'in two that went wrong.',
  outcomes: {
    lead: 'An equation says two things are equal, and solving it finds the one value of the letter '
      + 'that makes that true. It is on every paper — printed as "Solve…", or hidden in an angle '
      + 'fact or a story.',
    // One measurable verb each (lib/skills/bloom.ts): solve and use (apply),
    // check (evaluate), compare (analyse).
    points: [
      'solve an equation by doing the same to both sides',
      'use inverse operations, in reverse order, to undo what was done to x',
      'check a solution by putting it back into the equation you started with',
      'compare two ways of solving an equation with x on both sides',
    ],
  },
  // Out of construction 2026-12-04, after review rounds #320–#334.
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3] },
  },
  build: p => [stageOne(p), stageTwo(p), stageThree(p), stageFour(p)],
  // An angle fact and a sequence, where the equation is not printed: the
  // briefing's third cue.
  transferQuestionIds: [
    '4c0e94c1-4bec-4dcb-a7fa-e59c576f22aa',  // a term of a sequence (d3)
    '768ebac0-92c1-435b-a6c4-030218eabe2e',  // three angles on a straight line (d4)
  ],
  // Published questions on the skill whose hard part is another skill — the
  // angle fact, the mean, the Venn diagram — so no section teaches them.
  questionSections: {
    // The taxi in words: no longer section 2's check (nothing here shows how to
    // make an equation from a story), but its trap — dividing before the fixed
    // fee comes off — is section 2's order slip exactly.
    '7e434e05-cd0c-4e42-8b35-a9d4e5aff88b': 2,
    '768ebac0-92c1-435b-a6c4-030218eabe2e': null,  // angles on a straight line
    '0f10dbc9-68d5-4dd6-ad64-eed2a1218ca5': null,  // a taxi formula, built then used
    '04098ba0-5c8c-48b8-b8c2-bea31b135224': null,  // the mean of four numbers
    '29c84c18-d130-4f62-a657-b83cefb67a0a': null,  // a cyclic quadrilateral
    '4c0e94c1-4bec-4dcb-a7fa-e59c576f22aa': null,  // a term of a sequence
    '1ddb8166-97f6-41cf-9bdb-c74cec50be73': null,  // a Fibonacci-type sequence in letters
    '54337c4a-c933-4568-b2f0-6fb5cf3729d1': null,  // a Venn diagram in x
  },
}
