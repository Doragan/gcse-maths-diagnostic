/**
 * Student subscription plans — display data shared by the student upgrade page
 * (app/student/upgrade) and the public parent-pay page (app/pay/[token]).
 * Client-safe: no secrets, no price IDs. The Stripe price-id mapping lives
 * server-side in lib/stripePlans.ts.
 */

export type Plan = 'monthly' | 'annual' | 'exam'

export type PlanDef = {
  id: Plan
  label: string
  price: string
  period: string
  badge: string | null
  description: string
  /**
   * An everyday object the price can be measured against, shown as a quiet aside
   * under the plan. Kept separate from `description` because it is a size cue,
   * not a term of the plan — the description says what you get, this says how
   * little it is.
   *
   * Must stay true at the price shown. A new
   * scientific calculator is the yardstick — a Casio fx-83 is ~£13, the fx-991
   * more — which makes the £11.99 annual plan the tightest case, true by about
   * a pound. Re-check this line before raising any price it is attached to; the
   * annual plan is the one that breaks first.
   */
  comparison?: string
}

export const PLANS: PlanDef[] = [
  {
    id: 'monthly',
    label: 'Monthly',
    price: '£1.49',
    period: 'per month',
    badge: null,
    description: 'Renews monthly. Cancel any time.',
  },
  {
    id: 'annual',
    label: 'Annual',
    price: '£11.99',
    period: 'per year',
    badge: 'Best value',
    description: 'Renews yearly — cancel any time. Saves £5.89 vs monthly.',
    comparison: 'Less than a new scientific calculator.',
  },
  {
    id: 'exam',
    label: 'Exam Season 2027',
    price: '£9.99',
    period: 'until 31 July 2027',
    badge: null,
    description: 'One payment covering now through the summer 2027 exams — no renewal.',
    comparison: 'Less than a new scientific calculator.',
  },
]

export const FEATURES = [
  'Full progress trends — accuracy and activity over time, kept through your 2027 exams',
  'One-tap "weak spots" sessions built from the skills you keep missing',
  'No daily limit on new skills, and drill whole topics on demand',
  'Smart practice that automatically targets your weakest skills first',
]

/**
 * Turns the `?want=` on /student/upgrade into the sentence the student needs
 * to see first.
 *
 * Every locked feature that routes to the upgrade page should say which
 * feature it was. Landing on a generic pricing page with no acknowledgement
 * reads as a dead end: the student asked for one specific thing and got a
 * sales pitch.
 *
 * Unknown or absent values return null so the banner is skipped — a bad or
 * hand-edited link degrades to the plain pricing page rather than asserting
 * something wrong.
 */
export function wantedFeatureLabel(
  want: string | null | undefined,
  skillName: string | null | undefined,
): string | null {
  switch (want) {
    case 'skill':
      return skillName
        ? `You wanted to drill ${skillName.toLowerCase()} on its own.`
        : 'You wanted to drill one skill on its own.'
    case 'pace':
      return 'You wanted to start more new skills today than the free three.'
    case 'topic':
      return 'You wanted to drill a whole topic.'
    case 'weakspots':
      return 'You wanted a session built from your weak spots.'
    case 'exam':
      return 'You wanted another mini-exam this month.'
    default:
      return null
  }
}
