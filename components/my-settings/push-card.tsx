'use client'

import { useEffect, useState, useTransition } from 'react'
import { sendTestPush } from '@/actions/push.action'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { ERROR_BANNER, Panel } from '@/components/members/member-styles'
import {
  currentPushSubscription,
  pushSupported,
  turnPushOff,
  turnPushOn,
} from '@/components/pwa/push-client'
import { useInstall } from '@/components/pwa/use-install'
import { type PushDeviceState, pushDeviceState } from '@/lib/utils/push'

const WHY_NOT: Partial<Record<PushDeviceState, string>> = {
  unsupported: 'This browser cannot show notifications.',
  needs_install:
    'On an iPhone or iPad, add the site to your home screen first (see “On your phone” above), then open it from there.',
  blocked:
    'Notifications are blocked for this site on this device. Allow them in your browser or phone settings to turn this on.',
}

/**
 * My settings: "Notify me on this device". One switch per device. When the
 * site has not set phone notifications up, the card only says so.
 */
export function PushCard({
  available,
  vapidPublicKey,
}: {
  /** the site switch is on and the server can send */
  available: boolean
  vapidPublicKey: string
}) {
  const { ready, platform, installed } = useInstall()
  const [state, setState] = useState<PushDeviceState | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (!ready) return
    let alive = true
    currentPushSubscription().then((subscription) => {
      if (!alive) return
      setState(
        pushDeviceState({
          supported: pushSupported(),
          ios: platform === 'ios',
          installed,
          permission: pushSupported() ? Notification.permission : 'default',
          subscribed: subscription !== null,
        })
      )
    })
    return () => {
      alive = false
    }
  }, [ready, platform, installed])

  function toggle() {
    setError('')
    setMessage('')
    startTransition(async () => {
      const problem = state === 'on' ? await turnPushOff() : await turnPushOn(vapidPublicKey)
      if (problem) {
        setError(problem)
        if (pushSupported() && Notification.permission === 'denied') setState('blocked')
        return
      }
      const subscription = await currentPushSubscription()
      setState(subscription && Notification.permission === 'granted' ? 'on' : 'off')
    })
  }

  function test() {
    setError('')
    setMessage('')
    startTransition(async () => {
      const result = await sendTestPush()
      if (result.success) setMessage('Sent. It should arrive in a few seconds.')
      else setError(result.error ?? 'The test could not be sent.')
    })
  }

  const canToggle = available && (state === 'on' || state === 'off')
  return (
    <Panel title="Notifications on this device">
      {error && (
        <p role="alert" className={`${ERROR_BANNER} mb-3`}>
          {error}
        </p>
      )}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p id="push-label" className="text-sm font-medium text-foreground">
            Notify me on this device
          </p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {!available
              ? 'Phone notifications are not turned on for this site yet. Your news still appears under the bell.'
              : ((state && WHY_NOT[state]) ??
                'The news that appears under the bell also arrives as a notification here. Each device has its own switch.')}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={state === 'on'}
          aria-labelledby="push-label"
          disabled={!canToggle || isPending}
          onClick={toggle}
          className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            state === 'on' ? 'bg-brand' : 'bg-input'
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${
              state === 'on' ? 'left-[22px]' : 'left-0.5'
            }`}
          />
        </button>
      </div>
      {available && state === 'on' && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={test}
            disabled={isPending}
            className={`${PILL} ${PILL_QUIET}`}
          >
            Send a test
          </button>
          {message && (
            <p role="status" className="text-[13px] text-muted-foreground">
              {message}
            </p>
          )}
        </div>
      )}
    </Panel>
  )
}
