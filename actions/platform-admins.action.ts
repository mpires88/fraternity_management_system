'use server'

import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createValidatedAction } from '@/actions/utils/action-helpers'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { Database } from '@/lib/supabase/types'
import {
  invitePlatformAdminSchema,
  revokePlatformAdminSchema,
} from '@/lib/validations/platform-admin'

/** RLS enforces this too — asserted for a clear denial instead of a 0-row
 * no-op (recurring finding #5). */
async function assertPlatformAdmin(supabase: DbClient): Promise<void> {
  const { data } = await supabase.rpc('is_platform_admin')
  if (data !== true) throw new UserFacingError('Only platform admins can do this')
}

/** Service role ONLY for the email→auth-uid lookup across persons (the
 * actor's RLS can't read arbitrary persons rows). The write itself uses the
 * actor's client so the platform_admins RLS insert policy is exercised. */
function serviceRoleClient(): DbClient {
  return createAdminClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

/**
 * V1 deviation from the plan's "matched on first login": the invitee must
 * already have an account (a persons row with an auth_user_id whose email
 * matches). A pending-invite store would need a new table — not approved.
 */
export const invitePlatformAdmin = createValidatedAction(
  invitePlatformAdminSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)

    const email = input.email.trim().toLowerCase()
    const admin = serviceRoleClient()
    const { data: person } = await admin
      .from('persons')
      .select('auth_user_id, full_name')
      .not('auth_user_id', 'is', null)
      .or(`personal_email.ilike.${email},school_email.ilike.${email}`)
      .limit(1)
      .maybeSingle()

    if (!person?.auth_user_id) {
      throw new UserFacingError(
        'No account found for that email. The person must sign in to the platform at least once (any chapter account) before they can be made a platform admin.'
      )
    }

    const { error } = await supabase.from('platform_admins').insert({
      id: person.auth_user_id,
      email,
    })
    if (error) {
      if (error.code === '23505')
        throw new UserFacingError('That person is already a platform admin')
      throw new UserFacingError(error.message)
    }
    return { name: person.full_name }
  },
  { revalidatePaths: ['/platform-admin/admins'] }
)

export const revokePlatformAdmin = createValidatedAction(
  revokePlatformAdminSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    // Self-removal is allowed while other admins remain — the DB trigger
    // (prevent_last_platform_admin) blocks removing the final one

    const { data, error } = await supabase
      .from('platform_admins')
      .delete()
      .eq('id', input.admin_id)
      .select('id')
    if (error) throw new UserFacingError(error.message)
    if (!data?.length) throw new UserFacingError('Admin not found, or not yours to remove')
  },
  { revalidatePaths: ['/platform-admin/admins'] }
)
