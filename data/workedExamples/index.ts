import { fractionsOfAmountsWorkedExample } from './fractionsOfAmounts'
import { simplifyingExpressionsWorkedExample } from './simplifyingExpressions'
import { simpleChartsWorkedExample } from './simpleCharts'
import { simplifyingFractionsWorkedExample } from './simplifyingFractions'
import { standardFormWorkedExample } from './standardForm'
import { timeCalculationsWorkedExample } from './timeCalculations'
import type { WorkedExample } from './types'

export type { WorkedExample, WorkedBlock, ResolvedWorkedExample } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Every worked-example stop, by skill (docs/audit/35, §4). The rest of the
// procedure skills in §6 get theirs one at a time; the list is in the doc.
// ─────────────────────────────────────────────────────────────────────────────

export const workedExamples: Readonly<Record<string, WorkedExample>> = {
  [fractionsOfAmountsWorkedExample.skillId]: fractionsOfAmountsWorkedExample,
  [simplifyingExpressionsWorkedExample.skillId]: simplifyingExpressionsWorkedExample,
  [timeCalculationsWorkedExample.skillId]: timeCalculationsWorkedExample,
  [standardFormWorkedExample.skillId]: standardFormWorkedExample,
  [simpleChartsWorkedExample.skillId]: simpleChartsWorkedExample,
  [simplifyingFractionsWorkedExample.skillId]: simplifyingFractionsWorkedExample,
}

export const hasWorkedExample = (skillId: string): boolean => skillId in workedExamples

export const getWorkedExample = (skillId: string): WorkedExample | null => workedExamples[skillId] ?? null
