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
import { candidatesCountAsActive } from '@/lib/utils/settings'

const KEY = 'general.candidates_count_as_active'

const OPTIONS: { value: boolean; label: string; help: string }[] = [
  {
    value: true,
    label: 'Yes, the same as active members',
    help: 'Candidates get every requirement that is for all active members, plus their own.',
  },
  {
    value: false,
    label: 'No, only their own',
    help: 'Candidates get only what is given to candidates. They pick up the rest when they become active.',
  },
]

/**
 * Whether candidates count as active members for requirements. Each group
 * decides this for itself (user decision 2026-12-21).
 */
export function CandidatesCard() {
  const { effectiveSettings } = useOrg()
  const router = useRouter()
  const saved = candidatesCountAsActive(effectiveSettings)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function choose(value: boolean) {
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
        <CardTitle>Candidates and requirements</CardTitle>
        <CardDescription>
          Do candidates have the same requirements as active members? Changing this applies to the
          current term right away: unfinished items that no longer apply stop counting, and nothing
          is deleted.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <fieldset disabled={isPending} className="grid min-w-0 gap-3 md:grid-cols-2">
          <legend className="sr-only">Do candidates count as active members</legend>
          {OPTIONS.map((option) => {
            const on = option.value === saved
            return (
              <label
                key={String(option.value)}
                className={`cursor-pointer rounded-xl border px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on ? 'border-brand bg-brand/5' : 'border-border hover:bg-accent'}`}
              >
                <input
                  type="radio"
                  name="candidates-count-as-active"
                  checked={on}
                  onChange={() => choose(option.value)}
                  className="sr-only"
                />
                <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                <span className="mt-0.5 block text-[13px] text-muted-foreground">
                  {option.help}
                </span>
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
