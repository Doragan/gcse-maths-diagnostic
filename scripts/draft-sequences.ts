import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'

// ─────────────────────────────────────────────────────────────────────────────
// The sequences lesson's section checks and its handover
// (data/investigations/sequences.ts). The bank had one question of ours on
// the skill that a section could use: 321580e4, the next term. Drafted here:
//
//   A  section 1 — the missing term of a sequence that multiplies
//   B  section 2 — the third term from a two-step rule
//   C  section 2 — the first term from a two-step rule and the second
//   D  section 3 — the missing first term when each is the two before, added
//   E  section 4 — a later triangular number
//   F  section 5 — a later pattern, from a picture of the first three
//   G  section 3, challenge — the Fibonacci kind in letters, then solve
//   H  the handover — five levels, the second and fifth known, and their total
//
// Every number is worked out here, per value set, and written into the
// template as a list picked by the parameter s, so every trap response opens
// with the trap's own value exactly as the student would type it. Every set is
// checked below: no trap equals the answer, another trap, or a number in the
// question, and each response opens "<value> is".
//
// A trap's tag also chooses the section a wrong answer opens. The traps of E
// and G carry none where the tag belongs to another section's slip.
//
// "1st" and "11th" are never written: the template engine reads a 1 in front
// of a letter as a coefficient and drops it.
//
// Verify with the harness first, and INSERT only — a row that already exists
// is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-sequences.ts            write JSON only
//   npx tsx scripts/draft-sequences.ts --insert   also insert A–H as drafts (any that exist are skipped)
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['sequences'],
  kind: 'mastery',
  is_published: false,
  requires_simplest: false,
  calculator: 'non_calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0,
}

/** A number as the page shows it: a real minus sign, and no more places than it needs. */
const show = (v: number) => {
  const s = String(+v.toFixed(4))
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

/** One value per set, picked by s: `{{[…][s]}}`. Numbers stay numbers, so an answer is marked as one. */
function pick(values: readonly (number | string)[]): string {
  return `{{[${values.map(v => (typeof v === 'number' ? String(+v.toFixed(4)) : `'${v.replace(/'/g, "\\'")}'`)).join(',')}][s]}}`
}

/** Text per set, picked by s. */
const say = (f: (k: number) => string, sets: number) => pick(Array.from({ length: sets }, (_, k) => f(k)))

type Trap = { value: number; misconception: string | null; response: (k: number) => string }

/** Refuse a set whose traps collide with the answer, each other, or a number in the question. */
function assertSets(name: string, givens: readonly (readonly number[])[], answers: number[], traps: Trap[][]) {
  givens.forEach((g, k) => {
    const values = traps[k].map(t => t.value)
    const where = `${name} set ${k} [${g.join(', ')}]`
    if (new Set(values).size !== values.length) throw new Error(`${where}: two traps are the same number: ${values}`)
    if (values.includes(answers[k])) throw new Error(`${where}: a trap is the answer`)
    for (const v of [answers[k], ...values]) {
      if (g.includes(v)) throw new Error(`${where}: ${v} is a number in the question`)
    }
    for (const v of [answers[k], ...values]) {
      if (Math.abs(v * 1e4 - Math.round(v * 1e4)) > 1e-6) throw new Error(`${where}: ${v} runs on past 4 places`)
    }
    traps[k].forEach(t => {
      const r = t.response(k)
      // The value is never the subject of the slip's verb: "13.5 is what you get…".
      if (!r.startsWith(`${show(t.value)} is `)) throw new Error(`${where}: "${r}" does not open "${show(t.value)} is "`)
    })
  })
}

/** The traps as rows: each answer and response a list over the sets. */
function trapRows(traps: Trap[][]) {
  const n = traps.length
  return traps[0].map((first, j) => ({
    answer_template: pick(traps.map(set => set[j].value)),
    ...(first.misconception ? { misconception: first.misconception } : {}),
    response: say(k => traps[k][j].response(k), n),
  }))
}

const sets = (all: readonly unknown[]) => ({ s: { type: 'integer', min: 0, max: all.length - 1 } })
const row = (terms: readonly (number | string)[]) => terms.map(t => (typeof t === 'number' ? show(t) : t)).join(', &nbsp;')
const BLANK = '_____'

// ─── A: a gap in a sequence that multiplies ──────────────────────────────────
// [first term, multiplier]. None is one of the section's own.
const SA = [[4, 3], [2, 5], [3, 4], [1, 4], [2, 4]] as const
const aTerms = SA.map(([f, m]) => [0, 1, 2, 3, 4].map(k => f * m ** k))
const A_ANS = aTerms.map(t => t[3])
const A_TRAPS: Trap[][] = SA.map(([, m], k) => {
  const [t1, t2, t3, , t5] = aTerms[k]
  const again = 2 * t3 - t2
  const halfway = (t3 + t5) / 2
  const doubled = 2 * t3
  return [
    {
      value: again,
      misconception: null,
      response: () => `${again} is ${t3} + ${t3 - t2}, the same amount added as in the step before. But the first step was only + ${t2 - t1}, so this `
        + `sequence does not add the same amount each time.`,
    },
    {
      value: halfway,
      misconception: null,
      response: () => `${halfway} is halfway between ${t3} and ${t5}. That would be right if the sequence added the same amount each time, but its first `
        + `two steps are + ${t2 - t1} and + ${t3 - t2}.`,
    },
    {
      value: doubled,
      misconception: null,
      response: () => `${doubled} is ${t3} × 2. Try multiplying by 2 on the first step: ${t1} × 2 = ${2 * t1}, but the second term is ${t2}. `
        + `What takes ${t1} to ${t1 * m}?`,
    },
  ]
})
assertSets('A', aTerms.map(t => [t[0], t[1], t[2], t[4]]), A_ANS, A_TRAPS)

const QA = {
  ...base,
  id: '9ed8c961-64ed-446c-880f-2e6026a1f65c',
  parameters: sets(SA),
  difficulty: 2,
  question_template: `<p>Here is a geometric sequence. One of its terms is missing.</p><p>${say(k => {
    const [t1, t2, t3, , t5] = aTerms[k]
    return row([t1, t2, t3, BLANK, t5])
  }, SA.length)}</p><p>Work out the missing term.</p>`,
  answer_template: pick(A_ANS),
  explanation: say(k => {
    const [t1, t2, t3, t4, t5] = aTerms[k]
    const m = SA[k][1]
    return `In a geometric sequence you multiply by the same number each time.<br>`
      + `${t1} × ${m} = ${t2} and ${t2} × ${m} = ${t3}, so the rule is multiply by ${m}.<br>`
      + `The missing term is ${t3} × ${m} = ${t4}.<br>Check: ${t4} × ${m} = ${t5}, which is the last term.`
  }, SA.length),
  traps: trapRows(A_TRAPS),
}

// ─── B and C: rules with two steps ───────────────────────────────────────────

type Step = readonly ['+' | '−' | '×', number]
const does = ([op, by]: Step, v: number) => (op === '+' ? v + by : op === '−' ? v - by : v * by)
const undoes = ([op, by]: Step, v: number) => (op === '+' ? v - by : op === '−' ? v + by : v / by)
const word = ([op, by]: Step) => `${{ '+': 'add', '−': 'subtract', '×': 'multiply by' }[op]} ${by}`
const sum = ([op, by]: Step, v: number) => `${show(v)} ${op} ${by} = ${show(does([op, by], v))}`
const undoSum = (s: Step, v: number) => `${show(v)} ${{ '+': '−', '−': '+', '×': '÷' }[s[0]]} ${s[1]} = ${show(undoes(s, v))}`
const both = (p: Step, q: Step, v: number) => does(q, does(p, v))
const rule = (p: Step, q: Step) => `${word(p)}, then ${word(q)}`

// [first step, second step, first term].
const SB: readonly (readonly [Step, Step, number])[] = [
  [['×', 3], ['+', 2], 4],
  [['×', 2], ['−', 3], 7],
  [['+', 3], ['×', 2], 4],
  [['−', 1], ['×', 5], 3],
  [['×', 4], ['−', 5], 3],
]
const bTerms = SB.map(([p, q, t]) => [t, both(p, q, t), both(p, q, both(p, q, t))])
const B_ANS = bTerms.map(t => t[2])
const B_TRAPS: Trap[][] = SB.map(([p, q, t1], k) => {
  const [, t2, t3] = bTerms[k]
  const fourth = both(p, q, t3)
  const swapped = both(q, p, both(q, p, t1))
  return [
    {
      value: t2,
      misconception: 'stopped_one_step_early',
      response: () => `${t2} is the second term. ${t1} is the first, so the rule is used twice to get to the third.`,
    },
    {
      value: fourth,
      misconception: null,
      response: () => `${fourth} is the fourth term: the rule used three times. ${t1} is already the first term, before you use the rule at all.`,
    },
    {
      value: swapped,
      misconception: 'steps_in_wrong_order',
      response: () => `${show(swapped)} is what you get if you ${word(q)} first. The rule says ${word(p)} first, and the order changes the answer.`,
    },
  ]
})
assertSets('B', SB.map(([p, q, t]) => [p[1], q[1], t]), B_ANS, B_TRAPS)

const QB = {
  ...base,
  id: '97e1d64d-ee65-47f6-acb4-a4d99fe1d73f',
  parameters: sets(SB),
  difficulty: 2,
  question_template: `<p>The first term of a sequence is ${pick(SB.map(s => s[2]))}.</p>`
    + `<p>The term-to-term rule is ${say(k => `<strong>${rule(SB[k][0], SB[k][1])}</strong>`, SB.length)}.</p><p>Work out the third term.</p>`,
  answer_template: pick(B_ANS),
  explanation: say(k => {
    const [p, q] = SB[k]
    const [t1, t2, t3] = bTerms[k]
    return `Use the rule once for the second term, then again for the third.<br>`
      + `Second term: ${sum(p, t1)}, then ${sum(q, does(p, t1))}.<br>Third term: ${sum(p, t2)}, then ${sum(q, does(p, t2))}.<br>`
      + `The sequence starts ${t1}, ${t2}, ${t3}.`
  }, SB.length),
  traps: trapRows(B_TRAPS),
}

// Undoing in the rule's own order gives a whole number in every set, so nobody is warned off it by a fraction.
const SC: readonly (readonly [Step, Step, number])[] = [
  [['×', 3], ['−', 9], 7],
  [['×', 2], ['+', 12], 9],
  [['+', 6], ['×', 2], 5],
  [['−', 8], ['×', 4], 13],
  [['×', 5], ['+', 10], 4],
]
const cSecond = SC.map(([p, q, t]) => both(p, q, t))
const C_ANS = SC.map(s => s[2])
const C_TRAPS: Trap[][] = SC.map(([p, q], k) => {
  const t2 = cSecond[k]
  const wrongOrder = undoes(q, undoes(p, t2))
  const forwards = both(p, q, t2)
  const half = undoes(q, t2)
  return [
    {
      value: wrongOrder,
      misconception: 'steps_in_wrong_order',
      response: () => `${show(wrongOrder)} is what you get if you undo "${word(p)}" first. The ${t2} came out of "${word(q)}", so that is the step to undo first.`,
    },
    {
      value: forwards,
      misconception: 'answered_a_different_quantity',
      response: () => `${forwards} is the third term: the rule used forwards on ${t2}. The first term comes before ${t2}, so the rule has to be undone.`,
    },
    {
      value: half,
      misconception: 'stopped_one_step_early',
      response: () => `${half} is ${undoSum(q, t2).split(' = ')[0]}, with only one step undone. There is still "${word(p)}" to undo.`,
    },
  ]
})
assertSets('C', SC.map(([p, q], k) => [p[1], q[1], cSecond[k]]), C_ANS, C_TRAPS)

const QC = {
  ...base,
  id: '721b31c0-2fbc-473d-8348-daf672ec043a',
  parameters: sets(SC),
  difficulty: 3,
  question_template: `<p>The term-to-term rule of a sequence is ${say(k => `<strong>${rule(SC[k][0], SC[k][1])}</strong>`, SC.length)}.</p>`
    + `<p>The second term is ${pick(cSecond)}.</p><p>Work out the first term.</p>`,
  answer_template: pick(C_ANS),
  explanation: say(k => {
    const [p, q, t1] = SC[k]
    const t2 = cSecond[k]
    return `Work backwards from ${t2}. It came out of the last step, so undo that one first.<br>`
      + `Undo "${word(q)}": ${undoSum(q, t2)}.<br>Undo "${word(p)}": ${undoSum(p, undoes(q, t2))}.<br>`
      + `Check it forwards: ${sum(p, t1)}, then ${sum(q, does(p, t1))}.`
  }, SC.length),
  traps: trapRows(C_TRAPS),
}

// ─── D: the missing first term ───────────────────────────────────────────────
// [first, second]. The fourth term is printed, so "second + third" cannot be a trap here.
const SD = [[6, 7], [3, 11], [8, 5], [2, 9], [7, 10]] as const
const dTerms = SD.map(([x, y]) => [x, y, x + y, x + 2 * y])
const D_ANS = SD.map(s => s[0])
const D_TRAPS: Trap[][] = dTerms.map(([, t2, t3, t4]) => {
  const linear = 2 * t2 - t3
  const onwards = t3 + t4
  const backwards = t2 - t3
  return [
    {
      value: linear,
      misconception: null,
      response: () => `${show(linear)} is ${t2} − ${t3 - t2}, going back by the size of the next step. The steps here are not all the same: ${t2} to ${t3} is `
        + `+ ${t3 - t2}, and ${t3} to ${t4} is + ${t4 - t3}.`,
    },
    {
      value: onwards,
      misconception: 'answered_a_different_quantity',
      response: () => `${onwards} is ${t3} + ${t4}, the term after ${t4}. The missing one is at the start.`,
    },
    {
      value: backwards,
      misconception: 'subtracted_in_the_wrong_order',
      response: () => `${show(backwards)} is ${t2} − ${t3}. The missing term and ${t2} add up to ${t3}, so it is the ${t2} that is taken away.`,
    },
  ]
})
assertSets('D', dTerms.map(t => t.slice(1)), D_ANS, D_TRAPS)

const QD = {
  ...base,
  id: 'a0b5a516-7a43-4e0d-be0e-ce856dd0890a',
  parameters: sets(SD),
  difficulty: 2,
  question_template: `<p>In this sequence, each term after the second is found by adding the previous two terms.</p>`
    + `<p>${say(k => row([BLANK, ...dTerms[k].slice(1)]), SD.length)}</p><p>Work out the first term.</p>`,
  answer_template: pick(D_ANS),
  explanation: say(k => {
    const [t1, t2, t3, t4] = dTerms[k]
    return `The first two terms add up to the third, so the first term + ${t2} = ${t3}.<br>`
      + `The first term is ${t3} − ${t2} = ${t1}.<br>Check it forwards: ${t1} + ${t2} = ${t3}, and ${t2} + ${t3} = ${t4}.`
  }, SD.length),
  traps: trapRows(D_TRAPS),
}

// ─── E: a later triangular number ────────────────────────────────────────────
// Which one. The section stops at the seventh.
const SE = [8, 9, 10, 12] as const
const tri = (n: number) => (n * (n + 1)) / 2
const E_ANS = SE.map(tri)
const E_TRAPS: Trap[][] = SE.map(n => [
  {
    value: 15 + 5 * (n - 5),
    misconception: null,
    response: () => `${15 + 5 * (n - 5)} is what you get by adding 5 every time after 15. The step grows by one each time: after + 5 comes + 6, then + 7.`,
  },
  {
    value: tri(n - 1),
    misconception: null,
    response: () => `${tri(n - 1)} is triangular number ${n - 1}. There is one more row to add, of ${n}.`,
  },
  {
    value: tri(n + 1),
    misconception: null,
    response: () => `${tri(n + 1)} is triangular number ${n + 1}, one too far. The last row to add is ${n}.`,
  },
  {
    value: n * n,
    misconception: null,
    response: () => `${n * n} is ${n} × ${n}, a square number. A triangle of dots has rows of 1, 2, 3 and so on, not ${n} rows of ${n}.`,
  },
])
assertSets('E', SE.map(n => [1, 3, 6, 10, 15, n]), E_ANS, E_TRAPS)

const QE = {
  ...base,
  id: 'c508f8fa-702d-4ff7-a48c-e24b1ad91a20',
  parameters: sets(SE),
  difficulty: 2,
  question_template: `<p>Here are the first five triangular numbers.</p><p>${row([1, 3, 6, 10, 15])}</p><p>Work out the ${pick(SE)}th triangular number.</p>`,
  answer_template: pick(E_ANS),
  explanation: say(k => {
    const n = SE[k]
    const steps = Array.from({ length: n - 5 }, (_, i) => `${tri(5 + i)} + ${6 + i} = ${tri(6 + i)}`)
    return `The steps are + 2, + 3, + 4, + 5: each new row of the triangle has one more dot than the last.<br>So carry on with + 6, then + 7, and so on.<br>`
      + `${steps.join('<br>')}<br>The last row added has ${n} dots, so ${tri(n)} is the ${n}th triangular number.`
  }, SE.length),
  traps: trapRows(E_TRAPS),
}

// ─── F: a later pattern, from the picture ────────────────────────────────────
// [dots in Pattern 1, dots added, which pattern].
const SF = [[4, 3, 10], [3, 2, 12], [7, 3, 10], [5, 4, 12], [5, 2, 20]] as const
const F_ANS = SF.map(([f, d, n]) => f + (n - 1) * d)

/** Patterns 1 to 3 side by side, in columns as tall as the step, so the new column shows. */
function patternSvg(f: number, d: number): string {
  const GAP = 16
  const H = 24 + d * GAP
  let x = 24
  let out = ''
  for (let n = 0; n < 3; n++) {
    const cols = [...(f % d ? [f % d] : []), ...Array.from({ length: Math.floor(f / d) + n }, () => d)]
    const width = (cols.length - 1) * GAP
    cols.forEach((h, c) => {
      for (let r = 0; r < h; r++) out += `<circle cx="${x + c * GAP}" cy="${d * GAP - 6 - r * GAP}" r="5.5" fill="currentColor"/>`
    })
    out += `<text x="${x + width / 2}" y="${H - 4}" text-anchor="middle" font-size="13" font-family="system-ui" fill="currentColor">Pattern ${n + 1}</text>`
    x += width + 74
  }
  return `<div style="text-align:center;margin:8px 0"><svg viewBox="-10 0 ${x - 30} ${H}" style="width:100%;max-width:${x - 30}px" role="img" `
    + `aria-label="Pattern 1 has ${f} dots, Pattern 2 has ${f + d} dots and Pattern 3 has ${f + 2 * d} dots.">${out}</svg></div>`
}

const F_TRAPS: Trap[][] = SF.map(([f, d, n]) => {
  const extra = f + n * d
  const doubled = 2 * (f + (n / 2 - 1) * d)
  const added = (n - 1) * d
  const lots = n * d
  return [
    {
      value: extra,
      misconception: null,
      response: () => `${extra} is ${f} + ${n} × ${d}, one step too many. Pattern 1 is there before you add any, so it is ${n - 1} steps to Pattern ${n}.`,
    },
    {
      value: doubled,
      misconception: null,
      response: () => `${doubled} is double Pattern ${n / 2}. Doubling counts the ${f} dots of Pattern 1 twice. Pattern 2 is not double Pattern 1 either.`,
    },
    {
      value: added,
      misconception: 'stopped_at_an_intermediate',
      response: () => `${added} is the dots added on the way: ${n - 1} × ${d}. The ${f} dots of Pattern 1 are still there as well.`,
    },
    {
      value: lots,
      misconception: null,
      response: () => `${lots} is ${n} × ${d}. That would be right if Pattern 1 had ${d} dots, but it has ${f}.`,
    },
  ]
})
assertSets('F', SF.map(([f, d, n]) => [1, 2, 3, n, f, f + d, f + 2 * d]), F_ANS, F_TRAPS)

const QF = {
  ...base,
  id: 'a76c8133-46b1-4106-8fae-46f20c829b86',
  parameters: sets(SF),
  difficulty: 2,
  question_template: `<p>Here are the first three patterns in a sequence, made from dots.</p>${say(k => patternSvg(SF[k][0], SF[k][1]), SF.length)}`
    + `<p>The sequence carries on in the same way.</p><p>Work out how many dots there are in Pattern ${pick(SF.map(s => s[2]))}.</p>`,
  answer_template: pick(F_ANS),
  explanation: say(k => {
    const [f, d, n] = SF[k]
    return `Pattern 1 has ${f} dots, Pattern 2 has ${f + d} and Pattern 3 has ${f + 2 * d}, so ${d} dots are added each time.<br>`
      + `From Pattern 1 to Pattern ${n} is ${n - 1} steps, because Pattern 1 is there before anything is added.<br>`
      + `${n - 1} × ${d} = ${(n - 1) * d}, and ${f} + ${(n - 1) * d} = ${F_ANS[k]}.`
  }, SF.length),
  traps: trapRows(F_TRAPS),
}

// ─── G: the Fibonacci kind, in letters ───────────────────────────────────────
// [first term, second term, a], the terms being multiples of a. Dividing by the
// fourth term's multiple gives a whole number too.
const SG = [[1, 3, 14], [1, 2, 10], [2, 1, 8], [3, 1, 10]] as const
const gMult = SG.map(([p, q]) => [p, q, p + q, p + 2 * q, 2 * p + 3 * q])
const gFifth = SG.map((s, k) => gMult[k][4] * s[2])
const G_ANS = SG.map(s => s[2])
const inA = (m: number) => `${m === 1 ? '' : m}<i>a</i>`
const G_TRAPS: Trap[][] = SG.map((_, k) => {
  const m = gMult[k]
  const total = gFifth[k]
  return [
    {
      value: total / m[3],
      misconception: null,
      response: () => `${total / m[3]} is ${total} ÷ ${m[3]}. But ${inA(m[3])} is the fourth term, and ${total} is the fifth. Add once more.`,
    },
    {
      value: m[4],
      misconception: null,
      response: () => `${m[4]} is how many lots of <i>a</i> are in the fifth term. That gives you an equation, ${inA(m[4])} = ${total}, which still has to be solved.`,
    },
    {
      value: total - m[4],
      misconception: null,
      response: () => `${total - m[4]} is ${total} − ${m[4]}. In ${inA(m[4])} the ${m[4]} is multiplying <i>a</i>, so it has to be undone by dividing.`,
    },
  ]
})
assertSets('G', gMult.map((m, k) => [...m.slice(0, 3), gFifth[k]]), G_ANS, G_TRAPS)

const QG = {
  ...base,
  id: '1ddb8166-97f6-41cf-9bdb-c74cec50be73',
  skill_ids: ['sequences', 'solving_linear_equations'],
  kind: 'exam',
  parameters: sets(SG),
  difficulty: 4,
  question_template: `<p>Here are the first three terms of a sequence.</p><p>${say(k => row(gMult[k].slice(0, 3).map(inA)), SG.length)}</p>`
    + `<p>Each term after the second is found by adding the previous two terms.</p>`
    + `<p>The fifth term of the sequence is ${pick(gFifth)}.</p><p>Work out the value of <i>a</i>.</p>`,
  answer_template: pick(G_ANS),
  explanation: say(k => {
    const m = gMult[k]
    return `Carry the sequence on in terms of <i>a</i>.<br>Fourth term: ${inA(m[1])} + ${inA(m[2])} = ${inA(m[3])}.<br>`
      + `Fifth term: ${inA(m[2])} + ${inA(m[3])} = ${inA(m[4])}.<br>`
      + `The fifth term is ${gFifth[k]}, so ${inA(m[4])} = ${gFifth[k]}.<br><i>a</i> = ${gFifth[k]} ÷ ${m[4]} = ${G_ANS[k]}.`
  }, SG.length),
  traps: trapRows(G_TRAPS),
}

// ─── H: five levels and their total ──────────────────────────────────────────
// [points for Level 1, how many more each level]. Levels 2 and 5 are printed,
// so the step has to come from three jumps and Level 1 from going back.
const SH = [[20, 15], [40, 25], [30, 20], [10, 25], [50, 30]] as const
const hLevels = SH.map(([f, d]) => [0, 1, 2, 3, 4].map(k => f + k * d))
const H_ANS = hLevels.map(l => l.reduce((x, y) => x + y, 0))
const H_TRAPS: Trap[][] = SH.map(([f, d], k) => {
  const l = hLevels[k]
  const total = H_ANS[k]
  return [
    {
      value: total - f,
      misconception: null,
      response: () => `${total - f} is Levels 2 to 5 added up. Level 1 has points as well: go back one step from Level 2.`,
    },
    {
      value: l[2] + l[3],
      misconception: 'stopped_at_an_intermediate',
      response: () => `${l[2] + l[3]} is only two of the levels added up. The total is for all five.`,
    },
    {
      value: 5 * l[4],
      misconception: null,
      response: () => `${5 * l[4]} is 5 × ${l[4]}, as if every level had as many points as Level 5. The others have fewer.`,
    },
    {
      value: d,
      misconception: 'stopped_at_an_intermediate',
      response: () => `${d} is how many more points each level has than the one before. Use it to find the missing levels, then add up all five.`,
    },
  ]
})
assertSets('H', hLevels.map(l => [1, 2, 5, l[1], l[4]]), H_ANS, H_TRAPS)

const QH = {
  ...base,
  id: '2db09f6d-e181-4d17-ab73-a9fb7fc87731',
  parameters: sets(SH),
  difficulty: 4,
  question_template: `<p>A game has 5 levels. The points for finishing each level form an arithmetic sequence.</p>`
    + `<p>Level 2 is worth ${pick(hLevels.map(l => l[1]))} points.<br>Level 5 is worth ${pick(hLevels.map(l => l[4]))} points.</p>`
    + `<p>Priya finishes all 5 levels. How many points does Priya get in total?</p>`,
  answer_template: pick(H_ANS),
  explanation: say(k => {
    const [f, d] = SH[k]
    const l = hLevels[k]
    return `In an arithmetic sequence the same number is added each time.<br>`
      + `From Level 2 to Level 5 is 3 steps, and ${l[4]} − ${l[1]} = ${l[4] - l[1]}, so each step is ${l[4] - l[1]} ÷ 3 = ${d}.<br>`
      + `Level 1: ${l[1]} − ${d} = ${f}.<br>Level 3: ${l[1]} + ${d} = ${l[2]}.<br>Level 4: ${l[2]} + ${d} = ${l[3]}.<br>`
      + `Total: ${l.join(' + ')} = ${H_ANS[k]}.`
  }, SH.length),
  traps: trapRows(H_TRAPS),
}

const QUESTIONS = [QA, QB, QC, QD, QE, QF, QG, QH]

async function main() {
  const out = 'scripts/_draft-sequences.json'
  writeFileSync(out, JSON.stringify(QUESTIONS, null, 2))
  console.log(`wrote ${QUESTIONS.length} questions to ${out}`)
  if (!process.argv.includes('--insert')) {
    console.log('not written — verify with the harness, then pass --insert')
    return
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  for (const q of QUESTIONS) {
    if (q.is_published !== false) throw new Error('refusing to write a published question')
    const { data: existing, error: readErr } = await supabase
      .from('questions').select('id, is_published').eq('id', q.id).maybeSingle()
    if (readErr) throw readErr
    if (existing) {
      console.log(`  SKIPPED ${q.id} — row already exists${existing.is_published ? ' and is PUBLISHED' : ''}. Not overwriting it.`)
      continue
    }
    const { error } = await supabase.from('questions').insert(q)
    if (error) throw error
    console.log(`  inserted ${q.id}  d${q.difficulty}  [${q.skill_ids.join(',')}]  DRAFT`)
  }
  console.log('\nUnpublished. Publishing is yours.')
}

main().catch(err => { console.error(err); process.exit(1) })
