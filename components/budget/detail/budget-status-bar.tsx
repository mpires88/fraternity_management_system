'use client'

import { ArrowLeft, Check } from 'lucide-react'
import Link from 'next/link'
import {
  approveBudget,
  compileBudget,
  createBudgetRatificationPoll,
  ratifyBudget,
  returnBudgetToDraft,
} from '@/actions/budgets.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { BudgetWithProposals } from '@/dal/budgets'
import {
  APPROVAL_LABELS,
  type PollSummary,
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_PILL,
} from '../budget-status'

type RunAction = (action: () => Promise<{ success: boolean; error?: string }>) => void

/** The steps a budget goes through, which depend on how it gets approved. */
function stepsFor(mode: string): Array<{ status: string; label: string }> {
  if (mode === 'vote')
    return [
      { status: 'drafting', label: 'Drafting' },
      { status: 'in_review', label: 'Member vote' },
      { status: 'ratified', label: 'Final' },
    ]
  if (mode === 'approver_then_vote')
    return [
      { status: 'drafting', label: 'Drafting' },
      { status: 'in_review', label: 'Sign-off' },
      { status: 'approved', label: 'Member vote' },
      { status: 'ratified', label: 'Final' },
    ]
  return [
    { status: 'drafting', label: 'Drafting' },
    { status: 'in_review', label: 'Sign-off' },
    { status: 'approved', label: 'Signed off' },
    { status: 'ratified', label: 'Final' },
  ]
}

/** One plain sentence on where the budget stands and what happens next. */
function nextStepText(budget: BudgetWithProposals, poll: PollSummary | null): string {
  const mode = budget.approval_mode
  const voting = budget.poll_id && poll && poll.status !== 'closed'
  const failed = budget.poll_id && poll?.status === 'closed' && poll.passed === false
  if (budget.status === 'archived') return 'This budget is archived and can no longer be changed.'
  if (budget.status === 'ratified')
    return 'This budget is final. Proposals and line items can no longer be changed.'
  if (budget.status === 'drafting')
    return 'Each officer lists their planned spending and submits it. Once every proposal is submitted, the treasurer sends the budget for review.'
  if (failed) return 'The member vote did not pass, so the budget is not final.'
  if (voting) return 'Members are voting. The budget becomes final if the vote passes.'
  if (budget.status === 'in_review')
    return mode === 'vote'
      ? 'The numbers are locked. Next, the treasurer starts the member vote.'
      : "The numbers are locked and waiting for the approving group's treasurer to sign off."
  return mode === 'approver'
    ? 'Signed off. The treasurer can now make it final.'
    : 'Signed off. Next, the treasurer starts the member vote.'
}

/** Back link, title, status, where-it-stands steps and the treasurer's workflow buttons. */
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

  const steps = stepsFor(mode)
  const currentStep = steps.findIndex((s) => s.status === budget.status)
  const primary = `${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`
  const quiet = `${PILL} ${PILL_QUIET} px-4 py-2 disabled:opacity-50`

  return (
    <div>
      <Link
        href={`${basePath}/budget`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-3"
      >
        <ArrowLeft size={15} />
        Budget
      </Link>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            {budget.title}
          </h1>
          <div className="mt-1.5 flex items-center gap-2 flex-wrap text-sm text-muted-foreground">
            <span className={`${STATUS_PILL} ${STATUS_COLORS[budget.status] ?? ''}`}>
              {STATUS_LABELS[budget.status] ?? budget.status}
            </span>
            <span>{APPROVAL_LABELS[mode] ?? mode}</span>
          </div>
        </div>

        {canManage && !isReadOnly && (
          <div className="flex items-center gap-2 flex-wrap">
            {isInReview && (
              <button
                type="button"
                onClick={() => run(() => returnBudgetToDraft({ id: budget.id }))}
                disabled={isPending}
                className={quiet}
              >
                Back to drafting
              </button>
            )}
            {isDrafting && compilable && (
              <button
                type="button"
                onClick={() => run(() => compileBudget({ id: budget.id }))}
                disabled={isPending}
                className={primary}
              >
                Send for review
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
                className={primary}
              >
                Sign off
              </button>
            )}
            {canStartVote && (
              <button
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      'Start the member vote? Every active member of the approving group gets a ballot, and two-thirds in favor makes the budget final when the vote is closed.'
                    )
                  )
                    run(() => createBudgetRatificationPoll({ id: budget.id }))
                }}
                disabled={isPending}
                className={primary}
              >
                Start member vote
              </button>
            )}
            {canRatifyManually && (
              <button
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      'Make this budget final? Proposals and line items can no longer be changed.'
                    )
                  )
                    run(() => ratifyBudget({ id: budget.id }))
                }}
                disabled={isPending}
                className={primary}
              >
                Make final
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 rounded-2xl border border-border bg-card px-4 py-4 md:px-5">
        {budget.status !== 'archived' && (
          <ol className="flex items-center gap-2 flex-wrap mb-3">
            {steps.map((step, i) => {
              const done = i < currentStep || budget.status === 'ratified'
              const current = i === currentStep && budget.status !== 'ratified'
              return (
                <li key={step.status} className="flex items-center gap-2">
                  {i > 0 && <span aria-hidden="true" className="h-px w-5 bg-border md:w-8" />}
                  <span
                    aria-current={current ? 'step' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      current
                        ? 'bg-brand text-brand-foreground'
                        : done
                          ? 'bg-brand/10 text-brand'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {done ? <Check size={13} /> : <span className="tabular-nums">{i + 1}</span>}
                    {step.label}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
        <p className="text-sm text-muted-foreground">{nextStepText(budget, pollSummary)}</p>
        {budget.poll_id && pollSummary && (
          <p className="mt-1.5 text-sm">
            <span className="text-muted-foreground">Member vote: </span>
            {pollSummary.status === 'closed' ? (
              <span
                className={`font-semibold ${pollSummary.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
              >
                {pollSummary.passed ? 'passed' : 'did not pass'} ({pollSummary.approveCount} for,{' '}
                {pollSummary.rejectCount} against)
              </span>
            ) : (
              <span className="font-semibold text-foreground">in progress</span>
            )}
            {pollInThisGroup ? (
              <>
                {' · '}
                <Link
                  href={`${basePath}/polls`}
                  className="font-semibold text-brand hover:underline"
                >
                  Go to the vote
                </Link>
              </>
            ) : (
              <span className="text-muted-foreground"> · it runs in the approving group</span>
            )}
          </p>
        )}
      </div>
    </div>
  )
}
