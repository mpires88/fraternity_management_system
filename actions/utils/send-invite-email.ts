import { getClaimTokenDal } from '@/dal/claims'
import { issueMemberInviteDal } from '@/dal/members'
import { getPlatformSettingsDal } from '@/dal/platform-settings'
import { markInviteEmailedDal, sendEmailsDal } from '@/dal/site-email'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { inviteGroupLabel } from '@/lib/utils/group-names'
import { contactEmails } from '@/lib/utils/person-emails'
import { daysUntil, inviteEmail, inviteRecipients, templateFor } from '@/lib/utils/site-email'

/**
 * Emails an invite link that already exists. `to` is 'profile' for the
 * emails on the person's profile plus the invite's own, or 'invite' for
 * only the address the invite was made for (a request to join, where the
 * person told us which email they use now). Returns who it went to, or
 * null when it did not go. The caller has checked the platform switch.
 */
export async function emailInviteLink(
  admin: DbClient,
  token: string,
  to: 'profile' | 'invite'
): Promise<string[] | null> {
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '')
  const row = await getClaimTokenDal(admin, token)
  if (!base || !row || row.kind !== 'invite') return null
  const recipients =
    to === 'invite'
      ? inviteRecipients(row.email)
      : inviteRecipients(
          ...contactEmails({
            school_email: row.personSchoolEmail,
            personal_email: row.personPersonalEmail,
            ...row.personEmailPrefs,
          }),
          // the invite's own address: the school email unless the admin typed another
          row.email === row.personSchoolEmail?.toLowerCase() &&
            row.personEmailPrefs.school_email_inactive
            ? null
            : row.email
        )
  if (recipients.length === 0) return null
  const { product_name, email_templates } = await getPlatformSettingsDal(admin)
  const mail = inviteEmail(
    {
      personName: row.personName ?? '',
      groupName: inviteGroupLabel(row),
      productName: product_name,
      url: `${base}/claim/${token}`,
      daysLeft: daysUntil(row.expires_at),
    },
    templateFor(email_templates, 'invite')
  )
  const [sent] = await sendEmailsDal([{ ...mail, to: recipients }])
  if (!sent) return null
  await markInviteEmailedDal(admin, token)
  return recipients
}

export type InviteEmailResult =
  | { personId: string; sent: true; to: string[] }
  | { personId: string; sent: false; reason: string }

/**
 * Makes a fresh invite link for one person and emails it. One person's
 * failure is reported, not thrown, so the rest of a batch still goes.
 */
export async function inviteOneByEmail(
  supabase: DbClient,
  admin: DbClient,
  groupId: string,
  personId: string,
  extraEmail: string | null
): Promise<InviteEmailResult> {
  let token: string
  try {
    token = await issueMemberInviteDal(supabase, groupId, personId, extraEmail)
  } catch (e) {
    return {
      personId,
      sent: false,
      reason: e instanceof UserFacingError ? e.message : 'The invite link could not be made.',
    }
  }
  const to = await emailInviteLink(admin, token, 'profile')
  return to
    ? { personId, sent: true, to }
    : {
        personId,
        sent: false,
        reason: 'The email could not be sent. The link was made; copy it instead.',
      }
}
