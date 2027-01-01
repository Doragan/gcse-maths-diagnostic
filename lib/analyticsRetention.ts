/**
 * How long usage statistics and class invitations are kept: six months.
 *
 * 180 days, not 183, so that no run of months makes it longer than promised.
 * Invitations expire after the same 180 days (20260915_class_invitations.sql).
 * The deleting is done by app/api/cron/analytics-retention.
 */
export const ANALYTICS_RETENTION_DAYS = 180

/** Rows created before this moment are due for deletion. */
export function analyticsCutoff(nowMs: number): string {
  return new Date(nowMs - ANALYTICS_RETENTION_DAYS * 86_400_000).toISOString()
}
