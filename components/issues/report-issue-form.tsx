'use client'

import { ImagePlus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { getFacilityRooms, reportIssue } from '@/actions/issues.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { createClient } from '@/lib/supabase/client'
import { ERROR_BANNER, type Facility, type Room } from './issue-labels'

const MAX_PHOTO_BYTES = 10 * 1024 * 1024 // matches the bucket's file_size_limit

const KIND_HELP: Record<string, string> = {
  maintenance: 'Something is broken or needs repair.',
  safety: 'A hazard or safety worry. These get looked at first.',
  equipment: 'Equipment or tech trouble: printer, wifi, kitchen appliances.',
  operations: 'A day-to-day problem that is not about the building.',
  other: "Anything that doesn't fit the others.",
}

/** Report form: type, priority, where it is, and optional photos. */
export function ReportForm({
  facilities,
  personId,
  onSubmitted,
  onCancel,
}: {
  facilities: Facility[]
  personId: string
  onSubmitted: () => void
  onCancel: () => void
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
  const [error, setError] = useState<string | null>(null)
  const onError = setError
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
      onError('That photo is too large. The limit is 10 MB.')
      return
    }
    setError(null)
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
    setError(null)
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
        onError(result.error ?? 'Could not send the report. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const showFacility = isFacilityKind && facilities.length > 0

  return (
    <FormDialog
      title="Report an issue"
      description="Tell us what is wrong and where. The people who look after it are notified."
      onClose={onCancel}
      wide
      footer={
        <>
          <button type="button" onClick={onCancel} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          <button
            type="submit"
            form="report-issue"
            disabled={submitting || uploading || !form.title}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {submitting ? 'Sending…' : 'Send report'}
          </button>
        </>
      }
    >
      <form id="report-issue" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}
        <div>
          <label htmlFor="i-title" className={FIELD_LABEL}>
            What is wrong?
          </label>
          <input
            id="i-title"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Leaking sink in the second floor bathroom"
            required
            maxLength={500}
            className={FIELD_INPUT}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="i-kind" className={FIELD_LABEL}>
              Type
            </label>
            <select
              id="i-kind"
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value })}
              className={FIELD_INPUT}
            >
              <option value="maintenance">Maintenance</option>
              <option value="safety">Safety</option>
              <option value="equipment">Equipment / tech</option>
              <option value="operations">Operations</option>
              <option value="other">Other</option>
            </select>
            <p className="mt-1.5 text-xs text-muted-foreground">{KIND_HELP[form.kind]}</p>
          </div>
          <div>
            <label htmlFor="i-priority" className={FIELD_LABEL}>
              How urgent is it?
            </label>
            <select
              id="i-priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className={FIELD_INPUT}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="emergency">Emergency</option>
            </select>
            <p
              className={`mt-1.5 text-xs ${form.priority === 'emergency' ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}
            >
              {form.priority === 'emergency'
                ? 'Danger or active damage, like flooding, gas or a fire hazard. Call the house manager directly as well.'
                : 'Pick Emergency only for danger or active damage.'}
            </p>
          </div>
        </div>
        <div>
          <label htmlFor="i-desc" className={FIELD_LABEL}>
            Details <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="i-desc"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What is happening, when it started, anything else that helps"
            maxLength={5000}
            rows={3}
            className={`${FIELD_INPUT} resize-y`}
          />
        </div>

        {showFacility && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className={rooms.length > 0 ? '' : 'sm:col-span-2'}>
              <label htmlFor="i-facility" className={FIELD_LABEL}>
                Building
              </label>
              <select
                id="i-facility"
                value={form.facility_id}
                onChange={(e) => handleFacilityChange(e.target.value)}
                className={FIELD_INPUT}
              >
                <option value="">Not sure / not listed</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            {rooms.length > 0 && (
              <div>
                <label htmlFor="i-room" className={FIELD_LABEL}>
                  Room
                </label>
                <select
                  id="i-room"
                  value={form.room_id}
                  onChange={(e) => setForm({ ...form, room_id: e.target.value })}
                  className={FIELD_INPUT}
                >
                  <option value="">Not sure / not listed</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="i-location" className={FIELD_LABEL}>
            Where exactly? <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="i-location"
            type="text"
            value={form.location_note}
            onChange={(e) => setForm({ ...form, location_note: e.target.value })}
            placeholder="Second floor hallway, near the kitchen"
            maxLength={500}
            className={FIELD_INPUT}
          />
        </div>

        <div>
          <span className={FIELD_LABEL}>Photos</span>
          <div className="flex items-center gap-2 flex-wrap">
            {photoPaths.map((path, i) => (
              <span
                key={path}
                className="inline-flex items-center gap-1.5 rounded-full bg-muted pl-3 pr-1.5 py-1 text-[13px] text-foreground"
              >
                Photo {i + 1}
                <button
                  type="button"
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => setPhotoPaths((prev) => prev.filter((p) => p !== path))}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-3 py-1 text-[13px] font-semibold text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50 transition-colors"
            >
              <ImagePlus size={13} />
              {uploading ? 'Uploading…' : 'Add a photo'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              aria-label="Upload a photo of the issue"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleUpload(file)
                e.target.value = ''
              }}
            />
          </div>
        </div>
      </form>
    </FormDialog>
  )
}
