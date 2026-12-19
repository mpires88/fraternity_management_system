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
      onError(result.error ?? 'Unknown error')
    }
  }

  async function handleDeleteItem(itemId: string) {
    onError(null)
    const result = await deleteLineItem({ id: itemId })
    if (result.success) {
      onRefresh()
    } else {
      onError(result.error ?? 'Unknown error')
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-muted/30 text-muted-foreground">
            <th className="text-left px-4 py-2 font-medium">Description</th>
            <th className="text-left px-4 py-2 font-medium">Category</th>
            <th className="text-right px-4 py-2 font-medium">Amount</th>
            {canEdit && <th className="w-20 px-4 py-2" />}
          </tr>
        </thead>
        <tbody>
          {items.map((item) =>
            editingItemId === item.id ? (
              <tr key={item.id} className="border-t border-border">
                <td className="px-4 py-2">
                  <input
                    type="text"
                    value={editItem.description}
                    onChange={(e) => setEditItem({ ...editItem, description: e.target.value })}
                    className="w-full rounded border border-input bg-background px-2 py-1 text-sm"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="text"
                    value={editItem.category}
                    onChange={(e) => setEditItem({ ...editItem, category: e.target.value })}
                    className="w-full rounded border border-input bg-background px-2 py-1 text-sm"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editItem.amount}
                    onChange={(e) => setEditItem({ ...editItem, amount: e.target.value })}
                    className="w-24 rounded border border-input bg-background px-2 py-1 text-sm text-right ml-auto block"
                  />
                </td>
                <td className="px-4 py-2">
                  <div className="flex gap-1 justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveItem(item.id)}
                      disabled={isPending}
                      className="text-xs text-green-600 hover:text-green-700"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingItemId(null)}
                      className="text-xs text-muted-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              <tr
                key={item.id}
                className="border-t border-border hover:bg-muted/20 transition-colors"
              >
                <td className="px-4 py-2">{item.description}</td>
                <td className="px-4 py-2 text-muted-foreground">{item.category || '—'}</td>
                <td className="px-4 py-2 text-right tabular-nums font-medium">
                  ${money(item.amount)}
                </td>
                {canEdit && (
                  <td className="px-4 py-2">
                    <div className="flex gap-1 justify-end">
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
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        disabled={isPending}
                        className="text-xs text-red-500 hover:text-red-600"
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
