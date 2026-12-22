'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_PRIMARY,
} from '@/components/admin/settings-card'
import { FIELD_INPUT, FIELD_LABEL } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import { reviewCommitteeSubgroupId, reviewGraceDays } from '@/lib/utils/settings'

const COMMITTEE_KEY = 'general.review_committee_subgroup_id'
const GRACE_KEY = 'general.review_grace_days'
const GRACE_CHOICES = [0, 3, 7, 14, 30]

/**
 * Which subgroup reviews unfinished obligations, and how long after the due
 * date someone is referred to it (Phase 20.10). Off until a subgroup is
 * chosen.
 */
export function ReviewCommitteeCard({ subgroups }: { subgroups: { id: string; name: string }[] }) {
  const { effectiveSettings } = useOrg()
  const router = useRouter()
  const savedCommittee = reviewCommitteeSubgroupId(effectiveSettings) ?? ''
  const savedGrace = reviewGraceDays(effectiveSettings)
  const [committee, setCommittee] = useState(savedCommittee)
  const [grace, setGrace] = useState(savedGrace)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const graceChoices = GRACE_CHOICES.includes(savedGrace)
    ? GRACE_CHOICES
    : [...GRACE_CHOICES, savedGrace].sort((a, b) => a - b)
  const changed = committee !== savedCommittee || grace !== savedGrace
  // The saved subgroup was archived or removed since.
  const missing = savedCommittee !== '' && !subgroups.some((s) => s.id === savedCommittee)

  function save() {
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings(
        committee
          ? { set: { [COMMITTEE_KEY]: committee, [GRACE_KEY]: grace } }
          : { set: { [GRACE_KEY]: grace }, clear: [COMMITTEE_KEY] }
      )
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Review committee</CardTitle>
        <CardDescription>
          When a requirement is still unfinished some days after its due date, the member is
          referred to this committee. It sees what is unfinished and any excuse, and records a
          decision: no action, a new deadline, a fine or task for that member, or a change of
          status. The member is told. A committee member never decides their own case.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="review-committee" className={FIELD_LABEL}>
              Committee
            </label>
            <select
              id="review-committee"
              value={committee}
              onChange={(e) => setCommittee(e.target.value)}
              disabled={isPending}
              className={FIELD_INPUT}
            >
              <option value="">Off: nobody is referred</option>
              {subgroups.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="review-grace" className={FIELD_LABEL}>
              Referred after
            </label>
            <select
              id="review-grace"
              value={grace}
              onChange={(e) => setGrace(Number(e.target.value))}
              disabled={isPending}
              className={FIELD_INPUT}
            >
              {graceChoices.map((days) => (
                <option key={days} value={days}>
                  {days === 0
                    ? 'The due date, with no extra days'
                    : `${days} days past the due date`}
                </option>
              ))}
            </select>
          </div>
        </div>
        {missing && (
          <p className="text-[13px] font-semibold text-destructive">
            The committee chosen before was archived, so nobody is being referred. Choose another.
          </p>
        )}
        {subgroups.length === 0 && (
          <p className="text-[13px] text-muted-foreground">
            There are no subgroups yet. Create the committee under Subgroups first.
          </p>
        )}
        <p className="text-[13px] text-muted-foreground">
          Only requirements with a due date are referred. Turning this on also refers what is
          already overdue.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={isPending || !changed}
            className={S_PRIMARY}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
          {message && (
            <p
              role={message.ok ? 'status' : 'alert'}
              className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
            >
              {message.text}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
