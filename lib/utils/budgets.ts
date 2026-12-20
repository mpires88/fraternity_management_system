export type BudgetStatus = 'drafting' | 'in_review' | 'approved' | 'ratified' | 'archived'
export type ProposalStatus = 'draft' | 'submitted' | 'returned'
export type ApprovalMode = 'approver' | 'vote' | 'approver_then_vote'

export type LineItemInput = {
  amount: number
  category: string | null
  description: string
}

export type ProposalInput = {
  id: string
  position_name: string | null
  subgroup_name: string | null
  status: ProposalStatus
  line_items: LineItemInput[]
}

export type ProposalRollup = {
  proposalId: string
  positionName: string | null
  subgroupName: string | null
  status: ProposalStatus
  total: number
  byCategory: Record<string, number>
}

export type BudgetRollup = {
  grandTotal: number
  byCategory: Record<string, number>
  proposals: ProposalRollup[]
}

/** Currency must be summed in integer cents — naive float addition drifts
 * (0.1 + 0.2), and spent-vs-budgeted comparisons break at cent boundaries. */
const toCents = (amount: number) => Math.round(amount * 100)
const fromCents = (cents: number) => cents / 100

export function rollupBudget(proposals: ProposalInput[]): BudgetRollup {
  const grandByCategory: Record<string, number> = {}
  let grandTotalCents = 0

  const proposalRollups: ProposalRollup[] = proposals.map((p) => {
    const byCategory: Record<string, number> = {}
    let totalCents = 0

    for (const item of p.line_items) {
      const cents = toCents(item.amount)
      totalCents += cents
      const cat = item.category?.trim() ? item.category : 'Uncategorized'
      byCategory[cat] = (byCategory[cat] ?? 0) + cents
      grandByCategory[cat] = (grandByCategory[cat] ?? 0) + cents
    }

    grandTotalCents += totalCents

    return {
      proposalId: p.id,
      positionName: p.position_name,
      subgroupName: p.subgroup_name,
      status: p.status,
      total: fromCents(totalCents),
      byCategory: Object.fromEntries(Object.entries(byCategory).map(([k, v]) => [k, fromCents(v)])),
    }
  })

  for (const cat of Object.keys(grandByCategory)) {
    grandByCategory[cat] = fromCents(grandByCategory[cat])
  }

  return {
    grandTotal: fromCents(grandTotalCents),
    byCategory: grandByCategory,
    proposals: proposalRollups,
  }
}

/**
 * Lifecycle per approval mode:
 * - 'approver':            drafting → in_review → approved → ratified
 *                          (approver-group treasurer approves, then ratifies)
 * - 'vote':                drafting → in_review → ratified
 *                          (no approver step; the ratification poll passing
 *                          IS the approval)
 * - 'approver_then_vote':  drafting → in_review → approved → ratified
 *                          (approver signs off, then the poll passing
 *                          ratifies)
 * Any status can be archived. Poll-driven ratification is applied by the
 * poll-close action; the manual ratify control exists only in 'approver'
 * mode. The DB enforces the same matrix in enforce_budget_transition().
 */
export type TransitionContext = {
  allProposalsSubmitted: boolean
  pollPassed: boolean
  approvalMode: ApprovalMode
}

export function nextBudgetStatuses(current: BudgetStatus, ctx: TransitionContext): BudgetStatus[] {
  const statuses: BudgetStatus[] = []
  const { approvalMode } = ctx

  switch (current) {
    case 'drafting':
      if (ctx.allProposalsSubmitted) statuses.push('in_review')
      break
    case 'in_review':
      statuses.push('drafting')
      if (approvalMode !== 'vote') statuses.push('approved')
      if (approvalMode === 'vote' && ctx.pollPassed) statuses.push('ratified')
      break
    case 'approved':
      if (approvalMode === 'approver') statuses.push('ratified')
      if (approvalMode === 'approver_then_vote' && ctx.pollPassed) statuses.push('ratified')
      break
    case 'ratified':
    case 'archived':
      break
  }

  if (current !== 'archived') statuses.push('archived')
  return statuses
}

/** A ratification poll exists only in the poll-driven modes, and only once
 * the budget has cleared every earlier gate. */
export function canCreateRatificationPoll(status: BudgetStatus, mode: ApprovalMode): boolean {
  return (
    (mode === 'vote' && status === 'in_review') ||
    (mode === 'approver_then_vote' && status === 'approved')
  )
}

/** The manual ratify control is only for 'approver' mode — poll-driven
 * budgets are ratified by their poll closing with a passing result. */
export function canManuallyRatify(status: BudgetStatus, mode: ApprovalMode): boolean {
  return mode === 'approver' && status === 'approved'
}

/** The status a passing, budget-linked poll ratifies from, per mode.
 * Returns null when a poll should not exist for the mode at all. */
export function pollRatifiesFrom(mode: ApprovalMode): 'in_review' | 'approved' | null {
  if (mode === 'vote') return 'in_review'
  if (mode === 'approver_then_vote') return 'approved'
  return null
}

export function canCompile(proposals: ProposalInput[]): boolean {
  if (proposals.length === 0) return false
  return proposals.every((p) => p.status === 'submitted')
}

// ── Spending against the budget ────────────────────────────────────────────

export type LineAllocation = { line_item_id: string; amount: number }

/** One approved / paid reimbursement and how it is split across budget lines. */
export type SpendingRow = {
  proposal_id: string | null
  amount: number
  allocations: LineAllocation[]
}

export type ProposalSpending = {
  /** Everything spent in this budget area, assigned to a line or not. */
  spent: number
  /** The part of `spent` not assigned to any budget line. */
  unassigned: number
}

export type SpendingRollup = {
  byLine: Record<string, number>
  byProposal: Record<string, ProposalSpending>
}

/**
 * A split is either empty (the request is not assigned to any line) or names
 * each line once, with positive amounts that add up to the request exactly.
 * Returns a message for the user, or null when the split is fine.
 */
export function validateSplit(amount: number, allocations: LineAllocation[]): string | null {
  if (allocations.length === 0) return null
  if (allocations.some((a) => !a.line_item_id)) return 'Pick a budget line for every row'
  if (new Set(allocations.map((a) => a.line_item_id)).size !== allocations.length)
    return 'Each budget line can only appear once'
  if (allocations.some((a) => !Number.isFinite(a.amount) || toCents(a.amount) <= 0))
    return 'Every row needs an amount above zero'
  const diff = toCents(amount) - allocations.reduce((sum, a) => sum + toCents(a.amount), 0)
  if (diff > 0) return `The split is $${(diff / 100).toFixed(2)} short of the full amount`
  if (diff < 0) return `The split is $${(-diff / 100).toFixed(2)} over the full amount`
  return null
}

/**
 * Add up approved / paid reimbursements per budget line and per proposal.
 * Sums in integer cents so float error never shows in a total. Whatever part
 * of a request is not covered by its split counts as unassigned.
 */
export function rollupSpending(rows: SpendingRow[]): SpendingRollup {
  const lineCents: Record<string, number> = {}
  const proposalCents: Record<string, { spent: number; unassigned: number }> = {}

  for (const row of rows) {
    if (!row.proposal_id) continue
    const cents = toCents(row.amount)
    let assigned = 0
    for (const allocation of row.allocations) {
      const part = toCents(allocation.amount)
      assigned += part
      lineCents[allocation.line_item_id] = (lineCents[allocation.line_item_id] ?? 0) + part
    }
    const proposal = proposalCents[row.proposal_id] ?? { spent: 0, unassigned: 0 }
    proposal.spent += cents
    proposal.unassigned += Math.max(0, cents - assigned)
    proposalCents[row.proposal_id] = proposal
  }

  return {
    byLine: Object.fromEntries(Object.entries(lineCents).map(([id, c]) => [id, c / 100])),
    byProposal: Object.fromEntries(
      Object.entries(proposalCents).map(([id, p]) => [
        id,
        { spent: p.spent / 100, unassigned: p.unassigned / 100 },
      ])
    ),
  }
}
