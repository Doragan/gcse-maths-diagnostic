import type { Instrumentation } from 'next'

// Error alerts, on the live site only. See lib/errorAlert.ts.
const live = () => process.env.NEXT_RUNTIME === 'nodejs' && process.env.VERCEL_ENV === 'production'

export async function register() {
  // VERCEL_ENV is "production" while the live site is being built, too.
  if (!live() || process.env.NEXT_PHASE === 'phase-production-build') return
  const { watchServerErrors } = await import('./lib/errorAlert')
  watchServerErrors()
}

/** A crash nothing caught. The route is the pattern, never the address, which can hold a token. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (!live()) return
  const { redact, sendFailureAlert } = await import('./lib/errorAlert')
  await sendFailureAlert({
    source: 'server',
    what: `Crash in ${context.routePath}`,
    detail: redact(error instanceof Error ? error.message : String(error)),
  })
}
