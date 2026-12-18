import { describe, it, expect } from 'vitest'
import { misconceptions, misconceptionsById, getMisconception } from '../../data/misconceptions'

// ─────────────────────────────────────────────────────────────────────────────
// The registry is only useful if every id in the bank resolves to an entry.
// A typo'd or invented id degrades silently — the trap still fires and the
// student still gets their explanation — so nothing surfaces the problem
// except a count that quietly never adds up. These assertions are that surface.
//
// The bank itself is checked by scripts/audit-misconceptions.ts, which needs a
// database. What can be checked without one is the registry's own integrity.
// ─────────────────────────────────────────────────────────────────────────────

describe('misconception registry', () => {
  it('has no duplicate ids', () => {
    const ids = misconceptions.map(m => m.id)
    expect(ids.length).toBe(new Set(ids).size)
  })

  it('uses snake_case ids, so they read the same as skill and trap ids', () => {
    for (const m of misconceptions) {
      expect(m.id, `${m.id} is not snake_case`).toMatch(/^[a-z][a-z0-9_]*$/)
    }
  })

  it('gives every entry a teacher-facing name and a description', () => {
    for (const m of misconceptions) {
      expect(m.name?.trim(), `${m.id} has no name`).toBeTruthy()
      expect(m.description?.trim(), `${m.id} has no description`).toBeTruthy()
      // The name is shown in class-level views as a diagnosis, not a label —
      // "Divided the wrong way round", not "div_wrong".
      expect(m.name.length, `${m.id}: name reads like an id, not a diagnosis`).toBeGreaterThan(8)
    }
  })

  it('stays small enough to be a taxonomy rather than a tally', () => {
    // The whole point is a SHARED vocabulary. The exam audit has 1,281 labels
    // of which 79% appear once; that is what this must not become. If this
    // assertion starts failing, the question is whether the new entries really
    // recur across skills — not whether to raise the number.
    //
    // Raised from 40 to 41 for `used_a_poor_pi_estimate`, which met that test
    // rather than dodged it: it applies to every circle-derived skill in the
    // bank — area, circumference, arc and sector, sphere, cone, cylinder,
    // frustum — which is wider recurrence than most entries already here.
    //
    // Raised from 41 to 42 for `rooted_instead_of_squared`, whose evidence is
    // thinner and is recorded here rather than rounded up. A sweep of all 765
    // traps in the bank found it in TWO skills, not the five first claimed:
    // equation_of_a_circle (√r offered where k = r² was wanted) and
    // fractional_and_negative_indices (a⁴ offered for (a²)^½). Pythagoras and
    // area of a circle were read trap by trap and have no instance at all —
    // their square-root traps are omissions, already and correctly tagged
    // `omitted_a_final_step` — and the scale-factor case is spoken for by
    // `scale_factor_wrong_power`.
    //
    // It earns the slot on a different kind of recurrence: both DIRECTIONS are
    // attested in the bank, one skill rooting where the method squares and the
    // other squaring where it roots. A one-off dressed up as a taxonomy entry
    // cannot do that. Two skills is the floor, not the bar — if the next
    // entry's case is weaker than this one, the answer is no.
    //
    // Raised from 42 to 43 for `combined_unlike_terms` (3a + 2b = 5ab, the
    // simplifying-expressions worked example, 2026-12-16), whose case is
    // stronger than the last: the exam-audit coders reached for
    // `collect_unlike_terms` independently on 7 parts of 7 different papers,
    // across THREE skills — simplifying_expressions (4), expanding_brackets with
    // it (2) and expanding_double_brackets (1). Nothing already here fits:
    // `power_confused_with_multiply` is about indices, and this is about
    // which terms may be added at all.
    expect(misconceptions.length).toBeLessThanOrEqual(43)
  })

  it('resolves ids and tolerates an untagged trap', () => {
    expect(getMisconception('divided_the_wrong_way_round')?.name).toBe('Divided the wrong way round')
    expect(misconceptionsById['ratio_order_reversed']).toBeDefined()
    // Untagged is normal, not an error.
    expect(getMisconception(null)).toBeNull()
    expect(getMisconception(undefined)).toBeNull()
    expect(getMisconception('')).toBeNull()
    // An id that does not resolve returns null rather than throwing.
    expect(getMisconception('not_a_real_misconception')).toBeNull()
  })
})
