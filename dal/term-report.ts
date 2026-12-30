import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import type { TermReport } from '@/lib/utils/term-report'

// Not in the generated types until `npm run types:db` is re-run.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/** Admins, the presiding officer and platform admins may view a group's reports. */
export async function canViewTermReportDal(supabase: DbClient, groupId: string): Promise<boolean> {
  const { data } = await untyped(supabase).rpc('can_view_term_report', { p_group_id: groupId })
  return data === true
}

/** One term in totals; null when the caller may not view it or the term is not the group's. */
export async function getTermReportDal(
  supabase: DbClient,
  groupId: string,
  termId: string
): Promise<TermReport | null> {
  const { data } = await untyped(supabase).rpc('get_term_report', {
    p_group_id: groupId,
    p_term_id: termId,
  })
  return (data as TermReport | null) ?? null
}

export async function getReportTermsDal(
  supabase: DbClient,
  groupId: string
): Promise<{ id: string; name: string; starts_on: string; ends_on: string }[]> {
  const { data } = await supabase
    .from('terms')
    .select('id, name, starts_on, ends_on')
    .eq('group_id', groupId)
    .order('starts_on', { ascending: false })
  return data ?? []
}
