'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { createLineItem } from '@/actions/budgets.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'

/** Inline "+ Add line item" row for a proposal. */
export function AddLineItemForm({
  proposalId,
  isPending,
  onError,
  onRefresh,
}: {
  proposalId: string
  isPending: boolean
  onError: (message: string | null) => void
  onRefresh: () => void
}) {
  const [addingItem, setAddingItem] = useState(false)
  const [newItem, setNewItem] = useState({ description: '', amount: '', category: '' })

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault()
    if (!newItem.description.trim() || !newItem.amount) return
    onError(null)
    const result = await createLineItem({
      proposal_id: proposalId,
      description: newItem.description.trim(),
      amount: Number.parseFloat(newItem.amount),
      category: newItem.category.trim() || null,
    })
    if (result.success) {
      setNewItem({ description: '', amount: '', category: '' })
      setAddingItem(false)
      onRefresh()
    } else {
      onError(result.error ?? 'Could not add the line item. Please try again.')
    }
  }

  return (
    <div className="px-4 py-3 md:px-5 border-t border-border">
      {addingItem ? (
        <form onSubmit={handleAddItem} className="flex gap-2 items-center flex-wrap">
          <div className="flex-1 min-w-48">
            <input
              type="text"
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
              placeholder="Description (what the money is for)"
              required
              aria-label="Line item description"
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand/40"
            />
          </div>
          <div className="w-36">
            <input
              type="text"
              value={newItem.category}
              onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
              placeholder="Category"
              aria-label="Line item category"
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand/40"
            />
          </div>
          <div className="w-28">
            <input
              type="number"
              step="0.01"
              min="0"
              value={newItem.amount}
              onChange={(e) => setNewItem({ ...newItem, amount: e.target.value })}
              placeholder="0.00"
              required
              aria-label="Line item amount in dollars"
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand/40 text-right"
            />
          </div>
          <button
            type="submit"
            disabled={isPending || !newItem.description.trim() || !newItem.amount}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setAddingItem(false)}
            className={`${PILL} ${PILL_QUIET}`}
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAddingItem(true)}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
        >
          <Plus size={14} />
          Add line item
        </button>
      )}
    </div>
  )
}
