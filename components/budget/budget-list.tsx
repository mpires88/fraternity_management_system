'use client'

import { Archive, ChevronRight, Plus, Wallet } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { archiveBudget, createBudget } from '@/actions/budgets.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { BudgetRow } from '@/dal/budgets'
import {
  APPROVAL_LABELS,
  APPROVAL_MODES,
  ERROR_BANNER,
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_PILL,
} from './budget-status'

type Props = {
  budgets: BudgetRow[]
  canManage: boolean
  basePath: string
  termId: string
  termName: string
  relatedGroups: Array<{ id: string; name: string }>
}

const LIST = 'rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden'
const HEADING = 'text-base font-semibold tracking-tight text-foreground mb-2.5'

export function BudgetList({
  budgets,
  canManage,
  basePath,
  termId,
  termName,
  relatedGroups,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showCreate, setShowCreate] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  async function handleArchive(budget: BudgetRow) {
    if (
      !confirm(
        `Archive "${budget.title}"? It moves to the archived list and can no longer be edited.`
      )
    )
      return
    setListError(null)
    const result = await archiveBudget({ id: budget.id })
    if (result.success) {
      startTransition(() => router.refresh())
    } else {
      setListError(result.error ?? 'Could not archive the budget')
    }
  }

  const activeBudgets = budgets.filter((b) => b.status !== 'archived')
  const archivedBudgets = budgets.filter((b) => b.status === 'archived')
  const groupName = (id: string | null) => relatedGroups.find((g) => g.id === id)?.name

  const rows = (list: BudgetRow[], archived = false) => (
    <ul className={LIST}>
      {list.map((budget) => {
        const approver = groupName(budget.approver_group_id)
        return (
          <li key={budget.id} className="flex items-center hover:bg-accent/50 transition-colors">
            <Link
              href={`${basePath}/budget/${budget.id}`}
              className="flex min-w-0 flex-1 items-center gap-3.5 px-4 py-3.5 md:px-5"
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${archived ? 'bg-muted text-muted-foreground' : 'bg-brand/10 text-brand'}`}
              >
                <Wallet size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-foreground max-md:whitespace-normal">
                  {budget.title}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {APPROVAL_LABELS[budget.approval_mode] ?? budget.approval_mode}
                  {budget.approver_group_id && ` · approved by ${approver ?? 'another group'}`}
                </span>
              </span>
              <span className={`${STATUS_PILL} ${STATUS_COLORS[budget.status] ?? ''}`}>
                {STATUS_LABELS[budget.status] ?? budget.status}
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted-foreground max-md:hidden" />
            </Link>
            {canManage && !archived && (
              <button
                type="button"
                onClick={() => handleArchive(budget)}
                disabled={isPending}
                aria-label={`Archive ${budget.title}`}
                title="Archive"
                className="mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 transition-colors"
              >
                <Archive size={16} />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Budget
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {termName} · {activeBudgets.length} budget{activeBudgets.length !== 1 ? 's' : ''}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className={`${PILL} ${PILL_BRAND} gap-1.5 px-4 py-2 text-sm`}
          >
            <Plus size={16} />
            New budget
          </button>
        )}
      </div>

      {listError && (
        <div role="alert" className={`${ERROR_BANNER} mb-5`}>
          {listError}
        </div>
      )}

      {activeBudgets.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="text-[15px] font-semibold text-foreground">No budgets this term</p>
          <p className="text-sm text-muted-foreground mt-0.5 max-w-md mx-auto">
            {canManage
              ? 'Start one, then each officer with a budgeted position lists what they plan to spend.'
              : 'When the treasurer starts a budget, it shows up here.'}
          </p>
        </div>
      ) : (
        rows(activeBudgets)
      )}

      {archivedBudgets.length > 0 && (
        <details className="mt-8">
          <summary className={`${HEADING} cursor-pointer select-none`}>
            Archived{' '}
            <span className="font-normal text-muted-foreground">{archivedBudgets.length}</span>
          </summary>
          {rows(archivedBudgets, true)}
        </details>
      )}

      {showCreate && (
        <CreateBudgetDialog
          termId={termId}
          relatedGroups={relatedGroups}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            startTransition(() => router.refresh())
          }}
        />
      )}
    </div>
  )
}

function CreateBudgetDialog({
  termId,
  relatedGroups,
  onClose,
  onCreated,
}: {
  termId: string
  relatedGroups: Array<{ id: string; name: string }>
  onClose: () => void
  onCreated: () => void
}) {
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState('approver')
  const [approverGroupId, setApproverGroupId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setError(null)
    setSaving(true)
    const result = await createBudget({
      title: title.trim(),
      term_id: termId,
      approval_mode: mode as 'approver' | 'vote' | 'approver_then_vote',
      approver_group_id: approverGroupId || null,
    })
    setSaving(false)
    if (result.success) {
      onCreated()
    } else {
      setError(result.error ?? 'Could not create the budget. Please try again.')
    }
  }

  return (
    <FormDialog
      title="New budget"
      description="Officers add what they plan to spend after you create it."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          <button
            type="submit"
            form="create-budget"
            disabled={!title.trim() || saving}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {saving ? 'Creating…' : 'Create budget'}
          </button>
        </>
      }
    >
      <form id="create-budget" onSubmit={handleCreate} className="space-y-4">
        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}
        <div>
          <label htmlFor="b-title" className={FIELD_LABEL}>
            Name
          </label>
          <input
            id="b-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Operating budget, house bill…"
            required
            className={FIELD_INPUT}
          />
        </div>
        <fieldset>
          <legend className={FIELD_LABEL}>How it gets approved</legend>
          <div className="space-y-2">
            {APPROVAL_MODES.map((m) => (
              <label
                key={m.value}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors ${mode === m.value ? 'border-brand bg-brand/5' : 'border-border hover:bg-accent/50'}`}
              >
                <input
                  type="radio"
                  name="approval_mode"
                  value={m.value}
                  checked={mode === m.value}
                  onChange={() => setMode(m.value)}
                  className="mt-1 accent-[var(--brand)]"
                />
                <span>
                  <span className="block text-sm font-semibold text-foreground">{m.label}</span>
                  <span className="block text-[13px] text-muted-foreground">{m.help}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            This can’t be changed once the budget is sent for review.
          </p>
        </fieldset>
        {relatedGroups.length > 0 && (
          <div>
            <label htmlFor="b-approver" className={FIELD_LABEL}>
              Who approves it
            </label>
            <select
              id="b-approver"
              value={approverGroupId}
              onChange={(e) => setApproverGroupId(e.target.value)}
              className={FIELD_INPUT}
            >
              <option value="">This group</option>
              {relatedGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Pick the group that oversees this one if they approve it, for example the housing
              corporation for a house bill.
            </p>
          </div>
        )}
      </form>
    </FormDialog>
  )
}
