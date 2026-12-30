'use client'

import { ArrowRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { reviewChangeRequestAction } from '@/actions/profile/change-request.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_PRIMARY,
  S_QUIET,
} from '@/components/admin/settings-card'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { usePeopleLimitPrompt } from '@/components/subscriptions/people-limit-prompt'
import type { ChangeRequest } from '@/dal/change-requests'

const FIELD_LABELS: Record<string, string> = {
  school_email: 'School email',
  expected_grad_year: 'Class of',
  member_number: 'Badge number',
  initiation_date: 'Initiation date',
  bid_date: 'Bid date',
  major: 'Major',
  role_type_id: 'Role',
  status_id: 'Status',
}

export function ChangeRequestsTab({ requests }: { requests: ChangeRequest[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const { guard, prompt } = usePeopleLimitPrompt()

  function handleReview(requestId: string, decision: 'approved' | 'rejected') {
    setError('')
    startTransition(async () => {
      const result = await guard(() =>
        reviewChangeRequestAction({ request_id: requestId, decision })
      )
      if (!result.success) {
        setError(result.error ?? 'That did not go through. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Profile changes{' '}
          <span className="font-normal text-muted-foreground">{requests.length}</span>
        </CardTitle>
        <CardDescription>
          Members cannot change some details on their own. They ask here, and you approve or turn it
          down.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <div role="alert" className={`${S_ERROR} mb-3`}>
            {error}
          </div>
        )}
        {requests.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-[15px] font-semibold text-foreground">Nothing waiting</p>
            <p className="text-sm text-muted-foreground mt-0.5">
              Requests show up here when a member asks for a change.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {requests.map((cr) => (
              <li key={cr.id} className="flex flex-wrap items-center gap-3.5 py-3.5">
                <MemberAvatar
                  src={cr.person?.profile_photo ?? null}
                  fullName={cr.person?.full_name ?? 'Unknown'}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    {cr.person?.full_name ?? 'Unknown'}
                    <span className="font-normal text-muted-foreground">
                      {' '}
                      · {FIELD_LABELS[cr.field_name] ?? cr.field_name}
                    </span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm">
                    <span className="text-muted-foreground line-through">
                      {cr.current_value || 'empty'}
                    </span>
                    <ArrowRight size={13} className="text-muted-foreground" />
                    <span className="font-semibold text-foreground">{cr.requested_value}</span>
                  </p>
                  {cr.reason && (
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      &ldquo;{cr.reason}&rdquo;
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2 max-md:w-full max-md:justify-end">
                  <button
                    type="button"
                    onClick={() => handleReview(cr.id, 'rejected')}
                    disabled={isPending}
                    className={`${S_QUIET} px-3.5 py-1.5`}
                  >
                    Turn down
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(cr.id, 'approved')}
                    disabled={isPending}
                    className={`${S_PRIMARY} px-3.5 py-1.5`}
                  >
                    Approve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {prompt}
    </Card>
  )
}
