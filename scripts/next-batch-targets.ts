import './env'
import { createClient } from '@supabase/supabase-js'
import { skills } from '../data/skills'
import { courseFor, type Qualification, type CourseTier } from '../data/courses'
import * as fs from 'fs'
import * as path from 'path'

// Where the next batch of questions should go: exam weight against live bank
// coverage, per COURSE. Read-only.
//
// Not scripts/audit-exam-coverage.ts, which has two faults that matter here:
//   • it does not filter `source_paper`, so the ~700 exam-paper rows in
//     `questions` are counted as drafts and every skill looks covered
//   • it pools all 86 papers regardless of qualification, so an iGCSE gap and
//     a GCSE gap are indistinguishable
//
// Definitions used here:
//   BANK question   a row with source_paper null — something a student meets in
//                   practice, as opposed to a coded exam-paper item
//   live            is_published true
//   exam weight     involvement-weighted marks in THAT qualification and tier:
//                   a 3-mark part naming two skills credits 3 to each

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

const byId = new Map(skills.map(s => [s.id, s]))

// ── exam weight, split by qualification and tier ────────────────────────────
type Slice = { marks: number; parts: number; papers: Set<string>; drawParts: number; noAppParts: number }
const blank = (): Slice => ({ marks: 0, parts: 0, papers: new Set(), drawParts: 0, noAppParts: 0 })

const weight = new Map<string, Record<string, Slice>>()   // skill → "qual|tier" → slice
const paperCount: Record<string, number> = {}

const dir = path.join(process.cwd(), 'data', 'exam-audit')
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  const qual: Qualification = /International|4MA1/i.test(j.meta?.qualification ?? '') ? 'igcse' : 'gcse'
  const tier: CourseTier = (j.meta?.tier ?? '').toLowerCase() === 'foundation' ? 'foundation' : 'higher'
  const key = `${qual}|${tier}`
  paperCount[key] = (paperCount[key] ?? 0) + 1
  for (const r of j.rows ?? []) {
    for (const sid of r.skill_ids ?? []) {
      const per = weight.get(sid) ?? {}
      weight.set(sid, per)
      per[key] ??= blank()
      per[key].marks += r.marks ?? 0
      per[key].parts++
      per[key].papers.add(f)
      // `answer_form` is optional across the corpus and only draw* is read —
      // it marks a part the app cannot currently take an answer for.
      if (/^draw/i.test(r.answer_form ?? '')) per[key].drawParts++
      if ((r.app_supported ?? '').toLowerCase() === 'no') per[key].noAppParts++
    }
  }
}

async function fetchAll() {
  // A bare select caps at 1000 rows and this table is past 1800.
  const { count } = await supabase.from('questions').select('id', { count: 'exact', head: true })
  const out: any[] = []
  for (let from = 0; from < (count ?? 0); from += 1000) {
    const { data, error } = await supabase
      .from('questions')
      .select('id, skill_ids, is_published, source_paper, kind, calculator, difficulty')
      .order('id').range(from, from + 999)
    if (error) throw error
    out.push(...(data ?? []))
  }
  if (out.length !== count) throw new Error(`read ${out.length} of ${count} rows`)
  return out
}

async function main() {
  const all = await fetchAll()
  const bank = all.filter(q => !q.source_paper)
  const live = bank.filter(q => q.is_published)
  const drafts = bank.filter(q => !q.is_published)

  console.log(`questions table ${all.length} rows: ${bank.length} bank `
    + `(${live.length} live, ${drafts.length} draft), ${all.length - bank.length} coded paper items`)
  console.log(`coded papers: ${Object.entries(paperCount).map(([k, v]) => `${k} ${v}`).join(', ')}\n`)

  const countIn = (rows: any[], sid: string) =>
    rows.filter(q => ((q.skill_ids as string[]) ?? []).includes(sid)).length

  for (const qual of ['gcse', 'igcse'] as Qualification[]) {
    for (const tier of ['foundation', 'higher'] as CourseTier[]) {
      const key = `${qual}|${tier}`
      const pool = courseFor(qual, tier).skills
      const rows = pool.map(sid => {
        const w = weight.get(sid)?.[key] ?? blank()
        return {
          sid, marks: w.marks, parts: w.parts, papers: w.papers.size,
          draw: w.drawParts, noApp: w.noAppParts,
          live: countIn(live, sid), draft: countIn(drafts, sid),
        }
      })

      const examined = rows.filter(r => r.marks > 0)
      const zero = examined.filter(r => r.live === 0).sort((a, b) => b.marks - a.marks)
      const thin = examined.filter(r => r.live > 0 && r.live < 2).sort((a, b) => b.marks - a.marks)
      const totalMarks = examined.reduce((a, r) => a + r.marks, 0)
      const uncoveredMarks = zero.reduce((a, r) => a + r.marks, 0)

      console.log('─'.repeat(78))
      console.log(`${qual.toUpperCase()} ${tier}  —  ${pool.length} skills in the course, `
        + `${examined.length} examined in its own papers`)
      console.log(`  exam marks on examined skills: ${totalMarks}; `
        + `${uncoveredMarks} of them (${Math.round(uncoveredMarks / totalMarks * 100)}%) on skills with NO live question`)
      console.log(`  zero live coverage: ${zero.length} skills   only one: ${thin.length}`)

      const show = (label: string, list: typeof rows, n: number) => {
        if (!list.length) return
        console.log(`\n  ${label}`)
        console.log(`    ${'skill'.padEnd(34)} marks parts papers  draft  unauthorable?`)
        for (const r of list.slice(0, n)) {
          const flag = r.draw > 0 ? `${r.draw}/${r.parts} need drawing`
            : r.noApp > 0 ? `${r.noApp}/${r.parts} app:no` : ''
          console.log(`    ${r.sid.padEnd(34)} ${String(r.marks).padStart(5)} ${String(r.parts).padStart(5)} `
            + `${String(r.papers).padStart(6)} ${String(r.draft).padStart(6)}  ${flag}`)
        }
      }
      show('biggest gaps — no live question at all', zero, 18)
      show('thin — one live question', thin, 8)
      console.log()
    }
  }
}

main().catch(e => { console.error(e); process.exit(1) })
