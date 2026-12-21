'use client'

import { useState } from 'react'
import { deleteLineItem, updateLineItem } from '@/actions/budgets.action'
import type { ProposalWithItems } from '@/dal/budgets'
import { money } from '../budget-status'
import { SpentBar } from './spent-bar'

/** A proposal's line items, with inline edit/delete when the viewer may edit. */
export function LineItemsTable({
  items,
  canEdit,
  spending,
  isPending,
  onError,
  onRefresh,
}: {
  items: ProposalWithItems['line_items']
  canEdit: boolean
  /** Spent per line (and not assigned to any line); null hides the column. */
  spending: { unassigned: number; byLine: Record<string, number> } | null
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
            <th className="text-right px-4 md:px-5 py-2.5 font-semibold">
              {spending ? 'Budgeted' : 'Amount'}
            </th>
            {spending && (
              <th className="text-left px-4 md:px-5 py-2.5 font-semibold w-56">Spent</th>
            )}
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
                {spending && <td />}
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
                {spending && (
                  <td className="px-4 md:px-5 py-2.5">
                    <SpentCell spent={spending.byLine[item.id] ?? 0} budgeted={item.amount} />
                  </td>
                )}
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
          {spending && spending.unassigned > 0 && (
            <tr className="border-t border-border">
              <td className="px-4 md:px-5 py-2.5 text-muted-foreground" colSpan={3}>
                Not assigned to a line
              </td>
              <td className="px-4 md:px-5 py-2.5 font-semibold tabular-nums">
                ${money(spending.unassigned)}
              </td>
              {canEdit && <td />}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

/** Spent amount with a bar against the line's budget; amber once it goes over. */
function SpentCell({ spent, budgeted }: { spent: number; budgeted: number }) {
  if (spent <= 0) return <span className="text-muted-foreground">$0.00</span>
  const overCents = Math.round(spent * 100) - Math.round(budgeted * 100)
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold tabular-nums">${money(spent)}</span>
        {overCents > 0 && (
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            ${money(overCents / 100)} over
          </span>
        )}
      </div>
      <SpentBar spent={spent} budgeted={budgeted} />
    </div>
  )
}
