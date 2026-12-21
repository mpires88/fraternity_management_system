'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { PILL, PILL_BRAND } from '@/components/home/pill-styles'
import type { IssueWithDetails } from '@/dal/issues'
import { IssueCard } from './issue-card'
import {
  ACTIVE_STATUSES,
  type Contact,
  ERROR_BANNER,
  type Facility,
  type Member,
  type Room,
} from './issue-labels'
import { ReportForm } from './report-issue-form'

type Props = {
  issues: IssueWithDetails[]
  canManage: boolean
  personId: string
  facilities: Facility[]
  rooms: Room[]
  emergencyContacts: Contact[]
  members: Member[]
  hasOversight: boolean
}

export function IssueList({
  issues,
  canManage,
  personId,
  facilities,
  rooms,
  emergencyContacts,
  members,
  hasOversight,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showReport, setShowReport] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'active' | 'closed'>('active')

  const active = issues.filter((i) => ACTIVE_STATUSES.includes(i.status))
  const closed = issues.filter((i) => ['resolved', 'wont_fix'].includes(i.status))
  const shown = filter === 'active' ? active : closed

  const tab = (value: 'active' | 'closed', label: string, count: number) => (
    <button
      type="button"
      onClick={() => setFilter(value)}
      aria-pressed={filter === value}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
        filter === value
          ? 'bg-card text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {label} <span className="font-normal text-muted-foreground">{count}</span>
    </button>
  )

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Issues
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            {active.length} open issue{active.length !== 1 ? 's' : ''} · Report anything broken,
            unsafe or not working so the right person can deal with it.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowReport(true)}
          className={`${PILL} ${PILL_BRAND} gap-1.5 px-4 py-2 text-sm`}
        >
          <Plus size={16} />
          Report an issue
        </button>
      </div>

      <div className="inline-flex rounded-full bg-muted p-1 mb-4">
        {tab('active', 'Open', active.length)}
        {tab('closed', 'Closed', closed.length)}
      </div>

      {actionError && (
        <div role="alert" className={`${ERROR_BANNER} mb-4`}>
          {actionError}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="text-[15px] font-semibold text-foreground">
            {filter === 'active' ? 'No open issues' : 'No closed issues yet'}
          </p>
          <p className="text-sm text-muted-foreground mt-0.5 max-w-md mx-auto">
            {filter === 'active'
              ? 'Spotted something broken or worrying? Report it here. A photo helps.'
              : 'Issues show up here once they are fixed or closed.'}
          </p>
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

      {showReport && (
        <ReportForm
          facilities={facilities}
          rooms={rooms}
          emergencyContacts={emergencyContacts}
          personId={personId}
          onSubmitted={() => {
            setShowReport(false)
            setActionError(null)
            startTransition(() => router.refresh())
          }}
          onCancel={() => setShowReport(false)}
        />
      )}
    </div>
  )
}
