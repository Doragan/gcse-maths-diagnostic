import { describe, it, expect } from 'vitest'
import { calculatorCardLabel } from './calculatorPreference'

describe('calculatorCardLabel', () => {
  it('labels a non-calculator question on GCSE', () => {
    expect(calculatorCardLabel('non_calc', 'gcse')).toBe('Non-calculator')
  })

  it('labels a calculator question on GCSE', () => {
    expect(calculatorCardLabel('calc', 'gcse')).toBe('Calculator')
  })

  it('shows nothing where the calculator does not arise, or the flag is missing', () => {
    expect(calculatorCardLabel('na', 'gcse')).toBeNull()
    expect(calculatorCardLabel(null, 'gcse')).toBeNull()
    expect(calculatorCardLabel(undefined, 'gcse')).toBeNull()
  })

  it('shows nothing on iGCSE, which has no non-calculator paper', () => {
    // 4MA1's papers all allow a calculator: "Non-calculator" would name a
    // constraint the student's exam never imposes, and "Calculator" is true
    // of every question they will meet.
    expect(calculatorCardLabel('non_calc', 'igcse')).toBeNull()
    expect(calculatorCardLabel('calc', 'igcse')).toBeNull()
  })
})
