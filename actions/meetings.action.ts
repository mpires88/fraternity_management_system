'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import {
  archiveMeetingTemplateDal,
  getMeetingTemplateGroupDal,
  saveMeetingTemplateDal,
  updateCategoryMinutesDal,
} from '@/dal/meetings'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { audienceProblem, templateProblem } from '@/lib/utils/meetings'
import {
  archiveMeetingTemplateSchema,
  saveMeetingTemplateSchema,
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
