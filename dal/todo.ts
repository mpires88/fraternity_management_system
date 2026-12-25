import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import type { WaitingItem } from '@/lib/utils/todo'

// `get_my_waiting_items` (migration 20261226000001) is not in the generated
// types until `npm run types:db` is re-run.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/**
 * What is waiting on the signed-in person in this group as an officer,
 * admin or committee member. The database only returns lines the person
 * can act on; a plain member gets issues assigned to them and nothing else.
 */
export async function getMyWaitingItemsDal(
  supabase: DbClient,
  groupId: string
): Promise<WaitingItem[]> {
  const { data } = await untyped(supabase).rpc('get_my_waiting_items', { p_group_id: groupId })
  return Array.isArray(data) ? (data as WaitingItem[]) : []
}
