import { Fragment, type ReactNode } from 'react'
import type { Stage } from '../../data/investigations/types'
import { investigatePath } from '../../lib/skills/slug'
import { prose } from './prose'

/**
 * A stage's ask with its links (data/investigations/types, `Stage.links`):
 * each phrase opens the other lesson in a new tab, so a student who goes back
 * to look keeps their place in this one. The rest goes through `prose` as
 * before.
 */
export function withLinks(text: string, links: Stage['links']): ReactNode {
  if (!links?.length) return prose(text)
  const out: ReactNode[] = []
  let rest = text
  links.forEach((l, k) => {
    const at = rest.indexOf(l.text)
    if (at < 0) return
    out.push(<Fragment key={`p${k}`}>{prose(rest.slice(0, at))}</Fragment>)
    out.push(
      <a key={`a${k}`} href={investigatePath(l.skillId)} target="_blank" rel="noopener">
        {l.text}
      </a>,
    )
    rest = rest.slice(at + l.text.length)
  })
  out.push(<Fragment key="end">{prose(rest)}</Fragment>)
  return out
}
