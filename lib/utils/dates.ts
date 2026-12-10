/**
 * Calendar-date helpers. `toISOString().slice(0, 10)` is the UTC date, which
 * is already "tomorrow" for a US user in the evening — never use it for a
 * date a person will read (CLAUDE.md recurring finding #6).
 */

/**
 * Time zone used where no browser is involved (server actions, cron). There
 * is no per-group time zone setting yet; override with APP_TIME_ZONE.
 */
export const DEFAULT_TIME_ZONE = process.env.APP_TIME_ZONE || 'America/New_York'

/** YYYY-MM-DD in the browser's own time zone. Client components only. */
export function todayLocal(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA')
}

/** YYYY-MM-DD in a named time zone. Use on the server. */
export function dateInTimeZone(date: Date = new Date(), timeZone = DEFAULT_TIME_ZONE): string {
  return date.toLocaleDateString('en-CA', { timeZone })
}
