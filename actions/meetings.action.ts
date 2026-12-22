'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getEventDetailDal } from '@/dal/events'
import {
  archiveMeetingTemplateDal,
  decideAgendaRequestDal,
  endMeetingDal,
  getAgendaRequestsDal,
  getMeetingAgendaDal,
  getMeetingMinutesDal,
  getMeetingTemplateGroupDal,
  publishMinutesDal,
  requestAgendaTimeDal,
  saveMeetingAgendaDal,
  saveMeetingTemplateDal,
  saveMinutesDal,
  setMeetingTimesDal,
  setMinutesTakerDal,
  setRollCallTakenDal,
  startMeetingAgendaDal,
  startMeetingDal,
  unpublishMinutesDal,
  updateCategoryMinutesDal,
  withdrawAgendaRequestDal,
} from '@/dal/meetings'
import { notifyAgendaRequestAnswered } from '@/dal/notification-triggers'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { type AgendaSection, agendaProblem } from '@/lib/utils/agenda'
import { audienceProblem, templateProblem } from '@/lib/utils/meetings'
import { meetingTimesProblem } from '@/lib/utils/minutes'
import {
  archiveMeetingTemplateSchema,
  decideAgendaRequestSchema,
  endMeetingSchema,
  publishMinutesSchema,
  requestAgendaTimeSchema,
  saveMeetingAgendaSchema,
  saveMeetingTemplateSchema,
  saveMinutesSchema,
  setMeetingTimesSchema,
  setMinutesTakerSchema,
  setRollCallTakenSchema,
  startMeetingAgendaSchema,
  startMeetingSchema,
  unpublishMinutesSchema,
  updateCategoryMinutesSchema,
  withdrawAgendaRequestSchema,
} from '@/lib/validations/meetings'

const ADMINS_ONLY = 'Only group admins can change meeting settings'

/** The template, after checking it is this group's own (never the built-in one). */
async function assertOwnTemplate(supabase: DbClient, groupId: string, templateId: string) {
  if ((await getMeetingTemplateGroupDal(supabase, templateId)) !== groupId) {
    throw new UserFacingError('That template cannot be changed. Make a copy of it instead.')
  }
}

/** Creates a template for the group, or replaces one's name and sections. */
export const saveMeetingTemplate = createValidatedOrgAction(
  saveMeetingTemplateSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, ADMINS_ONLY)
    const problem = templateProblem(input.name, input.sections)
    if (problem) throw new UserFacingError(problem)
    if (input.id) await assertOwnTemplate(supabase, groupId, input.id)
    await saveMeetingTemplateDal(supabase, groupId, input)
  },
  { revalidatePaths: ['/admin'] }
)

export const archiveMeetingTemplate = createValidatedOrgAction(
  archiveMeetingTemplateSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, ADMINS_ONLY)
    await assertOwnTemplate(supabase, groupId, input.id)
    await archiveMeetingTemplateDal(supabase, input.id, input.archived)
  },
  { revalidatePaths: ['/admin'] }
)

/** Who takes and who reads the minutes of one kind of meeting. */
export const updateCategoryMinutes = createValidatedOrgAction(
  updateCategoryMinutesSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, ADMINS_ONLY)
    const problem =
      audienceProblem({
        audience: input.minutes_audience,
        status_ids: input.minutes_audience_status_ids,
        subgroup_id: input.minutes_audience_subgroup_id,
      }) ??
      audienceProblem({
        audience: input.closed_audience,
        status_ids: input.closed_audience_status_ids,
        subgroup_id: input.closed_audience_subgroup_id,
      })
    if (problem) throw new UserFacingError(problem)
    await updateCategoryMinutesDal(supabase, groupId, input)
  },
  { revalidatePaths: ['/admin', '/events'] }
)

// ── Phase 21.2: the agenda ──────────────────────────────────────────────────

const AGENDA_EDITORS_ONLY =
  'The presiding officer sets the agenda. Whoever takes the minutes can change it once the meeting has started'

/** The agenda of an event of this group, after checking the actor may edit it. */
async function assertAgendaEditor(supabase: DbClient, groupId: string, eventId: string) {
  const event = await getEventDetailDal(supabase, eventId)
  if (!event || event.group_id !== groupId) {
    throw new UserFacingError('That event is not part of this group')
  }
  const agenda = await getMeetingAgendaDal(supabase, eventId)
  if (!agenda?.can_edit) throw new UserFacingError(AGENDA_EDITORS_ONLY)
  return agenda
}

/** Replaces the agenda of a meeting: its sections, their order and their items. */
export const saveMeetingAgenda = createValidatedOrgAction(
  saveMeetingAgendaSchema,
  async (supabase, _actor, groupId, input) => {
    const agenda = await assertAgendaEditor(supabase, groupId, input.eventId)
    // The kind of a section is the database's to say, never the browser's.
    const kinds = new Map((agenda.sections ?? []).map((s) => [s.id, s.kind]))
    const sections: AgendaSection[] = input.sections.map((s) => ({
      ...s,
      kind: (s.id && kinds.get(s.id)) || 'general',
    }))
    const problem = agendaProblem(sections)
    if (problem) throw new UserFacingError(problem)
    await saveMeetingAgendaDal(supabase, input.eventId, input.sections)
  },
  { revalidatePaths: ['/events'] }
)

/** Gives a meeting made before its kind kept minutes the sections of its template. */
export const startMeetingAgenda = createValidatedOrgAction(
  startMeetingAgendaSchema,
  async (supabase, _actor, groupId, input) => {
    const agenda = await assertAgendaEditor(supabase, groupId, input.eventId)
    if (!agenda.keeps_minutes) {
      throw new UserFacingError('Minutes are not kept for this kind of event')
    }
    await startMeetingAgendaDal(supabase, input.eventId)
  },
  { revalidatePaths: ['/events'] }
)

// ── Phase 21.3: minutes ─────────────────────────────────────────────────────

const MINUTES_WRITERS_ONLY = 'Only the people who take the minutes of this meeting can do that'
const EVENTS = { revalidatePaths: ['/events'] }

/** The minutes of an event of this group, after checking the actor may write them. */
async function assertMinutesWriter(supabase: DbClient, groupId: string, eventId: string) {
  const event = await getEventDetailDal(supabase, eventId)
  if (!event || event.group_id !== groupId) {
    throw new UserFacingError('That event is not part of this group')
  }
  const minutes = await getMeetingMinutesDal(supabase, eventId)
  if (!minutes?.can_write) throw new UserFacingError(MINUTES_WRITERS_ONLY)
  return minutes
}

/** Records the call to order. */
export const startMeeting = createValidatedOrgAction(
  startMeetingSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMinutesWriter(supabase, groupId, input.eventId)
    await startMeetingDal(supabase, input.eventId)
  },
  EVENTS
)

/** Records the adjournment. */
export const endMeeting = createValidatedOrgAction(
  endMeetingSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMinutesWriter(supabase, groupId, input.eventId)
    await endMeetingDal(supabase, input.eventId)
  },
  EVENTS
)

/** Marks the roll call as taken: from then on, a member marked present arrived late. */
export const setRollCallTaken = createValidatedOrgAction(
  setRollCallTakenSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMinutesWriter(supabase, groupId, input.eventId)
    await setRollCallTakenDal(supabase, input.eventId, input.taken)
  },
  EVENTS
)

/** Corrects the recorded times; a null adjournment reopens the meeting. */
export const setMeetingTimes = createValidatedOrgAction(
  setMeetingTimesSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMinutesWriter(supabase, groupId, input.eventId)
    const problem = meetingTimesProblem(input.calledToOrderAt, input.adjournedAt)
    if (problem) throw new UserFacingError(problem)
    await setMeetingTimesDal(supabase, input.eventId, input.calledToOrderAt, input.adjournedAt)
  },
  EVENTS
)

/** Hands the note-taking of one meeting to a member, or takes it back. */
export const setMinutesTaker = createValidatedOrgAction(
  setMinutesTakerSchema,
  async (supabase, _actor, groupId, input) => {
    const minutes = await assertMinutesWriter(supabase, groupId, input.eventId)
    if (!minutes.can_assign) {
      throw new UserFacingError('Only the presiding officer can hand the minutes to someone else')
    }
    await setMinutesTakerDal(supabase, input.eventId, input.personId)
  },
  EVENTS
)

/** Saves the draft: the notes of each section and what was decided on each item. */
export const saveMinutes = createValidatedOrgAction(
  saveMinutesSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMinutesWriter(supabase, groupId, input.eventId)
    await saveMinutesDal(supabase, input.eventId, input.sections)
  }
)

export const publishMinutes = createValidatedOrgAction(
  publishMinutesSchema,
  async (supabase, _actor, groupId, input) => {
    const minutes = await assertMinutesWriter(supabase, groupId, input.eventId)
    if (!minutes.adjourned_at) {
      throw new UserFacingError('End the meeting before publishing its minutes')
    }
    await publishMinutesDal(supabase, input.eventId)
  },
  EVENTS
)

/** Takes published minutes back to a draft. */
export const unpublishMinutes = createValidatedOrgAction(
  unpublishMinutesSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMinutesWriter(supabase, groupId, input.eventId)
    await unpublishMinutesDal(supabase, input.eventId)
  },
  EVENTS
)

// ── Phase 21.3c: requests for agenda time ───────────────────────────────────

/** The event, after checking it is this group's. */
async function assertGroupEvent(supabase: DbClient, groupId: string, eventId: string) {
  const event = await getEventDetailDal(supabase, eventId)
  if (!event || event.group_id !== groupId) {
    throw new UserFacingError('That event is not part of this group')
  }
  return event
}

/** A member asks the presiding officer for time on the agenda. */
export const requestAgendaTime = createValidatedOrgAction(
  requestAgendaTimeSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupEvent(supabase, groupId, input.eventId)
    const requests = await getAgendaRequestsDal(supabase, input.eventId)
    if (!requests?.open) throw new UserFacingError('Requests for this meeting are closed')
    await requestAgendaTimeDal(supabase, input.eventId, input.kind, input.title, input.note || null)
  },
  EVENTS
)

/** The member takes a waiting request back. */
export const withdrawAgendaRequest = createValidatedOrgAction(
  withdrawAgendaRequestSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupEvent(supabase, groupId, input.eventId)
    await withdrawAgendaRequestDal(supabase, input.requestId)
  },
  EVENTS
)

/** The presiding officer accepts a request into a section or declines it. */
export const decideAgendaRequest = createValidatedOrgAction(
  decideAgendaRequestSchema,
  async (supabase, actor, groupId, input) => {
    await assertGroupEvent(supabase, groupId, input.eventId)
    const requests = await getAgendaRequestsDal(supabase, input.eventId)
    if (!requests?.can_decide) {
      throw new UserFacingError('Only the presiding officer decides what goes on the agenda')
    }
    if (!requests.waiting.some((r) => r.id === input.requestId)) {
      throw new UserFacingError('That request has already been answered')
    }
    const decided = await decideAgendaRequestDal(
      supabase,
      input.requestId,
      input.accept,
      input.accept ? (input.sectionId ?? null) : null,
      input.accept ? null : (input.reason ?? null)
    )
    if (decided.person_id !== actor.personId) {
      await notifyAgendaRequestAnswered(
        supabase,
        groupId,
        decided.person_id,
        decided.title,
        input.accept,
        `/events/${input.eventId}?view=agenda`
      )
    }
  },
  EVENTS
)
