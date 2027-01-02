import type { Params, SolveStep } from '../investigations/types'
import type { RenderedGrid } from '../../lib/questions/gridDraw'
import { barChart, barToDraw, pictogram, type ChartBar, type PictogramRow } from '../../lib/skills/chartFigures'
import type { WorkedBlock, WorkedExample } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Simple charts — the fifth worked-example stop (docs/audit/35, §4; design
// approved 2026-12-23).
//
// About 94 Foundation marks over 57 coded parts: reading a chart (values,
// differences, totals) and drawing one (a missing bar) carry about the same.
// Two charts, one idea: find what one symbol, or one square of the scale, is
// worth before counting any.
//
//   1. a worked example, narrated: a pictogram with half a symbol;
//   2. a faded one: a quarter of a symbol, then the total;
//   3. backwards: how many symbols show so many people;
//   4. two worked examples, narrated: a bar read, then two bars compared;
//   5. Jo counts every square as 1;
//   6. the missing bar: its value from the total, then the bar DRAWN on the
//      chart, marked by checkGridDraw (lib/skills/barDrawing.ts);
//   7. a plain question on its own: how many more;
//   8. a question in words on its own: a pictogram of tickets, and their price.
//
// 7 and 8 have no help, but each has its chart: that is part of the question
// (lib/skills/workedExample.ts, unscaffolded).
//
// No new misconception id. The coded papers' own codes here, pictogram_key_scale
// (2 parts), part_symbol_value (2) and misread_the_key (1), are short of
// data/misconceptions.ts's bar. The key and the scale ignored are
// misread_the_scale; a part symbol counted as a whole one, or as 1, is untagged.
// ─────────────────────────────────────────────────────────────────────────────

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu'] as const

/** Pounds, with pence only when there are some: £140, £27.50. */
export const pounds = (v: number) => `£${Number.isInteger(v) ? v : v.toFixed(2)}`

// ─── The number sets ─────────────────────────────────────────────────────────
//
// Found by a search, so that no number stands for two things in a part, and no
// wrong answer named in one part is the right answer to a step of another that
// the student is asked (the tests hold both, over every set).

/** [people a symbol stands for, whole symbols]: the row asked about has those and half a symbol. */
const S1 = [[8, 3], [10, 4], [12, 5], [6, 5]] as const

/** [books a symbol stands for, whole symbols]: and a quarter of a symbol. */
const S2 = [[24, 3], [24, 4], [24, 5], [20, 3]] as const

/** [cars a symbol stands for, cars]: some whole symbols and a half. Never 5 left over from 10: "2 and 5 left, so 2.5" would be right. */
const S3 = [[8, 28], [12, 42], [6, 27], [20, 50]] as const

/** [a square, squares between numbers, Tue, Thu, Mon], the bars in squares. */
const S4 = [[5, 4, 7, 8, 3], [10, 2, 5, 7, 3], [25, 4, 7, 8, 5], [20, 4, 7, 8, 3]] as const

/** [a square, squares between numbers, Jo's bar in squares]. */
const S5 = [[2, 4, 7], [10, 2, 7], [5, 2, 7], [4, 2, 3]] as const

/** [a square, squares between numbers, Mon, Tue, Wed, Thu], Thu's bar missing. */
const S6 = [[2, 4, 7, 5, 1, 3], [5, 2, 7, 4, 6, 8], [50, 2, 4, 8, 7, 6], [25, 4, 2, 7, 3, 8]] as const

/** [a square, squares between numbers, Walk, Bus]. */
const S7 = [[20, 4, 7, 5], [50, 4, 5, 3], [25, 4, 5, 2], [10, 2, 7, 3]] as const

/** [tickets a symbol stands for, pounds a ticket, Fri, Sat, Sun], the rows in quarters of a symbol. */
const S8 = [[12, 3, 8, 14, 13], [4, 7, 14, 12, 5], [8, 3, 4, 17, 10], [20, 6, 8, 14, 9]] as const

/** A wrong number worth naming, when it is not the answer or named already. */
type Named = { value: number; why: string; misconception: string }
function named(answer: number, list: readonly Named[]): Named[] {
  const out: Named[] = []
  for (const w of list) if (w.value !== answer && !out.some(o => o.value === w.value)) out.push(w)
  return out
}

/** Bar heights for the days or answers a question does not ask about: none of the ones it does. */
function spare(count: number, taken: readonly number[]): number[] {
  return [6, 4, 2, 5, 3, 7].filter(h => !taken.includes(h)).slice(0, count)
}

// ─── The steps ───────────────────────────────────────────────────────────────

function worked(p: Params): WorkedBlock {
  const [key, whole] = S1[p.s1]
  const [wholes, half] = [whole * key, key / 2]
  const total = wholes + half
  const rows: PictogramRow[] = [
    { name: 'Mon', quarters: 8 }, { name: 'Tue', quarters: 6 }, { name: 'Wed', quarters: whole * 4 + 2 }, { name: 'Thu', quarters: 16 },
  ]
  return {
    kind: 'solve',
    label: 'Worked example',
    // The topic in one sentence, then said the way a teacher at the front of
    // the class would say it, as the other stops' first examples are.
    intro: 'A pictogram shows numbers with symbols, and its key says how many each symbol stands for. '
      + 'Read each step, then show the next.',
    start: 'The pictogram shows how many people came to a swimming club. How many came on Wednesday?',
    figure: at => pictogram({
      key, things: 'people', rows, mark: at > 0 ? { row: 2, whole: true, part: at > 1 } : undefined,
    }),
    explained: true,
    steps: [
      {
        move: `Look at the key first. 1 symbol stands for ${key} people, not 1 person. Wednesday has ${whole} whole symbols, `
          + `so that is ${whole} lots of ${key}.`,
        line: `${whole} × ${key} = ${wholes}`,
      },
      {
        move: `The last symbol on Wednesday isn't a whole one. It is {1/2} of a symbol, so it stands for {1/2} of ${key} `
          + `people, which is ${half}.`,
        line: `{1/2} of ${key} = ${half}`,
      },
      {
        move: 'Add the whole symbols and the part symbol together.',
        line: `${wholes} + ${half} = ${total}`,
      },
    ],
    after: `So ${total} people came on Wednesday. Every pictogram works this way: read the key, work out the whole symbols, `
      + 'then add on what the part of a symbol stands for.',
  }
}

function finish(p: Params): WorkedBlock {
  const [key, whole] = S2[p.s2]
  const [wholes, part] = [whole * key, key / 4]
  const total = wholes + part
  const rows: PictogramRow[] = [
    { name: 'Mon', quarters: 10 }, { name: 'Tue', quarters: whole * 4 + 1 }, { name: 'Wed', quarters: 8 }, { name: 'Thu', quarters: 6 },
  ]
  return {
    kind: 'solve',
    label: 'Now finish one',
    intro: 'The whole symbols are done for you. Work out what the part of a symbol stands for, then the total.',
    start: 'The pictogram shows how many books a library lent. How many did it lend on Tuesday?',
    figure: at => pictogram({
      key, things: 'books', rows, mark: at > 0 ? { row: 1, whole: true, part: at > 1 } : undefined,
    }),
    showMe: true,
    steps: [
      { move: 'The whole symbols', line: `${whole} × ${key} = ${wholes}` },
      {
        move: 'See what fraction of a symbol is drawn, and find that fraction of what the key says',
        line: `Part of a symbol = ${part}`,
        ask: {
          kind: 'type',
          before: 'Part of a symbol = ',
          answer: part,
          after: '',
          wrong: named(part, [
            {
              value: key,
              why: `${key} is what a whole symbol stands for. This one is only part of a symbol.`,
              misconception: '',
            },
            {
              value: 1,
              why: '1 counts the part of a symbol as 1 book. The key says what a whole symbol stands for: find part of that.',
              misconception: '',
            },
            {
              value: key / 2,
              why: `${key / 2} is what {1/2} of a symbol stands for. Look again at how much of the symbol is drawn.`,
              misconception: '',
            },
          ]),
        },
      },
      {
        move: 'Add what the part of a symbol stands for to the whole symbols',
        line: `Books lent on Tue = ${total}`,
        ask: {
          kind: 'type',
          before: 'Books lent on Tue = ',
          answer: total,
          after: '',
          wrong: named(total, [
            {
              value: wholes,
              why: `${wholes} is the whole symbols on their own. The part of a symbol stands for some books too.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: wholes + key,
              why: `${wholes + key} counts the part of a symbol as a whole one.`,
              misconception: '',
            },
            {
              value: wholes + 1,
              why: `${wholes + 1} counts the part of a symbol as 1 book. Use what you found for it in the line above.`,
              misconception: '',
            },
            {
              value: whole + 0.25,
              why: `${whole + 0.25} is how many symbols there are. Each whole one stands for ${key} books.`,
              misconception: 'misread_the_scale',
            },
          ]),
        },
      },
    ],
    after: `So the library lent ${total} books on Tuesday: ${wholes} + ${part} = ${total}.`,
  }
}

function backwards(p: Params): WorkedBlock {
  const [key, cars] = S3[p.s3]
  const symbols = cars / key
  const whole = Math.floor(symbols)
  const left = cars - whole * key
  const rows = (thu: number | null): PictogramRow[] => [
    { name: 'Mon', quarters: 12 }, { name: 'Tue', quarters: 6 }, { name: 'Wed', quarters: 20 }, { name: 'Thu', quarters: thu },
  ]
  return {
    kind: 'solve',
    label: 'Your turn: backwards',
    intro: 'This time the question gives the number and asks for the symbols. Choose the first step, then type the answer.',
    start: `The pictogram shows how many cars used a car park. On Thursday there were ${cars} cars. How many symbols show that?`,
    figure: at => pictogram({
      key, things: 'cars', rows: rows(at > 1 ? symbols * 4 : null), mark: at > 1 ? { row: 3, whole: true, part: true } : undefined,
    }),
    showMe: true,
    steps: [
      {
        move: `Each symbol stands for ${key} cars, so find how many lots of ${key} there are`,
        line: `Symbols for Thu = ${cars} ÷ ${key}`,
        ask: {
          kind: 'choose',
          wrong: [
            {
              line: `Symbols for Thu = ${cars} × ${key}`,
              why: `${cars} × ${key} would be the cars that ${cars} symbols stand for. Here ${cars} is the cars already.`,
              misconception: 'multiplied_instead_of_divided',
            },
            {
              line: `Symbols for Thu = ${cars} − ${key}`,
              why: `${cars} − ${key} takes off the cars for 1 symbol, once. How many symbols do all the cars need?`,
              misconception: '',
            },
          ],
        },
      },
      {
        move: `Work out how many lots of ${key} cars make ${cars}, with part of a symbol for any cars left over`,
        line: `Symbols for Thu = ${symbols}`,
        ask: {
          kind: 'type',
          before: 'Symbols for Thu = ',
          answer: symbols,
          after: '',
          wrong: named(symbols, [
            {
              value: Number(`${whole}.${left}`),
              why: `${Number(`${whole}.${left}`)} puts the ${left} cars left over after the point. Those cars need part of `
                + `a symbol: what fraction of ${key} is ${left}?`,
              misconception: '',
            },
            {
              value: whole,
              why: `${whole} symbols stand for ${whole * key} cars. There are some cars left over, so part of a symbol is needed too.`,
              misconception: '',
            },
            {
              value: cars,
              why: `${cars} symbols would be 1 for each car. The key says 1 symbol stands for ${key} cars.`,
              misconception: 'misread_the_scale',
            },
          ]),
        },
      },
    ],
    after: `So ${symbols} symbols show ${cars} cars. Check: ${whole} × ${key} = ${whole * key}, {1/2} of ${key} is ${left}, `
      + `and ${whole * key} + ${left} = ${cars}.`,
  }
}

function barCharts(p: Params): WorkedBlock {
  const [unit, every, a, b, c] = S4[p.s4]
  const first = unit * every
  const [other] = spare(1, [a, b, c, every])
  const bars: ChartBar[] = [
    { name: 'Mon', squares: c }, { name: 'Tue', squares: a }, { name: 'Wed', squares: other }, { name: 'Thu', squares: b },
  ]
  const chart = (mark: number[], square: boolean) =>
    barChart({ scale: { unit, every }, bars, counts: 'Ice creams sold', mark, square })
  return {
    kind: 'solve',
    label: 'Worked example: bar charts',
    // A new idea, so narrated like the first example, and the fading starts
    // again from it (fadingProblems). Each example under its own heading, with
    // its own picture beside its own lines.
    intro: 'A bar chart shows numbers by how high its bars are, and the scale up the side says how high that is. The plan: '
      + 'find what each square on the scale is worth, then read the bars. Read each step, then show the next.',
    start: 'The bar chart shows how many ice creams a shop sold. How many did it sell on Tuesday?',
    figure: at => chart(at > 1 ? [1] : [], at > 0),
    explained: true,
    steps: [
      {
        move: `Start with the scale up the side. It doesn't number every line: from 0 to ${first} is ${every} squares, so share `
          + `${first} between ${every} squares. Each square is worth ${unit} ice creams, not 1.`,
        line: `1 square = ${first} ÷ ${every} = ${unit}`,
      },
      {
        move: `Now read the bar. Tuesday's bar is ${a} squares high, and each square is worth ${unit}, so that is ${a} lots of ${unit}.`,
        line: `Tue = ${a} × ${unit} = ${a * unit}`,
      },
      {
        opens: 'How many more ice creams did it sell on Thursday than on Monday?',
        opensFigure: (at: number) => chart(at > 3 ? [3, 0] : at > 2 ? [3] : [], true),
        move: `“How many more” asks for the difference between 2 bars, so read them both. It is the same chart, so each `
          + `square is still worth ${unit}. Thursday's bar is ${b} squares high.`,
        line: `Thu = ${b} × ${unit} = ${b * unit}`,
      },
      {
        move: `Monday's bar is ${c} squares high.`,
        line: `Mon = ${c} × ${unit} = ${c * unit}`,
      },
      {
        move: 'Take the smaller from the bigger to find the difference.',
        line: `${b * unit} − ${c * unit} = ${(b - c) * unit}`,
      },
    ],
    after: `So it sold ${(b - c) * unit} more on Thursday than on Monday. Whatever a bar chart asks, find what each square is worth `
      + 'before you read any bars.',
  }
}

function jo(p: Params): WorkedBlock {
  const [unit, every, k] = S5[p.s3]
  const first = unit * every
  const below = Math.floor((k * unit) / first) * first
  const [h1, h2, h3] = spare(3, [k])
  const bars: ChartBar[] = [
    { name: 'Mon', squares: h1 }, { name: 'Tue', squares: h2 }, { name: 'Wed', squares: k }, { name: 'Thu', squares: h3 },
  ]
  return {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: 'Jo has answered this question. Which is the first step that is wrong?',
    start: 'The bar chart shows how many cakes a stall sold. How many did it sell on Wednesday?',
    chart: barChart({ scale: { unit, every }, bars, counts: 'Cakes sold' }),
    lines: [
      { move: 'Count the squares up to the top of the bar', line: `Wednesday's bar is ${k} squares high` },
      { move: 'Write down how many cakes that is', line: `Wed = ${k} cakes` },
    ],
    wrongAt: 1,
    notHere: [`${k} squares is right: count them up to the top of Wednesday's bar. The slip is after that.`, ''],
    reason: {
      prompt: 'What went wrong in that step?',
      options: [
        `Jo counted each square as 1 cake. The scale goes from 0 to ${first} in ${every} squares, so each is worth more than 1`,
        'Jo should have started counting from the top of the chart',
        `Jo should have written ${first}, the first number on the scale after 0`,
      ],
      correct: 0,
      wrong: [
        '',
        'A bar\'s height is counted from the bottom of the chart, where the scale starts at 0. Jo did that.',
        `${first} is the value of a bar ${every} squares high. Wednesday's bar is ${k} squares high.`,
      ],
      misconception: ['', '', 'misread_the_scale'],
    },
    fix: [
      `Find what 1 square is worth: ${first} ÷ ${every} = ${unit}.`,
      `Wednesday's bar is ${k} squares high: ${k} × ${unit} = ${k * unit} cakes.`,
      `Check with the numbers up the side: the bar goes up past ${below}, so ${k} was too small.`,
    ],
  }
}

function missingBar(p: Params): WorkedBlock {
  const [unit, every, a, b, c, d] = S6[p.s5]
  const first = unit * every
  const known = (a + b + c) * unit
  const thu = d * unit
  const total = known + thu
  const bars = (last: number | null): ChartBar[] => [a, b, c, last].map((squares, k) => ({ name: DAYS[k], squares }))
  const chart = (last: number | null): RenderedGrid =>
    barChart({ scale: { unit, every }, bars: bars(last), counts: 'Visitors', mark: last === null ? [] : [3] })
  const missing = chart(null)

  // The two ways to read the scale wrong, where the bar they give can be drawn.
  const heights: Named[] = []
  if (thu <= 8) {
    heights.push({
      value: thu * unit,
      why: `${thu * unit} is where the top of your bar is. That counts each square as 1 visitor: use the numbers up `
        + 'the side to find what a square is worth.',
      misconception: 'misread_the_scale',
    })
  }
  if (d % every === 0) {
    heights.push({
      value: (d / every) * unit,
      why: `${(d / every) * unit} is where the top of your bar is. That counts each square as ${first} visitors, but it `
        + `takes ${every} squares to go up ${first}.`,
      misconception: 'misread_the_scale',
    })
  }

  const steps: SolveStep[] = [
    {
      move: 'Find what each square is worth, read the 3 bars, and add them',
      line: `Mon + Tue + Wed = ${known}`,
      ask: {
        kind: 'type',
        before: 'Mon + Tue + Wed = ',
        answer: known,
        after: '',
        wrong: named(known, [
          {
            value: a + b + c,
            why: `${a + b + c} is how many squares high the 3 bars are altogether. Each square is worth more than 1 visitor.`,
            misconception: 'misread_the_scale',
          },
          {
            value: total,
            why: `${total} is all 4 days. This line is only the 3 bars that are drawn.`,
            misconception: 'answered_a_different_quantity',
          },
        ]),
      },
    },
    {
      move: 'The total is for all 4 days, so see what is left once the other 3 are taken off',
      line: `Thu = ${thu}`,
      ask: {
        kind: 'type',
        before: 'Thu = ',
        answer: thu,
        after: '',
        wrong: named(thu, [
          {
            value: known,
            why: `${known} is the other 3 days together. Thursday is what is left of the total after those.`,
            misconception: 'stopped_at_an_intermediate',
          },
          {
            value: total,
            why: `${total} is all 4 days together. Thursday is only 1 of them.`,
            misconception: 'answered_a_different_quantity',
          },
          {
            value: total + known,
            why: `${total + known} adds the 3 days on again. They are already in the total, so take them off.`,
            misconception: '',
          },
        ]),
      },
    },
    {
      move: 'Its top goes level with the number you found for Thursday, on the scale up the side',
      line: `Thursday's bar goes up to ${thu}`,
      ask: { kind: 'draw', prompt: 'Now draw the bar for Thursday on the chart, and check it.', grid: barToDraw(missing, 3, thu), wrong: heights },
    },
  ]
  return {
    kind: 'solve',
    label: 'Your turn: the missing bar',
    intro: 'The bar for Thursday is missing, but the question gives the total. Work out how high the bar should be, then draw it.',
    start: `A museum had ${total} visitors altogether over 4 days. Complete the bar chart.`,
    figure: at => (at > 2 ? chart(d) : missing),
    showMe: true,
    steps,
    after: `Thursday's bar is ${d} squares high: ${d} × ${unit} = ${thu}. Check the total: ${known} + ${thu} = ${total}.`,
  }
}

function alone(p: Params): WorkedBlock {
  const [unit, every, walk, bus] = S7[p.s1]
  const [car, bike] = spare(2, [walk, bus])
  const answer = (walk - bus) * unit
  return {
    kind: 'solve',
    label: 'On your own',
    intro: 'Just the question and its chart this time. Work it out, on paper if it helps, and type the answer.',
    start: 'The bar chart shows how the students at a school get there. How many more students walk than take the bus?',
    chart: barChart({
      scale: { unit, every },
      bars: [{ name: 'Bus', squares: bus }, { name: 'Car', squares: car }, { name: 'Walk', squares: walk }, { name: 'Bike', squares: bike }],
      counts: 'Students',
    }),
    showMe: true,
    steps: [
      {
        // The method without its numbers: any wrong answer nobody named is
        // answered with the move, so the working would give the answer away.
        move: 'Find what each square on the scale is worth, read both bars, and find the difference between them',
        line: `Difference = ${answer} students`,
        ask: {
          kind: 'type',
          before: 'Difference = ',
          answer,
          after: ' students',
          wrong: named(answer, [
            {
              value: walk - bus,
              why: `${walk - bus} is the difference in squares. Each square is worth more than 1 student.`,
              misconception: 'misread_the_scale',
            },
            {
              value: walk * unit,
              why: `${walk * unit} is how many students walk. The question asks how many more that is than the number who take the bus.`,
              misconception: 'answered_a_different_quantity',
            },
            {
              value: bus * unit,
              why: `${bus * unit} is how many students take the bus. The question asks how many more than that walk.`,
              misconception: 'answered_a_different_quantity',
            },
            {
              value: (walk + bus) * unit,
              why: `${(walk + bus) * unit} is the students who walk and the students who take the bus, added together. `
                + '“How many more” asks for the difference.',
              misconception: 'answered_a_different_quantity',
            },
          ]),
        },
      },
    ],
    after: `Each square is worth ${unit * every} ÷ ${every} = ${unit} students. ${walk} × ${unit} = ${walk * unit} walk and `
      + `${bus} × ${unit} = ${bus * unit} take the bus, and ${walk * unit} − ${bus * unit} = ${answer}.`,
  }
}

function inContext(p: Params): WorkedBlock {
  // s2 draws this set too, as s1 draws the one before and s3 Jo's: eight
  // parameters would be too many draws to walk. Each block reads only its own set.
  const [key, price, fri, sat, sun] = S8[p.s2]
  const rows = [fri, sat, sun]
  const quarters = fri + sat + sun
  const symbols = quarters / 4
  const tickets = symbols * key
  const whole = rows.reduce((s, r) => s + Math.floor(r / 4), 0)
  const partial = rows.filter(r => r % 4).length
  const answer = tickets * price
  const day = rows.map(r => (r / 4) * key)
  return {
    kind: 'solve',
    label: 'In context',
    intro: 'Now a question in words, as the paper asks it. Work it out, and type the answer.',
    start: `The pictogram shows how many tickets were sold for a play. Each ticket cost £${price}. How much money was taken altogether?`,
    chart: pictogram({
      key, things: 'tickets', rows: [{ name: 'Fri', quarters: fri }, { name: 'Sat', quarters: sat }, { name: 'Sun', quarters: sun }],
    }),
    showMe: true,
    steps: [
      {
        move: 'Use the key to find how many tickets were sold on all the days, then find what that many tickets cost',
        line: `Money taken = £${answer}`,
        ask: {
          kind: 'type',
          before: 'Money taken = £',
          answer,
          after: '',
          wrong: named(answer, [
            {
              value: tickets,
              why: `${pounds(tickets)} is the number of tickets, not the money. Each ticket cost £${price}.`,
              misconception: 'stopped_at_an_intermediate',
            },
            {
              value: symbols * price,
              why: `${pounds(symbols * price)} charges for each symbol as if it were 1 ticket. The key says 1 symbol stands for ${key} tickets.`,
              misconception: 'misread_the_scale',
            },
            {
              value: symbols,
              why: `${pounds(symbols)} is how many symbols there are. The key says how many tickets each one stands for.`,
              misconception: 'misread_the_scale',
            },
            {
              value: (whole + partial) * key * price,
              why: `${pounds((whole + partial) * key * price)} counts each part of a symbol as a whole one.`,
              misconception: '',
            },
            {
              value: (whole * key + partial) * price,
              why: `${pounds((whole * key + partial) * price)} counts each part of a symbol as 1 ticket. It stands for part of ${key} tickets.`,
              misconception: '',
            },
            {
              value: whole * key * price,
              why: `${pounds(whole * key * price)} leaves out the parts of a symbol. They stand for some tickets too.`,
              misconception: 'omitted_a_final_step',
            },
          ]),
        },
      },
    ],
    after: `The tickets: ${day.join(' + ')} = ${tickets}. The money: ${tickets} × £${price} = £${answer}.`,
  }
}

// ─── The worked example ──────────────────────────────────────────────────────

export const simpleChartsWorkedExample: WorkedExample = {
  skillId: 'simple_charts',
  title: 'Simple Charts',
  lead: 'Pictograms and bar charts show how many there are of each thing, so that you can compare them at a glance. On the '
    + 'Foundation papers you read numbers off them, find totals and differences, and draw a missing bar.',
  invite: 'you see how to use a key and a scale, then do more of it yourself each time, until the last one is all yours.',
  underConstruction: 'This page is new and still being reviewed, so it may change.',
  parameters: {
    values: {
      s1: [0, 1, 2, 3], s2: [0, 1, 2, 3], s3: [0, 1, 2, 3], s4: [0, 1, 2, 3], s5: [0, 1, 2, 3],
    },
  },
  build: p => [worked(p), finish(p), backwards(p), barCharts(p), jo(p), missingBar(p), alone(p), inContext(p)],
}

/** For the tests: the number sets, so every one can be checked for coincidences. */
export const CHART_SETS = { S1, S2, S3, S4, S5, S6, S7, S8 } as const
