import { describe, it, expect } from 'vitest'
import { practiceStartingPoint } from './startingPoint'

const signedOut = { signedIn: false, paid: false }
const free = { signedIn: true, paid: false }
const paid = { signedIn: true, paid: true }

describe('where practice starts', () => {
  it('opens on the whole of the saved course when no link asks for anything', () => {
    for (const who of [signedOut, free, paid]) {
      expect(practiceStartingPoint('', who, 'foundation')).toEqual({ tier: 'foundation', gapSession: false, focus: null })
      // Both, because 'higher' here would leave out every Foundation skill.
      expect(practiceStartingPoint('', who, 'higher')).toEqual({ tier: 'both', gapSession: false, focus: null })
    }
  })

  it('opens a skill link on Both, whatever level is saved', () => {
    for (const who of [signedOut, free, paid]) {
      for (const tier of ['foundation', 'higher'] as const) {
        expect(practiceStartingPoint('?skillId=surds', who, tier))
          .toEqual({ tier: 'both', gapSession: false, focus: { mode: 'skill', skillId: 'surds' } })
      }
    }
  })

  it('opens the placement gaps on Both, for signed-in students only', () => {
    expect(practiceStartingPoint('?focus=gaps', free, 'higher'))
      .toEqual({ tier: 'both', gapSession: true, focus: null })
    expect(practiceStartingPoint('?focus=gaps', free, 'foundation').tier).toBe('both')
    expect(practiceStartingPoint('?focus=gaps', signedOut, 'foundation'))
      .toEqual({ tier: 'foundation', gapSession: false, focus: null })
  })

  it('opens weak spots on Both, for paid students only', () => {
    expect(practiceStartingPoint('?focus=weakspots', paid, 'foundation'))
      .toEqual({ tier: 'both', gapSession: false, focus: { mode: 'weakspots' } })
    expect(practiceStartingPoint('?focus=weakspots', free, 'foundation'))
      .toEqual({ tier: 'foundation', gapSession: false, focus: null })
  })

  it('puts a skill ahead of weak spots, and allows it alongside gaps', () => {
    expect(practiceStartingPoint('?skillId=surds&focus=weakspots', paid, 'higher').focus)
      .toEqual({ mode: 'skill', skillId: 'surds' })
    expect(practiceStartingPoint('?skillId=surds&focus=gaps', free, 'higher'))
      .toEqual({ tier: 'both', gapSession: true, focus: { mode: 'skill', skillId: 'surds' } })
  })
})
