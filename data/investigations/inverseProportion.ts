import type { Block, Investigation, Params, Stage } from './types'
import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { CELL } from '../../lib/questions/gridSvg'
import { animate, barModelGrid, distanceTimeGrid, fitLabel, labelHalfWidth, type BarModel, type Trace } from '../../lib/skills/investigationFigures'
import { colors } from '../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// Inverse proportion — the tenth investigation (doc 35 §6: "more workers, less
// time: the product stays fixed").
//
// One mistake accounts for nearly every coded trap on this skill: treating it
// as ordinary proportion, so that more workers take MORE days. The briefing
// (data/skillBriefings/inverseProportion.ts) says so, and the papers agree. So
// the four sections are the four ways the papers set it:
//
//   1. More workers, less time — the job is a fixed number of worker-days, so
//      workers × days never changes. Find the job, then share it out.
//   2. How many workers? — the same job read backwards, from a deadline. The
//      workers needed come out as a decimal, and they round UP, however small
//      the decimal: a whole worker fewer finishes late.
//   3. Direct or inverse? — the same painters, two questions: how long to
//      paint the school (the job fixed: inverse) and how many classrooms in the
//      same days (the time fixed: direct). Typed, not picked. Double one
//      amount: if the other halves, it is inverse (the product is fixed); if it
//      doubles, direct.
//      The Foundation tick-boxes ask exactly this.
//   4. The graph (Higher) — y = k ÷ x, a curve that never meets the axes. Each
//      point is the corner of a rectangle from (0, 0) of area k — the job
//      again — so a corner on an axis would need a rectangle with no area.
//
// The picture for sections 1 and 2 is the job as squares, one for each worker
// for each day: a row of squares per worker. Shared among more workers, the
// same squares make more, shorter rows — the area is the job, and it does not
// change. The powers (y = k ÷ x²) are proportion_with_powers, its own skill,
// so they are not a section here.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/**
 * "It takes a workers d days to build a wall. Working at the same rate, how
 * many days would it take b workers?" (d3, published). Section 1 exactly; its
 * traps are direct proportion and the worker-days left undivided.
 */
const Q_WALL = '7fcbc0e9-4cc0-4eda-9a30-4ce4d2c00632'
/**
 * "It takes a workers d days to build a wall. It must be built in T days. How
 * many workers are needed?" (d3, DRAFT — scripts/draft-inverse-proportion.ts).
 * Its traps are rounding down, the unrounded number, the division the wrong
 * way round, the job left undivided and direct proportion.
 */
const Q_HOW_MANY = '10d8d4b8-00f8-4297-97d0-ba710fa6c6ac'
/** "Which of these is an example of inverse proportion?" (d2, multiple choice, DRAFT). */
const Q_WHICH_INVERSE = '90641907-9071-42b3-83b2-0e481c49bf01'
/**
 * "Sam works out that b workers take t days, assuming they work at the same
 * rate. Some of them work more slowly. Will the job take…" (d2, multiple
 * choice, DRAFT) — the same-rate assumption the Foundation tick-boxes ask about.
 */
const Q_SLOWER = 'b44795f3-39c5-49fd-9f48-cb61c64b5173'
/** "y is inversely proportional to x. When x = a, y = b. Find y when x = c." (d3, published) */
const Q_FIND_Y = 'd4fac2d4-b873-4233-a6c5-05dd2955997a'
/** "y is inversely proportional to x. x is multiplied by n. What happens to y?" (d3, multiple choice, DRAFT) */
const Q_X_DOUBLED = '5ce5574c-85d8-46c7-a2a7-635a41084d4f'
/**
 * The handover (d4, DRAFT): workers who leave part-way through a job — the job
 * as worker-days, what is done, and the rest shared among fewer workers.
 */
const Q_LEAVE = '2c9cceb0-6698-4a58-82dc-d4d963cf8897'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const exact = (x: number) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9
/** A number to two places, with "…" when it does not stop there: 3.43…, 4.8, 12. */
export function num(x: number): string {
  return exact(x) ? String(+x.toFixed(2)) : `${x.toFixed(2)}…`
}
const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many)
const workers = (n: number) => `${n} ${plural(n, 'worker')}`
const daysWord = (x: number) => `${num(x)} ${x === 1 ? 'day' : 'days'}`
const AX: RenderedAxis = { min: 0, max: 72, step: 6, label: '' }
const WIDE = 66
/** Room above the rows for one line of words, and below them for two. */
const ABOVE = 7
const BELOW = 14

/** A y axis tall enough for `rows` rows of squares `s` high. Steps match x's, as a bar model needs. */
function rowsAxis(rows: number, s: number): RenderedAxis {
  return { min: 0, max: Math.ceil((rows * s + ABOVE + BELOW) / AX.step) * AX.step, step: AX.step, label: '' }
}

/** When the squares start to move, how long each carry takes, and the wait between one row's and the next's, in seconds. */
const MOVE_AT = 0.3
const MOVE = 0.8
const STAGGER = 0.3
/** Section 2: the wait between one worker's row and the next as they stack up. */
const STACK = 0.3
/** The longest either runs, start to last, however many rows: a big job is not a slow one. */
const SPREAD = 1.5
/** The wait between one of `count` things and the next: `each`, or less when there are many. */
const spaced = (each: number, count: number) => Math.min(each, SPREAD / Math.max(1, count - 1))

/** One row: a worker's days. */
type Row = {
  /** Its length in days. */
  days: number
  fill: 'light' | 'shaded'
  appear?: number
}

/** A square of the job — or the part of one a row's end cuts off — carried from one row to another. In days. */
export type Carried = { from: { row: number; x: number }; to: { row: number; x: number }; w: number }

/**
 * Which squares move when a job laid out as rows `before` long is laid out as
 * rows `after` long. Every row keeps what it can. What runs past a row's new
 * end goes, square by square and in order, to the first row with room for it.
 * A square that a row's end cuts through goes in two parts: part of a day.
 *
 * The rows before are whole squares from 0, so every piece carried is one
 * square or part of one — never two half-squares that would look like one.
 */
export function carry(before: readonly number[], after: readonly number[]): Carried[] {
  const e = 1e-9
  const rows = Math.max(before.length, after.length)
  const was = (r: number) => before[r] ?? 0
  const now = (r: number) => after[r] ?? 0
  const going: { row: number; x: number; w: number }[] = []
  for (let r = 0; r < rows; r++) {
    for (let x = now(r); x < was(r) - e;) {
      const next = Math.min(Math.floor(x + e) + 1, was(r))
      going.push({ row: r, x, w: next - x })
      x = next
    }
  }
  const room: { row: number; x: number; end: number }[] = []
  for (let r = 0; r < rows; r++) if (now(r) > was(r) + e) room.push({ row: r, x: was(r), end: now(r) })
  const out: Carried[] = []
  let i = 0
  for (const g of going) {
    let { x, w } = g
    while (w > e && i < room.length) {
      const R = room[i]
      const take = Math.min(w, R.end - R.x)
      out.push({ from: { row: g.row, x }, to: { row: R.row, x: R.x }, w: take })
      R.x += take
      x += take
      w -= take
      if (R.end - R.x < e) i++
    }
  }
  return out
}

/** When the last carried square lands: the rows they come from go one after another. */
export function carryEnds(before: readonly number[], after: readonly number[], start: number): number {
  const sources = new Set(carry(before, after).map(c => c.from.row)).size
  return sources ? start + (sources - 1) * spaced(STAGGER, sources) + MOVE : start
}

/**
 * Rows of squares hanging from the same top edge, with the words above and
 * below. `outline` draws a dashed rectangle — the job as it was first done —
 * and `guide` a dashed deadline. "workers" runs down the left of the rows and
 * "days →" under them: what the height and the length of the picture count.
 */
function rowsFigure(opts: {
  s: number
  rows?: readonly Row[]
  /** Extra rows drawn over the first ones, in the same places: a second try at the same job. */
  over?: readonly Row[]
  /**
   * The job laid out as rows `before` long, its squares then carried to make
   * rows `after` long: the rows they come from one after another, from `start`.
   * `appear`: when each row before turns up, for rows that stack up first.
   */
  moves?: { before: readonly number[]; after: readonly number[]; start: number; appear?: readonly number[] }
  outline?: { rows: number; days: number }
  guide?: { days: number; text: string }
  head?: { text: string; appear?: number }
  foot?: readonly { text: string; appear?: number }[]
}): RenderedGrid {
  const { s, moves } = opts
  const count = Math.max(
    opts.rows?.length ?? 0, opts.over?.length ?? 0, opts.outline?.rows ?? 0,
    moves?.before.length ?? 0, moves?.after.length ?? 0,
  )
  const y = rowsAxis(count, s)
  const top = y.max - ABOVE
  const bottom = top - count * s
  const rowY = (j: number) => top - (j + 1) * s
  /** A divider at the end of every whole day short of `days`: the squares to count. */
  const days = (to: number) => Array.from({ length: Math.ceil(to) }, (_, k) => (k + 1) * s)
  const bars: BarModel[] = []
  const draw = (rows: readonly Row[]) => rows.forEach((r, j) => bars.push({
    y: rowY(j),
    height: s,
    pieces: [{ from: 0, to: r.days * s, fill: r.fill }],
    dividers: days(r.days),
    // On the bar, not the piece, so its dividers wait for it too.
    ...(r.appear !== undefined ? { appear: r.appear } : {}),
  }))
  if (opts.rows) draw(opts.rows)
  if (opts.over) draw(opts.over)
  if (moves) {
    const { before, after, start, appear } = moves
    // What each row keeps, where it is.
    for (let j = 0; j < Math.max(before.length, after.length); j++) {
      const keep = Math.min(before[j] ?? 0, after[j] ?? 0)
      if (keep <= 1e-9) continue
      bars.push({
        y: rowY(j), height: s, pieces: [{ from: 0, to: keep * s, fill: 'shaded' }], dividers: days(keep),
        ...(appear?.[j] !== undefined ? { appear: appear[j] } : {}),
      })
    }
    // The rest, carried: drawn after the rows, so they pass over them.
    const carried = carry(before, after)
    const order = [...new Set(carried.map(c => c.from.row))]
    for (const c of carried) {
      const at = start + order.indexOf(c.from.row) * spaced(STAGGER, order.length)
      bars.push({
        y: rowY(c.to.row),
        height: s,
        pieces: [{
          from: c.to.x * s,
          to: (c.to.x + c.w) * s,
          fill: 'shaded',
          move: { x: c.from.x * s, y: rowY(c.from.row), start: at, end: at + MOVE },
          ...(appear?.[c.from.row] !== undefined ? { appear: appear[c.from.row] } : {}),
        }],
      })
    }
  }
  if (opts.outline) {
    const h = opts.outline.rows * s
    bars.push({ y: top - h, height: h, pieces: [{ from: 0, to: opts.outline.days * s, fill: 'removed' }] })
  }
  const labels: GridLabel[] = []
  // The words centre on the widest thing drawn: the rows, before or after, or the outline.
  const widest = Math.max(
    ...[...(opts.rows ?? []), ...(opts.over ?? [])].map(r => r.days),
    ...(moves?.before ?? []), ...(moves?.after ?? []),
    opts.outline?.days ?? 0,
  ) * s
  const guides = opts.guide ? [{ x: opts.guide.days * s, from: bottom - 1, to: top }] : []
  if (opts.head) {
    const x = opts.guide ? opts.guide.days * s : widest / 2
    labels.push({
      x: fitLabel(x, opts.head.text, AX), y: top, text: opts.head.text, dy: -6,
      ...(opts.head.appear !== undefined ? { appear: opts.head.appear } : {}),
    })
  }
  // What the picture counts: workers down the side, days along.
  labels.push({ x: 0, y: (top + bottom) / 2, text: 'workers', dx: -5, turn: true })
  labels.push({ x: (labelHalfWidth(ALONG) * AX.step) / CELL, y: bottom, text: ALONG, dy: 13 })
  ;(opts.foot ?? []).forEach((f, k) => labels.push({
    x: fitLabel(widest / 2, f.text, AX), y: bottom, text: f.text, dy: 27 + 14 * k,
    ...(f.appear !== undefined ? { appear: f.appear } : {}),
  }))
  return barModelGrid({ x: AX, y, bars, guides, labels })
}

/** The label under the rows: their length counts days. */
export const ALONG = 'days →'

/**
 * Section 1: the job of `n` workers × `d` days, shared among `v` workers.
 *
 * The SAME squares move: what runs past each row's new length is carried to
 * the rows that need it — to the new workers' rows when there are more, from
 * the rows of the workers who go when there are fewer. A row's new end can cut
 * a square, which then goes in two parts.
 */
export function shareFigure(n: number, d: number, v: number, s: number): RenderedGrid {
  const k = n * d
  const L = k / v
  const before = Array.from({ length: n }, () => d)
  const after = Array.from({ length: v }, () => L)
  const done = v === n ? MOVE_AT : carryEnds(before, after, MOVE_AT)
  return rowsFigure({
    s,
    moves: { before, after, start: MOVE_AT },
    outline: { rows: n, days: d },
    head: { text: `${workers(v)}: ${daysWord(L)} each`, appear: done },
    foot: [
      { text: `${v} × ${num(L)} = ${k} worker-days`, appear: done },
      { text: `dashed: the ${k} worker-days as ${workers(n)} did them` },
    ],
  })
}

/** Section 1 before the job is shared: the rows as given, then counted. */
export function givenFigure(n: number, d: number, s: number, counted: boolean): RenderedGrid {
  const k = n * d
  return rowsFigure({
    s,
    rows: Array.from({ length: n }, () => ({ days: d, fill: 'light' as const })),
    // Counted: the rows fill in one at a time, a worker's days each.
    over: counted
      ? Array.from({ length: n }, (_, j) => ({ days: d, fill: 'shaded' as const, appear: MOVE_AT + 0.35 * j }))
      : undefined,
    head: { text: `${workers(n)}, ${daysWord(d)} each` },
    foot: counted
      ? [
        { text: 'one square for each worker for each day', appear: MOVE_AT },
        { text: `${n} × ${d} = ${k} worker-days`, appear: MOVE_AT + 0.35 * n },
      ]
      : [{ text: 'one row of squares for each worker' }],
  })
}

/**
 * Section 2: a job of `k` worker-days against a deadline of `T` days.
 *
 * Built DOWN the page, a worker at a time: each new worker's row runs to the
 * deadline, until the job is used up. Where k ÷ T is not whole, the last row
 * is short — the work the whole number of workers below k ÷ T leaves undone —
 * and that row is the worker more, however little of it there is. The figure
 * stops there: the question is how many workers, and the leftover row is why
 * it rounds up (review 2026-12-11 — sharing the job out evenly afterwards cut
 * squares into parts, section 1's idea, not this one's).
 */
export function deadlineFigure(k: number, T: number, s: number): RenderedGrid {
  const down = Math.floor(k / T + 1e-9)
  const left = k - down * T
  const up = left > 0 ? down + 1 : down
  const lengths = [...Array.from({ length: down }, () => T), ...(left > 0 ? [left] : [])]
  const gap = spaced(STACK, lengths.length)
  const at = (j: number) => MOVE_AT + gap * j
  const head = { text: `deadline: ${daysWord(T)}` }
  return rowsFigure({
    s,
    rows: lengths.map((days, j) => ({ days, fill: 'shaded' as const, appear: at(j) })),
    guide: { days: T, text: head.text },
    head,
    foot: left > 0
      ? [
        { text: `${workers(down)} to the deadline: ${down} × ${T} = ${down * T}`, appear: at(down - 1) + 0.3 },
        { text: `${left} left over: one more worker, ${up} in all`, appear: at(down) + 0.3 },
      ]
      : [{ text: `${workers(up)}: ${up} × ${T} = ${k}, exactly on time`, appear: at(up - 1) + 0.3 }],
  })
}

// ─── The numbers, per section ────────────────────────────────────────────────
//
// Scenarios rather than free numbers, so every draw can be walked. A test holds
// each one to having no answer that equals a number in its own question.

/**
 * Section 1: [workers, days, workers wanted]. Two with fewer workers wanted and
 * two with more. Every answer, and the ordinary-proportion answer the trap
 * gives, stops by two places. None is a job section 1's check can draw (its
 * workers are 2, 3, 4 or 6, its jobs 24, 36, 48 or 60 worker-days), so the
 * check is never the question the section has just answered.
 */
export const S1 = [[5, 8, 4], [4, 10, 5], [5, 9, 3], [3, 10, 6]] as const
/**
 * Section 2: [workers, days, deadline]. The workers needed never come out
 * whole, and always end in less than .5 — so rounding as usual rounds down,
 * and is wrong. No job is one section 2's check draws (36 and 60 were): a deadline the student's table
 * has tried would hold the check's answer (review, 2026-12-24).
 */
export const S2 = [[3, 14, 8], [3, 16, 9], [2, 15, 7], [6, 9, 13]] as const
/**
 * Section 3: [painters, days to paint the school, its classrooms, painters
 * wanted]. One sentence, two questions: the days for the whole school (the job
 * fixed: inverse) and the classrooms painted in the same days (the time fixed:
 * direct). Two with more painters wanted, two with fewer, never twice or half
 * (the table is for doubling). Every answer and trap stops by two places — the
 * schools trap too, painters wanted ÷ painters — the classrooms come out
 * whole, and none equals a number in the question.
 *
 * History: a tank and its flow (one number in two roles), then a taxi and
 * cinema tickets (review 2026-12-11: everyday sense settled both costs, so
 * nobody fell for a trap).
 */
export const S3 = [[4, 10, 16, 5], [4, 6, 12, 3], [5, 12, 15, 6], [5, 8, 15, 4]] as const
/** Section 3's mistake: [pumps, hours, pumps wanted]. */
export const JO = [[4, 9, 3], [5, 4, 2], [2, 9, 3], [5, 6, 4]] as const
/**
 * Section 4: the number every pair multiplies to, a multiple of 12 so y drops by whole numbers from x = 1 to 4.
 * None is a curve section 4's check draws (all four were): with x = 6 tried at k = 24, the table held the
 * answer to "When x = 2, y = 12. Find y when x = 6" (review, 2026-12-24).
 */
export const S4 = [72, 84, 96, 120] as const

/** The most workers a section 1 or 2 figure draws a row for. */
export const MOST_WORKERS = 12
/**
 * The fewest. One worker would take the whole job as one row, so long that
 * every other picture would shrink to fit it: two keeps the squares big enough
 * to count. So every job in section 1 starts with more than two workers.
 */
export const FEWEST_WORKERS = 2

// ─── Stage 1: more workers, less time ────────────────────────────────────────

function stageShare(p: Params): Stage {
  const [n, d, m] = S1[p.s1]
  const k = n * d
  const ans = k / m
  const fewer = m < n
  const direct = (d * m) / n
  const added = fewer ? d + (n - m) : d - (m - n)
  // Squares sized so two workers' rows, the longest the box allows, fit.
  const s = WIDE / (k / FEWEST_WORKERS)
  return {
    title: 'More workers, less time',
    ask: `It takes ${workers(n)} ${d} days to paint a school. Working at the same rate, how long would it take `
      + `${workers(m)}?`,
    predict: {
      prompt: `${workers(m)} would take…`,
      on: {
        kind: 'choice',
        options: [daysWord(ans), daysWord(direct), daysWord(added)],
        correct: 0,
        wrong: [
          '',
          fewer
            ? `${daysWord(direct)} is FEWER days for fewer workers, as if the time went down with the workers. But the `
              + 'same job shared among fewer people leaves each of them more of it to do.'
            : `${daysWord(direct)} is MORE days for more workers, as if the time went up with the workers. But the `
              + 'same job shared among more people leaves each of them less of it to do.',
          fewer
            ? `${daysWord(added)} adds a day for each worker fewer, as if every worker were worth one day. A worker `
              + `who is not there leaves all ${d} days of their share for the others.`
            : `${daysWord(added)} takes a day off for each extra worker, as if every worker were worth one day. What `
              + 'a worker saves depends on how much work there is to share.',
        ],
      },
      right: `${daysWord(ans)}: ${fewer ? 'fewer workers, so longer' : 'more workers, so quicker'}.`,
      explain: [
        `Painting the school is ${n} × ${d} = ${k} worker-days of work: ${workers(n)} for ${d} days each.`,
        `${workers(m)} share those ${k} worker-days: ${k} ÷ ${m} = ${daysWord(ans)} each.`,
      ],
    },
    axes: { x: AX, y: rowsAxis(MOST_WORKERS, s) },
    control: {
      name: 'workers',
      verb: 'try',
      steps: [
        'The job as it was done',
        'Count the squares: the size of the job',
        'Then share the same job among your workers',
      ],
      stepCaptions: (drawn, current) => {
        const v = drawn[current] ?? m
        return [
          `${workers(n)}, ${d} days each: a row of squares for each worker`,
          `${n} rows of ${d}: ${k} squares, one for each worker for each day`,
          `The same ${k} squares shared among ${workers(v)}`
            + (Number.isInteger(k / v) ? '' : `: ${num(k / v)} days each, so a row ends part-way through a square — `
              + 'part of a day'),
        ]
      },
      render: (drawn, current, _before, step = 2) => {
        if (step === 0) return givenFigure(n, d, s, false)
        if (step === 1) return givenFigure(n, d, s, true)
        return shareFigure(n, d, drawn[current] ?? m, s)
      },
      prompt: `The same school, painted by as many workers as you like. Step through the picture to see the job as `
        + 'squares, then change the number of workers and watch the same squares shared out.',
      hint: `Any whole number of workers from ${FEWEST_WORKERS} to ${MOST_WORKERS}.`,
      domain: { min: FEWEST_WORKERS, max: MOST_WORKERS, step: 1 },
      suggest: [FEWEST_WORKERS, 2 * n <= MOST_WORKERS ? 2 * n : MOST_WORKERS],
      label: v => workers(v),
      row: v => [String(v), num(k / v), `${v} × ${num(k / v)} = ${k}`],
      coverage: drawn => {
        const more = drawn.some(v => v > n)
        const less = drawn.some(v => v < n)
        if (more && less) return null
        return more
          ? `Now try fewer workers than ${n}.`
          : less ? `Now try more workers than ${n}.` : `Try more workers than ${n}, and fewer.`
      },
    },
    observe: { headers: ['workers', 'days', 'workers × days'] },
    conclude: {
      sentence: [
        'Sharing the same job among more workers makes the time go ',
        '. To find the time, first work out the size of the job: ',
        '. Then ',
        '.',
      ],
      slots: [
        {
          options: ['down', 'up'],
          correct: 0,
          diagnosis: [
            '',
            'More workers share out the same squares, so every row is shorter: in your table, the days fell '
            + 'as the workers rose.',
          ],
          misconception: ['', 'direct_instead_of_inverse'],
        },
        {
          options: ['the number of workers × the amount of time', 'the amount of time ÷ the number of workers'],
          correct: 0,
          diagnosis: [
            '',
            `${d} ÷ ${n} is part of one worker's days, not the job. The job is every worker's days put together: `
            + `${n} rows of ${d} squares.`,
          ],
          misconception: ['', ''],
        },
        {
          options: ['divide it by the new number of workers', 'multiply it by the new number of workers'],
          correct: 0,
          diagnosis: [
            '',
            `${k} × ${m} would take longer than one worker alone, who takes ${k} days. The workers share the job, `
            + 'so each takes an equal part of it.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'Every worker does the same amount each day, so painting the school is a fixed number of worker-days — the '
        + 'squares in the picture. More workers share the squares out, so each has fewer days of them: twice '
        + 'the workers, half the time. That is why workers × days came out the same on every row of your table.',
    },
    naming: {
      term: 'inverse proportion',
      means: 'Two amounts are in inverse proportion when one goes up as the other goes down, and multiplying '
        + `them always gives the same number: the "workers × days" column in your table, ${k} on every row.`,
      elsewhere: '*Inverse* is the word behind *invert*: to turn something upside down, or the other way round. '
        + 'Inverse proportion is ordinary proportion turned round — one amount goes up as the other comes down. '
        + 'Builders price jobs in the unit you have been counting: a job of 50 person-days takes 5 people 10 days, '
        + 'or 10 people 5.',
      onThePaper: 'The question rarely says "inverse proportion". It says "working at the same rate": "It takes '
        + '6 machines 10 hours to fill an order. How long would it take 4 machines?" The method mark is for the '
        + 'size of the job, 60 machine-hours.',
    },
    check: [
      {
        questionId: Q_WALL,
        because: 'The section exactly: workers, days and the time for another number of workers. Its traps are '
          + 'ordinary proportion and the worker-days left undivided.',
      },
    ],
  }
}

// ─── Stage 2: how many workers? ──────────────────────────────────────────────

/**
 * The deadlines section 2 allows: no more than MOST_WORKERS workers needed, and
 * at least 3 — longer deadlines draw rows so long that the squares shrink.
 */
export const deadlineDomain = (k: number) => ({ min: Math.ceil(k / MOST_WORKERS), max: Math.floor(k / 3), step: 1 })

function stageDeadline(p: Params): Stage {
  const [n, d, T] = S2[p.s2]
  const k = n * d
  const exactly = k / T
  const up = Math.ceil(exactly)
  const down = Math.floor(exactly)
  const domain = deadlineDomain(k)
  // The longest row drawn is a worker's row to the latest deadline the box allows.
  const s = WIDE / domain.max
  const needed = (t: number) => Math.ceil(k / t - 1e-9)
  // Two to suggest: a deadline the job divides into exactly, and one it does not.
  const divides = Array.from({ length: domain.max - domain.min + 1 }, (_, j) => domain.min + j)
  const whole = divides.find(t => t !== T && Number.isInteger(k / t))!
  const notWhole = divides.find(t => t !== T && t !== whole && !Number.isInteger(k / t))!
  return {
    title: 'Workers for a deadline',
    ask: `It takes ${workers(n)} ${d} days to paint a school. It has to be painted in ${T} days. Working at the same `
      + 'rate, how many workers are needed?',
    predict: {
      prompt: `To finish in ${T} days, they need…`,
      on: {
        kind: 'choice',
        options: [workers(up), workers(down), `${num(exactly)} workers`],
        correct: 0,
        wrong: [
          '',
          `${workers(down)} rounds ${num(exactly)} to the nearest whole number. But with fewer workers than `
            + `${num(exactly)}, each of them has more than ${T} days of work: the painting would finish late.`,
          `${num(exactly)} workers is the number that would finish exactly on time. But nobody can send part of a `
            + 'worker: the answer has to be a whole number of people.',
        ],
      },
      right: `${workers(up)}: ${down} would not finish in time.`,
      explain: [
        `Painting the school is ${n} × ${d} = ${k} worker-days of work.`,
        `Done in ${T} days, that takes ${k} ÷ ${T} = ${num(exactly)} workers.`,
        `${workers(down)} would each take ${k} ÷ ${down} = ${daysWord(k / down)}, past the ${T} days; `
          + `${workers(up)} take ${k} ÷ ${up} = ${daysWord(k / up)}.`,
      ],
    },
    // As many rows as the shortest deadline needs: the most this figure ever draws.
    axes: { x: AX, y: rowsAxis(needed(domain.min), s) },
    control: {
      name: 'deadline',
      verb: 'try',
      render: (drawn, current) => deadlineFigure(k, drawn[current] ?? T, s),
      prompt: 'The same school, with a deadline of your own. Change how many days it has to be painted in: each '
        + 'worker takes on a row of squares up to the deadline, one under another, until the job is used up.',
      hint: `Any whole number of days from ${domain.min} to ${domain.max}.`,
      domain,
      suggest: [whole, notWhole],
      label: t => `${daysWord(t)}`,
      row: t => [String(t), num(k / t), String(needed(t)), daysWord(k - (needed(t) - 1) * t)],
      coverage: drawn => {
        if (!drawn.some(t => !Number.isInteger(k / t))) return 'Try a deadline the job does not divide into exactly.'
        if (!drawn.some(t => k / t - Math.floor(k / t) < 0.5 && !Number.isInteger(k / t))) {
          return 'Now find a deadline where the exact number of workers ends in less than .5. Which way does it '
            + 'round?'
        }
        if (!drawn.some(t => Number.isInteger(k / t))) return 'Now try a deadline the job divides into exactly.'
        return null
      },
    },
    observe: { headers: ['days allowed', 'workers exactly', 'workers needed', 'the last worker’s days'] },
    conclude: {
      sentence: [
        'To find how many workers are needed, work out ',
        ', then round ',
        '.',
      ],
      slots: [
        {
          options: ['the job ÷ the days allowed', 'the days allowed ÷ the job'],
          correct: 0,
          diagnosis: [
            '',
            `${T} ÷ ${k} is less than 1, and the school needs more than one worker. The job is shared out over the days: `
            + `${k} worker-days ÷ ${T} days.`,
          ],
          misconception: ['', 'divided_the_wrong_way_round'],
        },
        {
          options: ['up, even when the decimal is small', 'to the nearest whole number'],
          correct: 0,
          diagnosis: [
            '',
            `To the nearest, ${num(exactly)} is ${down}, and ${workers(down)} take ${daysWord(k / down)}: past the `
            + `${T}-day deadline. Needing any part of a worker more means one more whole worker.`,
          ],
          misconception: ['', ''],
        },
      ],
      because: 'The job ÷ the days allowed is how many workers would finish exactly on time. When it is not a whole '
        + 'number, the whole number below it is too few: working right up to the deadline, they still leave part '
        + 'of the job undone — the short row in the picture. However little that is, it takes one more worker.',
    },
    naming: {
      label: 'Worth knowing',
      term: 'round up for people',
      means: 'When the answer is a number of people, machines or coaches, the question decides which way to round, '
        + 'not the decimal. In your table, "workers needed" is always the whole number at or above "workers exactly".',
      elsewhere: 'A school trip does the same sum for coaches: 4.1 coaches of pupils means booking 5.',
      onThePaper: '"How many machines are needed to finish the order in 5 days?" The final mark is for the whole '
        + 'number; a decimal, or a number rounded down, does not get it.',
    },
    check: [
      {
        questionId: Q_HOW_MANY,
        because: 'The section exactly: a job, a deadline, and the workers needed. Its traps are rounding down, the '
          + 'unrounded number and the division the wrong way round.',
      },
    ],
  }
}

// ─── Stage 3: direct or inverse? ─────────────────────────────────────────────

function stageTell(p: Params): Stage {
  const [n, t, c, b] = S3[p.s3]
  // The same painters: the whole school (a fixed job), and the classrooms in t days (a fixed time).
  const days = (v: number) => (n * t) / v
  const rooms = (v: number) => (c * v) / n
  const more = b > n
  const F = days(b)
  const W = rooms(b)
  // Each trap is one question answered as the other kind.
  const daysDirect = (t * b) / n
  const roomsInverse = (c * n) / b
  const painters = (v: number) => `${v} ${plural(v, 'painter')}`
  const classrooms = (x: number) => `${num(x)} ${x === 1 ? 'classroom' : 'classrooms'}`
  const [jp, jh, jq] = JO[p.s3]
  const jOne = jh / jp
  const jAns = (jp * jh) / jq
  const pumps = (x: number) => `${x} ${plural(x, 'pump')}`
  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Jo worked this one out like this. Which is the first line that is wrong?',
    start: `${pumps(jp)} empty a pond in ${jh} hours. Working at the same rate, how long would ${pumps(jq)} take?`,
    lines: [
      { move: 'The pond', line: `${pumps(jp)} take ${jh} hours to empty it` },
      { move: 'One pump', line: `one pump takes ${jh} ÷ ${jp} = ${num(jOne)} hours` },
      { move: `${pumps(jq)}`, line: `${pumps(jq)} take ${jq} × ${num(jOne)} = ${num(jq * jOne)} hours` },
    ],
    wrongAt: 1,
    notHere: [
      'That one is right: it is what the question says. The slip comes later.',
      '',
      `${jq} × ${num(jOne)} is ${num(jq * jOne)}, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `One pump on its own takes LONGER than ${pumps(jp)}, not less: it has the whole pond to empty`,
        `It should be ${jh} ÷ ${jq}, for the ${pumps(jq)} in the question`,
        `${jh} ÷ ${jp} is not ${num(jOne)}`,
      ],
      correct: 0,
      wrong: [
        '',
        `${jh} ÷ ${jq} still divides the time by the pumps. The pumps share the pond, so the time and the pumps `
          + 'go opposite ways.',
        `${jh} ÷ ${jp} is ${num(jOne)}: the sum is right. It was the wrong sum to do.`,
      ],
      misconception: ['', 'direct_instead_of_inverse', ''],
    },
    fix: [
      `One pump does the work of ${jp === 2 ? 'both' : `all ${jp}`}, so it takes ${jp} × ${jh} = ${jp * jh} hours.`,
      `${pumps(jq)} share that: ${jp * jh} ÷ ${jq} = ${num(jAns)} hours, ${jq < jp ? 'longer' : 'quicker'} than `
        + `${pumps(jp)}, as ${jq < jp ? 'fewer' : 'more'} pumps should be.`,
    ],
  }
  return {
    title: 'Direct or inverse',
    intro: 'This section is about telling the two kinds of proportion apart, which is what the tick-box questions '
      + 'on the paper ask.',
    ask: `${painters(n)} take ${daysWord(t)} to paint a school with ${c} classrooms. They all work at the same rate.`,
    predict: {
      prompt: `Now there are ${painters(b)}. Work out both.`,
      on: {
        kind: 'numbers',
        parts: [
          {
            label: `How long would ${painters(b)} take to paint the school?`,
            unit: 'days',
            answer: F,
            right: `${daysWord(F)} for the school is right.`,
            traps: [
              {
                value: daysDirect,
                response: `${daysWord(daysDirect)} is ${more ? 'longer' : 'shorter'} than ${daysWord(t)}, as if `
                  + `${more ? 'more painters slowed the job down' : 'fewer painters sped it up'}. But the school is one job for `
                  + `the painters to share, so ${more ? 'more painters finish it sooner' : 'fewer painters take longer'}.`,
              },
              {
                value: t,
                response: `${daysWord(t)} is how long ${painters(n)} take. With ${painters(b)} sharing the same `
                  + 'school, the time changes.',
              },
            ],
            other: typed => `${typed} ${typed === '1' ? 'day' : 'days'} is not it. Find the size of the job first, `
              + 'in painter-days, then share it out.',
          },
          {
            label: `How many classrooms would ${painters(b)} paint in ${daysWord(t)}?`,
            unit: 'classrooms',
            answer: W,
            right: `${classrooms(W)} is right.`,
            traps: [
              {
                value: roomsInverse,
                response: `${classrooms(roomsInverse)} is ${more ? 'fewer' : 'more'} than ${c}, as if the classrooms `
                  + `were shared out like the school. But this time the ${daysWord(t)} are fixed, and every painter `
                  + `paints their own classrooms in them, so ${more ? 'more painters paint more' : 'fewer painters paint fewer'}.`,
              },
              {
                value: c,
                response: `${classrooms(c)} is what ${painters(n)} paint in ${daysWord(t)}. With ${painters(b)} `
                  + 'working the same days, the number changes.',
              },
              {
                // Schools, not classrooms: b of the n painters' work, as a fraction of the school.
                value: b / n,
                response: `${num(b / n)} is how much of the school ${painters(b)} paint in ${daysWord(t)}, counted `
                  + `in schools. The question counts classrooms, and the school has ${c} of them.`,
              },
            ],
            other: typed => `${typed} ${typed === '1' ? 'classroom' : 'classrooms'} is not it. Find how many one `
              + `painter paints in ${daysWord(t)} first.`,
          },
        ],
      },
      right: `${daysWord(F)} and ${classrooms(W)}. The same painters, but the days go ${more ? 'down' : 'up'} and the `
        + `classrooms go ${more ? 'up' : 'down'}: the school was a fixed job, and the ${daysWord(t)} were a fixed time.`,
      explain: [
        `The school: ${painters(n)} × ${daysWord(t)} = ${n * t} painter-days of work. Shared among ${painters(b)}, `
          + `that is ${n * t} ÷ ${b} = ${daysWord(F)}.`,
        `The classrooms: in ${daysWord(t)} one painter paints ${c} ÷ ${n} = ${num(c / n)}, so ${painters(b)} paint `
          + `${b} × ${num(c / n)} = ${classrooms(W)}.`,
      ],
    },
    control: {
      name: 'painters',
      prompt: `The same school, with ${c} classrooms. Change the number of painters, and compare the days to paint `
        + `the whole school with the classrooms painted in ${daysWord(t)}.`,
      hint: `Any whole number of painters from 1 to ${MOST_WORKERS}.`,
      domain: { min: 1, max: MOST_WORKERS, step: 1 },
      suggest: [2 * n <= MOST_WORKERS ? 2 * n : 1, n % 2 === 0 ? n / 2 : 1],
      label: v => painters(v),
      row: v => [String(v), num(days(v)), String(n * t), num(rooms(v)), num(c / n)],
      coverage: drawn => {
        if (new Set(drawn).size < 2) return 'Try a second number of painters, and compare the two rows.'
        const tried = new Set(drawn)
        if (!drawn.some(v => tried.has(2 * v))) {
          return 'Now try double one of your numbers of painters, and see what each column does.'
        }
        return null
      },
      // What the table showed, in the student's own rows (review 2026-12-12).
      found: drawn => {
        const v = drawn.find(x => drawn.includes(2 * x)) ?? drawn[0]
        const w = 2 * v
        return `From ${painters(v)} to ${w}, twice as many, the days for the school went from ${num(days(v))} to `
          + `${num(days(w))}, but the classrooms in ${daysWord(t)} went from ${num(rooms(v))} to ${num(rooms(w))}. `
          + `Painters × days stayed at ${n * t} on every row: the school, the same job however it is shared out. `
          + `Classrooms ÷ painters stayed at ${num(c / n)}: what one painter paints in ${daysWord(t)}.`
      },
    },
    observe: {
      headers: ['painters', 'days for the school', 'painters × days', `classrooms in ${daysWord(t)}`, 'classrooms ÷ painters'],
    },
    blocks: [jo],
    conclude: {
      sentence: [
        'Double one amount and see what the other does. If it ',
        ', the two are in inverse proportion: ',
        ' stays the same.',
      ],
      slots: [
        {
          options: ['halves', 'doubles too'],
          correct: 0,
          diagnosis: [
            '',
            'That is the classrooms in a fixed time: twice the painters, twice the classrooms. Amounts that grow '
            + 'together are in direct proportion.',
          ],
          misconception: ['', 'direct_instead_of_inverse'],
        },
        {
          options: ['one × the other', 'one ÷ the other'],
          correct: 0,
          diagnosis: [
            '',
            'One ÷ the other stays the same for the classrooms, classrooms ÷ painters: that is direct proportion. '
            + 'For the school it was painters × days, the size of the job.',
          ],
          misconception: ['', ''],
        },
      ],
      because: 'Which kind it is depends on what is fixed. When the job is fixed — a school to paint — the two '
        + 'amounts share it out, so their product is the job, and twice one leaves half as much for the other. That '
        + 'holds only while every painter goes at the same rate. When the time is fixed instead, each painter adds '
        + 'the same amount of work, so the two grow together and one ÷ the other is fixed.',
    },
    naming: {
      term: 'direct proportion',
      means: 'The other kind: two amounts that grow together, so one ÷ the other is always the same, like the '
        + '"classrooms ÷ painters" column in your table. Inverse proportion is its opposite, with the product fixed instead.',
      // Not workers and days, speed and time, or painters: those are the check's own right answers,
      // just under this card (review, 2026-12-24).
      elsewhere: 'Prices, recipes and maps are direct proportion. Inverse proportion turns up wherever something '
        + 'fixed is shared out: a bill and the people paying it, or a prize split among the winners.',
      onThePaper: 'A tick-box often asks which statement is true, or whether a new answer is more or less than an '
        + 'old one. Double one amount in your head, and see which way the other goes.',
    },
    check: [
      {
        questionId: Q_WHICH_INVERSE,
        because: 'The section as the tick-box asks it: four situations, and which one is inverse proportion. The '
          + 'others grow together, or are not proportion at all.',
      },
      {
        questionId: Q_SLOWER,
        note: 'This one asks what happens when the workers do not all work at the same rate.',
        because: 'The other Foundation tick-box: the same-rate assumption, and which way the answer moves when '
          + 'it fails.',
      },
    ],
  }
}

// ─── Stage 4: the graph (Higher) ─────────────────────────────────────────────

/** Both axes run 0 to k in twelve steps, so x = 1 puts y at the top and x = k puts it one step up. */
export const graphAxis = (k: number, label: string): RenderedAxis => ({ min: 0, max: k, step: k / 12, label })

/** The points of y = k ÷ x from `from` to `to`, close enough together to read as a curve. */
function curve(k: number, from: number, to: number, n = 40): [number, number][] {
  return Array.from({ length: n + 1 }, (_, j) => {
    const x = from + ((to - from) * j) / n
    return [x, k / x]
  })
}

/** A rectangle tall and thin: at least half the height of the graph. */
export const tall = (x: number) => x <= 2
/** A rectangle long and flat: at least half its width. */
export const flat = (k: number, x: number) => x >= k / 2

/** Whether the tries so far show the whole shape: a tall rectangle, a flat one, and three in all. */
export const shapeShown = (k: number, drawn: readonly number[]) =>
  new Set(drawn).size >= 3 && drawn.some(tall) && drawn.some(x => flat(k, x))

/**
 * Section 4: each point tried as the corner of a rectangle from (0, 0), x wide
 * and y tall, so every one has area k. The live rectangle reshapes as its
 * corner slides along the curve from the try shown before, whose rectangle
 * stays as an outline to compare with; every other try is just its corner.
 * Once the tries show the whole shape, the curve is drawn through the
 * corners, dashed.
 *
 * Why rectangles (review 2026-12-12): the dots alone only filled in a curve
 * already fixed, with nothing to change. A rectangle shows WHY the curve bends
 * and never reaches an axis — on an axis the rectangle would have no area.
 *
 * Only two rectangles, and no trail behind the moving corner (review
 * 2026-12-12): an outline for every try, and the solid line each slide left
 * along the curve, piled up into a mess after a few tries.
 */
export function graphFigure(k: number, drawn: readonly number[], current: number, before?: number): RenderedGrid {
  const x = graphAxis(k, 'x')
  const y = graphAxis(k, 'y')
  const v = drawn[current]
  const n = (a: number) => +a.toFixed(4)
  const NS = 'vector-effect="non-scaling-stroke"'
  const traces: Trace[] = []
  const labels: GridLabel[] = []
  if (shapeShown(k, drawn)) traces.push({ points: curve(k, 1, x.max), style: 'dashed' })
  const R = 4
  const rx = n(R * x.step / CELL)
  const ry = n(R * y.step / CELL)
  const prev = before !== undefined && before !== current ? drawn[before] : undefined
  // The try shown before: its rectangle, to compare with.
  const outline = prev === undefined ? ''
    : `<rect data-rect="ghost" x="0" y="0" width="${n(prev)}" height="${n(k / prev)}" fill="currentColor" `
      + `fill-opacity="0.05" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="4 3" ${NS}/>`
  // Every other try: its corner only.
  const corners = drawn
    .filter((_, j) => j !== current)
    .map(w => `<ellipse data-dot="ghost" cx="${n(w)}" cy="${n(k / w)}" rx="${rx}" ry="${ry}" fill="currentColor" `
      + 'fill-opacity="0.45"/>')
    .join('')
  let live = ''
  if (v !== undefined) {
    const from = prev ?? v
    const path = from === v ? [[v, k / v], [v, k / v]] as [number, number][] : curve(k, from, v, 24)
    const at = from === v ? 0.01 : 1.2
    const times = path.map((_, j) => (at * j) / (path.length - 1))
    const along = (i: 0 | 1) => path.map((pt, j) => [times[j], pt[i]] as [number, number])
    const moving = from !== v
    live = `<rect data-rect="live" x="0" y="0" width="${n(v)}" height="${n(k / v)}" fill="${colors.primary}" `
      + `fill-opacity="0.15" stroke="${colors.primary}" stroke-width="1.5" ${NS}>`
      + `${moving ? animate('width', along(0)) + animate('height', along(1)) : ''}</rect>`
      // The corner moves with the rectangle and leaves no line behind it.
      + `<ellipse data-dot="live" cx="${n(v)}" cy="${n(k / v)}" rx="${rx}" ry="${ry}" fill="${colors.primary}">`
      + `${moving ? animate('cx', along(0)) + animate('cy', along(1)) : ''}</ellipse>`
    const text = `${num(v)} wide × ${num(k / v)} tall = ${k}`
    labels.push({ x: fitLabel(x.max / 2, text, x), y: y.max, text, dy: 12, appear: at })
  }
  const grid = distanceTimeGrid({ x, y, traces, labels })
  // Dashed curve and corners under the rectangles; the live one on top.
  return { ...grid, background: grid.background + outline + corners + live }
}

function stageGraph(p: Params): Stage {
  const k = S4[p.s4]
  const ys = [1, 2, 3, 4].map(x => k / x)
  return {
    title: 'The graph (Higher)',
    higher: true,
    ask: `y is inversely proportional to x. When x = 2, y = ${k / 2}. Sketch the graph of y against x.`,
    predict: {
      prompt: 'What shape is the graph?',
      on: {
        kind: 'choice',
        options: [
          'a curve: steep at first, then flatter and flatter',
          'a straight line sloping down',
          'a straight line through (0, 0), sloping up',
        ],
        correct: 0,
        wrong: [
          '',
          'A straight line would drop by the same amount for every 1 across. These points drop by less and less, '
            + 'so they bend.',
          'A line through (0, 0) sloping up is direct proportion: y growing with x. Here y gets smaller as x grows.',
        ],
      },
      right: 'A curve, steep at first and then flatter and flatter.',
      explain: [
        `x × y is the same for every pair: 2 × ${k / 2} = ${k}, so y = ${k} ÷ x.`,
        `When x = 1, y = ${ys[0]}; when x = 2, y = ${ys[1]}; when x = 3, y = ${ys[2]}; when x = 4, y = ${ys[3]}.`,
        `Each 1 across, y drops by less: ${ys[0] - ys[1]}, then ${ys[1] - ys[2]}, then ${ys[2] - ys[3]}.`,
      ],
    },
    axes: { x: graphAxis(k, 'x'), y: graphAxis(k, 'y') },
    control: {
      name: 'x',
      prompt: `Each point on the graph is the corner of a rectangle from (0, 0), x wide and y tall, so its area is `
        + `x × y = ${k}. Choose x, and the page draws the rectangle. Make it tall and thin, then long and flat, and `
        + 'watch where the corner goes.',
      hint: `Any number from 1 to ${k}, in halves.`,
      domain: { min: 1, max: k, step: 0.5 },
      suggest: [3, 6],
      render: (drawn, current, before) => graphFigure(k, drawn, current, before),
      label: v => `x = ${num(v)}`,
      row: v => [num(v), num(k / v), String(k)],
      coverage: drawn => {
        if (new Set(drawn).size < 2) return 'Try another x, and compare the two rectangles.'
        const tried = new Set(drawn)
        if (!drawn.some(v => tried.has(2 * v))) return 'Now try double one of your x values: twice as wide.'
        if (!drawn.some(tall)) return 'Now make the rectangle tall and thin: an x of 2 or less.'
        if (!drawn.some(v => flat(k, v))) return `Now make it long and flat: an x of ${k / 2} or more.`
        return null
      },
    },
    observe: { headers: ['x, the width', 'y, the height', 'x × y, the area'] },
    conclude: {
      sentence: ['If y is inversely proportional to x, then y = ', ', and its graph is a curve that ', '.'],
      slots: [
        {
          options: ['k ÷ x', 'k × x', 'k − x'],
          correct: 0,
          diagnosis: [
            '',
            'y = k × x is direct proportion: a straight line through (0, 0), with y growing as x grows. Your y got '
            + 'smaller as x grew.',
            'y = k − x is a straight line, falling by the same amount for every 1 across. Your points fell by less '
            + 'and less: it was x × y that stayed the same, not x + y.',
          ],
          misconception: ['', 'direct_instead_of_inverse', 'added_instead_of_operating'],
        },
        {
          options: ['gets nearer and nearer both axes but never touches them', `crosses the x axis at x = ${k}`],
          correct: 0,
          diagnosis: [
            '',
            `At x = ${k}, y = ${k} ÷ ${k} = 1, not 0. However big x gets, y is never 0, because x × y still has to `
            + `make ${k}.`,
          ],
          misconception: ['', ''],
        },
      ],
      because: `Every point is the corner of a rectangle with area ${k}: x × y = ${k}, so y = ${k} ÷ x. A corner on `
        + 'the x axis would need a rectangle with no height, and so no area, and one on the y axis a rectangle with '
        + `no width. Neither can have area ${k}. So as x grows the rectangle gets longer and flatter, as x shrinks `
        + 'it gets taller and thinner, and the curve gets nearer and nearer both axes without ever reaching them.',
      algebraLead: 'In symbols, with k for the number every pair multiplies to:',
      algebra: 'xy = k, so y = {k/x}',
    },
    naming: {
      label: 'Worth knowing',
      term: 'the constant of proportionality',
      means: `k, the number every pair multiplies to: ${k} on your graph, the area of every rectangle. Find it from `
        + 'one pair, and y = k ÷ x gives every other.',
      elsewhere: 'Speed and time for one journey make the same curve: twice as fast, half as long. So does a gas '
        + 'kept at the same temperature: squash it into half the space and its pressure doubles, so pressure × '
        + 'volume stays the same. That is Boyle’s law, which you meet in GCSE Physics (the separate science) and '
        + 'again at A level.',
      onThePaper: '"y is inversely proportional to x. When x = 4, y = 9. Find y when x = 6." Higher papers also ask '
        + 'you to sketch the graph: a curve that never touches the axes.',
    },
    check: [
      {
        questionId: Q_FIND_Y,
        because: 'y = k ÷ x straight: a pair, k from it, then y for another x. Its traps are k given as the answer '
          + 'and an additive slip.',
      },
      {
        questionId: Q_X_DOUBLED,
        because: 'The graph\'s rule asked as the paper does in one mark: x multiplied, and what happens to y.',
      },
    ],
  }
}

export const inverseProportionInvestigation: Investigation = {
  skillId: 'inverse_proportion',
  title: 'Inverse Proportion',
  invite: 'you share the same job among more workers and fewer, and find out what stays the same.',
  outcomes: {
    lead: 'Two amounts are in inverse proportion when one goes up as the other goes down, and multiplying them '
      + 'always gives the same number: twice the workers, half the time. It is on Foundation and Higher papers as '
      + 'workers and days or taps and tanks, and the usual mistake is to treat it like ordinary proportion, where '
      + 'both go up together.',
    // calculate, find (apply); distinguish (analyse); explain (understand); describe (understand).
    points: [
      'calculate how long a job takes for any number of workers',
      'find how many workers are needed to finish by a deadline',
      'distinguish inverse proportion from direct proportion',
      'explain why twice the workers take half the time',
      'describe the graph of y = k ÷ x, on Higher',
    ],
  },
  parameters: {
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3] },
    // A different job in sections 1 and 2, so one section's numbers are not the other's.
    valid: p => S1[p.s1][0] * S1[p.s1][1] !== S2[p.s2][0] * S2[p.s2][1],
  },
  build: p => [stageShare(p), stageDeadline(p), stageTell(p), stageGraph(p)],
  /** The handover: workers leaving part-way through, sections 1 and 2 in one question (d4, draft). */
  transferQuestionIds: [Q_LEAVE],
  // Every published question on the skill is a section's check.
  // The handover, published after the lesson was built: worker-days, as section 1 teaches (2026-12-21).
  questionSections: { [Q_LEAVE]: 1 },
}
