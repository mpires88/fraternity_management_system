'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { FilterButton } from '@/components/shared/filter-button'
import type { IssueWithDetails } from '@/dal/issues'
import { IssueCard } from './issue-card'
import type { Facility, Member } from './issue-labels'
import { ReportForm } from './report-issue-form'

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
          <FilterButton active={filter === 'active'} onClick={() => setFilter('active')}>
            Active ({active.length})
          </FilterButton>
          <FilterButton active={filter === 'closed'} onClick={() => setFilter('closed')}>
            Closed ({closed.length})
          </FilterButton>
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
