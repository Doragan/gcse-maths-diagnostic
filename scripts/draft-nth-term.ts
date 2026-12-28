import './env'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'
import { ordinal, rule as ruleOf, times } from '../data/investigations/nthTerm'

// ─────────────────────────────────────────────────────────────────────────────
// The nth term lesson's section checks and its handover
// (data/investigations/nthTerm.ts). Three questions already in the bank close
// sections: b843c912, 26e0949b and 4c0e94c1. Drafted here:
//
//   A  section 1 — a term a long way on, from a given rule
//   B  section 3 — the rule from two terms that are not next to each other
//   C  section 4 — is this number in the sequence, and why?
//   D  the handover — the biggest pattern that so many tiles will make
//
// Written as scripts/draft-sequences.ts is: every number is worked out here,
// per value set, and goes into the template as a list picked by the parameter
// s. Every set is checked below: no trap equals the answer, another trap, or
// (A and D) a number in the question, and each response opens with the trap's
// own value.
//
// "11th" is never written: the template engine reads a 1 in front of a letter
// as a coefficient and drops it. "1st" the same.
//
// INSERT only — a row that already exists is the reviewer's, edits and all.
//
//   npx tsx scripts/draft-nth-term.ts            write JSON only
//   npx tsx scripts/draft-nth-term.ts --insert   also insert A–D as drafts (any that exist are skipped)
// ─────────────────────────────────────────────────────────────────────────────

const base = {
  skill_ids: ['finding_the_nth_term'],
  kind: 'mastery',
  is_published: false,
  requires_simplest: false,
  calculator: 'non_calc',
  question_type: 'numeric',
  answer_type: 'numeric',
  tolerance: 0 as number | null,
}

/** A number as the page shows it: a real minus sign, and no more places than it needs. */
const show = (v: number | string) => {
  if (typeof v === 'string') return v
  const s = String(+v.toFixed(4))
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}
const end = (c: number) => `${c < 0 ? '−' : '+'} ${Math.abs(c)}`

/** One value per set, picked by s: `{{[…][s]}}`. Numbers stay numbers, so an answer is marked as one. */
function pick(values: readonly (number | string)[]): string {
  return `{{[${values.map(v => (typeof v === 'number' ? String(+v.toFixed(4)) : `'${v.replace(/'/g, "\\'")}'`)).join(',')}][s]}}`
}

/** Text per set, picked by s. */
const say = (f: (k: number) => string, sets: number) => pick(Array.from({ length: sets }, (_, k) => f(k)))

type Trap = { value: number | string; misconception: string | null; response: string }

/** Refuse a set whose traps collide with the answer, each other, or a number in the question. */
function assertSets(name: string, givens: readonly (readonly number[])[], answers: readonly (number | string)[], traps: Trap[][]) {
  answers.forEach((answer, k) => {
    const values = traps[k].map(t => t.value)
    const where = `${name} set ${k}`
    if (new Set(values).size !== values.length) throw new Error(`${where}: two traps are the same: ${values}`)
    if (values.includes(answer)) throw new Error(`${where}: a trap is the answer`)
    for (const v of [answer, ...values]) {
      if (typeof v !== 'number') continue
      if (givens[k]?.includes(v)) throw new Error(`${where}: ${v} is a number in the question`)
      if (Math.abs(v * 1e4 - Math.round(v * 1e4)) > 1e-6) throw new Error(`${where}: ${v} runs on past 4 places`)
    }
    for (const t of traps[k]) {
      if (!t.response.replace(/^“/, '').startsWith(show(t.value))) throw new Error(`${where}: "${t.response}" does not open with "${show(t.value)}"`)
    }
  })
}

/** The traps as rows: each answer and response a list over the sets. A row has one tag for every set. */
function trapRows(traps: Trap[][]) {
  return traps[0].map((first, j) => {
    if (traps.some(set => set[j].misconception !== first.misconception)) throw new Error(`trap ${j} is tagged differently in two sets`)
    return {
      answer_template: pick(traps.map(set => set[j].value)),
      ...(first.misconception ? { misconception: first.misconception } : {}),
      response: pick(traps.map(set => set[j].response)),
    }
  })
}

const sets = (all: readonly unknown[]) => ({ s: { type: 'integer', min: 0, max: all.length - 1 } })

// ─── A: a term a long way on ─────────────────────────────────────────────────
// [number in front of n, number on the end, which term].
const SA = [[4, -3, 25], [3, 10, 40], [7, 5, 20], [6, -7, 30], [5, 8, 60]] as const
const A_ANS = SA.map(([m, c, n]) => m * n + c)
const A_TRAPS: Trap[][] = SA.map(([m, c, n]) => {
  const beside = Number(`${m}${n}`) + c
  return [
    {
      value: m + n + c,
      misconception: 'added_instead_of_operating',
      response: `${m + n + c} is ${m} + ${n} ${end(c)}, with the ${m} and the ${n} added. ${times(m)} means ${m} × n, so they should be multiplied.`,
    },
    {
      value: beside,
      misconception: null,
      response: `${beside} is ${m}${n} ${end(c)}, with the ${n} written next to the ${m}. ${times(m)} means ${m} × n, so it is ${m} × ${n} you need.`,
    },
    {
      value: m * (n + c),
      misconception: null,
      response: `${m * (n + c)} is ${m} × ${n + c}, with the ${end(c)} done before the multiplying. In ${ruleOf(m, c)} only the n is multiplied by ${m}.`,
    },
    {
      value: m * n,
      misconception: 'omitted_a_final_step',
      response: `${m * n} is ${m} × ${n}. The rule still has ${end(c)} to do.`,
    },
  ]
})
assertSets('A', SA.map(([m, c, n]) => [m, Math.abs(c), n]), A_ANS, A_TRAPS)

const QA = {
  ...base,
  id: '92274641-9b82-4b44-8d20-a1991b762df6',
  parameters: sets(SA),
  difficulty: 2,
  question_template: `<p>The <em>n</em>th term of a sequence is <strong>${say(k => ruleOf(SA[k][0], SA[k][1]), SA.length)}</strong>.</p>`
    + `<p>Work out the ${say(k => ordinal(SA[k][2]), SA.length)} term of the sequence.</p>`,
  answer_template: pick(A_ANS),
  explanation: say(k => {
    const [m, c, n] = SA[k]
    return `n is the term's place in the sequence, so for the ${ordinal(n)} term put ${n} in place of n.<br>`
      + `${times(m)} means ${m} × n: ${m} × ${n} = ${m * n}.<br>Then ${m * n} ${end(c)} = ${A_ANS[k]}.`
  }, SA.length),
  traps: trapRows(A_TRAPS),
}

// ─── B: two terms that are not next to each other ────────────────────────────
// [number in front of n, number on the end, the two places].
const SB = [[5, -3, 3, 7], [4, 5, 2, 8], [6, -5, 4, 9], [3, 7, 4, 10], [-4, 50, 3, 8]] as const
const bTerms = SB.map(([m, c, a, b]) => [m * a + c, m * b + c] as const)
const B_ANS = SB.map(([m, c]) => ruleOf(m, c))
const B_TRAPS: Trap[][] = SB.map(([m, c, a, b], k) => {
  const [va, vb] = bTerms[k]
  const total = vb - va
  const whole = ruleOf(total, va - total * a)
  const given = ruleOf(m, va)
  const flipped = ruleOf(m, -c)
  const upDown = total < 0 ? 'down' : 'up'
  return [
    {
      value: whole,
      misconception: 'stopped_at_an_intermediate',
      response: `${whole} goes ${upDown} by ${Math.abs(total)} each time. That is the whole difference between ${va} and ${vb}, and it is ${b - a} steps from the `
        + `${ordinal(a)} term to the ${ordinal(b)}. Share it out over the steps first.`,
    },
    {
      value: given,
      misconception: null,
      response: `${given} has the right number in front of n, but the ${ordinal(a)} term on the end. Put n = ${a} in it: you should get ${va}, and it gives ${m * a + va}.`,
    },
    {
      value: flipped,
      misconception: 'sign_error',
      response: `${flipped} has the right number in front of n. Put n = ${a} in it, though, and you get ${show(m * a - c)} and not ${va}, so the number on the end has the wrong sign.`,
    },
    {
      value: times(m),
      misconception: 'omitted_a_final_step',
      response: `${times(m)} goes ${upDown} by the right amount, but when n = ${a} it is ${show(m * a)}, and the ${ordinal(a)} term is ${va}. There is a number to go on the end.`,
    },
  ]
})
assertSets('B', [], B_ANS, B_TRAPS)

const QB = {
  ...base,
  id: '949b3477-a4eb-40f9-ba7f-fe3ae436145b',
  parameters: sets(SB),
  difficulty: 3,
  answer_type: 'expression',
  tolerance: null,
  question_template: `<p>Here are two terms of a linear sequence.</p><p>${say(k => {
    const [, , a, b] = SB[k]
    return `The ${ordinal(a)} term is <strong>${bTerms[k][0]}</strong>.<br>The ${ordinal(b)} term is <strong>${bTerms[k][1]}</strong>.`
  }, SB.length)}</p><p>Find an expression, in terms of <em>n</em>, for the <em>n</em>th term of the sequence.</p>`,
  answer_template: pick(B_ANS),
  explanation: say(k => {
    const [m, c, a, b] = SB[k]
    const [va, vb] = bTerms[k]
    const [size, down] = [Math.abs(m), m < 0]
    return `From the ${ordinal(a)} term to the ${ordinal(b)} is ${b - a} steps, and the terms go ${down ? 'down' : 'up'} by ${Math.abs(vb - va)}.<br>`
      + `Each step is ${Math.abs(vb - va)} ÷ ${b - a} = ${size}, so the rule has ${times(m)} in it.<br>`
      + `When n = ${a}, ${times(m)} is ${show(m * a)}. The ${ordinal(a)} term is ${va}, which is ${Math.abs(c)} ${c < 0 ? 'less' : 'more'}.<br>`
      + `nth term = <strong>${ruleOf(m, c)}</strong><br>Check with the ${ordinal(b)} term: `
      + `${down ? `${c} − ${size} × ${b}` : `${size} × ${b} ${end(c)}`} = ${vb}.`
  }, SB.length),
  traps: trapRows(B_TRAPS),
}

// ─── C: is it in the sequence, and why? ──────────────────────────────────────
// [number in front of n, number on the end, the number asked about]. Three are
// not terms, and undoing the end the wrong way makes them look like one. Two
// are, and undoing it the wrong way makes them look as if they are not.
const SC = [[3, 2, 64], [4, 3, 71], [5, 3, 97], [6, 5, 95], [7, 4, 87]] as const
const isTerm = ([m, c, v]: (typeof SC)[number]) => (v - c) % m === 0
const yes = (place: number) => `Yes, it is term number ${place}`
const no = (x: number, m: number) => `No, because ${x} ÷ ${m} is not a whole number`
const C_ANS = SC.map(q => (isTerm(q) ? yes((q[2] - q[1]) / q[0]) : no(q[2] - q[1], q[0])))
const C_TRAPS: Trap[][] = SC.map(q => {
  const [m, c, v] = q
  const [right, wrong] = [v - c, v + c]
  // Every option that says "not a whole number" must be true about that, or it is not a reason at all.
  if (v % m === 0 || (wrong % m === 0) === isTerm(q)) throw new Error(`C [${q.join(', ')}]: a reason that is not true`)
  const flipped = isTerm(q) ? no(wrong, m) : yes(wrong / m)
  const third = isTerm(q) ? yes(right) : yes(Math.ceil(right / m))
  return [
    {
      value: flipped,
      misconception: 'sign_error',
      response: `“${flipped}” is what you get from ${v} + ${c} = ${wrong}. The rule adds ${c}, so to undo it you take ${c} away.`,
    },
    {
      value: no(v, m),
      misconception: null,
      response: `“${no(v, m)}” would be the reason if the rule were ${times(m)}. The terms of ${ruleOf(m, c)} are each ${c} more than a number in the ${m} times table.`,
    },
    {
      value: third,
      misconception: null,
      response: isTerm(q)
        ? `“${third}” uses ${times(m)} as if it were n. ${times(m)} = ${right}, so there is still a ${m} to divide by.`
        : `“${third}” can be checked: ${m} × ${Math.ceil(right / m)} + ${c} = ${m * Math.ceil(right / m) + c}, not ${v}. When n doesn't come out whole, it can't be rounded.`,
    },
  ]
})
assertSets('C', [], C_ANS, C_TRAPS)

const QC = {
  ...base,
  id: '68bced02-d804-4c05-9ccb-522fb8d9b3f6',
  parameters: sets(SC),
  difficulty: 3,
  question_type: 'multiple_choice',
  answer_type: 'exact',
  tolerance: null,
  mc_options: [pick(C_ANS), ...[0, 1, 2].map(j => pick(C_TRAPS.map(set => set[j].value)))],
  question_template: `<p>The <em>n</em>th term of a sequence is <strong>${say(k => ruleOf(SC[k][0], SC[k][1]), SC.length)}</strong>.</p>`
    + `<p>Is <strong>${pick(SC.map(q => q[2]))}</strong> a term of this sequence?</p>`,
  answer_template: pick(C_ANS),
  explanation: say(k => {
    const [m, c, v] = SC[k]
    const left = v - c
    const n = Math.floor(left / m)
    const start = `If ${v} is a term, then ${ruleOf(m, c)} = ${v} for some whole number n.<br>Take ${c} from both sides: ${times(m)} = ${left}.<br>`
    return isTerm(SC[k])
      ? `${start}Divide by ${m}: n = ${left / m}. That is a whole number, so ${v} is term number ${left / m}.<br>Check: ${m} × ${left / m} + ${c} = ${v}.`
      : `${start}${left} ÷ ${m} is not a whole number, so ${v} is not a term.<br>`
        + `Check: term number ${n} is ${m * n + c} and term number ${n + 1} is ${m * (n + 1) + c}, so ${v} is missed out.`
  }, SC.length),
  traps: trapRows(C_TRAPS),
}

// ─── D: the biggest pattern so many tiles will make ──────────────────────────
// [tiles in Pattern 1, tiles added, tiles there are]. The division stops within two places.
const SD = [[9, 2, 60], [13, 4, 100], [16, 5, 110], [17, 5, 80], [11, 4, 80]] as const
const D_ANS = SD.map(([f, d, total]) => Math.floor((total - (f - d)) / d))
const D_TRAPS: Trap[][] = SD.map(([f, d, total], k) => {
  const c = f - d
  const n = D_ANS[k]
  const used = (x: number) => d * x + c
  const exact = (total - c) / d
  return [
    {
      value: exact,
      misconception: null,
      response: `${show(exact)} is where the rule comes to exactly ${total} tiles. There is no Pattern ${show(exact)}, so which is the last whole pattern before you run out?`,
    },
    {
      value: n + 1,
      misconception: null,
      response: `${n + 1} would need ${used(n + 1)} tiles, and there are only ${total}. A pattern can't be made with some of its tiles missing.`,
    },
    {
      value: n - 1,
      misconception: null,
      response: `${n - 1} is how many times you can add ${d} tiles to Pattern 1. But Pattern 1 is a pattern too, before you add any.`,
    },
    {
      value: Math.floor(total / d),
      misconception: null,
      response: `${Math.floor(total / d)} is how many ${d}s there are in ${total}. Pattern 1 has ${f} tiles, not ${d}, so some of the tiles are used up before you start adding.`,
    },
    {
      value: used(n),
      misconception: null,
      response: `${used(n)} is how many tiles the biggest pattern uses. The question asks for the number of that pattern.`,
    },
  ]
})
assertSets('D', SD.map(([f, d, total]) => [1, 2, 3, f, d, total]), D_ANS, D_TRAPS)

/** Patterns 1 to 3 side by side, square tiles in columns as tall as the step, so the new column shows. */
function patternSvg(f: number, d: number): string {
  const TILE = 14
  const H = 24 + d * TILE
  let x = 10
  let out = ''
  for (let n = 0; n < 3; n++) {
    const cols = [...(f % d ? [f % d] : []), ...Array.from({ length: Math.floor(f / d) + n }, () => d)]
    const width = cols.length * TILE
    cols.forEach((h, c) => {
      for (let r = 0; r < h; r++) {
        out += `<rect x="${x + c * TILE}" y="${(d - 1 - r) * TILE + 2}" width="${TILE}" height="${TILE}" fill="none" stroke="currentColor" stroke-width="1.4"/>`
      }
    })
    const mid = x + width / 2
    out += `<text x="${mid}" y="${H - 3}" text-anchor="middle" font-size="13" font-family="system-ui" fill="currentColor">Pattern ${n + 1}</text>`
    x += width + 32
  }
  const W = x - 22
  return `<div style="text-align:center;margin:8px 0"><svg viewBox="-6 0 ${W + 12} ${H}" style="width:100%;max-width:${W + 12}px" role="img" `
    + `aria-label="Pattern 1 has ${f} tiles, Pattern 2 has ${f + d} tiles and Pattern 3 has ${f + 2 * d} tiles.">${out}</svg></div>`
}

const QD = {
  ...base,
  id: '617a359b-69ab-4d42-9e8c-da7402eb2d67',
  parameters: sets(SD),
  difficulty: 4,
  question_template: `<p>Here are the first three patterns in a sequence, made from square tiles.</p>${say(k => patternSvg(SD[k][0], SD[k][1]), SD.length)}`
    + `<p>The sequence carries on in the same way.</p><p>Ravi has ${pick(SD.map(q => q[2]))} tiles and wants to make the biggest pattern possible.</p>`
    + `<p>What is the number of the biggest pattern Ravi can make?</p>`,
  answer_template: pick(D_ANS),
  explanation: say(k => {
    const [f, d, total] = SD[k]
    const c = f - d
    const n = D_ANS[k]
    return `The patterns have ${f}, ${f + d} and ${f + 2 * d} tiles, going up by ${d} each time. ${times(d)} is ${d} when n = 1, and Pattern 1 has ${f} tiles, ${c} more.<br>`
      + `So Pattern n has ${ruleOf(d, c)} tiles.<br>Make that ${total}: ${times(d)} = ${total} − ${c} = ${total - c}, and ${total - c} ÷ ${d} = ${show((total - c) / d)}.<br>`
      + `Only whole patterns can be made, so the biggest is Pattern ${n}.<br>`
      + `Check: Pattern ${n} uses ${d * n + c} tiles, and Pattern ${n + 1} would need ${d * (n + 1) + c}.`
  }, SD.length),
  traps: trapRows(D_TRAPS),
}

const QUESTIONS = [QA, QB, QC, QD]

async function main() {
  const out = 'scripts/_draft-nth-term.json'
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
