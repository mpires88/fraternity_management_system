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
} from '@/components/admin/settings-card'
import { useOrg } from '@/lib/context/org-context'
import { fixWindowLabel } from '@/lib/utils/requirement-stage'
import { fixWindowHours } from '@/lib/utils/settings'

const KEY = 'general.requirement_fix_hours'

const CHOICES = [0, 24, 48, 72, 168]

/**
 * How long after publishing an admin can still correct a requirement. Each
 * group decides this for itself (user decision 2026-12-21).
 */
export function FixWindowCard() {
  const { effectiveSettings } = useOrg()
  const router = useRouter()
  const saved = fixWindowHours(effectiveSettings)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  // A value saved some other way still shows as a choice.
  const choices = CHOICES.includes(saved) ? CHOICES : [...CHOICES, saved].sort((a, b) => a - b)

  function choose(value: number) {
    if (value === saved) return
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings({ set: { [KEY]: value } })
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
        <CardTitle>Correcting published requirements</CardTitle>
        <CardDescription>
          How long after publishing can an admin still correct a mistake, such as a wrong date or
          amount? After that a requirement is locked: it can be made easier, but not harder.
          Changing this also applies to requirements already published.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <fieldset disabled={isPending} className="flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">Time to correct a published requirement</legend>
          {choices.map((hours) => {
            const on = hours === saved
            return (
              <label
                key={hours}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on ? 'border-brand bg-brand/5 text-foreground' : 'border-border text-muted-foreground hover:bg-accent'}`}
              >
                <input
                  type="radio"
                  name="requirement-fix-hours"
                  checked={on}
                  onChange={() => choose(hours)}
                  className="sr-only"
                />
                {hours === 0 ? 'No time: lock right away' : fixWindowLabel(hours)}
              </label>
            )
          })}
        </fieldset>
        {message && (
          <p
            role={message.ok ? 'status' : 'alert'}
            className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
