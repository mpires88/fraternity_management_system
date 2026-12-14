'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { isActiveGroupMemberDal } from '@/dal/housing'
import { savePersonAddressDal } from '@/dal/person-addresses'
import { UserFacingError } from '@/lib/errors'
import { dateInTimeZone } from '@/lib/utils/dates'
import { saveAddressSchema } from '@/lib/validations/address'

/**
 * Save the caller's own address, or — for a group admin — the address of a
 * member of the current group. RLS enforces the same rule; this gives a clear
 * denial instead of a silent failure (CLAUDE.md recurring finding #5).
 */
export const saveAddress = createValidatedOrgAction(
  saveAddressSchema,
  async (supabase, actor, groupId, input) => {
    if (input.personId !== actor.personId) {
      await assertGroupAdmin(supabase, groupId, "Only group admins can edit a member's address")
      if (!(await isActiveGroupMemberDal(supabase, groupId, input.personId))) {
        throw new UserFacingError('This person is not a member of this group')
      }
    }
    return savePersonAddressDal(supabase, input, dateInTimeZone())
  },
  { revalidatePaths: ['/profile', '/members'] }
)
