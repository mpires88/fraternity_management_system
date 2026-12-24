import { emailPrefsOf } from '@/dal/person-profile'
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
  /** the emails on the profile, which the invite may also be accepted with */
  personSchoolEmail: string | null
  personPersonalEmail: string | null
  /** what the person (or an officer) said about those emails (Phase 25.4) */
  personEmailPrefs: ReturnType<typeof emailPrefsOf>
  personAuthUserId: string | null
  expires_at: string
  claimed_at: string | null
  /** recovery: may reset a login that has been used (Phase 24.4) */
  kind: 'invite' | 'recovery'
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
      'id, person_id, email, expires_at, claimed_at, persons!claim_tokens_person_id_fkey(full_name, school_email, personal_email, auth_user_id), groups(name, is_primary, organization_id, organizations(name, legal_name, parent_organizations(name)))'
    )
    .eq('token', token)
    .single()
  if (error || !data) return null

  const persons = data.persons as unknown as {
    full_name: string
    school_email: string | null
    personal_email: string | null
    auth_user_id: string | null
  } | null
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
  // `kind` is not in the generated types until `npm run types:db` is re-run.
  const { data: kindRow } = await (
    admin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: string) => { maybeSingle: () => Promise<{ data: unknown }> }
        }
      }
    }
  )
    .from('claim_tokens')
    .select('kind')
    .eq('token', token)
    .maybeSingle()
  const kind = (kindRow as { kind?: string } | null)?.kind === 'recovery' ? 'recovery' : 'invite'

  // The email choices are not in the generated types yet either.
  const { data: prefsRow } = await admin
    .from('persons')
    .select('*')
    .eq('id', data.person_id)
    .maybeSingle()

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
    personSchoolEmail: persons?.school_email ?? null,
    personPersonalEmail: persons?.personal_email ?? null,
    personEmailPrefs: emailPrefsOf(prefsRow),
    personAuthUserId: persons?.auth_user_id ?? null,
    expires_at: data.expires_at,
    claimed_at: data.claimed_at,
    kind,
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

/** Whether the login behind a profile has ever been used. Service role. */
export async function hasLoginBeenUsedDal(admin: DbClient, authUserId: string): Promise<boolean> {
  const { data, error } = await admin.auth.admin.getUserById(authUserId)
  // If we cannot tell, treat it as used: never overwrite a login on a guess.
  if (error || !data.user) return true
  return data.user.last_sign_in_at != null
}

/**
 * Makes the login for a profile that has none. Returns the new account's
 * id, or a message when the email already has an account. Service role.
 */
export async function createLoginDal(
  admin: DbClient,
  email: string,
  password: string
): Promise<{ id: string } | { problem: string }> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user) {
    const taken = /already|registered|exists/i.test(error?.message ?? '')
    return {
      problem: taken
        ? 'There is already an account with this email. Choose "I already have an account" instead.'
        : 'We could not make your account. Please try again.',
    }
  }
  return { id: data.user.id }
}

/** Removes a login made a moment ago whose profile could not be linked. */
export async function deleteLoginDal(admin: DbClient, authUserId: string): Promise<void> {
  await admin.auth.admin.deleteUser(authUserId)
}

/**
 * Hands a never-used login (made by the roster import, password never
 * given out) to its owner: their email and the password they chose.
 */
export async function takeOverLoginDal(
  admin: DbClient,
  authUserId: string,
  email: string,
  password: string
): Promise<boolean> {
  const { error } = await admin.auth.admin.updateUserById(authUserId, {
    email,
    password,
    email_confirm: true,
  })
  return !error
}

/**
 * Marks an invite used; false when it was used in the meantime (a 0-row
 * update is not an error in Supabase).
 */
export async function spendClaimTokenDal(admin: DbClient, tokenId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('claim_tokens')
    .update({ claimed_at: new Date().toISOString() })
    .eq('id', tokenId)
    .is('claimed_at', null)
    .select('id')
  return !error && (data?.length ?? 0) > 0
}
