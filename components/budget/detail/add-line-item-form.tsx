'use client'

import { useState } from 'react'
import { createLineItem } from '@/actions/budgets.action'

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
      onError(result.error ?? 'Add failed')
    }
  }

  return (
    <div className="px-4 py-3 border-t border-border">
      {addingItem ? (
        <form onSubmit={handleAddItem} className="flex gap-2 items-end">
          <div className="flex-1">
            <input
              type="text"
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
              placeholder="Description (what the money is for)"
              required
              aria-label="Line item description"
              className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm"
            />
          </div>
          <div className="w-28">
            <input
              type="text"
              value={newItem.category}
              onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
              placeholder="Category"
              aria-label="Line item category"
              className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm"
            />
          </div>
          <div className="w-24">
            <input
              type="number"
              step="0.01"
              min="0"
              value={newItem.amount}
              onChange={(e) => setNewItem({ ...newItem, amount: e.target.value })}
              placeholder="0.00"
              required
              aria-label="Line item amount in dollars"
              className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm text-right"
            />
          </div>
          <button
            type="submit"
            disabled={isPending || !newItem.description.trim() || !newItem.amount}
            className="px-2 py-1.5 text-xs font-medium rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setAddingItem(false)}
            className="px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted rounded transition-colors"
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAddingItem(true)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          + Add line item
        </button>
      )}
    </div>
  )
}
