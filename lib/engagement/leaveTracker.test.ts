import { describe, it, expect } from 'vitest'
import { createLeaveTracker, looksAutomated, scrollPercent, viewportClass } from './leaveTracker'

/** A clock the test moves by hand, in seconds. */
function clock() {
  let t = 1_000_000
  return { now: () => t, advance: (s: number) => { t += s * 1000 } }
}

describe('createLeaveTracker', () => {
  it('sums only the time the tab was visible', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, true)
    c.advance(10); tr.hide()
    expect(tr.take()?.visible_s).toBe(10)
    c.advance(500)            // hidden: must not count
    tr.show(); c.advance(5); tr.hide()
    expect(tr.take()?.visible_s).toBe(15)
  })

  it('counts leaves and keeps the running totals across returns', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, true)
    c.advance(3); tr.hide(); expect(tr.take()?.leaves).toBe(1)
    tr.show(); c.advance(4); tr.hide(); expect(tr.take()).toMatchObject({ leaves: 2, visible_s: 7 })
  })

  it('turns visibilitychange followed by pagehide into ONE event', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, true)
    c.advance(8)
    tr.hide(); const first = tr.take()
    tr.hide(); const second = tr.take()   // pagehide arriving after the tab was already hidden
    expect(first).not.toBeNull()
    expect(second).toBeNull()
  })

  it('sends nothing if the tab never became visible', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, false)
    tr.hide()
    expect(tr.take()).toBeNull()
  })

  it('starts counting when the tab becomes visible, not when the page was created', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, false)
    c.advance(60)             // opened in a background tab
    tr.show(); c.advance(2); tr.hide()
    expect(tr.take()?.visible_s).toBe(2)
  })

  it('records the deepest scroll, which never goes back up', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, true)
    tr.scrolled(30); tr.scrolled(80); tr.scrolled(10)
    tr.hide()
    expect(tr.take()?.max_scroll).toBe(80)
  })

  it('records interaction as a flag, and scrolling alone is not interaction', () => {
    const c = clock()
    const a = createLeaveTracker(c.now, true); a.scrolled(100); a.hide()
    expect(a.take()?.interacted).toBe(false)
    const b = createLeaveTracker(c.now, true); b.interacted(); b.hide()
    expect(b.take()?.interacted).toBe(true)
  })

  it('caps the visible time at an hour so a forgotten tab does not skew a mean', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, true)
    c.advance(86_400); tr.hide()
    expect(tr.take()?.visible_s).toBe(3600)
  })

  it('never reports a negative time if the clock steps back', () => {
    const c = clock(); const tr = createLeaveTracker(c.now, true)
    c.advance(-30); tr.hide()
    expect(tr.take()?.visible_s).toBe(0)
  })
})

describe('viewportClass', () => {
  it('buckets by width and never exposes the width itself', () => {
    expect(viewportClass(375)).toBe('phone')
    expect(viewportClass(639)).toBe('phone')
    expect(viewportClass(640)).toBe('tablet')
    expect(viewportClass(1023)).toBe('tablet')
    expect(viewportClass(1024)).toBe('desktop')
  })
})

describe('looksAutomated', () => {
  it('flags a driven browser and the usual crawler and preview user agents', () => {
    expect(looksAutomated({ webdriver: true, userAgent: 'Mozilla/5.0' })).toBe(true)
    for (const ua of [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 HeadlessChrome/120.0',
      'facebookexternalhit/1.1',
      'Slackbot-LinkExpanding 1.0',
      'Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/120 Safari/537 Chrome-Lighthouse',
      'Twitterbot/1.0',
      'Mozilla/5.0 (compatible; SomeLinkPreview/1.0)',
    ]) expect(looksAutomated({ userAgent: ua }), ua).toBe(true)
  })

  it('does not flag ordinary browsers', () => {
    for (const ua of [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
      'Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0',
    ]) expect(looksAutomated({ userAgent: ua, webdriver: false }), ua).toBe(false)
    expect(looksAutomated({})).toBe(false)
  })
})

describe('scrollPercent', () => {
  it('reads a page that fits the screen as fully seen', () => {
    expect(scrollPercent(0, 800, 700)).toBe(100)
    expect(scrollPercent(0, 800, 800)).toBe(100)
  })
  it('floors to a multiple of 10 and clamps to 0..100', () => {
    expect(scrollPercent(0, 800, 3200)).toBe(20)       // 25% of the page is on screen
    expect(scrollPercent(1600, 800, 3200)).toBe(70)    // 75%
    expect(scrollPercent(2400, 800, 3200)).toBe(100)
    expect(scrollPercent(5000, 800, 3200)).toBe(100)   // rubber-band overscroll
    expect(scrollPercent(-50, 800, 3200)).toBe(20)
  })
})
