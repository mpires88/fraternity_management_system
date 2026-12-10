'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { updateMemberDal } from '@/dal/members'
import { updateMemberSchema } from '@/lib/validations/member'

export const updateMember = createValidatedOrgAction(
  updateMemberSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can edit members')
    return updateMemberDal(supabase, groupId, input)
  }
)
