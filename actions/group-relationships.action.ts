'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import { deleteRelationshipDal, setRelationshipStatusDal } from '@/dal/platform-admin'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import { statusAfter } from '@/lib/utils/relationship-admin'
import { changeRelationshipSchema } from '@/lib/validations/oversight'

/**
 * Start, end or remove a relationship between two groups. Platform admins
 * only (user decision 2026-12-19) — asserted here for a clear message; the
 * database enforces the same rule (20261219000003).
 */
export const changeGroupRelationship = createValidatedAction(
  changeRelationshipSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result =
      input.change === 'remove'
        ? await deleteRelationshipDal(supabase, input.relationship_id)
        : await setRelationshipStatusDal(supabase, input.relationship_id, statusAfter(input.change))
    if (!result.success) throw new UserFacingError(result.error)
    return { id: result.data.id }
  },
  { revalidatePaths: ['/platform-admin/relationships'] }
)
