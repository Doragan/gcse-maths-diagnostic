import type { Block, Investigation, NamedWrong, Params, SolveStep, Stage } from './types'
import { fmt } from '../../lib/skills/machine'
import { lineUp, termsRow } from '../../lib/skills/sequenceFigures'
import { GAP, list, traps, typed } from './sequences'

// ─────────────────────────────────────────────────────────────────────────────
// Finding the nth term — the second of the two sequences lessons (plan
// approved 2026-12-28). The first adds on from term to term; this one goes
// straight to any term from its place.
//
//   1. From a sequence to a rule — a sequence going up in 4s is the 4 times
//      table moved along: how far is the number on the end.
//   2. Use a rule to find terms — put the place in for n, and why "n + 7" is
//      not "add 7".
//   3. Going down, and gaps — a times table taken away, one that is too big,
//      and two terms that are not next to each other (AQA, June 2025).
//   4. Is it in the sequence? — undo the rule, and n must come out whole.
//
// No section has boxes to try numbers in, as in Sequences: every step is a
// decision or an answer. The picture is the same all through, the places, the
// times table and the terms lined up, so the number on the end is something
// the student can see is the same in every column.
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

const placesRow = { name: 'n', values: PLACES.map(String) }

// ─── Section 1: from a sequence to a rule ────────────────────────────────────
//
// Starts from a sequence, as the Sequences lesson ends with one, and not from a
// rule with an n in it (review, 2027-01-01). What to do to a place is worked out
// in numbers first, up to the 10th, and only then written with n.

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
    intro: `Put the ${m} times table above the sequence. The first term is in place 1, the second is in place 2, and so on. How far apart are they?`,
    start: `${list(t)}, …`,
    showMe: true,
    figure: at => lineUp(
      [{ ...placesRow, name: 'Place' }, { name: `× ${m}`, values: tab.map(String) }, { name: 'Term', values: t.map(String) }],
      at > 1 ? `+ ${c}` : '?',
    ),
    steps: [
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

  const [om, oc] = S1_OWN[p.s1]
  const ot = terms(om, oc)
  const own: Block = {
    kind: 'solve',
    label: 'Your turn',
    intro: 'Find the nth term of this one on your own.',
    start: `${list(ot)}, …`,
    showMe: true,
    figure: at => (at === 0
      ? lineUp([placesRow, { name: '?', values: PLACES.map(() => GAP) }, { name: 'Term', values: ot.map(String) }], '?')
      : lineUp([placesRow, { name: times(om), values: table(om).map(String) }, { name: 'Term', values: ot.map(String) }], `+ ${oc}`)),
    steps: [
      typedRule(rule(om, oc), 'Find the times table that goes up by the same amount, then see how far the terms are from it', [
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
    ask: `Here is a sequence: ${list(t)}, … Which times table goes up by the same amount each time?`,
    predict: {
      prompt: 'Work out what the sequence goes up by first.',
      on: {
        kind: 'choice',
        options: [m, t[0], t[1]].map(x => `the ${x} times table`),
        correct: 0,
        wrong: [
          '',
          `${t[0]} is the first term. The ${t[0]} times table goes up by ${t[0]} each time. Does the sequence?`,
          `${t[1]} is the second term. The ${t[1]} times table goes up by ${t[1]} each time. Does the sequence?`,
        ],
      },
      right: `The sequence goes up by ${m} each time, and so does the ${m} times table.`,
      explain: [
        `${t[1]} − ${t[0]} = ${m}, and it is the same between all of the terms.`,
        `The ${m} times table goes ${list(tab)}, … Those are not the terms, but they go up by the same amount.`,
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
/** [first term, what is added each time], for the "n + 7" slip. */
export const S2_ADD = [[4, 7], [5, 9], [6, 8], [3, 10]] as const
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
    ]),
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
    after: `${times(m)} gets ${m} bigger every time n goes up by 1, so the terms do too.`,
  }

  const [first, add] = S2_ADD[p.s2]
  const kim: Block = {
    kind: 'solve',
    label: 'Testing a rule',
    intro: `Kim's sequence starts at ${first}, and the rule from one term to the next is "add ${add}". Kim writes: nth term = n + ${add}. Test it.`,
    start: list([0, 1, 2, 3].map(k => first + k * add)) + ', …',
    showMe: true,
    steps: [
      typed(`When n = 1, n + ${add} is `, 1 + add, '', `Put 1 in place of n in n + ${add}`, [
        { value: first + add, why: `${first + add} adds ${add} to the first term, ${first}. In Kim's rule the ${add} is added to n, the place.`, misconception: '' },
        { value: first, why: `${first} is what the first term should be. What does Kim's rule give?`, misconception: '' },
      ]),
      typed(`When n = 2, n + ${add} is `, 2 + add, '', `Put 2 in place of n in n + ${add}`, [
        { value: 1 + 2 * add, why: `${1 + 2 * add} adds ${add} to the last answer. Go back to the rule, with 2 in place of n.`, misconception: '' },
        { value: first + add, why: `${first + add} is the second term of the real sequence. What does Kim's rule give?`, misconception: '' },
      ]),
      {
        move: 'n is the place, and it goes up by 1',
        line: `n + ${add} goes up by 1 each time`,
        ask: {
          kind: 'choose',
          prompt: `So how does n + ${add} go up?`,
          wrong: [
            { line: `n + ${add} goes up by ${add} each time`, why: `Going up by ${add} is what Kim wanted. Compare the two answers you have just worked out.`, misconception: '' },
            { line: `n + ${add} goes up by ${add + 1} each time`, why: `${add + 1} is the first number the rule makes, not the size of a step.`, misconception: '' },
          ],
        },
      },
    ],
    after: `"Add ${add}" is done to a term, to get the next one. n + ${add} adds ${add} to the place, which is a different thing.`,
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
    blocks: [fill, kim, jump],
    conclude: {
      sentence: [`In ${rule(fm, fc)}, the n is `, `. So to find the ${ordinal(n)} term, `, '.'],
      slots: [
        {
          options: ['the term\'s place in the sequence', 'the term before'],
          correct: 0,
          diagnosis: ['', `That is how "add ${add}" works. In Kim's n + ${add}, putting in 1 and 2 gave numbers that only went up by 1.`],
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
    naming: {
      term: 'the common difference',
      means: `What you add to get from each term to the next: ${m} in ${list(t)}. It is the number in front of n.`,
      elsewhere: 'Something you have in common with a friend is something you share. Every pair of neighbours in the sequence shares this difference.',
      onThePaper: '"Here are the first four terms of a linear sequence". Linear means that it goes up or down by the same amount each time.',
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
/** [taken away each time, number on the end]: a rule to find. The last goes past 0. */
export const S3_DOWN = [[4, 35], [6, 50], [7, 40], [8, 30]] as const
/** [number in front, number on the end]: the times table is too big. The last starts below 0. */
export const S3_LESS = [[5, -4], [6, -2], [7, -4], [8, -10]] as const
/** [number in front, number on the end, the two places given], all inside the first five. */
export const S3_GAPS = [[4, -2, 2, 5], [6, 1, 3, 5], [7, -2, 2, 5], [8, -4, 3, 5]] as const

function stageDown(p: Params): Stage {
  const [top, less] = S3_READ[p.s1]

  const [d, c] = S3_DOWN[p.s1]
  const t = terms(-d, c)
  const falling: Block = {
    kind: 'solve',
    label: 'Going down',
    intro: 'Find the nth term of this one. Find its times table first, then the number on the end.',
    start: `${list(t)}, …`,
    showMe: true,
    figure: at => lineUp(
      [
        placesRow,
        at > 0 ? { name: times(-d), values: table(-d).map(fmt) } : { name: '?', values: PLACES.map(() => GAP) },
        { name: 'Term', values: t.map(fmt) },
      ],
      at > 1 ? `+ ${c}` : '?',
    ),
    steps: [
      {
        move: `Goes down by ${d} each time`,
        line: `${times(-d)}: ${list(table(-d))}`,
        ask: {
          kind: 'choose',
          prompt: `Which of these goes down by ${d} each time?`,
          wrong: [
            { line: `${times(d)}: ${list(table(d))}`, why: `${times(d)} goes up by ${d} each time.`, misconception: 'sign_error' },
            { line: `n − ${d}: ${list(PLACES.map(n => n - d))}`, why: `n − ${d} goes up by 1 each time, because n does.`, misconception: '' },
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
      ]),
      typed('Each step adds ', gm, '', `Share the difference between ${va} and ${vb} equally over the steps`, [
        { value: total, why: `${total} is the whole way from ${va} to ${vb}. That is more than one step.`, misconception: 'stopped_at_an_intermediate' },
        { value: total / b, why: `${+(total / b).toFixed(2)} is ${total} ÷ ${b}. Is it ${b} steps from ${va} to ${vb}?`, misconception: '' },
      ]),
      typedRule(rule(gm, gc), `Line up the ${ordinal(a)} term with the times table: when n = ${a}, ${times(gm)} is ${gm * a}`, [
        { value: rule(gm, va), why: `${rule(gm, va)} has the ${ordinal(a)} term on the end. Put n = ${a} in it: do you get ${va}?`, misconception: '' },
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
      sentence: [`If a sequence goes down by ${d} each time, its nth term has `, `. If you only know the ${ordinal(a)} and ${ordinal(b)} terms, find each step by dividing the difference by `, '.'],
      slots: [
        {
          options: [`${times(-d)} in it`, `${times(d)} added`],
          correct: 0,
          diagnosis: ['', `${times(d)} gets bigger along the sequence, so adding it makes the terms go up.`],
          misconception: ['', 'sign_error'],
        },
        {
          options: [`${between}, the steps between them`, `${b}, the later term's place`],
          correct: 0,
          diagnosis: ['', `It is ${b - 1} steps to the ${ordinal(b)} term from the first, and fewer from the ${ordinal(a)}.`],
          misconception: ['', ''],
        },
      ],
      because: 'Up or down, it is the same two questions. How much does it change by each time? And how far are the terms from that times table? You can '
        + 'answer the second one at any term you know, not only the first.',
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
        move: `It is the ${ordinal(place)} term`,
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
        `But ${v - c} is not in the ${m} times table: ${m} × ${below} = ${m * below} and ${m} × ${below + 1} = ${m * (below + 1)}.`,
        `So ${v} is missed out. The ${ordinal(below)} term is ${lo}, and the ${ordinal(below + 1)} is ${hi}.`,
      ],
    },
    blocks: [own, jo],
    conclude: {
      sentence: ['To test a number, make it equal to the nth term and solve to find n. It is in the sequence if n is ', ', and n tells you ', '.'],
      slots: [
        {
          options: ['a whole number, 1 or more', 'any number bigger than 0'],
          correct: 0,
          diagnosis: ['', `For ${v}, n came out between ${below} and ${below + 1}, and there is no term there.`],
          misconception: ['', ''],
        },
        {
          options: ['which term it is', 'how much the terms go up by'],
          correct: 0,
          diagnosis: ['', `In ${rule(im, ic)} the terms go up by ${im}. The n you found was ${place}.`],
          misconception: ['', 'answered_a_different_quantity'],
        },
      ],
      because: 'n is a place, so it can be first, second, third and so on, and nothing in between. If you want more practice at finding n, '
        + 'the solving equations lesson does this step by step.',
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
