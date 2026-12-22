/**
 * Change proposals (Phase 20.5b). Once a requirement is published and its
 * fix window is over, making it harder, or adding a requirement to a term
 * that is already published, is a proposal with a reason. The presiding
 * officer or a vote of the executive board approves it (a group setting).
 * The database decides everything (migration 20261221000012); this module
 * only puts a proposal into words for the screen and for notices.
 */

import type { LockedRules } from '@/lib/utils/requirement-stage'
import type { BoardTieRule, BoardVoteRule, ChangeApprover } from '@/lib/utils/settings'

export type ProposalStatus = 'pending' | 'approved' | 'declined' | 'withdrawn'
export type ProposalVote = 'yes' | 'no' | 'abstain'

/** The new values a 'change' proposal carries: only what differs. */
export type ProposalChanges = Partial<LockedRules>

export type ChangeProposal = {
  id: string
  requirement_id: string
  kind: 'publish' | 'change'
  changes: ProposalChanges
  /** The rules when it was proposed; null on proposals made before that was kept. */
  previous: LockedRules | null
  reason: string
  approver: ChangeApprover
  vote_rule: BoardVoteRule
  tie_rule: BoardTieRule
  status: ProposalStatus
  /** A tied board vote that waits for the presiding officer. */
  tied: boolean
  proposed_by: string
  created_at: string
  decided_at: string | null
  decision_note: string | null
}

export const APPROVER_LABELS: Record<ChangeApprover, string> = {
  presiding_officer: 'The presiding officer',
  exec_board: 'A vote of the executive board',
}

export const VOTE_RULE_LABELS: Record<BoardVoteRule, string> = {
  majority_all: 'More than half of the whole board',
  majority_voting: 'More yes than no among those who vote',
  two_thirds: 'Two thirds of those who vote',
  unanimous: 'Everyone who votes says yes',
}

export const TIE_RULE_LABELS: Record<BoardTieRule, string> = {
  fails: 'The proposal fails',
  presiding_decides: 'The presiding officer decides',
}

/** Only the rules that differ from the requirement as it stands. */
export function changedRules(before: LockedRules, after: LockedRules): ProposalChanges {
  const out: ProposalChanges = {}
  const time = (iso: string | null) => (iso ? new Date(iso).getTime() : null)
  if (time(before.due_at) !== time(after.due_at)) out.due_at = after.due_at
  if (time(before.occurs_at) !== time(after.occurs_at)) out.occurs_at = after.occurs_at
  if (before.amount_cents !== after.amount_cents) out.amount_cents = after.amount_cents
  if (before.quota_target !== after.quota_target) out.quota_target = after.quota_target
  if (before.requires_verification !== after.requires_verification) {
    out.requires_verification = after.requires_verification
  }
  return out
}

export type ChangeLine = { label: string; from: string; to: string }

type Describe = {
  /** Shows a stored instant as a chapter date. */
  date: (iso: string) => string
  quotaUnit?: string | null
}

const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`

/**
 * What a proposal's "from" values are read from: the requirement as it stands
 * while the proposal is open, and the rules as they were once it is decided
 * (an approved change has already replaced them on the requirement).
 */
export function proposalBefore<T extends LockedRules>(
  proposal: Pick<ChangeProposal, 'status' | 'previous'>,
  current: T
): T {
  if (proposal.status === 'pending' || !proposal.previous) return current
  return { ...current, ...proposal.previous }
}

/** A proposal's changes as "label: from → to" lines, for the card and the notice. */
export function describeChanges(
  before: LockedRules,
  changes: ProposalChanges,
  { date, quotaUnit }: Describe
): ChangeLine[] {
  const lines: ChangeLine[] = []
  const unit = quotaUnit ? ` ${quotaUnit}` : ''
  if ('due_at' in changes) {
    lines.push({
      label: 'Due date',
      from: before.due_at ? date(before.due_at) : 'None',
      to: changes.due_at ? date(changes.due_at) : 'None',
    })
  }
  if ('occurs_at' in changes) {
    lines.push({
      label: 'Event date',
      from: before.occurs_at ? date(before.occurs_at) : 'None',
      to: changes.occurs_at ? date(changes.occurs_at) : 'None',
    })
  }
  if ('amount_cents' in changes) {
    lines.push({
      label: 'Amount',
      from: before.amount_cents === null ? 'None' : dollars(before.amount_cents),
      to:
        changes.amount_cents === null || changes.amount_cents === undefined
          ? 'None'
          : dollars(changes.amount_cents),
    })
  }
  if ('quota_target' in changes) {
    lines.push({
      label: 'Target',
      from: before.quota_target === null ? 'None' : `${before.quota_target}${unit}`,
      to:
        changes.quota_target === null || changes.quota_target === undefined
          ? 'None'
          : `${changes.quota_target}${unit}`,
    })
  }
  if ('requires_verification' in changes) {
    lines.push({
      label: 'Officer confirmation',
      from: before.requires_verification ? 'On' : 'Off',
      to: changes.requires_verification ? 'On' : 'Off',
    })
  }
  return lines
}

export type VoteTally = { voters: number; yes: number; no: number; abstain: number }

/** Counts the votes of the people who have a vote on the board right now. */
export function tallyVotes(
  voterIds: string[],
  votes: { person_id: string; vote: ProposalVote }[]
): VoteTally {
  const voters = new Set(voterIds)
  const tally: VoteTally = { voters: voters.size, yes: 0, no: 0, abstain: 0 }
  const seen = new Set<string>()
  for (const v of votes) {
    if (!voters.has(v.person_id) || seen.has(v.person_id)) continue
    seen.add(v.person_id)
    tally[v.vote]++
  }
  return tally
}

/** "2 yes, 1 no · 3 of 5 have voted". */
export function tallyLabel(t: VoteTally): string {
  const cast = t.yes + t.no + t.abstain
  const parts = [`${t.yes} yes`, `${t.no} no`]
  if (t.abstain > 0) parts.push(`${t.abstain} abstaining`)
  return `${parts.join(', ')} · ${cast} of ${t.voters} ${cast === 1 ? 'has' : 'have'} voted`
}

export type ViewerRole = {
  personId: string
  isAdmin: boolean
  /** Holds the group's presiding office right now. */
  isPresiding: boolean
  /** Has a vote on the executive board right now. */
  isBoardVoter: boolean
}

/** What this person can do with a proposal right now. */
export function proposalActions(
  p: Pick<ChangeProposal, 'status' | 'approver' | 'tied' | 'proposed_by'>,
  viewer: ViewerRole
): { decide: boolean; vote: boolean; withdraw: boolean } {
  if (p.status !== 'pending') return { decide: false, vote: false, withdraw: false }
  const presidingTurn = p.approver === 'presiding_officer' || p.tied
  return {
    decide: presidingTurn && viewer.isPresiding,
    vote: p.approver === 'exec_board' && viewer.isBoardVoter,
    withdraw: viewer.isAdmin || p.proposed_by === viewer.personId,
  }
}

/** Where a proposal stands, in a few words. */
export function proposalStatusLabel(
  p: Pick<ChangeProposal, 'status' | 'approver' | 'tied'>
): string {
  if (p.status === 'approved') return 'Approved'
  if (p.status === 'declined') return 'Turned down'
  if (p.status === 'withdrawn') return 'Withdrawn'
  if (p.tied) return 'Tied: waiting for the presiding officer'
  return p.approver === 'exec_board'
    ? 'Waiting for the executive board'
    : 'Waiting for the presiding officer'
}

export const PROPOSAL_REASON_MIN = 3
export const PROPOSAL_REASON_MAX = 500
