'use client'

import { Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import {
  deleteStatusDefinition,
  upsertStatusDefinition,
} from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import type { AdminSettingsData } from '@/dal/admin'

type StatusDef = AdminSettingsData['statusDefinitions'][0]

export function StatusDefinitionsTab({ settings }: { settings: AdminSettingsData }) {
  const [editing, setEditing] = useState<StatusDef | 'new' | null>(null)

  const baseStatuses = settings.statusDefinitions.filter((s) => s.is_base)
  const extendedStatuses = settings.statusDefinitions.filter((s) => !s.is_base)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Statuses</CardTitle>
            <CardDescription>
              A member's current standing. A status can take away things their role would normally
              allow. The built-in ones cannot be changed.
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
          >
            <Plus size={15} /> Add a status
          </button>
        </div>
      </CardHeader>
      <CardContent>
        {baseStatuses.length > 0 && (
          <>
            <p className="text-[13px] font-semibold text-foreground mb-2">Built in</p>
            <div className="divide-y divide-border mb-6">
              {baseStatuses.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: s.color ?? 'var(--muted-foreground)' }}
                    />
                    <div>
                      <p className="text-sm font-semibold text-foreground">{s.name}</p>
                      <p className="text-[13px] text-muted-foreground">{overrideSummary(s)}</p>
                    </div>
                  </div>
                  <Lock
                    size={14}
                    className="mr-2 text-muted-foreground"
                    aria-label="Built in, cannot be changed"
                  />
                </div>
              ))}
            </div>
          </>
        )}

        <p className="text-[13px] font-semibold text-foreground mb-2">Your own</p>
        {extendedStatuses.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">
            You have not added any of your own yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {extendedStatuses.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: s.color ?? 'var(--muted-foreground)' }}
                  />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{s.name}</p>
                    <p className="text-[13px] text-muted-foreground">{overrideSummary(s)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(s)}
                  aria-label={`Edit ${s.name}`}
                  title="Edit"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  <Pencil size={15} />
                </button>
              </div>
            ))}
          </div>
        )}

        {editing && (
          <StatusForm
            existing={editing === 'new' ? null : editing}
            nextOrder={(settings.statusDefinitions.length + 1) * 10}
            onClose={() => setEditing(null)}
          />
        )}
      </CardContent>
    </Card>
  )
}

const ACCESS_WORDS: Record<string, string> = {
  full: 'can manage everything',
  limited: 'regular member',
  read_only: 'look only',
  none: 'none',
}

function overrideSummary(s: StatusDef): string {
  const overrides: string[] = []
  if (s.override_access_level)
    overrides.push(`access: ${ACCESS_WORDS[s.override_access_level] ?? s.override_access_level}`)
  if (s.override_can_vote === false) overrides.push('cannot vote')
  if (s.override_can_hold_office === false) overrides.push('cannot hold office')
  if (s.override_can_attend_events === false) overrides.push('cannot attend events')
  if (overrides.length === 0) return 'Changes nothing. Their role applies as it is.'
  const text = overrides.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function StatusForm({
  existing,
  nextOrder,
  onClose,
}: {
  existing: StatusDef | null
  nextOrder: number
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [name, setName] = useState(existing?.name ?? '')
  const [color, setColor] = useState(existing?.color ?? '#6b7280')
  const [overrideAccess, setOverrideAccess] = useState(existing?.override_access_level ?? '')
  const [overrideVote, setOverrideVote] = useState<boolean | null>(
    existing?.override_can_vote ?? null
  )
  const [overrideOffice, setOverrideOffice] = useState<boolean | null>(
    existing?.override_can_hold_office ?? null
  )
  const [overrideEvents, setOverrideEvents] = useState<boolean | null>(
    existing?.override_can_attend_events ?? null
  )

  function handleSave() {
    setError('')
    const slug = name
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
    startTransition(async () => {
      const result = await upsertStatusDefinition({
        id: existing?.id,
        name,
        slug: existing?.slug ?? slug,
        color,
        display_order: existing?.display_order ?? nextOrder,
        override_access_level: overrideAccess || null,
        override_can_vote: overrideVote,
        override_can_hold_office: overrideOffice,
        override_can_attend_events: overrideEvents,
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
    if (!confirm(`Delete the status "${existing.name}"? This can't be undone.`)) return
    startTransition(async () => {
      const result = await deleteStatusDefinition({ id: existing.id })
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
        {existing ? `Edit ${existing.name}` : 'New status'}
      </h4>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Color</label>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-10 w-20 cursor-pointer rounded-xl border border-border bg-background p-1"
          />
        </div>
      </div>

      <div>
        <p className="text-[13px] font-semibold text-foreground">What this status changes</p>
        <p className="text-[13px] text-muted-foreground">
          Leave something on &ldquo;Same as their role&rdquo; to change nothing.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">
            What they can do in the app
          </label>
          <select
            value={overrideAccess}
            onChange={(e) => setOverrideAccess(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          >
            <option value="">Same as their role</option>
            <option value="full">Can manage everything</option>
            <option value="limited">Regular member access</option>
            <option value="read_only">Can look, not change</option>
            <option value="none">No access</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <TriStateToggle label="Vote" value={overrideVote} onChange={setOverrideVote} />
        <TriStateToggle label="Hold office" value={overrideOffice} onChange={setOverrideOffice} />
        <TriStateToggle label="Attend events" value={overrideEvents} onChange={setOverrideEvents} />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between">
        <div>
          {existing && (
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

function TriStateToggle({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean | null
  onChange: (v: boolean | null) => void
}) {
  return (
    <div>
      <label className="block text-[13px] font-semibold text-foreground mb-1.5">{label}</label>
      <select
        value={value === null ? 'null' : value ? 'true' : 'false'}
        onChange={(e) => onChange(e.target.value === 'null' ? null : e.target.value === 'true')}
        className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
      >
        <option value="null">Same as their role</option>
        <option value="false">Never allowed</option>
        <option value="true">Always allowed</option>
      </select>
    </div>
  )
}
