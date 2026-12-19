'use client'

import { useState } from 'react'
import {
  applyCredit,
  approveReimbursement,
  reimburse,
  rejectReimbursement,
  withdrawReimbursement,
} from '@/actions/reimbursements.action'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'

export type ReimbursementPermissions = {
  canApprove: boolean
  canReject: boolean
  canResolve: boolean
  canWithdraw: boolean
}

/** Approve (optionally pinned to a budget line), pay out / credit, reject, withdraw. */
export function ReimbursementActions({
  item,
  can,
  lineItems,
  creditTargets,
  acting,
  act,
}: {
  item: ReimbursementWithDetails
  can: ReimbursementPermissions
  lineItems: Array<{ id: string; description: string; amount: number }> | null
  creditTargets: Array<{ id: string; title: string }> | null
  acting: boolean
  act: (fn: () => Promise<{ success: boolean; error?: string }>) => void
}) {
  const { canApprove, canReject, canResolve, canWithdraw } = can
  const [resolveNote, setResolveNote] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [externalRef, setExternalRef] = useState('')
  const [pinLineItemId, setPinLineItemId] = useState('')
  const [creditAssignmentId, setCreditAssignmentId] = useState('')

  return (
    <div className="border-t border-border pt-3 space-y-3">
      {canApprove && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground">
            Approve — confirms this is a legitimate expense in your budget area; the treasurer then
            pays it out or applies it as a credit
          </div>
          {lineItems && lineItems.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor={`pin-${item.id}`} className="text-xs text-muted-foreground">
                Budget line
              </label>
              <select
                id={`pin-${item.id}`}
                value={pinLineItemId}
                onChange={(e) => setPinLineItemId(e.target.value)}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
              >
                <option value="">No specific line</option>
                {lineItems.map((li) => (
                  <option key={li.id} value={li.id}>
                    {li.description} (${li.amount.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            disabled={acting}
            onClick={() =>
              act(() =>
                approveReimbursement({
                  id: item.id,
                  line_item_id: pinLineItemId || null,
                })
              )
            }
            className="text-sm px-3 py-1.5 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
          >
            Approve
          </button>
        </div>
      )}

      {canResolve && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground">
            Resolve — pay out through your normal channel and record it here, or apply the amount as
            a credit against one of {item.submitter_name}&apos;s payment obligations
          </div>
          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={resolveNote}
              onChange={(e) => setResolveNote(e.target.value)}
              placeholder="Note (optional)"
              aria-label="Resolution note"
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            />
            <div className="flex gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={externalRef}
                  onChange={(e) => setExternalRef(e.target.value)}
                  placeholder="Ref # (optional)"
                  aria-label="External payment reference"
                  className="w-32 rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    act(() =>
                      reimburse({
                        id: item.id,
                        note: resolveNote || null,
                        external_ref: externalRef || null,
                      })
                    )
                  }
                  className="text-sm px-3 py-1.5 rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  Pay Out
                </button>
              </div>
              {creditTargets && creditTargets.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={creditAssignmentId}
                    onChange={(e) => setCreditAssignmentId(e.target.value)}
                    aria-label="Payment obligation to credit"
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                  >
                    <option value="">Pick their obligation...</option>
                    {creditTargets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={acting || !creditAssignmentId}
                    onClick={() => {
                      if (
                        !confirm(
                          `Apply $${item.amount.toFixed(2)} as a credit toward this obligation? This resolves the request and cannot be undone here.`
                        )
                      )
                        return
                      act(() =>
                        applyCredit({
                          id: item.id,
                          assignment_id: creditAssignmentId,
                          note: resolveNote || null,
                        })
                      )
                    }}
                    className="text-sm px-3 py-1.5 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                  >
                    Apply Credit
                  </button>
                </div>
              )}
              {creditTargets && creditTargets.length === 0 && (
                <span className="text-xs text-muted-foreground self-center">
                  {item.submitter_name} has no open payment obligations to credit — use Pay Out
                  instead.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {canReject && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason (the requester sees this)"
            aria-label="Rejection reason"
            className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
          />
          <button
            type="button"
            disabled={acting}
            onClick={() =>
              act(() => rejectReimbursement({ id: item.id, note: rejectReason || null }))
            }
            className="text-sm px-3 py-1.5 rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            Reject
          </button>
        </div>
      )}

      {canWithdraw && (
        <button
          type="button"
          disabled={acting}
          onClick={() => {
            if (!confirm('Withdraw this request? It is deleted and cannot be recovered.')) return
            act(() => withdrawReimbursement({ id: item.id }))
          }}
          className="text-sm px-3 py-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors"
        >
          Withdraw
        </button>
      )}
    </div>
  )
}
