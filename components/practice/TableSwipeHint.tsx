'use client'

import { useEffect, useRef, useState } from 'react'
import { colors, font } from '../../lib/styles'

/**
 * Put straight after an element holding question HTML. Says the table can be
 * swiped when one is wider than the screen: phones hide the scrollbar, and an
 * answer box in the last column is easy to miss.
 */
export default function TableSwipeHint() {
  const ref = useRef<HTMLParagraphElement>(null)
  const [wide, setWide] = useState(false)

  useEffect(() => {
    const content = ref.current?.previousElementSibling
    if (!content) return
    const measure = () => setWide([...content.querySelectorAll('table')].some(t =>
      [t, t.parentElement!].some(el => el !== content && el.scrollWidth > el.clientWidth + 4)))
    // Reports once on observe, then whenever the question or the screen changes size.
    const observer = new ResizeObserver(measure)
    observer.observe(content)
    return () => observer.disconnect()
  }, [])

  return (
    <p ref={ref} hidden={!wide} style={{ fontSize: font.sm, color: colors.textSecondary, margin: '8px 0 0' }}>
      Swipe the table sideways to see all of it →
    </p>
  )
}
