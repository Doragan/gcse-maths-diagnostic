import './env'
import { createClient } from '@supabase/supabase-js'
import { skills } from '../data/skills'
import { evaluateTemplate, generateValues, renderedAnswerIsRounded } from '../lib/questions/paramEngine'
import { checkAnswer } from '../lib/questions/answerChecker'
import { SCALAR_ANSWER_TYPES } from '../lib/questions/answerTypes'
import { checkGridDraw } from '../lib/questions/gridDraw'
import { demandedRounding, roundingContext, unroundedProbes } from '../lib/questions/rounding'
import { evidenceFor, resolveQuestionMarks } from '../lib/exam/markEvidence'

// ─────────────────────────────────────────────────────────────────────────────
// Bank health check (audit ②/Phase 4). Re-run after any authoring batch:
//   npx tsx scripts/audit-bank.ts             published only
//   npx tsx scripts/audit-bank.ts --drafts    include unpublished drafts
//
// Renders every question in scope across DRAWS parameter sets and reports:
//   • render errors, invalid answer types, missing skills, empty answers
//   • trap collisions classified ALWAYS-broken vs SOMETIMES-coincidental
//   • numeric answers that render unrounded (dp > 4) with a tight tolerance —
//     likely unmatchable (the "irrational answer" worry), and the opposite:
//     tolerances WIDER than the rounding the question's own wording demands
//   • rounding-skill answers where a value that only ROUNDS to the answer is
//     still marked correct (the round-it nudge or a wide tolerance)
//   • skill-graph integrity (cycles / dupes / missing prereqs / dangling ids)
//   • coverage: skills with no published question
// Read-only — no writes.
// ─────────────────────────────────────────────────────────────────────────────

const DRAWS = 25
/**
 * Drafts are excluded by default — this is a health check on what students can
 * actually reach. Pass --drafts to sweep the whole table instead, which is what
 * you want when auditing a class of defect rather than the live bank: a broken
 * draft is cheaper to fix before it is published than after.
 */
const INCLUDE_DRAFTS = process.argv.includes('--drafts')
const VALID_ANSWER_TYPES: readonly string[] = SCALAR_ANSWER_TYPES
const ids = new Set(skills.map(s => s.id))
const byId = Object.fromEntries(skills.map(s => [s.id, s]))

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

function section(t: string) { console.log(`\n${'─'.repeat(70)}\n${t}\n${'─'.repeat(70)}`) }
function report(label: string, arr: string[], cap = 25) {
  const u = [...new Set(arr)]
  console.log(`\n${u.length ? '⚠ ' : '✓ '}${label}: ${u.length}`)
  u.slice(0, cap).forEach(x => console.log('   ' + x))
  if (u.length > cap) console.log(`   …and ${u.length - cap} more`)
}
function decimalPlaces(s: string): number {
  const m = s.match(/-?\d+(?:\.(\d+))?/)
  return m && m[1] ? m[1].length : 0
}

function auditGraph() {
  section('① SKILL GRAPH')
  const seen = new Set<string>(); const dupes: string[] = []
  for (const s of skills) { if (seen.has(s.id)) dupes.push(s.id); seen.add(s.id) }
  const missing: string[] = []; const selfRef: string[] = []
  for (const s of skills) for (const p of s.prerequisites ?? []) {
    if (!ids.has(p)) missing.push(`${s.id} → ${p}`)
    if (p === s.id) selfRef.push(s.id)
  }
  const cycles: string[] = []; const colour: Record<string, number> = {}
  function dfs(id: string, stack: string[]) {
    colour[id] = 1; stack.push(id)
    for (const p of byId[id]?.prerequisites ?? []) {
      if (!byId[p]) continue
      if (colour[p] === 1) cycles.push([...stack.slice(stack.indexOf(p)), p].join(' → '))
      else if (!colour[p]) dfs(p, stack)
    }
    stack.pop(); colour[id] = 2
  }
  for (const s of skills) if (!colour[s.id]) dfs(s.id, [])
  console.log(`nodes: ${skills.length}`)
  report('duplicate ids', dupes); report('missing prerequisites', missing)
  report('self-referential prereqs', selfRef); report('cycles', cycles)
}

async function auditBank() {
  section(`② QUESTION BANK (${INCLUDE_DRAFTS ? 'published + drafts' : 'published'}, ${DRAWS} draws)`)
  const base = supabase
    .from('questions')
    .select('id, skill_ids, parameters, question_template, answer_template, answer_type, tolerance, requires_simplest, traps, parts, is_published, difficulty, kind, marks')
  const { data, error } = await (INCLUDE_DRAFTS ? base : base.eq('is_published', true))
  if (error || !data) { console.error(error); process.exit(1) }

  const renderErrors: string[] = [], badType: string[] = [], dangling: string[] = []
  const noSkills: string[] = [], emptyAns: string[] = [], unrounded: string[] = []
  // Keyed by answer slot, not by draw: the same slot flags on every draw with
  // a different rendered value, and 25 lines saying one thing is 24 too many.
  const slackTol = new Map<string, string>()
  const unroundedPass = new Map<string, string>()
  const stubs: string[] = []
  const markOutliers: string[] = [], noMarkEvidence: string[] = []
  const usedSkills = new Set<string>()
  const trapHits = new Map<string, { hits: number; total: number; desc: string }>()

  for (const q of data) {
    // An unstarted draft — a stem captured from a coded paper with no answer
    // authored yet — is not a defect, it is a to-do. Reporting every one of
    // them as "empty rendered answer" would bury the handful of real ones and
    // make --drafts not worth running.
    if (!q.is_published && !String(q.answer_template ?? '').trim()
        && !(Array.isArray(q.parts) && q.parts.length)) { stubs.push(q.id); continue }
    if (!q.skill_ids?.length) noSkills.push(q.id)
    for (const sid of q.skill_ids ?? []) { usedSkills.add(sid); if (!ids.has(sid)) dangling.push(`${q.id} → ${sid}`) }

    const parts: any[] = Array.isArray(q.parts) && q.parts.length ? q.parts : []

    // Marks vs the coded papers — advisory, mirroring verify-question. Only
    // single-part questions: multi-part ones are priced by their authored parts.
    if (!parts.length) {
      const stats = evidenceFor(q.skill_ids ?? [], q.kind === 'exam' ? 'exam' : 'mastery')
      const { marks, source } = resolveQuestionMarks(q as any)
      if (stats && (marks < stats.min || marks > stats.max)) {
        markOutliers.push(`${q.id}: ${marks} vs real ${stats.min}-${stats.max} (mean ${stats.mean}, n=${stats.n})`)
      } else if (source === 'kind' && (q.skill_ids ?? []).length) {
        noMarkEvidence.push(`${q.id} (${(q.skill_ids ?? []).join(', ')})`)
      }
    }
    // Multi_blank parts expand to one unit per blank; grid_draw parts get a
    // lighter dedicated check below (mirrors verify-question).
    const units = parts.length
      ? parts.flatMap((p, i) => p.answer_type === 'grid_draw'
          ? []
          : p.answer_type === 'multi_blank'
          ? (Array.isArray(p.blanks) ? p.blanks : []).map((b: any, bi: number) => ({
              ans: b.answer_template, type: b.answer_type ?? 'numeric', tol: b.tolerance ?? null,
              rs: b.requires_simplest ?? false,
              traps: b.traps ?? [], label: `part ${'abcdefgh'[i]} blank ${b.label ?? bi + 1}`,
              text: `${q.question_template ?? ''} ${p.prompt ?? ''} ${b.prompt ?? ''}`,
              skills: (p.skill_ids ?? q.skill_ids ?? []) as string[],
            }))
          : [{ ans: p.answer_template, type: p.answer_type ?? 'numeric', tol: p.tolerance ?? null, rs: p.requires_simplest ?? false, traps: p.traps ?? [], label: `part ${'abcdefgh'[i]}`,
              text: `${q.question_template ?? ''} ${p.prompt ?? ''}`, skills: (p.skill_ids ?? q.skill_ids ?? []) as string[] }])
      : [{ ans: q.answer_template, type: q.answer_type, tol: q.tolerance, rs: q.requires_simplest ?? false, traps: q.traps ?? [], label: 'answer',
          text: q.question_template ?? '', skills: (q.skill_ids ?? []) as string[] }]

    // Grid parts: per draw, every axis/element must evaluate finite + on-grid
    // + on-lattice (tolerance 0), and the canonical must self-grade.
    const gridParts = parts.map((p, i) => ({ p, i })).filter(({ p }) => p.answer_type === 'grid_draw')

    for (const u of units) if (!VALID_ANSWER_TYPES.includes(u.type)) badType.push(`${q.id} ${u.label}: "${u.type}"`)

    for (let i = 0; i < DRAWS; i++) {
      let vals: Record<string, number> = {}
      try { vals = generateValues((q.parameters ?? {}) as any) } catch {}
      const stem = (() => { try { return evaluateTemplate(q.question_template ?? '', vals) } catch { return '[error]' } })()
      if (/\[error/.test(stem)) { renderErrors.push(`${q.id} stem`); break }

      for (const u of units) {
        let ans = ''
        try { ans = evaluateTemplate(u.ans ?? '', vals) } catch { renderErrors.push(`${q.id} ${u.label} threw`); continue }
        if (/\[error/.test(ans)) { renderErrors.push(`${q.id} ${u.label}`); continue }
        if (!ans.trim()) { emptyAns.push(`${q.id} ${u.label}`); continue }

        // Irrational/over-precise numeric answer with a tight tolerance → likely unmatchable.
        if (u.type === 'numeric' && decimalPlaces(ans) > 4 && (u.tol == null || u.tol < 0.001)) {
          unrounded.push(`${q.id} ${u.label}: renders "${ans}" (${decimalPlaces(ans)} dp), tol=${u.tol ?? 'null'} — no round()?`)
        }

        // …and the mirror of it: a tolerance so WIDE it accepts answers the
        // question itself calls wrong. A question that asks for 1 d.p. and
        // carries tol=0.5 marks 8.1 and 8.6 alike — the rounding it is testing
        // is the one thing it cannot fail you on. One unit of the last place
        // is the generous end of reasonable (it absorbs a student who rounded
        // the other way, or typed an extra digit); past that the tolerance is
        // no longer slack, it is a different question.
        if (u.type === 'numeric' && u.tol != null) {
          const tol = Number(u.tol)
          const demand = demandedRounding(u.text ?? '')
          const value = parseFloat(ans.replace(/[^0-9.eE+-]/g, ''))
          if (demand && tol > 0 && Number.isFinite(value)) {
            const unit = demand.unit(value)
            const key = `${q.id}|${u.label}`
            if (tol > unit * 1.0000001 && !slackTol.has(key)) {
              slackTol.set(key,
                `${q.id} ${u.label}: asks for ${demand.phrase} (last place ${unit}) but tol=${tol}` +
                ` — ${Math.round(tol / unit)}× too wide; e.g. accepts ${+(value - tol).toFixed(6)}…${+(value + tol).toFixed(6)} for "${ans}"`
              )
            }
          }
        }

        // Rounding is the skill: a value that only rounds to the answer must be
        // wrong. The grader refuses its own nudge here, so a pass means a
        // tolerance wide enough to swallow the unrounded value.
        const wording = (() => { try { return evaluateTemplate(u.text ?? '', vals) } catch { return '' } })()
        const ctx = roundingContext(u.skills, renderedAnswerIsRounded(u.ans ?? '', ans, vals, wording))
        if (u.type === 'numeric') {
          const key = `${q.id}|${u.label}`
          if (ctx.assessed && !unroundedPass.has(key)) {
            const leak = unroundedProbes(ans, wording)
              .find(p => checkAnswer(p, ans, 'numeric', u.tol, [], u.rs, undefined, undefined, undefined, ctx).correct)
            if (leak) unroundedPass.set(key, `${q.id} ${u.label}: "${leak}" marked correct for "${ans}" (tol=${u.tol ?? 'null'})`)
          }
        }

        for (const t of u.traps) {
          const key = `${q.id}|${u.label}|${t.answer_template}`
          if (!trapHits.has(key)) trapHits.set(key, { hits: 0, total: 0, desc: `${q.id} ${u.label}: trap "${t.answer_template}"` })
          const rec = trapHits.get(key)!
          let ta = ''
          try { ta = evaluateTemplate(t.answer_template ?? '', vals) } catch { continue }
          if (!ta.trim()) continue
          rec.total++
          // The unit's own requires_simplest, NOT a hardcoded false: ask what the
          // live surfaces ask (they all pass `row.requires_simplest ?? false`).
          // The hardcoded false was harmless while every form-sensitive type was
          // fraction or ratio, but 'exact' now accepts an equivalent surd, and on
          // 75ebebaf (simplify √(a²b)) the first authored trap IS the unsimplified
          // form — so the audit reported it as colliding with its own answer while
          // the grader the student meets keeps the two apart. Measured over every
          // published bank question with requires_simplest set, 25 seeded draws
          // each: that trap is the ONLY (question, trap) pair whose verdict the two
          // settings disagree on, so this changes nothing else on the bank.
          // With the rounding context the live surfaces pass, so a trap the old
          // nudge used to swallow (0.28 for an exact 0.3) is not reported as a
          // collision it no longer is.
          if (checkAnswer(ta, ans, u.type as any, u.tol, [], u.rs, undefined, undefined, undefined, ctx).correct) rec.hits++
        }
      }

      for (const { p, i: pi } of gridParts) {
        const label = `${q.id} part ${'abcdefgh'[pi]} grid`
        const num = (v: any): number => {
          if (typeof v === 'number') return v
          try { return parseFloat(evaluateTemplate(String(v), vals)) } catch { return NaN }
        }
        const g = p.grid ?? {}
        const ax = { min: num(g.x?.min), max: num(g.x?.max), step: Number(g.x?.step) || 1 }
        const ay = { min: num(g.y?.min), max: num(g.y?.max), step: Number(g.y?.step) || 1 }
        const els = (Array.isArray(g.elements) ? g.elements : []).map((e: any) => ({
          x: num(e.x), y: num(e.y), marks: Number(e.marks) || 0,
          ...(e.x2 != null ? { x2: num(e.x2) } : {}),
          ...(e.style ? { style: e.style } : {}),
          ...(e.dir ? { dir: e.dir } : {}),
        }))
        const nums = [ax.min, ax.max, ay.min, ay.max, ...els.flatMap((e: any) => [e.x, e.y])]
        if (!nums.every(Number.isFinite)) { renderErrors.push(label); continue }
        // Cells span one step up-right from their corner, so must FIT inside.
        const xHi = g.mode === 'cells' ? ax.max - ax.step : ax.max
        const yHi = g.mode === 'cells' ? ay.max - ay.step : ay.max
        const offGrid = els.some((e: any) =>
          e.x < ax.min - 1e-9 || e.x > xHi + 1e-9 || e.y < ay.min - 1e-9 || e.y > yHi + 1e-9)
        if (offGrid) { renderErrors.push(`${label} (element off-grid)`); continue }
        const mode = ['points', 'polyline', 'line', 'cells', 'polygon', 'bars', 'bars_free', 'number_line'].includes(g.mode) ? g.mode : null
        if (!mode) { badType.push(`${q.id} part ${'abcdefgh'[pi]}: grid mode "${g.mode}"`); continue }
        const graded = checkGridDraw(
          // style/dir must survive or every number_line question would look
          // like its own canonical answer fails to self-grade — likewise x2 for
          // bars_free, where the student's bar carries its own edges.
          els.map((e: any) => ({
            x: e.x, y: e.y,
            ...(mode === 'bars_free' ? { x2: e.x2 ?? e.x + ax.step } : {}),
            ...(e.style ? { style: e.style } : {}),
            ...(e.dir ? { dir: e.dir } : {}),
          })),
          els, mode,
          Number(g.tolerance) || 0, { xStep: ax.step, yStep: ay.step },
        )
        if (!graded.correct) emptyAns.push(`${label} (canonical fails self-grade)`)
      }
    }
  }

  console.log(`questions checked: ${data.length}${INCLUDE_DRAFTS ? ` (incl. ${data.filter(q => !q.is_published).length} drafts)` : ''}`)
  if (INCLUDE_DRAFTS) console.log(`skipped ${stubs.length} unstarted drafts (stem captured, no answer authored yet)`)
  report('render errors', renderErrors); report('invalid answer_type', badType)
  report('dangling skill_ids', dangling); report('questions with no skills', noSkills)
  report('empty rendered answers', emptyAns)
  report('🔶 unrounded numeric answers (tight tolerance — may be unmatchable)', unrounded)
  report('🔴 tolerance wider than the rounding the question asks for', [...slackTol.values()], 40)
  report('🔴 rounding is the skill, but an unrounded value is marked correct', [...unroundedPass.values()])
  report('🔶 marks outside the range real papers award for that material', markOutliers)
  report('🔶 no coded exam evidence for these skills (marks from the kind average)', noMarkEvidence)

  const always: string[] = [], sometimes: string[] = []
  for (const { hits, total, desc } of trapHits.values()) {
    if (!total || !hits) continue
    if (hits === total) always.push(desc)
    else sometimes.push(`${desc}  [${hits}/${total}]`)
  }
  report('🔴 BROKEN traps (collide every draw)', always)
  report('coincidental trap collisions (some draws)', sometimes)

  section('③ COVERAGE')
  const orphans = skills.filter(s => !usedSkills.has(s.id))
  console.log(`skills with NO published question: ${orphans.length} / ${skills.length}`)
  orphans.slice(0, 40).forEach(s => console.log('   ' + s.id))
  if (orphans.length > 40) console.log(`   …and ${orphans.length - 40} more`)
}

async function main() { auditGraph(); await auditBank() }
main()
