'use client'

import { Monitor, Smartphone } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { signOutDevice, signOutOtherDevices } from '@/actions/account.action'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { Panel, TAG } from '@/components/members/member-styles'
import { type DeviceSession, describeDevice, isHandheld, lastUsedText } from '@/lib/utils/devices'

const DAY: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }

/** The devices signed in to this account, each with a way to sign it out. */
export function DevicesCard({ sessions }: { sessions: DeviceSession[] }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const others = sessions.filter((d) => !d.is_current)

  function run(key: string, work: () => Promise<string | null>) {
    setError('')
    setNote('')
    setBusy(key)
    startTransition(async () => {
      const problem = await work()
      setBusy(null)
      if (problem) setError(problem)
      router.refresh()
    })
  }

  const endOne = (id: string) =>
    run(id, async () => {
      const result = await signOutDevice({ sessionId: id })
      if (!result.success) return result.error ?? 'That device could not be signed out.'
      setNote('Signed out.')
      return null
    })

  const endOthers = () =>
    run('all', async () => {
      const result = await signOutOtherDevices()
      if (!result.success || !result.data) {
        return result.error ?? 'Your other devices could not be signed out.'
      }
      const n = result.data.signedOut
      setNote(n === 1 ? '1 device was signed out.' : `${n} devices were signed out.`)
      return null
    })

  return (
    <Panel
      title="Devices"
      aside={
        others.length > 1 ? (
          <button
            type="button"
            onClick={endOthers}
            disabled={busy != null}
            className={`${PILL} ${PILL_QUIET} h-8 text-[13px] disabled:opacity-60`}
          >
            {busy === 'all' ? 'Signing out…' : 'Sign out all others'}
          </button>
        ) : undefined
      }
    >
      <p className="text-[13px] text-muted-foreground">
        Where your account is signed in. Sign out any device you do not recognize, then change your
        password.
      </p>
      {sessions.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">The list could not be loaded.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {sessions.map((d) => {
            const Icon = isHandheld(d.user_agent) ? Smartphone : Monitor
            return (
              <li key={d.id} className="flex items-center gap-3 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Icon size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                    {describeDevice(d.user_agent)}
                    {d.is_current && <span className={TAG}>This device</span>}
                  </p>
                  <p suppressHydrationWarning className="text-[13px] text-muted-foreground">
                    {d.is_current
                      ? 'In use now'
                      : `Last used ${lastUsedText(d.last_used_at).toLowerCase()}`}
                    {' · '}Signed in {new Date(d.created_at).toLocaleDateString('en-US', DAY)}
                  </p>
                </div>
                {!d.is_current && (
                  <button
                    type="button"
                    onClick={() => endOne(d.id)}
                    disabled={busy != null}
                    className={`${PILL} ${PILL_QUIET} h-8 shrink-0 text-[13px] disabled:opacity-60`}
                  >
                    {busy === d.id ? 'Signing out…' : 'Sign out'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {note && (
        <p role="status" className="mt-2 text-[13px] font-medium text-success">
          {note}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {error}
        </p>
      )}
    </Panel>
  )
}
