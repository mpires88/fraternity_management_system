'use server'

import { createOptionalAuthAction, createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { emailInviteLink } from '@/actions/utils/send-invite-email'
import {
  decideJoinRequestDal,
  getJoinLinkInfoDal,
  getJoinRequestEmailDal,
  setJoinLinkDal,
  submitJoinRequestDal,
} from '@/dal/join-requests'
import { getFullAccessPersonIdsDal, getGroupPublicNameDal } from '@/dal/members'
import { notifyJoinRequest } from '@/dal/notification-triggers'
import { getPlatformSettingsDal, getSendableEmailsDal } from '@/dal/platform-settings'
import { sendEmailsDal } from '@/dal/site-email'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { declinedEmail, templateFor } from '@/lib/utils/site-email'
import {
  decideJoinRequestSchema,
  joinRequestSchema,
  setJoinLinkSchema,
} from '@/lib/validations/member'

/** Turn the group's open join link on or off, or replace its address. */
export const setJoinLink = createValidatedOrgAction(
  setJoinLinkSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can change the join link')
    return setJoinLinkDal(supabase, groupId, input.action)
  },
  { revalidatePaths: ['/members/requests'] }
)

/**
 * Link a request to a roster profile (returns the invite link to send to
 * the person) or decline it. The database checks the request is this
 * admin's group's and still waiting.
 */
export const decideJoinRequest = createValidatedOrgAction(
  decideJoinRequestSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can decide a request to join')
    const sendable = await getSendableEmailsDal(supabase)
    // Read before deciding: the note for a declined request goes to this address.
    const requestEmail =
      input.action === 'decline' && sendable.declined_emails
        ? await getJoinRequestEmailDal(supabase, groupId, input.requestId)
        : null
    const token = await decideJoinRequestDal(
      supabase,
      input.requestId,
      input.action,
      input.action === 'link' ? input.personId : null
    )
    // Emails only while the platform admin has that kind turned on.
    let emailed = false
    const admin = createServiceRoleClient()
    if (token && sendable.invite_emails) {
      emailed = (await emailInviteLink(admin, token, 'invite')) != null
    } else if (requestEmail) {
      const { product_name, email_templates } = await getPlatformSettingsDal(supabase)
      const mail = declinedEmail(
        { groupName: await getGroupPublicNameDal(admin, groupId), productName: product_name },
        templateFor(email_templates, 'declined')
      )
      emailed = (await sendEmailsDal([{ ...mail, to: [requestEmail] }]))[0] === true
    }
    return { claimPath: token ? `/claim/${token}` : null, emailed }
  },
  { revalidatePaths: ['/members/requests', '/members'] }
)

/**
 * The public form. The sender has no account, so this writes with the
 * service role; the database checks the link is on and limits how many
 * requests it takes. The answer never says whether a profile matched.
 */
export const submitJoinRequest = createOptionalAuthAction(
  async (_supabase, _user, input: Record<string, unknown>) => {
    const parsed = joinRequestSchema.safeParse(input)
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Check what you entered.' }
    }
    const { token, website, ...fields } = parsed.data
    // A filled-in hidden field means a robot: say thanks and keep nothing.
    if (website) return { ok: true }
    const admin = createServiceRoleClient()
    const result = await submitJoinRequestDal(admin, token, fields)
    if (result === 'ok') {
      // A new request: tell the group's admins (best effort; the request
      // is filed either way). Service role, since the sender has no account.
      const info = await getJoinLinkInfoDal(admin, token)
      if (info) {
        await notifyJoinRequest(
          admin,
          info.group_id,
          await getFullAccessPersonIdsDal(admin, info.group_id)
        )
      }
    }
    if (result === 'ok' || result === 'again') return { ok: true }
    return {
      error:
        result === 'closed'
          ? 'This link is no longer open. Ask an officer for the current one.'
          : result === 'busy'
            ? 'A lot of requests came in today. Please try again tomorrow.'
            : 'Check what you entered and try again.',
    }
  }
)
