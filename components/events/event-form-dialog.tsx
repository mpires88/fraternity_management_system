'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { createEvent, deleteEvent, updateEvent } from '@/actions/events.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { EventWithCategory } from '@/dal/events'
import { useOrg } from '@/lib/context/org-context'
import { isoToZonedDateTime, zonedDateTimeToIso, zoneLongLabel } from '@/lib/utils/dates'
import type { EventCategory } from '@/lib/utils/events'

const HELP = 'mt-1.5 text-[13px] leading-snug text-muted-foreground'

/** Create or edit one event. Times are entered on the chapter's clock. */
export function EventFormDialog({
  editing,
  categories,
  onClose,
}: {
  editing: EventWithCategory | null
  /** the categories the viewer may put an event in */
  categories: EventCategory[]
  onClose: () => void
}) {
  const router = useRouter()
  const { chapterTimeZone: tz } = useOrg()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const first = categories[0]
  const [form, setForm] = useState({
    title: editing?.title ?? '',
    category_id: editing?.category_id ?? first?.id ?? '',
    starts_at: editing ? isoToZonedDateTime(editing.starts_at, tz) : '',
    ends_at: editing?.ends_at ? isoToZonedDateTime(editing.ends_at, tz) : '',
    location: editing?.location ?? '',
    description: editing?.description ?? '',
    takes_attendance: editing
      ? (editing.takes_attendance ?? false)
      : (first?.takes_attendance ?? false),
  })

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  /** A new category brings its own "attendance is taken" along. */
  function pickCategory(id: string) {
    const category = categories.find((c) => c.id === id)
    setForm((f) => ({
      ...f,
      category_id: id,
      takes_attendance: category ? category.takes_attendance : f.takes_attendance,
    }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.starts_at) {
      setError('Choose when it starts')
      return
    }
    const fields = {
      title: form.title,
      category_id: form.category_id,
      starts_at: zonedDateTimeToIso(form.starts_at, tz),
      ends_at: form.ends_at ? zonedDateTimeToIso(form.ends_at, tz) : null,
      location: form.location || null,
      description: form.description || null,
      takes_attendance: form.takes_attendance,
    }
    startTransition(async () => {
      const result = editing
        ? await updateEvent({ id: editing.id, ...fields })
        : await createEvent(fields)
      if (!result.success) {
        setError(result.error ?? 'The event was not saved. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  function handleDelete() {
    if (!editing) return
    setError('')
    startTransition(async () => {
      const result = await deleteEvent({ eventId: editing.id })
      if (!result.success) {
        setError(result.error ?? 'The event was not removed. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      title={editing ? 'Edit event' : 'New event'}
      onClose={onClose}
      wide
      footer={
        <>
          {editing &&
            (confirmDelete ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={isPending}
                className={`${PILL} mr-auto bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60`}
              >
                Yes, remove it
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className={`${PILL} ${PILL_QUIET} mr-auto text-destructive`}
              >
                Remove
              </button>
            ))}
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="event-form"
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
          >
            {isPending ? 'Saving…' : editing ? 'Save' : 'Create event'}
          </button>
        </>
      }
    >
      <form id="event-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="ev-title" className={FIELD_LABEL}>
            Name
          </label>
          <input
            id="ev-title"
            type="text"
            required
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            placeholder="Chapter meeting"
            className={FIELD_INPUT}
          />
        </div>

        <div>
          <label htmlFor="ev-category" className={FIELD_LABEL}>
            Category
          </label>
          <select
            id="ev-category"
            required
            value={form.category_id}
            onChange={(e) => pickCategory(e.target.value)}
            className={FIELD_INPUT}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ev-start" className={FIELD_LABEL}>
              Starts
            </label>
            <input
              id="ev-start"
              type="datetime-local"
              required
              value={form.starts_at}
              onChange={(e) => update('starts_at', e.target.value)}
              className={FIELD_INPUT}
            />
          </div>
          <div>
            <label htmlFor="ev-end" className={FIELD_LABEL}>
              Ends <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="ev-end"
              type="datetime-local"
              value={form.ends_at}
              min={form.starts_at || undefined}
              onChange={(e) => update('ends_at', e.target.value)}
              className={FIELD_INPUT}
            />
          </div>
        </div>
        <p className={`${HELP} !mt-1.5`}>Times are in {zoneLongLabel(tz)}.</p>

        <div>
          <label htmlFor="ev-location" className={FIELD_LABEL}>
            Where <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="ev-location"
            type="text"
            value={form.location}
            onChange={(e) => update('location', e.target.value)}
            className={FIELD_INPUT}
          />
        </div>

        <div>
          <label htmlFor="ev-description" className={FIELD_LABEL}>
            Details <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="ev-description"
            rows={3}
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            className={FIELD_INPUT}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border px-3.5 py-3">
          <input
            type="checkbox"
            checked={form.takes_attendance}
            onChange={(e) => update('takes_attendance', e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-brand"
          />
          <span>
            <span className="block text-sm font-semibold text-foreground">Take attendance</span>
            <span className="block text-[13px] leading-snug text-muted-foreground">
              You mark who came, and members can check themselves in with a code during the event.
            </span>
          </span>
        </label>

        {error && (
          <p role="alert" className="text-[13px] text-destructive">
            {error}
          </p>
        )}
      </form>
    </FormDialog>
  )
}
