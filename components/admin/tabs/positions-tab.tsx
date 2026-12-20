'use client'

import { Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { deletePosition, upsertPosition } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import type { AdminSettingsData } from '@/dal/admin'
import { getLabel, POSITION_TYPE_LABELS } from '@/lib/constants/labels'

type Pos = AdminSettingsData['positions'][0]

const SELECTION_LABELS: Record<string, string> = {
  elected: 'Elected',
  appointed: 'Appointed',
  carried_over: 'Carried over',
}
const LEVEL_LABELS: Record<string, string> = {
  exec: 'Executive',
  officer: 'Officer',
}

export function PositionsTab({ settings }: { settings: AdminSettingsData }) {
  const [editing, setEditing] = useState<Pos | 'new' | null>(null)

  // Group by type
  const byType = new Map<string, Pos[]>()
  for (const p of settings.positions) {
    const t = p.type ?? 'other'
    if (!byType.has(t)) byType.set(t, [])
    byType.get(t)!.push(p)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Positions</CardTitle>
            <CardDescription>
              The officer jobs in this group, {settings.positions.length} in all. Who holds each one
              is set at the new term rollover.
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
          >
            <Plus size={15} /> Add a position
          </button>
        </div>
      </CardHeader>
      <CardContent>
        {[...byType.entries()].map(([type, positions]) => (
          <div key={type} className="mb-6 last:mb-0">
            <p className="text-[13px] font-semibold text-foreground mb-2">
              {getLabel(POSITION_TYPE_LABELS, type)}
            </p>
            <div className="divide-y divide-border">
              {positions.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{p.title}</p>
                    <p className="text-[13px] text-muted-foreground">
                      {SELECTION_LABELS[p.officer_selection ?? ''] ?? p.officer_selection} ·{' '}
                      {LEVEL_LABELS[p.permission_level ?? 'officer'] ?? p.permission_level}
                      {p.has_budget && ' · Has its own budget'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {p.is_locked ? (
                      <Lock
                        size={14}
                        className="mr-2 text-muted-foreground"
                        aria-label="Built in, cannot be changed"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditing(p)}
                        aria-label={`Edit ${p.title}`}
                        title="Edit"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      >
                        <Pencil size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {editing && (
          <PositionForm
            existing={editing === 'new' ? null : editing}
            nextOrder={(settings.positions.length + 1) * 10}
            onClose={() => setEditing(null)}
          />
        )}
      </CardContent>
    </Card>
  )
}

function PositionForm({
  existing,
  nextOrder,
  onClose,
}: {
  existing: Pos | null
  nextOrder: number
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [type, setType] = useState(existing?.type ?? 'committee')
  const [permLevel, setPermLevel] = useState(existing?.permission_level ?? 'officer')
  const [selection, setSelection] = useState(existing?.officer_selection ?? 'elected')
  const [hasBudget, setHasBudget] = useState(existing?.has_budget ?? false)

  function handleSave() {
    setError('')
    const slug = title
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
    startTransition(async () => {
      const result = await upsertPosition({
        id: existing?.id,
        title,
        slug: existing?.slug ?? slug,
        type,
        permission_level: permLevel,
        officer_selection: selection,
        has_budget: hasBudget,
        display_order: existing?.display_order ?? nextOrder,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  function handleDelete() {
    if (!existing) return
    if (!confirm(`Delete the position "${existing.title}"? This can't be undone.`)) return
    startTransition(async () => {
      const result = await deletePosition({ id: existing.id })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <div className="mt-4 rounded-2xl border border-border bg-muted/30 p-4 md:p-5 space-y-4">
      <h4 className="text-sm font-semibold text-foreground">
        {existing ? `Edit ${existing.title}` : 'New position'}
      </h4>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Kind</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          >
            <option value="exec">Executive</option>
            <option value="committee">Committee</option>
            <option value="house">House</option>
            <option value="board">Board</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Level</label>
          <select
            value={permLevel}
            onChange={(e) => setPermLevel(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          >
            <option value="exec">Executive</option>
            <option value="officer">Officer</option>
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">
            How it is filled
          </label>
          <select
            value={selection}
            onChange={(e) => setSelection(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          >
            <option value="elected">Elected</option>
            <option value="appointed">Appointed</option>
            <option value="carried_over">Carried over</option>
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={hasBudget}
          onChange={(e) => setHasBudget(e.target.checked)}
          className="h-4 w-4 rounded border-border accent-[var(--brand)]"
        />
        Has its own budget
      </label>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between">
        <div>
          {existing && !existing.is_locked && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-destructive hover:bg-destructive/10 transition-colors"
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
