import { describe, expect, it } from 'vitest'
import {
  attendanceCounts,
  canRunCategory,
  checkinOpen,
  creatableCategories,
  kindForCategory,
  myAttendanceLine,
  NO_EVENT_ACCESS,
  normalizeCheckinCode,
  type RosterMember,
  rosterLine,
  sortCategories,
} from './events'

const runner = { ...NO_EVENT_ACCESS, run_category_ids: ['c1'] }
const admin = { ...NO_EVENT_ACCESS, is_admin: true }

describe('canRunCategory', () => {
  it('lets an admin run anything, with or without a category', () => {
    expect(canRunCategory(admin, null)).toBe(true)
    expect(canRunCategory(admin, 'c9')).toBe(true)
  })
  it('lets an officer run only their own categories', () => {
    expect(canRunCategory(runner, 'c1')).toBe(true)
    expect(canRunCategory(runner, 'c2')).toBe(false)
    expect(canRunCategory(runner, null)).toBe(false)
  })
})

describe('creatableCategories', () => {
  const cats = [
    { id: 'c1', archived_at: null },
    { id: 'c2', archived_at: null },
    { id: 'c3', archived_at: '2026-01-01' },
  ]
  it('leaves out archived ones and ones the viewer does not run', () => {
    expect(creatableCategories(admin, cats).map((c) => c.id)).toEqual(['c1', 'c2'])
    expect(creatableCategories(runner, cats).map((c) => c.id)).toEqual(['c1'])
    expect(creatableCategories(NO_EVENT_ACCESS, cats)).toEqual([])
  })
})

describe('kindForCategory', () => {
  it('maps the built-in categories', () => {
    expect(kindForCategory('chapter_meeting')).toBe('meeting')
    expect(kindForCategory('philanthropy')).toBe('service')
    expect(kindForCategory('ritual')).toBe('other')
    expect(kindForCategory(null)).toBe('other')
  })
})

describe('checkinOpen', () => {
  const start = '2027-02-01T19:00:00Z'
  const end = '2027-02-01T20:00:00Z'
  it('opens 15 minutes early and closes at the end', () => {
    expect(checkinOpen(start, end, new Date('2027-02-01T18:44:00Z'))).toBe(false)
    expect(checkinOpen(start, end, new Date('2027-02-01T18:45:00Z'))).toBe(true)
    expect(checkinOpen(start, end, new Date('2027-02-01T20:00:00Z'))).toBe(true)
    expect(checkinOpen(start, end, new Date('2027-02-01T20:00:01Z'))).toBe(false)
  })
  it('lasts three hours when no end is set', () => {
    expect(checkinOpen(start, null, new Date('2027-02-01T21:59:00Z'))).toBe(true)
    expect(checkinOpen(start, null, new Date('2027-02-01T22:01:00Z'))).toBe(false)
  })
})

describe('attendance', () => {
  const m = (over: Partial<RosterMember>): RosterMember => ({
    person_id: 'p',
    name: 'Sam',
    status: null,
    method: null,
    note: null,
    marked_by_name: null,
    ...over,
  })
  it('counts present, excused and unmarked', () => {
    expect(
      attendanceCounts([m({ status: 'present' }), m({ status: 'excused' }), m({}), m({})])
    ).toEqual({ present: 1, excused: 1, unmarked: 2 })
  })
  it('says how each member was marked', () => {
    expect(rosterLine(m({}))).toBe('Not marked')
    expect(rosterLine(m({ status: 'present', method: 'code' }))).toBe('Checked in with the code')
    expect(rosterLine(m({ status: 'present', method: 'officer', marked_by_name: 'Dana' }))).toBe(
      'Marked present by Dana'
    )
    expect(rosterLine(m({ status: 'excused', note: 'Exam', marked_by_name: 'Dana' }))).toBe(
      'Excused by Dana: Exam'
    )
  })
  it('tells a member where they stand', () => {
    const now = new Date('2027-02-02T00:00:00Z')
    expect(myAttendanceLine('present', '2027-02-01T19:00:00Z', now)).toBe('You were marked present')
    expect(myAttendanceLine(null, '2027-02-01T19:00:00Z', now)).toBe(
      'You have not been marked present'
    )
    expect(myAttendanceLine(null, '2027-02-03T19:00:00Z', now)).toBe(
      'Attendance is taken at this event'
    )
  })
})

describe('normalizeCheckinCode', () => {
  it('drops spaces and upper-cases', () => {
    expect(normalizeCheckinCode(' ab c2 3d ')).toBe('ABC23D')
  })
})

describe('sortCategories', () => {
  it('orders by position, then name', () => {
    expect(
      sortCategories([
        { display_order: 100, name: 'Retreat' },
        { display_order: 10, name: 'Chapter meeting' },
        { display_order: 100, name: 'Alumni weekend' },
      ]).map((c) => c.name)
    ).toEqual(['Chapter meeting', 'Alumni weekend', 'Retreat'])
  })
})
