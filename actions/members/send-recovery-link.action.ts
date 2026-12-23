'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { getFullAccessPersonIdsDal, issueRecoveryLinkDal } from '@/dal/members'
import { notifyRecoveryLinkMade } from '@/dal/notification-triggers'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { sendRecoveryLinkSchema } from '@/lib/validations/member'

/**
 * A recovery link for a member who has signed in before but lost the
 * email on their account. It lets whoever holds it reset that member's
 * sign-in, so only platform admins may make one, and the member and the
 * group's admins are told each time.
 */
export const sendRecoveryLink = createValidatedOrgAction(
  sendRecoveryLinkSchema,
  async (supabase, actor, groupId, input) => {
    // Platform admins only (user decision 2026-12-23): the link takes over
    // a sign-in someone already uses.
    await assertPlatformAdmin(supabase)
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
