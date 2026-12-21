'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { createProposal } from '@/actions/budgets.action'
import { CommentsSection } from '@/components/comments/comments-section'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { BudgetWithProposals } from '@/dal/budgets'
import type { CommentWithAuthor } from '@/dal/documents'
import { canCompile, rollupBudget, type SpendingRollup } from '@/lib/utils/budgets'
import { ERROR_BANNER, type PollSummary } from './budget-status'
import { AddProposalDialog } from './detail/add-proposal-form'
import { BudgetStatusBar } from './detail/budget-status-bar'
import { BudgetSummary } from './detail/budget-summary'
import { ProposalCard } from './detail/proposal-card'

export type { PollSummary }

type Props = {
  budget: BudgetWithProposals
  canManage: boolean
  personId: string
  groupId: string
  basePath: string
  positions: Array<{ id: string; name: string }>
  subgroups: Array<{ id: string; name: string }>
  myPositionIds: string[]
  comments: CommentWithAuthor[]
  pollSummary: PollSummary | null
  /** Spent-against-budget totals; null when this viewer may not see any. */
  spending: SpendingRollup | null
  /** The proposals `spending` is complete for (all of them for the treasurer). */
  spendingProposalIds: string[]
}

export function BudgetDetail({
  budget,
  canManage,
  personId,
  groupId,
  basePath,
  positions,
  subgroups,
  myPositionIds,
  comments,
  pollSummary,
  spending,
  spendingProposalIds,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pageError, setPageError] = useState<string | null>(null)
  const [showAddProposal, setShowAddProposal] = useState(false)
  const [expandedProposal, setExpandedProposal] = useState<string | null>(
    budget.proposals.length === 1 ? budget.proposals[0].id : null
  )

  const rollup = rollupBudget(
    budget.proposals.map((p) => ({
      id: p.id,
      position_name: p.position_name,
      subgroup_name: p.subgroup_name,
      status: p.status,
      line_items: p.line_items.map((li) => ({
        amount: li.amount,
        category: li.category,
        description: li.description,
      })),
    }))
  )

  const compilable = canCompile(
    budget.proposals.map((p) => ({
      id: p.id,
      position_name: p.position_name,
      subgroup_name: p.subgroup_name,
      status: p.status,
      line_items: [],
    }))
  )

  const isDrafting = budget.status === 'drafting'

  const pollInThisGroup = (budget.approver_group_id ?? budget.group_id) === groupId

  // Budgeted positions I hold that don't have a proposal yet — my way in
  const proposalPositionIds = new Set(
    budget.proposals.map((p) => p.position_id).filter(Boolean) as string[]
  )
  const myMissingPositions = positions.filter(
    (p) => myPositionIds.includes(p.id) && !proposalPositionIds.has(p.id)
  )

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    setPageError(null)
    startTransition(async () => {
      const result = await action()
      if (result.success) {
        router.refresh()
      } else {
        setPageError(result.error ?? 'Something went wrong — please try again')
      }
    })
  }

  return (
    <div className="space-y-6">
      <BudgetStatusBar
        budget={budget}
        pollSummary={pollSummary}
        pollInThisGroup={pollInThisGroup}
        basePath={basePath}
        canManage={canManage}
        compilable={compilable}
        isPending={isPending}
        run={run}
      />

      {pageError && (
        <div role="alert" className={ERROR_BANNER} data-testid="page-error">
          {pageError}
        </div>
      )}

      <BudgetSummary
        rollup={rollup}
        proposalCount={budget.proposals.length}
        spent={
          // Only a viewer who sees every proposal's spending gets a grand total
          spending && spendingProposalIds.length === budget.proposals.length
            ? Object.values(spending.byProposal).reduce(
                (cents, p) => cents + Math.round(p.spent * 100),
                0
              ) / 100
            : null
        }
      />

      {/* My proposal entry point — position holders add their own proposal */}
      {!canManage && isDrafting && myMissingPositions.length > 0 && (
        <div className="rounded-2xl border border-brand/30 bg-brand/5 px-4 py-4 md:px-5 space-y-3">
          <p className="text-sm text-foreground">
            You hold{' '}
            {myMissingPositions.length === 1 ? 'a budgeted position' : 'budgeted positions'} without
            a proposal in this budget yet. Add yours, list your planned expenses, then submit it to
            the treasurer.
          </p>
          <div className="flex gap-2 flex-wrap">
            {myMissingPositions.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={isPending}
                onClick={() =>
                  run(() =>
                    createProposal({
                      budget_id: budget.id,
                      position_id: p.id,
                      subgroup_id: null,
                    })
                  )
                }
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                Add my {p.name} proposal
              </button>
            ))}
          </div>
        </div>
      )}

      <section>
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Proposals{' '}
            <span className="font-normal text-muted-foreground">{budget.proposals.length}</span>
          </h2>
          {canManage && isDrafting && (
            <button
              type="button"
              onClick={() => setShowAddProposal(true)}
              className={`${PILL} ${PILL_QUIET} gap-1.5`}
            >
              <Plus size={14} />
              Add proposal
            </button>
          )}
        </div>
        {budget.proposals.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center">
            <p className="text-[15px] font-semibold text-foreground">No proposals yet</p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {canManage && isDrafting
                ? 'Add one for each officer position that has a budget.'
                : 'Proposals show up here as officers add them.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {budget.proposals.map((proposal) => {
              const proposalRollup = rollup.proposals.find((p) => p.proposalId === proposal.id)
              return (
                <ProposalCard
                  key={proposal.id}
                  proposal={proposal}
                  total={proposalRollup?.total ?? 0}
                  canManage={canManage}
                  isHolder={!!proposal.position_id && myPositionIds.includes(proposal.position_id)}
                  budgetStatus={budget.status}
                  isExpanded={expandedProposal === proposal.id}
                  onToggle={() =>
                    setExpandedProposal(expandedProposal === proposal.id ? null : proposal.id)
                  }
                  spending={
                    spending && spendingProposalIds.includes(proposal.id)
                      ? {
                          spent: spending.byProposal[proposal.id]?.spent ?? 0,
                          unassigned: spending.byProposal[proposal.id]?.unassigned ?? 0,
                          byLine: spending.byLine,
                        }
                      : null
                  }
                  isPending={isPending}
                  onRefresh={() => startTransition(() => router.refresh())}
                />
              )
            })}
          </div>
        )}
      </section>

      {/* Discussion — visible to both the owning and the approving group */}
      <CommentsSection
        resourceType="budget"
        resourceId={budget.id}
        comments={comments}
        personId={personId}
        isAdmin={canManage}
      />

      {showAddProposal && (
        <AddProposalDialog
          budgetId={budget.id}
          positions={positions}
          subgroups={subgroups}
          onClose={() => setShowAddProposal(false)}
          onAdded={() => {
            setShowAddProposal(false)
            startTransition(() => router.refresh())
          }}
        />
      )}
    </div>
  )
}
