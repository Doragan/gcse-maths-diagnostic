import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { createHumanSignal, HUMAN_INPUT_EVENTS } from './humanSignal'

const memoryStore = (sent = false) => {
  let flag = sent
  return { alreadySent: () => flag, markSent: () => { flag = true }, get flag() { return flag } }
}

describe('createHumanSignal', () => {
  it('fires on the first trusted input and never again', () => {
    const s = createHumanSignal(memoryStore())
    expect(s.input(true)).toBe(true)
    expect(s.input(true)).toBe(false)
    expect(s.input(true)).toBe(false)
  })

  it('ignores input a page script dispatched itself (untrusted), and stays armed for a real one', () => {
    const s = createHumanSignal(memoryStore())
    expect(s.input(false)).toBe(false)
    expect(s.input(false)).toBe(false)
    expect(s.input(true)).toBe(true)
  })

  it('marks the session when it fires', () => {
    const store = memoryStore()
    const s = createHumanSignal(store)
    expect(store.flag).toBe(false)
    s.input(true)
    expect(store.flag).toBe(true)
  })

  it('does not fire again in a tab session that already sent one (a reload or a new page load)', () => {
    const s = createHumanSignal(memoryStore(true))
    expect(s.input(true)).toBe(false)
  })

  it('does not mark the session for an untrusted event', () => {
    const store = memoryStore()
    createHumanSignal(store).input(false)
    expect(store.flag).toBe(false)
  })
})

describe('what counts as a person', () => {
  it('lists real input, and not scrolling by script', () => {
    expect([...HUMAN_INPUT_EVENTS].sort()).toEqual(['keydown', 'pointerdown', 'touchstart', 'wheel'])
    expect(HUMAN_INPUT_EVENTS as readonly string[]).not.toContain('scroll')
  })

  it('is wired into the page and sends the event the digest counts', () => {
    // The digest counts the literal name 'human_signal'. A rename on either side
    // would make the headline human figure read 0 forever without any test failing.
    const hook = readFileSync(join(process.cwd(), 'lib/engagement/useHumanSignal.ts'), 'utf8')
    const digest = readFileSync(join(process.cwd(), 'lib/email/dailyDigest.ts'), 'utf8')
    const analytics = readFileSync(join(process.cwd(), 'components/Analytics.tsx'), 'utf8')
    expect(hook).toContain("trackEvent('human_signal'")
    expect(digest).toContain("'human_signal'")
    expect(analytics).toContain('useHumanSignal()')
  })
})
