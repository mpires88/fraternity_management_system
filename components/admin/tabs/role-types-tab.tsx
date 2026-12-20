'use client'

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { deleteRoleType, upsertRoleType } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import type { AdminSettingsData } from '@/dal/admin'

type AffType = AdminSettingsData['roleTypes'][0]

const ACCESS_LEVELS = ['full', 'limited', 'read_only', 'none']
const ACCESS_LABELS: Record<string, string> = {
  full: 'Can manage everything',
  limited: 'Regular member access',
  read_only: 'Can look, not change',
  none: 'No access',
}
const PERMISSION_FIELDS = [
  { key: 'can_vote', label: 'Vote', description: 'Take part in elections and votes' },
  {
    key: 'can_hold_office',
    label: 'Hold office',
    description: 'Be elected or appointed to officer positions',
  },
  {
    key: 'can_attend_events',
    label: 'Attend events',
    description: 'RSVP to and attend events',
  },
  {
    key: 'can_view_roster',
    label: 'View roster',
    description: 'See the member directory and profiles',
  },
  {
    key: 'can_view_financials',
    label: 'View financials',
    description: 'Access budgets, expenses, and financial reports',
  },
  {
    key: 'can_submit_expenses',
    label: 'Submit expenses',
    description: 'Submit expense requests for reimbursement',
  },
  {
    key: 'can_view_minutes',
    label: 'View minutes',
    description: 'Read meeting minutes after they are published',
  },
  {
    key: 'can_speak_at_meetings',
    label: 'Speak at meetings',
    description: 'Speak during meetings and discussions',
  },
  {
    key: 'can_view_documents',
    label: 'View documents',
    description: 'Access shared documents and files',
  },
] as const

export function RoleTypesTab({ settings }: { settings: AdminSettingsData }) {
  const [editing, setEditing] = useState<AffType | 'new' | null>(null)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Roles</CardTitle>
            <CardDescription>
              What kind of member someone is, and what that lets them do.
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
          >
            <Plus size={15} /> Add a role
          </button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="divide-y divide-border">
          {settings.roleTypes.map((at) => (
            <div key={at.id} className="flex items-center justify-between py-3">
              <div className="flex items-center gap-3">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: at.color ?? 'var(--brand)' }}
                />
                <div>
                  <p className="text-sm font-semibold text-foreground">{at.name}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {ACCESS_LABELS[at.access_level] ?? at.access_level} ·{' '}
                    {[
                      at.can_vote && 'can vote',
                      at.can_hold_office && 'can hold office',
                      at.can_view_financials && 'sees the finances',
                    ]
                      .filter(Boolean)
                      .join(', ') || 'nothing extra'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {at.is_default && (
                  <span className="mr-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    New members start here
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setEditing(at)}
                  aria-label={`Edit ${at.name}`}
                  title="Edit"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  <Pencil size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
        {editing && (
          <RoleForm
            existing={editing === 'new' ? null : editing}
            nextOrder={(settings.roleTypes.length + 1) * 10}
            onClose={() => setEditing(null)}
          />
        )}
      </CardContent>
    </Card>
  )
}

function RoleForm({
  existing,
  nextOrder,
  onClose,
}: {
  existing: AffType | null
  nextOrder: number
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const [name, setName] = useState(existing?.name ?? '')
  const [accessLevel, setAccessLevel] = useState(existing?.access_level ?? 'limited')
  const [color, setColor] = useState(existing?.color ?? '#4f46e5')
  const [isDefault, setIsDefault] = useState(existing?.is_default ?? false)
  const [perms, setPerms] = useState<Record<string, boolean>>(() => {
    const p: Record<string, boolean> = {}
    for (const f of PERMISSION_FIELDS)
      p[f.key] = (existing as unknown as Record<string, boolean | null>)?.[f.key] ?? false
    return p
  })

  function handleSave() {
    setError('')
    const slug = name
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
    startTransition(async () => {
      const result = await upsertRoleType({
        id: existing?.id,
        name,
        slug: existing?.slug ?? slug,
        access_level: accessLevel,
        ...(perms as Record<string, boolean>),
        color,
        display_order: existing?.display_order ?? nextOrder,
        is_default: isDefault,
      } as Parameters<typeof upsertRoleType>[0])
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
    if (!confirm(`Delete the role "${existing.name}"? This can't be undone.`)) return
    startTransition(async () => {
      const result = await deleteRoleType({ id: existing.id })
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
        {existing ? `Edit ${existing.name}` : 'New role'}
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
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">
            What they can do in the app
          </label>
          <select
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          >
            {ACCESS_LEVELS.map((l) => (
              <option key={l} value={l}>
                {ACCESS_LABELS[l] ?? l}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Color</label>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-10 w-20 cursor-pointer rounded-xl border border-border bg-background p-1"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-foreground self-end pb-1">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-[var(--brand)]"
          />
          New members start with this role
        </label>
      </div>

      <div>
        <p className="text-[13px] font-semibold text-foreground mb-2">This role can</p>
        <div className="space-y-2">
          {PERMISSION_FIELDS.map((f) => (
            <label key={f.key} className="flex items-start gap-2.5 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={perms[f.key]}
                onChange={(e) => setPerms((p) => ({ ...p, [f.key]: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-border accent-[var(--brand)]"
              />
              <div>
                <p className="text-sm text-foreground leading-tight">{f.label}</p>
                <p className="text-[13px] text-muted-foreground">{f.description}</p>
              </div>
            </label>
          ))}
        </div>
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
