'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { issueMemberInviteDal } from '@/dal/members'
import { sendMemberInviteSchema } from '@/lib/validations/member'

/**
 * A fresh invite link for a member who is in the roster but has never
 * signed in. Nothing is emailed: the admin sends the link themselves.
 */
export const sendMemberInvite = createValidatedOrgAction(
  sendMemberInviteSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can invite members')
    const token = await issueMemberInviteDal(supabase, groupId, input.personId, input.email ?? null)
    return { claimPath: `/claim/${token}` }
  },
  { revalidatePaths: ['/members'] }
)
