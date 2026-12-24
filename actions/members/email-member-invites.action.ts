'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { type InviteEmailResult, inviteOneByEmail } from '@/actions/utils/send-invite-email'
import { getMemberLoginStatesDal } from '@/dal/members'
import { getSendableEmailsDal } from '@/dal/platform-settings'
import { UserFacingError } from '@/lib/errors'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { emailMemberInvitesSchema } from '@/lib/validations/member'

/**
 * Emails invite links to the members an admin picked: each gets a fresh
 * link at the emails on their profile. Only while the platform admin has
 * invite emails turned on. People who have signed in are skipped.
 */
export const emailMemberInvites = createValidatedOrgAction(
  emailMemberInvitesSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can invite members')
    if (!(await getSendableEmailsDal(supabase)).invite_emails) {
      throw new UserFacingError('Invite emails are turned off. Copy the invite link instead.')
    }
    const logins = new Map(
      (await getMemberLoginStatesDal(supabase, groupId)).map((l) => [l.person_id, l.state])
    )
    const admin = createServiceRoleClient()
    const extra = input.personIds.length === 1 ? (input.email ?? null) : null
    const results: InviteEmailResult[] = []
    for (const personId of [...new Set(input.personIds)]) {
      const state = logins.get(personId)
      if (!state) {
        results.push({ personId, sent: false, reason: 'Not a member of this group.' })
      } else if (state === 'signed_in') {
        results.push({ personId, sent: false, reason: 'Has already signed in.' })
      } else {
        results.push(await inviteOneByEmail(supabase, admin, groupId, personId, extra))
      }
    }
    return { results }
  },
  { revalidatePaths: ['/members'] }
)
