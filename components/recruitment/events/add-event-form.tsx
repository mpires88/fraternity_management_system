'use client'

import { useState } from 'react'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import { zonedDateTimeToIso, zoneLongLabel } from '@/lib/utils/dates'

export type NewEventInput = {
  title: string
  starts_at: string
  description?: string | null
  ends_at?: string | null
  location?: string | null
}

const EMPTY = { title: '', starts_at: '', ends_at: '', description: '', location: '' }

/** Officer form to schedule a recruitment event. */
export function AddEventForm({
  onAdd,
  onCancel,
}: {
  onAdd: (data: NewEventInput) => void
  onCancel: () => void
}) {
  const [newEvent, setNewEvent] = useState(EMPTY)
  const [error, setError] = useState<string | null>(null)
  // Officers enter chapter time, wherever they are (Phase 19)
  const { chapterTimeZone } = useOrg()

  function handleAddEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!newEvent.title.trim() || !newEvent.starts_at) return
    // Reject an end that isn't after the start rather than silently dropping it
    if (newEvent.ends_at && newEvent.ends_at <= newEvent.starts_at) {
      setError('The end time has to be after the start time.')
      return
    }
    onAdd({
      title: newEvent.title.trim(),
      // The inputs are chapter wall-clock time; send absolute instants
      starts_at: zonedDateTimeToIso(newEvent.starts_at, chapterTimeZone),
      ends_at: newEvent.ends_at ? zonedDateTimeToIso(newEvent.ends_at, chapterTimeZone) : null,
      description: newEvent.description.trim() || null,
      location: newEvent.location.trim() || null,
    })
    setNewEvent(EMPTY)
  }

  return (
    <FormDialog
      wide
      title="Add recruitment event"
      description={`Times are chapter time (${zoneLongLabel(chapterTimeZone)}).`}
      onClose={onCancel}
      footer={
        <>
          <button type="button" onClick={onCancel} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="add-recruitment-event"
            disabled={!newEvent.title.trim() || !newEvent.starts_at}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            Add event
          </button>
        </>
      }
    >
      <form id="add-recruitment-event" onSubmit={handleAddEvent} className="space-y-4">
        <label className="block">
          <span className={FIELD_LABEL}>Title</span>
          <input
            type="text"
            value={newEvent.title}
            onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
            required
            className={FIELD_INPUT}
            placeholder="e.g. Open house"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={FIELD_LABEL}>Starts</span>
            <input
              type="datetime-local"
              value={newEvent.starts_at}
              onChange={(e) => setNewEvent({ ...newEvent, starts_at: e.target.value })}
              required
              className={FIELD_INPUT}
            />
          </label>
          <label className="block">
            <span className={FIELD_LABEL}>Ends (optional)</span>
            <input
              type="datetime-local"
              value={newEvent.ends_at}
              min={newEvent.starts_at || undefined}
              onChange={(e) => setNewEvent({ ...newEvent, ends_at: e.target.value })}
              className={FIELD_INPUT}
            />
          </label>
        </div>
        <p className="-mt-2 text-[13px] text-muted-foreground">
          Without an end time, the event shows as one hour on the calendar.
        </p>
        <label className="block">
          <span className={FIELD_LABEL}>Location (optional)</span>
          <input
            type="text"
            value={newEvent.location}
            onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
            className={FIELD_INPUT}
          />
        </label>
        <label className="block">
          <span className={FIELD_LABEL}>Description (optional)</span>
          <textarea
            value={newEvent.description}
            onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
            rows={2}
            className={`${FIELD_INPUT} resize-none`}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </FormDialog>
  )
}
