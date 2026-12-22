'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import {
  checkInToEventDal,
  createEventCategoryDal,
  createGroupEventDal,
  deleteGroupEventDal,
  getEventAccessDal,
  getEventByIdDal,
  getEventCategoryDal,
  getTermForDateDal,
  setAttendanceTimeDal,
  setEventAttendanceDal,
  startEventCheckinDal,
  stopEventCheckinDal,
  updateEventCategoryDal,
  updateGroupEventDal,
} from '@/dal/events'
import { getMeetingMinutesDal } from '@/dal/meetings'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { canRunCategory, kindForCategory, normalizeCheckinCode } from '@/lib/utils/events'
import {
  archiveEventCategorySchema,
  attendanceTimeSchema,
  checkInSchema,
  createEventSchema,
  eventIdSchema,
  markAttendanceSchema,
  updateEventSchema,
  upsertEventCategorySchema,
} from '@/lib/validations/events'

const PATHS = { revalidatePaths: ['/events'] }

/** The category, after checking it is this group's, in use, and the caller runs it. */
async function assertRunsCategory(supabase: DbClient, groupId: string, categoryId: string) {
  const [category, access] = await Promise.all([
    getEventCategoryDal(supabase, categoryId),
    getEventAccessDal(supabase, groupId),
  ])
  if (!category || category.group_id !== groupId) {
    throw new UserFacingError('That category is not part of this group')
  }
  if (category.archived_at) throw new UserFacingError('That category is archived')
  if (!canRunCategory(access, category.id)) {
    throw new UserFacingError('You can only create events in a category you run')
  }
  return category
}

/** The event, after checking it is this group's and the caller runs it. */
async function assertRunsEvent(supabase: DbClient, groupId: string, eventId: string) {
  const [event, access] = await Promise.all([
    getEventByIdDal(supabase, eventId),
    getEventAccessDal(supabase, groupId),
  ])
  if (!event || event.group_id !== groupId) {
    throw new UserFacingError('That event is not on this calendar')
  }
  if (!canRunCategory(access, event.category_id)) {
    throw new UserFacingError('You do not run this event')
  }
  return event
}

/** Attendance is also taken by whoever writes the minutes of the meeting. */
async function assertTakesAttendance(supabase: DbClient, groupId: string, eventId: string) {
  const [event, access, minutes] = await Promise.all([
    getEventByIdDal(supabase, eventId),
    getEventAccessDal(supabase, groupId),
    getMeetingMinutesDal(supabase, eventId),
  ])
  if (!event || event.group_id !== groupId) {
    throw new UserFacingError('That event is not on this calendar')
  }
  if (!canRunCategory(access, event.category_id) && !minutes?.can_write) {
    throw new UserFacingError('You do not run this event')
  }
  return event
}

export const createEvent = createValidatedOrgAction(
  createEventSchema,
  async (supabase, actor, groupId, input) => {
    const category = await assertRunsCategory(supabase, groupId, input.category_id)
    return createGroupEventDal(supabase, groupId, actor.personId, {
      title: input.title,
      description: input.description || null,
      location: input.location || null,
      starts_at: input.starts_at,
      ends_at: input.ends_at ?? null,
      kind: kindForCategory(category.slug),
      term_id: await getTermForDateDal(supabase, groupId, input.starts_at),
      category_id: category.id,
      takes_attendance: input.takes_attendance,
    })
  },
  PATHS
)

export const updateEvent = createValidatedOrgAction(
  updateEventSchema,
  async (supabase, _actor, groupId, input) => {
    const event = await assertRunsEvent(supabase, groupId, input.id)
    // A recruitment event keeps its kind: the recruitment pages list by it.
    const category =
      input.category_id === event.category_id
        ? await getEventCategoryDal(supabase, input.category_id)
        : await assertRunsCategory(supabase, groupId, input.category_id)
    await updateGroupEventDal(supabase, groupId, input.id, {
      title: input.title,
      description: input.description || null,
      location: input.location || null,
      starts_at: input.starts_at,
      ends_at: input.ends_at ?? null,
      kind: event.kind === 'recruitment' ? event.kind : kindForCategory(category?.slug ?? null),
      category_id: input.category_id,
      takes_attendance: input.takes_attendance,
    })
  },
  PATHS
)

export const deleteEvent = createValidatedOrgAction(
  eventIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertRunsEvent(supabase, groupId, input.eventId)
    await deleteGroupEventDal(supabase, groupId, input.eventId)
  },
  PATHS
)

// --- Categories (admins, in Settings) ---

export const upsertEventCategory = createValidatedOrgAction(
  upsertEventCategorySchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can change event categories')
    const { id, ...fields } = input
    if (id) await updateEventCategoryDal(supabase, groupId, id, fields)
    else await createEventCategoryDal(supabase, groupId, fields)
  },
  { revalidatePaths: ['/admin', '/events'] }
)

export const archiveEventCategory = createValidatedOrgAction(
  archiveEventCategorySchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can change event categories')
    await updateEventCategoryDal(supabase, groupId, input.id, {
      archived_at: input.archived ? new Date().toISOString() : null,
    })
  },
  { revalidatePaths: ['/admin', '/events'] }
)

// --- Attendance ---

export const markAttendance = createValidatedOrgAction(
  markAttendanceSchema,
  async (supabase, _actor, groupId, input) => {
    await assertTakesAttendance(supabase, groupId, input.eventId)
    await setEventAttendanceDal(
      supabase,
      input.eventId,
      input.personIds,
      input.status,
      input.status === 'excused' ? (input.note ?? null) : null
    )
  },
  PATHS
)

/** Marks a present member as arrived late or as having left the meeting. */
export const setAttendanceTime = createValidatedOrgAction(
  attendanceTimeSchema,
  async (supabase, _actor, groupId, input) => {
    await assertTakesAttendance(supabase, groupId, input.eventId)
    await setAttendanceTimeDal(supabase, input.eventId, input.personId, input.what, input.on)
  },
  PATHS
)

/** Open member check-in (or replace the code). Returns the code to show. */
export const startEventCheckin = createValidatedOrgAction(
  eventIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertTakesAttendance(supabase, groupId, input.eventId)
    return startEventCheckinDal(supabase, input.eventId)
  },
  PATHS
)

export const stopEventCheckin = createValidatedOrgAction(
  eventIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertTakesAttendance(supabase, groupId, input.eventId)
    await stopEventCheckinDal(supabase, input.eventId)
  },
  PATHS
)

/** A member checks themselves in with the code. The database checks all of it. */
export const checkInToEvent = createValidatedOrgAction(
  checkInSchema,
  async (supabase, _actor, groupId, input) => {
    const event = await getEventByIdDal(supabase, input.eventId)
    if (!event || event.group_id !== groupId) {
      throw new UserFacingError('That event is not on this calendar')
    }
    await checkInToEventDal(supabase, input.eventId, normalizeCheckinCode(input.code))
  },
  PATHS
)
