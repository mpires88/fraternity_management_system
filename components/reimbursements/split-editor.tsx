'use client'

import { Plus, X } from 'lucide-react'
import { type LineAllocation, validateSplit } from '@/lib/utils/budgets'
import { money, SMALL_INPUT } from './reimbursement-status'

export type BudgetLine = { id: string; description: string; amount: number }
export type SplitRow = { line_item_id: string; amount: string }

/** Editor rows for an existing split; one empty row when nothing is assigned. */
export function rowsFromAllocations(allocations: LineAllocation[]): SplitRow[] {
  if (allocations.length === 0) return [{ line_item_id: '', amount: '' }]
  return allocations.map((a) => ({ line_item_id: a.line_item_id, amount: a.amount.toFixed(2) }))
}

/**
 * What the rows mean: a single row is the whole request on that line (or on
 * no line at all); several rows are a split with an amount on each.
 */
export function allocationsFromRows(rows: SplitRow[], amount: number): LineAllocation[] {
  if (rows.length === 1) {
    return rows[0].line_item_id ? [{ line_item_id: rows[0].line_item_id, amount }] : []
  }
  return rows.map((r) => ({
    line_item_id: r.line_item_id,
    amount: Number.parseFloat(r.amount) || 0,
  }))
}

/** Pick one budget line for a request, or split it across several. */
export function SplitEditor({
  idPrefix,
  amount,
  lines,
  rows,
  onChange,
}: {
  idPrefix: string
  amount: number
  lines: BudgetLine[]
  rows: SplitRow[]
  onChange: (rows: SplitRow[]) => void
}) {
  const split = rows.length > 1
  const problem = validateSplit(amount, allocationsFromRows(rows, amount))
  const setRow = (index: number, patch: Partial<SplitRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))

  function addRow() {
    // Going from one line to a split: the first line starts with the whole
    // amount, and the officer moves part of it to the new line
    if (!split) {
      onChange([
        { ...rows[0], amount: amount.toFixed(2) },
        { line_item_id: '', amount: '' },
      ])
      return
    }
    const usedCents = rows.reduce(
      (sum, r) => sum + Math.round((Number.parseFloat(r.amount) || 0) * 100),
      0
    )
    const leftCents = Math.max(0, Math.round(amount * 100) - usedCents)
    onChange([...rows, { line_item_id: '', amount: leftCents ? (leftCents / 100).toFixed(2) : '' }])
  }

  return (
    <div className="space-y-2">
      {rows.map((row, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity besides their position
        <div key={index} className="flex items-center gap-2 flex-wrap">
          <select
            value={row.line_item_id}
            onChange={(e) => setRow(index, { line_item_id: e.target.value })}
            aria-label={split ? `Budget line ${index + 1}` : 'Budget line'}
            id={index === 0 ? `${idPrefix}-line` : undefined}
            className={`${SMALL_INPUT} min-w-56`}
          >
            <option value="">{split ? 'Pick a line…' : 'No specific line'}</option>
            {lines.map((line) => (
              <option
                key={line.id}
                value={line.id}
                disabled={rows.some((r, i) => i !== index && r.line_item_id === line.id)}
              >
                {line.description} (${money(line.amount)} budgeted)
              </option>
            ))}
          </select>
          {split && (
            <>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={row.amount}
                onChange={(e) => setRow(index, { amount: e.target.value })}
                placeholder="0.00"
                aria-label={`Amount for budget line ${index + 1}`}
                className={`${SMALL_INPUT} w-28 text-right`}
              />
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
                aria-label={`Remove budget line ${index + 1}`}
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>
      ))}
      <div className="flex items-center gap-3 flex-wrap">
        {rows.length < lines.length && (
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline"
          >
            <Plus size={13} />
            {split ? 'Add another line' : 'Split across more lines'}
          </button>
        )}
        {split && (
          <span
            role="status"
            className={`text-[13px] ${problem ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}
          >
            {problem ?? `Adds up to the full $${money(amount)}`}
          </span>
        )}
      </div>
    </div>
  )
}
