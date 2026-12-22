import type { IcsEvent } from './ics'

/**
 * The personal calendar link (Phase 23): turning the app's events into
 * calendar entries, and the links that subscribe Google and Apple Calendar
 * to it. Pure: no database access.
 */

/** One event as `get_calendar_feed` gives it. */
export type FeedEvent = {
  id: string
  title: string
  description: string | null
  starts_at: string
  ends_at: string | null
  location: string | null
  updated_at: string | null
  category: string | null
  group_name: string
  group_slug: string
  is_primary: boolean
  org_name: string
  org_code: string
}

/** An event with no end is shown as lasting this long. */
const DEFAULT_MINUTES = 60

/**
 * What, when and where, with a link back. Deliberately nothing more: a
 * calendar entry is copied to other devices and services, so the agenda,
 * minutes and attendance stay in the app.
 */
export function feedEventToIcs(e: FeedEvent, appUrl: string): IcsEvent {
  const url = `${appUrl.replace(/\/$/, '')}/${e.org_code}/${e.group_slug}/events/${e.id}`
  const whose = e.is_primary ? e.org_name : `${e.org_name} · ${e.group_name}`
  const about = [e.category && e.category !== e.title ? e.category : null, whose]
    .filter(Boolean)
    .join(' · ')
  const start = new Date(e.starts_at)
  const end =
    e.ends_at && new Date(e.ends_at) > start
      ? e.ends_at
      : new Date(start.getTime() + DEFAULT_MINUTES * 60_000).toISOString()
  return {
    uid: `event-${e.id}@chapterportal.app`,
    summary: e.title,
    dtstart: e.starts_at,
    dtend: end,
    timed: true,
    location: e.location?.trim() || undefined,
    description: [about, e.description?.trim() || null, `Details in Chapter Portal: ${url}`]
      .filter(Boolean)
      .join('\n\n'),
    url,
    lastModified: e.updated_at ?? undefined,
  }
}

/** The address of a person's feed. */
export function feedUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, '')}/api/calendar/${token}`
}

/**
 * How each calendar subscribes: Apple (and Outlook on a computer) open a
 * `webcal:` address; Google takes the same address on its own page.
 */
export function subscribeLinks(url: string): { webcal: string; google: string } {
  const webcal = url.replace(/^https?:/, 'webcal:')
  return {
    webcal,
    google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
  }
}
