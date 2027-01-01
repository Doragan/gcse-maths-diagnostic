'use client'

import { useEffect } from 'react'
import { analyticsOptedOut, HUMAN_SIGNAL_KEY, trackEvent } from '../analytics'
import { createHumanSignal, HUMAN_INPUT_EVENTS } from './humanSignal'
import { looksAutomated, viewportClass } from './leaveTracker'

/**
 * Sends `human_signal` once per browser-tab session, on the first trusted click,
 * key press, touch or wheel anywhere on the site. Mount it once, in the root
 * Analytics component. See humanSignal.ts for why.
 *
 * Carries only a phone/tablet/desktop class, an automated-browser hint and the
 * seconds since this page loaded. It never reads what was clicked or typed.
 */
export function useHumanSignal(): void {
  useEffect(() => {
    const store = {
      alreadySent: () => { try { return sessionStorage.getItem(HUMAN_SIGNAL_KEY) === '1' } catch { return false } },
      markSent: () => { try { sessionStorage.setItem(HUMAN_SIGNAL_KEY, '1') } catch { /* private mode: the in-memory flag still stops repeats */ } },
    }
    const signal = createHumanSignal(store)
    const loadedAt = Date.now()
    const automated = looksAutomated({ webdriver: navigator.webdriver, userAgent: navigator.userAgent })

    const onInput = (e: Event) => {
      if (analyticsOptedOut() || !signal.input(e.isTrusted)) return
      stop()
      trackEvent('human_signal', {
        input: e.type,
        after_s: Math.round((Date.now() - loadedAt) / 1000),
        viewport: viewportClass(window.innerWidth),
        automated,
      })
    }
    const stop = () => {
      for (const t of HUMAN_INPUT_EVENTS) window.removeEventListener(t, onInput, { capture: true })
    }
    for (const t of HUMAN_INPUT_EVENTS) window.addEventListener(t, onInput, { passive: true, capture: true })
    return stop
  }, [])
}
