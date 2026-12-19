'use client'

import { useState } from 'react'
import { createProposal } from '@/actions/budgets.action'

type Option = { id: string; name: string }

/** Treasurer form to add a proposal for a position, a subgroup, or the whole budget. */
export function AddProposalForm({
  budgetId,
  positions,
  subgroups,
  isPending,
  run,
}: {
  budgetId: string
  positions: Option[]
  subgroups: Option[]
  isPending: boolean
  run: (action: () => Promise<{ success: boolean; error?: string }>) => void
}) {
  const [showAddProposal, setShowAddProposal] = useState(false)
  const [newProposal, setNewProposal] = useState({ position_id: '', subgroup_id: '' })

  async function handleAddProposal(e: React.FormEvent) {
    e.preventDefault()
    run(async () => {
      const result = await createProposal({
        budget_id: budgetId,
        position_id: newProposal.position_id || null,
        subgroup_id: newProposal.subgroup_id || null,
      })
      if (result.success) {
        setShowAddProposal(false)
        setNewProposal({ position_id: '', subgroup_id: '' })
      }
      return result
    })
  }

  return (
    <div>
      {showAddProposal ? (
        <form
          onSubmit={handleAddProposal}
          className="rounded-lg border border-border p-4 space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="p-pos" className="text-sm font-medium text-muted-foreground">
                Position
              </label>
              <select
                id="p-pos"
                value={newProposal.position_id}
                onChange={(e) =>
                  setNewProposal({
                    ...newProposal,
                    position_id: e.target.value,
                    subgroup_id: '',
                  })
                }
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">General (no position)</option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                Pick the officer position this budget area belongs to, or leave as General for a
                single whole-budget proposal (e.g. a house bill).
              </p>
            </div>
            {!newProposal.position_id && (
              <div>
                <label htmlFor="p-sub" className="text-sm font-medium text-muted-foreground">
                  Subgroup
                </label>
                <select
                  id="p-sub"
                  value={newProposal.subgroup_id}
                  onChange={(e) => setNewProposal({ ...newProposal, subgroup_id: e.target.value })}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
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
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddProposal(false)}
              className="px-3 py-1.5 text-sm rounded-md text-muted-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              Add Proposal
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowAddProposal(true)}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          + Add proposal
        </button>
      )}
    </div>
  )
}
