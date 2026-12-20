'use client'

import { useState } from 'react'
import { deleteLineItem, updateLineItem } from '@/actions/budgets.action'
import type { ProposalWithItems } from '@/dal/budgets'
import { money } from '../budget-status'

/** A proposal's line items, with inline edit/delete when the viewer may edit. */
export function LineItemsTable({
  items,
  canEdit,
  isPending,
  onError,
  onRefresh,
}: {
  items: ProposalWithItems['line_items']
  canEdit: boolean
  isPending: boolean
  onError: (message: string | null) => void
  onRefresh: () => void
}) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editItem, setEditItem] = useState({ description: '', amount: '', category: '' })

  async function handleSaveItem(itemId: string) {
    onError(null)
    const result = await updateLineItem({
      id: itemId,
      description: editItem.description.trim(),
      amount: Number.parseFloat(editItem.amount),
      category: editItem.category.trim() || null,
    })
    if (result.success) {
      setEditingItemId(null)
      onRefresh()
    } else {
      onError(result.error ?? 'That did not save. Please try again.')
    }
  }

  async function handleDeleteItem(itemId: string) {
    onError(null)
    const result = await deleteLineItem({ id: itemId })
    if (result.success) {
      onRefresh()
    } else {
      onError(result.error ?? 'That did not save. Please try again.')
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[13px] text-muted-foreground">
            <th className="text-left px-4 md:px-5 py-2.5 font-semibold">Description</th>
            <th className="text-left px-4 md:px-5 py-2.5 font-semibold">Category</th>
            <th className="text-right px-4 md:px-5 py-2.5 font-semibold">Amount</th>
            {canEdit && (
              <th className="w-28 px-4 md:px-5 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((item) =>
            editingItemId === item.id ? (
              <tr key={item.id} className="border-t border-border">
                <td className="px-4 md:px-5 py-2.5">
                  <input
                    type="text"
                    value={editItem.description}
                    onChange={(e) => setEditItem({ ...editItem, description: e.target.value })}
                    aria-label="Description"
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </td>
                <td className="px-4 md:px-5 py-2.5">
                  <input
                    type="text"
                    value={editItem.category}
                    onChange={(e) => setEditItem({ ...editItem, category: e.target.value })}
                    aria-label="Category"
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </td>
                <td className="px-4 md:px-5 py-2.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editItem.amount}
                    onChange={(e) => setEditItem({ ...editItem, amount: e.target.value })}
                    aria-label="Amount in dollars"
                    className="w-28 rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand/40 text-right ml-auto block"
                  />
                </td>
                <td className="px-4 md:px-5 py-2.5">
                  <div className="flex gap-3 justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveItem(item.id)}
                      disabled={isPending}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingItemId(null)}
                      className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              <tr
                key={item.id}
                className="border-t border-border hover:bg-accent/40 transition-colors"
              >
                <td className="px-4 md:px-5 py-2.5">{item.description}</td>
                <td className="px-4 md:px-5 py-2.5 text-muted-foreground">
                  {item.category || '—'}
                </td>
                <td className="px-4 md:px-5 py-2.5 text-right tabular-nums font-semibold">
                  ${money(item.amount)}
                </td>
                {canEdit && (
                  <td className="px-4 md:px-5 py-2.5">
                    <div className="flex gap-3 justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItemId(item.id)
                          setEditItem({
                            description: item.description,
                            amount: String(item.amount),
                            category: item.category ?? '',
                          })
                        }}
                        className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        disabled={isPending}
                        className="text-xs font-semibold text-destructive hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            )
          )}
        </tbody>
      </table>
    </div>
  )
}
