/**
 * Where ops mail for the founder goes: the daily digest, the teacher sign-up
 * alert and the duplicate-subscription alert.
 *
 * Set FOUNDER_ALERT_EMAIL in the environment. This repository is public, so a
 * personal address must never be written here. Without it, mail goes where the
 * question reports already go, then to the site's published address, so a
 * missing setting redirects an alert rather than losing it.
 *
 * Read per call, so it works however early the module is loaded.
 */
export const founderAddress = (): string =>
  process.env.FOUNDER_ALERT_EMAIL || process.env.REPORT_NOTIFY_EMAIL || 'hello@mathsense.net'
