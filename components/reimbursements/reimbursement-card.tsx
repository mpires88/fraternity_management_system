'use client'

import { Receipt } from 'lucide-react'
import { useState } from 'react'
import {
  getCreditTargetsForPerson,
  getProposalLineItems,
  withdrawReimbursement,
} from '@/actions/reimbursements.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'
import { BudgetLinePicker } from './budget-line-picker'
import { ReceiptLinks } from './receipt-links'
import { ReimbursementActions } from './reimbursement-actions'
import { dayText, money, STATUS_COLORS, STATUS_LABELS } from './reimbursement-status'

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
        onError(result.error ?? 'That did not go through. Please try again.')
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
  // The officer files it while it is approved and unpaid; once the treasurer
  // has paid (and so accepted the split) only the treasurer may change it
  const canEditSplit =
    !!item.proposal_id &&
    ((item.status === 'approved' && (isTreasurer || isAreaOfficer)) ||
      (['reimbursed', 'credited'].includes(item.status) && isTreasurer))

  const canReview = canApprove || canReject || canResolve
  const small = `${PILL} px-3 py-1 text-xs disabled:opacity-50`

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="flex flex-wrap items-start gap-x-3.5 gap-y-3 px-4 py-4 md:flex-nowrap md:px-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Receipt size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-foreground">{item.description}</div>
          <div className="text-[13px] text-muted-foreground mt-0.5">
            {item.submitter_name} · {dayText(item.occurred_on)}
            {item.proposal_label && ` · ${item.proposal_label}`}
          </div>
          {item.approved_by && (
            <div className="text-[13px] text-muted-foreground mt-0.5">
              Approved by {item.approver_name}
            </div>
          )}
          {item.allocations.length > 0 && (
            <div className="text-[13px] text-muted-foreground mt-0.5">
              {item.allocations.length === 1 ? 'Budget line: ' : 'Split across budget lines: '}
              {item.allocations.map((a, i) => (
                <span key={a.line_item_id}>
                  {i > 0 && ' · '}
                  <span className="text-foreground">{a.description}</span>
                  {item.allocations.length > 1 && ` $${money(a.amount)}`}
                </span>
              ))}
            </div>
          )}
          {item.status === 'submitted' && item.return_note && (
            <div className="mt-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900 dark:bg-amber-900/20 dark:text-amber-300">
              <span className="font-semibold">Sent back by the treasurer:</span> {item.return_note}
            </div>
          )}
          {item.resolved_by && (
            <div className="text-[13px] text-muted-foreground mt-0.5">
              {item.status === 'rejected' ? 'Rejected' : 'Closed'} by {item.resolver_name}
              {item.resolution_note && `: ${item.resolution_note}`}
            </div>
          )}
          {canEditSplit && (
            <BudgetLinePicker
              item={item}
              disabled={isPending || acting}
              onSaved={onAction}
              onError={onError}
            />
          )}
          <ReceiptLinks item={item} onError={onError} />
        </div>
        <div className="flex basis-full flex-wrap items-center gap-2 pl-[54px] md:shrink-0 md:basis-auto md:flex-col md:flex-nowrap md:items-end md:pl-0">
          <span className="text-lg font-semibold tabular-nums text-foreground">
            ${money(item.amount)}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[item.status] ?? ''}`}
          >
            {STATUS_LABELS[item.status] ?? item.status}
          </span>
          {canReview && (
            <button
              type="button"
              onClick={handleOpenActions}
              disabled={isPending || acting}
              aria-expanded={showActions}
              className={`${small} ${showActions ? PILL_QUIET : PILL_BRAND}`}
            >
              {showActions ? 'Hide' : canResolve ? 'Pay or credit' : 'Review'}
            </button>
          )}
          {!canReview && canWithdraw && (
            <button
              type="button"
              disabled={isPending || acting}
              onClick={() => {
                if (!confirm('Withdraw this request? It is deleted and cannot be recovered.'))
                  return
                act(() => withdrawReimbursement({ id: item.id }))
              }}
              className={`${small} ${PILL_QUIET}`}
            >
              Withdraw
            </button>
          )}
        </div>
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
