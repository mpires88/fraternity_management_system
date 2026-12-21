'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { PILL, PILL_BRAND } from '@/components/home/pill-styles'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'
import { ReimbursementCard } from './reimbursement-card'
import { ERROR_BANNER, money, type Proposal } from './reimbursement-status'
import { SubmitForm } from './submit-reimbursement-form'

type Props = {
  reimbursements: ReimbursementWithDetails[]
  isTreasurer: boolean
  personId: string
  myPositionIds: string[]
  proposals: Proposal[]
  termId: string | null
  termName: string | null
}

/** Sum dollar amounts in integer cents, then back to dollars. */
function total(list: ReimbursementWithDetails[]) {
  return list.reduce((cents, r) => cents + Math.round(r.amount * 100), 0) / 100
}

export function ReimbursementList({
  reimbursements,
  isTreasurer,
  personId,
  myPositionIds,
  proposals,
  termId,
  termName,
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

  const needsApproval = reimbursements.filter((r) => r.status === 'submitted')
  const toPay = reimbursements.filter((r) => r.status === 'approved')
  const paid = reimbursements.filter((r) => ['reimbursed', 'credited'].includes(r.status))
  const stats = [
    { label: 'Needs approval', list: needsApproval },
    { label: 'Approved, not paid yet', list: toPay },
    { label: 'Paid out or credited', list: paid },
  ]

  const tab = (value: 'active' | 'resolved', label: string, count: number) => (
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
            Reimbursements
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {termName ?? 'No active term'} · {reimbursements.length} request
            {reimbursements.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSubmit(true)}
          className={`${PILL} ${PILL_BRAND} gap-1.5 px-4 py-2 text-sm`}
        >
          <Plus size={16} />
          Request reimbursement
        </button>
      </div>

      {reimbursements.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3 mb-6">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border bg-card px-5 py-4">
              <div className="text-[13px] font-semibold text-muted-foreground">{s.label}</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                ${money(total(s.list))}
              </div>
              <div className="text-[13px] text-muted-foreground">
                {s.list.length} request{s.list.length !== 1 ? 's' : ''}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="inline-flex rounded-full bg-muted p-1 mb-4">
        {tab('active', 'Open', active.length)}
        {tab('resolved', 'Closed', resolved.length)}
      </div>

      {actionError && (
        <div role="alert" className={`${ERROR_BANNER} mb-4`}>
          {actionError}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="text-[15px] font-semibold text-foreground">
            {filter === 'active' ? 'Nothing waiting' : 'No closed requests yet'}
          </p>
          <p className="text-sm text-muted-foreground mt-0.5 max-w-md mx-auto">
            {filter === 'active'
              ? 'Spent your own money on something for the group? Request a reimbursement and attach the receipt.'
              : 'Requests show up here once they are paid out, credited or rejected.'}
          </p>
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

      {showSubmit && (
        <SubmitForm
          proposals={proposals}
          personId={personId}
          termId={termId}
          onSubmitted={() => {
            setShowSubmit(false)
            setActionError(null)
            startTransition(() => router.refresh())
          }}
          onCancel={() => setShowSubmit(false)}
        />
      )}
    </div>
  )
}
