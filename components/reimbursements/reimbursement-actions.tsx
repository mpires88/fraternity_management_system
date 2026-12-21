'use client'

import { useState } from 'react'
import {
  applyCredit,
  approveReimbursement,
  reimburse,
  rejectReimbursement,
  sendBackReimbursement,
  withdrawReimbursement,
} from '@/actions/reimbursements.action'
import { PILL, PILL_BRAND, PILL_DESTRUCTIVE, PILL_QUIET } from '@/components/home/pill-styles'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'
import { validateSplit } from '@/lib/utils/budgets'
import { money, SMALL_INPUT } from './reimbursement-status'
import {
  allocationsFromRows,
  rowsFromAllocations,
  SplitEditor,
  type SplitRow,
} from './split-editor'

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
  const [sendBackNote, setSendBackNote] = useState('')
  const [splitRows, setSplitRows] = useState<SplitRow[]>(() =>
    rowsFromAllocations(item.allocations)
  )
  const split = allocationsFromRows(splitRows, item.amount)
  const splitProblem = lineItems?.length ? validateSplit(item.amount, split) : null
  const [creditAssignmentId, setCreditAssignmentId] = useState('')

  const small = `${PILL} disabled:opacity-50`
  const heading = 'text-sm font-semibold text-foreground'
  const help = 'text-[13px] text-muted-foreground'

  return (
    <div className="border-t border-border bg-muted/40 divide-y divide-border">
      {canApprove && (
        <div className="px-4 py-4 md:px-5 space-y-2.5">
          <div>
            <div className={heading}>Approve</div>
            <p className={help}>
              You are confirming this is a real expense in your budget area. The treasurer then pays
              it out or applies it as a credit.
            </p>
          </div>
          {lineItems && lineItems.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor={`approve-${item.id}-line`} className="text-[13px] font-semibold">
                Which budget line does it come from?
              </label>
              <SplitEditor
                idPrefix={`approve-${item.id}`}
                amount={item.amount}
                lines={lineItems}
                rows={splitRows}
                onChange={setSplitRows}
              />
            </div>
          )}
          <button
            type="button"
            disabled={acting || splitProblem !== null}
            onClick={() =>
              act(() =>
                approveReimbursement({
                  id: item.id,
                  // Only send a split when the lines were loaded to choose from
                  allocations: lineItems?.length ? split : undefined,
                })
              )
            }
            className={`${small} ${PILL_BRAND}`}
          >
            Approve
          </button>
        </div>
      )}

      {canResolve && (
        <div className="px-4 py-4 md:px-5 space-y-2.5">
          <div>
            <div className={heading}>Pay out or credit</div>
            <p className={help}>
              Pay {item.submitter_name} the way you normally do and record it here, or take the
              amount off something they owe.
            </p>
          </div>
          <input
            type="text"
            value={resolveNote}
            onChange={(e) => setResolveNote(e.target.value)}
            placeholder="Note (optional)"
            aria-label="Resolution note"
            className={`${SMALL_INPUT} w-full`}
          />
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={externalRef}
              onChange={(e) => setExternalRef(e.target.value)}
              placeholder="Check or payment # (optional)"
              aria-label="External payment reference"
              className={`${SMALL_INPUT} w-60`}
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
              className={`${small} ${PILL_BRAND}`}
            >
              Mark as paid out
            </button>
          </div>
          {creditTargets && creditTargets.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={creditAssignmentId}
                onChange={(e) => setCreditAssignmentId(e.target.value)}
                aria-label="Payment obligation to credit"
                className={`${SMALL_INPUT} w-60`}
              >
                <option value="">Pick something they owe…</option>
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
                      `Apply $${money(item.amount)} as a credit toward this obligation? This closes the request and cannot be undone here.`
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
                className={`${small} ${PILL_QUIET}`}
              >
                Apply as credit
              </button>
            </div>
          )}
          {creditTargets && creditTargets.length === 0 && (
            <p className={help}>
              {item.submitter_name} does not owe anything right now, so there is nothing to credit.
            </p>
          )}
        </div>
      )}

      {canResolve && item.proposal_id && (
        <div className="px-4 py-4 md:px-5 space-y-2.5">
          <div>
            <div className={heading}>Send back to the officer</div>
            <p className={help}>
              Use this if you disagree with the budget lines it was filed under. It goes back to the{' '}
              {item.proposal_label ?? 'area officer'} to change and approve again.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={sendBackNote}
              onChange={(e) => setSendBackNote(e.target.value)}
              placeholder="What should change? (the officer sees this)"
              aria-label="Why it is being sent back"
              className={`${SMALL_INPUT} flex-1 min-w-48`}
            />
            <button
              type="button"
              disabled={acting || !sendBackNote.trim()}
              onClick={() =>
                act(() => sendBackReimbursement({ id: item.id, note: sendBackNote.trim() }))
              }
              className={`${small} ${PILL_QUIET}`}
            >
              Send back
            </button>
          </div>
        </div>
      )}

      {canReject && (
        <div className="px-4 py-4 md:px-5 space-y-2.5">
          <div className={heading}>Reject</div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason (the requester sees this)"
              aria-label="Rejection reason"
              className={`${SMALL_INPUT} flex-1 min-w-48`}
            />
            <button
              type="button"
              disabled={acting}
              onClick={() =>
                act(() => rejectReimbursement({ id: item.id, note: rejectReason || null }))
              }
              className={`${small} ${PILL_DESTRUCTIVE}`}
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {canWithdraw && (
        <div className="px-4 py-4 md:px-5 flex items-center justify-between gap-3 flex-wrap">
          <p className={help}>This is your own request. You can take it back while it waits.</p>
          <button
            type="button"
            disabled={acting}
            onClick={() => {
              if (!confirm('Withdraw this request? It is deleted and cannot be recovered.')) return
              act(() => withdrawReimbursement({ id: item.id }))
            }}
            className={`${small} ${PILL_QUIET}`}
          >
            Withdraw
          </button>
        </div>
      )}
    </div>
  )
}
