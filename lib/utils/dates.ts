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

// ── Form inputs ↔ timestamptz ────────────────────────────────────────────────
// `<input type="date">` and `type="datetime-local"` give zone-less strings. Sent
// as-is, the database reads them as UTC (7:00 PM became 2:00 PM in EST; "due
// Dec 17" showed as Dec 16). Convert in the browser, where the user's zone is
// known. Parsing by parts avoids `new Date('YYYY-MM-DD')`, which is UTC.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const DATE_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/

const pad = (n: number) => String(n).padStart(2, '0')

/** A `datetime-local` value (YYYY-MM-DDTHH:mm) read in the browser's zone → ISO instant. */
export function localDateTimeToIso(value: string): string {
  const m = DATE_TIME_RE.exec(value)
  if (!m) throw new Error(`Not a local date-time: ${value}`)
  const [, y, mo, d, h, mi, s] = m
  return new Date(+y, +mo - 1, +d, +h, +mi, s ? +s : 0).toISOString()
}

/** ISO instant → `datetime-local` value in the browser's zone (for prefilling an edit form). */
export function isoToLocalDateTime(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** A `date` value (YYYY-MM-DD) → ISO instant of that day's local START (00:00). */
export function localDayStartIso(day: string): string {
  const m = DATE_RE.exec(day)
  if (!m) throw new Error(`Not a date: ${day}`)
  return new Date(+m[1], +m[2] - 1, +m[3]).toISOString()
}

/**
 * A `date` value → ISO instant of that day's local END (23:59:59.999). Use for
 * deadlines: "due Dec 17" means by the end of Dec 17, not overdue at midnight.
 */
export function localDayEndIso(day: string): string {
  const m = DATE_RE.exec(day)
  if (!m) throw new Error(`Not a date: ${day}`)
  return new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59, 999).toISOString()
}

/** ISO instant → `date` value (YYYY-MM-DD) in the browser's zone. */
export function isoToLocalDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA')
}

/** YYYY-MM-DD in a named time zone. Use on the server. */
export function dateInTimeZone(date: Date = new Date(), timeZone = DEFAULT_TIME_ZONE): string {
  return date.toLocaleDateString('en-CA', { timeZone })
}
