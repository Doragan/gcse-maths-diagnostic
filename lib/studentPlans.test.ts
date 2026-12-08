import { describe, it, expect } from 'vitest'
import { PLANS, wantedFeatureLabel } from './studentPlans'

const exam = PLANS.find(p => p.id === 'exam')!
const annual = PLANS.find(p => p.id === 'annual')!

// Revenue-facing: the price a buyer SEES. The founder sale on the exam pass
// was retired 2026-12-08 (docs/audit/36, B7), so every plan shows one price.
describe('PLANS (exam pass after the founder price)', () => {
  it('shows the exam pass at £9.99, with no badge and no founder wording', () => {
    expect(exam.price).toBe('£9.99')
    expect(exam.badge).toBeNull()
    expect(JSON.stringify(PLANS).toLowerCase()).not.toContain('founder')
  })

  it('leaves the annual plan as it was', () => {
    expect(annual.price).toBe('£11.99')
    expect(annual.badge).toBe('Best value')
  })
})

describe('wantedFeatureLabel', () => {
  it('names the skill the student reached for', () => {
    expect(wantedFeatureLabel('skill', 'Ratio'))
      .toBe('You wanted to drill ratio on its own.')
  })

  it('falls back to a generic line when the skill is unknown', () => {
    // A ?want=skill with a skill id that no longer resolves must still say
    // something true rather than "drill null on its own".
    expect(wantedFeatureLabel('skill', null))
      .toBe('You wanted to drill one skill on its own.')
  })

  it('covers the other locked focus modes', () => {
    expect(wantedFeatureLabel('topic', null)).toContain('whole topic')
    expect(wantedFeatureLabel('weakspots', null)).toContain('weak spots')
    // The mini-exam quota wall links here with ?want=exam (docs/audit/24 B2);
    // without this case it would land on the bare pricing page.
    expect(wantedFeatureLabel('exam', null)).toContain('mini-exam')
    expect(wantedFeatureLabel('pace', 'Ratio')).toBe('You wanted to start more new skills today than the free three.')
  })

  it('shows nothing for an absent or unrecognised want', () => {
    // Degrades to the plain pricing page rather than asserting something wrong.
    expect(wantedFeatureLabel(null, null)).toBeNull()
    expect(wantedFeatureLabel(undefined, null)).toBeNull()
    expect(wantedFeatureLabel('something-invented', null)).toBeNull()
  })
})
