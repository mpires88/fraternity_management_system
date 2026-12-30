'use client'

import { ChevronRight, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { convertProspect, createBidVote, getProspectDetail } from '@/actions/recruitment.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { usePeopleLimitPrompt } from '@/components/subscriptions/people-limit-prompt'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { ProspectDetail, ProspectWithCounts } from '@/dal/recruitment'
import { PROSPECT_STATUS_COLORS, PROSPECT_STATUS_LABELS } from '@/lib/constants/labels'
import { isPeopleLimitError } from '@/lib/utils/subscription'

const SUBHEAD = 'mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'
const QUIET = `${PILL} ${PILL_QUIET} disabled:opacity-50`
const BRAND = `${PILL} ${PILL_BRAND} disabled:opacity-50`

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

type Props = {
  prospects: ProspectWithCounts[]
  /** True when a status filter is hiding some prospects. */
  filtered: boolean
  canManage: boolean
  basePath: string
  photoUrls: Record<string, string>
  onStatusChange: (id: string, status: string) => void
  onDelete: (id: string) => void
  isPending: boolean
  roleTypes: Array<{ id: string; name: string }>
  candidateSubgroups: Array<{ id: string; name: string }>
  statuses: Array<{ id: string; name: string; slug: string }>
  termId: string
}

export function ProspectTable({
  prospects,
  filtered,
  canManage,
  basePath,
  photoUrls,
  onStatusChange,
  onDelete,
  isPending,
  roleTypes,
  candidateSubgroups,
  statuses,
  termId,
}: Props) {
  const router = useRouter()
  const { guard, prompt } = usePeopleLimitPrompt()
  const [convertPending, startConvertTransition] = useTransition()
  const [convertingId, setConvertingId] = useState<string | null>(null)
  const [convertForm, setConvertForm] = useState<{
    prospectId: string
    roleTypeId: string
    statusId: string
    subgroupId: string | null
  } | null>(null)
  const [creatingVoteId, setCreatingVoteId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  // Detail is lazy-loaded per prospect the first time its row is opened, then cached
  const [error, setError] = useState<string | null>(null)
  const [details, setDetails] = useState<Record<string, ProspectDetail | 'loading' | 'error'>>({})

  async function toggleExpand(id: string) {
    if (expandedId === id) {
      setExpandedId(null)
      return
    }
    setExpandedId(id)
    const cached = details[id]
    if (!cached || cached === 'error') {
      setDetails((d) => ({ ...d, [id]: 'loading' }))
      const res = await getProspectDetail({ prospectId: id })
      setDetails((d) => ({ ...d, [id]: res.success && res.data ? res.data : 'error' }))
    }
  }

  function renderExpanded(id: string) {
    const detail = details[id]
    if (!detail || detail === 'loading') {
      return <p className="text-sm text-muted-foreground">Loading…</p>
    }
    if (detail === 'error') {
      return (
        <p role="alert" className="text-sm text-destructive">
          The details could not be loaded. Close this row and open it again.
        </p>
      )
    }
    const recentFeedback = [...detail.feedback]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 3)
    return (
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        <div>
          <h4 className={SUBHEAD}>Events attended · {detail.attendance.length}</h4>
          {detail.attendance.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events attended yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {detail.attendance.map((a) => (
                <li key={a.id} className="text-sm">
                  <span className="font-medium text-foreground">{a.event_title}</span>
                  <span className="text-muted-foreground"> · {shortDate(a.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4 className={SUBHEAD}>Recent feedback · {detail.feedback.length}</h4>
          {recentFeedback.length === 0 ? (
            <p className="text-sm text-muted-foreground">No feedback yet.</p>
          ) : (
            <ul className="space-y-2">
              {recentFeedback.map((f) => (
                <li key={f.id} className="rounded-xl border border-border bg-card px-3.5 py-2.5">
                  <div className="text-[13px] text-muted-foreground">
                    {f.author_name} · {shortDate(f.created_at)}
                    {f.rating != null && (
                      <span className="ml-1.5 font-semibold text-foreground">{f.rating}/5</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-foreground">{f.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="sm:col-span-2">
          <Link href={`${basePath}/recruitment/${id}`} className={QUIET}>
            Open full profile
          </Link>
        </div>
      </div>
    )
  }

  if (prospects.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
        <p className="text-[15px] font-semibold text-foreground">
          {filtered ? 'No prospects with this status' : 'No prospects yet'}
        </p>
        <p className="text-sm text-muted-foreground mt-0.5">
          {filtered
            ? 'Choose All to see everyone.'
            : 'Any member can add someone they have met with Add prospect.'}
        </p>
      </div>
    )
  }

  async function handleCreateBidVote(prospectId: string) {
    if (creatingVoteId) return // double-click guard: one vote per prospect
    setCreatingVoteId(prospectId)
    try {
      setError(null)
      const result = await createBidVote({ prospectId, termId })
      if (result.success) router.refresh()
      else setError('The bid vote was not created. Try again.')
    } finally {
      setCreatingVoteId(null)
    }
  }

  function openConvertDialog(prospectId: string) {
    const defaultRole = roleTypes[0]?.id ?? ''
    const activeStatus = statuses.find((s) => s.slug === 'active')
    setConvertForm({
      prospectId,
      roleTypeId: defaultRole,
      statusId: activeStatus?.id ?? statuses[0]?.id ?? '',
      subgroupId: candidateSubgroups[0]?.id ?? null,
    })
  }

  async function handleConvert() {
    if (!convertForm) return
    setConvertingId(convertForm.prospectId)
    setError(null)
    const form = convertForm
    // If the plan is full, an admin is offered the cost of more room here.
    const result = await guard(() =>
      convertProspect({
        prospect_id: form.prospectId,
        role_type_id: form.roleTypeId,
        status_id: form.statusId,
        subgroup_id: form.subgroupId,
      })
    )
    if (result.success) {
      setConvertForm(null)
      startConvertTransition(() => router.refresh())
    } else {
      setConvertForm(null)
      setError(
        isPeopleLimitError(result.error)
          ? (result.error ?? '')
          : 'The prospect was not added as a member. Try again.'
      )
    }
    setConvertingId(null)
  }

  const converting = convertForm ? prospects.find((p) => p.id === convertForm.prospectId) : null

  return (
    <>
      {prompt}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
        {prospects.map((p) => {
          const open = expandedId === p.id
          return (
            <li key={p.id}>
              <div className="flex flex-col gap-2.5 px-4 py-3.5 md:flex-row md:items-center md:gap-3.5 md:px-5">
                <button
                  type="button"
                  onClick={() => toggleExpand(p.id)}
                  aria-expanded={open}
                  className="group flex w-full min-w-0 items-center gap-3.5 text-left md:w-auto md:flex-1"
                >
                  <MemberAvatar src={photoUrls[p.id] ?? null} fullName={p.full_name} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-semibold text-foreground group-hover:underline">
                        {p.full_name}
                      </span>
                      {p.is_legacy && (
                        <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
                          Legacy
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-[13px] text-muted-foreground">
                      {[
                        p.school_year,
                        `${p.attendance_count} ${p.attendance_count === 1 ? 'event' : 'events'}`,
                        `${p.feedback_count} feedback`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${PROSPECT_STATUS_COLORS[p.status] ?? 'bg-muted text-muted-foreground'}`}
                  >
                    {PROSPECT_STATUS_LABELS[p.status] ?? p.status}
                  </span>
                  <ChevronRight
                    size={16}
                    className={`shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-90' : ''}`}
                  />
                </button>

                <div className="flex flex-wrap items-center gap-2 pl-[54px] empty:hidden md:shrink-0 md:flex-nowrap md:pl-0">
                  {p.poll_id ? (
                    <Link href={`${basePath}/polls`} className={QUIET}>
                      See bid vote
                    </Link>
                  ) : (
                    p.status === 'prospect' &&
                    canManage && (
                      <button
                        type="button"
                        onClick={() => handleCreateBidVote(p.id)}
                        disabled={isPending || creatingVoteId !== null}
                        className={QUIET}
                      >
                        {creatingVoteId === p.id ? 'Creating…' : 'Start bid vote'}
                      </button>
                    )
                  )}
                  {canManage && p.status === 'offered' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onStatusChange(p.id, 'declined')}
                        disabled={isPending}
                        className={QUIET}
                      >
                        Mark declined
                      </button>
                      <button
                        type="button"
                        onClick={() => openConvertDialog(p.id)}
                        disabled={isPending || convertPending}
                        className={BRAND}
                      >
                        Add as member
                      </button>
                    </>
                  )}
                  {canManage && p.status === 'prospect' && (
                    <button
                      type="button"
                      onClick={() => onStatusChange(p.id, 'withdrawn')}
                      disabled={isPending}
                      className={QUIET}
                    >
                      Withdraw
                    </button>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      aria-label={`Remove ${p.full_name}`}
                      title="Remove"
                      onClick={() => {
                        if (confirm(`Remove ${p.full_name}?`)) onDelete(p.id)
                      }}
                      disabled={isPending}
                      className="rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-destructive disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
              {open && (
                <div className="border-t border-border bg-muted/40 px-4 py-4 md:px-5">
                  {renderExpanded(p.id)}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {convertForm && (
        <FormDialog
          title="Add as member"
          description={`${converting?.full_name ?? 'This prospect'} accepted their bid. Choose how they join the roster.`}
          onClose={() => setConvertForm(null)}
          footer={
            <>
              <button type="button" className={QUIET} onClick={() => setConvertForm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={BRAND}
                onClick={handleConvert}
                disabled={convertingId === convertForm.prospectId}
              >
                {convertingId === convertForm.prospectId ? 'Adding…' : 'Add as member'}
              </button>
            </>
          }
        >
          <label className="block">
            <span className={FIELD_LABEL}>Role</span>
            <select
              value={convertForm.roleTypeId}
              onChange={(e) => setConvertForm({ ...convertForm, roleTypeId: e.target.value })}
              className={FIELD_INPUT}
            >
              {roleTypes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={FIELD_LABEL}>Status</span>
            <select
              value={convertForm.statusId}
              onChange={(e) => setConvertForm({ ...convertForm, statusId: e.target.value })}
              className={FIELD_INPUT}
            >
              {statuses.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </label>
          {candidateSubgroups.length > 0 && (
            <label className="block">
              <span className={FIELD_LABEL}>Candidate class</span>
              <select
                value={convertForm.subgroupId ?? ''}
                onChange={(e) =>
                  setConvertForm({ ...convertForm, subgroupId: e.target.value || null })
                }
                className={FIELD_INPUT}
              >
                <option value="">None</option>
                {candidateSubgroups.map((sg) => (
                  <option key={sg.id} value={sg.id}>
                    {sg.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </FormDialog>
      )}
    </>
  )
}
