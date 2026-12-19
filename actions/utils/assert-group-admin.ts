import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'

/**
 * Throws unless the caller is a full-access admin of the group. RLS enforces
 * the same rule; this gives a clear denial instead of a silent no-op
 * (CLAUDE.md recurring finding #5).
 */
export async function assertGroupAdmin(
  supabase: DbClient,
  groupId: string,
  message = 'Only group admins can do this'
): Promise<void> {
  const { data } = await supabase.rpc('get_my_admin_group_ids')
  if (!((data as string[] | null) ?? []).includes(groupId)) {
    throw new UserFacingError(message)
  }
}
