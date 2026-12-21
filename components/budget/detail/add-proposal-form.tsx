'use client'

import { useState } from 'react'
import { createProposal } from '@/actions/budgets.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { ERROR_BANNER } from '../budget-status'

type Option = { id: string; name: string }

/** Treasurer dialog to add a proposal for a position, a subgroup, or the whole budget. */
export function AddProposalDialog({
  budgetId,
  positions,
  subgroups,
  onClose,
  onAdded,
}: {
  budgetId: string
  positions: Option[]
  subgroups: Option[]
  onClose: () => void
  onAdded: () => void
}) {
  const [positionId, setPositionId] = useState('')
  const [subgroupId, setSubgroupId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleAddProposal(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    const result = await createProposal({
      budget_id: budgetId,
      position_id: positionId || null,
      subgroup_id: subgroupId || null,
    })
    setSaving(false)
    if (result.success) {
      onAdded()
    } else {
      setError(result.error ?? 'Could not add the proposal. Please try again.')
    }
  }

  return (
    <FormDialog
      title="Add a proposal"
      description="A proposal is one officer's or committee's share of the budget."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          <button
            type="submit"
            form="add-proposal"
            disabled={saving}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {saving ? 'Adding…' : 'Add proposal'}
          </button>
        </>
      }
    >
      <form id="add-proposal" onSubmit={handleAddProposal} className="space-y-4">
        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}
        <div>
          <label htmlFor="p-pos" className={FIELD_LABEL}>
            Officer position
          </label>
          <select
            id="p-pos"
            value={positionId}
            onChange={(e) => {
              setPositionId(e.target.value)
              setSubgroupId('')
            }}
            className={FIELD_INPUT}
          >
            <option value="">General (no position)</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Whoever holds the position can fill it in. Leave it as General for a single whole-budget
            proposal, such as a house bill.
          </p>
        </div>
        {!positionId && subgroups.length > 0 && (
          <div>
            <label htmlFor="p-sub" className={FIELD_LABEL}>
              Subgroup (optional)
            </label>
            <select
              id="p-sub"
              value={subgroupId}
              onChange={(e) => setSubgroupId(e.target.value)}
              className={FIELD_INPUT}
            >
              <option value="">None</option>
              {subgroups.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </form>
    </FormDialog>
  )
}
