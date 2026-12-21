import type { DbClient } from '@/dal/types'
import { groupRowName } from '@/lib/utils/group-names'

/**
 * Small per-group reference lists that pages need for pickers and labels.
 * Pages must not query Supabase directly (CLAUDE.md) — they call these.
 */

export type RoleTypeOption = { id: string; name: string; slug: string; is_default: boolean | null }
export type StatusOption = { id: string; name: string; slug: string; is_base: boolean | null }
export type NamedOption = { id: string; name: string }

export async function getRoleTypeOptionsDal(
  supabase: DbClient,
  groupId: string
): Promise<RoleTypeOption[]> {
  const { data } = await supabase
    .from('role_types')
    .select('id, name, slug, is_default')
    .eq('group_id', groupId)
    .order('display_order')
  return data ?? []
}

/** The group's own statuses plus the platform-wide base ones. */
export async function getStatusOptionsDal(
  supabase: DbClient,
  groupId: string
): Promise<StatusOption[]> {
  const { data } = await supabase
    .from('status_definitions')
    .select('id, name, slug, is_base')
    .or(`group_id.eq.${groupId},group_id.is.null`)
    .order('display_order')
  return data ?? []
}

export async function getSubgroupOptionsDal(
  supabase: DbClient,
  groupId: string
): Promise<NamedOption[]> {
  const { data } = await supabase
    .from('subgroups')
    .select('id, name')
    .eq('group_id', groupId)
    // `archived_at`: migration 20261221000010, not in the generated types yet
    .is('archived_at' as 'name', null)
    .order('name')
  return data ?? []
}

/** Every term of the group except one (usually the active term), newest first. */
export async function getOtherTermsDal(
  supabase: DbClient,
  groupId: string,
  excludeTermId: string
): Promise<NamedOption[]> {
  const { data } = await supabase
    .from('terms')
    .select('id, name')
    .eq('group_id', groupId)
    .neq('id', excludeTermId)
    .order('year', { ascending: false })
  return data ?? []
}

/** Groups with an active relationship over this one (e.g. the housing corp). */
export async function getParentGroupsDal(
  supabase: DbClient,
  groupId: string
): Promise<NamedOption[]> {
  const { data } = await supabase
    .from('group_relationships')
    .select(
      'parent_group_id, parent_group:groups!group_relationships_parent_group_id_fkey(id, name, is_primary, organizations(name, legal_name))'
    )
    .eq('child_group_id', groupId)
    .eq('status', 'active')

  return (data ?? [])
    .map((r) => {
      const g = r.parent_group as unknown as
        | (NamedOption & { is_primary: boolean | null; organizations: unknown })
        | null
      return g ? { id: g.id, name: groupRowName(g) } : null
    })
    .filter((g): g is NamedOption => g !== null)
}
