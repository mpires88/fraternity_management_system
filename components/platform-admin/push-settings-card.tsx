'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updatePushEnabled } from '@/actions/platform-admin.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { PA_PILL } from '@/components/platform-admin/pa-ui'

/**
 * The site switch for phone notifications. Off to start. A switch that is
 * on still sends nothing until the server has its push keys, so an
 * unfinished setup shows no errors.
 */
export function PushSettingsCard({
  enabled,
  gap,
}: {
  enabled: boolean
  /** why nothing can be sent yet; null when the server is ready */
  gap: string | null
}) {
  const router = useRouter()
  const [value, setValue] = useState(enabled)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function toggle() {
    const next = !value
    setValue(next)
    setError('')
    startTransition(async () => {
      const result = await updatePushEnabled({ enabled: next })
      if (!result.success) {
        setValue(!next)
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
          <CardTitle>Phone notifications</CardTitle>
          {gap ? (
            <span className={`${PA_PILL} bg-muted text-muted-foreground`}>Not ready to send</span>
          ) : (
            <span className={`${PA_PILL} bg-success/15 text-success`}>Ready to send</span>
          )}
        </div>
        <CardDescription>
          Lets people get their notifications on a phone or computer, not only under the bell. Off
          to start. The switch saves as you change it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {gap && (
          <p className="rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-muted-foreground">
            {gap} You can set the switch now; nothing is sent, and nobody is offered the option,
            until it is.
          </p>
        )}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p id="push-enabled" className="text-sm font-medium text-foreground">
              Phone notifications
            </p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Each person turns it on per device in My settings, and can turn it off again. A
              notification shows its title on the lock screen. Turning this off stops all sending at
              once; people&rsquo;s own choices are kept.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={value}
            aria-labelledby="push-enabled"
            disabled={isPending}
            onClick={toggle}
            className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-60 ${value ? 'bg-brand' : 'bg-input'}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${value ? 'translate-x-4' : ''}`}
            />
          </button>
        </div>
        {error && (
          <p role="alert" className="text-[13px] text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
