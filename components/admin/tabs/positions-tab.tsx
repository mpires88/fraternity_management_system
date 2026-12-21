'use client'

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import {
  deletePosition,
  setCoreOffice,
  upsertPosition,
} from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_QUIET,
  SettingsSelect,
} from '@/components/admin/settings-card'
import type { AdminSettingsData } from '@/dal/admin'
import { getLabel, POSITION_TYPE_LABELS } from '@/lib/constants/labels'
import {
  type CoreOfficeRow,
  coreOfficeChecklist,
  isCoreOffice,
  linkablePositions,
} from '@/lib/utils/core-offices'

type Pos = AdminSettingsData['positions'][0]

const TAG =
  'inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground'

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

  const checklist = coreOfficeChecklist(
    settings.coreRoles,
    settings.positions,
    settings.org.features
  )
  const spare = linkablePositions(settings.positions)

  return (
    <div className="space-y-6">
      {checklist.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Core offices</CardTitle>
            <CardDescription>
              The offices every group is expected to have. Call each one whatever you like; they can
              be renamed but not deleted.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              {checklist.map((row) => (
                <CoreOfficeLine
                  key={row.role.id}
                  row={row}
                  spare={spare}
                  onEdit={(p) => setEditing(p)}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Positions</CardTitle>
              <CardDescription>
                The officer jobs in this group, {settings.positions.length} in all. Who holds each
                one is set at the new term rollover.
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
          {settings.positions.length === 0 && (
            <p className="text-sm text-muted-foreground">No positions yet.</p>
          )}
          {[...byType.entries()].map(([type, positions]) => (
            <div key={type} className="mb-6 last:mb-0">
              <p className="text-[13px] font-semibold text-foreground mb-2">
                {getLabel(POSITION_TYPE_LABELS, type)}
              </p>
              <div className="divide-y divide-border">
                {positions.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                        {p.title}
                        {isCoreOffice(p, settings.coreRoles) && (
                          <span className={TAG}>Core office</span>
                        )}
                        {p.has_committee && <span className={TAG}>Has a committee</span>}
                      </p>
                      <p className="text-[13px] text-muted-foreground">
                        {SELECTION_LABELS[p.officer_selection ?? ''] ?? p.officer_selection} ·{' '}
                        {LEVEL_LABELS[p.permission_level ?? 'officer'] ?? p.permission_level}
                        {p.has_budget && ' · Has its own budget'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      aria-label={`Edit ${p.title}`}
                      title="Edit"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {editing && (
            <PositionForm
              key={editing === 'new' ? 'new' : editing.id}
              existing={editing === 'new' ? null : editing}
              isCore={editing !== 'new' && isCoreOffice(editing, settings.coreRoles)}
              onClose={() => setEditing(null)}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/** One core office: the position that fills it, or the two ways to set it up. */
function CoreOfficeLine({
  row,
  spare,
  onEdit,
}: {
  row: CoreOfficeRow<Pos>
  spare: Pos[]
  onEdit: (p: Pos) => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [pick, setPick] = useState('')
  const { role, position } = row

  function setUp(positionId: string | null) {
    setError('')
    startTransition(async () => {
      const result = await setCoreOffice({ roleSlug: role.slug, positionId })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{role.default_name}</p>
          <p className="text-[13px] text-muted-foreground">
            {position
              ? position.title === role.default_name
                ? 'Set up'
                : `Here: ${position.title}`
              : 'Not set up yet'}
          </p>
        </div>
        {position ? (
          <button type="button" onClick={() => onEdit(position)} className={S_QUIET}>
            <Pencil size={14} /> Rename
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {spare.length > 0 && (
              <>
                <SettingsSelect
                  value={pick}
                  onChange={(e) => setPick(e.target.value)}
                  aria-label={`Existing position to use as ${role.default_name}`}
                  disabled={isPending}
                >
                  <option value="">Use an existing position…</option>
                  {spare.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </SettingsSelect>
                {pick && (
                  <button
                    type="button"
                    onClick={() => setUp(pick)}
                    disabled={isPending}
                    className={S_QUIET}
                  >
                    Use it
                  </button>
                )}
              </>
            )}
            {!pick && (
              <button
                type="button"
                onClick={() => setUp(null)}
                disabled={isPending}
                className={S_QUIET}
              >
                <Plus size={14} /> Add it
              </button>
            )}
          </div>
        )}
      </div>
      {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  )
}

function PositionForm({
  existing,
  isCore,
  onClose,
}: {
  existing: Pos | null
  isCore: boolean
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
  const [hasCommittee, setHasCommittee] = useState(existing?.has_committee ?? false)

  function handleSave() {
    setError('')
    startTransition(async () => {
      const result = await upsertPosition({
        id: existing?.id,
        title,
        type: type as 'exec',
        permission_level: permLevel as 'exec',
        officer_selection: selection as 'elected',
        has_budget: hasBudget,
        has_committee: hasCommittee,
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
      <label className="flex items-start gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={hasCommittee}
          onChange={(e) => setHasCommittee(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-border accent-[var(--brand)]"
        />
        <span>
          Has a committee
          <span className="block text-[13px] text-muted-foreground">
            {existing?.has_committee && !hasCommittee
              ? 'Its committee will be archived, with its members kept. Tick this again to bring it back.'
              : 'Adds a committee under Subgroups that whoever holds this office leads and fills.'}
          </span>
        </span>
      </label>
      {isCore && (
        <p className="text-[13px] text-muted-foreground">
          This is a core office, so it can be renamed but not deleted.
        </p>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between">
        <div>
          {existing && !isCore && !existing.is_locked && (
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
