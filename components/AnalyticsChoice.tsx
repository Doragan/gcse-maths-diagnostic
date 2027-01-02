'use client'

import { useState, useSyncExternalStore } from 'react'
import { analyticsOptedOut, setAnalyticsOptOut } from '../lib/analytics'
import { colors, font } from '../lib/styles'

const CHANGED = 'mathsense:analytics-choice'

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGED, onChange)
    window.removeEventListener('storage', onChange)
  }
}

/** The switch that turns usage statistics off in this browser. */
export default function AnalyticsChoice() {
  const optedOut = useSyncExternalStore(subscribe, analyticsOptedOut, () => false)
  const [failed, setFailed] = useState(false)

  function change(allow: boolean) {
    setFailed(!setAnalyticsOptOut(!allow))
    window.dispatchEvent(new Event(CHANGED))
  }

  return (
    <div style={{ margin: '4px 0 12px' }}>
      <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: font.base, color: colors.textPrimary, cursor: 'pointer' }}>
        <input type="checkbox" checked={!optedOut} onChange={e => change(e.target.checked)} />
        Allow usage statistics in this browser
      </label>
      <p role="status" style={{ fontSize: font.sm, color: failed ? colors.dangerText : colors.textSecondary, margin: '4px 0 0' }}>
        {failed
          ? 'Your browser did not let us save this choice. Please check that it allows site data.'
          : optedOut
            ? 'Usage statistics are off in this browser.'
            : 'Untick to turn usage statistics off.'}
      </p>
    </div>
  )
}
