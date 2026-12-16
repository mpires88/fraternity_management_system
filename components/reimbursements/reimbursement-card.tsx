'use client'

import { useState } from 'react'
import { getCreditTargetsForPerson, getProposalLineItems } from '@/actions/reimbursements.action'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'
import { ReceiptLinks } from './receipt-links'
import { ReimbursementActions } from './reimbursement-actions'
import { STATUS_COLORS, STATUS_LABELS } from './reimbursement-status'

/** One request: amount, status, who approved/resolved it, receipts, and actions. */
export function ReimbursementCard({
  item,
  isTreasurer,
  isOwner,
  isAreaOfficer,
  onAction,
  onError,
  isPending,
}: {
  item: ReimbursementWithDetails
  isTreasurer: boolean
  isOwner: boolean
  isAreaOfficer: boolean
  onAction: () => void
  onError: (msg: string) => void
  isPending: boolean
}) {
  const [showActions, setShowActions] = useState(false)
  const [acting, setActing] = useState(false)

  // Approve: optional pin to a budget line item of the linked proposal
  const [lineItems, setLineItems] = useState<Array<{
    id: string
    description: string
    amount: number
  }> | null>(null)

  // Credit: the SUBMITTER's own payment assignments, fetched on demand
  const [creditTargets, setCreditTargets] = useState<Array<{
    id: string
    title: string
  }> | null>(null)

  async function act(fn: () => Promise<{ success: boolean; error?: string }>) {
    setActing(true)
    try {
      const result = await fn()
      if (result.success) {
        setShowActions(false)
        onAction()
      } else {
        onError(result.error ?? 'Operation failed')
      }
    } finally {
      setActing(false)
    }
  }

  async function handleOpenActions() {
    const next = !showActions
    setShowActions(next)
    if (!next) return
    // Prefetch the pickers the visible actions need
    if (canApprove && item.proposal_id && lineItems === null) {
      const result = await getProposalLineItems({ proposalId: item.proposal_id })
      if (result.success && result.data) setLineItems(result.data)
    }
    if (canResolve && creditTargets === null) {
      const result = await getCreditTargetsForPerson({ personId: item.submitted_by })
      if (result.success && result.data) setCreditTargets(result.data)
    }
  }

  // Approve = the linked area's officer or the treasurer (matches RLS — other
  // members' clicks would only fail server-side)
  const canApprove = item.status === 'submitted' && (isTreasurer || isAreaOfficer)
  const canReject =
    (item.status === 'submitted' && (isTreasurer || isAreaOfficer)) ||
    (item.status === 'approved' && isTreasurer)
  const canResolve = item.status === 'approved' && isTreasurer
  const canWithdraw = item.status === 'submitted' && isOwner

  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium">${item.amount.toFixed(2)}</span>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[item.status] ?? ''}`}
            >
              {STATUS_LABELS[item.status] ?? item.status}
            </span>
          </div>
          <div className="text-sm mt-1">{item.description}</div>
          <div className="text-xs text-muted-foreground mt-1 space-x-2">
            <span>by {item.submitter_name}</span>
            <span>&middot;</span>
            <span>{item.occurred_on}</span>
            {item.proposal_label && (
              <>
                <span>&middot;</span>
                <span>{item.proposal_label}</span>
              </>
            )}
          </div>
          {item.approved_by && (
            <div className="text-xs text-muted-foreground mt-0.5">
              Approved by {item.approver_name}
              {item.line_item_description && ` · pinned to "${item.line_item_description}"`}
            </div>
          )}
          {item.resolved_by && (
            <div className="text-xs text-muted-foreground mt-0.5">
              Resolved by {item.resolver_name}
              {item.resolution_note && ` — ${item.resolution_note}`}
            </div>
          )}
          <ReceiptLinks item={item} onError={onError} />
        </div>

        {(canApprove || canReject || canResolve || canWithdraw) && (
          <button
            type="button"
            onClick={handleOpenActions}
            disabled={isPending || acting}
            className="text-xs px-2 py-1 rounded border border-border text-muted-foreground hover:bg-muted transition-colors shrink-0"
          >
            Actions
          </button>
        )}
      </div>

      {showActions && (
        <ReimbursementActions
          item={item}
          can={{ canApprove, canReject, canResolve, canWithdraw }}
          lineItems={lineItems}
          creditTargets={creditTargets}
          acting={acting}
          act={act}
        />
      )}
    </div>
  )
}
