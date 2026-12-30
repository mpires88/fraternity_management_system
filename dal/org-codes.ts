import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'

// The code columns and functions are not in the generated types until
// `npm run types:db` is re-run after 20261229000001.
function untyped(supabase: DbClient) {
  return supabase as unknown as SupabaseClient
}

export type NationalCodeRow = { id: string; name: string; code: string | null }
export type SchoolCodeRow = {
  id: string
  name: string
  abbreviation: string | null
  code: string | null
}
export type ChapterCodeRow = {
  id: string
  name: string
  code: string
  nationalName: string | null
  nationalCode: string | null
  schoolName: string | null
  schoolCode: string | null
}

export async function listNationalCodesDal(supabase: DbClient): Promise<NationalCodeRow[]> {
  const { data } = await untyped(supabase)
    .from('parent_organizations')
    .select('id, name, code')
    .order('name')
  return (data ?? []) as NationalCodeRow[]
}

export async function listSchoolCodesDal(supabase: DbClient): Promise<SchoolCodeRow[]> {
  const { data } = await untyped(supabase)
    .from('universities')
    .select('id, name, abbreviation, code')
    .order('name')
  return (data ?? []) as SchoolCodeRow[]
}

export async function listChapterCodesDal(supabase: DbClient): Promise<ChapterCodeRow[]> {
  const { data } = await untyped(supabase)
    .from('organizations')
    .select('id, name, code, parent_organizations(name, code), universities(name, code)')
    .order('name')
  type Raw = {
    id: string
    name: string
    code: string
    parent_organizations: { name: string; code: string | null } | null
    universities: { name: string; code: string | null } | null
  }
  return ((data ?? []) as unknown as Raw[]).map((o) => ({
    id: o.id,
    name: o.name,
    code: o.code,
    nationalName: o.parent_organizations?.name ?? null,
    nationalCode: o.parent_organizations?.code ?? null,
    schoolName: o.universities?.name ?? null,
    schoolCode: o.universities?.code ?? null,
  }))
}

async function setCode(
  supabase: DbClient,
  table: 'parent_organizations' | 'universities',
  id: string,
  code: string,
  taken: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from(table)
    .update({ code })
    .eq('id', id)
    .select('id')
  if (error) {
    return { success: false, error: error.code === '23505' ? taken : 'The code was not saved.' }
  }
  // RLS matches no rows without an error: never report a save that did not happen
  if (!data?.length) return { success: false, error: 'The code was not saved.' }
  return { success: true }
}

export function setNationalCodeDal(supabase: DbClient, id: string, code: string) {
  return setCode(supabase, 'parent_organizations', id, code, 'Another national has that code.')
}

export function setSchoolCodeDal(supabase: DbClient, id: string, code: string) {
  return setCode(supabase, 'universities', id, code, 'Another school has that code.')
}

/** Rebuilds one chapter's code from its national and school. Returns the new code. */
export async function rebuildChapterCodeDal(
  supabase: DbClient,
  organizationId: string
): Promise<MutationResult<{ code: string }>> {
  const { data, error } = await untyped(supabase).rpc('rebuild_organization_code', {
    p_org_id: organizationId,
  })
  if (error || typeof data !== 'string') {
    return { success: false, error: 'The code was not rebuilt.' }
  }
  return { success: true, data: { code: data } }
}

/** The code a chapter uses now, given one it used before; null if there is none. */
export async function getCurrentOrgCodeDal(
  supabase: DbClient,
  oldCode: string
): Promise<string | null> {
  const { data } = await untyped(supabase).rpc('current_organization_code', {
    p_old_code: oldCode,
  })
  return typeof data === 'string' && data ? data : null
}
