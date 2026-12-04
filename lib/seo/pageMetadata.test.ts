import { describe, it, expect } from 'vitest'
import {
  plainText, describe as describeText, withTail, buildPageMetadata, briefingMetadata,
  investigationMetadata, skillsIndexMetadata, aboutMetadata, forTeachersMetadata,
  DESCRIPTION_MAX,
} from './pageMetadata'
import { briefedSkillIds } from '../../data/skillBriefings'
import { investigations } from '../../data/investigations'
import { skillIdToSlug } from '../skills/slug'

/** Next's Metadata allows a string, a template object or absolute object; these helpers only emit strings or { absolute }. */
function titleOf(m: { title?: unknown }): string {
  const t = m.title
  if (typeof t === 'string') return t
  if (t && typeof t === 'object' && 'absolute' in t) return String((t as { absolute: string }).absolute)
  throw new Error('no title')
}

describe('plainText', () => {
  it('writes the prose markup out plainly', () => {
    expect(plainText('a *bold* move')).toBe('a bold move')
    expect(plainText('find {P/100} of it')).toBe('find P/100 of it')
    expect(plainText('27^{⅔} is 9')).toBe('27^⅔ is 9')
    expect(plainText('  two   spaces\n here ')).toBe('two spaces here')
  })
})

describe('describe', () => {
  it('keeps whole sentences while they fit', () => {
    expect(describeText('One. Two. Three.', 9)).toBe('One. Two.')
    expect(describeText('One. Two. Three.', 100)).toBe('One. Two. Three.')
  })

  it('always keeps the first sentence, cutting at a word with an ellipsis if it alone is too long', () => {
    const long = 'word '.repeat(60).trim() + '.'
    const out = describeText(long, 50)
    expect(out.length).toBeLessThanOrEqual(50)
    expect(out.endsWith('…')).toBe(true)
    expect(out).not.toMatch(/wor…$/) // not sliced mid-word
  })

  it('returns an empty string for empty input', () => {
    expect(describeText('')).toBe('')
  })
})

describe('withTail', () => {
  it('adds the first tail that fits and skips ones that do not', () => {
    expect(withTail('Short.', ['A very long tail that will not fit at all.', 'Fits.'], 20)).toBe('Short. Fits.')
  })
  it('returns just the base when no tail fits', () => {
    expect(withTail('Short.', ['Far too long to fit here.'], 12)).toBe('Short.')
  })
})

describe('buildPageMetadata', () => {
  it('writes the brand suffix into every title, because the root template reaches neither the previews nor a nested layout', () => {
    const m = buildPageMetadata({ title: 'T', description: 'D' })
    expect(m.title).toEqual({ absolute: 'T — Mathsense' })
    expect(m.openGraph?.title).toBe('T — Mathsense')
    expect(m.twitter?.title).toBe('T — Mathsense')
    expect(m.openGraph?.description).toBe('D')
  })
  it('names the share image again, since nested openGraph/twitter drop the root file-based one', () => {
    const m = buildPageMetadata({ title: 'T', description: 'D' })
    expect(JSON.stringify(m.openGraph?.images)).toContain('/opengraph-image')
    expect(JSON.stringify(m.twitter?.images)).toContain('/opengraph-image')
  })
  it('only sets a canonical when asked', () => {
    expect(buildPageMetadata({ title: 'T', description: 'D' }).alternates).toBeUndefined()
    expect(buildPageMetadata({ title: 'T', description: 'D', canonical: '/x' }).alternates?.canonical).toBe('/x')
  })
})

describe('briefingMetadata (every real briefing)', () => {
  const ids = briefedSkillIds()

  it('walks the registry at all', () => {
    expect(ids.length).toBeGreaterThan(10)
  })

  it('gives each briefing its own title and a description that fits a search result', () => {
    const titles = new Set<string>()
    const descriptions = new Set<string>()
    for (const id of ids) {
      const m = briefingMetadata(skillIdToSlug(id))
      const title = titleOf(m)
      expect(title, id).toMatch(/: GCSE maths exam briefing — Mathsense$/)
      expect(m.description, id).toBeTruthy()
      expect(m.description!.length, id).toBeLessThanOrEqual(DESCRIPTION_MAX)
      expect(m.description, id).not.toMatch(/[*{}^]/)
      expect(m.alternates?.canonical, id).toBe(`/skill/${skillIdToSlug(id)}`)
      expect(m.openGraph?.title, id).toBe(title)
      titles.add(title)
      descriptions.add(m.description!)
    }
    // The whole point: no two pages share a title or a description any more.
    expect(titles.size).toBe(ids.length)
    expect(descriptions.size).toBe(ids.length)
  })

  it('does not index a slug that is not a page, and does not follow-block it', () => {
    expect(briefingMetadata('not-a-skill')).toEqual({ robots: { index: false, follow: true } })
  })
})

describe('investigationMetadata (every real investigation)', () => {
  const list = Object.values(investigations)

  it('walks the registry at all', () => {
    expect(list.length).toBeGreaterThanOrEqual(7)
  })

  it('gives each investigation a title and description of its own, free of prose markup', () => {
    const descriptions = new Set<string>()
    for (const inv of list) {
      const m = investigationMetadata(skillIdToSlug(inv.skillId))
      expect(titleOf(m), inv.skillId).toBe(`${inv.title}: interactive investigation — Mathsense`)
      expect(m.description, inv.skillId).toBeTruthy()
      expect(m.description!.length, inv.skillId).toBeLessThanOrEqual(DESCRIPTION_MAX)
      expect(m.description, inv.skillId).not.toMatch(/[*{}]|\^\{/)
      expect(m.alternates?.canonical, inv.skillId).toBe(`/skill/${skillIdToSlug(inv.skillId)}/investigate`)
      descriptions.add(m.description!)
    }
    expect(descriptions.size).toBe(list.length)
  })

  it('does not index a skill that has no investigation', () => {
    expect(investigationMetadata('not-a-skill')).toEqual({ robots: { index: false, follow: true } })
  })

  it('does not confuse an investigation with its skill briefing', () => {
    const inv = list[0]
    const slug = skillIdToSlug(inv.skillId)
    expect(titleOf(investigationMetadata(slug))).not.toBe(titleOf(briefingMetadata(slug)))
  })
})

describe('static route metadata', () => {
  it('states the briefing count from the registry', () => {
    const n = briefedSkillIds().length
    expect(skillsIndexMetadata().description).toContain(`${n} have an exam briefing`)
  })

  it('gives each static page a distinct title and description', () => {
    const all = [skillsIndexMetadata(), aboutMetadata(), forTeachersMetadata()]
    expect(new Set(all.map(titleOf)).size).toBe(3)
    expect(new Set(all.map(m => m.description)).size).toBe(3)
    for (const m of all) expect(m.description!.length).toBeLessThanOrEqual(DESCRIPTION_MAX)
  })
})
