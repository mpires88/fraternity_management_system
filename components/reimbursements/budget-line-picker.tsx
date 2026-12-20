'use client'

import { useState } from 'react'
import { getProposalLineItems, setReimbursementAllocations } from '@/actions/reimbursements.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'
import { validateSplit } from '@/lib/utils/budgets'
import {
  allocationsFromRows,
  type BudgetLine,
  rowsFromAllocations,
  SplitEditor,
  type SplitRow,
} from './split-editor'

/**
 * Lets the area officer or treasurer file a request under one budget line or
 * split it across several, so the budget page can show what has been spent
 * against each line. The treasurer accepts the split by paying, or sends the
 * request back.
 */
export function BudgetLinePicker({
  item,
  disabled,
  onSaved,
  onError,
}: {
  item: ReimbursementWithDetails
  disabled: boolean
  onSaved: () => void
  onError: (msg: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [rows, setRows] = useState<SplitRow[]>(() => rowsFromAllocations(item.allocations))
  const [lines, setLines] = useState<BudgetLine[] | null>(null)

  async function handleOpen() {
    setOpen(true)
    setRows(rowsFromAllocations(item.allocations))
    if (lines !== null || !item.proposal_id) return
    const result = await getProposalLineItems({ proposalId: item.proposal_id })
    if (result.success && result.data) {
      setLines(result.data)
    } else {
      setLines([])
      onError('Could not load the budget lines')
    }
  }

  const allocations = allocationsFromRows(rows, item.amount)
  const problem = validateSplit(item.amount, allocations)

  async function handleSave() {
    setSaving(true)
    try {
      const result = await setReimbursementAllocations({ id: item.id, allocations })
      if (result.success) {
        setOpen(false)
        onSaved()
      } else {
        onError(result.error ?? 'Could not save the budget lines')
      }
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={handleOpen}
        disabled={disabled}
        className="mt-1.5 block text-[13px] font-semibold text-brand hover:underline disabled:opacity-50"
      >
        {item.allocations.length > 0 ? 'Change budget lines' : 'Assign to budget lines'}
      </button>
    )
  }

  const small = `${PILL} px-3 py-1 text-xs disabled:opacity-50`
  return (
    <div className="mt-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-3 space-y-2.5">
      <div className="text-[13px] font-semibold text-foreground">Budget lines</div>
      {lines === null ? (
        <p className="text-[13px] text-muted-foreground">Loading…</p>
      ) : lines.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">This budget area has no lines.</p>
      ) : (
        <SplitEditor
          idPrefix={`split-${item.id}`}
          amount={item.amount}
          lines={lines}
          rows={rows}
          onChange={setRows}
        />
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !lines?.length || problem !== null}
          className={`${small} ${PILL_BRAND}`}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={`${small} ${PILL_QUIET}`}>
          Cancel
        </button>
      </div>
    </div>
  )
}
