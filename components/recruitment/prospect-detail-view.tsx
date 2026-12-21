'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  addFeedback,
  deleteFeedback,
  setProspectStatus,
  updateProspect,
} from '@/actions/recruitment.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { ProspectPhotoUpload } from '@/components/recruitment/prospect-photo-upload'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { FIELD_INPUT, FIELD_LABEL } from '@/components/ui/form-dialog'
import type { ProspectDetail } from '@/dal/recruitment'
import {
  PROSPECT_STATUS_COLORS,
  PROSPECT_STATUS_LABELS,
  SCHOOL_YEAR_OPTIONS,
} from '@/lib/constants/labels'

const CARD = 'rounded-2xl border border-border bg-card'
const HEADING = 'text-base font-semibold tracking-tight text-foreground'
const QUIET = `${PILL} ${PILL_QUIET} disabled:opacity-50`
const BRAND = `${PILL} ${PILL_BRAND} disabled:opacity-50`

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

type Props = {
  prospect: ProspectDetail
  canManage: boolean
  personId: string
  photoUrl: string | null
  backHref: string
}

export function ProspectDetailView({ prospect, canManage, personId, photoUrl, backHref }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({
    full_name: prospect.full_name,
    email: prospect.email ?? '',
    phone: prospect.phone ?? '',
    school_year: prospect.school_year ?? '',
    is_legacy: prospect.is_legacy,
  })

  const [feedbackBody, setFeedbackBody] = useState('')
  const [feedbackRating, setFeedbackRating] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    setError(null)
    const result = await updateProspect({
      id: prospect.id,
      full_name: editForm.full_name.trim(),
      email: editForm.email.trim() || null,
      phone: editForm.phone.trim() || null,
      school_year: editForm.school_year.trim() || null,
      is_legacy: editForm.is_legacy,
    })
    if (result.success) {
      setEditing(false)
      startTransition(() => router.refresh())
    } else {
      setError('Your changes were not saved. Try again.')
    }
  }

  async function handleStatusChange(status: string) {
    setError(null)
    const result = await setProspectStatus({
      id: prospect.id,
      status: status as 'prospect' | 'offered' | 'accepted' | 'declined' | 'withdrawn',
    })
    if (result.success) startTransition(() => router.refresh())
    else setError('The status was not changed. Try again.')
  }

  async function handleAddFeedback(e: React.FormEvent) {
    e.preventDefault()
    if (!feedbackBody.trim()) return
    setError(null)
    const result = await addFeedback({
      prospect_id: prospect.id,
      body: feedbackBody.trim(),
      rating: feedbackRating,
    })
    if (result.success) {
      setFeedbackBody('')
      setFeedbackRating(null)
      startTransition(() => router.refresh())
    } else {
      setError('Your feedback was not posted. Try again.')
    }
  }

  async function handleDeleteFeedback(feedbackId: string) {
    setError(null)
    const result = await deleteFeedback({ feedbackId })
    if (result.success) startTransition(() => router.refresh())
    else setError('The feedback was not removed. Try again.')
  }

  const nameBlock = (
    <>
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
        {prospect.full_name}
      </h1>
      <p className="mt-1.5 flex items-center gap-2 flex-wrap text-sm text-muted-foreground">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PROSPECT_STATUS_COLORS[prospect.status] ?? 'bg-muted text-muted-foreground'}`}
        >
          {PROSPECT_STATUS_LABELS[prospect.status] ?? prospect.status}
        </span>
        {prospect.is_legacy && (
          <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
            Legacy
          </span>
        )}
        <span>
          Added by {prospect.added_by_name} · {shortDate(prospect.created_at)}
        </span>
      </p>
    </>
  )

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-3"
        >
          <ArrowLeft size={15} />
          Recruitment
        </Link>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          {canManage ? (
            <ProspectPhotoUpload
              prospectId={prospect.id}
              uploaderPersonId={personId}
              fullName={prospect.full_name}
              currentPhotoUrl={photoUrl}
              hasPhoto={!!photoUrl}
            >
              {nameBlock}
            </ProspectPhotoUpload>
          ) : (
            <div className="flex items-center gap-4">
              <MemberAvatar src={photoUrl} fullName={prospect.full_name} size="xl" />
              <div className="min-w-0">{nameBlock}</div>
            </div>
          )}
          {canManage && (
            <div className="flex items-center gap-2 flex-wrap">
              {prospect.status === 'prospect' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('withdrawn')}
                    disabled={isPending}
                    className={QUIET}
                  >
                    Withdraw
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('offered')}
                    disabled={isPending}
                    className={BRAND}
                  >
                    Offer bid
                  </button>
                </>
              )}
              {prospect.status === 'offered' && (
                <button
                  type="button"
                  onClick={() => handleStatusChange('declined')}
                  disabled={isPending}
                  className={QUIET}
                >
                  Mark declined
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Feedback */}
        <section>
          <h2 className={`${HEADING} mb-2.5`}>
            Feedback{' '}
            <span className="text-sm font-normal text-muted-foreground">
              {prospect.feedback.length}
            </span>
          </h2>
          <div className="space-y-3">
            <form onSubmit={handleAddFeedback} className={`${CARD} p-4 space-y-3`}>
              <textarea
                aria-label="Your feedback"
                value={feedbackBody}
                onChange={(e) => setFeedbackBody(e.target.value)}
                placeholder="What did you think after meeting them?"
                rows={3}
                className={`${FIELD_INPUT} resize-none`}
              />
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="mr-1 text-[13px] text-muted-foreground">
                    Rating (optional, 5 is best)
                  </span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={feedbackRating === n}
                      aria-label={`${n} out of 5`}
                      onClick={() => setFeedbackRating(feedbackRating === n ? null : n)}
                      className={`h-8 w-8 rounded-full border text-[13px] font-semibold transition-colors ${
                        feedbackRating === n
                          ? 'border-brand bg-brand text-brand-foreground'
                          : 'border-border bg-background text-foreground hover:bg-accent'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!feedbackBody.trim() || isPending}
                  className={BRAND}
                >
                  Post feedback
                </button>
              </div>
            </form>

            {prospect.feedback.length === 0 ? (
              <p className={`${CARD} px-5 py-4 text-sm text-muted-foreground`}>
                Nobody has left feedback yet.
              </p>
            ) : (
              <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
                {prospect.feedback.map((f) => (
                  <li key={f.id} className="px-4 py-3.5 md:px-5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">
                          {f.author_name}
                        </span>
                        <span className="text-[13px] text-muted-foreground">
                          {shortDate(f.created_at)}
                        </span>
                        {f.rating != null && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                            {f.rating}/5
                          </span>
                        )}
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleDeleteFeedback(f.id)}
                          disabled={isPending}
                          className="text-[13px] font-medium text-muted-foreground hover:text-destructive disabled:opacity-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-foreground whitespace-pre-wrap">{f.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <div className="space-y-6">
          {/* Details */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className={HEADING}>Details</h2>
              {canManage && !editing && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="text-[13px] font-semibold text-brand hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
            {editing ? (
              <div className={`${CARD} p-4 space-y-3.5`}>
                <label className="block">
                  <span className={FIELD_LABEL}>Full name</span>
                  <input
                    type="text"
                    value={editForm.full_name}
                    onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                    className={FIELD_INPUT}
                  />
                </label>
                <label className="block">
                  <span className={FIELD_LABEL}>Email</span>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className={FIELD_INPUT}
                  />
                </label>
                <label className="block">
                  <span className={FIELD_LABEL}>Phone</span>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className={FIELD_INPUT}
                  />
                </label>
                <label className="block">
                  <span className={FIELD_LABEL}>School year</span>
                  <select
                    value={editForm.school_year}
                    onChange={(e) => setEditForm({ ...editForm, school_year: e.target.value })}
                    className={FIELD_INPUT}
                  >
                    <option value="">Not sure</option>
                    {SCHOOL_YEAR_OPTIONS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.is_legacy}
                    onChange={(e) => setEditForm({ ...editForm, is_legacy: e.target.checked })}
                    className="accent-[var(--brand)]"
                  />
                  <span className="text-sm font-medium text-foreground">Legacy</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isPending || !editForm.full_name.trim()}
                    className={BRAND}
                  >
                    Save changes
                  </button>
                  <button type="button" onClick={() => setEditing(false)} className={QUIET}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <dl className={`${CARD} divide-y divide-border text-sm`}>
                {(
                  [
                    ['Email', prospect.email],
                    ['Phone', prospect.phone],
                    ['School year', prospect.school_year],
                    ['Legacy', prospect.is_legacy ? 'Yes' : 'No'],
                  ] as [string, string | null][]
                ).map(([label, value]) => (
                  <div key={label} className="flex gap-4 px-4 py-3 md:px-5">
                    <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
                    <dd
                      className={`min-w-0 break-words ${value ? 'font-medium text-foreground' : 'text-muted-foreground'}`}
                    >
                      {value || 'Not given'}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          {/* Attendance */}
          <section>
            <h2 className={`${HEADING} mb-2.5`}>
              Events attended{' '}
              <span className="text-sm font-normal text-muted-foreground">
                {prospect.attendance.length}
              </span>
            </h2>
            {prospect.attendance.length === 0 ? (
              <p className={`${CARD} px-5 py-4 text-sm text-muted-foreground`}>
                Not checked in at any event yet.
              </p>
            ) : (
              <ul className={`${CARD} divide-y divide-border`}>
                {prospect.attendance.map((a) => (
                  <li key={a.id} className="px-4 py-3 md:px-5">
                    <div className="text-sm font-semibold text-foreground">{a.event_title}</div>
                    <div className="text-[13px] text-muted-foreground">
                      {shortDate(a.created_at)} · checked in by {a.checked_in_by_name}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
