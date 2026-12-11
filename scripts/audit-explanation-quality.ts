import './env'
import * as fs from 'fs'
import { createClient } from '@supabase/supabase-js'
import manifest from '../data/skillExamProfiles.json'
import { evaluateTemplate, generateValues } from '../lib/questions/paramEngine'
import { FLAG_SCORE, scoreExplanation, toPlain, type ExplanationScore } from '../lib/questions/explanationQuality'

// ─────────────────────────────────────────────────────────────────────────────
// Rank published questions by how likely their explanation RESTATES THE RULE
// instead of giving the reason — the pattern found on the easy
// understanding_straight_line_graphs questions (2026-11-07), where the real
// reason sat in a trap response. audit-explanations.ts checks explanations
// render; this asks whether they explain. Scoring lives in
// lib/questions/explanationQuality.ts.
//
//   npx tsx scripts/audit-explanation-quality.ts               top 60 to stdout
//   npx tsx scripts/audit-explanation-quality.ts --top 100
//   npx tsx scripts/audit-explanation-quality.ts --out x.md    + rendered dump of
//                                                              the top N to read
//
// A heuristic ranking, not a verdict: read the top of the list. Published
// questions with source_paper NULL only (source_paper rows are past papers).
// Read-only — no writes.
// ─────────────────────────────────────────────────────────────────────────────

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined }
const TOP = Number(arg('--top') ?? 60)
const OUT = arg('--out')
const JSON_OUT = arg('--json')
const FLAG = FLAG_SCORE

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

/**
 * Exam weight of a skill = marks it carries across the coded GCSE papers, all
 * boards and tiers. iGCSE slices are left out: they are another qualification,
 * and the bank's ranking should follow what most students sit.
 */
function examWeights(): Map<string, number> {
  const w = new Map<string, number>()
  const profiles = (manifest as unknown as { profiles: Record<string, { skillId: string; board: string; marks: number }> }).profiles
  for (const p of Object.values(profiles)) {
    if (/international/i.test(p.board)) continue
    w.set(p.skillId, (w.get(p.skillId) ?? 0) + (p.marks ?? 0))
  }
  return w
}

type Unit = { label: string; explanation: string; traps: string[]; difficulty: number | null }
type Row = {
  id: string; skill: string; skills: string[]; difficulty: number | null; examWeight: number
  worst: { unit: Unit; score: ExplanationScore }
}

const render = (tpl: string, vals: Record<string, number>) => {
  try { return evaluateTemplate(tpl ?? '', vals) } catch { return '' }
}

async function main() {
  const { data, error } = await supabase
    .from('questions')
    .select('id, skill_ids, difficulty, parameters, explanation, traps, parts')
    .eq('is_published', true)
    .is('source_paper', null)
  if (error || !data) { console.error(error); process.exit(1) }

  const weights = examWeights()
  const rows: Row[] = []

  for (const q of data) {
    let vals: Record<string, number> = {}
    try { vals = generateValues((q.parameters ?? {}) as never) } catch { /* render what we can */ }
    const parts: any[] = Array.isArray(q.parts) && q.parts.length ? q.parts : []
    const trapsOf = (x: any): string[] => [
      ...(x.traps ?? []),
      ...(Array.isArray(x.blanks) ? x.blanks.flatMap((b: any) => b.traps ?? []) : []),
    ].map((t: any) => render(t.response, vals))

    const units: Unit[] = parts.length
      ? parts.filter(p => (p.explanation ?? '').trim()).map((p, i) => ({
          label: `part ${'abcdefgh'[i]}`, explanation: render(p.explanation, vals), traps: trapsOf(p), difficulty: q.difficulty,
        }))
      : [{ label: '', explanation: render(q.explanation, vals), traps: trapsOf(q), difficulty: q.difficulty }]
    if (!units.length) continue

    const scored = units.map(unit => ({ unit, score: scoreExplanation({ ...unit, trapResponses: unit.traps }) }))
    const worst = scored.reduce((a, b) => (b.score.score > a.score.score ? b : a))
    const skills: string[] = q.skill_ids ?? []
    const examWeight = Math.max(0, ...skills.map(s => weights.get(s) ?? 0))
    rows.push({ id: q.id, skill: skills[0] ?? '(none)', skills, difficulty: q.difficulty, examWeight, worst })
  }

  rows.sort((a, b) => b.worst.score.score - a.worst.score.score)
  const flagged = rows.filter(r => r.worst.score.score >= FLAG)

  console.log(`published questions scanned: ${rows.length}`)
  console.log(`flagged (score ≥ ${FLAG}): ${flagged.length}`)
  const byD: Record<string, number> = {}
  for (const r of flagged) byD[`d${r.difficulty}`] = (byD[`d${r.difficulty}`] ?? 0) + 1
  console.log(`flagged by difficulty: ${JSON.stringify(byD)}`)
  console.log(`\ntop ${TOP}:`)
  for (const r of rows.slice(0, TOP)) {
    console.log(`  ${r.worst.score.score.toFixed(2).padStart(5)}  ${r.id.slice(0, 8)}  d${r.difficulty}  ${r.skill}${r.worst.unit.label ? ` (${r.worst.unit.label})` : ''}  — ${r.worst.score.flags.join('; ')}`)
  }

  if (OUT) {
    const md: string[] = [`# Explanation-quality candidates (top ${TOP} of ${rows.length})`, '']
    rows.slice(0, TOP).forEach((r, n) => {
      md.push(`## ${n + 1}. ${r.id}  d${r.difficulty}  ${r.skills.join(', ')}${r.worst.unit.label ? `  (${r.worst.unit.label})` : ''}`)
      md.push(`score ${r.worst.score.score} — ${r.worst.score.flags.join('; ')} — exam weight ${r.examWeight}`, '')
      md.push('**Explanation:**', '', toPlain(r.worst.unit.explanation), '')
      r.worst.unit.traps.forEach((t, i) => md.push(`- trap#${i}: ${toPlain(t).replace(/\n/g, ' / ')}`))
      md.push('')
    })
    fs.writeFileSync(OUT, md.join('\n'))
    console.log(`\nwrote ${OUT}`)
  }
  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify(rows.map(r => ({
      id: r.id, skills: r.skills, difficulty: r.difficulty, examWeight: r.examWeight,
      unit: r.worst.unit.label, score: r.worst.score.score, flags: r.worst.score.flags,
    })), null, 2))
    console.log(`wrote ${JSON_OUT}`)
  }
}

main()
