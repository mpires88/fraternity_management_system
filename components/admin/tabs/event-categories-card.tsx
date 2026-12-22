'use client'

import { Pencil, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { archiveEventCategory, upsertEventCategory } from '@/actions/events.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_ICON,
  S_PRIMARY,
  S_QUIET,
} from '@/components/admin/settings-card'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { EventCategory } from '@/lib/utils/events'

const TAG =
  'inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground'

type Position = { id: string; title: string }

/** Who runs a category, in words. */
function runByLabel(category: EventCategory, positions: Position[]): string {
  const position = positions.find((p) => p.id === category.run_by_position_id)
  if (position) return position.title
  return category.slug === 'chapter_meeting' ? 'the presiding officer' : 'admins'
}

/**
 * The kinds of event this group holds (Phase 20.8a): who runs each and
 * whether attendance is taken. Built-in ones can be renamed, never removed.
 */
export function EventCategoriesCard({
  categories,
  positions,
}: {
  categories: EventCategory[]
  positions: Position[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  // null = closed, 'new' = adding, otherwise the category being edited.
  const [editing, setEditing] = useState<EventCategory | 'new' | null>(null)
  const [form, setForm] = useState({ name: '', run_by: '', takes_attendance: false })
  const [formError, setFormError] = useState('')

  const inUse = categories.filter((c) => c.archived_at === null)
  const archived = categories.filter((c) => c.archived_at !== null)

  function open(target: EventCategory | 'new') {
    setFormError('')
    setForm(
      target === 'new'
        ? { name: '', run_by: '', takes_attendance: false }
        : {
            name: target.name,
            run_by: target.run_by_position_id ?? '',
            takes_attendance: target.takes_attendance,
          }
    )
    setEditing(target)
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!editing) return
    setFormError('')
    startTransition(async () => {
      const result = await upsertEventCategory({
        ...(editing === 'new' ? {} : { id: editing.id }),
        name: form.name,
        takes_attendance: form.takes_attendance,
        run_by_position_id: form.run_by || null,
      })
      if (!result.success) {
        setFormError(result.error ?? 'The category was not saved. Please try again.')
        return
      }
      setEditing(null)
      router.refresh()
    })
  }

  function setArchived(category: EventCategory, value: boolean) {
    setError('')
    startTransition(async () => {
      const result = await archiveEventCategory({ id: category.id, archived: value })
      if (!result.success) {
        setError(result.error ?? 'That did not save. Please try again.')
        return
      }
      setEditing(null)
      router.refresh()
    })
  }

  const editingRow = editing && editing !== 'new' ? editing : null

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>Event categories</CardTitle>
            <CardDescription>
              The kinds of event on your calendar. For each one, choose the office that runs it: its
              holder can create those events and take attendance. Admins can always do both.
            </CardDescription>
          </div>
          <button type="button" onClick={() => open('new')} className={`${S_PRIMARY} shrink-0`}>
            <Plus size={15} />
            Add category
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p className={S_ERROR}>{error}</p>}
        <ul className="divide-y divide-border rounded-xl border border-border">
          {inUse.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: c.color ?? '#6b7280' }}
              />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                  {c.name}
                  {c.is_preset && <span className={TAG}>Built in</span>}
                  {c.takes_attendance && <span className={TAG}>Attendance taken</span>}
                </p>
                <p className="text-[13px] text-muted-foreground">
                  Run by {runByLabel(c, positions)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => open(c)}
                aria-label={`Edit ${c.name}`}
                title="Edit"
                className={S_ICON}
              >
                <Pencil size={15} />
              </button>
            </li>
          ))}
        </ul>

        {archived.length > 0 && (
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-foreground">Archived</p>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {archived.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                  <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{c.name}</p>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setArchived(c, false)}
                    className={S_QUIET}
                  >
                    Bring back
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>

      {editing && (
        <FormDialog
          title={editing === 'new' ? 'Add an event category' : `Edit ${editing.name}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              {editingRow && !editingRow.is_preset && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setArchived(editingRow, true)}
                  className={`${S_QUIET} mr-auto`}
                >
                  Archive
                </button>
              )}
              <button type="button" onClick={() => setEditing(null)} className={S_QUIET}>
                Cancel
              </button>
              <button
                type="submit"
                form="event-category-form"
                disabled={isPending}
                className={S_PRIMARY}
              >
                {isPending ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          <form id="event-category-form" onSubmit={save} className="space-y-4">
            <div>
              <label htmlFor="ec-name" className={FIELD_LABEL}>
                Name
              </label>
              <input
                id="ec-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={FIELD_INPUT}
              />
              {editingRow?.is_preset && (
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  A built-in category can be renamed to what you call it. It cannot be removed.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="ec-run-by" className={FIELD_LABEL}>
                Who runs it
              </label>
              <select
                id="ec-run-by"
                value={form.run_by}
                onChange={(e) => setForm((f) => ({ ...f, run_by: e.target.value }))}
                className={FIELD_INPUT}
              >
                <option value="">
                  {editingRow?.slug === 'chapter_meeting' ? 'The presiding officer' : 'Admins only'}
                </option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border px-3.5 py-3">
              <input
                type="checkbox"
                checked={form.takes_attendance}
                onChange={(e) => setForm((f) => ({ ...f, takes_attendance: e.target.checked }))}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-brand"
              />
              <span>
                <span className="block text-sm font-semibold text-foreground">
                  Attendance is taken
                </span>
                <span className="block text-[13px] leading-snug text-muted-foreground">
                  New events in this category start with attendance on. It can be changed for one
                  event.
                </span>
              </span>
            </label>
            {formError && <p className={S_ERROR}>{formError}</p>}
          </form>
        </FormDialog>
      )}
    </Card>
  )
}
