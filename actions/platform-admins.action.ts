'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import {
  deletePlatformAdminDal,
  findAccountsByEmailDal,
  insertPlatformAdminDal,
} from '@/dal/platform-admin'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import {
  invitePlatformAdminSchema,
  revokePlatformAdminSchema,
} from '@/lib/validations/platform-admin'

/**
 * V1 deviation from the plan's "matched on first login": the invitee must
 * already have an account (a persons row with an auth_user_id whose email
 * matches). A pending-invite store would need a new table — not approved.
 *
 * Service role ONLY for the email→auth-uid lookup across persons (the
 * actor's RLS can't read arbitrary persons rows). The write itself uses the
 * actor's client so the platform_admins RLS insert policy is exercised.
 */
export const invitePlatformAdmin = createValidatedAction(
  invitePlatformAdminSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)

    const email = input.email.trim().toLowerCase()
    const matches = await findAccountsByEmailDal(createServiceRoleClient(), email)

    if (matches.length === 0) {
      throw new UserFacingError(
        'No account found for that email. The person must sign in to the platform at least once (any chapter account) before they can be made a platform admin.'
      )
    }
    if (matches.length > 1) {
      throw new UserFacingError(
        'More than one account matches that email — resolve the duplicate before granting platform admin.'
      )
    }

    const result = await insertPlatformAdminDal(supabase, matches[0].auth_user_id, email)
    if (!result.success) throw new UserFacingError(result.error)
    return { name: matches[0].full_name }
  },
  { revalidatePaths: ['/platform-admin/admins'] }
)

export const revokePlatformAdmin = createValidatedAction(
  revokePlatformAdminSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    // Self-removal is allowed while other admins remain — the DB trigger
    // (prevent_last_platform_admin) blocks removing the final one

    const result = await deletePlatformAdminDal(supabase, input.admin_id)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/platform-admin/admins'] }
)
