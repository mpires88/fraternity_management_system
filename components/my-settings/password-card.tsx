'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { changePassword } from '@/actions/account.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { Panel } from '@/components/members/member-styles'
import { FIELD_INPUT, FIELD_LABEL } from '@/components/ui/form-dialog'

/** Changing the password while signed in. Other devices are signed out; this one stays. */
export function PasswordCard({ otherDevices }: { otherDevices: number }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const form = new FormData(e.currentTarget)
    startTransition(async () => {
      const result = await changePassword({
        currentPassword: String(form.get('currentPassword') ?? ''),
        newPassword: String(form.get('newPassword') ?? ''),
        confirmPassword: String(form.get('confirmPassword') ?? ''),
      })
      if (!result.success || !result.data) {
        setError(result.error ?? 'Your password could not be changed. Please try again.')
        return
      }
      setDone(
        otherDevices > 0
          ? `Password changed. ${otherDevices === 1 ? '1 other device was' : `${otherDevices} other devices were`} signed out.`
          : 'Password changed.'
      )
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Panel title="Password">
      <p className="text-[13px] text-muted-foreground">
        Change it here while you are signed in. If you have forgotten it, sign out and use “Forgot
        your password?”.
      </p>
      {done && !open && (
        <p role="status" className="mt-3 text-[13px] font-medium text-success">
          {done}
        </p>
      )}
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true)
            setDone('')
          }}
          className={`${PILL} ${PILL_QUIET} mt-3 h-9`}
        >
          Change password
        </button>
      ) : (
        <form onSubmit={submit} className="mt-4 max-w-md space-y-3">
          <div>
            <label htmlFor="pw-current" className={FIELD_LABEL}>
              Current password
            </label>
            <input
              id="pw-current"
              name="currentPassword"
              type="password"
              required
              autoComplete="current-password"
              className={FIELD_INPUT}
            />
          </div>
          <div>
            <label htmlFor="pw-new" className={FIELD_LABEL}>
              New password
            </label>
            <input
              id="pw-new"
              name="newPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={FIELD_INPUT}
            />
            <p className="mt-1 text-[13px] text-muted-foreground">At least 8 characters.</p>
          </div>
          <div>
            <label htmlFor="pw-confirm" className={FIELD_LABEL}>
              New password again
            </label>
            <input
              id="pw-confirm"
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={FIELD_INPUT}
            />
          </div>
          <p className="text-[13px] text-muted-foreground">
            {otherDevices === 0
              ? 'No other device is signed in right now. This one stays signed in.'
              : otherDevices === 1
                ? 'Your 1 other device will be signed out. This one stays signed in.'
                : `Your ${otherDevices} other devices will be signed out. This one stays signed in.`}
          </p>
          {error && (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending}
              className={`${PILL} ${PILL_BRAND} h-9 disabled:opacity-60`}
            >
              {isPending ? 'Changing…' : 'Change password'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                setError('')
              }}
              className={`${PILL} ${PILL_QUIET} h-9`}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </Panel>
  )
}
