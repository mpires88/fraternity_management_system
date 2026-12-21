'use server'

import { createOptionalAuthAction } from '@/actions/utils/action-helpers'
import {
  getClaimTokenDal,
  isAuthUserLinkedDal,
  linkPersonToAuthUserDal,
  markClaimTokenClaimedDal,
} from '@/dal/claims'
import { createServiceRoleClient as makeAdminClient } from '@/lib/supabase/service-role'
import { publicGroupName } from '@/lib/utils/group-names'

export type ClaimTokenInfo = {
  personName: string
  groupName: string
  /** Second line for a group that is not the chapter itself, e.g. the chapter's name. */
  groupContext: string | null
  expired: boolean
  claimed: boolean
}

/**
 * Server-side token lookup for the /claim/[token] page. claim_tokens has no
 * anon/member read policy (world-readable rows leaked every invite's token
 * and email) — possession of the token itself is the capability, and only
 * display-safe fields leave the server.
 */
export const getClaimTokenInfo = createOptionalAuthAction(
  async (_supabase, _user, input: { token: string }) => {
    const admin = makeAdminClient()

    const row = await getClaimTokenDal(admin, input.token)
    if (!row) return null

    // An invitation is read by someone outside the group, so the chapter goes
    // by its public (legal) name: "MIT Chapter of Sigma Nu". Any other group
    // keeps its own name with the chapter underneath.
    const chapter =
      row.groupName && row.orgName
        ? publicGroupName({
            groupName: row.groupIsPrimary ? row.groupName : (row.primaryGroupName ?? ''),
            isPrimary: true,
            orgName: row.orgName,
            legalName: row.orgLegalName,
            parentName: row.parentName,
          })
        : null

    return {
      personName: row.personName ?? 'Unknown',
      groupName: (row.groupIsPrimary ? chapter : row.groupName) ?? 'Unknown',
      groupContext: row.groupIsPrimary ? null : chapter,
      expired: new Date(row.expires_at) < new Date(),
      claimed: row.claimed_at != null,
    } satisfies ClaimTokenInfo
  }
)

// Optional-auth on purpose: claiming runs BEFORE persons.auth_user_id is linked,
// so the person-requiring authenticated helpers would reject the caller.
export const claimRecord = createOptionalAuthAction(
  async (_supabase, user, input: { token: string }) => {
    if (!user) {
      return { error: 'You must be signed in to claim an invite' }
    }

    const admin = makeAdminClient()

    const tokenRow = await getClaimTokenDal(admin, input.token)
    if (!tokenRow) {
      return { error: 'Invalid or expired invite link' }
    }

    if (tokenRow.claimed_at) {
      return { error: 'This invite has already been claimed' }
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      return { error: 'This invite has expired' }
    }

    // Bind the invite to the invited email — without this, anyone holding a
    // leaked token could attach any account to this member record.
    if ((user.email ?? '').toLowerCase() !== tokenRow.email.toLowerCase()) {
      return {
        error:
          'This invite was issued to a different email address. Sign in with the invited email, or ask your chapter admin to reissue the invite.',
      }
    }

    if (await isAuthUserLinkedDal(admin, user.id)) {
      return { error: 'Your account is already linked to a member record' }
    }

    const linked = await linkPersonToAuthUserDal(admin, tokenRow.person_id, user.id)
    if (!linked) {
      return { error: 'Failed to claim record. It may have already been claimed.' }
    }

    await markClaimTokenClaimedDal(admin, tokenRow.id)

    return { success: true }
  }
)
