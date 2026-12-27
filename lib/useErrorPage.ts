'use client'

import { useCallback, useState } from 'react'

/**
 * Send a failed load to the error page (app/error.tsx), whose "Try again"
 * starts the screen afresh.
 *
 *   const fail = useErrorPage()
 *   useEffect(() => { load().catch(fail) }, [fail])
 *
 * Needed because React's error boundaries ignore anything thrown in a promise,
 * which is where every screen here loads its data: the error vanished and the
 * page said "Loading…" for good. Throwing from a state update puts it back
 * where a boundary can see it. The returned function never changes.
 *
 * For loading a SCREEN. A failed button press should say so next to the button,
 * and something optional should fail quietly.
 */
export function useErrorPage(): (error: unknown) => void {
  const [, setState] = useState<null>(null)
  return useCallback((error: unknown) => {
    setState(() => { throw error instanceof Error ? error : new Error(String(error)) })
  }, [])
}
