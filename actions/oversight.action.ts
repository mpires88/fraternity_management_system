'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getOverseerRelationshipDal, updateRelationshipSettingsDal } from '@/dal/oversight'
import { UserFacingError } from '@/lib/errors'
import { setOversightAudience } from '@/lib/utils/oversight'
import { setOversightAudienceSchema } from '@/lib/validations/oversight'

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
