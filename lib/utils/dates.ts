/**
 * Calendar-date helpers. `toISOString().slice(0, 10)` is the UTC date, which
 * is already "tomorrow" for a US user in the evening — never use it for a
 * date a person will read (CLAUDE.md recurring finding #6).
 */

/**
 * Last-resort zone: the platform default for a chapter's `general.time_zone`
 * setting, and the zone for server work with no chapter in hand. Override with
 * APP_TIME_ZONE.
 */
export const DEFAULT_TIME_ZONE = process.env.APP_TIME_ZONE || 'America/New_York'

/** YYYY-MM-DD in the browser's own time zone. Client components only. */
export function todayLocal(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA')
}

// ── Time zones (Phase 19) ────────────────────────────────────────────────────
// A chapter has a time zone (setting `general.time_zone`); so may each person.
// Officers ENTER wall-clock times in chapter time; everything is STORED as an
// absolute instant; each viewer READS it in their own zone. `<input type="date">`
// and `type="datetime-local"` give zone-less strings — never send those to the
// server (Postgres would read them as UTC: 7:00 PM became 2:00 PM in EST).
// Pure Intl, no library; DST-correct.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const DATE_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/

const pad = (n: number) => String(n).padStart(2, '0')

const partsFormatters = new Map<string, Intl.DateTimeFormat>()
function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    partsFormatters.set(timeZone, f)
  }
  return f
}

type WallClock = { y: number; mo: number; d: number; h: number; mi: number; s: number }

/** The wall clock in `timeZone` at instant `ms`. */
function wallClockAt(ms: number, timeZone: string): WallClock {
  const out: Record<string, number> = {}
  for (const p of partsFormatter(timeZone).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value)
  }
  return { y: out.year, mo: out.month, d: out.day, h: out.hour, mi: out.minute, s: out.second }
}

/** Offset of `timeZone` from UTC at instant `ms`, in ms (EST = -5h). */
export function zoneOffsetMs(ms: number, timeZone: string): number {
  const w = wallClockAt(ms, timeZone)
  const asUtc = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s)
  return asUtc - (ms - (((ms % 1000) + 1000) % 1000))
}

/**
 * The instant at which `timeZone`'s wall clock reads the given time. Same rule
 * as JS Date / Temporal "compatible": a time skipped by spring-forward moves
 * forward by the gap (2:30 → 3:30); a repeated fall-back time takes the earlier
 * instant.
 */
function wallClockToMs(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  s: number,
  msPart: number,
  timeZone: string
): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s, msPart)
  const HALF_DAY = 12 * 3600_000 // DST changes are never closer together than this
  const before = zoneOffsetMs(guess - HALF_DAY, timeZone)
  const after = zoneOffsetMs(guess + HALF_DAY, timeZone)
  const valid = [guess - before, guess - after].filter(
    (t) => zoneOffsetMs(t, timeZone) === guess - t
  )
  if (valid.length) return Math.min(...valid)
  return guess - before // in the spring-forward gap
}

/** True if `tz` is an IANA zone this runtime knows (e.g. "America/New_York"). */
export function isValidTimeZone(tz: string): boolean {
  if (!tz) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** The device's zone. Client components only (on the server it's the server's). */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** A `datetime-local` value (YYYY-MM-DDTHH:mm) as wall time in `timeZone` → ISO instant. */
export function zonedDateTimeToIso(value: string, timeZone: string): string {
  const m = DATE_TIME_RE.exec(value)
  if (!m) throw new Error(`Not a local date-time: ${value}`)
  const [, y, mo, d, h, mi, s] = m
  return new Date(wallClockToMs(+y, +mo, +d, +h, +mi, s ? +s : 0, 0, timeZone)).toISOString()
}

/** ISO instant → `datetime-local` value in `timeZone` (to prefill an edit form). */
export function isoToZonedDateTime(iso: string, timeZone: string): string {
  const w = wallClockAt(new Date(iso).getTime(), timeZone)
  return `${w.y}-${pad(w.mo)}-${pad(w.d)}T${pad(w.h)}:${pad(w.mi)}`
}

function parseDay(day: string): [number, number, number] {
  const m = DATE_RE.exec(day)
  if (!m) throw new Error(`Not a date: ${day}`)
  return [+m[1], +m[2], +m[3]]
}

/** A `date` value (YYYY-MM-DD) → ISO instant of 00:00 that day in `timeZone`. */
export function zonedDayStartIso(day: string, timeZone: string): string {
  const [y, mo, d] = parseDay(day)
  return new Date(wallClockToMs(y, mo, d, 0, 0, 0, 0, timeZone)).toISOString()
}

/**
 * A `date` value → ISO instant of 23:59:59.999 that day in `timeZone`. Use for
 * deadlines: "due Dec 17" means by the end of Dec 17 chapter time.
 */
export function zonedDayEndIso(day: string, timeZone: string): string {
  const [y, mo, d] = parseDay(day)
  return new Date(wallClockToMs(y, mo, d, 23, 59, 59, 999, timeZone)).toISOString()
}

/** ISO instant → `date` value (YYYY-MM-DD) in `timeZone`. */
export function isoToZonedDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone })
}

/** Format an instant in `timeZone` (en-US). */
export function formatInZone(
  iso: string,
  timeZone: string,
  options: Intl.DateTimeFormatOptions
): string {
  return new Date(iso).toLocaleString('en-US', { ...options, timeZone })
}

/** Short generic label for a zone, e.g. "ET", "PT" (falls back to "GMT+9"). */
export function zoneShortLabel(timeZone: string, at: Date = new Date()): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortGeneric' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')
  return part?.value ?? timeZone
}

/** Long generic label for a zone, e.g. "Eastern Time". */
export function zoneLongLabel(timeZone: string, at: Date = new Date()): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longGeneric' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')
  return part?.value ?? timeZone
}

/** Do two zones show the same wall clock at this instant? (Detroit = New York.) */
export function sameWallClock(iso: string, a: string, b: string): boolean {
  const ms = new Date(iso).getTime()
  return a === b || zoneOffsetMs(ms, a) === zoneOffsetMs(ms, b)
}

export type DualTime = {
  /** In the viewer's zone, e.g. "Dec 17, 4:00 PM". */
  viewer: string
  /** In chapter time with its label, e.g. "Dec 17, 7:00 PM ET" — null when the
   * viewer's clock already matches the chapter's. */
  chapter: string | null
}

/**
 * The viewer's time plus chapter time when they differ (user decision
 * 2026-12-16): render as `{viewer} your time ({chapter})`.
 */
export function formatDual(
  iso: string,
  viewerZone: string,
  chapterZone: string,
  options: Intl.DateTimeFormatOptions
): DualTime {
  const viewer = formatInZone(iso, viewerZone, options)
  if (sameWallClock(iso, viewerZone, chapterZone)) return { viewer, chapter: null }
  const label = zoneShortLabel(chapterZone, new Date(iso))
  return { viewer, chapter: `${formatInZone(iso, chapterZone, options)} ${label}` }
}

const DAY_OPTIONS = { month: 'short', day: 'numeric' } as const
const CLOCK_OPTIONS = { hour: 'numeric', minute: '2-digit' } as const

/** " your time (7:00 PM ET)" — the chapter date is repeated only when it differs. */
function chapterSuffix(
  iso: string,
  viewerZone: string,
  chapterZone: string,
  dateOptions: Intl.DateTimeFormatOptions
): string {
  const sameDay = isoToZonedDate(iso, viewerZone) === isoToZonedDate(iso, chapterZone)
  const chapter = formatInZone(
    iso,
    chapterZone,
    sameDay ? CLOCK_OPTIONS : { ...dateOptions, ...CLOCK_OPTIONS }
  )
  return ` your time (${chapter} ${zoneShortLabel(chapterZone, new Date(iso))})`
}

/**
 * A timed instant for a reader: "Dec 17, 7:00 PM" on the chapter's clock,
 * "Dec 17, 4:00 PM your time (7:00 PM ET)" off it.
 */
export function dualTimeText(
  iso: string,
  viewerZone: string,
  chapterZone: string,
  dateOptions: Intl.DateTimeFormatOptions = DAY_OPTIONS
): string {
  const viewer = formatInZone(iso, viewerZone, { ...dateOptions, ...CLOCK_OPTIONS })
  if (sameWallClock(iso, viewerZone, chapterZone)) return viewer
  return viewer + chapterSuffix(iso, viewerZone, chapterZone, dateOptions)
}

/**
 * The chapter-clock half of an event's time, for a reader off that clock:
 * " your time (7:00 PM – 9:00 PM ET)", with the chapter's weekday in front
 * when the event starts on a different day there ("Thu 1:00 AM – 3:00 AM
 * ET"). Empty on the chapter's clock, so it can be appended unconditionally.
 */
export function chapterTimeRangeSuffix(
  startIso: string,
  endIso: string | null,
  viewerZone: string,
  chapterZone: string
): string {
  if (sameWallClock(startIso, viewerZone, chapterZone)) return ''
  const sameDay =
    dateInTimeZone(new Date(startIso), viewerZone) ===
    dateInTimeZone(new Date(startIso), chapterZone)
  const day = sameDay ? '' : `${formatInZone(startIso, chapterZone, { weekday: 'short' })} `
  const start = formatInZone(startIso, chapterZone, CLOCK_OPTIONS)
  const end = endIso ? ` – ${formatInZone(endIso, chapterZone, CLOCK_OPTIONS)}` : ''
  return ` your time (${day}${start}${end} ${zoneShortLabel(chapterZone, new Date(startIso))})`
}

/**
 * A date-only deadline (stored as the end of that chapter day): just "Dec 17"
 * on the chapter's clock, "Dec 17, 8:59 PM your time (11:59 PM ET)" off it.
 */
export function dualDeadlineText(
  iso: string,
  viewerZone: string,
  chapterZone: string,
  dateOptions: Intl.DateTimeFormatOptions = DAY_OPTIONS
): string {
  if (sameWallClock(iso, viewerZone, chapterZone)) {
    return formatInZone(iso, chapterZone, dateOptions)
  }
  return dualTimeText(iso, viewerZone, chapterZone, dateOptions)
}

/** A calendar date (YYYY-MM-DD) plus `days` — no time-zone drift. */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** "Dec 17" for a bare calendar date — never parse one with `new Date(day)`. */
export function formatDay(
  isoDate: string,
  options: Intl.DateTimeFormatOptions = DAY_OPTIONS
): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  })
}

/** YYYY-MM-DD in a named time zone. Use on the server. */
export function dateInTimeZone(date: Date = new Date(), timeZone = DEFAULT_TIME_ZONE): string {
  return date.toLocaleDateString('en-CA', { timeZone })
}
