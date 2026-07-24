'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import {
  assignIssue,
  deleteIssue,
  escalateIssue,
  getFacilityRooms,
  getIssuePhotoUrls,
  reportIssue,
  updateIssueStatus,
} from '@/actions/issues.action'
import type { IssueWithDetails } from '@/dal/issues'
import { createClient } from '@/lib/supabase/client'

const MAX_PHOTO_BYTES = 10 * 1024 * 1024 // matches the bucket's file_size_limit

const KIND_HELP: Record<string, string> = {
  maintenance: 'Something in the house is broken or needs repair.',
  safety: 'A hazard or safety concern — these get priority attention.',
  equipment: 'Equipment or tech problems (printer, wifi, kitchen appliances…).',
  operations: 'Day-to-day operational problems not tied to the building.',
  other: "Anything that doesn't fit the other types.",
}

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  acknowledged: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  wont_fix: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800/30 dark:text-zinc-500',
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  acknowledged: 'Acknowledged',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  wont_fix: "Won't Fix",
}

const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-zinc-500',
  medium: 'text-blue-600 dark:text-blue-400',
  high: 'text-amber-600 dark:text-amber-400',
  emergency: 'text-red-600 dark:text-red-400 font-bold',
}

const KIND_LABELS: Record<string, string> = {
  maintenance: 'Maintenance',
  safety: 'Safety',
  equipment: 'Equipment',
  operations: 'Operations',
  other: 'Other',
}

type Facility = { id: string; name: string }
type Room = { id: string; name: string }
type Member = { id: string; name: string }

type Props = {
  issues: IssueWithDetails[]
  canManage: boolean
  personId: string
  facilities: Facility[]
  members: Member[]
  hasOversight: boolean
}

export function IssueList({
  issues,
  canManage,
  personId,
  facilities,
  members,
  hasOversight,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showReport, setShowReport] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'active' | 'closed'>('active')

  const active = issues.filter((i) => ['open', 'acknowledged', 'in_progress'].includes(i.status))
  const closed = issues.filter((i) => ['resolved', 'wont_fix'].includes(i.status))
  const shown = filter === 'active' ? active : closed

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-1 rounded-md border border-border p-0.5">
          <FilterBtn active={filter === 'active'} onClick={() => setFilter('active')}>
            Active ({active.length})
          </FilterBtn>
          <FilterBtn active={filter === 'closed'} onClick={() => setFilter('closed')}>
            Closed ({closed.length})
          </FilterBtn>
        </div>
        <button
          type="button"
          onClick={() => setShowReport(!showReport)}
          className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          + Report Issue
        </button>
      </div>

      {actionError && (
        <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
          {actionError}
        </div>
      )}

      {showReport && (
        <ReportForm
          facilities={facilities}
          personId={personId}
          onSubmitted={() => {
            setShowReport(false)
            startTransition(() => router.refresh())
          }}
          onCancel={() => setShowReport(false)}
          onError={setActionError}
        />
      )}

      {shown.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          {filter === 'active'
            ? 'No open issues. Spotted something broken or concerning? Use "+ Report Issue" above — photos help.'
            : 'No closed issues yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((issue) => (
            <IssueCard
              key={issue.id}
              issue={issue}
              canManage={canManage}
              members={members}
              hasOversight={hasOversight}
              onAction={() => {
                setActionError(null)
                startTransition(() => router.refresh())
              }}
              onError={setActionError}
              isPending={isPending}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Report Form ────────────────────────────────────────────────────────────

function ReportForm({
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

// ── Issue Card ─────────────────────────────────────────────────────────────

function IssueCard({
  issue,
  canManage,
  members,
  hasOversight,
  onAction,
  onError,
  isPending,
}: {
  issue: IssueWithDetails
  canManage: boolean
  members: Member[]
  hasOversight: boolean
  onAction: () => void
  onError: (msg: string) => void
  isPending: boolean
}) {
  const [showActions, setShowActions] = useState(false)
  const [resolutionNote, setResolutionNote] = useState('')
  const [assignTo, setAssignTo] = useState(issue.assigned_to ?? '')
  const [acting, setActing] = useState(false)
  const [photoUrls, setPhotoUrls] = useState<Record<string, string> | null>(null)
  const [loadingPhotos, setLoadingPhotos] = useState(false)

  async function handleShowPhotos() {
    if (!issue.photo_paths?.length || loadingPhotos) return
    setLoadingPhotos(true)
    try {
      const result = await getIssuePhotoUrls({ paths: issue.photo_paths })
      if (result.success && result.data) {
        setPhotoUrls(result.data)
      } else {
        onError('Could not load the photos')
      }
    } finally {
      setLoadingPhotos(false)
    }
  }

  async function act(fn: () => Promise<{ success: boolean; error?: string }>) {
    setActing(true)
    try {
      const result = await fn()
      if (result.success) {
        setShowActions(false)
        onAction()
      } else {
        onError(result.error ?? 'Operation failed')
      }
    } finally {
      setActing(false)
    }
  }

  const isActive = ['open', 'acknowledged', 'in_progress'].includes(issue.status)

  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium">{issue.title}</span>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[issue.status] ?? ''}`}
            >
              {STATUS_LABELS[issue.status] ?? issue.status}
            </span>
            <span className={`text-xs ${PRIORITY_COLORS[issue.priority] ?? ''}`}>
              {issue.priority.charAt(0).toUpperCase() + issue.priority.slice(1)}
            </span>
          </div>
          {issue.description && (
            <div className="text-sm mt-1 text-muted-foreground">{issue.description}</div>
          )}
          <div className="text-xs text-muted-foreground mt-1 space-x-2">
            <span>{KIND_LABELS[issue.kind] ?? issue.kind}</span>
            <span>&middot;</span>
            <span>by {issue.reporter_name}</span>
            <span>&middot;</span>
            <span>{new Date(issue.created_at).toLocaleDateString()}</span>
          </div>
          {(issue.facility_name || issue.room_name || issue.location_note) && (
            <div className="text-xs text-muted-foreground mt-0.5">
              {[issue.facility_name, issue.room_name, issue.location_note]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
          {issue.assignee_name && (
            <div className="text-xs text-muted-foreground mt-0.5">
              Assigned to {issue.assignee_name}
            </div>
          )}
          {issue.escalated_group_name && (
            <div className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
              Escalated to {issue.escalated_group_name}
            </div>
          )}
          {issue.resolution_note && (
            <div className="text-xs text-muted-foreground mt-0.5">
              Resolution: {issue.resolution_note}
            </div>
          )}
          {issue.photo_paths && issue.photo_paths.length > 0 && (
            <div className="text-xs mt-1">
              {photoUrls ? (
                <div className="flex gap-2 flex-wrap mt-1">
                  {issue.photo_paths.map((path, i) =>
                    photoUrls[path] ? (
                      <a
                        key={path}
                        href={photoUrls[path]}
                        target="_blank"
                        rel="noreferrer"
                        className="block"
                      >
                        {/* biome-ignore lint/performance/noImgElement: short-lived signed URL */}
                        <img
                          src={photoUrls[path]}
                          alt={`Attachment ${i + 1} for ${issue.title}`}
                          className="h-16 w-16 object-cover rounded border border-border"
                        />
                      </a>
                    ) : (
                      <span key={path} className="text-muted-foreground self-center">
                        Photo {i + 1} (unavailable)
                      </span>
                    )
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleShowPhotos}
                  disabled={loadingPhotos}
                  className="text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
                >
                  {loadingPhotos
                    ? 'Loading photos…'
                    : `View ${issue.photo_paths.length} photo${issue.photo_paths.length !== 1 ? 's' : ''}`}
                </button>
              )}
            </div>
          )}
        </div>

        {canManage && isActive && (
          <button
            type="button"
            onClick={() => setShowActions(!showActions)}
            disabled={isPending || acting}
            className="text-xs px-2 py-1 rounded border border-border text-muted-foreground hover:bg-muted transition-colors shrink-0"
          >
            Manage
          </button>
        )}
      </div>

      {showActions && canManage && isActive && (
        <div className="border-t border-border pt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            {issue.status === 'open' && (
              <button
                type="button"
                disabled={acting}
                onClick={() =>
                  act(() => updateIssueStatus({ id: issue.id, status: 'acknowledged' }))
                }
                className="text-sm px-3 py-1.5 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                Acknowledge
              </button>
            )}
            {['open', 'acknowledged'].includes(issue.status) && (
              <button
                type="button"
                disabled={acting}
                onClick={() =>
                  act(() => updateIssueStatus({ id: issue.id, status: 'in_progress' }))
                }
                className="text-sm px-3 py-1.5 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
              >
                Mark In Progress
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={assignTo}
              onChange={(e) => setAssignTo(e.target.value)}
              className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={acting}
              onClick={() =>
                act(() => assignIssue({ id: issue.id, assigned_to: assignTo || null }))
              }
              className="text-sm px-3 py-1.5 rounded-md border border-border hover:bg-muted disabled:opacity-50 transition-colors"
            >
              Assign
            </button>
          </div>

          {hasOversight && !issue.escalated_to_group_id && (
            <button
              type="button"
              disabled={acting}
              onClick={() => {
                if (
                  !confirm(
                    "Escalate this issue to the overseeing group? Their managers are notified and take over triage — this can't be undone from this screen."
                  )
                )
                  return
                act(() => escalateIssue({ id: issue.id }))
              }}
              className="text-sm px-3 py-1.5 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
            >
              Escalate
            </button>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Resolution note (required to close)"
              className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              disabled={acting || !resolutionNote}
              onClick={() =>
                act(() =>
                  updateIssueStatus({
                    id: issue.id,
                    status: 'resolved',
                    resolution_note: resolutionNote,
                  })
                )
              }
              className="text-sm px-3 py-1.5 rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              Resolve
            </button>
            <button
              type="button"
              disabled={acting || !resolutionNote}
              onClick={() =>
                act(() =>
                  updateIssueStatus({
                    id: issue.id,
                    status: 'wont_fix',
                    resolution_note: resolutionNote,
                  })
                )
              }
              className="text-sm px-3 py-1.5 rounded-md text-muted-foreground hover:bg-muted disabled:opacity-50 transition-colors"
            >
              Won't Fix
            </button>
          </div>

          <button
            type="button"
            disabled={acting}
            onClick={() => {
              if (
                !confirm(
                  'Delete this issue permanently? Its history and comments are removed and photos are no longer linked. Usually "Won\'t Fix" with a note is the better choice.'
                )
              )
                return
              act(() => deleteIssue({ id: issue.id }))
            }}
            className="text-xs text-red-500 hover:text-red-700 transition-colors"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  )
}

// ── Filter Button ──────────────────────────────────────────────────────────

function FilterBtn({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1 text-sm rounded transition-colors ${
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
      }`}
    >
      {children}
    </button>
  )
}
