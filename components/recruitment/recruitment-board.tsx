'use client'

import { Info, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  createBatchBidVotes,
  createProspect,
  createRecruitmentEvent,
  deleteProspect,
  setProspectStatus,
} from '@/actions/recruitment.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { EventRow } from '@/dal/events'
import type { ProspectWithCounts, RecruitmentCalendarHours } from '@/dal/recruitment'
import {
  PROSPECT_STATUS_COLORS,
  PROSPECT_STATUS_DESCRIPTIONS,
  PROSPECT_STATUS_LABELS,
} from '@/lib/constants/labels'
import { AddProspectDialog } from './add-prospect-dialog'
import { EventsPanel } from './events-panel'
import { ProspectTable } from './prospect-table'

const STATUS_ORDER = ['prospect', 'offered', 'accepted', 'declined', 'withdrawn'] as const
const STATUS_LABELS = PROSPECT_STATUS_LABELS
const STATUS_COLORS = PROSPECT_STATUS_COLORS

type Props = {
  title: string
  termName: string
  prospects: ProspectWithCounts[]
  events: EventRow[]
  termId: string
  canManage: boolean
  canEditCalendar: boolean
  calendarHours: RecruitmentCalendarHours
  basePath: string
  photoUrls: Record<string, string>
  roleTypes: Array<{ id: string; name: string }>
  candidateSubgroups: Array<{ id: string; name: string }>
  statuses: Array<{ id: string; name: string; slug: string }>
}

type Tab = 'pipeline' | 'events'

export function RecruitmentBoard({
  title,
  termName,
  prospects,
  events,
  termId,
  canManage,
  canEditCalendar,
  calendarHours,
  basePath,
  photoUrls,
  roleTypes,
  candidateSubgroups,
  statuses,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [activeTab, setActiveTab] = useState<Tab>('pipeline')
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string | null>(null)
  const [showStatusGuide, setShowStatusGuide] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const byStatus = new Map<string, ProspectWithCounts[]>()
  for (const s of STATUS_ORDER) byStatus.set(s, [])
  for (const p of prospects) {
    const list = byStatus.get(p.status)
    if (list) list.push(p)
  }

  const filtered = statusFilter ? prospects.filter((p) => p.status === statusFilter) : prospects

  const undecided = prospects.filter((p) => p.status === 'prospect' && !p.poll_id)

  async function handleAddProspect(data: {
    full_name: string
    email?: string | null
    phone?: string | null
    school_year?: string | null
    is_legacy?: boolean
  }) {
    setError(null)
    const result = await createProspect({ ...data, term_id: termId })
    if (result.success) {
      startTransition(() => router.refresh())
      setShowAddDialog(false)
    } else {
      setShowAddDialog(false)
      setError(`${data.full_name} was not added. Try again.`)
    }
  }

  async function handleStatusChange(prospectId: string, status: string) {
    setError(null)
    const result = await setProspectStatus({
      id: prospectId,
      status: status as 'prospect' | 'offered' | 'accepted' | 'declined' | 'withdrawn',
    })
    if (result.success) startTransition(() => router.refresh())
    else setError('The status was not changed. Try again.')
  }

  async function handleDelete(prospectId: string) {
    setError(null)
    const result = await deleteProspect({ prospectId })
    if (result.success) startTransition(() => router.refresh())
    else setError('The prospect was not removed. Try again.')
  }

  async function handleOpenBidNight() {
    const ids = undecided.map((p) => p.id)
    if (ids.length === 0) return
    setError(null)
    const result = await createBatchBidVotes({ prospectIds: ids, termId })
    if (result.success) startTransition(() => router.refresh())
    else setError('The bid votes were not opened. Try again.')
  }

  async function handleAddEvent(data: {
    title: string
    starts_at: string
    description?: string | null
    ends_at?: string | null
    location?: string | null
  }) {
    setError(null)
    const result = await createRecruitmentEvent({ ...data, term_id: termId })
    if (result.success) startTransition(() => router.refresh())
    else setError('The event was not added. Try again.')
  }

  const tab = (id: Tab, label: string, count: number) => (
    <button
      type="button"
      onClick={() => setActiveTab(id)}
      aria-pressed={activeTab === id}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
        activeTab === id
          ? 'bg-card text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {label} <span className="font-normal text-muted-foreground">{count}</span>
    </button>
  )

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1 text-[13px] font-semibold transition-colors ${
      active
        ? 'bg-foreground text-background'
        : 'border border-border bg-background text-muted-foreground hover:text-foreground'
    }`

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {termName} · {prospects.length} {prospects.length === 1 ? 'prospect' : 'prospects'}
          </p>
        </div>
        {activeTab === 'pipeline' && (
          <div className="flex items-center gap-2">
            {/* Bid night is a manager action; adding a prospect is open to any member */}
            {canManage && undecided.length > 0 && (
              <button
                type="button"
                onClick={handleOpenBidNight}
                disabled={isPending}
                className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
              >
                Open bid votes ({undecided.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddDialog(true)}
              className={`${PILL} ${PILL_BRAND} gap-1.5`}
            >
              <Plus size={15} />
              Add prospect
            </button>
          </div>
        )}
      </div>

      <div className="inline-flex gap-1 rounded-full bg-muted p-1">
        {tab('pipeline', 'Prospects', prospects.length)}
        {tab('events', 'Events', events.length)}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {/* Status chips + guide */}
      {activeTab === 'pipeline' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter(null)}
              aria-pressed={statusFilter === null}
              className={chip(statusFilter === null)}
            >
              All {prospects.length}
            </button>
            {STATUS_ORDER.map((s) => {
              const count = byStatus.get(s)?.length ?? 0
              if (count === 0 && s !== 'prospect') return null
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(statusFilter === s ? null : s)}
                  aria-pressed={statusFilter === s}
                  title={PROSPECT_STATUS_DESCRIPTIONS[s]}
                  className={chip(statusFilter === s)}
                >
                  {STATUS_LABELS[s]} {count}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => setShowStatusGuide((v) => !v)}
              aria-expanded={showStatusGuide}
              className="ml-auto inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <Info size={14} />
              What do these mean?
            </button>
          </div>

          {showStatusGuide && (
            <dl className="rounded-2xl border border-border bg-card divide-y divide-border">
              {STATUS_ORDER.map((s) => (
                <div key={s} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-3 md:px-5">
                  <dt className="shrink-0 sm:w-28">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[s]}`}
                    >
                      {STATUS_LABELS[s]}
                    </span>
                  </dt>
                  <dd className="text-sm text-muted-foreground">
                    {PROSPECT_STATUS_DESCRIPTIONS[s]}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}

      {/* Content */}
      {activeTab === 'pipeline' && (
        <ProspectTable
          prospects={filtered}
          filtered={statusFilter !== null}
          canManage={canManage}
          basePath={basePath}
          photoUrls={photoUrls}
          onStatusChange={handleStatusChange}
          onDelete={handleDelete}
          isPending={isPending}
          roleTypes={roleTypes}
          candidateSubgroups={candidateSubgroups}
          statuses={statuses}
          termId={termId}
        />
      )}

      {activeTab === 'events' && (
        <EventsPanel
          events={events}
          prospects={prospects}
          canManage={canManage}
          canEditCalendar={canEditCalendar}
          calendarHours={calendarHours}
          onAddEvent={handleAddEvent}
        />
      )}

      {showAddDialog && (
        <AddProspectDialog onSubmit={handleAddProspect} onClose={() => setShowAddDialog(false)} />
      )}
    </div>
  )
}
