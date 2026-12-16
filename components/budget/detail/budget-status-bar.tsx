'use client'

import {
  approveBudget,
  compileBudget,
  createBudgetRatificationPoll,
  ratifyBudget,
  returnBudgetToDraft,
} from '@/actions/budgets.action'
import type { BudgetWithProposals } from '@/dal/budgets'
import { type PollSummary, STATUS_COLORS, STATUS_LABELS } from '../budget-status'

type RunAction = (action: () => Promise<{ success: boolean; error?: string }>) => void

/** Status badge, ratification-vote state, and the treasurer's workflow buttons. */
export function BudgetStatusBar({
  budget,
  pollSummary,
  pollInThisGroup,
  basePath,
  canManage,
  compilable,
  isPending,
  run,
}: {
  budget: BudgetWithProposals
  pollSummary: PollSummary | null
  pollInThisGroup: boolean
  basePath: string
  canManage: boolean
  compilable: boolean
  isPending: boolean
  run: RunAction
}) {
  const isDrafting = budget.status === 'drafting'
  const isInReview = budget.status === 'in_review'
  const isApproved = budget.status === 'approved'
  const isReadOnly = budget.status === 'ratified' || budget.status === 'archived'
  const mode = budget.approval_mode

  // The vote can be started once every earlier gate is cleared: right after
  // compile in 'vote' mode, only after the approver signs off in
  // 'approver_then_vote' mode. 'approver' mode has no vote.
  const canStartVote =
    !budget.poll_id &&
    ((mode === 'vote' && isInReview) || (mode === 'approver_then_vote' && isApproved))
  // Manual ratification exists only in 'approver' mode; poll-driven budgets
  // are ratified automatically when their vote closes with a passing result
  const canRatifyManually = mode === 'approver' && isApproved

  return (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-3">
        <span
          className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[budget.status] ?? ''}`}
        >
          {STATUS_LABELS[budget.status] ?? budget.status}
        </span>
        {budget.poll_id && pollSummary && (
          <span className="text-xs text-muted-foreground">
            Ratification vote:{' '}
            {pollSummary.status === 'closed' ? (
              <span
                className={
                  pollSummary.passed
                    ? 'text-green-600 dark:text-green-400 font-medium'
                    : 'text-red-600 dark:text-red-400 font-medium'
                }
              >
                {pollSummary.passed ? 'passed' : 'did not pass'} ({pollSummary.approveCount} for,{' '}
                {pollSummary.rejectCount} against)
              </span>
            ) : (
              <span>voting in progress</span>
            )}
          </span>
        )}
        {budget.poll_id &&
          (pollInThisGroup ? (
            <a
              href={`${basePath}/polls`}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              View ratification vote
            </a>
          ) : (
            <span className="text-xs text-muted-foreground">
              (the vote runs in the approving group)
            </span>
          ))}
      </div>

      {canManage && !isReadOnly && (
        <div className="flex items-center gap-2 flex-wrap">
          {isDrafting && compilable && (
            <button
              type="button"
              onClick={() => run(() => compileBudget({ id: budget.id }))}
              disabled={isPending}
              className="px-3 py-1.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              Compile for Review
            </button>
          )}
          {isInReview && mode !== 'vote' && (
            <button
              type="button"
              onClick={() => {
                if (
                  confirm(
                    'Approve this budget? This is the approving group signing off on the compiled numbers.'
                  )
                )
                  run(() => approveBudget({ id: budget.id }))
              }}
              disabled={isPending}
              className="px-3 py-1.5 text-sm font-medium rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              Approve
            </button>
          )}
          {isInReview && (
            <button
              type="button"
              onClick={() => run(() => returnBudgetToDraft({ id: budget.id }))}
              disabled={isPending}
              className="px-3 py-1.5 text-sm rounded-md text-muted-foreground hover:bg-muted transition-colors"
            >
              Return to Draft
            </button>
          )}
          {canStartVote && (
            <button
              type="button"
              onClick={() => {
                if (
                  confirm(
                    'Start the ratification vote? Every active member of the approving group gets a ballot, and a 2/3 supermajority ratifies the budget when the vote is closed.'
                  )
                )
                  run(() => createBudgetRatificationPoll({ id: budget.id }))
              }}
              disabled={isPending}
              className="px-3 py-1.5 text-sm font-medium rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
            >
              Start Ratification Vote
            </button>
          )}
          {canRatifyManually && (
            <button
              type="button"
              onClick={() => {
                if (
                  confirm(
                    'Ratify this budget? This finalizes it — proposals and line items become read-only.'
                  )
                )
                  run(() => ratifyBudget({ id: budget.id }))
              }}
              disabled={isPending}
              className="px-3 py-1.5 text-sm font-medium rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              Ratify Budget
            </button>
          )}
          {isApproved && mode !== 'approver' && budget.poll_id && (
            <span className="text-xs text-muted-foreground">
              Ratifies automatically when the vote closes with a passing result
            </span>
          )}
        </div>
      )}
    </div>
  )
}
