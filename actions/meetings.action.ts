'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getEventDetailDal } from '@/dal/events'
import {
  addMinutesCorrectionDal,
  approveMinutesDal,
  archiveMeetingTemplateDal,
  cancelMotionVoteDal,
  castMotionVoteDal,
  closeMotionVoteDal,
  decideAgendaRequestDal,
  endMeetingDal,
  getAgendaRequestsDal,
  getMeetingAgendaDal,
  getMeetingMinutesDal,
  getMeetingMotionsDal,
  getMeetingTemplateGroupDal,
  getMinutesReaderIdsDal,
  openMotionVoteDal,
  publishMinutesDal,
  requestAgendaTimeDal,
  saveMeetingAgendaDal,
  saveMeetingTemplateDal,
  saveMinutesDal,
  saveMotionDal,
  setMeetingTimesDal,
  setMinutesTakerDal,
  setRollCallTakenDal,
  startMeetingAgendaDal,
  startMeetingDal,
  unapproveMinutesDal,
  unpublishMinutesDal,
  updateCategoryMinutesDal,
  withdrawAgendaRequestDal,
} from '@/dal/meetings'
import { notifyAgendaRequestAnswered, notifyMinutesPublished } from '@/dal/notification-triggers'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { type AgendaSection, agendaProblem } from '@/lib/utils/agenda'
import { audienceProblem, templateProblem } from '@/lib/utils/meetings'
import { meetingTimesProblem } from '@/lib/utils/minutes'
import {
  addMinutesCorrectionSchema,
  approveMinutesSchema,
  archiveMeetingTemplateSchema,
  castMotionVoteSchema,
  decideAgendaRequestSchema,
  endMeetingSchema,
  motionItemSchema,
  openMotionVoteSchema,
  publishMinutesSchema,
  requestAgendaTimeSchema,
  saveMeetingAgendaSchema,
  saveMeetingTemplateSchema,
  saveMinutesSchema,
  saveMotionSchema,
  setMeetingTimesSchema,
  setMinutesTakerSchema,
  setRollCallTakenSchema,
  startMeetingAgendaSchema,
  startMeetingSchema,
  unapproveMinutesSchema,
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
  async (supabase, actor, groupId, input) => {
    const minutes = await assertMinutesWriter(supabase, groupId, input.eventId)
    if (!minutes.adjourned_at) {
      throw new UserFacingError('End the meeting before publishing its minutes')
    }
    await publishMinutesDal(supabase, input.eventId)
    // Same group, in the app only: tell the people who can now read them.
    const [event, readers] = await Promise.all([
      getEventDetailDal(supabase, input.eventId),
      getMinutesReaderIdsDal(supabase, input.eventId),
    ])
    await notifyMinutesPublished(
      supabase,
      groupId,
      input.eventId,
      event?.title ?? 'the meeting',
      readers.filter((id) => id !== actor.personId)
    )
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

// ── Phase 21.4: motions and votes ───────────────────────────────────────────

/** The motion on this agenda item, after checking the actor writes this meeting's minutes. */
async function assertMotionWriter(
  supabase: DbClient,
  groupId: string,
  eventId: string,
  itemId: string
) {
  await assertMinutesWriter(supabase, groupId, eventId)
  const motions = await getMeetingMotionsDal(supabase, eventId)
  const motion = motions?.motions[itemId]
  if (!motion) throw new UserFacingError("That motion is not on this meeting's agenda")
  return motion
}

/** Records a motion: wording, mover, seconder, and a voice vote or a hand count. */
export const saveMotion = createValidatedOrgAction(
  saveMotionSchema,
  async (supabase, _actor, groupId, input) => {
    const motion = await assertMotionWriter(supabase, groupId, input.eventId, input.itemId)
    if (motion.vote_open) {
      throw new UserFacingError('Voting is open on this motion. Close the vote first')
    }
    await saveMotionDal(supabase, input.itemId, {
      wording: input.wording || null,
      moved_by: input.movedBy ?? null,
      seconded_by: input.secondedBy ?? null,
      how: input.how,
      passing: input.passing,
      votes_for: input.votesFor ?? null,
      votes_against: input.votesAgainst ?? null,
      votes_abstain: input.votesAbstain ?? null,
      result: input.result ?? null,
    })
  },
  EVENTS
)

/** Opens the vote in the app for the members in the room. */
export const openMotionVote = createValidatedOrgAction(
  openMotionVoteSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMotionWriter(supabase, groupId, input.eventId, input.itemId)
    await openMotionVoteDal(supabase, input.itemId, input.secret, input.passing)
  },
  { revalidatePaths: ['/events', '/polls'] }
)

/** Closes the vote and records its count and result on the motion. */
export const closeMotionVote = createValidatedOrgAction(
  motionItemSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMotionWriter(supabase, groupId, input.eventId, input.itemId)
    await closeMotionVoteDal(supabase, input.itemId)
  },
  { revalidatePaths: ['/events', '/polls'] }
)

/** Calls off a vote that is still open; its ballots are discarded. */
export const cancelMotionVote = createValidatedOrgAction(
  motionItemSchema,
  async (supabase, _actor, groupId, input) => {
    await assertMotionWriter(supabase, groupId, input.eventId, input.itemId)
    await cancelMotionVoteDal(supabase, input.itemId)
  },
  { revalidatePaths: ['/events', '/polls'] }
)

/** A member in the room votes on an open motion. */
export const castMotionVote = createValidatedOrgAction(
  castMotionVoteSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupEvent(supabase, groupId, input.eventId)
    const motions = await getMeetingMotionsDal(supabase, input.eventId)
    const motion = motions?.motions[input.itemId]
    if (!motion?.vote_open) throw new UserFacingError('Voting is not open on this motion')
    if (!motions?.in_the_room) {
      throw new UserFacingError('Only members marked present at this meeting can vote')
    }
    if (motion.i_voted) throw new UserFacingError('You have already voted on this motion')
    await castMotionVoteDal(supabase, input.itemId, input.choice)
  },
  EVENTS
)

// ── Phase 21.5: approval of the last minutes ────────────────────────────────

/** Records, at this meeting, that an earlier meeting's minutes were approved. */
export const approveMinutes = createValidatedOrgAction(
  approveMinutesSchema,
  async (supabase, _actor, groupId, input) => {
    const minutes = await assertMinutesWriter(supabase, groupId, input.eventId)
    if (!minutes.approval?.to_approve.some((m) => m.event_id === input.minutesEventId)) {
      throw new UserFacingError('Those minutes are not waiting for approval at this meeting')
    }
    await approveMinutesDal(
      supabase,
      input.eventId,
      input.minutesEventId,
      input.corrections || null
    )
  },
  EVENTS
)

/** Takes back an approval recorded at this meeting by mistake. */
export const unapproveMinutes = createValidatedOrgAction(
  unapproveMinutesSchema,
  async (supabase, _actor, groupId, input) => {
    const minutes = await assertMinutesWriter(supabase, groupId, input.eventId)
    if (!minutes.approval?.approved_here.some((m) => m.event_id === input.minutesEventId)) {
      throw new UserFacingError('Those minutes were not approved at this meeting')
    }
    await unapproveMinutesDal(supabase, input.eventId, input.minutesEventId)
  },
  EVENTS
)

/** Adds a dated correction to approved minutes. */
export const addMinutesCorrection = createValidatedOrgAction(
  addMinutesCorrectionSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupEvent(supabase, groupId, input.eventId)
    const minutes = await getMeetingMinutesDal(supabase, input.eventId)
    if (!minutes?.can_write) throw new UserFacingError(MINUTES_WRITERS_ONLY)
    if (!minutes.approval?.approved_at) {
      throw new UserFacingError('These minutes are not approved yet: correct them directly')
    }
    await addMinutesCorrectionDal(supabase, input.eventId, input.body)
  },
  EVENTS
)
