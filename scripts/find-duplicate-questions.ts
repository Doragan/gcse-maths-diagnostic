import './env'
import { createClient } from '@supabase/supabase-js'
const s = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

// Find bank questions that are the same question twice. The test that exposed
// 1bc69a38/302a25a8: strip every {{...}} so only the PROSE is left. Two
// questions with identical prose differ only in their numbers.
const skel = (x: any) => String(x ?? '').replace(/\{\{[\s\S]*?\}\}/g, '§')
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const fingerprint = (q: any) => {
  const parts = (q.parts ?? []) as any[]
  return JSON.stringify([
    skel(q.question_template),
    skel(q.explanation),
    ((q.traps ?? []) as any[]).map(t => skel(t.response)),
    parts.map(p => [skel(p.prompt), skel(p.explanation), (p.traps ?? []).map((t: any) => skel(t.response))]),
  ])
}

async function main() {
  const { count } = await s.from('questions').select('id', { count: 'exact', head: true })
  const rows: any[] = []
  for (let f = 0; f < (count ?? 0); f += 1000) {
    const { data, error } = await s.from('questions').select('*').order('id').range(f, f + 999)
    if (error) throw error
    rows.push(...(data ?? []))
  }
  const bank = rows.filter(r => !r.source_paper)

  const groups = new Map<string, any[]>()
  for (const q of bank) {
    // A fingerprint of only punctuation carries no signal; skip the empty ones.
    const fp = fingerprint(q)
    if (skel(q.question_template).replace(/[§\s]/g, '').length < 12) continue
    groups.set(fp, [...(groups.get(fp) ?? []), q])
  }

  const dupes = [...groups.values()].filter(g => g.length > 1)
  console.log(`bank questions: ${bank.length}`)
  console.log(`groups of identical PROSE: ${dupes.length}\n`)
  for (const g of dupes.sort((a, b) => b.length - a.length)) {
    const skillsSame = new Set(g.map(q => JSON.stringify(q.skill_ids))).size === 1
    console.log(`── ${g.length} questions, same skill set: ${skillsSame}`)
    for (const q of g) {
      console.log(`     ${q.id.slice(0, 8)} ${q.is_published ? 'LIVE ' : 'draft'} d${q.difficulty} `
        + `${String(q.answer_type).padEnd(10)} ${JSON.stringify(q.skill_ids)}`)
    }
    console.log(`     stem: ${skel(g[0].question_template).slice(0, 96)}`)
  }
  if (!dupes.length) console.log('(none — no other question in the bank repeats another word for word)')
}
main().catch(e => { console.error(e); process.exit(1) })
