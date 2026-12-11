import './env'
import { createClient } from '@supabase/supabase-js'
import { skills } from '../data/skills'
import {
  courses, courseFor, igcseFoundationSkillIds, igcseHigherOnlySkillIds,
  foundationSkillIds, higherOnlySkillIds,
} from '../data/courses'
import * as fs from 'fs'
import * as path from 'path'

// Read-only review of the iGCSE-only skills (2026-10-29): the nodes that exist
// for 4MA1 and are in no GCSE course. Reports, for each one, the coded-paper
// evidence, the question coverage, and whether the prerequisite chain is
// walkable inside the iGCSE pools.
//
// Nothing here writes.

const gcseAll = new Set([...foundationSkillIds, ...higherOnlySkillIds])
const igcseOnly = [...igcseFoundationSkillIds, ...igcseHigherOnlySkillIds]
  .filter(id => !gcseAll.has(id))

const byId = new Map(skills.map(s => [s.id, s]))

// ── coded-paper evidence ─────────────────────────────────────────────────────
type Row = { q: string; part?: string; marks?: number; skill_ids?: string[]; kind?: string }
const dir = path.join(process.cwd(), 'data', 'exam-audit')
const papers = fs.readdirSync(dir).filter(f => f.endsWith('.json'))

type Ev = { parts: number; marks: number; papers: Set<string>; alone: number; withWhat: Map<string, number> }
const ev = new Map<string, Ev>()
const get = (id: string) => {
  if (!ev.has(id)) ev.set(id, { parts: 0, marks: 0, papers: new Set(), alone: 0, withWhat: new Map() })
  return ev.get(id)!
}

for (const file of papers) {
  const json = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'))
  const rows: Row[] = json.questions ?? json.rows ?? json.parts ?? []
  for (const r of rows) {
    for (const sid of r.skill_ids ?? []) {
      const e = get(sid)
      e.parts++
      e.marks += r.marks ?? 0
      e.papers.add(file)
      if ((r.skill_ids ?? []).length === 1) e.alone++
      for (const other of r.skill_ids ?? []) {
        if (other !== sid) e.withWhat.set(other, (e.withWhat.get(other) ?? 0) + 1)
      }
    }
  }
}

const igcsePapers = new Set(papers.filter(f => /igcse/i.test(f)))

// ── questions ────────────────────────────────────────────────────────────────
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

// A bare select() caps at 1000 rows and the table is past 1800, so an
// unpaginated read silently reports zero questions for the newest skills.
// Assert the total rather than trusting the page.
async function fetchAll() {
  const { count } = await supabase.from('questions').select('id', { count: 'exact', head: true })
  const out: any[] = []
  for (let from = 0; from < (count ?? 0); from += 1000) {
    const { data, error } = await supabase
      .from('questions').select('id, skill_ids, is_published, source_paper, kind, calculator')
      .order('id').range(from, from + 999)
    if (error) throw error
    out.push(...(data ?? []))
  }
  if (out.length !== count) throw new Error(`read ${out.length} of ${count} rows`)
  return out
}

async function main() {
  const all = await fetchAll()
  console.log(`questions table: ${all.length} rows\n`)

  console.log(`iGCSE-only skills: ${igcseOnly.length}\n`)
  console.log('skill                           tier  prereq                 parts marks pprs iG   live draft')
  for (const id of igcseOnly) {
    const s = byId.get(id)
    const e = ev.get(id)
    const tier = igcseFoundationSkillIds.includes(id) ? 'F' : 'H'
    const mine = all.filter(q => (q.skill_ids as string[] ?? []).includes(id) && !q.source_paper)
    const live = mine.filter(q => q.is_published).length
    const draft = mine.length - live
    const inIgcse = e ? [...e.papers].filter(p => igcsePapers.has(p)).length : 0
    console.log(
      `${id.padEnd(31)} ${tier}     ${(s?.prerequisites ?? []).join(',').padEnd(22)} `
      + `${String(e?.parts ?? 0).padStart(5)} ${String(e?.marks ?? 0).padStart(5)} `
      + `${String(e?.papers.size ?? 0).padStart(4)} ${String(inIgcse).padStart(3)}  `
      + `${String(live).padStart(4)} ${String(draft).padStart(5)}`,
    )
  }

  console.log('\nco-occurrence on coded parts (what else is tagged alongside):')
  for (const id of igcseOnly) {
    const e = ev.get(id)
    if (!e) { console.log(`  ${id}: no coded parts at all`); continue }
    const pairs = [...e.withWhat.entries()].sort((a, b) => b[1] - a[1])
    console.log(`  ${id.padEnd(31)} alone ${e.alone}/${e.parts}` + (pairs.length
      ? `, with ${pairs.map(([k, v]) => `${k}×${v}`).join(', ')}`
      : ''))
  }

  // ── reachability: is every prerequisite inside the same course pool? ───────
  console.log('\nprerequisites that fall OUTSIDE the course pool:')
  let dangles = 0
  for (const c of courses) {
    const pool = new Set(c.skills)
    for (const id of c.skills) {
      for (const p of byId.get(id)?.prerequisites ?? []) {
        if (!pool.has(p)) { console.log(`  ${c.id}: ${id} → ${p}`); dangles++ }
      }
    }
  }
  if (!dangles) console.log('  (none)')

  // ── questions an iGCSE student can never be served ────────────────────────
  const igF = new Set(courseFor('igcse', 'foundation').skills)
  const igH = new Set(courseFor('igcse', 'higher').skills)
  const gcH = new Set(courseFor('gcse', 'higher').skills)
  const bankLive = all.filter(q => q.is_published && !q.source_paper)
  const unreachableIgcse = bankLive.filter(q =>
    !((q.skill_ids as string[]) ?? []).some(s => igH.has(s)))
  const unreachableGcse = bankLive.filter(q =>
    !((q.skill_ids as string[]) ?? []).some(s => gcH.has(s)))
  console.log(`\nlive bank questions: ${bankLive.length}`)
  console.log(`  no skill in the iGCSE Higher pool: ${unreachableIgcse.length}`)
  console.log(`  no skill in the GCSE Higher pool:  ${unreachableGcse.length}`)

  const skillsOf = (q: any) => ((q.skill_ids as string[]) ?? [])
  const excludedHit = new Map<string, number>()
  for (const q of unreachableIgcse) for (const s of skillsOf(q)) {
    if (!igH.has(s)) excludedHit.set(s, (excludedHit.get(s) ?? 0) + 1)
  }
  console.log('  by skill:')
  for (const [s, n] of [...excludedHit.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${s.padEnd(34)} ${n}`)
  }

  // Foundation-pool check for the two Number set skills specifically.
  console.log(`\nset_notation in iGCSE Foundation pool: ${igF.has('set_notation')}`)
  console.log(`counting_elements_in_sets in Foundation pool: ${igF.has('counting_elements_in_sets')}`)
  console.log(`venn_diagrams in iGCSE Foundation pool: ${igF.has('venn_diagrams')}`)
}

main().catch(e => { console.error(e); process.exit(1) })
