import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  type AttendanceStatus,
  type EventAccess,
  type EventCategory,
  type EventRoster,
  NO_EVENT_ACCESS,
  sortCategories,
} from '@/lib/utils/events'

export type EventRow = {
  id: string
  group_id: string
  term_id: string | null
  title: string
  description: string | null
  starts_at: string
  ends_at: string | null
  location: string | null
  kind: string
  category_id: string | null
  /** Attendance is taken at it (migration 20261221000014). */
  takes_attendance?: boolean | null
  created_by: string
  created_at: string
  updated_at: string
}

export type CategoryRow = {
  id: string
  name: string
  color: string | null
  icon: string | null
}

export type EventWithCategory = EventRow & {
  event_categories: CategoryRow | null
}

export async function getEventsForGroupDal(
  supabase: DbClient,
  groupId: string,
  kind?: string,
  termId?: string
): Promise<EventRow[]> {
  let query = supabase
    .from('events')
    .select('*')
    .eq('group_id', groupId)
    .order('starts_at', { ascending: false })

  if (kind) query = query.eq('kind', kind)
  if (termId) query = query.eq('term_id', termId)

  const { data } = await query
  return (data ?? []) as EventRow[]
}

export async function getEventsWithCategoriesDal(
  supabase: DbClient,
  groupId: string,
  termId?: string
): Promise<EventWithCategory[]> {
  let query = supabase
    .from('events')
    .select('*, event_categories(id, name, color, icon)')
    .eq('group_id', groupId)
    .order('starts_at', { ascending: true })

  if (termId) query = query.eq('term_id', termId)

  const { data } = await query
  return (data ?? []) as EventWithCategory[]
}

export async function getCategoriesForGroupDal(
  supabase: DbClient,
  groupId: string
): Promise<CategoryRow[]> {
  const { data } = await supabase
    .from('event_categories')
    .select('id, name, color, icon')
    .eq('group_id', groupId)
    .order('name')
  return (data ?? []) as CategoryRow[]
}

export async function getEventByIdDal(
  supabase: DbClient,
  eventId: string
): Promise<EventRow | null> {
  const { data } = await supabase.from('events').select('*').eq('id', eventId).maybeSingle()
  return data as EventRow | null
}

export async function createEventDal(
  supabase: DbClient,
  groupId: string,
  createdBy: string,
  input: {
    title: string
    description?: string | null
    starts_at: string
    ends_at?: string | null
    location?: string | null
    kind: string
    term_id?: string | null
    category_id?: string | null
  }
): Promise<string> {
  const { data, error } = await supabase
    .from('events')
    .insert({
      group_id: groupId,
      created_by: createdBy,
      title: input.title,
      description: input.description ?? null,
      starts_at: input.starts_at,
      ends_at: input.ends_at ?? null,
      location: input.location ?? null,
      kind: input.kind,
      term_id: input.term_id ?? null,
      category_id: input.category_id ?? null,
    })
    .select('id')
    .single()
  if (error) throw new Error(`Failed to create event: ${error.message}`)
  return data.id
}

export async function updateEventDal(
  supabase: DbClient,
  eventId: string,
  updates: {
    title?: string
    description?: string | null
    starts_at?: string
    ends_at?: string | null
    location?: string | null
    category_id?: string | null
  }
): Promise<MutationResult<void>> {
  const { error } = await supabase
    .from('events')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', eventId)
  if (error) return { success: false, error: error.message }
  return { success: true }
}

export async function deleteEventDal(
  supabase: DbClient,
  eventId: string
): Promise<MutationResult<void>> {
  const { error } = await supabase.from('events').delete().eq('id', eventId)
  if (error) return { success: false, error: error.message }
  return { success: true }
}

// --- Event categories and attendance (Phase 20.8a) ---
// Migration 20261221000014 is not in the generated types yet.
// TODO: drop `untyped` once types.ts is regenerated.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

const CATEGORY_COLUMNS =
  'id, name, color, slug, is_preset, takes_attendance, run_by_position_id, archived_at, display_order'

/** Every category of the group, archived ones included. */
export async function getEventCategoriesDal(
  supabase: DbClient,
  groupId: string
): Promise<EventCategory[]> {
  const { data } = await untyped(supabase)
    .from('event_categories')
    .select(CATEGORY_COLUMNS)
    .eq('group_id', groupId)
  return sortCategories((data ?? []) as EventCategory[])
}

export async function getEventCategoryDal(
  supabase: DbClient,
  categoryId: string
): Promise<(EventCategory & { group_id: string | null }) | null> {
  const { data } = await untyped(supabase)
    .from('event_categories')
    .select(`${CATEGORY_COLUMNS}, group_id`)
    .eq('id', categoryId)
    .maybeSingle()
  return data as (EventCategory & { group_id: string | null }) | null
}

function categoryError(message: string): UserFacingError {
  return new UserFacingError(
    message.includes('row-level security')
      ? 'Only group admins can change event categories'
      : message
  )
}

export async function createEventCategoryDal(
  supabase: DbClient,
  groupId: string,
  input: {
    name: string
    color?: string | null
    takes_attendance: boolean
    run_by_position_id: string | null
  }
): Promise<void> {
  const { error } = await untyped(supabase)
    .from('event_categories')
    .insert({ group_id: groupId, ...input })
  if (error) throw categoryError(error.message)
}

/** Compare-and-set on the group: an id from another group changes nothing. */
export async function updateEventCategoryDal(
  supabase: DbClient,
  groupId: string,
  id: string,
  updates: {
    name?: string
    color?: string | null
    takes_attendance?: boolean
    run_by_position_id?: string | null
    archived_at?: string | null
  }
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('event_categories')
    .update(updates)
    .eq('id', id)
    .eq('group_id', groupId)
    .select('id')
  if (error) throw categoryError(error.message)
  if (!data?.length) throw new UserFacingError('That category is no longer there. Refresh to see.')
}

export async function getEventAccessDal(supabase: DbClient, groupId: string): Promise<EventAccess> {
  const { data } = await untyped(supabase).rpc('get_my_event_access', { p_group_id: groupId })
  return (data as EventAccess | null) ?? NO_EVENT_ACCESS
}

/** One event with its category and whether attendance is taken. */
export async function getEventDetailDal(
  supabase: DbClient,
  eventId: string
): Promise<EventWithCategory | null> {
  const { data } = await untyped(supabase)
    .from('events')
    .select('*, event_categories(id, name, color, icon)')
    .eq('id', eventId)
    .maybeSingle()
  return data as EventWithCategory | null
}

export async function createGroupEventDal(
  supabase: DbClient,
  groupId: string,
  createdBy: string,
  input: {
    title: string
    description: string | null
    location: string | null
    starts_at: string
    ends_at: string | null
    kind: string
    term_id: string | null
    category_id: string
    takes_attendance: boolean
  }
): Promise<string> {
  const { data, error } = await untyped(supabase)
    .from('events')
    .insert({ group_id: groupId, created_by: createdBy, ...input })
    .select('id')
    .single()
  if (error || !data) {
    throw new UserFacingError(
      error?.message.includes('row-level security')
        ? 'You can only create events in a category you run'
        : (error?.message ?? 'The event was not created')
    )
  }
  return (data as { id: string }).id
}

/** Compare-and-set on the group; RLS decides who may (0 rows = refused). */
export async function updateGroupEventDal(
  supabase: DbClient,
  groupId: string,
  eventId: string,
  updates: {
    title: string
    description: string | null
    location: string | null
    starts_at: string
    ends_at: string | null
    kind: string
    category_id: string
    takes_attendance: boolean
  }
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('events')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', eventId)
    .eq('group_id', groupId)
    .select('id')
  if (error) {
    throw new UserFacingError(
      error.message.includes('row-level security')
        ? 'You can only move an event to a category you run'
        : error.message
    )
  }
  if (!data?.length) throw new UserFacingError('You do not run this event')
}

export async function deleteGroupEventDal(
  supabase: DbClient,
  groupId: string,
  eventId: string
): Promise<void> {
  const { data, error } = await supabase
    .from('events')
    .delete()
    .eq('id', eventId)
    .eq('group_id', groupId)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  if (!data?.length) throw new UserFacingError('You do not run this event')
}

/** The viewer's own attendance, by event id. */
export async function getMyAttendanceDal(
  supabase: DbClient,
  personId: string,
  eventIds: string[]
): Promise<Record<string, AttendanceStatus>> {
  if (eventIds.length === 0) return {}
  const { data } = await untyped(supabase)
    .from('event_attendance')
    .select('event_id, status')
    .eq('person_id', personId)
    .in('event_id', eventIds)
  return Object.fromEntries(
    ((data ?? []) as { event_id: string; status: AttendanceStatus }[]).map((r) => [
      r.event_id,
      r.status,
    ])
  )
}

/** Everyone and how they are marked; null when the viewer does not run the event. */
export async function getEventRosterDal(
  supabase: DbClient,
  eventId: string
): Promise<EventRoster | null> {
  const { data } = await untyped(supabase).rpc('get_event_roster', { p_event_id: eventId })
  return (data as EventRoster | null) ?? null
}

export async function setEventAttendanceDal(
  supabase: DbClient,
  eventId: string,
  personIds: string[],
  status: 'present' | 'excused' | 'absent',
  note: string | null
): Promise<void> {
  const { error } = await untyped(supabase).rpc('set_event_attendance', {
    p_event_id: eventId,
    p_person_ids: personIds,
    p_status: status,
    p_note: note,
  })
  if (error) throw new UserFacingError(error.message)
}

export async function startEventCheckinDal(supabase: DbClient, eventId: string): Promise<string> {
  const { data, error } = await untyped(supabase).rpc('start_event_checkin', {
    p_event_id: eventId,
  })
  if (error || !data) throw new UserFacingError(error?.message ?? 'Check-in was not opened')
  return data as string
}

export async function stopEventCheckinDal(supabase: DbClient, eventId: string): Promise<void> {
  const { error } = await untyped(supabase).rpc('stop_event_checkin', { p_event_id: eventId })
  if (error) throw new UserFacingError(error.message)
}

export async function checkInToEventDal(
  supabase: DbClient,
  eventId: string,
  code: string
): Promise<void> {
  const { error } = await untyped(supabase).rpc('check_in_to_event', {
    p_event_id: eventId,
    p_code: code,
  })
  if (error) throw new UserFacingError(error.message)
}

/** The term a date falls in, else the group's active term, else none. */
export async function getTermForDateDal(
  supabase: DbClient,
  groupId: string,
  iso: string
): Promise<string | null> {
  const { data } = await supabase
    .from('terms')
    .select('id, starts_on, ends_on, status')
    .eq('group_id', groupId)
  const terms = data ?? []
  const day = iso.slice(0, 10)
  const within = terms.find(
    (t) => t.starts_on && t.ends_on && t.starts_on <= day && day <= t.ends_on
  )
  return within?.id ?? terms.find((t) => t.status === 'active')?.id ?? null
}

/** Marks a present member as arrived late or as having left, or takes the mark off. */
export async function setAttendanceTimeDal(
  supabase: DbClient,
  eventId: string,
  personId: string,
  what: 'late' | 'left',
  on: boolean
): Promise<void> {
  const { error } = await untyped(supabase).rpc('set_attendance_time', {
    p_event_id: eventId,
    p_person_id: personId,
    p_what: what,
    p_on: on,
  })
  if (error) throw new UserFacingError(error.message)
}
