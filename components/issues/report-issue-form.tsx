'use client'

import { CircleCheck, ImagePlus, Phone, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { reportIssue } from '@/actions/issues.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { createClient } from '@/lib/supabase/client'
import { FIX_WITHIN_TEXT, PRIORITY_ORDER } from '@/lib/utils/issue-urgency'
import { type Contact, ERROR_BANNER, type Facility, type Room } from './issue-labels'

const MAX_PHOTO_BYTES = 10 * 1024 * 1024 // matches the bucket's file_size_limit

const OTHER = 'other'

const PRIORITY_NAME: Record<string, string> = {
  emergency: 'Emergency',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

const PRIORITY_HELP: Record<string, string> = {
  emergency: 'Danger or active damage: flooding, gas, a fire hazard.',
  high: 'Getting in the way of daily life in the house.',
  medium: 'Needs fixing, but people can work around it.',
  low: 'Minor or cosmetic. No rush.',
}

const KIND_HELP: Record<string, string> = {
  maintenance: 'Something is broken or needs repair.',
  safety: 'A hazard or safety worry. These get looked at first.',
  equipment: 'Equipment or tech trouble: printer, wifi, kitchen appliances.',
  operations: 'A day-to-day problem that is not about the building.',
  other: "Anything that doesn't fit the others.",
}

/** Report form: what is wrong, how urgent, which room, and optional photos. */
export function ReportForm({
  facilities,
  rooms,
  emergencyContacts,
  personId,
  onSubmitted,
  onCancel,
}: {
  facilities: Facility[]
  rooms: Room[]
  emergencyContacts: Contact[]
  personId: string
  onSubmitted: () => void
  onCancel: () => void
}) {
  const [form, setForm] = useState({
    kind: 'maintenance',
    title: '',
    description: '',
    priority: 'medium',
    room: '',
    location_note: '',
  })
  const [photoPaths, setPhotoPaths] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentEmergency, setSentEmergency] = useState(false)
  const onError = setError
  const fileRef = useRef<HTMLInputElement>(null)

  const pickedRoom = rooms.find((r) => r.id === form.room)
  // With no room list at all, the free-text location is the only way to say where.
  const showLocationNote = rooms.length === 0 || form.room === OTHER
  const onlyFacilityId = facilities.length === 1 ? facilities[0].id : null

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
        facility_id: pickedRoom?.facility_id ?? onlyFacilityId,
        room_id: pickedRoom?.id ?? null,
        location_note: (showLocationNote && form.location_note.trim()) || null,
        photo_paths: photoPaths.length > 0 ? photoPaths : null,
      })
      if (result.success) {
        // An emergency stays open to show who to call; anything else closes.
        if (form.priority === 'emergency') setSentEmergency(true)
        else onSubmitted()
      } else {
        onError(result.error ?? 'Could not send the report. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (sentEmergency) {
    return (
      <FormDialog
        title="Report sent. Now call."
        description="Your report is in, but do not wait for someone to see it. Call now."
        onClose={onSubmitted}
        footer={
          <button type="button" onClick={onSubmitted} className={`${PILL} ${PILL_BRAND} px-4 py-2`}>
            Done
          </button>
        }
      >
        <div className="flex items-center gap-2 rounded-xl bg-emerald-100 px-3.5 py-2.5 text-sm font-semibold text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300">
          <CircleCheck size={16} className="shrink-0" />
          <span className="min-w-0 truncate">Reported: {form.title.trim()}</span>
        </div>
        <ContactList contacts={emergencyContacts} large />
        <p className="text-xs text-muted-foreground">If anyone is in danger, call 911 first.</p>
      </FormDialog>
    )
  }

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
        <fieldset>
          <legend className={FIELD_LABEL}>How urgent is it?</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PRIORITY_ORDER.map((p) => {
              const picked = form.priority === p
              return (
                <label
                  key={p}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                    picked
                      ? p === 'emergency'
                        ? 'border-destructive bg-destructive/5'
                        : 'border-brand bg-brand/5'
                      : 'border-border hover:bg-accent'
                  }`}
                >
                  <input
                    type="radio"
                    name="priority"
                    value={p}
                    checked={picked}
                    onChange={() => setForm({ ...form, priority: p })}
                    className="sr-only"
                  />
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {PRIORITY_NAME[p]}
                    </span>
                    <span
                      className={`text-xs font-semibold ${p === 'emergency' ? 'text-destructive' : 'text-brand'}`}
                    >
                      {FIX_WITHIN_TEXT[p]}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {PRIORITY_HELP[p]}
                  </span>
                </label>
              )
            })}
          </div>
          {form.priority === 'emergency' && (
            <div className="mt-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3">
              <p className="text-[13px] font-semibold text-destructive">
                Call as well. Do not wait for a reply here.
              </p>
              <div className="mt-2">
                <ContactList contacts={emergencyContacts} />
              </div>
            </div>
          )}
        </fieldset>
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

        {rooms.length > 0 && (
          <div>
            <label htmlFor="i-room" className={FIELD_LABEL}>
              Which room?
            </label>
            <select
              id="i-room"
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
              className={FIELD_INPUT}
            >
              <option value="">Choose a room…</option>
              {facilities.length > 1
                ? facilities.map((f) => (
                    <optgroup key={f.id} label={f.name}>
                      {rooms
                        .filter((r) => r.facility_id === f.id)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                    </optgroup>
                  ))
                : rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              <option value={OTHER}>Other / not listed</option>
            </select>
          </div>
        )}

        {showLocationNote && (
          <div>
            <label htmlFor="i-location" className={FIELD_LABEL}>
              Where is it?
            </label>
            <input
              id="i-location"
              type="text"
              value={form.location_note}
              onChange={(e) => setForm({ ...form, location_note: e.target.value })}
              placeholder="Back porch, parking lot, hallway by the kitchen…"
              maxLength={500}
              className={FIELD_INPUT}
            />
          </div>
        )}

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

/** Who to call in an emergency, with tap-to-call numbers. */
function ContactList({ contacts, large = false }: { contacts: Contact[]; large?: boolean }) {
  if (contacts.length === 0) {
    return (
      <p className="text-sm text-foreground">
        No house manager is set up yet. Find an officer in person.
      </p>
    )
  }
  return (
    <ul className={large ? 'space-y-2' : 'space-y-1.5'}>
      {contacts.map((c) => (
        <li
          key={c.id}
          className={
            large
              ? 'flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-3'
              : 'flex items-center justify-between gap-3'
          }
        >
          <span
            className={`min-w-0 truncate font-semibold text-foreground ${large ? 'text-[15px]' : 'text-sm'}`}
          >
            {c.name}
          </span>
          {c.phone ? (
            <a
              href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold tabular-nums transition-colors ${
                large
                  ? 'bg-brand px-3.5 py-1.5 text-sm text-brand-foreground hover:bg-brand-hover'
                  : 'text-sm text-brand hover:underline'
              }`}
            >
              <Phone size={large ? 15 : 13} />
              {c.phone}
            </a>
          ) : (
            <span className="shrink-0 text-[13px] text-muted-foreground">No number on file</span>
          )}
        </li>
      ))}
    </ul>
  )
}
