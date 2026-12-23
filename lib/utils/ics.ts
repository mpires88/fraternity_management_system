export type IcsEvent = {
  uid: string
  summary: string
  dtstart: string
  dtend?: string
  description?: string
  url?: string
  /** a time of day in `dtstart`/`dtend` (written in UTC); otherwise an all-day entry */
  timed?: boolean
  location?: string
  /** when the entry last changed, so calendars pick up edits */
  lastModified?: string
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

function formatDate(iso: string): string {
  return iso
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
    .slice(0, 8)
}

/** 2026-07-15T23:30:00.000Z → 20260715T233000Z */
function formatDateTime(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

/** Lines longer than 75 bytes are folded, as the format requires. */
function fold(line: string): string {
  const bytes = new TextEncoder()
  if (bytes.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const width = bytes.encode(char).length
    // Continuation lines start with a space, which counts toward their 75.
    if (size + width > (parts.length === 0 ? 75 : 74)) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += char
    size += width
  }
  parts.push(current)
  return parts.join('\r\n ')
}

export function buildIcs(calName: string, events: IcsEvent[], now: Date = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ChapterPlatform//Requirements//EN',
    `X-WR-CALNAME:${escapeIcs(calName)}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]

  for (const e of events) {
    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${e.uid}`)
    lines.push(`DTSTAMP:${formatDateTime(e.lastModified ?? now.toISOString())}`)
    if (e.timed) {
      lines.push(`DTSTART:${formatDateTime(e.dtstart)}`)
      if (e.dtend) lines.push(`DTEND:${formatDateTime(e.dtend)}`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${formatDate(e.dtstart)}`)
      if (e.dtend) {
        lines.push(`DTEND;VALUE=DATE:${formatDate(e.dtend)}`)
      }
    }
    if (e.lastModified) lines.push(`LAST-MODIFIED:${formatDateTime(e.lastModified)}`)
    lines.push(`SUMMARY:${escapeIcs(e.summary)}`)
    if (e.description) {
      lines.push(`DESCRIPTION:${escapeIcs(e.description)}`)
    }
    if (e.location) {
      lines.push(`LOCATION:${escapeIcs(e.location)}`)
    }
    if (e.url) {
      lines.push(`URL:${e.url}`)
    }
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n')
}
