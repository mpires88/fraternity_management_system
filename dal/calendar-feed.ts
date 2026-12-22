import type { DbClient } from '@/dal/types'
import type { FeedEvent } from '@/lib/utils/calendar-feed'

/**
 * What a calendar link carries; null for a link nobody holds. Service role
 * only: the function is not granted to signed-in users.
 */
export async function getCalendarFeedDal(
  supabase: DbClient,
  token: string
): Promise<{ person_id: string; events: FeedEvent[] } | null> {
  // Not in the generated types until `npm run types:db` is re-run.
  const { data } = await (
    supabase as unknown as {
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }>
    }
  ).rpc('get_calendar_feed', { p_token: token })
  return (data as { person_id: string; events: FeedEvent[] } | null) ?? null
}
