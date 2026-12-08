import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homeCounts, homeLearn } from './homeContent'

describe('homepage content', () => {
  it('finds the Learn it section, with a figure and a choice question', () => {
    const learn = homeLearn()
    expect(learn).not.toBeNull()
    expect(learn!.options.length).toBeGreaterThan(1)
    expect(learn!.prompt.length).toBeGreaterThan(0)
  })

  it('counts lessons and briefings', () => {
    const c = homeCounts()
    expect(c.lessons).toBeGreaterThan(0)
    expect(c.briefings).toBeGreaterThan(0)
  })

  it('keeps the lesson registry out of the homepage panel component', () => {
    const src = readFileSync(join(process.cwd(), 'components', 'home', 'LearnPractiseNext.tsx'), 'utf8')
    expect(src).not.toMatch(/from ['"][./]*\/data\/investigations/)
    expect(src).not.toMatch(/from ['"][./]*\/lib\/skills\/investigation['"]/)
    // The track card imports the registry, so it must arrive as its own chunk.
    expect(src).not.toMatch(/^import NextStop/m)
    expect(src).toMatch(/dynamic\(\(\) => import\(['"]\.\.\/track\/NextStop['"]\)/)
  })
})
