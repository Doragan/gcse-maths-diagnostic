import type { Block, Investigation, NamedWrong, Params, SolveStep, Stage } from './types'
import { fmt } from '../../lib/skills/machine'
import { lineUp, termsRow } from '../../lib/skills/sequenceFigures'
import { GAP, list, traps, typed } from './sequences'

// ─────────────────────────────────────────────────────────────────────────────
// Finding the nth term — the second of the two sequences lessons (plan
// approved 2026-12-28). The first adds on from term to term; this one goes
// straight to any term from its place.
//
//   1. From a sequence to a rule — what it changes by, then the times table
//      that changes by the same, then how far apart they are.
//   2. Use a rule to find terms — put the place in for n.
//   3. Going down, and gaps — a times table taken away, one that is too big,
//      and two terms that are not next to each other (AQA, June 2025).
//   4. Is it in the sequence? — undo the rule, and n must come out whole.
//
// No section has boxes to try numbers in, as in Sequences: every step is a
// decision or an answer. The picture is the same all through, the places, the
// times table and the terms lined up, so the number on the end is something
// the student can see is the same in every column. Curly arrows from each term
// to the next carry what it changes by (review, 2027-01-02).
// ─────────────────────────────────────────────────────────────────────────────

// ─── Section checks ──────────────────────────────────────────────────────────

/** A term a long way on, from a given rule (d2, published — scripts/draft-nth-term.ts, A). */
export const Q_USE = '92274641-9b82-4b44-8d20-a1991b762df6'
/** Find an expression for the nth term, going up and adding on (d3, published). */
export const Q_NTH = 'b843c912-a69f-4460-bc09-a2921bc3b241'
/** Find the nth term, up or down, the end above 0 or below (d2, published). */
export const Q_ANY = '26e0949b-c952-4e9e-9134-db6a6cb6a99e'
/** The nth term from two terms that are not next to each other (d3, published — B). */
export const Q_TWO_TERMS = '949b3477-a4eb-40f9-ba7f-fe3ae436145b'
/** Which term is this value? (d3, exam, published). */
export const Q_WHICH = '4c0e94c1-4bec-4dcb-a7fa-e59c576f22aa'
/** Is this number in the sequence, and why? (d3, published — C). */
export const Q_IS_IT = '68bced02-d804-4c05-9ccb-522fb8d9b3f6'
/** The biggest pattern that can be made with so many tiles (d4, published — D): the handover. */
export const Q_TILES = '617a359b-69ab-4d42-9e8c-da7402eb2d67'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** "5n", "−3n", "n". */
export const times = (m: number): string => `${m < 0 ? '−' : ''}${Math.abs(m) === 1 ? '' : Math.abs(m)}n`
/** The rule as a paper writes it: "5n − 1", and "35 − 4n" for one going down. */
export const rule = (m: number, c: number): string =>
  m < 0 && c > 0 ? `${c} − ${times(-m)}` : c === 0 ? times(m) : `${times(m)} ${c < 0 ? '−' : '+'} ${Math.abs(c)}`
/** "+ 3" or "− 3", for a curly arrow. */
const step = (m: number): string => `${m < 0 ? '−' : '+'} ${Math.abs(m)}`
/** " + 3" or " − 3", to follow something. */
const end = (c: number): string => ` ${c < 0 ? '−' : '+'} ${Math.abs(c)}`
export const term = (m: number, c: number, n: number): number => m * n + c
const PLACES = [1, 2, 3, 4] as const
const terms = (m: number, c: number): number[] => PLACES.map(n => term(m, c, n))
const table = (m: number): number[] => PLACES.map(n => m * n)
/** 2nd, 21st, 15th. */
export const ordinal = (n: number): string => {
  const teen = n % 100 >= 11 && n % 100 <= 13
  return `${n}${teen ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/** A box for an expression, marked as the bank marks one: `3 + 4n` is `4n + 3`. */
function typedRule(answer: string, move: string, wrong: readonly NamedWrong<string>[]): SolveStep {
  return { move, line: `nth term = ${answer}`, ask: { kind: 'type', expression: true, before: 'nth term = ', answer, after: '', wrong } }
}

/** "Each term changes by 4": the common difference, the first thing to find in any sequence. */
const changesBy = (m: number, t: readonly number[], wrong: readonly NamedWrong<number>[] = []): SolveStep =>
  typed('Each term changes by ', m, '', 'Take each term away from the one after it', [
    {
      value: -m,
      why: m > 0 ? `−${m} would make the terms go down.` : `${-m} is the right size, but adding it would make the terms go up.`,
      misconception: 'sign_error',
    },
    { value: t[0], why: `${t[0]} is the first term. What do you do to it to get ${t[1]}?`, misconception: '' },
    { value: t[2] - t[0], why: `${fmt(t[2] - t[0])} is the change from the first term to the third. Go one term at a time.`, misconception: '' },
    ...wrong,
  ])

const placesRow = { name: 'n', values: PLACES.map(String) }

// ─── Section 1: from a sequence to a rule ────────────────────────────────────
//
// Starts from a sequence, as the Sequences lesson ends with one, and not from a
// rule with an n in it (review, 2027-01-01). What to do to a place is worked out
// in numbers first, up to the 10th, and only then written with n. The first
// question is only what the sequence changes by, and the one to do alone goes
// the same way: the change, then the distance, then the rule (2027-01-02).

/** [number in front, number on the end]: the end is not in the sequence's first four, nor the number in front. */
export const S1_TABLE = [[4, 3], [5, 2], [3, 5], [6, 4]] as const
export const S1_OWN = [[7, 2], [3, 7], [8, 5], [5, 4]] as const

function stageTable(p: Params): Stage {
  const [m, c] = S1_TABLE[p.s1]
  const t = terms(m, c)
  const tab = table(m)
  const ten = term(m, c, 10)

  const match: Block = {
    kind: 'solve',
    label: 'Line them up',
    intro: 'Find a times table that changes by the same amount, and put it above the sequence. The first term is in place 1, the second is in place 2, and so on. '
      + 'How far apart are they?',
    start: `${list(t)}, …`,
    showMe: true,
    figure: at => lineUp(
      [
        { ...placesRow, name: 'Place' },
        at > 0 ? { name: `× ${m}`, values: tab.map(String) } : { name: '?', values: PLACES.map(() => GAP) },
        { name: 'Term', values: t.map(String) },
      ],
      at > 2 ? `+ ${c}` : '?',
      { over: at > 0 ? step(m) : '', under: step(m) },
    ),
    steps: [
      {
        move: `It goes up by ${m} each time as well`,
        line: `the ${m} times table`,
        ask: {
          kind: 'choose',
          prompt: 'Which times table goes up by the same amount as the sequence?',
          wrong: [
            { line: `the ${t[0]} times table`, why: `${t[0]} is the first term. The ${t[0]} times table goes up by ${t[0]} each time. Does the sequence?`, misconception: '' },
            { line: `the ${t[1]} times table`, why: `${t[1]} is the second term. The ${t[1]} times table goes up by ${t[1]} each time. Does the sequence?`, misconception: '' },
          ],
        },
      },
      typed(`In the first place, ${tab[0]} + `, c, ` = ${t[0]}`, `Get from ${tab[0]} to ${t[0]}`, [
        { value: t[0], why: `${t[0]} is the term itself. How much more than ${tab[0]} is it?`, misconception: '' },
        { value: t[0] + tab[0], why: `${t[0] + tab[0]} is the two numbers added. How far apart are they?`, misconception: '' },
      ]),
      typed(`In the fourth place, ${tab[3]} + `, c, ` = ${t[3]}`, `Get from ${tab[3]} to ${t[3]}`, [
        { value: t[3], why: `${t[3]} is the term itself. How much more than ${tab[3]} is it?`, misconception: '' },
        { value: 4 * c, why: `${4 * c} is four times as far apart as in the first place. Check it: does ${tab[3]} + ${4 * c} make ${t[3]}?`, misconception: '' },
      ]),
      typed(`10 × ${m} = ${10 * m}, so the 10th term is `, ten, '', 'Do the same in the 10th place', [
        { value: 10 * m, why: `${10 * m} is the ${m} times table. How much more than that is each term?`, misconception: 'omitted_a_final_step' },
        { value: 10 * m + t[0], why: `${10 * m + t[0]} adds the first term, ${t[0]}. How far apart are the times table and the terms?`, misconception: '' },
        { value: 10 * t[0], why: `${10 * t[0]} is 10 lots of the first term. The sequence doesn't go up by ${t[0]} each time.`, misconception: '' },
      ]),
    ],
    after: `You can get to any term like this, without the ones before it. Multiply its place by ${m}, then add ${c}.`,
  }

  const write: Block = {
    kind: 'solve',
    label: 'Write it as a rule',
    intro: 'The letter n stands for the place, whichever place you want: n is 1 for the first term, 2 for the second, and so on.',
    start: `Multiply the place by ${m}, then add ${c}`,
    showMe: true,
    figure: at => lineUp(
      [placesRow, { name: at > 0 ? times(m) : `× ${m}`, values: tab.map(String) }, { name: 'Term', values: t.map(String) }],
      `+ ${c}`,
      { over: step(m), under: step(m) },
    ),
    steps: [
      {
        move: `${times(m)} means ${m} × n`,
        line: times(m),
        ask: {
          kind: 'choose',
          prompt: `How do you write "multiply the place by ${m}", using n?`,
          wrong: [
            { line: `n + ${m}`, why: `n + ${m} adds ${m} to the place. In place 2 that makes ${2 + m}, but the times table has ${2 * m} there.`, misconception: '' },
            { line: `n^{${m}}`, why: `n^{${m}} is a power of n. In place 1 that makes 1, but the times table has ${m} there.`, misconception: '' },
          ],
        },
      },
      {
        move: 'The times table, and how much more each term is',
        line: `nth term = ${rule(m, c)}`,
        ask: {
          kind: 'choose',
          prompt: 'So what is the rule for the term in place n?',
          wrong: [
            {
              line: `nth term = ${rule(m, t[0])}`,
              why: `${rule(m, t[0])} has the first term on the end. Put n = 1 in it: ${m} + ${t[0]} = ${m + t[0]}, and the first term is ${t[0]}.`,
              misconception: '',
            },
            {
              line: `nth term = ${rule(c, m)}`,
              why: `${rule(c, m)} does start at ${t[0]}. But ${times(c)} goes up in ${c}s, and this sequence goes up in ${m}s.`,
              misconception: '',
            },
          ],
        },
      },
    ],
    after: `Check it with the second term: ${m} × 2 + ${c} = ${tab[1]} + ${c} = ${t[1]}.`,
  }

  const marked = (change: string) => termsRow([...t.map(String), '…'], [change, change, change, ''])
  const unanswered = marked('?')

  const [om, oc] = S1_OWN[p.s1]
  const ot = terms(om, oc)
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Find the nth term of this one. First what it changes by, then how far it is from the times table.',
    start: `${list(ot)}, …`,
    showMe: true,
    figure: at => lineUp(
      [
        placesRow,
        at > 0 ? { name: times(om), values: table(om).map(String) } : { name: '?', values: PLACES.map(() => GAP) },
        { name: 'Term', values: ot.map(String) },
      ],
      at > 1 ? `+ ${oc}` : '?',
      { over: at > 0 ? step(om) : '', under: at > 0 ? step(om) : '?' },
    ),
    steps: [
      changesBy(om, ot),
      typed(`In the first place, ${om} + `, oc, ` = ${ot[0]}`, `Get from ${om} to ${ot[0]}`, [
        { value: ot[0], why: `${ot[0]} is the term itself. How much more than ${om} is it?`, misconception: '' },
        { value: ot[0] + om, why: `${ot[0] + om} is the two numbers added. How far apart are they?`, misconception: '' },
      ]),
      typedRule(rule(om, oc), 'Put the times table and the number on the end together', [
        {
          value: rule(om, ot[0]),
          why: `${rule(om, ot[0])} has the first term on the end. Put n = 1 in it: do you get ${ot[0]}?`,
          misconception: '',
        },
        { value: times(om), why: `${times(om)} goes up by the right amount, but it starts at ${om}, and this sequence starts at ${ot[0]}.`, misconception: 'omitted_a_final_step' },
        { value: rule(1, om), why: `${rule(1, om)} goes up by 1 each time, because n does.`, misconception: '' },
        { value: rule(oc, om), why: `${rule(oc, om)} starts in the right place, but it goes up in ${oc}s.`, misconception: '' },
      ]),
    ],
    after: `${times(om)} is ${list(table(om))}, and every term is ${oc} more.`,
  }

  return {
    title: 'From a sequence to a rule',
    intro: 'To get to the 100th term of a sequence, you could keep adding on. There is a quicker way: find a rule that takes you straight there.',
    ask: `Here is a sequence: ${list(t)}, … How much does it change by each time?`,
    figure: unanswered,
    axes: { x: unanswered.x, y: unanswered.y },
    predict: {
      prompt: 'What do you do to each term to get the next one?',
      on: {
        kind: 'numbers',
        parts: [{
          label: 'Each term changes by',
          answer: m,
          right: `${m} is right.`,
          traps: traps(m, [
            { value: -m, response: `−${m} would make the terms go down. These go up.` },
            { value: t[0], response: `${t[0]} is the first term. What do you add to it to get ${t[1]}?` },
            { value: t[2] - t[0], response: `${t[2] - t[0]} is the change from the first term to the third. Go one term at a time.` },
          ]),
          other: v => `${v} isn't it. Start at ${t[0]}: how much do you add to get to ${t[1]}?`,
        }],
      },
      reveal: marked(step(m)),
      right: `You add ${m} to each term to get the next one.`,
      explain: [
        `${t[1]} − ${t[0]} = ${m}, ${t[2]} − ${t[1]} = ${m} and ${t[3]} − ${t[2]} = ${m}.`,
        'This is called the common difference, because every step has it in common. If a sequence goes down, its common difference is negative.',
      ],
    },
    blocks: [match, write, own],
    conclude: {
      sentence: [`If a sequence goes up by ${m} each time, its nth term has `, ' in it. The number on the end is ', '.'],
      slots: [
        {
          options: [times(m), `n + ${m}`],
          correct: 0,
          diagnosis: ['', `n + ${m} only goes up by 1 when n does.`],
          misconception: ['', ''],
        },
        {
          options: ['how far the terms are from the times table', 'the first term'],
          correct: 0,
          diagnosis: ['', `With ${t[0]} on the end, the first term would come out as ${m + t[0]}.`],
          misconception: ['', ''],
        },
      ],
      because: 'If the terms and the times table go up by the same amount, they stay the same distance apart all the way along. So you can measure it '
        + 'anywhere, and the first place is easiest. Then test your rule on the second term.',
    },
    naming: {
      term: 'the nth term',
      means: `The term in place n, whatever n is. ${rule(m, c)} is the nth term of ${list(t)}, …: put in a place, and it gives you the term there.`,
      elsewhere: 'When people say "for the nth time", they mean they have lost count: n stands for whatever number it was.',
      onThePaper: `"Find an expression for the nth term". An expression here is a rule with n in it, like ${rule(m, c)}.`,
    },
    check: [{
      questionId: Q_NTH,
      because: 'The section\'s own kind: going up, with something added on. Its traps put the first term on the end, or nothing.',
      avoidNumbersOf: list([...t, ...ot]),
    }],
  }
}

// ─── Section 2: use a rule to find terms ─────────────────────────────────────

/** [number in front of n, number on the end]. No first term is 3, the place asked for. */
export const S2_RULE = [[5, -1], [6, 5], [7, -2], [9, -4]] as const
/** [number in front, number on the end, which term]. */
export const S2_FAR = [[3, 8, 50], [4, -5, 30], [6, 7, 20], [2, 9, 60]] as const

function stagePlace(p: Params): Stage {
  const [m, c] = S2_RULE[p.s2]
  const r = rule(m, c)
  const t = terms(m, c)
  const beside = (n: number) => Number(`${m}${n}`) + c

  const fill: Block = {
    kind: 'solve',
    label: 'The rest of the first four',
    intro: 'The third term is in. Work out the others the same way.',
    start: `nth term: ${r}`,
    showMe: true,
    figure: at => lineUp([
      placesRow,
      { name: 'Term', values: [at > 0 ? fmt(t[0]) : GAP, at > 1 ? fmt(t[1]) : GAP, fmt(t[2]), at > 2 ? fmt(t[3]) : GAP] },
    ], undefined, { under: at > 3 ? step(m) : '?' }),
    steps: [
      ...([1, 2, 4] as const).map(n => typed(`When n = ${n}, the term is `, t[n - 1], '', `Put ${n} in place of n`, [
        { value: m + n + c, why: `${fmt(m + n + c)} adds the ${n} to the ${m}. ${times(m)} means ${m} times n.`, misconception: '' },
        { value: beside(n), why: `${beside(n)} uses ${m}${n}, with the ${n} written next to the ${m}. ${times(m)} means ${m} times n.`, misconception: '' },
        { value: m * n, why: `${m * n} is only the ${times(m)} part. The rule has${end(c)} on the end.`, misconception: 'omitted_a_final_step' },
      ])),
      {
        move: 'Compare each term with the one after it',
        line: `The terms go up by ${m} each time`,
        ask: {
          kind: 'choose',
          prompt: 'How do the terms change along the row?',
          wrong: [
            { line: 'The terms go up by 1 each time', why: 'It is n that goes up by 1 each time. What do the terms do?', misconception: '' },
            {
              line: `The terms go ${c < 0 ? 'down' : 'up'} by ${Math.abs(c)} each time`,
              why: `${fmt(c)} is the number on the end of the rule. It is the same in every term, so it can't be what makes them different.`,
              misconception: '',
            },
          ],
        },
      },
    ],
    after: `${times(m)} gets ${m} bigger every time n goes up by 1, so the terms do too. The number in front of n is the common difference.`,
  }

  const [fm, fc, n] = S2_FAR[p.s2]
  const far = term(fm, fc, n)
  const jump: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Now a term a long way along.',
    start: `nth term: ${rule(fm, fc)}`,
    showMe: true,
    steps: [
      typed(`The ${ordinal(n)} term is `, far, '', `Put ${n} in place of n`, [
        { value: fm + n + fc, why: `${fmt(fm + n + fc)} adds the ${n} to the ${fm}. ${times(fm)} means ${fm} times n.`, misconception: '' },
        { value: Number(`${fm}${n}`) + fc, why: `${Number(`${fm}${n}`) + fc} uses ${fm}${n}, with the ${n} written next to the ${fm}. ${times(fm)} means ${fm} times n.`, misconception: '' },
        { value: fm * (n + fc), why: `${fmt(fm * (n + fc))} does the${end(fc)} before the multiplying. Only n is multiplied by ${fm}.`, misconception: '' },
        { value: fm * n, why: `${fm * n} is only the ${times(fm)} part. The rule has${end(fc)} on the end.`, misconception: 'omitted_a_final_step' },
      ]),
    ],
    after: `${fm} × ${n} = ${fm * n}, and ${fm * n}${end(fc)} = ${far}. You didn't need any of the terms before it.`,
  }

  return {
    title: 'Use a rule to find terms',
    links: [{ text: 'the Sequences lesson', skillId: 'sequences' }],
    ask: `The nth term of a sequence is ${r}, where n is a term's place. What is the third term?`,
    predict: {
      prompt: `nth term: ${r}`,
      on: {
        kind: 'numbers',
        parts: [{
          label: 'Third term =',
          answer: t[2],
          right: `${t[2]} is right.`,
          traps: traps(t[2], [
            { value: beside(3), response: `${beside(3)} reads ${times(m)} as the number ${m}3. When a number is next to a letter, they are multiplied.` },
            { value: m + 3 + c, response: `${m + 3 + c} adds the 3 to the ${m}. When a number is next to a letter, they are multiplied.` },
            { value: 3 * m, response: `${3 * m} is only the ${times(m)} part. There is still${end(c)} to do.` },
            { value: t[0], response: `${t[0]} is the first term, when n is 1. For the third term, n is 3.` },
            { value: t[1], response: `${t[1]} is the second term, when n is 2. For the third term, n is 3.` },
          ]),
          other: v => `${v} isn't it. Write the rule out again with 3 where the n is.`,
        }],
      },
      right: 'You put the place, 3, where the n was.',
      explain: [
        `For the third term n is 3, and ${times(m)} means ${m} × n. So start with ${m} × 3 = ${3 * m}.`,
        `Then ${3 * m}${end(c)} = ${t[2]}.`,
      ],
    },
    blocks: [fill, jump],
    conclude: {
      sentence: [`In ${rule(fm, fc)}, the n is `, `. So to find the ${ordinal(n)} term, `, '.'],
      slots: [
        {
          options: ['the term\'s place in the sequence', 'the term before'],
          correct: 0,
          diagnosis: ['', 'You put 1, 2 and 4 in place of n to find the first, second and fourth terms. You didn\'t use the term before.'],
          misconception: ['', ''],
        },
        {
          options: [`put ${n} in place of n`, `work out all ${n - 1} terms before it`],
          correct: 0,
          diagnosis: ['', `You found it in one go, from ${n} and the rule.`],
          misconception: ['', ''],
        },
      ],
      because: 'In the Sequences lesson, you got to a later term by adding on, one step at a time. A rule with n in it goes straight there: '
        + 'you only need the place.',
    },
    check: [{
      questionId: Q_USE,
      because: 'A term a long way on from a given rule (Edexcel, June 2025). Its traps add instead of multiplying, or leave off the end.',
      avoidNumbersOf: list([fm, Math.abs(fc), n, far]),
    }],
  }
}

// ─── Section 3: going down, and gaps ─────────────────────────────────────────

/** [number on the end, taken away each time]: a rule to read. */
export const S3_READ = [[23, 3], [30, 4], [27, 5], [41, 6]] as const
/** [taken away each time, number on the end]: a rule to find. The last goes past 0. Small, so the steps show and not the sums (review, 2027-01-02). */
export const S3_DOWN = [[3, 14], [2, 11], [4, 18], [5, 12]] as const
/** [number in front, number on the end]: the times table is too big. The last starts below 0. */
export const S3_LESS = [[5, -4], [6, -2], [7, -4], [8, -10]] as const
/** [number in front, number on the end, the two places given], all inside the first five. */
export const S3_GAPS = [[4, -1, 2, 5], [6, 1, 3, 5], [7, -2, 2, 5], [8, -4, 3, 5]] as const

function stageDown(p: Params): Stage {
  const [top, less] = S3_READ[p.s1]

  const [d, c] = S3_DOWN[p.s1]
  const t = terms(-d, c)
  const falling: Block = {
    kind: 'solve',
    label: 'Going down',
    intro: 'Find the nth term of this one. It works the same way: what it changes by, then the number on the end.',
    start: `${list(t)}, …`,
    showMe: true,
    figure: at => lineUp(
      [
        placesRow,
        at > 1 ? { name: times(-d), values: table(-d).map(fmt) } : { name: '?', values: PLACES.map(() => GAP) },
        { name: 'Term', values: t.map(fmt) },
      ],
      at > 2 ? `+ ${c}` : '?',
      { over: at > 1 ? step(-d) : '', under: at > 0 ? step(-d) : '?' },
    ),
    steps: [
      changesBy(-d, t),
      {
        move: `Goes down by ${d} each time`,
        line: times(-d),
        ask: {
          kind: 'choose',
          prompt: `Which of these goes down by ${d} each time?`,
          wrong: [
            { line: times(d), why: `${times(d)} goes ${list(table(d))}, …, up by ${d} each time.`, misconception: 'sign_error' },
            { line: `n − ${d}`, why: `n − ${d} goes ${list(PLACES.map(n => n - d))}, …, up by 1 each time, because n does.`, misconception: '' },
          ],
        },
      },
      typed(`In the first place, −${d} + `, c, ` = ${t[0]}`, `Get from −${d} up to ${t[0]}`, [
        {
          value: t[0] - d,
          why: `${t[0] - d} is ${t[0]} − ${d}. Picture a number line: you are starting below 0, and going up to ${t[0]}.`,
          misconception: 'sign_error',
        },
        { value: t[0], why: `${t[0]} would be right starting from 0. You are starting from −${d}.`, misconception: '' },
      ]),
      typedRule(rule(-d, c), `Put ${times(-d)} and the ${c} together`, [
        { value: rule(d, c), why: `${rule(d, c)} goes up as n does. This sequence goes down.`, misconception: 'sign_error' },
        { value: rule(-d, t[0]), why: `${rule(-d, t[0])} has the first term in it. Put n = 1 in: do you get ${t[0]}?`, misconception: '' },
        { value: times(-d), why: `${times(-d)} starts at −${d}, and this sequence starts at ${t[0]}.`, misconception: 'omitted_a_final_step' },
        { value: rule(c, -d), why: `${rule(c, -d)} goes up by ${c} each time: the two numbers have changed places.`, misconception: '' },
      ]),
    ],
    after: `Check it with the second term: ${c} − ${d} × 2 = ${c} − ${2 * d} = ${t[1]}. Written −${d}n + ${c}, it is the same rule.`,
  }

  const [lm, lc] = S3_LESS[p.s1]
  const lt = terms(lm, lc)
  const smaller: Block = {
    kind: 'solve',
    label: 'Smaller than the times table',
    intro: `This one goes up by ${lm} each time, but its terms are smaller than the ${lm} times table.`,
    start: `${list(lt)}, …`,
    showMe: true,
    figure: at => lineUp(
      [placesRow, { name: times(lm), values: table(lm).map(String) }, { name: 'Term', values: lt.map(fmt) }],
      at > 0 ? `− ${-lc}` : '?',
      { over: step(lm), under: step(lm) },
    ),
    steps: [
      typed(`In the first place, ${lm} − `, -lc, ` = ${fmt(lt[0])}`, `Get from ${lm} down to ${fmt(lt[0])}`, [
        {
          value: lm + lt[0],
          why: lt[0] < 0
            ? `${lm + lt[0]} takes you down to ${-lt[0]}. The first term is below 0, so there is further to go.`
            : `${lm + lt[0]} is the two numbers added. How far apart are they?`,
          misconception: lt[0] < 0 ? 'sign_error' : '',
        },
      ]),
      typedRule(rule(lm, lc), 'Put the times table and the number on the end together', [
        { value: rule(lm, -lc), why: `${rule(lm, -lc)} makes terms bigger than the times table. These are smaller.`, misconception: 'sign_error' },
        { value: rule(lm, lt[0]), why: `${rule(lm, lt[0])} has the first term on the end. Put n = 1 in it: do you get ${fmt(lt[0])}?`, misconception: '' },
        { value: times(lm), why: `${times(lm)} starts at ${lm}, and this sequence starts at ${fmt(lt[0])}.`, misconception: 'omitted_a_final_step' },
        { value: rule(1, lm), why: `${rule(1, lm)} goes up by 1 each time, because n does.`, misconception: '' },
      ]),
    ],
    after: `Check it with the second term: ${lm} × 2 − ${-lc} = ${2 * lm} − ${-lc} = ${fmt(lt[1])}.`,
  }

  const [gm, gc, a, b] = S3_GAPS[p.s1]
  const [va, vb] = [term(gm, gc, a), term(gm, gc, b)]
  const between = b - a
  const total = vb - va
  const five = [1, 2, 3, 4, 5]
  const row = (all: boolean) => five.map(n => (all || n === a || n === b ? fmt(term(gm, gc, n)) : GAP))
  const gaps: Block = {
    kind: 'solve',
    label: 'Only two of the terms',
    intro: `The sequence adds the same number each time. You only know the ${ordinal(a)} term, ${va}, and the ${ordinal(b)} term, ${vb}.`,
    start: list(row(false)),
    showMe: true,
    figure: at => termsRow(row(at > 2), five.slice(1).map(() => (at > 1 ? `+ ${gm}` : '?'))),
    steps: [
      typed(`From the ${ordinal(a)} term to the ${ordinal(b)} is `, between, ' steps', 'Count the arrows between them', [
        { value: b, why: `${b} is the place you finish in. You start in place ${a}.`, misconception: '' },
        { value: between + 1, why: `${between + 1} is how many terms there are, counting both ends. Count the arrows.`, misconception: '' },
        {
          value: total,
          why: `${total} is the difference between the two terms, ${vb} − ${va}. You will need that next. How many arrows are there between them?`,
          misconception: 'answered_a_different_quantity',
        },
      ]),
      typed('Each step adds ', gm, '', `Share the difference between ${va} and ${vb} equally over the steps`, [
        { value: total, why: `${total} is the whole way from ${va} to ${vb}. That is more than one step.`, misconception: 'stopped_at_an_intermediate' },
        { value: total / b, why: `${+(total / b).toFixed(2)} is ${total} ÷ ${b}. Is it ${b} steps from ${va} to ${vb}?`, misconception: '' },
      ]),
      typedRule(rule(gm, gc), `Line up the ${ordinal(a)} term with the times table: when n = ${a}, ${times(gm)} is ${gm * a}`, [
        { value: rule(gm, va), why: `${rule(gm, va)} has the ${ordinal(a)} term on the end. Put n = ${a} in it: do you get ${va}?`, misconception: '' },
        {
          value: rule(gm, va - gm),
          why: `${rule(gm, va - gm)} lines ${va} up with ${gm} × 1, as if it were the first term. It is the ${ordinal(a)} term, so n is ${a}.`,
          misconception: '',
        },
        {
          value: rule(gm, -gc),
          why: `${rule(gm, -gc)} goes the wrong way from the times table. Compare the ${ordinal(a)} term, ${va}, with ${gm} × ${a}.`,
          misconception: 'sign_error',
        },
        { value: rule(1, gm), why: `${rule(1, gm)} goes up by 1 each time, because n does.`, misconception: '' },
        { value: times(gm), why: `${times(gm)} goes up by the right amount. Put n = ${a} in it: do you get ${va}?`, misconception: 'omitted_a_final_step' },
      ]),
    ],
    after: `Check it with the ${ordinal(b)} term: ${gm} × ${b}${end(gc)} = ${gm * b}${end(gc)} = ${vb}.`,
  }

  const read = `${top} − ${times(less)}`
  return {
    title: 'Going down, and gaps',
    ask: `The nth term of a sequence is ${read}. What happens to the terms as you go along it?`,
    predict: {
      prompt: `nth term: ${read}`,
      on: {
        kind: 'choice',
        options: [`They go down by ${less} each time`, `They go up by ${less} each time`, `They go down by ${top} each time`],
        correct: 0,
        wrong: [
          '',
          `${times(less)} goes up by ${less} each time. But what does the rule do with it?`,
          `${top} is the number you start taking away from. How much more is taken away each time?`,
        ],
      },
      right: `The bigger n is, the more is taken away from ${top}.`,
      explain: [
        `First term: ${top} − ${less} = ${top - less}. Second term: ${top} − ${2 * less} = ${top - 2 * less}. Third term: ${top} − ${3 * less} = ${top - 3 * less}.`,
        `Another ${less} is taken away each time.`,
      ],
    },
    blocks: [falling, smaller, gaps],
    conclude: {
      // In general, not in this draw's numbers: a negative number in front, then terms with a gap between them (review, 2027-01-02).
      sentence: [
        'If a sequence goes down, the number in front of n is ',
        '. If the terms you know are not next to each other, find the common difference by dividing the difference between them by ',
        '.',
      ],
      slots: [
        {
          options: ['negative', 'positive'],
          correct: 0,
          diagnosis: ['', 'With a positive number in front of n, the terms get bigger as n does. That sequence goes up.'],
          misconception: ['', 'sign_error'],
        },
        {
          options: ['the number of steps between them', 'the later term\'s place'],
          correct: 0,
          diagnosis: ['', 'The later term\'s place counts from the beginning of the sequence. You are starting from the earlier term, so there are fewer steps.'],
          misconception: ['', ''],
        },
      ],
      because: 'After that, find the number on the end as before: see how far the terms are from the times table, even a negative one. You can use any term you know, '
        + 'as long as you put its own place in for n.',
    },
    check: [
      {
        questionId: Q_ANY,
        because: 'Any linear sequence: up or down, the end above 0 or below it.',
        avoidNumbersOf: list([...t, ...lt]),
      },
      {
        questionId: Q_TWO_TERMS,
        because: 'Two terms that are not next to each other (AQA, June 2025, 3 marks). Its traps don\'t share out the difference, or put a given term on the end.',
        avoidNumbersOf: list([a, b, va, vb]),
      },
    ],
  }
}

// ─── Section 4: is it in the sequence? ───────────────────────────────────────

/** [number in front, number on the end, a number that is NOT a term]. Taking off the end never leaves one of the terms named beside it. */
export const S4_NOT = [[3, 2, 63], [4, 1, 75], [5, 3, 82], [6, 5, 73]] as const
/** [number in front, number on the end, a number that is]. */
export const S4_IN = [[4, 3, 87], [7, 4, 109], [6, 1, 97], [5, 2, 92]] as const
/** The same, minus on the end: undone the wrong way, the number seems to be a term, and it is not. */
export const S4_JO = [[5, -2, 62], [4, -3, 43], [8, -3, 75], [6, -5, 71]] as const

function stageIsIt(p: Params): Stage {
  const [m, c, v] = S4_NOT[p.s2]
  const below = Math.floor((v - c) / m)
  const [lo, hi] = [term(m, c, below), term(m, c, below + 1)]

  const [im, ic, iv] = S4_IN[p.s2]
  const lots = iv - ic
  const place = lots / im
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: `A different sequence, and a different number. Is ${iv} in it?`,
    start: `nth term: ${rule(im, ic)}`,
    showMe: true,
    steps: [
      {
        move: `Suppose ${iv} is the term in place n`,
        line: `${rule(im, ic)} = ${iv}`,
        ask: {
          kind: 'choose',
          prompt: 'What do you need to solve?',
          wrong: [
            {
              line: `n = ${im} × ${iv} + ${ic}`,
              why: `That puts ${iv} in as the place. It finds the ${ordinal(iv)} term, but here ${iv} is the term.`,
              misconception: '',
            },
          ],
        },
      },
      typed(`${times(im)} = `, lots, '', 'Undo the number on the end', [
        { value: iv + ic, why: `${iv + ic} adds the ${ic}. The rule already added it, so how do you undo that?`, misconception: 'sign_error' },
        { value: iv - im, why: `${iv - im} takes away the ${im}. Which number was added on the end?`, misconception: '' },
      ]),
      typed('n = ', place, '', `Undo the ${im} × that is left`, [
        { value: lots, why: `${lots} is ${im} lots of n. What is one n?`, misconception: 'stopped_at_an_intermediate' },
        { value: lots - im, why: `${lots - im} takes ${im} away. In ${times(im)} the ${im} is multiplying, so taking away doesn't undo it.`, misconception: '' },
      ]),
      {
        move: `n is a whole number, so it is the ${ordinal(place)} term`,
        line: `${iv} is in the sequence: yes`,
        ask: {
          kind: 'choose',
          prompt: `So is ${iv} in the sequence?`,
          yesNo: 'Yes',
          wrong: [{ line: `${iv} is in the sequence: no`, why: 'Read what you found for n as a place. Is there a term in it?', misconception: '' }],
        },
      },
    ],
    after: `Check it: ${im} × ${place} + ${ic} = ${lots} + ${ic} = ${iv}.`,
  }

  const [jm, jc, jv] = S4_JO[p.s2]
  const took = jv + jc
  const added = jv - jc
  const jn = took / jm
  const jo: Block = {
    kind: 'mistake',
    label: 'Spot the mistake',
    intro: `Jo says ${jv} is in the sequence with this rule. Which is the first line that is wrong?`,
    start: `nth term: ${rule(jm, jc)}`,
    lines: [
      { move: `Suppose ${jv} is the term in place n`, line: `${rule(jm, jc)} = ${jv}` },
      { move: `Undo the ${-jc}`, line: `${times(jm)} = ${took}` },
      { move: `Divide by ${jm}`, line: `n = ${jn}` },
      { move: 'n is whole', line: `${jv} is the ${ordinal(jn)} term` },
    ],
    wrongAt: 1,
    notHere: [
      `The rule makes the term, so if ${jv} is a term this is true for some n.`,
      '',
      `${took} ÷ ${jm} is ${jn}, so this follows from the line before it.`,
      `If n were ${jn}, that would be right. The slip came earlier.`,
    ],
    reason: {
      prompt: 'What went wrong in that line?',
      options: [
        `The rule takes ${-jc} away, so undoing it means adding ${-jc}`,
        `The ${jm} should be undone first`,
        `${jv} should go in place of n`,
      ],
      correct: 0,
      wrong: [
        '',
        `The rule multiplies by ${jm} first and takes away ${-jc} last. The last thing done is the first to undo.`,
        `n is a place, and ${jv} is meant to be a term.`,
      ],
      misconception: ['', '', ''],
    },
    fix: [
      `${times(jm)} = ${jv} + ${-jc} = ${added}.`,
      `${added} is not in the ${jm} times table, so n is not a whole number, and ${jv} is not in the sequence.`,
      `Jo could have checked: the ${ordinal(jn)} term is ${jm} × ${jn} − ${-jc} = ${term(jm, jc, jn)}, not ${jv}.`,
    ],
  }

  return {
    title: 'Testing a number',
    links: [{ text: 'the solving equations lesson', skillId: 'solving_linear_equations' }],
    intro: 'In a sequence, n is a term\'s place: first, second, third and so on. So n should be a whole number.',
    ask: `The nth term of a sequence is ${rule(m, c)}, so it starts ${list(terms(m, c))}, … Is ${v} in this sequence?`,
    predict: {
      prompt: `${v} …`,
      on: {
        kind: 'choice',
        options: ['is in the sequence', 'is not in the sequence', 'can\'t be tested without writing them all out'],
        correct: 1,
        wrong: [
          `If it were, the rule would make ${v} from some place n. Which place would that be?`,
          '',
          'You could write them all out, but the rule is quicker. Work backwards from the number to its place.',
        ],
      },
      right: `There is no place that gives ${v}.`,
      explain: [
        `If ${v} is a term, then ${rule(m, c)} = ${v} for some place n. Take away the ${c}: ${times(m)} = ${v - c}.`,
        `But ${v - c} is not in the ${m} times table: ${m} × ${below} = ${m * below} and ${m} × ${below + 1} = ${m * (below + 1)}. So n would be between ${below} and ${below + 1}.`,
        `That means ${v} is missed out. The ${ordinal(below)} term is ${lo}, and the ${ordinal(below + 1)} is ${hi}.`,
      ],
    },
    blocks: [own, jo],
    conclude: {
      sentence: [
        'To test if a number is part of a sequence, use the nth term expression. ',
        ' the number you are testing, then solve it. If n is ',
        ', then the number is part of the sequence.',
      ],
      slots: [
        {
          options: ['Make it equal to', 'Replace n with'],
          correct: 0,
          diagnosis: ['', 'Replacing n with a number finds the term in that place. The number you are testing might be a term, not a place.'],
          misconception: ['', 'answered_a_different_quantity'],
        },
        {
          options: ['a whole number', 'any number bigger than 0'],
          correct: 0,
          diagnosis: ['', `For ${v}, n came out between ${below} and ${below + 1}, and there is no term there.`],
          misconception: ['', ''],
        },
      ],
      because: 'n is a place, so it can be 1, 2, 3 and so on, with nothing in between. It also tells you which term the number is. If you want more practice at '
        + 'finding n, the solving equations lesson does this step by step.',
    },
    check: [
      {
        questionId: Q_WHICH,
        because: 'Which term is this value? The nth term has to be found first, then undone.',
        avoidNumbersOf: list([im, ic, iv, place]),
      },
      {
        questionId: Q_IS_IT,
        because: 'Yes or no, with the reason (Edexcel, June 2025, 2 marks). One of its traps says no for a wrong reason.',
        avoidNumbersOf: list([jm, -jc, jv]),
      },
    ],
  }
}

// ─── The investigation ───────────────────────────────────────────────────────

export const nthTermInvestigation: Investigation = {
  skillId: 'finding_the_nth_term',
  title: 'Finding the nth term',
  invite: 'you find one rule that gives any term of a sequence, and use it to test whether a number belongs.',
  underConstruction: 'This lesson is new and still being reviewed. Its checks may change.',
  outcomes: {
    lead: 'The nth term is a rule that takes you straight to any term of a sequence, however far along it is. You will find one for a sequence, use one to '
      + 'get to a term, and run one backwards.',
    points: [
      'explain why a sequence that adds 4 each time has 4n in its rule',
      'find the nth term of a sequence that goes up or down',
      'calculate any term from an nth-term rule',
      'deduce the rule from two terms that are not next to each other',
      'justify whether a number is in a sequence',
    ],
  },
  parameters: {
    // Two draws, each read by two sections that are not next to each other (s1: 1 and 3; s2: 2 and 4), as in Sequences.
    values: { s1: [0, 1, 2, 3], s2: [0, 1, 2, 3] },
  },
  build: p => [stageTable(p), stagePlace(p), stageDown(p), stageIsIt(p)],
  transferQuestionIds: [Q_TILES],
  questionSections: {
    // Finding the rule comes first, but the hard half is running it backwards and rounding down.
    [Q_TILES]: 4,
  },
}
