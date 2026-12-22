import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { FeedbackItem, FeedbackKind, FeedbackStatus } from '@/lib/utils/feedback'

/** These functions are not in the generated types until `npm run types:db` is re-run. */
type Rpc = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>
  ) => Promise<{ data: unknown; error: { message: string } | null }>
}
const untyped = (supabase: DbClient) => supabase as unknown as Rpc

/** Sends one note to the platform admin. */
export async function submitFeedbackDal(
  supabase: DbClient,
  input: {
    kind: FeedbackKind
    message: string
    groupId: string | null
    pagePath: string | null
    userAgent: string | null
  }
): Promise<void> {
  const { error } = await untyped(supabase).rpc('submit_feedback', {
    p_kind: input.kind,
    p_message: input.message,
    p_group_id: input.groupId,
    p_page_path: input.pagePath,
    p_user_agent: input.userAgent,
  })
  if (error) throw new UserFacingError(error.message)
}

/** Everything sent, newest first; null for anyone but a platform admin. */
export async function listPlatformFeedbackDal(supabase: DbClient): Promise<FeedbackItem[] | null> {
  const { data } = await untyped(supabase).rpc('get_platform_feedback')
  return (data as FeedbackItem[] | null) ?? null
}

/** Sets the status and the platform admin's notes on one note. */
export async function updateFeedbackDal(
  supabase: DbClient,
  id: string,
  status: FeedbackStatus,
  notes: string | null
): Promise<void> {
  const { error } = await untyped(supabase).rpc('update_feedback', {
    p_id: id,
    p_status: status,
    p_notes: notes,
  })
  if (error) throw new UserFacingError(error.message)
}

/** How many notes nobody has looked at yet; 0 for anyone but a platform admin (RLS). */
export async function countNewFeedbackDal(supabase: DbClient): Promise<number> {
  // The table is not in the generated types until `npm run types:db` is re-run.
  const table = (
    supabase as unknown as {
      from: (name: string) => {
        select: (
          columns: string,
          options: { count: 'exact'; head: true }
        ) => { eq: (column: string, value: string) => Promise<{ count: number | null }> }
      }
    }
  ).from('platform_feedback')
  const { count } = await table.select('id', { count: 'exact', head: true }).eq('status', 'new')
  return count ?? 0
}
