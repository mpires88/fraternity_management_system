import type { DbClient } from '@/dal/types'

/**
 * Invite-claim storage. claim_tokens has no member/anon read policy, so
 * callers pass the SERVICE-ROLE client — possession of the token is the
 * capability, and the action decides what leaves the server.
 */

export type ClaimTokenRow = {
  id: string
  person_id: string
  email: string
  expires_at: string
  claimed_at: string | null
  personName: string | null
  groupName: string | null
  groupIsPrimary: boolean
  orgName: string | null
  orgLegalName: string | null
  parentName: string | null
  /** The organization's primary group, when this invite is for another group. */
  primaryGroupName: string | null
}

export async function getClaimTokenDal(
  admin: DbClient,
  token: string
): Promise<ClaimTokenRow | null> {
  const { data, error } = await admin
    .from('claim_tokens')
    .select(
      'id, person_id, email, expires_at, claimed_at, persons(full_name), groups(name, is_primary, organization_id, organizations(name, legal_name, parent_organizations(name)))'
    )
    .eq('token', token)
    .single()
  if (error || !data) return null

  const persons = data.persons as unknown as { full_name: string } | null
  const groups = data.groups as unknown as {
    name: string
    is_primary: boolean | null
    organization_id: string
    organizations: {
      name: string
      legal_name: string | null
      parent_organizations: { name: string } | null
    } | null
  } | null
  let primaryGroupName: string | null = null
  if (groups && !groups.is_primary) {
    const { data: primary } = await admin
      .from('groups')
      .select('name')
      .eq('organization_id', groups.organization_id)
      .eq('is_primary', true)
      .maybeSingle()
    primaryGroupName = primary?.name ?? null
  }
  return {
    id: data.id,
    person_id: data.person_id,
    email: data.email,
    expires_at: data.expires_at,
    claimed_at: data.claimed_at,
    personName: persons?.full_name ?? null,
    groupName: groups?.name ?? null,
    groupIsPrimary: groups?.is_primary === true,
    orgName: groups?.organizations?.name ?? null,
    orgLegalName: groups?.organizations?.legal_name ?? null,
    parentName: groups?.organizations?.parent_organizations?.name ?? null,
    primaryGroupName,
  }
}

/** True when this auth account is already linked to a person record. */
export async function isAuthUserLinkedDal(admin: DbClient, authUserId: string): Promise<boolean> {
  const { data } = await admin
    .from('persons')
    .select('id')
    .eq('auth_user_id', authUserId)
    .maybeSingle()
  return !!data
}

/**
 * Links an unclaimed person record to an auth account. Compare-and-set on
 * auth_user_id IS NULL; returns false when no row changed (already claimed
 * by a concurrent request) — Supabase reports no error for a 0-row update.
 */
export async function linkPersonToAuthUserDal(
  admin: DbClient,
  personId: string,
  authUserId: string
): Promise<boolean> {
  const { data, error } = await admin
    .from('persons')
    .update({ auth_user_id: authUserId })
    .eq('id', personId)
    .is('auth_user_id', null)
    .select('id')
  return !error && (data?.length ?? 0) > 0
}

export async function markClaimTokenClaimedDal(admin: DbClient, tokenId: string): Promise<void> {
  await admin
    .from('claim_tokens')
    .update({ claimed_at: new Date().toISOString() })
    .eq('id', tokenId)
}
