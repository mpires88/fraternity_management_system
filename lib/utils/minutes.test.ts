import { describe, expect, it } from 'vitest'
import {
  inTheRoom,
  type MinutesSection,
  meetingTimesProblem,
  minutesReaders,
  minutesStage,
  minutesToSave,
  publishDeadline,
  quorum,
  quorumShare,
  rollCallLine,
  sectionHasContent,
  timedNames,
} from './minutes'

const section = (over: Partial<MinutesSection> = {}): MinutesSection => ({
  id: 's',
  title: 'New business',
  kind: 'general',
  is_closed: false,
  hidden: false,
  notes: null,
  released_note: null,
  items: [],
  ...over,
})

describe('minutesStage', () => {
  const at = '2026-03-10T23:00:00Z'
  it('follows the meeting', () => {
    expect(minutesStage({ status: null, called_to_order_at: null, adjourned_at: null })).toBe(
      'none'
    )
    expect(minutesStage({ status: 'draft', called_to_order_at: null, adjourned_at: null })).toBe(
      'handed_over'
    )
    expect(minutesStage({ status: 'draft', called_to_order_at: at, adjourned_at: null })).toBe(
      'in_progress'
    )
    expect(minutesStage({ status: 'draft', called_to_order_at: at, adjourned_at: at })).toBe(
      'ended'
    )
    expect(minutesStage({ status: 'published', called_to_order_at: at, adjourned_at: at })).toBe(
      'published'
    )
  })
})

describe('quorum', () => {
  it('needs the share of the members, rounded up', () => {
    expect(quorum(21, 41, 0.5)).toEqual({ present: 21, members: 41, needed: 21, met: true })
    expect(quorum(20, 41, 0.5).met).toBe(false)
    expect(quorum(20, 40, 0.5)).toMatchObject({ needed: 20, met: true })
    expect(quorum(27, 40, 0.667)).toMatchObject({ needed: 27, met: true })
    expect(quorum(2, 3, 2 / 3)).toMatchObject({ needed: 2, met: true })
  })
  it('is never met by an empty group and never needs nobody', () => {
    expect(quorum(0, 0, 0.5)).toMatchObject({ needed: 1, met: false })
    expect(quorum(1, 1, 0.5)).toMatchObject({ needed: 1, met: true })
  })
  it('reads the share from the settings, defaulting to one half', () => {
    expect(quorumShare(null)).toBe(0.5)
    expect(quorumShare({ 'governance.quorum': { value: 0.6, source: 'group' } } as never)).toBe(0.6)
    expect(quorumShare({ 'governance.quorum': { value: 4, source: 'group' } } as never)).toBe(0.5)
  })
})

describe('rollCallLine', () => {
  it('counts the absent as the rest', () => {
    expect(rollCallLine(32, 3, 41)).toBe('32 of 41 present · 3 excused · 6 absent')
    expect(rollCallLine(5, 0, 4)).toBe('5 of 4 present · 0 excused · 0 absent')
  })
})

describe('publishDeadline', () => {
  it('counts days from the adjournment', () => {
    expect(publishDeadline('2026-03-10T23:00:00Z', 3)?.toISOString()).toBe(
      '2026-03-13T23:00:00.000Z'
    )
  })
  it('is null with no deadline or before the meeting ends', () => {
    expect(publishDeadline('2026-03-10T23:00:00Z', 0)).toBeNull()
    expect(publishDeadline(null, 3)).toBeNull()
  })
})

describe('minutesReaders', () => {
  const base = {
    keeps_minutes: true,
    status: 'draft' as const,
    called_to_order_at: null,
    adjourned_at: null,
    published_at: null,
    can_write: true,
    can_assign: false,
    can_read: true,
  }
  it('defaults to the whole group', () => {
    expect(minutesReaders(base, 'Epsilon Theta Chapter')).toBe('everyone in Epsilon Theta Chapter')
  })
  it('names a narrower audience', () => {
    expect(
      minutesReaders(
        { ...base, audience: { audience: 'present', status_ids: [], subgroup_id: null } },
        'X'
      )
    ).toBe('those who were present')
  })
})

describe('minutesToSave and sectionHasContent', () => {
  it('drops blank text and keeps a released note only on a closed section', () => {
    const out = minutesToSave([
      section({
        notes: '  ',
        released_note: 'x',
        items: [{ id: 'i', title: 'T', note: null, kind: 'topic', outcome: ' ' }],
      }),
      section({
        id: 'c',
        is_closed: true,
        notes: 'Held.',
        released_note: 'Two candidates approved.',
      }),
    ])
    expect(out[0]).toEqual({
      id: 's',
      notes: null,
      released_note: null,
      items: [{ id: 'i', outcome: null }],
    })
    expect(out[1]).toMatchObject({ notes: 'Held.', released_note: 'Two candidates approved.' })
  })
  it('leaves out a closed section the writer cannot read', () => {
    const out = minutesToSave([
      section(),
      section({ id: 'c', is_closed: true, hidden: true, notes: null }),
    ])
    expect(out.map((s) => s.id)).toEqual(['s'])
  })
  it('sees content in notes or outcomes', () => {
    expect(sectionHasContent(section())).toBe(false)
    expect(sectionHasContent(section({ notes: 'x' }))).toBe(true)
    expect(
      sectionHasContent(
        section({ items: [{ id: 'i', title: 'T', note: null, kind: 'topic', outcome: 'done' }] })
      )
    ).toBe(true)
  })
})

describe('meetingTimesProblem', () => {
  const now = new Date('2026-03-10T23:00:00Z')
  it('accepts a start, and a later end', () => {
    expect(meetingTimesProblem('2026-03-10T22:00:00Z', null, now)).toBeNull()
    expect(meetingTimesProblem('2026-03-10T22:00:00Z', '2026-03-10T22:50:00Z', now)).toBeNull()
  })
  it('refuses the future, an end before the start, and nonsense', () => {
    expect(meetingTimesProblem('2026-03-11T22:00:00Z', null, now)).toMatch(/future/)
    expect(meetingTimesProblem('2026-03-10T22:00:00Z', '2026-03-10T21:00:00Z', now)).toMatch(
      /after it starts/
    )
    expect(meetingTimesProblem('x', null, now)).toMatch(/started/)
  })
})

describe('inTheRoom and timedNames', () => {
  it('takes those who left off the count', () => {
    expect(
      inTheRoom({
        attendance: { members: 5, present: ['a', 'b', 'c'], excused: [] },
        arrivals: { roll_call_at: null, late: [], left: [{ name: 'a', at: 'x' }] },
      })
    ).toBe(2)
    expect(inTheRoom({})).toBe(0)
  })
  it('lists names with their times', () => {
    expect(
      timedNames(
        [
          { name: 'Al', at: '1' },
          { name: 'Bo', at: '2' },
        ],
        (t) => `${t} PM`
      )
    ).toBe('Al (1 PM), Bo (2 PM)')
  })
})
