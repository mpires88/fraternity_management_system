import { PRODUCT_NAME } from '@/lib/constants/product'

export const NOTIFICATION_TYPES = {
  REQUIREMENT_ASSIGNED: 'requirement_assigned',
  SUBMISSION_TO_VERIFY: 'submission_to_verify',
  PROGRESS_APPROVED: 'progress_approved',
  ENTRY_TO_CONFIRM: 'entry_to_confirm',
  ENTRY_ANSWERED: 'entry_answered',
  DUE_SOON: 'due_soon',
  EXCUSE_REQUESTED: 'excuse_requested',
  EXCUSE_ANSWERED: 'excuse_answered',
  AGENDA_REQUEST_ANSWERED: 'agenda_request_answered',
  MINUTES_DUE: 'minutes_due',
  MINUTES_PUBLISHED: 'minutes_published',
  JOIN_REQUEST: 'join_request',
  ACCOUNT_RECOVERY: 'account_recovery',
  AWARD_GIVEN: 'award_given',
  REQUIREMENT_CHANGE_PROPOSED: 'requirement_change_proposed',
  REQUIREMENT_CHANGE_DECIDED: 'requirement_change_decided',
  REQUIREMENT_CHANGED: 'requirement_changed',
  REVIEW_REFERRED: 'review_referred',
  REVIEW_CASE_OPENED: 'review_case_opened',
  REVIEW_DECIDED: 'review_decided',
  POLL_PUBLISHED: 'poll_published',
  POLL_CLOSED: 'poll_closed',
  DOCUMENT_IN_REVIEW: 'document_in_review',
  BUDGET_PROPOSAL_SUBMITTED: 'budget_proposal_submitted',
  BUDGET_RETURNED: 'budget_returned',
  BUDGET_RATIFIED: 'budget_ratified',
  REIMBURSEMENT_SUBMITTED: 'reimbursement_submitted',
  REIMBURSEMENT_TO_TREASURER: 'reimbursement_to_treasurer',
  REIMBURSEMENT_RESOLVED: 'reimbursement_resolved',
  ISSUE_REPORTED: 'issue_reported',
  ISSUE_STATUS_CHANGED: 'issue_status_changed',
  ISSUE_ASSIGNED: 'issue_assigned',
  ISSUE_ESCALATED: 'issue_escalated',
  SIGNATURE_REQUESTED: 'signature_requested',
  DOCUMENT_SIGNED: 'document_signed',
  DOCUMENT_FULLY_SIGNED: 'document_fully_signed',
  SIGNATURE_DECLINED: 'signature_declined',
} as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES]

/** Sender for outbound email — shared by the mailer and the integrations status page. */
export const EMAIL_FROM = `${PRODUCT_NAME} <notifications@notifications.example.com>`
