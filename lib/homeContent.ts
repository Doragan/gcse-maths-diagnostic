/**
 * Server-side data for the homepage (app/page.tsx), passed to the client page
 * as plain props.
 *
 * Kept OUT of app/Landing.tsx and components/home on purpose: the
 * investigation registry and the briefings carry every lesson's full content,
 * and the landing page is a performance-sensitive client bundle
 * (lib/homeInvestigation.test.ts guards this). Here they run on the server
 * once per regeneration, and only the few values the page shows cross the wire.
 */

import { investigations, getInvestigation } from '../data/investigations'
import { briefedSkillIds } from '../data/skillBriefings'
import { allDraws, resolveAt } from './skills/investigation'
import { HOME_INVESTIGATION_SKILL, HOME_LEARN_SECTION } from './homeInvestigation'
import type { RenderedGrid } from './questions/gridDraw'

export type HomeLearn = {
  title: string
  figure: RenderedGrid
  prompt: string
  options: readonly string[]
}

/** Finished lessons only: one marked under construction is not counted. */
export function homeCounts(): { lessons: number; briefings: number } {
  return {
    lessons: Object.values(investigations).filter(i => !i.underConstruction).length,
    briefings: briefedSkillIds().length,
  }
}

/**
 * The figure and predict question of one section of the home lesson, at its
 * first parameter draw (a fixed draw, so the page is the same every load).
 * Null if that section ever stops having a figure and a choice question.
 */
export function homeLearn(): HomeLearn | null {
  const inv = getInvestigation(HOME_INVESTIGATION_SKILL)
  if (!inv) return null
  const stage = resolveAt(inv, allDraws(inv.parameters)[0]).stages[HOME_LEARN_SECTION]
  if (!stage?.figure || stage.predict?.on.kind !== 'choice') return null
  return { title: stage.title, figure: stage.figure, prompt: stage.predict.prompt, options: stage.predict.on.options }
}
