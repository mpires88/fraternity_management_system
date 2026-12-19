'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { createProposal } from '@/actions/budgets.action'
import { CommentsSection } from '@/components/comments/comments-section'
import type { BudgetWithProposals } from '@/dal/budgets'
import type { CommentWithAuthor } from '@/dal/documents'
import { canCompile, rollupBudget } from '@/lib/utils/budgets'
import type { PollSummary } from './budget-status'
import { AddProposalForm } from './detail/add-proposal-form'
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
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pageError, setPageError] = useState<string | null>(null)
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
      {pageError && (
        <div
          className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md px-3 py-2"
          data-testid="page-error"
        >
          {pageError}
        </div>
      )}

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

      <BudgetSummary rollup={rollup} proposalCount={budget.proposals.length} />

      {/* My proposal entry point — position holders add their own proposal */}
      {!canManage && isDrafting && myMissingPositions.length > 0 && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-900/10 p-4 space-y-2">
          <p className="text-sm text-foreground">
            You hold{' '}
            {myMissingPositions.length === 1 ? 'a budgeted position' : 'budgeted positions'} without
            a proposal in this budget yet. Add yours, list your planned expenses, then submit it for
            the treasurer to compile.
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
                className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                Add my {p.name} proposal
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Add proposal (treasurer) */}
      {canManage && isDrafting && (
        <AddProposalForm
          budgetId={budget.id}
          positions={positions}
          subgroups={subgroups}
          isPending={isPending}
          run={run}
        />
      )}

      {/* Proposals */}
      {budget.proposals.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          No proposals yet.{' '}
          {canManage && isDrafting && 'Add a proposal for each budgeted position.'}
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
                isPending={isPending}
                onRefresh={() => startTransition(() => router.refresh())}
              />
            )
          })}
        </div>
      )}

      {/* Discussion — visible to both the owning and the approving group */}
      <div className="pt-4 border-t border-border">
        <CommentsSection
          resourceType="budget"
          resourceId={budget.id}
          comments={comments}
          personId={personId}
          isAdmin={canManage}
        />
      </div>
    </div>
  )
}
