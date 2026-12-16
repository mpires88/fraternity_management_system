'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { FilterButton } from '@/components/shared/filter-button'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'
import { ReimbursementCard } from './reimbursement-card'
import type { Proposal } from './reimbursement-status'
import { SubmitForm } from './submit-reimbursement-form'

type Props = {
  reimbursements: ReimbursementWithDetails[]
  isTreasurer: boolean
  personId: string
  myPositionIds: string[]
  proposals: Proposal[]
  termId: string | null
}

export function ReimbursementList({
  reimbursements,
  isTreasurer,
  personId,
  myPositionIds,
  proposals,
  termId,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showSubmit, setShowSubmit] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'active' | 'resolved'>('active')

  const active = reimbursements.filter((r) => ['submitted', 'approved'].includes(r.status))
  const resolved = reimbursements.filter((r) =>
    ['rejected', 'reimbursed', 'credited'].includes(r.status)
  )
  const shown = filter === 'active' ? active : resolved

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-1 rounded-md border border-border p-0.5">
          <FilterButton active={filter === 'active'} onClick={() => setFilter('active')}>
            Active ({active.length})
          </FilterButton>
          <FilterButton active={filter === 'resolved'} onClick={() => setFilter('resolved')}>
            Resolved ({resolved.length})
          </FilterButton>
        </div>
        <button
          type="button"
          onClick={() => setShowSubmit(!showSubmit)}
          className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          + Request Reimbursement
        </button>
      </div>

      {actionError && (
        <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
          {actionError}
        </div>
      )}

      {showSubmit && (
        <SubmitForm
          proposals={proposals}
          personId={personId}
          termId={termId}
          onSubmitted={() => {
            setShowSubmit(false)
            startTransition(() => router.refresh())
          }}
          onCancel={() => setShowSubmit(false)}
          onError={setActionError}
        />
      )}

      {shown.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          {filter === 'active' ? 'No pending reimbursement requests.' : 'No resolved requests yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((r) => (
            <ReimbursementCard
              key={r.id}
              item={r}
              isTreasurer={isTreasurer}
              isOwner={r.submitted_by === personId}
              isAreaOfficer={
                !!r.proposal_position_id && myPositionIds.includes(r.proposal_position_id)
              }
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
