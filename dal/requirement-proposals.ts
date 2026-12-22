import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type {
  ChangeProposal,
  ProposalChanges,
  ProposalVote,
} from '@/lib/utils/requirement-proposals'
import type { LockedRules } from '@/lib/utils/requirement-stage'

export type ChangeProposalRow = ChangeProposal & {
  proposer_name: string
  decided_by_name: string | null
  /** The requirement as it stands (a member on the board cannot read a draft directly). */
  requirement: LockedRules & { title: string; kind: string; quota_unit: string | null }
  votes: { person_id: string; vote: ProposalVote }[]
}

export type ChangeContext = {
  is_presiding: boolean
  is_board_voter: boolean
  /** People with a vote on the executive board right now. */
  voter_ids: string[]
  has_presiding_officer: boolean
}

/** Open proposals, and those decided in the last 14 days, that the caller may see. */
export async function getChangeProposalsDal(
  supabase: DbClient,
  groupId: string,
  /** null = every term */
  termId: string | null
): Promise<ChangeProposalRow[]> {
  const { data } = await supabase.rpc('get_requirement_change_proposals', {
    p_group_id: groupId,
    // The function takes null for "every term"; the generated type cannot say so.
    p_term_id: termId as string,
  })
  return (data as ChangeProposalRow[] | null) ?? []
}

export async function getChangeContextDal(
  supabase: DbClient,
  groupId: string
): Promise<ChangeContext> {
  const { data } = await supabase.rpc('get_requirement_change_context', {
    p_group_id: groupId,
  })
  return (
    (data as ChangeContext | null) ?? {
      is_presiding: false,
      is_board_voter: false,
      voter_ids: [],
      has_presiding_officer: false,
    }
  )
}

/** The proposal's group, requirement and state, as far as the caller may see it. */
export async function getChangeProposalCoreDal(
  supabase: DbClient,
  proposalId: string
): Promise<{
  id: string
  group_id: string
  requirement_id: string
  kind: 'publish' | 'change'
  reason: string
  status: string
  proposed_by: string
} | null> {
  const { data } = await supabase
    .from('requirement_change_proposals')
    .select('id, group_id, requirement_id, kind, reason, status, proposed_by')
    .eq('id', proposalId)
    .maybeSingle()
  return data as (typeof data & { kind: 'publish' | 'change' }) | null
}

/** The database refuses in plain words; pass those on. */
function refusal(error: { message: string }): UserFacingError {
  return new UserFacingError(error.message)
}

export async function proposeRequirementChangeDal(
  supabase: DbClient,
  requirementId: string,
  changes: ProposalChanges,
  reason: string
): Promise<string> {
  const { data, error } = await supabase.rpc('propose_requirement_change', {
    p_requirement_id: requirementId,
    p_changes: changes,
    p_reason: reason,
  })
  if (error) throw refusal(error)
  return data as string
}

export async function withdrawRequirementChangeDal(
  supabase: DbClient,
  proposalId: string
): Promise<void> {
  const { error } = await supabase.rpc('withdraw_requirement_change', {
    p_proposal_id: proposalId,
  })
  if (error) throw refusal(error)
}

/** Returns 'approved' or 'declined'. */
export async function decideRequirementChangeDal(
  supabase: DbClient,
  proposalId: string,
  approve: boolean,
  note: string | null
): Promise<'approved' | 'declined'> {
  const { data, error } = await supabase.rpc('decide_requirement_change', {
    p_proposal_id: proposalId,
    p_approve: approve,
    p_note: note ?? undefined,
  })
  if (error) throw refusal(error)
  return data as 'approved' | 'declined'
}

/** Returns where the proposal stands after this vote. */
export async function voteRequirementChangeDal(
  supabase: DbClient,
  proposalId: string,
  vote: ProposalVote
): Promise<'pending' | 'tied' | 'approved' | 'declined'> {
  const { data, error } = await supabase.rpc('vote_requirement_change', {
    p_proposal_id: proposalId,
    p_vote: vote,
  })
  if (error) throw refusal(error)
  return data as 'pending' | 'tied' | 'approved' | 'declined'
}

/** Who is asked to decide an open proposal right now. */
export async function getChangeDeciderPersonIdsDal(
  supabase: DbClient,
  proposalId: string
): Promise<string[]> {
  const { data } = await supabase.rpc('requirement_change_decider_person_ids', {
    p_proposal_id: proposalId,
  })
  return (data as string[] | null) ?? []
}

/** The members an approved proposal touches (they hold it and have not finished). */
export async function getChangeAffectedPersonIdsDal(
  supabase: DbClient,
  proposalId: string
): Promise<string[]> {
  const { data } = await supabase.rpc('requirement_change_affected_person_ids', {
    p_proposal_id: proposalId,
  })
  return (data as string[] | null) ?? []
}
