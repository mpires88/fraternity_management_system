'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getOverseerRelationshipDal, updateRelationshipSettingsDal } from '@/dal/oversight'
import { UserFacingError } from '@/lib/errors'
import { setOversightAudience } from '@/lib/utils/oversight'
import { checkOverseerSettings, mergeOverseerSettingsSections } from '@/lib/utils/settings'
import { setOversightAudienceSchema } from '@/lib/validations/oversight'
import { updateOverseerSettingsSchema } from '@/lib/validations/settings'

/**
 * Who in the overseeing group sees the oversight view of one relationship:
 * its admins and officers (default) or its admins only. The overseeing
 * group's admins decide — the database guard enforces the same.
 */
export const setOversightAudienceAction = createValidatedOrgAction(
  setOversightAudienceSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can change who sees this')

    const relationship = await getOverseerRelationshipDal(supabase, input.relationship_id, groupId)
    if (!relationship) throw new UserFacingError('That relationship does not belong to this group')

    const result = await updateRelationshipSettingsDal(
      supabase,
      relationship.id,
      groupId,
      setOversightAudience(relationship.settings, input.audience)
    )
    if (!result.success) throw new UserFacingError(result.error ?? 'Could not save')
    return { audience: input.audience }
  },
  { revalidatePaths: ['/oversight'] }
)

/**
 * The overseer settings tier (18.6): values the overseeing group sets for the
 * group below it, and which of them it locks. A full-form save — a setting
 * left blank is cleared. Only for `oversees` / `governs` relationships, and
 * only the overseeing group's admins (the database guard enforces the same).
 */
export const updateOverseerSettingsAction = createValidatedOrgAction(
  updateOverseerSettingsSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can set these')

    const relationship = await getOverseerRelationshipDal(supabase, input.relationship_id, groupId)
    if (!relationship) throw new UserFacingError('That relationship does not belong to this group')
    if (relationship.status !== 'active' || !relationship.canSetSettings)
      throw new UserFacingError("This kind of relationship cannot set the other group's settings")

    const problem = checkOverseerSettings(input.settings)
    if (problem) throw new UserFacingError(problem)

    const current =
      relationship.settings && typeof relationship.settings === 'object'
        ? (relationship.settings as Record<string, unknown>)
        : null
    const result = await updateRelationshipSettingsDal(
      supabase,
      relationship.id,
      groupId,
      mergeOverseerSettingsSections(current, input.settings)
    )
    if (!result.success) throw new UserFacingError(result.error ?? 'Could not save')
    return { saved: true }
  },
  { revalidatePaths: ['/oversight'] }
)
