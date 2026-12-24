import { useEffect, useState } from 'react'
import type { RenderedGrid } from '../../lib/questions/gridDraw'

/**
 * A figure with its animations taken out, leaving it in its finished state —
 * for a student who has asked their device for less motion. The finished state
 * is the elements' own attributes; the animations only lead up to it.
 */
export function still(grid: RenderedGrid): RenderedGrid {
  return {
    ...grid,
    background: grid.background.replace(/<animate\b[^>]*\/>/g, ''),
    // Labels fade in through their own field, drawn at render, not in the
    // background markup above, so they are stilled here too.
    labels: grid.labels?.map(l => ({ ...l, appear: undefined })),
  }
}

/**
 * A student who has asked their device for less motion gets each figure in
 * its finished state, without the bar growing or shrinking into place.
 */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduce(q.matches)
    sync()
    q.addEventListener('change', sync)
    return () => q.removeEventListener('change', sync)
  }, [])
  return reduce
}
