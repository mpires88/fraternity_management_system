import { cookies } from 'next/headers'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'

/**
 * The current group id from the `currentOrgId` cookie — app-level UX state,
 * never a security boundary. With a client, the id is returned only if the
 * signed-in person belongs to that group by the SAME rule the database's
 * policies use (`get_my_group_ids()`: a membership that has not ended and is
 * not expelled). One definition of "belongs" (17.9) — the earlier hand-rolled
 * check ignored `ended_at` and judged a person by one arbitrary membership row.
 */
export async function getCurrentOrgId(supabase?: DbClient): Promise<string | null> {
  const cookieStore = await cookies()
  const groupId = cookieStore.get('currentOrgId')?.value ?? null

  if (!groupId || !supabase) return groupId

  const { data } = await supabase.rpc('get_my_group_ids')
  return Array.isArray(data) && data.includes(groupId) ? groupId : null
}

/**
 * Whether the signed-in user is a platform admin — the database's own
 * `is_platform_admin()`, so pages, actions and policies agree (17.9).
 */
export async function isPlatformAdmin(supabase: DbClient): Promise<boolean> {
  const { data } = await supabase.rpc('is_platform_admin')
  return data === true
}

/**
 * Assert the current user is a platform admin — for actions, where RLS alone
 * would surface as a silent 0-row no-op (recurring finding #5).
 */
export async function assertPlatformAdmin(supabase: DbClient): Promise<void> {
  if (!(await isPlatformAdmin(supabase)))
    throw new UserFacingError('Only platform admins can do this')
}
