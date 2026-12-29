'use server'

import { createOptionalAuthAction } from '@/actions/utils/action-helpers'
import { endAllSessionsDal } from '@/dal/account'
import {
  type ClaimTokenRow,
  createLoginDal,
  deleteLoginDal,
  getClaimTokenDal,
  hasLoginBeenUsedDal,
  isAuthUserLinkedDal,
  linkPersonToAuthUserDal,
  markClaimTokenClaimedDal,
  spendClaimTokenDal,
  takeOverLoginDal,
} from '@/dal/claims'
import { createServiceRoleClient as makeAdminClient } from '@/lib/supabase/service-role'
import { publicGroupName } from '@/lib/utils/group-names'
import {
  acceptedInviteEmails,
  INVITE_EMAIL_REFUSED,
  isAcceptedInviteEmail,
} from '@/lib/utils/member-invites'
import { acceptInviteSchema } from '@/lib/validations/member'

export type ClaimTokenInfo = {
  personName: string
  groupName: string
  /** Second line for a group that is not the chapter itself, e.g. the chapter's name. */
  groupContext: string | null
  expired: boolean
  claimed: boolean
  /** recovery: resets the sign-in of someone who already has an account */
  kind: 'invite' | 'recovery'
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
      kind: row.kind,
    } satisfies ClaimTokenInfo
  }
)

/** The invite's own email and the two on the profile it is for. */
function emailsFor(row: ClaimTokenRow): string[] {
  // An email marked as no longer used is not accepted: it would become the
  // sign-in email, and password resets would go to an inbox nobody opens.
  return acceptedInviteEmails({
    invite: row.email,
    school: row.personEmailPrefs.school_email_inactive ? null : row.personSchoolEmail,
    personal: row.personEmailPrefs.personal_email_inactive ? null : row.personPersonalEmail,
    notUsed: [
      row.personEmailPrefs.school_email_inactive ? row.personSchoolEmail : null,
      row.personEmailPrefs.personal_email_inactive ? row.personPersonalEmail : null,
    ],
  })
}

/**
 * "Create my account" on the invitation page. The link plus one of the
 * emails the chapter holds for the person is what proves who they are, so
 * the account is made (or, for a login the roster import made that nobody
 * has ever used, handed over) on the server and needs no confirmation
 * email. A login that has been used is never touched.
 */
export const acceptInvite = createOptionalAuthAction(
  async (_supabase, _user, input: { token: string; email: string; password: string }) => {
    const parsed = acceptInviteSchema.safeParse(input)
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Check your email and password.' }
    }
    const { token, password } = parsed.data
    const email = parsed.data.email.toLowerCase()
    const admin = makeAdminClient()

    const row = await getClaimTokenDal(admin, token)
    if (!row) return { error: 'Invalid or expired invite link' }
    if (row.claimed_at) return { error: 'This invite has already been used' }
    if (new Date(row.expires_at) < new Date()) return { error: 'This invite has expired' }
    if (row.kind === 'recovery') {
      // Resets a login that HAS been used, so it is stricter than an
      // invite: only the email the admin addressed it to.
      if (
        !isAcceptedInviteEmail(
          email,
          acceptedInviteEmails({ invite: row.email, school: null, personal: null })
        )
      ) {
        return {
          error:
            'That is not the email this link was made for. Use the email you gave your officer.',
        }
      }
      if (!row.personAuthUserId) return { error: 'Invalid or expired link' }
      if (!(await spendClaimTokenDal(admin, row.id))) {
        return { error: 'This link has already been used' }
      }
      if (!(await takeOverLoginDal(admin, row.personAuthUserId, email, password))) {
        return {
          error:
            'We could not reset your sign-in. That email may belong to another account. Ask an officer for a new link.',
        }
      }
      // Whoever was signed in with the old email and password is put out.
      // The page signs the owner in afresh right after this.
      await endAllSessionsDal(admin, row.personAuthUserId)
      return { success: true }
    }

    if (!isAcceptedInviteEmail(email, emailsFor(row))) return { error: INVITE_EMAIL_REFUSED }

    if (row.personAuthUserId) {
      if (await hasLoginBeenUsedDal(admin, row.personAuthUserId)) {
        return {
          error:
            'This profile already has an account that has been used. Go to sign in and choose "Forgot your password?".',
        }
      }
      if (!(await spendClaimTokenDal(admin, row.id))) {
        return { error: 'This invite has already been used' }
      }
      if (!(await takeOverLoginDal(admin, row.personAuthUserId, email, password))) {
        return { error: 'We could not set up your account. Ask an officer for a new link.' }
      }
      return { success: true }
    }

    const created = await createLoginDal(admin, email, password)
    if ('problem' in created) return { error: created.problem }
    const linked = await linkPersonToAuthUserDal(admin, row.person_id, created.id)
    if (!linked) {
      await deleteLoginDal(admin, created.id)
      return { error: 'This invite has already been used' }
    }
    await spendClaimTokenDal(admin, row.id)
    return { success: true }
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

    // A recovery link resets a sign-in; it never attaches another account.
    if (tokenRow.kind === 'recovery') {
      return { error: 'This link resets a sign-in. Sign out, then open it again.' }
    }

    // Bind the invite to the invited email — without this, anyone holding a
    // leaked token could attach any account to this member record.
    if (!isAcceptedInviteEmail(user.email ?? '', emailsFor(tokenRow))) {
      return { error: INVITE_EMAIL_REFUSED }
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
