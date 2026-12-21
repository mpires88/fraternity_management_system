import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { MyRequirementAccess } from '@/lib/utils/requirement-access'

/**
 * `requirement_managers` and the `get_my_*requirement*` helpers come from
 * migration 20261221000001 and are not in the generated types until
 * `npm run types:db` is re-run after the push. Queries that touch them go
 * through this untyped view of the same client.
 * TODO: drop this (use `supabase` directly) once types.ts is regenerated.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/** One position or subgroup that runs a requirement, with its display name. */
export type RequirementManagerRow = {
  requirement_id: string
  position_id: string | null
  subgroup_id: string | null
  name: string
}

/** Who runs each of the given requirements. */
export async function getRequirementManagersDal(
  supabase: DbClient,
  requirementIds: string[]
): Promise<RequirementManagerRow[]> {
  if (requirementIds.length === 0) return []
  const { data } = await untyped(supabase)
    .from('requirement_managers')
    .select('requirement_id, position_id, subgroup_id, positions(title), subgroups(name)')
    .in('requirement_id', requirementIds)

  type Raw = {
    requirement_id: string
    position_id: string | null
    subgroup_id: string | null
    positions: { title: string } | null
    subgroups: { name: string } | null
  }
  return ((data ?? []) as unknown as Raw[])
    .map((row) => ({
      requirement_id: row.requirement_id,
      position_id: row.position_id,
      subgroup_id: row.subgroup_id,
      name: row.positions?.title ?? row.subgroups?.name ?? 'Unknown',
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

type ManagerTable = {
  table: 'requirement_managers' | 'requirement_program_managers'
  ownerColumn: 'requirement_id' | 'program_id'
  failed: string
}

/**
 * Replace the offices and committees named on one requirement or program.
 * Admin only (RLS); every write checks that rows actually changed, since
 * RLS rejects silently.
 */
async function replaceManagers(
  supabase: DbClient,
  target: ManagerTable,
  ownerId: string,
  createdBy: string,
  positionIds: string[],
  subgroupIds: string[]
): Promise<void> {
  const client = untyped(supabase)
  const { data: current, error: readError } = await client
    .from(target.table)
    .select('id, position_id, subgroup_id')
    .eq(target.ownerColumn, ownerId)
  if (readError) throw new UserFacingError(readError.message)

  type Existing = { id: string; position_id: string | null; subgroup_id: string | null }
  const existing = (current ?? []) as Existing[]
  const wantPositions = new Set(positionIds)
  const wantSubgroups = new Set(subgroupIds)

  const removeIds = existing
    .filter((row) =>
      row.position_id
        ? !wantPositions.has(row.position_id)
        : !wantSubgroups.has(row.subgroup_id ?? '')
    )
    .map((row) => row.id)
  const havePositions = new Set(existing.map((row) => row.position_id))
  const haveSubgroups = new Set(existing.map((row) => row.subgroup_id))
  const add = [
    ...[...wantPositions]
      .filter((id) => !havePositions.has(id))
      .map((id) => ({ position_id: id, subgroup_id: null })),
    ...[...wantSubgroups]
      .filter((id) => !haveSubgroups.has(id))
      .map((id) => ({ position_id: null, subgroup_id: id })),
  ].map((row) => ({ ...row, [target.ownerColumn]: ownerId, created_by: createdBy }))

  if (removeIds.length > 0) {
    const { data, error } = await client
      .from(target.table)
      .delete()
      .in('id', removeIds)
      .select('id')
    if (error) throw new UserFacingError(error.message)
    if ((data?.length ?? 0) !== removeIds.length) throw new UserFacingError(target.failed)
  }
  if (add.length > 0) {
    const { data, error } = await client.from(target.table).insert(add).select('id')
    if (error) throw new UserFacingError(error.message)
    if ((data?.length ?? 0) !== add.length) throw new UserFacingError(target.failed)
  }
}

/** Replace who runs a requirement. */
export async function setRequirementManagersDal(
  supabase: DbClient,
  requirementId: string,
  createdBy: string,
  positionIds: string[],
  subgroupIds: string[]
): Promise<void> {
  await replaceManagers(
    supabase,
    {
      table: 'requirement_managers',
      ownerColumn: 'requirement_id',
      failed: 'Could not change who runs this requirement',
    },
    requirementId,
    createdBy,
    positionIds,
    subgroupIds
  )
}

/** Replace who runs a program (Phase 20.3). */
export async function setProgramManagersDal(
  supabase: DbClient,
  programId: string,
  createdBy: string,
  positionIds: string[],
  subgroupIds: string[]
): Promise<void> {
  await replaceManagers(
    supabase,
    {
      table: 'requirement_program_managers',
      ownerColumn: 'program_id',
      failed: 'Could not change who runs this program',
    },
    programId,
    createdBy,
    positionIds,
    subgroupIds
  )
}

/** The requirements the signed-in person runs and chairs (any group). */
export async function getMyRequirementAccessDal(supabase: DbClient): Promise<MyRequirementAccess> {
  const client = untyped(supabase)
  const [run, chaired] = await Promise.all([
    client.rpc('get_my_run_requirement_ids'),
    client.rpc('get_my_chaired_requirement_ids'),
  ])
  return {
    runIds: ((run.data as string[] | null) ?? []).filter(Boolean),
    chairedIds: ((chaired.data as string[] | null) ?? []).filter(Boolean),
  }
}

/** Everyone who runs one requirement, for notifications. */
export async function getRequirementRunnerPersonIdsDal(
  supabase: DbClient,
  requirementId: string
): Promise<string[]> {
  const { data } = await untyped(supabase).rpc('get_requirement_runner_person_ids', {
    p_requirement_id: requirementId,
  })
  return [...new Set(((data as string[] | null) ?? []).filter(Boolean))]
}
