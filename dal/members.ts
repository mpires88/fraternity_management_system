import { assertPeopleRoomDal } from '@/dal/subscriptions'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import type { OrgMembership, Person, RoleType, StatusDefinition } from '@/lib/types/db'
import { dateInTimeZone } from '@/lib/utils/dates'
import { groupRowName } from '@/lib/utils/group-names'
import type { MemberLogin } from '@/lib/utils/member-invites'
import type { InviteMemberInput, UpdateMemberInput } from '@/lib/validations/member'

export type InviteResult = { personId: string; claimToken: string }

export type MemberRow = OrgMembership & {
  person: Person
  role_type: RoleType
  status_definition: StatusDefinition
  /** @deprecated Use role_type */
  membership_type: RoleType
}

/**
 * Returns all members for an org, with person, role, and status data.
 * Excludes expelled members.
 */
export async function getMembersByOrg(supabase: DbClient, groupId: string): Promise<MemberRow[]> {
  const { data } = await supabase
    .from('group_memberships')
    .select('*, persons(*), role_types(*), status_definitions(*)')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true })

  if (!data) return []

  return data
    .filter((row) => {
      const sd = (row as { status_definitions: { slug: string } }).status_definitions
      return sd?.slug !== 'expelled'
    })
    .map((row) => {
      const r = row as unknown as OrgMembership & {
        persons: Person
        role_types: RoleType
        status_definitions: StatusDefinition
      }
      const {
        persons: person,
        role_types: role_type,
        status_definitions: status_definition,
        ...membership
      } = r
      return {
        ...membership,
        person,
        role_type,
        status_definition,
        membership_type: role_type, // backwards compat
      } as MemberRow
    })
}

/** person_ids of the group's current members (active membership, not expelled). */
export async function getActiveMemberPersonIdsDal(
  supabase: DbClient,
  groupId: string
): Promise<string[]> {
  const { data } = await supabase
    .from('group_memberships')
    .select('person_id, status_definitions(slug)')
    .eq('group_id', groupId)
    .is('ended_at', null)

  return [
    ...new Set(
      (data ?? [])
        .filter((m) => (m.status_definitions as { slug: string } | null)?.slug !== 'expelled')
        .map((m) => m.person_id)
    ),
  ]
}

/** person_ids of the group's full-access (officer/admin) members. */
export async function getFullAccessPersonIdsDal(
  supabase: DbClient,
  groupId: string
): Promise<string[]> {
  const { data } = await supabase
    .from('group_memberships')
    .select('person_id, role_types!inner(access_level)')
    .eq('group_id', groupId)
    .eq('role_types.access_level', 'full')
    .is('ended_at', null)
  return [...new Set((data ?? []).map((m) => m.person_id))]
}

export async function inviteMemberDal(
  supabase: DbClient,
  groupId: string,
  invitedBy: string,
  input: InviteMemberInput
): Promise<InviteResult> {
  const { school_email, full_name, role_type_id, invite_email } = input

  // Service-role client for person creation + claim tokens; create at most once
  let adminClient: DbClient | null = null
  const getAdmin = () => {
    adminClient ??= createServiceRoleClient()
    return adminClient
  }

  const { data: existingPerson } = await supabase
    .from('persons')
    .select('id, auth_user_id')
    .eq('school_email', school_email)
    .limit(1)
    .single()

  const { data: activeStatus } = await supabase
    .from('status_definitions')
    .select('id')
    .eq('slug', 'active')
    .is('group_id', null)
    .single()

  // Is there room on the group's plan? Asked before a person record is made.
  await assertPeopleRoomDal(
    supabase,
    groupId,
    existingPerson?.id ?? null,
    role_type_id,
    activeStatus?.id
  )

  let personId: string

  if (existingPerson) {
    personId = existingPerson.id

    const { data: existingMembership } = await supabase
      .from('group_memberships')
      .select('id')
      .eq('person_id', personId)
      .eq('group_id', groupId)
      .is('ended_at', null)
      .limit(1)
      .single()

    if (existingMembership) {
      throw new UserFacingError('This person is already a member of this group')
    }
  } else {
    const newId = crypto.randomUUID()
    const { error: personError } = await getAdmin()
      .from('persons')
      .insert({ id: newId, full_name, school_email })

    if (personError) {
      throw new UserFacingError(`Failed to create person: ${personError.message}`)
    }

    personId = newId
  }

  const { error: membershipError } = await supabase.from('group_memberships').insert({
    person_id: personId,
    group_id: groupId,
    role_type_id,
    status_id: activeStatus?.id,
    joined_at: dateInTimeZone(),
  })

  if (membershipError) {
    throw new UserFacingError(`Failed to create membership: ${membershipError.message}`)
  }

  // Create claim token (skip for already-claimed persons)
  const alreadyClaimed = existingPerson?.auth_user_id != null
  if (alreadyClaimed) {
    return { personId, claimToken: '' }
  }

  const { data: tokenRow, error: tokenError } = await getAdmin()
    .from('claim_tokens')
    .insert({
      person_id: personId,
      email: invite_email ?? school_email,
      group_id: groupId,
      created_by: invitedBy,
    })
    .select('token')
    .single()

  if (tokenError) {
    throw new UserFacingError(`Failed to create invite token: ${tokenError.message}`)
  }

  return { personId, claimToken: tokenRow.token }
}

export async function updateMemberDal(
  supabase: DbClient,
  groupId: string,
  input: UpdateMemberInput
): Promise<void> {
  const { personId, role_type_id, status_id, ...personFields } = input

  const personUpdate: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(personFields)) {
    if (v !== undefined) personUpdate[k] = v
  }

  if (Object.keys(personUpdate).length > 0) {
    const { data, error } = await supabase
      .from('persons')
      .update(personUpdate)
      .eq('id', personId)
      .select('id')
    if (error) throw new UserFacingError(error.message)
    if (!data?.length) throw new UserFacingError('Could not update this profile')
  }

  const membershipUpdate: Record<string, unknown> = {}
  if (role_type_id !== undefined) membershipUpdate.role_type_id = role_type_id
  if (status_id !== undefined) membershipUpdate.status_id = status_id

  // A platform admin changes a standing through their own door (Phase 28.9):
  // they may not be in the group, and they are not held to the group's two
  // returns in 90 days (Phase 28.10).
  if (status_id !== undefined) {
    const { data: isPlatformAdmin } = await supabase.rpc('is_platform_admin')
    if (isPlatformAdmin === true) {
      const { error } = await untyped(supabase).rpc('platform_set_member_status', {
        p_group_id: groupId,
        p_person_id: personId,
        p_status_id: status_id,
      })
      if (error) throw new UserFacingError(error.message)
      delete membershipUpdate.status_id
    }
  }

  if (Object.keys(membershipUpdate).length > 0) {
    const { data, error } = await supabase
      .from('group_memberships')
      .update(membershipUpdate)
      .eq('person_id', personId)
      .eq('group_id', groupId)
      .select('id')
    if (error) throw new UserFacingError(error.message)
    // RLS matches 0 rows silently — never report success on a no-op
    if (!data?.length) throw new UserFacingError('Could not update this membership')
  }
}

/** Everyone with a membership row in the group, as id + name (poll participant picker). */
export async function getGroupPersonNamesDal(
  supabase: DbClient,
  groupId: string
): Promise<{ id: string; full_name: string }[]> {
  const { data } = await supabase
    .from('group_memberships')
    .select('person_id, persons!org_memberships_person_id_fkey(full_name)')
    .eq('group_id', groupId)

  return (data ?? []).map((m) => ({
    id: m.person_id,
    full_name: (m.persons as unknown as { full_name: string })?.full_name ?? '',
  }))
}

// Not in the generated types until `npm run types:db` is re-run.
function untyped(supabase: DbClient) {
  return supabase as unknown as {
    rpc: (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>
  }
}

/** Each member's sign-in state; empty for anyone but the group's admins. */
export async function getMemberLoginStatesDal(
  supabase: DbClient,
  groupId: string
): Promise<MemberLogin[]> {
  const { data } = await untyped(supabase).rpc('get_member_login_states', { p_group_id: groupId })
  return (data as MemberLogin[] | null) ?? []
}

/** A new invite link for a member who has never signed in; returns its token. */
export async function issueMemberInviteDal(
  supabase: DbClient,
  groupId: string,
  personId: string,
  email: string | null
): Promise<string> {
  const { data, error } = await untyped(supabase).rpc('issue_member_invite', {
    p_group_id: groupId,
    p_person_id: personId,
    p_email: email,
  })
  if (error || !data) {
    // P0001 / 42501 carry a message written for the person.
    throw new UserFacingError(
      error?.code === 'P0001' || error?.code === '42501'
        ? error.message
        : 'The invite link could not be made. Please try again.'
    )
  }
  return data as string
}

/** A recovery link for a member who has signed in before; returns its token. */
export async function issueRecoveryLinkDal(
  supabase: DbClient,
  groupId: string,
  personId: string,
  email: string
): Promise<string> {
  const { data, error } = await untyped(supabase).rpc('issue_recovery_link', {
    p_group_id: groupId,
    p_person_id: personId,
    p_email: email,
  })
  if (error || !data) {
    throw new UserFacingError(
      error?.code === 'P0001' || error?.code === '42501'
        ? error.message
        : 'The recovery link could not be made. Please try again.'
    )
  }
  return data as string
}

/** The people an admin asked to invite by email, as far as the admin may read them. */
export async function getInvitePersonsDal(
  supabase: DbClient,
  personIds: string[]
): Promise<{ id: string; full_name: string }[]> {
  if (personIds.length === 0) return []
  const { data } = await supabase.from('persons').select('id, full_name').in('id', personIds)
  return data ?? []
}

/** A group's public name, as an email names it. */
export async function getGroupPublicNameDal(admin: DbClient, groupId: string): Promise<string> {
  const { data } = await admin
    .from('groups')
    .select('name, is_primary, organizations(name, legal_name)')
    .eq('id', groupId)
    .maybeSingle()
  return data ? groupRowName(data) : 'the group'
}
