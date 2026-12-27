import { after } from 'next/server'
import { sendFailureAlert } from '../../../lib/errorAlert'
import { parsePageFailure } from '../../../lib/pageFailure'
import { severalLoadFailures } from '../../../lib/rateLimit'

/**
 * A browser showed an error page (app/error.tsx, app/global-error.tsx).
 *
 * A crash is our fault, so one is enough for an email. A failed load may only be
 * a visitor's connection, so it takes two tabs within an hour. Open to anyone:
 * browser alerts have their own small daily maximum, so posting here cannot use
 * up the server's.
 */
const MAX_BODY = 1000

export async function POST(req: Request) {
  const done = () => new Response(null, { status: 204 })
  if (process.env.VERCEL_ENV !== 'production') return done()
  try {
    if (Number(req.headers.get('content-length')) > MAX_BODY) return done()
    const body = await req.text()
    if (body.length > MAX_BODY) return done()
    const failure = parsePageFailure(JSON.parse(body))
    if (!failure) return done()

    after(async () => {
      if (failure.kind === 'load' && !(await severalLoadFailures())) return
      await sendFailureAlert({
        source: 'browser',
        what: failure.kind === 'crash' ? `${failure.page} crashed` : 'pages could not load their data',
        detail: failure.kind === 'load' ? `Two visits within an hour, the latest on ${failure.page}` : undefined,
      })
    })
  } catch {
    // Malformed: nothing to report.
  }
  return done()
}
