import { skills } from '../data/skills'
import {
  foundationSkillIds, higherOnlySkillIds,
  igcseFoundationSkillIds, igcseHigherOnlySkillIds,
} from '../data/courses'
import * as fs from 'fs'
import * as path from 'path'

// Read-only. For every skill where the iGCSE courses differ from the GCSE ones,
// report what the coded papers actually show on each side — so the composition
// can be judged on evidence rather than on the comments that assert it.
//
// Counts are PARTS, and separately DISTINCT QUESTIONS, because 4MA1 prints some
// questions on both tiers and summing the tiers double-counts those.

const dir = path.join(process.cwd(), 'data', 'exam-audit')
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'))

type Cell = { parts: number; marks: number; papers: Set<string>; questions: Set<string> }
const blank = (): Cell => ({ parts: 0, marks: 0, papers: new Set(), questions: new Set() })

// skill → qualification → tier
const tally = new Map<string, Record<string, Record<string, Cell>>>()
const slice = (id: string, qual: string, tier: string) => {
  const s = tally.get(id) ?? {}
  tally.set(id, s)
  s[qual] ??= {}
  s[qual][tier] ??= blank()
  return s[qual][tier]
}

const paperCount: Record<string, Record<string, number>> = {}

for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8'))
  const qual = /International|4MA1/i.test(j.meta?.qualification ?? '') ? 'igcse' : 'gcse'
  const tier = (j.meta?.tier ?? '?').toLowerCase()
  paperCount[qual] ??= {}
  paperCount[qual][tier] = (paperCount[qual][tier] ?? 0) + 1
  for (const r of j.rows ?? []) {
    for (const sid of r.skill_ids ?? []) {
      const c = slice(sid, qual, tier)
      c.parts++
      c.marks += r.marks ?? 0
      c.papers.add(f)
      // "q7" on the Higher paper of a series is the same question as "q22" on
      // its Foundation paper only sometimes; keyed by series+q it still
      // separates them, so this is a floor on distinctness, not a merge.
      c.questions.add(`${f.replace(/-[FH]-P\d\.json$/, '')}|${r.q}`)
    }
  }
}

const cell = (id: string, qual: string, tier: string) => tally.get(id)?.[qual]?.[tier]
const fmt = (c?: Cell) =>
  c ? `${String(c.parts).padStart(3)}p ${String(c.marks).padStart(3)}m ${String(c.papers.size).padStart(2)}pap` : '  0p   0m  0pap'

const name = (id: string) => skills.find(s => s.id === id)?.name ?? id

function section(title: string, ids: string[], note: string) {
  console.log(`\n${'─'.repeat(78)}\n${title}\n${note}\n`)
  console.log(`${'skill'.padEnd(32)} ${'GCSE Found'.padEnd(14)} ${'GCSE High'.padEnd(14)} ${'iG Found'.padEnd(14)} iG Higher`)
  for (const id of ids) {
    console.log(
      `${id.padEnd(32)} ${fmt(cell(id, 'gcse', 'foundation'))} ${fmt(cell(id, 'gcse', 'higher'))} `
      + `${fmt(cell(id, 'igcse', 'foundation'))} ${fmt(cell(id, 'igcse', 'higher'))}`,
    )
  }
}

console.log('coded papers:', JSON.stringify(paperCount))

const gcseAll = new Set([...foundationSkillIds, ...higherOnlySkillIds])
const igcseAll = new Set([...igcseFoundationSkillIds, ...igcseHigherOnlySkillIds])

section('ADDED — in no GCSE course', [...igcseAll].filter(id => !gcseAll.has(id)),
  'These five exist only because 4MA1 examines them.')

section('REMOVED — in a GCSE course, in neither iGCSE one', [...gcseAll].filter(id => !igcseAll.has(id)),
  'A zero across both iGCSE columns is the whole case for removing each one.')

section('MOVED TIER', ['vectors', 'venn_diagrams', 'upper_and_lower_bounds'],
  'Same skill, different tier on the two qualifications.')

section('CONSIDERED AND NOT MOVED', ['direct_proportion', 'inverse_proportion'],
  'Spec puts algebraic proportion at Higher; the papers say nothing either way.')

// How much power 20 papers actually give. A skill asked on a fraction p of
// papers is absent from all 20 with probability (1-p)^20.
console.log(`\n${'─'.repeat(78)}\nHOW STRONG IS A ZERO?\n`)
for (const p of [0.05, 0.1, 0.15, 0.2, 0.3]) {
  const missAll = Math.pow(1 - p, 20)
  console.log(`  a topic on ${String(Math.round(p * 100)).padStart(2)}% of papers is absent from all 20 with probability ${(missAll * 100).toFixed(1)}%`)
}

// Distinct-question counts for the added skills, where the F/H crossover bites.
console.log(`\n${'─'.repeat(78)}\nPARTS vs DISTINCT QUESTIONS (iGCSE, both tiers summed)\n`)
for (const id of [...igcseAll].filter(i => !gcseAll.has(i))) {
  const f = cell(id, 'igcse', 'foundation'), h = cell(id, 'igcse', 'higher')
  const parts = (f?.parts ?? 0) + (h?.parts ?? 0)
  const qs = new Set([...(f?.questions ?? []), ...(h?.questions ?? [])])
  console.log(`  ${name(id).padEnd(30)} ${String(parts).padStart(3)} parts across ${qs.size} distinct series-questions`)
}
