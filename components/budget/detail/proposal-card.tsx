'use client'

import { useState } from 'react'
import { deleteProposal, returnProposal, submitProposal } from '@/actions/budgets.action'
import type { ProposalWithItems } from '@/dal/budgets'
import { money, PROPOSAL_COLORS } from '../budget-status'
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

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="font-medium text-sm">{proposalLabel}</span>
          <span
            className={`text-xs px-1.5 py-0.5 rounded ${PROPOSAL_COLORS[proposal.status] ?? ''}`}
          >
            {proposal.status}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium tabular-nums">${money(total)}</span>
          <span className="text-xs text-muted-foreground">
            {proposal.line_items.length} item{proposal.line_items.length !== 1 ? 's' : ''}
          </span>
          <svg
            className={`w-4 h-4 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-border">
          {actionError && (
            <div
              className="mx-4 mt-2 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2"
              data-testid="action-error"
            >
              {actionError}
            </div>
          )}

          {/* Why it was returned — the holder needs the reason to revise */}
          {proposal.status === 'returned' && proposal.notes && (
            <div className="mx-4 mt-2 text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 rounded px-3 py-2">
              <span className="font-medium">Returned by the treasurer:</span> {proposal.notes}
            </div>
          )}

          {/* Line items table */}
          {proposal.line_items.length > 0 && (
            <LineItemsTable
              items={proposal.line_items}
              canEdit={canEdit}
              isPending={isPending}
              onError={setActionError}
              onRefresh={onRefresh}
            />
          )}

          {/* Add line item */}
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
            <div className="px-4 py-3 border-t border-border space-y-2">
              <label htmlFor={`return-note-${proposal.id}`} className="text-xs font-medium">
                Why is this being returned? The holder sees this note.
              </label>
              <textarea
                id={`return-note-${proposal.id}`}
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                rows={2}
                placeholder="e.g. Trim the social line items — we're $400 over target"
                className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm resize-none"
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setReturning(false)}
                  className="text-xs px-2 py-1 rounded text-muted-foreground hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReturn}
                  disabled={isPending}
                  className="text-xs px-2 py-1 rounded bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
                >
                  Return to Holder
                </button>
              </div>
            </div>
          )}

          {/* Proposal actions */}
          <div className="px-4 py-3 border-t border-border flex items-center justify-between">
            <div className="text-xs text-muted-foreground">
              by {proposal.submitted_by_name}
              {proposal.submitted_at &&
                ` · submitted ${new Date(proposal.submitted_at).toLocaleDateString()}`}
            </div>
            <div className="flex items-center gap-2">
              {canSubmit && proposal.line_items.length > 0 && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isPending}
                  className="text-xs px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {proposal.status === 'returned' ? 'Resubmit' : 'Submit'}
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
                    className="text-xs px-2 py-1 rounded text-muted-foreground hover:bg-muted transition-colors"
                  >
                    Return
                  </button>
                )}
              {canManage && budgetStatus === 'drafting' && (
                <button
                  type="button"
                  onClick={handleDeleteProposal}
                  disabled={isPending}
                  className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
