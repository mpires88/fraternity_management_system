import { getGroupSlugPathDal } from '@/dal/orgs'
import { deliverPushDal } from '@/dal/push'
import type { DbClient } from '@/dal/types'
import { NOTIFICATION_TYPES } from '@/lib/constants/notifications'
import { logger } from '@/lib/logging'
import type { Database } from '@/lib/supabase/types'
import { buildGroupHref } from '@/lib/utils/hrefs'
import { minutesReminderTitle, type ReminderKind } from '@/lib/utils/minutes-deadline'

const log = logger.child({ feature: 'notifications' })

type NotificationInsert = Database['public']['Tables']['notifications']['Insert']

/**
 * Notifications are best-effort: a failed insert must not fail the action
 * that triggered it, but it must not vanish either (an RLS rejection here is
 * how the cross-group delivery bug stayed hidden — recurring finding #3).
 */
async function insertNotifications(
  supabase: DbClient,
  rows: NotificationInsert | NotificationInsert[]
): Promise<void> {
  const list = Array.isArray(rows) ? rows : [rows]
  if (list.length === 0) return
  const { error } = await supabase.from('notifications').insert(list)
  if (error) {
    log.error(error, { type: list[0]?.type, groupId: list[0]?.group_id, count: list.length })
    return
  }
  // The same news to the phones of people who asked for it (Phase 27.3).
  // Does nothing unless the site switch is on and the server has its keys.
  await deliverPushDal(list)
}

/**
 * All notification hrefs must be group-prefixed (/[code]/[group]/…) —
 * the trigger resolves the group's slug path itself so call sites only pass a
 * feature path like '/requirements'.
 */
async function resolveHref(
  supabase: DbClient,
  groupId: string,
  featurePath: string
): Promise<string> {
  const path = await getGroupSlugPathDal(supabase, groupId)
  return path ? buildGroupHref(path, featurePath) : featurePath
}

export async function notifyRequirementAssigned(
  supabase: DbClient,
  groupId: string,
  requirementTitle: string,
  featurePath: string,
  personIds: string[]
) {
  if (personIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = personIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REQUIREMENT_ASSIGNED,
    group_key: `${NOTIFICATION_TYPES.REQUIREMENT_ASSIGNED}:${groupId}`,
    title: `New requirement: ${requirementTitle}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

/**
 * One notice per person when requirements are published (Phase 20.5a): the
 * title when it is a single requirement, a count otherwise. A late addition
 * carries its reason.
 */
export async function notifyRequirementsPublished(
  supabase: DbClient,
  groupId: string,
  featurePath: string,
  titlesByPerson: Map<string, string[]>,
  lateReason: string | null
) {
  if (titlesByPerson.size === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const suffix = lateReason ? ` Added because: ${lateReason}` : ''
  const rows = [...titlesByPerson].map(([personId, titles]) => ({
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REQUIREMENT_ASSIGNED,
    group_key: `${NOTIFICATION_TYPES.REQUIREMENT_ASSIGNED}:${groupId}`,
    title:
      (titles.length === 1
        ? `New requirement: ${titles[0]}.`
        : `${titles.length} new requirements for you.`) + suffix,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifySubmissionToVerify(
  supabase: DbClient,
  groupId: string,
  submitterName: string,
  requirementTitle: string,
  featurePath: string,
  officerPersonIds: string[]
) {
  if (officerPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = officerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.SUBMISSION_TO_VERIFY,
    group_key: `${NOTIFICATION_TYPES.SUBMISSION_TO_VERIFY}:${groupId}`,
    title: `${submitterName} submitted "${requirementTitle}" for verification`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyPollPublished(
  supabase: DbClient,
  groupId: string,
  pollTitle: string,
  featurePath: string,
  participantPersonIds: string[]
) {
  if (participantPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = participantPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.POLL_PUBLISHED,
    group_key: `${NOTIFICATION_TYPES.POLL_PUBLISHED}:${groupId}`,
    title: `Vote open: ${pollTitle}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyPollClosed(
  supabase: DbClient,
  groupId: string,
  pollTitle: string,
  featurePath: string,
  participantPersonIds: string[]
) {
  if (participantPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = participantPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.POLL_CLOSED,
    group_key: `${NOTIFICATION_TYPES.POLL_CLOSED}:${groupId}`,
    title: `Results ready: ${pollTitle}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyDocumentInReview(
  supabase: DbClient,
  groupId: string,
  documentTitle: string,
  featurePath: string,
  personIds: string[]
) {
  if (personIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = personIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.DOCUMENT_IN_REVIEW,
    group_key: `${NOTIFICATION_TYPES.DOCUMENT_IN_REVIEW}:${groupId}`,
    title: `Ready for review: ${documentTitle}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyBudgetProposalSubmitted(
  supabase: DbClient,
  groupId: string,
  positionName: string,
  featurePath: string,
  treasurerPersonIds: string[]
) {
  if (treasurerPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = treasurerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.BUDGET_PROPOSAL_SUBMITTED,
    group_key: `${NOTIFICATION_TYPES.BUDGET_PROPOSAL_SUBMITTED}:${groupId}`,
    title: `Budget proposal submitted: ${positionName}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyBudgetReturned(
  supabase: DbClient,
  groupId: string,
  budgetTitle: string,
  featurePath: string,
  holderPersonId: string
) {
  await insertNotifications(supabase, {
    person_id: holderPersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.BUDGET_RETURNED,
    title: `Your proposal was returned: ${budgetTitle}`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

export async function notifyBudgetRatified(
  supabase: DbClient,
  groupId: string,
  budgetTitle: string,
  featurePath: string,
  personIds: string[]
) {
  if (personIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = personIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.BUDGET_RATIFIED,
    group_key: `${NOTIFICATION_TYPES.BUDGET_RATIFIED}:${groupId}`,
    title: `Budget ratified: ${budgetTitle}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyReimbursementSubmitted(
  supabase: DbClient,
  groupId: string,
  submitterName: string,
  featurePath: string,
  officerPersonIds: string[]
) {
  if (officerPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = officerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REIMBURSEMENT_SUBMITTED,
    group_key: `${NOTIFICATION_TYPES.REIMBURSEMENT_SUBMITTED}:${groupId}`,
    title: `${submitterName} submitted a reimbursement request`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

/** The treasurer returned an approved request for the officer to re-file. */
export async function notifyReimbursementSentBack(
  supabase: DbClient,
  groupId: string,
  featurePath: string,
  officerPersonIds: string[]
) {
  if (officerPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = officerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REIMBURSEMENT_SUBMITTED,
    title: 'The treasurer sent a reimbursement back for you to re-check its budget lines',
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyReimbursementToTreasurer(
  supabase: DbClient,
  groupId: string,
  submitterName: string,
  featurePath: string,
  treasurerPersonIds: string[]
) {
  if (treasurerPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const rows = treasurerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REIMBURSEMENT_TO_TREASURER,
    group_key: `${NOTIFICATION_TYPES.REIMBURSEMENT_TO_TREASURER}:${groupId}`,
    title: `Reimbursement approved for ${submitterName} — ready for payout`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyReimbursementResolved(
  supabase: DbClient,
  groupId: string,
  resolution: 'reimbursed' | 'credited' | 'rejected',
  featurePath: string,
  submitterPersonId: string
) {
  const labels = {
    reimbursed: 'Your reimbursement has been paid out',
    credited: 'Your reimbursement was applied as a credit',
    rejected: 'Your reimbursement request was declined',
  }

  await insertNotifications(supabase, {
    person_id: submitterPersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REIMBURSEMENT_RESOLVED,
    title: labels[resolution],
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

export async function notifyProgressApproved(
  supabase: DbClient,
  groupId: string,
  personId: string,
  requirementTitle: string,
  featurePath: string
) {
  await insertNotifications(supabase, {
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.PROGRESS_APPROVED,
    title: `Your progress on "${requirementTitle}" was approved`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

/** A member named someone on an entry: ask that person to confirm it. */
export async function notifyEntryToConfirm(
  supabase: DbClient,
  groupId: string,
  namedPersonId: string,
  loggerName: string,
  requirementTitle: string,
  featurePath: string
) {
  await insertNotifications(supabase, {
    person_id: namedPersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.ENTRY_TO_CONFIRM,
    title: `${loggerName} named you on "${requirementTitle}". Please confirm it`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

/** The member named answered: tell the member who logged the entry. */
export async function notifyEntryAnswered(
  supabase: DbClient,
  groupId: string,
  loggerPersonId: string,
  namedName: string,
  requirementTitle: string,
  confirmed: boolean,
  featurePath: string
) {
  await insertNotifications(supabase, {
    person_id: loggerPersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.ENTRY_ANSWERED,
    title: confirmed
      ? `${namedName} confirmed your entry on "${requirementTitle}"`
      : `${namedName} did not confirm your entry on "${requirementTitle}". It was removed`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

/** A member asked to be excused: tell the admins and the chair. */
export async function notifyExcuseRequested(
  supabase: DbClient,
  groupId: string,
  requesterName: string,
  requirementTitle: string,
  featurePath: string,
  officerPersonIds: string[]
) {
  if (officerPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  await insertNotifications(
    supabase,
    officerPersonIds.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type: NOTIFICATION_TYPES.EXCUSE_REQUESTED,
      group_key: `${NOTIFICATION_TYPES.EXCUSE_REQUESTED}:${groupId}`,
      title: `${requesterName} asked to be excused from "${requirementTitle}"`,
      href,
    }))
  )
}

/** Phase 20.5b: someone is asked to decide (or vote on) a change proposal. */
export async function notifyChangeProposed(
  supabase: DbClient,
  groupId: string,
  requirementTitle: string,
  ask: 'decide' | 'vote' | 'tie',
  featurePath: string,
  personIds: string[]
) {
  if (personIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const title =
    ask === 'vote'
      ? `Your vote is needed: a change to "${requirementTitle}"`
      : ask === 'tie'
        ? `The board vote on "${requirementTitle}" is tied. It is yours to decide.`
        : `A change to "${requirementTitle}" is waiting for your decision`
  await insertNotifications(
    supabase,
    personIds.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type: NOTIFICATION_TYPES.REQUIREMENT_CHANGE_PROPOSED,
      group_key: `${NOTIFICATION_TYPES.REQUIREMENT_CHANGE_PROPOSED}:${groupId}`,
      title,
      href,
    }))
  )
}

/** Whoever proposed a change hears how it ended. */
export async function notifyChangeDecided(
  supabase: DbClient,
  groupId: string,
  personId: string,
  requirementTitle: string,
  outcome: 'approved' | 'declined',
  featurePath: string
) {
  const href = await resolveHref(supabase, groupId, featurePath)
  await insertNotifications(supabase, {
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REQUIREMENT_CHANGE_DECIDED,
    group_key: `${NOTIFICATION_TYPES.REQUIREMENT_CHANGE_DECIDED}:${groupId}`,
    title:
      outcome === 'approved'
        ? `Your change to "${requirementTitle}" was approved`
        : `Your change to "${requirementTitle}" was turned down`,
    href,
  })
}

/** Members who hold a requirement that an approved proposal changed, with the reason. */
export async function notifyRequirementChanged(
  supabase: DbClient,
  groupId: string,
  requirementTitle: string,
  reason: string,
  featurePath: string,
  personIds: string[]
) {
  if (personIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  await insertNotifications(
    supabase,
    personIds.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type: NOTIFICATION_TYPES.REQUIREMENT_CHANGED,
      group_key: `${NOTIFICATION_TYPES.REQUIREMENT_CHANGED}:${groupId}`,
      title: `"${requirementTitle}" was changed. Reason: ${reason}`,
      href,
    }))
  )
}

/** The member's request was granted or declined, or an officer excused them. */
export async function notifyExcuseAnswered(
  supabase: DbClient,
  groupId: string,
  personId: string,
  requirementTitle: string,
  outcome: 'excused' | 'declined',
  featurePath: string
) {
  await insertNotifications(supabase, {
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.EXCUSE_ANSWERED,
    title:
      outcome === 'excused'
        ? `You were excused from "${requirementTitle}"`
        : `Your request to be excused from "${requirementTitle}" was declined`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

/** Tells a member what became of their request for agenda time. */
export async function notifyAgendaRequestAnswered(
  supabase: DbClient,
  groupId: string,
  personId: string,
  requestTitle: string,
  accepted: boolean,
  featurePath: string
) {
  await insertNotifications(supabase, {
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.AGENDA_REQUEST_ANSWERED,
    title: accepted
      ? `"${requestTitle}" is on the agenda`
      : `Your agenda request "${requestTitle}" was declined`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

/** Tells the people who can read a meeting's minutes that they are published. */
export async function notifyMinutesPublished(
  supabase: DbClient,
  groupId: string,
  eventId: string,
  meetingTitle: string,
  personIds: string[]
) {
  if (personIds.length === 0) return
  const href = await resolveHref(supabase, groupId, `/events/${eventId}`)
  await insertNotifications(
    supabase,
    personIds.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type: NOTIFICATION_TYPES.MINUTES_PUBLISHED,
      group_key: `${NOTIFICATION_TYPES.MINUTES_PUBLISHED}:${eventId}`,
      title: `The minutes of "${meetingTitle}" are published`,
      href,
    }))
  )
}

/** The publishing-deadline reminders the daily run decided on. */
export async function notifyMinutesReminders(
  supabase: DbClient,
  rows: {
    event_id: string
    group_id: string
    title: string
    person_id: string
    kind: ReminderKind
  }[]
) {
  const hrefs = new Map<string, string>()
  for (const row of rows) {
    if (!hrefs.has(row.event_id)) {
      hrefs.set(row.event_id, await resolveHref(supabase, row.group_id, `/events/${row.event_id}`))
    }
  }
  await insertNotifications(
    supabase,
    rows.map((row) => ({
      person_id: row.person_id,
      group_id: row.group_id,
      type: NOTIFICATION_TYPES.MINUTES_DUE,
      group_key: `${NOTIFICATION_TYPES.MINUTES_DUE}:${row.event_id}`,
      title: minutesReminderTitle(row.kind, row.title),
      href: hrefs.get(row.event_id),
    }))
  )
}

// ── Issues ─────────────────────────────────────────────────────────────────

export async function notifyIssueReported(
  supabase: DbClient,
  groupId: string,
  issueTitle: string,
  priority: string,
  featurePath: string,
  managerPersonIds: string[]
) {
  if (managerPersonIds.length === 0) return

  const href = await resolveHref(supabase, groupId, featurePath)
  const prefix = priority === 'emergency' ? '🚨 EMERGENCY: ' : ''
  const rows = managerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.ISSUE_REPORTED,
    group_key: `${NOTIFICATION_TYPES.ISSUE_REPORTED}:${groupId}`,
    title: `${prefix}New issue reported: ${issueTitle}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

export async function notifyIssueStatusChanged(
  supabase: DbClient,
  groupId: string,
  issueTitle: string,
  newStatus: string,
  featurePath: string,
  reporterPersonId: string
) {
  const labels: Record<string, string> = {
    acknowledged: 'acknowledged',
    in_progress: 'in progress',
    resolved: 'resolved',
    wont_fix: "closed (won't fix)",
  }

  await insertNotifications(supabase, {
    person_id: reporterPersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.ISSUE_STATUS_CHANGED,
    title: `Your issue "${issueTitle}" is now ${labels[newStatus] ?? newStatus}`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

export async function notifyIssueAssigned(
  supabase: DbClient,
  groupId: string,
  issueTitle: string,
  featurePath: string,
  assigneePersonId: string
) {
  await insertNotifications(supabase, {
    person_id: assigneePersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.ISSUE_ASSIGNED,
    title: `You've been assigned: ${issueTitle}`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

// ── Document signing ───────────────────────────────────────────────────────

export async function notifySignatureRequested(
  supabase: DbClient,
  groupId: string,
  documentTitle: string,
  signerPersonIds: string[]
) {
  if (signerPersonIds.length === 0) return
  const href = await resolveHref(supabase, groupId, '/documents')
  const rows = signerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.SIGNATURE_REQUESTED,
    title: `Your signature is requested: ${documentTitle}`,
    href,
  }))
  await insertNotifications(supabase, rows)
}

export async function notifyDocumentSigned(
  supabase: DbClient,
  groupId: string,
  documentTitle: string,
  signerName: string,
  creatorPersonId: string
) {
  await insertNotifications(supabase, {
    person_id: creatorPersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.DOCUMENT_SIGNED,
    group_key: `${NOTIFICATION_TYPES.DOCUMENT_SIGNED}:${groupId}`,
    title: `${signerName} signed: ${documentTitle}`,
    href: await resolveHref(supabase, groupId, '/documents'),
  })
}

export async function notifyDocumentFullySigned(
  supabase: DbClient,
  groupId: string,
  documentTitle: string,
  personIds: string[]
) {
  if (personIds.length === 0) return
  const href = await resolveHref(supabase, groupId, '/documents')
  const rows = [...new Set(personIds)].map((pid) => ({
    person_id: pid,
    group_id: groupId,
    type: NOTIFICATION_TYPES.DOCUMENT_FULLY_SIGNED,
    title: `Fully signed: ${documentTitle}`,
    href,
  }))
  await insertNotifications(supabase, rows)
}

export async function notifySignatureDeclined(
  supabase: DbClient,
  groupId: string,
  documentTitle: string,
  signerName: string,
  creatorPersonId: string
) {
  await insertNotifications(supabase, {
    person_id: creatorPersonId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.SIGNATURE_DECLINED,
    title: `${signerName} declined to sign: ${documentTitle}`,
    href: await resolveHref(supabase, groupId, '/documents'),
  })
}

export async function notifyIssueEscalated(
  supabase: DbClient,
  escalatedToGroupId: string,
  issueTitle: string,
  fromGroupName: string,
  featurePath: string,
  managerPersonIds: string[]
) {
  if (managerPersonIds.length === 0) return

  const href = await resolveHref(supabase, escalatedToGroupId, featurePath)
  const rows = managerPersonIds.map((pid) => ({
    person_id: pid,
    group_id: escalatedToGroupId,
    type: NOTIFICATION_TYPES.ISSUE_ESCALATED,
    group_key: `${NOTIFICATION_TYPES.ISSUE_ESCALATED}:${escalatedToGroupId}`,
    title: `Issue passed up from ${fromGroupName}: ${issueTitle}`,
    href,
  }))

  await insertNotifications(supabase, rows)
}

/** Phase 20.10: a member was referred to the review committee. Tell them. */
export async function notifyReviewReferred(
  supabase: DbClient,
  groupId: string,
  personId: string,
  committeeName: string,
  featurePath: string
) {
  await insertNotifications(supabase, {
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REVIEW_REFERRED,
    title: `An overdue requirement was referred to the ${committeeName}. See what is unfinished`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

/** Phase 20.10: tell the committee there are cases waiting for it. */
export async function notifyReviewCaseOpened(
  supabase: DbClient,
  groupId: string,
  count: number,
  featurePath: string,
  committeePersonIds: string[]
) {
  if (committeePersonIds.length === 0 || count <= 0) return
  const href = await resolveHref(supabase, groupId, featurePath)
  await insertNotifications(
    supabase,
    committeePersonIds.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type: NOTIFICATION_TYPES.REVIEW_CASE_OPENED,
      group_key: `${NOTIFICATION_TYPES.REVIEW_CASE_OPENED}:${groupId}`,
      title:
        count === 1
          ? 'A case is waiting for the review committee'
          : `${count} cases are waiting for the review committee`,
      href,
    }))
  )
}

/** Phase 20.10: the committee recorded a decision. Tell the member. */
export async function notifyReviewDecided(
  supabase: DbClient,
  groupId: string,
  personId: string,
  committeeName: string,
  featurePath: string
) {
  await insertNotifications(supabase, {
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.REVIEW_DECIDED,
    title: `The ${committeeName} recorded a decision on your case`,
    href: await resolveHref(supabase, groupId, featurePath),
  })
}

/**
 * Tells a group's admins that someone asked to join through the open link.
 * The sender has no account, so this is always called with the
 * service-role client. The title names nobody: what a stranger typed into
 * a public form does not belong in a notification.
 */
export async function notifyJoinRequest(admin: DbClient, groupId: string, adminIds: string[]) {
  if (adminIds.length === 0) return
  const href = await resolveHref(admin, groupId, '/members/requests')
  await insertNotifications(
    admin,
    adminIds.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type: NOTIFICATION_TYPES.JOIN_REQUEST,
      group_key: `${NOTIFICATION_TYPES.JOIN_REQUEST}:${groupId}`,
      title: 'Someone asked to join. Review their request.',
      href,
    }))
  )
}

/**
 * Tells the member and the group's other admins that a recovery link was
 * made for the member's sign-in. Service-role client: the admin who made
 * it cannot write someone else's notification, and should not be the only
 * one who knows.
 */
export async function notifyRecoveryLinkMade(
  admin: DbClient,
  groupId: string,
  memberId: string,
  personIds: string[]
) {
  if (personIds.length === 0) return
  const { data } = await admin.from('persons').select('full_name').eq('id', memberId).maybeSingle()
  const name = data?.full_name ?? 'a member'
  const href = await resolveHref(admin, groupId, `/members/${memberId}`)
  await insertNotifications(
    admin,
    personIds.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type: NOTIFICATION_TYPES.ACCOUNT_RECOVERY,
      title:
        pid === memberId
          ? 'An officer made a link to reset your sign-in. If you did not ask for it, tell another officer.'
          : `A link to reset ${name}'s sign-in was made`,
      href,
    }))
  )
}

/**
 * Tells a member they were given an award (Phase 26.2b). Sent with the
 * service-role client: the giver cannot write someone else's notification.
 */
export async function notifyAwardGiven(
  admin: DbClient,
  groupId: string,
  personId: string,
  awardTypeId: string,
  year: number
) {
  const { data } = await (admin as unknown as { from: (t: string) => ReturnType<DbClient['from']> })
    .from('award_types')
    .select('name')
    .eq('id', awardTypeId)
    .eq('group_id', groupId)
    .maybeSingle()
  const name = (data as { name?: string } | null)?.name
  if (!name) return
  await insertNotifications(admin, {
    person_id: personId,
    group_id: groupId,
    type: NOTIFICATION_TYPES.AWARD_GIVEN,
    title: `You were given an award: ${name} (${year})`,
    href: await resolveHref(admin, groupId, '/members/awards'),
  })
}

// ── Chores (Phase 29.6) ────────────────────────────────────────────────────

type ChoreNoticeType =
  | typeof NOTIFICATION_TYPES.CHORE_REMINDER
  | typeof NOTIFICATION_TYPES.CHORE_UPDATE
  | typeof NOTIFICATION_TYPES.CHORE_TO_CHECK
  | typeof NOTIFICATION_TYPES.CHORE_UP_FOR_GRABS
  | typeof NOTIFICATION_TYPES.CHORE_SWAP

/**
 * One chore notice to each person, linking to the group's Chores page. The
 * people are always in the chore's own group, so the actor's client can
 * deliver it; the timer passes the service-role client.
 */
export async function notifyChore(
  supabase: DbClient,
  groupId: string,
  personIds: string[],
  type: ChoreNoticeType,
  title: string
) {
  const ids = [...new Set(personIds)]
  if (ids.length === 0) return
  const href = await resolveHref(supabase, groupId, '/housing/chores')
  await insertNotifications(
    supabase,
    ids.map((pid) => ({
      person_id: pid,
      group_id: groupId,
      type,
      group_key: `${type}:${groupId}`,
      title,
      href,
    }))
  )
}
