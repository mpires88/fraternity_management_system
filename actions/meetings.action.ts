'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getEventDetailDal } from '@/dal/events'
import {
  archiveMeetingTemplateDal,
  getMeetingAgendaDal,
  getMeetingTemplateGroupDal,
  saveMeetingAgendaDal,
  saveMeetingTemplateDal,
  startMeetingAgendaDal,
  updateCategoryMinutesDal,
} from '@/dal/meetings'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { type AgendaSection, agendaProblem } from '@/lib/utils/agenda'
import { audienceProblem, templateProblem } from '@/lib/utils/meetings'
import {
  archiveMeetingTemplateSchema,
  saveMeetingAgendaSchema,
  saveMeetingTemplateSchema,
  startMeetingAgendaSchema,
  updateCategoryMinutesSchema,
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

const AGENDA_EDITORS_ONLY = 'Only the people who run this meeting can change its agenda'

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
