'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateEmailOptions } from '@/actions/platform-admin.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { PA_PILL } from '@/components/platform-admin/pa-ui'
import type { EmailOptionKey, EmailOptions } from '@/lib/utils/site-email'

const SWITCHES: { key: EmailOptionKey; label: string; help: string }[] = [
  {
    key: 'invite_emails',
    label: 'Invite emails',
    help: 'Chapter admins can email invite links from the Members page, one at a time or to the people they pick. A request to join that is linked to a profile is emailed its link too.',
  },
  {
    key: 'declined_emails',
    label: 'Declined request emails',
    help: 'Someone whose request to join is declined gets a short note. It gives no reason and never says whether a profile matched.',
  },
]

/**
 * Which emails the site may send about invites. Everything is off until
 * turned on here, and a switch that is on still sends nothing until the
 * email service is ready, so an unfinished setup shows no errors.
 */
export function EmailSettingsCard({
  options,
  gap,
}: {
  options: EmailOptions
  /** why nothing can be sent yet; null when the service is ready */
  gap: string | null
}) {
  const router = useRouter()
  const [values, setValues] = useState(options)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function toggle(key: EmailOptionKey) {
    const next = { ...values, [key]: !values[key] }
    setValues(next)
    setError('')
    startTransition(async () => {
      const result = await updateEmailOptions(next)
      if (!result.success) {
        setValues(values)
        setError(result.error ?? 'The setting was not saved. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Email</CardTitle>
          {gap ? (
            <span className={`${PA_PILL} bg-muted text-muted-foreground`}>Not ready to send</span>
          ) : (
            <span className={`${PA_PILL} bg-success/15 text-success`}>Ready to send</span>
          )}
        </div>
        <CardDescription>
          Which emails the site sends about invites. All are off to start. Each saves as you switch
          it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {gap && (
          <p className="rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-muted-foreground">
            {gap} You can set the switches now; nothing is sent, and no send buttons appear, until
            it is.
          </p>
        )}
        {SWITCHES.map((s) => (
          <div key={s.key} className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p id={`email-${s.key}`} className="text-sm font-medium text-foreground">
                {s.label}
              </p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">{s.help}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values[s.key]}
              aria-labelledby={`email-${s.key}`}
              disabled={isPending}
              onClick={() => toggle(s.key)}
              className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-60 ${values[s.key] ? 'bg-brand' : 'bg-input'}`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${values[s.key] ? 'translate-x-4' : ''}`}
              />
            </button>
          </div>
        ))}
        {error && (
          <p role="alert" className="text-[13px] text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
