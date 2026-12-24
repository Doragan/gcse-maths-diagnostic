import { describe, it, expect } from 'vitest'
import type { Investigation } from '../../data/investigations/types'
import { understandingStraightLineGraphsInvestigation as lines } from '../../data/investigations/understandingStraightLineGraphs'
import { solvingLinearEquationsInvestigation as equations } from '../../data/investigations/solvingLinearEquations'
import { substitutionInvestigation as substitution } from '../../data/investigations/substitution'
import { percentageChangeInvestigation as percentChange } from '../../data/investigations/percentageChange'
import { reversePercentageInvestigation as reverse } from '../../data/investigations/reversePercentage'
import { compoundUnitsInvestigation as compound } from '../../data/investigations/compoundUnits'
import { inverseProportionInvestigation as inverse } from '../../data/investigations/inverseProportion'
import { allDraws } from './investigation'

/**
 * Sentences the review of 2026-12-24 found false, or saying something the
 * section's own check then asks. Each is read off the built section on every
 * value set, so a later edit cannot bring the old wording back unnoticed.
 */

/** Every string a section holds (functions drop out), on every value set. */
function textOf(inv: Investigation, section: number): string[] {
  return allDraws(inv.parameters).map(p => JSON.stringify(inv.build(p)[section - 1]))
}
function says(inv: Investigation, section: number, wanted: string, never?: RegExp) {
  for (const t of textOf(inv, section)) {
    expect(t).toContain(wanted)
    if (never) expect(t).not.toMatch(never)
  }
}

describe('rules that are true', () => {
  it('straight lines §2: steepness goes with how far m is from 0, not how big m is', () => {
    says(lines, 2, 'the further m is from 0, the ', /making m bigger makes/)
  })
  it('linear equations §2: the step undone first is the LAST thing done to x', () => {
    says(equations, 2, '"last thing done to x","first thing done to x"', /"adding or subtracting"|"multiplying or dividing"/)
  })
  it('substitution §2: taking away a negative is adding the number without its minus sign', () => {
    says(substitution, 2, ' the same number without its minus sign.', /" that number\./)
  })
  it('reverse percentage §2: the percentage off is the light part the bar grows back over, not a dashed end', () => {
    says(reverse, 2, 'the end the bar grows back over', /dashed end/)
  })
})

describe('pointers that point the right way', () => {
  it('percentage change: the combined change is section 4, the last one', () => {
    expect(percentChange.build(allDraws(percentChange.parameters)[0])).toHaveLength(4)
    for (let s = 1; s <= 4; s++) for (const t of textOf(percentChange, s)) expect(t).not.toMatch(/section 3 is entirely/)
    says(percentChange, 2, 'section 4 is entirely about it')
  })
})

describe('cards that do not answer the check below them', () => {
  it('compound units §1 keeps density out of its card, since its check is a density question', () => {
    for (const t of textOf(compound, 1)) expect(JSON.stringify(JSON.parse(t).naming)).not.toMatch(/density/i)
  })
  it('inverse proportion §3 keeps workers, speed and painters out of its card: they are its check’s answers', () => {
    for (const t of textOf(inverse, 3)) expect(JSON.parse(t).naming.elsewhere).not.toMatch(/workers|speed|paint/i)
  })
})
