import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { ProgramFirmness, ProgramRow } from '@/lib/utils/requirement-programs'

/**
 * `requirement_programs`, `requirement_program_managers` and
 * `requirements.program_id` come from migration 20261221000003 and are not in
 * the generated types until `npm run types:db` is re-run after the push.
 * TODO: drop this (use `supabase` directly) once types.ts is regenerated.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

const PROGRAM_COLUMNS =
  'id, term_id, name, description, firmness, earns_label, assign_to, audience_role_type_ids, audience_status_ids, audience_position_ids, audience_subgroup_ids, is_active, requirement_program_managers(position_id, subgroup_id, positions(title), subgroups(name))'

type RawProgram = Omit<ProgramRow, 'managers'> & {
  requirement_program_managers: {
    position_id: string | null
    subgroup_id: string | null
    positions: { title: string } | null
    subgroups: { name: string } | null
  }[]
}

function toProgram(row: RawProgram): ProgramRow {
  const { requirement_program_managers: managers, ...program } = row
  return {
    ...program,
    managers: (managers ?? [])
      .map((m) => ({
        position_id: m.position_id,
        subgroup_id: m.subgroup_id,
        name: m.positions?.title ?? m.subgroups?.name ?? 'Unknown',
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }
}

/** Active programs of a group, for one term or (termId omitted) every term. */
export async function getProgramsForGroupDal(
  supabase: DbClient,
  groupId: string,
  termId?: string
): Promise<ProgramRow[]> {
  let query = untyped(supabase)
    .from('requirement_programs')
    .select(PROGRAM_COLUMNS)
    .eq('group_id', groupId)
    .eq('is_active', true)
  if (termId) query = query.eq('term_id', termId)
  const { data } = await query.order('name', { ascending: true })
  return ((data ?? []) as unknown as RawProgram[]).map(toProgram)
}

/** One program with its group, or null if it cannot be seen. */
export async function getProgramByIdDal(
  supabase: DbClient,
  programId: string
): Promise<(ProgramRow & { group_id: string }) | null> {
  const { data } = await untyped(supabase)
    .from('requirement_programs')
    .select(`group_id, ${PROGRAM_COLUMNS}`)
    .eq('id', programId)
    .maybeSingle()
  if (!data) return null
  const row = data as unknown as RawProgram & { group_id: string }
  return { ...toProgram(row), group_id: row.group_id }
}

/** Which program each of the given requirements belongs to (absent = none). */
export async function getRequirementProgramIdsDal(
  supabase: DbClient,
  requirementIds: string[]
): Promise<Record<string, string>> {
  if (requirementIds.length === 0) return {}
  const { data } = await untyped(supabase)
    .from('requirements')
    .select('id, program_id')
    .in('id', requirementIds)
    .not('program_id', 'is', null)
  const rows = (data ?? []) as { id: string; program_id: string }[]
  return Object.fromEntries(rows.map((row) => [row.id, row.program_id]))
}

export type ProgramFields = {
  name: string
  description: string | null
  firmness: ProgramFirmness
  earns_label: string | null
  assign_to: string
  audience_role_type_ids: string[] | null
  audience_status_ids: string[] | null
  audience_position_ids: string[] | null
  audience_subgroup_ids: string[] | null
}

/** 23505 = the one-active-name-per-term index. */
function programWriteError(error: { code?: string; message: string }): UserFacingError {
  return new UserFacingError(
    error.code === '23505' ? 'This term already has a program with that name' : error.message
  )
}

export async function createProgramDal(
  supabase: DbClient,
  groupId: string,
  termId: string,
  createdBy: string,
  fields: ProgramFields
): Promise<string> {
  const { data, error } = await untyped(supabase)
    .from('requirement_programs')
    .insert({ ...fields, group_id: groupId, term_id: termId, created_by: createdBy })
    .select('id')
    .single()
  if (error) throw programWriteError(error)
  return (data as { id: string }).id
}

/** Admin only (RLS); verifies a row changed, since RLS rejects silently. */
export async function updateProgramDal(
  supabase: DbClient,
  programId: string,
  fields: Partial<ProgramFields> & { is_active?: boolean }
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('requirement_programs')
    .update(fields)
    .eq('id', programId)
    .select('id')
  if (error) throw programWriteError(error)
  if (!data?.length) throw new UserFacingError('Could not change this program')
}

/** Move a requirement into a program, or out of one (null). Admin only. */
export async function setRequirementProgramDal(
  supabase: DbClient,
  requirementId: string,
  programId: string | null
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('requirements')
    .update({ program_id: programId })
    .eq('id', requirementId)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  if (!data?.length) throw new UserFacingError('Could not change the program of this requirement')
}

/** Archive every active requirement of a program. Returns how many. */
export async function archiveProgramRequirementsDal(
  supabase: DbClient,
  programId: string
): Promise<number> {
  const { data, error } = await untyped(supabase)
    .from('requirements')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('program_id', programId)
    .eq('is_active', true)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  return data?.length ?? 0
}
