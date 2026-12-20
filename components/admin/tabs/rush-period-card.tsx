'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateRushPeriod } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { useOrg } from '@/lib/context/org-context'
import { isEnabled } from '@/lib/utils/features'
import { parseRushPeriod } from '@/lib/utils/navigation'

const INPUT =
  'px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

/** Sets the dates between which the recruitment tab joins the phone bottom bar. */
export function RushPeriodCard() {
  const { group } = useOrg()
  const router = useRouter()
  const saved = parseRushPeriod(group.settings)
  const [start, setStart] = useState(saved?.starts_on ?? '')
  const [end, setEnd] = useState(saved?.ends_on ?? '')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  if (!isEnabled(group, 'recruitment')) return null
  const label = (group.terminology as Record<string, string> | null)?.recruitment ?? 'Recruitment'

  function save(period: { starts_on: string; ends_on: string } | null) {
    setMessage(null)
    startTransition(async () => {
      const result = await updateRushPeriod({ period })
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      if (!period) {
        setStart('')
        setEnd('')
      }
      setMessage({ ok: true, text: period ? 'Saved' : 'Cleared' })
      router.refresh()
    })
  }

  const invalid = !start || !end || end < start

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rush period</CardTitle>
        <CardDescription>
          Between these dates, {label} sits on the bottom bar on phones for everyone in this group.
          Outside them it stays under More.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-foreground">
            First day
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className={INPUT}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-foreground">
            Last day
            <input
              type="date"
              value={end}
              min={start || undefined}
              onChange={(e) => setEnd(e.target.value)}
              className={INPUT}
            />
          </label>
          <button
            type="button"
            onClick={() => save({ starts_on: start, ends_on: end })}
            disabled={isPending || invalid}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
          >
            Save
          </button>
          {saved && (
            <button
              type="button"
              onClick={() => save(null)}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        {start && end && end < start && (
          <p className="mt-2 text-[13px] font-semibold text-destructive">
            The last day cannot be before the first.
          </p>
        )}
        {message && (
          <p
            className={`mt-2 text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
