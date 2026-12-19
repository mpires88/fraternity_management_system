/**
 * Calendar date math and time-grid geometry for the day / week / month event
 * views. Pure — no React, no DB. Dates are the viewer's local time.
 */

/** Anything with a start and an optional end, as ISO strings. */
export type TimedEvent = { starts_at: string; ends_at: string | null }

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const HOUR_PX = 44 // vertical pixels per hour
export const MIN_EVENT_PX = 20 // floor so brief events stay legible/clickable
export const DEFAULT_DURATION_MIN = 60 // assumed length when an event has no end time

/** Midnight of the Sunday that starts the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  s.setDate(s.getDate() - s.getDay())
  return s
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function eventTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

/** Start/end Date of an event, defaulting the end when `ends_at` is missing. */
export function eventBounds(e: TimedEvent): { start: Date; end: Date } {
  const start = new Date(e.starts_at)
  const end = e.ends_at
    ? new Date(e.ends_at)
    : new Date(start.getTime() + DEFAULT_DURATION_MIN * 60000)
  return { start, end }
}

/**
 * The [startHour, endHour] window to render. Starts from the admin-configured
 * window (default 8am–12am) and only widens to include events that fall outside
 * it, so a stray early/late event is never hidden.
 */
export function hourRange(evts: TimedEvent[], bounds: [number, number]): [number, number] {
  let [minH, maxH] = bounds
  for (const e of evts) {
    const { start, end } = eventBounds(e)
    minH = Math.min(minH, start.getHours())
    let endH = end.getHours() + (end.getMinutes() > 0 ? 1 : 0)
    if (end <= start || endH <= start.getHours()) endH = 24 // crosses midnight → clamp
    maxH = Math.max(maxH, endH)
  }
  return [Math.max(0, minH), Math.min(24, Math.max(maxH, minH + 1))]
}

/** Hour-of-day label for gutter lines (0–23). */
export function formatHour(h: number): string {
  const period = h < 12 ? 'AM' : 'PM'
  const hr = h % 12 === 0 ? 12 : h % 12
  return `${hr} ${period}`
}

/** Hour label for the settings picker, where 24 means midnight (12 AM). */
export function hourLabel(h: number): string {
  if (h === 0 || h === 24) return '12 AM'
  if (h === 12) return '12 PM'
  return h < 12 ? `${h} AM` : `${h - 12} PM`
}

export type LaidEvent<T> = { event: T; topPx: number; heightPx: number; lane: number; cols: number }

/**
 * Position a single day's events on the vertical scale: absolute top/height by
 * time, and side-by-side lanes for any that overlap (so nothing is hidden).
 */
export function layoutColumn<T extends TimedEvent>(events: T[], startHour: number): LaidEvent<T>[] {
  const items = events
    .map((e) => {
      const { start, end } = eventBounds(e)
      return { e, s: start.getTime(), en: end.getTime() }
    })
    .sort((a, b) => a.s - b.s || a.en - b.en)

  const out: LaidEvent<T>[] = []
  let cluster: (typeof items)[number][] = []
  let clusterEnd = Number.NEGATIVE_INFINITY

  const flush = () => {
    const laneEnds: number[] = []
    const laneOf = new Map<(typeof cluster)[number], number>()
    for (const it of cluster) {
      let lane = laneEnds.findIndex((t) => t <= it.s)
      if (lane === -1) {
        lane = laneEnds.length
        laneEnds.push(it.en)
      } else {
        laneEnds[lane] = it.en
      }
      laneOf.set(it, lane)
    }
    const cols = laneEnds.length
    for (const it of cluster) {
      const d = new Date(it.e.starts_at)
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), startHour).getTime()
      out.push({
        event: it.e,
        topPx: ((it.s - dayStart) / 3600000) * HOUR_PX,
        heightPx: Math.max(MIN_EVENT_PX, ((it.en - it.s) / 3600000) * HOUR_PX),
        lane: laneOf.get(it) ?? 0,
        cols,
      })
    }
    cluster = []
  }

  for (const it of items) {
    if (cluster.length && it.s >= clusterEnd) flush()
    cluster.push(it)
    clusterEnd = Math.max(clusterEnd, it.en)
  }
  if (cluster.length) flush()
  return out
}

/** Month grid cells: leading blanks, then day numbers, padded to whole weeks. */
export function monthCells(year: number, month: number): Array<number | null> {
  const firstWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: Array<number | null> = []
  for (let i = 0; i < firstWeekday; i++) cells.push(null)
  for (let day = 1; day <= daysInMonth; day++) cells.push(day)
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export type CalView = 'day' | 'week' | 'month'

/** Move the calendar anchor by `delta` steps of the active view. */
export function stepAnchor(d: Date, view: CalView, delta: number): Date {
  if (view === 'month') return new Date(d.getFullYear(), d.getMonth() + delta, 1)
  const step = view === 'week' ? 7 : 1
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta * step)
}
