import { describe, expect, it } from 'vitest'
import { type FeedEvent, feedEventToIcs, feedUrl, subscribeLinks } from './calendar-feed'

const event = (over: Partial<FeedEvent> = {}): FeedEvent => ({
  id: 'e1',
  title: 'Chapter meeting',
  description: 'Bring your dues.',
  starts_at: '2026-09-08T23:00:00Z',
  ends_at: '2026-09-09T00:30:00Z',
  location: 'Chapter room',
  updated_at: '2026-09-01T12:00:00Z',
  category: 'Chapter meeting',
  group_name: 'Chapter',
  group_slug: 'chapter',
  is_primary: true,
  org_name: 'Epsilon Theta',
  org_code: 'sn-mit',
  ...over,
})

describe('feedEventToIcs', () => {
  it('carries what, when and where, and a link back', () => {
    const ics = feedEventToIcs(event(), 'https://chapterportal.app/')
    expect(ics).toMatchObject({
      uid: 'event-e1@chapterportal.app',
      summary: 'Chapter meeting',
      dtstart: '2026-09-08T23:00:00Z',
      dtend: '2026-09-09T00:30:00Z',
      timed: true,
      location: 'Chapter room',
      url: 'https://chapterportal.app/sn-mit/chapter/events/e1',
    })
    expect(ics.description).toBe(
      'Epsilon Theta\n\nBring your dues.\n\nDetails in Chapter Portal: https://chapterportal.app/sn-mit/chapter/events/e1'
    )
  })
  it('names the category and the group when they add something', () => {
    const ics = feedEventToIcs(
      event({
        title: 'Fall retreat',
        category: 'Social',
        is_primary: false,
        group_name: 'Housing Corporation',
        description: null,
      }),
      'https://x.test'
    )
    expect(ics.description?.split('\n')[0]).toBe('Social · Epsilon Theta · Housing Corporation')
  })
  it('gives an event without an end one hour', () => {
    expect(feedEventToIcs(event({ ends_at: null }), 'https://x.test').dtend).toBe(
      '2026-09-09T00:00:00.000Z'
    )
    expect(feedEventToIcs(event({ ends_at: '2026-09-08T22:00:00Z' }), 'https://x.test').dtend).toBe(
      '2026-09-09T00:00:00.000Z'
    )
  })
})

describe('subscribeLinks', () => {
  it('makes the Apple and Google links from the feed address', () => {
    const url = feedUrl('https://chapterportal.app/', 'abc')
    expect(url).toBe('https://chapterportal.app/api/calendar/abc')
    expect(subscribeLinks(url)).toEqual({
      webcal: 'webcal://chapterportal.app/api/calendar/abc',
      google:
        'https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Fchapterportal.app%2Fapi%2Fcalendar%2Fabc',
    })
  })
})
