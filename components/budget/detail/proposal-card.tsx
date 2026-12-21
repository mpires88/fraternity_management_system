'use client'

import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { deleteProposal, returnProposal, submitProposal } from '@/actions/budgets.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL } from '@/components/ui/form-dialog'
import type { ProposalWithItems } from '@/dal/budgets'
import {
  ERROR_BANNER,
  money,
  PROPOSAL_COLORS,
  PROPOSAL_LABELS,
  STATUS_PILL,
} from '../budget-status'
import { AddLineItemForm } from './add-line-item-form'
import { LineItemsTable } from './line-items-table'

/** One collapsible proposal: line items, submit / return / delete. */
export function ProposalCard({
  proposal,
  total,
  canManage,
  isHolder,
  budgetStatus,
  isExpanded,
  onToggle,
  spending,
  isPending,
  onRefresh,
}: {
  proposal: ProposalWithItems
  total: number
  canManage: boolean
  isHolder: boolean
  budgetStatus: string
  isExpanded: boolean
  onToggle: () => void
  /** Spent against this proposal; null when the viewer may not see it. */
  spending: { spent: number; unassigned: number; byLine: Record<string, number> } | null
  isPending: boolean
  onRefresh: () => void
}) {
  const [returning, setReturning] = useState(false)
  const [returnNote, setReturnNote] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  // A holder may edit while their proposal is draft OR returned (the revise
  // loop); the treasurer may edit anything while the budget is drafting
  const holderEditable = isHolder && ['draft', 'returned'].includes(proposal.status)
  const canEdit = budgetStatus === 'drafting' && (canManage || holderEditable)
  const canSubmit =
    budgetStatus === 'drafting' &&
    ['draft', 'returned'].includes(proposal.status) &&
    (canManage || isHolder)
  const proposalLabel = proposal.position_name ?? proposal.subgroup_name ?? 'General'

  async function handleSubmit() {
    setActionError(null)
    const result = await submitProposal({ id: proposal.id })
    if (result.success) {
      onRefresh()
    } else {
      setActionError(result.error ?? 'Submit failed')
    }
  }

  async function handleReturn() {
    setActionError(null)
    const result = await returnProposal({
      id: proposal.id,
      notes: returnNote.trim() || null,
    })
    if (result.success) {
      setReturning(false)
      setReturnNote('')
      onRefresh()
    } else {
      setActionError(result.error ?? 'Return failed')
    }
  }

  async function handleDeleteProposal() {
    if (
      !confirm(
        `Delete the "${proposalLabel}" proposal and all its line items? This cannot be undone.`
      )
    )
      return
    setActionError(null)
    const result = await deleteProposal({ id: proposal.id })
    if (result.success) {
      onRefresh()
    } else {
      setActionError(result.error ?? 'Delete failed')
    }
  }

  const small = `${PILL} px-3 py-1 text-xs disabled:opacity-50`
  // Nothing to compare until something has been spent in this area
  const showSpending = spending !== null && spending.spent > 0

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-3 px-4 py-3.5 md:px-5 text-left hover:bg-accent/50 transition-colors"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="truncate text-[15px] font-semibold text-foreground">
            {proposalLabel}
          </span>
          <span className={`${STATUS_PILL} ${PROPOSAL_COLORS[proposal.status] ?? ''}`}>
            {PROPOSAL_LABELS[proposal.status] ?? proposal.status}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="hidden text-[13px] text-muted-foreground sm:inline">
            {proposal.line_items.length} item{proposal.line_items.length !== 1 ? 's' : ''}
          </span>
          <span className="text-[15px] font-semibold tabular-nums text-foreground">
            {showSpending && (
              <span
                className={`font-normal ${spending.spent > total ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}
              >
                ${money(spending.spent)} spent of{' '}
              </span>
            )}
            ${money(total)}
          </span>
          <ChevronDown
            size={16}
            className={`text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-border">
          {actionError && (
            <div
              role="alert"
              className={`${ERROR_BANNER} mx-4 mt-3 md:mx-5`}
              data-testid="action-error"
            >
              {actionError}
            </div>
          )}

          {/* Why it was returned — the holder needs the reason to revise */}
          {proposal.status === 'returned' && proposal.notes && (
            <div className="mx-4 mt-3 md:mx-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-300">
              <span className="font-semibold">Sent back by the treasurer:</span> {proposal.notes}
            </div>
          )}

          {proposal.line_items.length > 0 ? (
            <LineItemsTable
              items={proposal.line_items}
              canEdit={canEdit}
              spending={showSpending ? spending : null}
              isPending={isPending}
              onError={setActionError}
              onRefresh={onRefresh}
            />
          ) : (
            <p className="px-4 py-4 md:px-5 text-sm text-muted-foreground">
              No line items yet.{canEdit && ' Add the first planned expense below.'}
            </p>
          )}

          {canEdit && (
            <AddLineItemForm
              proposalId={proposal.id}
              isPending={isPending}
              onError={setActionError}
              onRefresh={onRefresh}
            />
          )}

          {/* Return form (treasurer sends the proposal back with a reason) */}
          {returning && (
            <div className="px-4 py-4 md:px-5 border-t border-border space-y-2.5">
              <label htmlFor={`return-note-${proposal.id}`} className={FIELD_LABEL}>
                Why are you sending it back? The officer sees this note.
              </label>
              <textarea
                id={`return-note-${proposal.id}`}
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                rows={2}
                placeholder="For example: trim the social line items, we are $400 over target"
                className={`${FIELD_INPUT} resize-none`}
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setReturning(false)}
                  className={`${small} ${PILL_QUIET}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReturn}
                  disabled={isPending}
                  className={`${small} ${PILL_BRAND}`}
                >
                  Send back
                </button>
              </div>
            </div>
          )}

          <div className="px-4 py-3 md:px-5 border-t border-border bg-muted/40 flex items-center justify-between gap-3 flex-wrap">
            <div className="text-[13px] text-muted-foreground">
              Added by {proposal.submitted_by_name}
              {proposal.submitted_at &&
                ` · submitted ${new Date(proposal.submitted_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`}
            </div>
            <div className="flex items-center gap-2">
              {canManage && budgetStatus === 'drafting' && (
                <button
                  type="button"
                  onClick={handleDeleteProposal}
                  disabled={isPending}
                  className={`${small} text-destructive hover:bg-destructive/10`}
                >
                  Delete
                </button>
              )}
              {canManage &&
                proposal.status === 'submitted' &&
                ['drafting', 'in_review'].includes(budgetStatus) &&
                !returning && (
                  <button
                    type="button"
                    onClick={() => setReturning(true)}
                    disabled={isPending}
                    className={`${small} ${PILL_QUIET}`}
                  >
                    Send back
                  </button>
                )}
              {canSubmit && proposal.line_items.length > 0 && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isPending}
                  className={`${small} ${PILL_BRAND}`}
                >
                  {proposal.status === 'returned' ? 'Resubmit' : 'Submit'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
