import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { dateInTimeZone } from '@/lib/utils/dates'
import { type CurrentMember, type NamedSubgroup, subgroupSlug } from '@/lib/utils/subgroups'

/**
 * `subgroups.archived_at`, `subgroup_members.is_voting`, `subgroup_positions`
 * and `subgroup_current_members()` come from migration 20261221000010 and are
 * not in the generated types until `npm run types:db` is re-run after the push.
 * TODO: drop this (use `supabase` directly) once types.ts is regenerated.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

export type SubgroupListItem = {
  id: string
  name: string
  slug: string
  subgroup_type: string | null
  membership_type: string | null
  is_private: boolean
  is_locked: boolean
  archived_at: string | null
  member_count: number
  head: { full_name: string; person_id: string } | null
}

export type SubgroupDetail = SubgroupListItem & {
  can_rename: boolean
  head_position_id: string | null
  head_position_title: string | null
  members: {
    id: string
    person_id: string
    full_name: string
    nickname: string | null
    profile_photo: string | null
    role: string
    join_type: string | null
    joined_at: string | null
    is_voting: boolean
    /** Also there because of an office they hold (then they always vote). */
    via_position: boolean
  }[]
  /** People who are members only because of an office they hold now. */
  office_members: {
    person_id: string
    full_name: string
    nickname: string | null
    profile_photo: string | null
  }[]
  /** The offices whose holders are members. */
  seated_positions: { position_id: string; title: string }[]
}

/** Who is in the subgroup right now, by office or by hand (the SQL is the rule). */
export async function getCurrentSubgroupMembersDal(
  supabase: DbClient,
  subgroupId: string
): Promise<CurrentMember[]> {
  const { data } = await untyped(supabase).rpc('subgroup_current_members', {
    p_subgroup_id: subgroupId,
  })
  return (data as CurrentMember[] | null) ?? []
}

/**
 * All subgroups for an org with member counts and head info.
 */
export async function getSubgroupsByOrg(
  supabase: DbClient,
  groupId: string
): Promise<SubgroupListItem[]> {
  const { data: subgroups } = await supabase
    .from('subgroups')
    .select(
      'id, name, slug, subgroup_type, membership_type, is_private, is_locked, head_position_id, archived_at' as '*'
    )
    .eq('group_id', groupId)
    .order('subgroup_type')
    .order('name')

  if (!subgroups) return []

  // A subgroup with offices seated on it counts their holders too.
  const { data: seatRows } = await untyped(supabase)
    .from('subgroup_positions')
    .select('subgroup_id')
    .in(
      'subgroup_id',
      subgroups.map((s) => s.id)
    )
  const seatedIds = [
    ...new Set(((seatRows as { subgroup_id: string }[] | null) ?? []).map((r) => r.subgroup_id)),
  ]
  const seatedCounts: Record<string, number> = {}
  await Promise.all(
    seatedIds.map(async (id) => {
      seatedCounts[id] = (await getCurrentSubgroupMembersDal(supabase, id)).length
    })
  )

  // Get member counts
  const { data: memberRows } = await supabase
    .from('subgroup_members')
    .select('subgroup_id')
    .in(
      'subgroup_id',
      subgroups.map((s) => s.id)
    )
    .is('left_at', null)

  const counts: Record<string, number> = {}
  for (const row of memberRows ?? []) {
    counts[row.subgroup_id] = (counts[row.subgroup_id] ?? 0) + 1
  }

  // Get heads (members with role='head')
  const { data: heads } = await supabase
    .from('subgroup_members')
    .select('subgroup_id, person_id, persons!subgroup_members_person_id_fkey(full_name)')
    .in(
      'subgroup_id',
      subgroups.map((s) => s.id)
    )
    .eq('role', 'head')
    .is('left_at', null)

  const headMap: Record<string, { full_name: string; person_id: string }> = {}
  for (const h of heads ?? []) {
    const person = h.persons as { full_name: string }
    headMap[h.subgroup_id] = { full_name: person.full_name, person_id: h.person_id }
  }

  return subgroups.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    subgroup_type: s.subgroup_type,
    membership_type: s.membership_type,
    is_private: s.is_private ?? false,
    is_locked: s.is_locked ?? false,
    archived_at: (s as { archived_at?: string | null }).archived_at ?? null,
    member_count: seatedCounts[s.id] ?? counts[s.id] ?? 0,
    head: headMap[s.id] ?? null,
  }))
}

/**
 * Single subgroup with full member list.
 */
export async function getSubgroupBySlug(
  supabase: DbClient,
  groupId: string,
  slug: string
): Promise<SubgroupDetail | null> {
  const { data: subgroup } = await supabase
    .from('subgroups')
    .select('*, positions(title)')
    .eq('group_id', groupId)
    .eq('slug', slug)
    .single()

  if (!subgroup) return null

  // Get members
  const { data: memberRows } = await supabase
    .from('subgroup_members')
    .select(
      'id, person_id, role, join_type, joined_at, is_voting, persons!subgroup_members_person_id_fkey(full_name, nickname, profile_photo)' as 'id, person_id, role, join_type, joined_at, persons!subgroup_members_person_id_fkey(full_name, nickname, profile_photo)'
    )
    .eq('subgroup_id', subgroup.id)
    .is('left_at', null)
    .order('role', { ascending: true })

  const [current, seatsRes] = await Promise.all([
    getCurrentSubgroupMembersDal(supabase, subgroup.id),
    untyped(supabase)
      .from('subgroup_positions')
      .select('position_id, positions(title, display_order)')
      .eq('subgroup_id', subgroup.id),
  ])
  const byOffice = new Set(current.filter((c) => c.via_position).map((c) => c.person_id))
  const seated_positions = (
    (seatsRes.data as unknown as
      | { position_id: string; positions: { title: string; display_order: number | null } | null }[]
      | null) ?? []
  )
    .sort((a, b) => (a.positions?.display_order ?? 0) - (b.positions?.display_order ?? 0))
    .map((r) => ({ position_id: r.position_id, title: r.positions?.title ?? 'A position' }))

  const members = (memberRows ?? []).map((m) => {
    const person = m.persons as {
      full_name: string
      nickname: string | null
      profile_photo: string | null
    }
    return {
      id: m.id,
      person_id: m.person_id,
      full_name: person.full_name,
      nickname: person.nickname,
      profile_photo: person.profile_photo,
      role: m.role ?? 'member',
      join_type: m.join_type,
      joined_at: m.joined_at,
      is_voting: (m as { is_voting?: boolean }).is_voting !== false || byOffice.has(m.person_id),
      via_position: byOffice.has(m.person_id),
    }
  })

  // There by office only: not in the hand-added list.
  const handAdded = new Set(members.map((m) => m.person_id))
  const officeOnlyIds = [...byOffice].filter((id) => !handAdded.has(id))
  const { data: officePeople } = officeOnlyIds.length
    ? await supabase
        .from('persons')
        .select('id, full_name, nickname, profile_photo')
        .in('id', officeOnlyIds)
        .order('full_name')
    : { data: [] }
  const office_members = (officePeople ?? []).map((p) => ({
    person_id: p.id,
    full_name: p.full_name,
    nickname: p.nickname,
    profile_photo: p.profile_photo,
  }))

  // Get head from members
  const headMember = members.find((m) => m.role === 'head')
  const headPositionTitle = (subgroup.positions as { title: string } | null)?.title ?? null

  // Everyone in it now: by hand plus by office
  const memberCount = members.length + office_members.length

  return {
    id: subgroup.id,
    name: subgroup.name,
    slug: subgroup.slug,
    subgroup_type: subgroup.subgroup_type,
    membership_type: subgroup.membership_type,
    is_private: subgroup.is_private ?? false,
    is_locked: subgroup.is_locked ?? false,
    archived_at: (subgroup as { archived_at?: string | null }).archived_at ?? null,
    can_rename: subgroup.can_rename ?? true,
    head_position_id: subgroup.head_position_id,
    head_position_title: headPositionTitle,
    member_count: memberCount,
    head: headMember ? { full_name: headMember.full_name, person_id: headMember.person_id } : null,
    members,
    office_members,
    seated_positions,
  }
}

/** Every subgroup of the group, archived ones included: names and slugs. */
export async function getSubgroupNamesDal(
  supabase: DbClient,
  groupId: string
): Promise<(NamedSubgroup & { slug: string })[]> {
  const { data } = await untyped(supabase)
    .from('subgroups')
    .select('id, name, slug, archived_at')
    .eq('group_id', groupId)
  return (data as (NamedSubgroup & { slug: string })[] | null) ?? []
}

export type SubgroupCore = {
  id: string
  group_id: string
  name: string
  subgroup_type: string | null
  is_locked: boolean
  archived_at: string | null
}

export async function getSubgroupCoreDal(
  supabase: DbClient,
  subgroupId: string
): Promise<SubgroupCore | null> {
  const { data } = await untyped(supabase)
    .from('subgroups')
    .select('id, group_id, name, subgroup_type, is_locked, archived_at')
    .eq('id', subgroupId)
    .maybeSingle()
  return (data as SubgroupCore | null) ?? null
}

/** The subgroup a membership row belongs to. */
export async function getSubgroupIdOfMembershipDal(
  supabase: DbClient,
  membershipId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('subgroup_members')
    .select('subgroup_id')
    .eq('id', membershipId)
    .maybeSingle()
  return data?.subgroup_id ?? null
}

/** Subgroups whose member list the caller may change (the SQL is the rule). */
export async function getMyManagedSubgroupIdsDal(supabase: DbClient): Promise<string[]> {
  const { data } = await untyped(supabase).rpc('get_my_managed_subgroup_ids')
  return (data as string[] | null) ?? []
}

export async function createSubgroupDal(
  supabase: DbClient,
  groupId: string,
  input: { name: string; subgroup_type: string; membership_type?: string; is_private?: boolean },
  takenSlugs: string[]
): Promise<string> {
  const slug = subgroupSlug(input.name, takenSlugs)
  const { error } = await supabase.from('subgroups').insert({
    group_id: groupId,
    name: input.name.trim(),
    slug,
    subgroup_type: input.subgroup_type,
    membership_type: input.membership_type ?? 'appointed',
    is_private: input.is_private ?? false,
  })

  if (error) {
    if (error.code === '23505') {
      throw new UserFacingError('This group already has a subgroup with that name')
    }
    throw new UserFacingError(error.message)
  }
  return slug
}

export async function renameSubgroupDal(
  supabase: DbClient,
  subgroupId: string,
  name: string
): Promise<void> {
  const { data, error } = await supabase
    .from('subgroups')
    .update({ name: name.trim() })
    .eq('id', subgroupId)
    .select('id')
  if (error) {
    if (error.code === '23505') {
      throw new UserFacingError('This group already has a subgroup with that name')
    }
    throw new UserFacingError(error.message)
  }
  if (!data?.length) throw new UserFacingError('Could not rename that subgroup')
}

/** Archive or bring back. Compare-and-set: a second press changes nothing. */
export async function setSubgroupArchivedDal(
  supabase: DbClient,
  subgroupId: string,
  archived: boolean
): Promise<void> {
  const query = untyped(supabase)
    .from('subgroups')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', subgroupId)
  const { data, error } = await (archived
    ? query.is('archived_at', null)
    : query.not('archived_at', 'is', null)
  ).select('id')
  if (error) throw new UserFacingError(error.message)
  if (!data?.length) {
    throw new UserFacingError(
      archived ? 'That subgroup is already archived' : 'That subgroup is not archived'
    )
  }
}

/** Seat exactly these offices on the subgroup: add the new, take off the rest. */
export async function setSubgroupPositionsDal(
  supabase: DbClient,
  subgroupId: string,
  positionIds: string[]
): Promise<void> {
  const db = untyped(supabase)
  const { data: existing } = await db
    .from('subgroup_positions')
    .select('position_id')
    .eq('subgroup_id', subgroupId)
  const have = ((existing as { position_id: string }[] | null) ?? []).map((r) => r.position_id)
  const add = positionIds.filter((id) => !have.includes(id))
  const drop = have.filter((id) => !positionIds.includes(id))

  if (add.length) {
    const { error } = await db
      .from('subgroup_positions')
      .insert(add.map((position_id) => ({ subgroup_id: subgroupId, position_id })))
    if (error) throw new UserFacingError(error.message)
  }
  if (drop.length) {
    const { data, error } = await db
      .from('subgroup_positions')
      .delete()
      .eq('subgroup_id', subgroupId)
      .in('position_id', drop)
      .select('position_id')
    if (error) throw new UserFacingError(error.message)
    if ((data?.length ?? 0) !== drop.length) {
      throw new UserFacingError('Could not take every office off. Please try again.')
    }
  }
}

export async function addSubgroupMemberDal(
  supabase: DbClient,
  appointedBy: string,
  input: { subgroupId: string; personId: string; role?: string; is_voting?: boolean }
): Promise<void> {
  const voting = { is_voting: input.is_voting ?? true }
  const { error } = await untyped(supabase)
    .from('subgroup_members')
    .insert({
      subgroup_id: input.subgroupId,
      person_id: input.personId,
      role: input.role ?? 'member',
      join_type: 'appointed',
      appointed_by: appointedBy,
      ...voting,
    })
  if (!error) return
  if (error.code !== '23505') throw new UserFacingError(error.message)

  // One row per person and subgroup, kept as history: someone who left before
  // comes back on the same row.
  const { data, error: backError } = await untyped(supabase)
    .from('subgroup_members')
    .update({
      left_at: null,
      joined_at: dateInTimeZone(),
      appointed_by: appointedBy,
      role: input.role ?? 'member',
      ...voting,
    })
    .eq('subgroup_id', input.subgroupId)
    .eq('person_id', input.personId)
    .not('left_at', 'is', null)
    .select('id')
  if (backError) throw new UserFacingError(backError.message)
  if (!data?.length) throw new UserFacingError('Already a member')
}

export async function removeSubgroupMemberDal(
  supabase: DbClient,
  membershipId: string
): Promise<void> {
  const { data, error } = await supabase
    .from('subgroup_members')
    .update({ left_at: dateInTimeZone() })
    .eq('id', membershipId)
    .is('left_at', null)
    .select('id')

  if (error) throw new UserFacingError(error.message)
  if (!data?.length) throw new UserFacingError('They are no longer a member')
}

export async function setSubgroupMemberVotingDal(
  supabase: DbClient,
  membershipId: string,
  isVoting: boolean
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('subgroup_members')
    .update({ is_voting: isVoting })
    .eq('id', membershipId)
    .is('left_at', null)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  if (!data?.length) throw new UserFacingError('They are no longer a member')
}
