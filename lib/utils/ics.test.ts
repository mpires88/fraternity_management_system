import { describe, expect, it } from 'vitest'
import { buildIcs, type IcsEvent } from './ics'

describe('buildIcs', () => {
  it('produces valid VCALENDAR wrapper', () => {
    const ics = buildIcs('Test Cal', [])
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('END:VCALENDAR')
    expect(ics).toContain('VERSION:2.0')
    expect(ics).toContain('X-WR-CALNAME:Test Cal')
  })

  it('renders a single all-day event', () => {
    const events: IcsEvent[] = [
      {
        uid: 'test-1@chapter',
        summary: 'Community Service',
        dtstart: '2026-07-15',
      },
    ]
    const ics = buildIcs('Obligations', events)
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('UID:test-1@chapter')
    expect(ics).toContain('DTSTART;VALUE=DATE:20260715')
    expect(ics).toContain('SUMMARY:Community Service')
    expect(ics).toContain('END:VEVENT')
  })

  it('escapes special characters in summary and description', () => {
    const events: IcsEvent[] = [
      {
        uid: 'test-2@chapter',
        summary: 'Meeting; with, special\\chars',
        dtstart: '2026-08-01',
        description: 'Line 1\nLine 2',
      },
    ]
    const ics = buildIcs('Cal', events)
    expect(ics).toContain('SUMMARY:Meeting\\; with\\, special\\\\chars')
    expect(ics).toContain('DESCRIPTION:Line 1\\nLine 2')
  })

  it('includes dtend and url when provided', () => {
    const events: IcsEvent[] = [
      {
        uid: 'test-3@chapter',
        summary: 'Dues',
        dtstart: '2026-07-01',
        dtend: '2026-07-02',
        url: 'https://app.example.com/requirements',
      },
    ]
    const ics = buildIcs('Cal', events)
    expect(ics).toContain('DTEND;VALUE=DATE:20260702')
    expect(ics).toContain('URL:https://app.example.com/requirements')
  })

  it('handles multiple events', () => {
    const events: IcsEvent[] = [
      { uid: 'a@chapter', summary: 'First', dtstart: '2026-07-01' },
      { uid: 'b@chapter', summary: 'Second', dtstart: '2026-07-02' },
    ]
    const ics = buildIcs('Cal', events)
    const veventCount = (ics.match(/BEGIN:VEVENT/g) || []).length
    expect(veventCount).toBe(2)
  })

  it('uses CRLF line endings', () => {
    const ics = buildIcs('Cal', [])
    expect(ics).toContain('\r\n')
    expect(ics).not.toMatch(/[^\r]\n/)
  })

  it('writes a timed event in UTC with its place', () => {
    const ics = buildIcs('Cal', [
      {
        uid: 'e@chapter',
        summary: 'Chapter meeting',
        dtstart: '2026-09-08T19:00:00-04:00',
        dtend: '2026-09-09T00:30:00+00:00',
        timed: true,
        location: 'Chapter room; 2nd floor',
        lastModified: '2026-09-01T12:00:00Z',
      },
    ])
    expect(ics).toContain('DTSTART:20260908T230000Z')
    expect(ics).toContain('DTEND:20260909T003000Z')
    expect(ics).toContain('LOCATION:Chapter room\\; 2nd floor')
    expect(ics).toContain('DTSTAMP:20260901T120000Z')
    expect(ics).toContain('LAST-MODIFIED:20260901T120000Z')
  })

  it('stamps every entry', () => {
    const ics = buildIcs(
      'Cal',
      [{ uid: 'a@chapter', summary: 'Dues', dtstart: '2026-07-01' }],
      new Date('2026-06-01T08:00:00Z')
    )
    expect(ics).toContain('DTSTAMP:20260601T080000Z')
  })

  it('folds long lines to 75 bytes', () => {
    const ics = buildIcs('Cal', [
      { uid: 'a@chapter', summary: 'Dues', dtstart: '2026-07-01', description: 'é'.repeat(200) },
    ])
    const encoder = new TextEncoder()
    for (const line of ics.split('\r\n'))
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    expect(ics.replace(/\r\n /g, '')).toContain(`DESCRIPTION:${'é'.repeat(200)}`)
  })
})
