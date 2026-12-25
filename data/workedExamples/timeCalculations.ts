import type { GridLabel, RenderedAxis, RenderedGrid } from '../../lib/questions/gridDraw'
import { barModelGrid, fitLabel, fmt, type BarPiece } from '../../lib/skills/investigationFigures'
import { clockText } from '../../lib/skills/clockTime'
import type { NamedWrong, Params, SolveStep } from '../investigations/types'
import type { WorkedBlock, WorkedExample } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Time calculations — the third worked-example stop (docs/audit/35, §4;
// design approved 2026-12-19).
//
// 66 Foundation marks over 38 coded parts: how long from one time to another,
// often off a timetable; hours and minutes, decimal hours among them; the
// 12-hour clock to the 24-hour; and working back from a time to be somewhere.
// Two of the parts take a clock time as the answer, so the stop has a box for
// one (lib/skills/clockTime.ts): `9:05` and `09:05` alike.
//
//   1. a worked example, narrated: count on along a timeline in minutes, and
//      why times do not take away like ordinary numbers;
//   2. a faded one: the first hop given, the rest and the total the student's;
//   3. worked examples of decimal hours, narrated: 2.5 hours is not 2 h 50;
//   4. Jo's 3.4 hours = 3 h 40 min;
//   5. the count of parts 1 and 2 again, every hop the student's;
//   6. worked examples of am and pm on the 24-hour clock, narrated;
//   7. a harder one: a film's end, from a pm time put on the 24-hour clock,
//      with a choice to help;
//   8. a question on its own, in minutes;
//   9. the same in words, worked back to a clock time.
//
// Parts 1, 2 and 5 count in minutes all the way, because the answer is in
// minutes (review, 2026-12-19); and the film is no longer the first question
// all the student's, since it asks for something new, with the 24-hour clock
// worked before it (review, 2026-12-19).
//
// The picture is a timeline drawn as a bar, as the fractions stop draws its
// bar: each hop a piece labelled with its length, the clock times at the
// joins, filling in with the working. It is not to scale: a 2-hour hop drawn
// twelve times a 10-minute one leaves no room to label the short ones.
//
// The numbers are drawn per visit from hand-picked sets, and the tests walk
// every draw: every line true, and no number standing for two things (the
// design's own 10:47 to 13:15 opened with a hop of 13 minutes to 11:00 beside
// the 13 of 13:00, so the sets start from 10:46).
// ─────────────────────────────────────────────────────────────────────────────

/** A length of time as the working writes it: 2 h 29 min, 2 h, 14 min. */
export function dur(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** A clock time typed without its colon, as ordinary subtraction reads it: 11:25 → 1125. */
const asNumber = (minutes: number) => Math.floor(minutes / 60) * 100 + (minutes % 60)

/** Minutes past midnight for a time on the clock: [10, 46] → 646. */
const at = (h: number, m: number) => h * 60 + m

/** A time on the 12-hour clock, as it is written: 7:40 pm. */
const pm = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')} pm`

// ─── The timeline ────────────────────────────────────────────────────────────

// Eight cells wide and capped at 400px, as the fractions bar is, so the
// labels are about 11px on a phone. The bar stops half a cell short of each
// side, so the clock times at its two ends sit centred under them.
export const AX: RenderedAxis = { min: 0, max: 48, step: 6, label: '' }
// Two cells high: the total above the bar and the times under it fit in the
// padding, and a third cell was empty space on a phone (2026-12-19).
const AY: RenderedAxis = { min: 0, max: 12, step: 6, label: '' }
export const BAR = { from: 3, to: 45, y: 3, height: 6 } as const
/** Seconds after the figure appears that what this line added fades in. */
const NEW_AT = 0.2

/**
 * Something on the timeline that turns up at a line of the working: shown
 * from `at` lines in, and before that `before` if there is one (a "?", or the
 * time as the question gives it).
 */
export type Mark = { text: string; at: number; before?: string }
/** A hop: its length, and how wide it is drawn against the others. */
export type Hop = Mark & { weight: number }

/** Where each join is, in axis units: the bar cut by the hops' weights. */
export function joinsAt(hops: readonly Hop[]): number[] {
  const total = hops.reduce((s, h) => s + h.weight, 0)
  const xs: number[] = [BAR.from]
  let run = 0
  for (const h of hops) {
    run += h.weight
    xs.push(BAR.from + ((BAR.to - BAR.from) * run) / total)
  }
  return xs
}

/**
 * The timeline when `at` lines of the working are in: the clock times under
 * the joins, each hop's length inside it, and the total above the bar once it
 * is found. What this line has just added fades in, so the picture moves on
 * with the working.
 */
export function timeline(opts: {
  joins: readonly Mark[]
  hops: readonly Hop[]
  total?: readonly Mark[]
  at: number
}): RenderedGrid {
  const { joins, hops, at: now } = opts
  const xs = joinsAt(hops)
  const appear = (m: Mark) => (m.at === now && now > 0 ? NEW_AT : undefined)
  const textOf = (m: Mark) => (now >= m.at ? m.text : m.before)
  const pieces: BarPiece[] = [{ from: BAR.from, to: BAR.to, fill: 'empty' }]
  const labels: GridLabel[] = []
  hops.forEach((h, k) => {
    if (now >= h.at) pieces.push({ from: xs[k], to: xs[k + 1], fill: 'light', appear: appear(h) })
    const text = textOf(h)
    if (text) labels.push({ x: (xs[k] + xs[k + 1]) / 2, y: BAR.y + BAR.height / 2, text, dy: 4, appear: appear(h) })
  })
  joins.forEach((j, k) => {
    const text = textOf(j)
    if (text) labels.push({ x: fitLabel(xs[k], text, AX), y: BAR.y, text, dy: 16, appear: appear(j) })
  })
  const total = [...(opts.total ?? [])].reverse().find(t => now >= t.at)
  if (total) labels.push({ x: (BAR.from + BAR.to) / 2, y: BAR.y + BAR.height, text: total.text, dy: -6, appear: appear(total) })
  // A join is cut once its time or the hop before it is known.
  const dividers = xs.filter((x, k) => k > 0 && k < xs.length - 1 && now >= Math.min(joins[k].at, hops[k - 1].at))
  return barModelGrid({
    x: AX,
    y: AY,
    bars: [{ y: BAR.y, height: BAR.height, pieces, dividers }],
    labels,
  })
}

// ─── The number sets ─────────────────────────────────────────────────────────
//
// Hand-picked so that no two numbers that mean different things in one part
// are the same (the tests hold it): a time's hours and minutes, each hop, the
// total and every named wrong answer.

/** [start h, start min, end h, end min]: how long from one to the other? Two whole hours between. */
const S1 = [[10, 46, 13, 15], [9, 41, 12, 25], [11, 43, 14, 25], [8, 37, 11, 15]] as const

/**
 * [start h, start min, end h, end min], one whole hour between: the first hop
 * given. Never 100 minutes in all, which "as if an hour were 100 minutes" would
 * give away.
 */
const S2 = [[9, 35, 11, 20], [8, 45, 10, 20], [11, 45, 13, 10], [13, 40, 15, 10]] as const

/**
 * [start h, start min, end h, end min]: the same count, every hop the
 * student's. Afternoon times, so the 24-hour clock is met before the film;
 * and never 40 minutes past, which counted up to 100 would give 60, the minutes
 * in an hour.
 */
const S8 = [[11, 45, 14, 35], [14, 35, 16, 20], [12, 55, 15, 20], [12, 35, 14, 5]] as const

/**
 * [pm h, pm min, am h, am min]: a pm time and an am time to write on the
 * 24-hour clock. The am hours a single figure, so the 0 in front shows; and
 * never 1 pm, the example the narration gives.
 */
const S9 = [[4, 25, 9, 5], [3, 10, 8, 45], [2, 35, 9, 20], [8, 15, 7, 50]] as const

/**
 * [hours, hours, quarter, minutes]: hours + 0.5 to write in hours and minutes,
 * then hours + 0.25 or 0.75, then minutes to write the other way. None of the
 * three the same time, and none of the minutes the 50 that 2.5 hours is not.
 */
const S3 = [[2, 1, 0.25, 200], [3, 2, 0.75, 260], [1, 3, 0.25, 160], [4, 1, 0.75, 140]] as const

/**
 * [hours, tenths]: Jo writes hours.tenths as hours and tenths × 10 minutes.
 * Never 0.3 or 0.5, whose 30 and 50 minutes are the half hour of the decimal
 * examples just before: Jo's 4.3 h = 4 h 30 min sat under 4.5 h = 4 h 30 min.
 */
const S4 = [[3, 4], [5, 2], [1, 4], [2, 1]] as const

/**
 * [start pm h, start min, hours, minutes]: a film. The minutes go past the
 * hour, so the hour they make has to be carried; and never one hour long, where
 * forgetting the hour and forgetting to carry give the same time.
 */
const S5 = [[7, 40, 2, 35], [6, 50, 3, 15], [5, 45, 3, 25], [4, 55, 2, 20]] as const

/** [start h, start min, end h, end min]: how many minutes, on its own. */
const S6 = [[8, 50, 11, 25], [8, 40, 11, 10], [7, 55, 10, 20], [9, 45, 12, 25]] as const

/**
 * [arrive h, arrive min, bus, walk]: the latest Sam can leave. The journey is
 * longer than the minutes past the hour, so counting back crosses it; and
 * taken away like an ordinary number it leaves more than 59 minutes.
 */
const S7 = [[9, 15, 35, 12], [8, 20, 25, 14], [9, 10, 30, 16], [8, 25, 40, 9]] as const

/** Wrong numbers worth naming: each typed exactly, not the answer, and not named already. */
function named(answer: number, list: readonly NamedWrong<number>[]): NamedWrong<number>[] {
  const out: NamedWrong<number>[] = []
  for (const w of list) {
    const exact = Math.abs(w.value * 100 - Math.round(w.value * 100)) < 1e-9
    if (!exact || w.value === answer || out.some(o => o.value === w.value)) continue
    out.push({ ...w, value: +w.value.toFixed(2) })
  }
  return out
}

/** The hops from one time to a later one: to the next whole hour, whole hours, then the minutes past. */
function hopsOf(sh: number, sm: number, eh: number, em: number) {
  return { a: 60 - sm, hours: eh - sh - 1, b: em, total: at(eh, em) - at(sh, sm) }
}

/**
 * The timeline of a count from one time to another, in minutes: a line of
 * working per hop, then the total in minutes above the bar.
 */
function countOn(sh: number, sm: number, eh: number, em: number) {
  const { a, hours, b, total } = hopsOf(sh, sm, eh, em)
  return (now: number) => timeline({
    at: now,
    joins: [
      { text: clockText(at(sh, sm)), at: 0 },
      { text: clockText(at(sh + 1, 0)), at: 1 },
      { text: clockText(at(eh, 0)), at: 2 },
      { text: clockText(at(eh, em)), at: 0 },
    ],
    hops: [
      { text: `${a} min`, at: 1, weight: 1 },
      { text: `${hours * 60} min`, at: 2, weight: 2 },
      { text: `${b} min`, at: 3, weight: 1 },
    ],
    total: [{ text: `${total} min`, at: 4 }],
  })
}

/** The last line of a count: the hops added, all in minutes. */
const addHops = (a: number, hours: number, b: number) => `${a} + ${hours * 60} + ${b} = `

// ─── The steps ───────────────────────────────────────────────────────────────

function worked(p: Params): WorkedBlock {
  const [sh, sm, eh, em] = S1[p.s1]
  const { a, hours, b, total } = hopsOf(sh, sm, eh, em)
  const [from, to] = [clockText(at(sh, sm)), clockText(at(eh, em))]
  const [hour1, hourN] = [clockText(at(sh + 1, 0)), clockText(at(eh, 0))]
  const between = Array.from({ length: hours }, (_, k) => clockText(at(sh + 2 + k, 0))).join(', ')
  return {
    kind: 'solve',
    label: 'Worked example',
    // Said the way a teacher at the front of the class would say it, as the
    // other stops' first examples are (review, 2026-12-16), with the plan in
    // one sentence.
    intro: 'To find how many minutes it is from one time to another, count on along a timeline: up to the next whole '
      + 'hour, then the whole hours, then the minutes left. Read each step, then show the next.',
    start: `How many minutes is it from ${from} to ${to}?`,
    figure: countOn(sh, sm, eh, em),
    explained: true,
    steps: [
      {
        move: 'You can\'t take one time from the other as you would ordinary numbers, because an hour is 60 minutes, '
          + `not 100. So count on instead, a hop at a time. First, from ${from} up to the next whole hour, ${hour1}: `
          + `that is ${a} minutes, because ${sm} + ${a} = 60.`,
        line: `${from} to ${hour1} = ${a} min`,
      },
      {
        // In minutes as it goes, because the answer is in minutes: no hours
        // to turn into minutes at the end (review, 2026-12-19).
        move: `Next, the whole hours. From ${hour1} to ${hourN} is ${hours} hours: count them, ${between}. Each hour `
          + `is 60 minutes, so that is ${hours} × 60 = ${hours * 60} minutes.`,
        line: `${hour1} to ${hourN} = ${hours * 60} min`,
      },
      {
        move: `Last, the minutes past the hour. From ${hourN} to ${to} is ${b} minutes.`,
        line: `${hourN} to ${to} = ${b} min`,
      },
      {
        move: 'Add the hops. They are all in minutes, so they add as ordinary numbers.',
        line: `${addHops(a, hours, b)}${total} min`,
      },
    ],
    after: `So it is ${total} minutes from ${from} to ${to}. Taken away as ordinary numbers, `
      + `${asNumber(at(eh, em))} − ${asNumber(at(sh, sm))} = ${asNumber(at(eh, em)) - asNumber(at(sh, sm))}, which is wrong: `
      + 'it counts 100 minutes in every hour.',
  }
}

function finish(p: Params): WorkedBlock {
  const [sh, sm, eh, em] = S2[p.s2]
  const { a, hours, b, total } = hopsOf(sh, sm, eh, em)
  const [from, to] = [clockText(at(sh, sm)), clockText(at(eh, em))]
  return {
    kind: 'solve',
    label: 'Now finish one',
    // The same hops as the worked example, each the next natural step (the
    // pilot's lesson): the whole hours, the minutes past, then the total.
    intro: 'The same hops as before, in minutes. The first one is done for you: work out the next hops, then the total.',
    start: `How many minutes is it from ${from} to ${to}?`,
    figure: countOn(sh, sm, eh, em),
    showMe: true,
    steps: [
      { move: 'Up to the next whole hour', line: `${from} to ${clockText(at(sh + 1, 0))} = ${a} min` },
      hoursHop(sh, eh, hours),
      minutesHop(eh, em),
      addStep(a, hours, b, total),
    ],
    after: `So it is ${total} minutes from ${from} to ${to}.`,
  }
}

// The hops of a count as steps for the student to type, all in minutes: the
// faded part asks for the last three, the count on its own for all four.

/** Up to the next whole hour, from a time some minutes past. */
function firstHop(sh: number, sm: number): SolveStep {
  const [from, hour1] = [clockText(at(sh, sm)), clockText(at(sh + 1, 0))]
  const a = 60 - sm
  return {
    move: 'Up to the next whole hour',
    line: `${from} to ${hour1} = ${a} min`,
    ask: {
      kind: 'type',
      before: `${from} to ${hour1} = `,
      answer: a,
      after: ' min',
      wrong: named(a, [
        {
          value: sm,
          why: `${sm} is the minutes past ${clockText(at(sh, 0))} at the start. This hop is the minutes still to go, from `
            + `${from} up to ${hour1}.`,
          misconception: '',
        },
        {
          value: 100 - sm,
          why: `${100 - sm} counts up to 100, as if an hour were 100 minutes. An hour is 60 minutes.`,
          misconception: 'converted_with_the_wrong_factor',
        },
      ]),
    },
  }
}

/** The whole hours, in minutes. */
function hoursHop(sh: number, eh: number, hours: number): SolveStep {
  const [hour1, hourN] = [clockText(at(sh + 1, 0)), clockText(at(eh, 0))]
  return {
    move: 'Then the whole hours, in minutes',
    line: `${hour1} to ${hourN} = ${hours * 60} min`,
    ask: {
      kind: 'type',
      before: `${hour1} to ${hourN} = `,
      answer: hours * 60,
      after: ' min',
      wrong: named(hours * 60, [
        {
          value: hours,
          why: `${hours} is this hop in hours. The line counts it in minutes.`,
          misconception: 'answer_not_in_requested_form',
        },
        {
          value: hours * 100,
          why: `${hours * 100} counts 100 minutes in each hour. Think how many minutes an hour really has.`,
          misconception: 'converted_with_the_wrong_factor',
        },
        {
          value: (eh - sh) * 60,
          why: `${(eh - sh) * 60} is the minutes from ${clockText(at(sh, 0))} to ${hourN}. This hop starts at ${hour1}.`,
          misconception: '',
        },
      ]),
    },
  }
}

/** The minutes past the last whole hour. */
function minutesHop(eh: number, em: number): SolveStep {
  const [hourN, to] = [clockText(at(eh, 0)), clockText(at(eh, em))]
  return {
    move: 'Then the minutes past the last whole hour',
    line: `${hourN} to ${to} = ${em} min`,
    ask: {
      kind: 'type',
      before: `${hourN} to ${to} = `,
      answer: em,
      after: ' min',
      wrong: named(em, [
        {
          value: 60 - em,
          why: `${60 - em} minutes is from ${to} on to ${clockText(at(eh + 1, 0))}. This hop goes from ${hourN} up to ${to}.`,
          misconception: '',
        },
      ]),
    },
  }
}

/** The hops added. */
function addStep(a: number, hours: number, b: number, total: number): SolveStep {
  return {
    move: 'Add the hops',
    line: `${addHops(a, hours, b)}${total} min`,
    ask: {
      kind: 'type',
      before: addHops(a, hours, b),
      answer: total,
      after: ' min',
      wrong: named(total, [
        {
          value: total / 60,
          why: `${fmt(total / 60)} is the time in hours. The question asks for minutes.`,
          misconception: 'unit_not_converted',
        },
        {
          value: a + b,
          why: `${a + b} leaves out the ${hours * 60} minutes in the middle. Add all the hops.`,
          misconception: 'omitted_a_final_step',
        },
      ]),
    },
  }
}

function count(p: Params): WorkedBlock {
  // s4 draws this set too, as s3 draws Sam's: a seventh parameter would be
  // too many draws to walk.
  const [sh, sm, eh, em] = S8[p.s4]
  const { a, hours, b, total } = hopsOf(sh, sm, eh, em)
  const [from, to] = [clockText(at(sh, sm)), clockText(at(eh, em))]
  return {
    kind: 'solve',
    label: 'Your turn',
    // The count of the first two parts, all of it the student's, before the
    // film asks for something new (review, 2026-12-19, as the simplifying
    // stop's round 2 put a question in its own style first).
    intro: 'The same hops again, all of them yours this time: each hop in minutes, then the total.',
    start: `How many minutes is it from ${from} to ${to}?`,
    figure: countOn(sh, sm, eh, em),
    showMe: true,
    steps: [firstHop(sh, sm), hoursHop(sh, eh, hours), minutesHop(eh, em), addStep(a, hours, b, total)],
    after: `So it is ${total} minutes from ${from} to ${to}.`,
  }
}

function decimalHours(p: Params): WorkedBlock {
  const [h1, h2, q, mins] = S3[p.s3]
  const d1 = h1 + 0.5
  const d2 = h2 + q
  const [h3, m3] = [Math.floor(mins / 60), mins % 60]
  return {
    kind: 'solve',
    label: 'Worked example: decimal hours',
    // A new idea, so narrated like the first example, and the fading starts
    // again from it (lib/skills/workedExample.ts, fadingProblems). Each example
    // under its own heading (review, 2026-12-18).
    intro: 'A time in hours can have a decimal part, and that part is a fraction of an hour, not a number of minutes. '
      + 'The plan: keep the whole hours, then turn the decimal part into minutes. Examples of that first, then one '
      + 'the other way, from minutes: read each step, then show the next.',
    start: `Write ${d1} hours in hours and minutes`,
    explained: true,
    steps: [
      {
        move: `${d1} hours is ${h1} whole ${h1 === 1 ? 'hour' : 'hours'} and 0.5 of an hour. The whole hours stay as they are.`,
        line: `${d1} h = ${h1} h + 0.5 h`,
      },
      {
        move: '0.5 of an hour is not 50 minutes. The decimal is a part of an hour, and an hour is 60 minutes, so '
          + '0.5 of an hour is 0.5 of 60 minutes.',
        line: '0.5 h = 0.5 × 60 = 30 min',
      },
      {
        move: `Put them back together: ${d1} hours is ${h1} h 30 min, not ${h1} h 50 min. Half an hour is 30 minutes.`,
        line: `${d1} h = ${h1} h 30 min`,
      },
      {
        opens: `Write ${d2} hours in hours and minutes`,
        move: `The same method. Keep the ${dur(h2 * 60)}, and ${q} of an hour is ${q} of 60 minutes.`,
        line: `${q} h = ${q} × 60 = ${q * 60} min`,
      },
      {
        move: `So ${d2} hours is ${dur(h2 * 60 + q * 60)}, not ${h2} h ${Math.round(q * 100)} min.`,
        line: `${d2} h = ${dur(h2 * 60 + q * 60)}`,
      },
      {
        opens: `Write ${mins} minutes in hours and minutes`,
        move: `The other way round: take out as many whole hours as fit. Each hour is 60 minutes, so ${h3} hours `
          + `is ${h3} × 60 = ${h3 * 60} minutes, and one more hour would be too many.`,
        line: `${mins} min = ${h3 * 60} min + ${m3} min`,
      },
      {
        move: `${h3 * 60} minutes is ${h3} hours, with ${m3} minutes left over.`,
        line: `${mins} min = ${dur(mins)}`,
      },
    ],
    after: `The decimal part of an hour is a fraction of 60 minutes: 0.5 h is 30 min, and ${q} h is ${q * 60} min. `
      + 'The figures after the point are never the minutes.',
  }
}

function jo(p: Params): WorkedBlock {
  const [h, t] = S4[p.s4]
  const d = `${h}.${t}`
  const right = 6 * t
  // "1 whole hours" and "1 minutes" on the draws with a 1 (review, 2026-12-24).
  const hours = `${h} ${h === 1 ? 'hour' : 'hours'}`
  const minutes = `${t} ${t === 1 ? 'minute' : 'minutes'}`
  return {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo was asked to write ${d} hours in hours and minutes. Which is the first step that is wrong?`,
    start: `Write ${d} hours in hours and minutes`,
    lines: [
      { move: 'Keep the whole hours', line: `${d} h = ${h} h + 0.${t} h` },
      { move: 'Turn the decimal part into minutes', line: `0.${t} h = ${10 * t} min` },
      { move: 'Put them together', line: `${d} h = ${h} h ${10 * t} min` },
    ],
    wrongAt: 1,
    notHere: [
      `${d} hours is ${h} whole ${h === 1 ? 'hour' : 'hours'} and 0.${t} of an hour. That step is right.`,
      '',
      `${h} h and ${10 * t} min make ${h} h ${10 * t} min, so that follows from the line before. The slip is earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that step?',
      options: [
        `Jo read 0.${t} h as ${10 * t} minutes, but an hour is 60 minutes, not 100: 0.${t} h is 0.${t} of 60 minutes`,
        `Jo should have written 0.${t} h as ${t} min`,
        `Jo should have turned the ${hours} into minutes first`,
      ],
      correct: 0,
      wrong: [
        '',
        `0.${t} h isn't ${minutes} either: the figures after the point aren't minutes at all. It is 0.${t} of the `
          + '60 minutes in an hour.',
        `Turning it all into minutes works too: ${d} × 60 is the time in minutes. The order isn't what went wrong.`,
      ],
      misconception: ['', 'converted_with_the_wrong_factor', ''],
    },
    fix: [
      `0.${t} of an hour is 0.${t} of 60 minutes: 0.${t} × 60 = ${right} min.`,
      `So ${d} h = ${h} h ${right} min.`,
      `Check: ${right} ÷ 60 = 0.${t}, so ${right} minutes is 0.${t} of an hour.`,
    ],
  }
}

function twentyFour(p: Params): WorkedBlock {
  // s5 draws this set too, beside the film it leads into; no pm time is the
  // film's own.
  const [h, m, ah, am] = S9[p.s5]
  const amText = `${ah}:${String(am).padStart(2, '0')} am`
  return {
    kind: 'solve',
    label: 'Worked example: am and pm',
    // A new idea, so narrated, and the fading starts again from it, as the
    // decimal hours do (review, 2026-12-19: the film was the first time the
    // 24-hour clock was asked for). No figures in the intro or the label, as
    // in every stop: the numbers are the question's.
    intro: 'A time with am or pm can be written on a clock with no am or pm, the way timetables write it. The plan: '
      + 'an am time keeps its hours, and a pm time carries on counting the hours from noon. Read each step, then '
      + 'show the next.',
    start: `Write ${pm(h, m)} on the 24-hour clock`,
    explained: true,
    steps: [
      {
        move: `pm means after 12 noon. After noon the 24-hour clock doesn't go back to 1: it carries on counting, so `
          + `1 pm is 13:00. So add 12 to the hours: ${h} + 12 = ${h + 12}. The minutes stay as they are.`,
        line: `${pm(h, m)} = ${clockText(at(h + 12, m))}`,
      },
      {
        opens: `Write ${amText} on the 24-hour clock`,
        move: `am means before 12 noon, so the hours stay as they are. The 24-hour clock writes the hours with 2 `
          + `figures, so ${ah} is written 0${ah}.`,
        line: `${amText} = ${clockText(at(ah, am))}`,
      },
    ],
    // True of the 12 o'clock hours too: 12:30 pm is not 24:30, nor 12:30 am 12:30 (review, 2026-12-24).
    after: 'So add 12 to the hours of a pm time from 1 pm on, and keep the hours of an am time, with a 0 in front of a '
      + 'single figure. The 12 o\'clock hours are the exceptions: from 12 noon to 12:59 pm the hours stay 12, and '
      + 'from midnight to 12:59 am they are 00. Noon itself is 12:00, and midnight is 00:00.',
  }
}

function film(p: Params): WorkedBlock {
  const [h, m, H, M] = S5[p.s5]
  const start = at(h + 12, m)
  const end = start + H * 60 + M
  const answer = clockText(end)
  const twelve = `${Math.floor(end / 60) - 12}:${String(end % 60).padStart(2, '0')}`
  const noCarry = `${h + 12 + H}:${m + M}`
  return {
    kind: 'solve',
    label: 'A harder one',
    // Something new on two counts, so it comes after the count all the
    // student's, with a choice to help (review, 2026-12-19): the time at the
    // end is asked for, not the length, and the start is a pm time.
    intro: 'This time the question asks when something ends, from a pm time. Choose the first step, then type the answer.',
    start: `A film starts at ${pm(h, m)} and lasts ${dur(H * 60 + M)}. When does it end? Give the time on the 24-hour clock.`,
    figure: now => timeline({
      at: now,
      joins: [
        { text: clockText(start), at: 1, before: pm(h, m) },
        { text: clockText(start + H * 60), at: 2, before: '?' },
        { text: answer, at: 2, before: '?' },
      ],
      hops: [
        { text: dur(H * 60), at: 0, weight: 2 },
        { text: dur(M), at: 0, weight: 1 },
      ],
    }),
    showMe: true,
    steps: [
      {
        move: 'pm is after 12 noon, so on the 24-hour clock add 12 to the hours',
        line: `${pm(h, m)} = ${clockText(start)}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `${pm(h, m)} = ${clockText(at(h, m))}`,
              why: `${clockText(at(h, m))} is in the morning, am. pm is after 12 noon, so add 12 to the hours.`,
              misconception: '',
            },
            {
              line: `${pm(h, m)} = ${clockText(at(h + 10, m))}`,
              why: `${clockText(at(h + 10, m))} adds 10 to the hours. For a time after noon, the 24-hour clock adds 12.`,
              misconception: '',
            },
          ],
        },
      },
      {
        move: `Count on the ${dur(H * 60)}, then the ${dur(M)}`,
        line: `The film ends at ${answer}`,
        ask: {
          kind: 'type',
          clock: true,
          before: 'The film ends at ',
          answer,
          after: '',
          wrong: [
            {
              // The 12-hour clock left as it is. Not tagged: the coded papers'
              // am_pm_confusion and 24_hour_format are two parts of one skill,
              // short of data/misconceptions.ts's bar (2026-12-19).
              value: twelve,
              why: `${twelve} is a time in the morning on the 24-hour clock. The film starts and ends after 12 noon, so on `
                + 'the 24-hour clock its hours are past 12.',
              misconception: '',
            },
            {
              value: noCarry,
              why: `${noCarry} has ${m + M} minutes, but an hour is only 60 minutes: each 60 minutes makes another hour.`,
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: clockText(start + H * 60),
              why: `${clockText(start + H * 60)} is the end of the ${dur(H * 60)}. The film lasts ${dur(M)} more than that.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: clockText(end - 60),
              why: `${clockText(end - 60)} drops the hour the minutes make: ${m} min and ${M} min come to more than 60 min.`,
              misconception: '',
            },
            {
              value: clockText(start + M),
              why: `${clockText(start + M)} counts on the ${dur(M)} but not the ${dur(H * 60)}.`,
              misconception: 'omitted_a_final_step',
            },
          ],
        },
      },
    ],
    after: `The film ends at ${answer}: ${clockText(start)} and ${dur(H * 60)} is ${clockText(start + H * 60)}, and `
      + `${dur(M)} more is ${answer}.`,
  }
}

function minutesAlone(p: Params): WorkedBlock {
  const [sh, sm, eh, em] = S6[p.s6]
  const { a, hours, b, total } = hopsOf(sh, sm, eh, em)
  const [from, to] = [clockText(at(sh, sm)), clockText(at(eh, em))]
  const [th, tm] = [Math.floor(total / 60), total % 60]
  const [E, S] = [asNumber(at(eh, em)), asNumber(at(sh, sm))]
  return {
    kind: 'solve',
    label: 'On your own',
    intro: 'Just the question this time. Work it out, on paper if it helps, and type the answer.',
    start: `How many minutes is it from ${from} to ${to}?`,
    showMe: true,
    steps: [
      {
        // The method without its numbers: any wrong answer nobody named is
        // answered with the move, so the working would give the answer away.
        move: 'Count on to the next whole hour, then the whole hours, then the minutes left, and turn the hours into minutes',
        line: `${from} to ${to} = ${total} min`,
        ask: {
          kind: 'type',
          before: `${from} to ${to} = `,
          answer: total,
          after: ' min',
          wrong: named(total, [
            {
              value: E - S,
              why: `${E - S} is ${E} − ${S}, the times taken away like ordinary numbers. That counts 100 minutes in `
                + 'an hour, but an hour is 60 minutes.',
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: (E - S) / 100,
              why: `${fmt((E - S) / 100)} is the times taken away like decimals. An hour is 60 minutes, not 100, so `
                + 'times don\'t take away like that.',
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: a,
              why: `${a} minutes only takes you to ${clockText(at(sh + 1, 0))}, the first whole hour. Keep counting on to ${to}.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: th + tm / 100,
              why: `${fmt(th + tm / 100)} writes ${dur(total)} with a point, but ${fmt(th + tm / 100)} hours is not ${dur(total)}: `
                + 'the figures after the point are not minutes. The question asks for minutes.',
              misconception: 'unit_not_converted',
            },
            {
              value: th * 100 + tm,
              why: `${th * 100 + tm} is ${dur(total)} written as one number, as if an hour were 100 minutes. Each `
                + 'hour is 60 minutes.',
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: th + tm,
              why: `${th + tm} adds the ${th} hours to the ${tm} minutes as if they were minutes too. Each hour is 60 minutes.`,
              misconception: 'unit_not_converted',
            },
            {
              value: a + b,
              why: `${a + b} leaves out the whole hours in the middle.`,
              misconception: 'omitted_a_final_step',
            },
          ]),
        },
      },
    ],
    after: `${from} to ${clockText(at(sh + 1, 0))} is ${dur(a)}, ${clockText(at(sh + 1, 0))} to ${clockText(at(eh, 0))} `
      + `is ${dur(hours * 60)}, and ${clockText(at(eh, 0))} to ${to} is ${dur(b)}: ${a} + ${hours * 60} + ${b} = ${total} minutes.`,
  }
}

function inContext(p: Params): WorkedBlock {
  // s3 draws this set too: a seventh parameter would make 16,384 draws, too
  // many to walk (the pilot's note). Each block reads only its own set.
  const [ah, am, bus, walk] = S7[p.s3]
  const arrive = at(ah, am)
  const journey = bus + walk
  const leave = arrive - journey
  const answer = clockText(leave)
  const naive = asNumber(arrive) - journey
  const naiveText = `${Math.floor(naive / 100)}:${String(naive % 100).padStart(2, '0')}`
  return {
    kind: 'solve',
    label: 'In context',
    intro: 'Now a question in words, as the paper asks it: the same counting, but back from a time. Work it out, '
      + 'and type the answer.',
    start: `Sam must get to school by ${clockText(arrive)}. The bus ride takes ${bus} minutes, then he walks for `
      + `${walk} minutes. What is the latest time he can leave home? Give the time on the 24-hour clock.`,
    showMe: true,
    steps: [
      {
        // The method without its numbers, as the other question on its own is.
        move: 'Add up the journey, then count back that long from the time he must get there',
        line: `Sam must leave by ${answer}`,
        ask: {
          kind: 'type',
          clock: true,
          before: 'Sam must leave by ',
          answer,
          after: '',
          wrong: [
            {
              value: clockText(arrive + journey),
              why: `${clockText(arrive + journey)} counts on from ${clockText(arrive)}, but Sam leaves before he gets `
                + 'there: count back.',
              misconception: '',
            },
            {
              value: naiveText,
              why: `${naiveText} has ${naive % 100} minutes, from taking ${journey} from ${asNumber(arrive)} like an `
                + 'ordinary number. An hour is 60 minutes, so the minutes on a clock go up to 59.',
              misconception: 'converted_with_the_wrong_factor',
            },
            {
              value: clockText(arrive - bus),
              why: `${clockText(arrive - bus)} counts back only the bus ride. The walk takes time too.`,
              misconception: 'omitted_a_final_step',
            },
            {
              value: clockText(arrive - walk),
              why: `${clockText(arrive - walk)} counts back only the walk. The bus ride takes time too.`,
              misconception: 'omitted_a_final_step',
            },
          ],
        },
      },
    ],
    after: `The journey is ${bus} + ${walk} = ${journey} minutes. Back ${am} minutes from ${clockText(arrive)} is `
      + `${clockText(at(ah, 0))}, and back ${journey - am} more is ${answer}: ${am} + ${journey - am} = ${journey}.`,
  }
}

// ─── The worked example ──────────────────────────────────────────────────────

export const timeCalculationsWorkedExample: WorkedExample = {
  skillId: 'time_calculations',
  title: 'Time Calculations',
  lead: 'Time calculations ask how long it is from one time to another, or what the time will be after so long: '
    + 'in hours and minutes, and on the 24-hour clock. They turn up on the Foundation papers, often with a '
    + 'timetable or a journey.',
  invite: 'you see how to count on along a timeline and how to read decimal hours, then do more of it yourself '
    + 'each time, until the last one is all yours.',
  parameters: {
    values: {
      s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3], s5: [0, 1, 2, 3],
      s6: [0, 1, 2, 3],
    },
  },
  build: p => [worked(p), finish(p), decimalHours(p), jo(p), count(p), twentyFour(p), film(p), minutesAlone(p), inContext(p)],
}

/** For the tests: the number sets, so every one can be checked for coincidences. */
export const TIME_SETS = { S1, S2, S3, S4, S5, S6, S7, S8, S9 } as const
