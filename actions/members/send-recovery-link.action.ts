'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getFullAccessPersonIdsDal, issueRecoveryLinkDal } from '@/dal/members'
import { notifyRecoveryLinkMade } from '@/dal/notification-triggers'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { sendRecoveryLinkSchema } from '@/lib/validations/member'

/**
 * A recovery link for a member who has signed in before but lost the
 * email on their account. It lets whoever holds it reset that member's
 * sign-in, so the member and the group's other admins are told each time
 * one is made.
 */
export const sendRecoveryLink = createValidatedOrgAction(
  sendRecoveryLinkSchema,
  async (supabase, actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can make a recovery link')
    const token = await issueRecoveryLinkDal(supabase, groupId, input.personId, input.email)

    // Service role: the member's own notification is not the admin's to write.
    const admin = createServiceRoleClient()
    const others = (await getFullAccessPersonIdsDal(admin, groupId)).filter(
      (id) => id !== actor.personId
    )
    await notifyRecoveryLinkMade(admin, groupId, input.personId, [
      ...new Set([input.personId, ...others]),
    ])
    return { claimPath: `/claim/${token}` }
  }
)
