'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { answerProgressEntry } from '@/actions/requirements/manage-requirement.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import type { EntryToConfirm } from '@/dal/requirements'
import { formatDay } from '@/lib/utils/dates'
import { entryAmountLabel } from '@/lib/utils/requirement-entries'

/**
 * Entries other members logged that name the viewer (Phase 20.7): each one
 * counts only once the viewer confirms it. Works on phones.
 */
export function EntriesToConfirm({ entries }: { entries: EntryToConfirm[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  if (entries.length === 0) return null

  function answer(entryId: string, confirm: boolean) {
    setError('')
    startTransition(async () => {
      const result = await answerProgressEntry({ entryId, confirm })
      if (!result.success) setError(result.error ?? 'That did not save. Please try again.')
      router.refresh()
    })
  }

  return (
    <section className="mb-7">
      <h2 className="text-base font-semibold tracking-tight mb-1">Waiting for you to confirm</h2>
      <p className="text-[13px] text-muted-foreground mb-2.5">
        These members say they did this with you. It counts for them once you confirm.
      </p>
      <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3 md:flex-nowrap md:px-5"
          >
            <MemberAvatar fullName={entry.person_name} size="md" className="shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-foreground truncate">
                {entry.person_name}
              </span>
              <span className="block text-[13px] text-muted-foreground md:truncate">
                {[
                  entry.requirement_title,
                  entryAmountLabel(entry.amount, entry.quota_unit),
                  formatDay(entry.occurred_on),
                  entry.note,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <span className="flex basis-full items-center gap-2 pl-[50px] md:basis-auto md:pl-0">
              <button
                type="button"
                onClick={() => answer(entry.id, false)}
                disabled={isPending}
                className={`${PILL} ${PILL_QUIET} disabled:opacity-60`}
              >
                That did not happen
              </button>
              <button
                type="button"
                onClick={() => answer(entry.id, true)}
                disabled={isPending}
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                Confirm
              </button>
            </span>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
