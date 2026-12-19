'use client'

import { useRef, useState } from 'react'
import { getFacilityRooms, reportIssue } from '@/actions/issues.action'
import { createClient } from '@/lib/supabase/client'
import type { Facility, Room } from './issue-labels'

const MAX_PHOTO_BYTES = 10 * 1024 * 1024 // matches the bucket's file_size_limit

const KIND_HELP: Record<string, string> = {
  maintenance: 'Something in the house is broken or needs repair.',
  safety: 'A hazard or safety concern — these get priority attention.',
  equipment: 'Equipment or tech problems (printer, wifi, kitchen appliances…).',
  operations: 'Day-to-day operational problems not tied to the building.',
  other: "Anything that doesn't fit the other types.",
}

/** Report form: type, priority, where it is, and optional photos. */
export function ReportForm({
  facilities,
  personId,
  onSubmitted,
  onCancel,
  onError,
}: {
  facilities: Facility[]
  personId: string
  onSubmitted: () => void
  onCancel: () => void
  onError: (msg: string) => void
}) {
  const [form, setForm] = useState({
    kind: 'maintenance',
    title: '',
    description: '',
    priority: 'medium',
    facility_id: '',
    room_id: '',
    location_note: '',
  })
  const [rooms, setRooms] = useState<Room[]>([])
  const [photoPaths, setPhotoPaths] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const isFacilityKind = ['maintenance', 'safety', 'equipment'].includes(form.kind)

  async function handleFacilityChange(facilityId: string) {
    setForm({ ...form, facility_id: facilityId, room_id: '' })
    if (facilityId) {
      const result = await getFacilityRooms({ facilityId })
      setRooms(result.success && result.data ? result.data : [])
    } else {
      setRooms([])
    }
  }

  async function handleUpload(file: File) {
    if (file.size > MAX_PHOTO_BYTES) {
      onError('Photo is too large — the limit is 10 MB')
      return
    }
    setUploading(true)
    try {
      const ext = file.name.split('.').pop() ?? 'jpg'
      const path = `${personId}/${Date.now()}.${ext}`
      const supabase = createClient()
      const { error } = await supabase.storage
        .from('issue-photos')
        .upload(path, file, { contentType: file.type })
      if (error) {
        onError(`Upload failed: ${error.message}`)
        return
      }
      setPhotoPaths((prev) => [...prev, path])
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title) return
    setSubmitting(true)
    try {
      const result = await reportIssue({
        kind: form.kind as 'maintenance' | 'safety' | 'equipment' | 'operations' | 'other',
        title: form.title.trim(),
        description: form.description.trim() || null,
        priority: form.priority as 'low' | 'medium' | 'high' | 'emergency',
        facility_id: form.facility_id || null,
        room_id: form.room_id || null,
        location_note: form.location_note.trim() || null,
        photo_paths: photoPaths.length > 0 ? photoPaths : null,
      })
      if (result.success) {
        onSubmitted()
      } else {
        onError(result.error ?? 'Submit failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-border p-4 space-y-4">
      <div className="text-sm font-medium">Report an Issue</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="i-kind" className="text-sm text-muted-foreground">
            Type *
          </label>
          <select
            id="i-kind"
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value })}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="maintenance">Maintenance</option>
            <option value="safety">Safety</option>
            <option value="equipment">Equipment / Tech</option>
            <option value="operations">Operations</option>
            <option value="other">Other</option>
          </select>
          <p className="mt-1 text-xs text-muted-foreground">{KIND_HELP[form.kind]}</p>
        </div>
        <div>
          <label htmlFor="i-priority" className="text-sm text-muted-foreground">
            Priority *
          </label>
          <select
            id="i-priority"
            value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value })}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="emergency">Emergency</option>
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            {form.priority === 'emergency'
              ? 'Emergency = danger or active damage (flooding, gas, fire hazard). Also call the house manager directly.'
              : 'How urgently does this need attention?'}
          </p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="i-title" className="text-sm text-muted-foreground">
            Title *
          </label>
          <input
            id="i-title"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Brief description of the problem"
            required
            maxLength={500}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="i-desc" className="text-sm text-muted-foreground">
            Details
          </label>
          <textarea
            id="i-desc"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What's happening, when did it start, anything else helpful..."
            maxLength={5000}
            rows={3}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-y"
          />
        </div>

        {isFacilityKind && facilities.length > 0 && (
          <>
            <div>
              <label htmlFor="i-facility" className="text-sm text-muted-foreground">
                Facility
              </label>
              <select
                id="i-facility"
                value={form.facility_id}
                onChange={(e) => handleFacilityChange(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Select facility...</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            {rooms.length > 0 && (
              <div>
                <label htmlFor="i-room" className="text-sm text-muted-foreground">
                  Room
                </label>
                <select
                  id="i-room"
                  value={form.room_id}
                  onChange={(e) => setForm({ ...form, room_id: e.target.value })}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select room...</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        <div className={isFacilityKind && facilities.length > 0 ? '' : 'sm:col-span-2'}>
          <label htmlFor="i-location" className="text-sm text-muted-foreground">
            Location note
          </label>
          <input
            id="i-location"
            type="text"
            value={form.location_note}
            onChange={(e) => setForm({ ...form, location_note: e.target.value })}
            placeholder="e.g. second floor hallway, near the kitchen"
            maxLength={500}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="sm:col-span-2">
          <span className="text-sm text-muted-foreground">Photos</span>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            {photoPaths.map((path) => (
              <span
                key={path}
                className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1"
              >
                {path.split('/').pop()}
                <button
                  type="button"
                  aria-label={`Remove photo ${path.split('/').pop()}`}
                  onClick={() => setPhotoPaths((prev) => prev.filter((p) => p !== path))}
                  className="text-muted-foreground hover:text-foreground"
                >
                  &times;
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="text-xs px-2 py-1 rounded border border-dashed border-border text-muted-foreground hover:bg-muted transition-colors"
            >
              {uploading ? 'Uploading...' : '+ Add photo'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleUpload(file)
                e.target.value = ''
              }}
            />
          </div>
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
          disabled={submitting || !form.title}
          className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {submitting ? 'Submitting...' : 'Report'}
        </button>
      </div>
    </form>
  )
}
