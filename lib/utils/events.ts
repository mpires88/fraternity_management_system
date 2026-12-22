/**
 * Event categories and attendance (Phase 20.8a). Pure: the database
 * enforces all of it (migration 20261221000014).
 */

export type EventAccess = {
  is_admin: boolean
  is_presiding: boolean
  /** Categories whose events the viewer runs through an office they hold. */
  run_category_ids: string[]
}

export const NO_EVENT_ACCESS: EventAccess = {
  is_admin: false,
  is_presiding: false,
  run_category_ids: [],
}

export type EventCategory = {
  id: string
  name: string
  color: string | null
  slug: string | null
  is_preset: boolean
  takes_attendance: boolean
  run_by_position_id: string | null
  archived_at: string | null
  display_order: number
}

/** May the viewer create, edit and take attendance at events in this category. */
export function canRunCategory(access: EventAccess, categoryId: string | null): boolean {
  if (access.is_admin) return true
  return categoryId !== null && access.run_category_ids.includes(categoryId)
}

/** The categories the viewer can put a new event in. */
export function creatableCategories<T extends { id: string; archived_at: string | null }>(
  access: EventAccess,
  categories: T[]
): T[] {
  return categories.filter((c) => c.archived_at === null && canRunCategory(access, c.id))
}

/** What `events.kind` an event in a built-in category is stored with. */
export function kindForCategory(slug: string | null): string {
  switch (slug) {
    case 'chapter_meeting':
    case 'exec_board_meeting':
    case 'committee_meeting':
      return 'meeting'
    case 'community_service':
    case 'philanthropy':
      return 'service'
    case 'social':
      return 'social'
    case 'recruitment':
      return 'recruitment'
    default:
      return 'other'
  }
}

const CHECKIN_EARLY_MS = 15 * 60 * 1000
const DEFAULT_LENGTH_MS = 3 * 60 * 60 * 1000

/**
 * Members check themselves in from 15 minutes before the start to the end
 * (three hours after the start when no end is set).
 */
export function checkinOpen(startsAt: string, endsAt: string | null, now: Date): boolean {
  const start = new Date(startsAt).getTime()
  const end = endsAt ? new Date(endsAt).getTime() : start + DEFAULT_LENGTH_MS
  const t = now.getTime()
  return t >= start - CHECKIN_EARLY_MS && t <= end
}

export type AttendanceStatus = 'present' | 'excused'

export type RosterMember = {
  person_id: string
  name: string
  status: AttendanceStatus | null
  method: 'officer' | 'code' | null
  note: string | null
  marked_by_name: string | null
  /** marked present after the roll call was taken */
  arrived_late_at?: string | null
  /** left before the meeting ended */
  left_at?: string | null
}

export type EventRoster = {
  /** The check-in code, when check-in has been opened. */
  code: string | null
  checkin_open: boolean
  can_excuse: boolean
  /** a meeting whose minutes are a started draft: late and left can be marked */
  meeting_started?: boolean
  roll_call_at?: string | null
  members: RosterMember[]
}

export function attendanceCounts(members: Pick<RosterMember, 'status'>[]): {
  present: number
  excused: number
  unmarked: number
} {
  let present = 0
  let excused = 0
  for (const m of members) {
    if (m.status === 'present') present++
    else if (m.status === 'excused') excused++
  }
  return { present, excused, unmarked: members.length - present - excused }
}

/** How one member's row reads on the officer's list. */
export function rosterLine(m: RosterMember): string {
  if (m.status === 'present') {
    return m.method === 'code'
      ? 'Checked in with the code'
      : m.marked_by_name
        ? `Marked present by ${m.marked_by_name}`
        : 'Marked present'
  }
  if (m.status === 'excused') {
    const by = m.marked_by_name ? ` by ${m.marked_by_name}` : ''
    return m.note ? `Excused${by}: ${m.note}` : `Excused${by}`
  }
  return 'Not marked'
}

/** What a member reads about their own attendance at one event. */
export function myAttendanceLine(
  status: AttendanceStatus | null,
  startsAt: string,
  now: Date
): string {
  if (status === 'present') return 'You were marked present'
  if (status === 'excused') return 'Your absence is excused'
  return new Date(startsAt).getTime() > now.getTime()
    ? 'Attendance is taken at this event'
    : 'You have not been marked present'
}

/** Check-in codes as people type them: spaces dropped, upper case. */
export function normalizeCheckinCode(input: string): string {
  return input.replace(/\s/g, '').toUpperCase()
}

/** Categories in the order the settings card and pickers show them. */
export function sortCategories<T extends { display_order: number; name: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
}
