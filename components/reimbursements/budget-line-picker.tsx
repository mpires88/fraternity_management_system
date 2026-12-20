'use client'

import { useState } from 'react'
import { getProposalLineItems, setReimbursementLineItem } from '@/actions/reimbursements.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'
import { money, SMALL_INPUT } from './reimbursement-status'

/**
 * Lets the area officer or treasurer assign an approved, not-yet-paid request
 * to a budget line (or change / clear it), so the budget page can show what
 * has been spent against each line.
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
  const [lineId, setLineId] = useState(item.line_item_id ?? '')
  const [lines, setLines] = useState<Array<{
    id: string
    description: string
    amount: number
  }> | null>(null)

  async function handleOpen() {
    setOpen(true)
    setLineId(item.line_item_id ?? '')
    if (lines !== null || !item.proposal_id) return
    const result = await getProposalLineItems({ proposalId: item.proposal_id })
    if (result.success && result.data) {
      setLines(result.data)
    } else {
      setLines([])
      onError('Could not load the budget lines')
    }
  }

  async function handleSave() {
    setSaving(true)
    try {
      const result = await setReimbursementLineItem({ id: item.id, line_item_id: lineId || null })
      if (result.success) {
        setOpen(false)
        onSaved()
      } else {
        onError(result.error ?? 'Could not change the budget line')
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
        {item.line_item_id ? 'Change budget line' : 'Assign to a budget line'}
      </button>
    )
  }

  const small = `${PILL} px-3 py-1 text-xs disabled:opacity-50`
  return (
    <div className="mt-2 flex items-center gap-2 flex-wrap">
      <label htmlFor={`line-${item.id}`} className="text-[13px] text-muted-foreground">
        Budget line
      </label>
      {lines === null ? (
        <span className="text-[13px] text-muted-foreground">Loading…</span>
      ) : (
        <select
          id={`line-${item.id}`}
          value={lineId}
          onChange={(e) => setLineId(e.target.value)}
          className={SMALL_INPUT}
        >
          <option value="">No specific line</option>
          {lines.map((li) => (
            <option key={li.id} value={li.id}>
              {li.description} (${money(li.amount)} budgeted)
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={handleSave}
        disabled={saving || lines === null || lineId === (item.line_item_id ?? '')}
        className={`${small} ${PILL_BRAND}`}
      >
        {saving ? 'Saving…' : 'Save'}
      </button>
      <button type="button" onClick={() => setOpen(false)} className={`${small} ${PILL_QUIET}`}>
        Cancel
      </button>
    </div>
  )
}
