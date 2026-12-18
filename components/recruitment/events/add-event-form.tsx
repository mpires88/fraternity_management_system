'use client'

import { useState } from 'react'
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
  // Officers enter chapter time, wherever they are (Phase 19)
  const { chapterTimeZone } = useOrg()

  function handleAddEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!newEvent.title.trim() || !newEvent.starts_at) return
    // Reject an end that isn't after the start rather than silently dropping it
    if (newEvent.ends_at && newEvent.ends_at <= newEvent.starts_at) return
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
    <form onSubmit={handleAddEvent} className="rounded-lg border border-border p-4 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label htmlFor="ev-title" className="text-sm font-medium text-muted-foreground">
            Title *
          </label>
          <input
            id="ev-title"
            type="text"
            value={newEvent.title}
            onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
            required
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label htmlFor="ev-date" className="text-sm font-medium text-muted-foreground">
            Starts *
          </label>
          <input
            id="ev-date"
            type="datetime-local"
            value={newEvent.starts_at}
            onChange={(e) => setNewEvent({ ...newEvent, starts_at: e.target.value })}
            required
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label htmlFor="ev-end" className="text-sm font-medium text-muted-foreground">
            Ends
          </label>
          <input
            id="ev-end"
            type="datetime-local"
            value={newEvent.ends_at}
            min={newEvent.starts_at || undefined}
            onChange={(e) => setNewEvent({ ...newEvent, ends_at: e.target.value })}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Optional — sets the block length on the calendar (defaults to 1 hour).
          </p>
        </div>
        <div className="col-span-2 -mt-1">
          <p className="text-xs text-muted-foreground">
            Times are chapter time ({zoneLongLabel(chapterTimeZone)}).
          </p>
        </div>
        <div className="col-span-2">
          <label htmlFor="ev-location" className="text-sm font-medium text-muted-foreground">
            Location
          </label>
          <input
            id="ev-location"
            type="text"
            value={newEvent.location}
            onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="col-span-2">
          <label htmlFor="ev-desc" className="text-sm font-medium text-muted-foreground">
            Description
          </label>
          <textarea
            id="ev-desc"
            value={newEvent.description}
            onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
            rows={2}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-sm rounded-md text-muted-foreground hover:bg-muted transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!newEvent.title.trim() || !newEvent.starts_at}
          className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          Create Event
        </button>
      </div>
    </form>
  )
}
