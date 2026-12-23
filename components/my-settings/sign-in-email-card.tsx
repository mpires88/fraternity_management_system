'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { changeSignInEmail } from '@/actions/account.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { Panel } from '@/components/members/member-styles'
import { FIELD_INPUT, FIELD_LABEL } from '@/components/ui/form-dialog'

/**
 * The email this person signs in with, and changing it while they still
 * can: password resets go to it, so one they can no longer open would
 * lock them out.
 */
export function SignInEmailCard({ email }: { email: string }) {
  const router = useRouter()
  const [current, setCurrent] = useState(email)
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    startTransition(async () => {
      const result = await changeSignInEmail({
        newEmail: f.newEmail,
        confirmEmail: f.confirmEmail,
        password: f.password,
      })
      if (!result.success || !result.data) {
        setError(result.error ?? 'Your sign-in email could not be changed. Please try again.')
        return
      }
      setCurrent(result.data.email)
      setOpen(false)
      setDone(true)
      router.refresh()
    })
  }

  return (
    <Panel title="Sign-in email">
      <p className="text-sm text-foreground">
        You sign in with <span className="font-semibold">{current}</span>
      </p>
      <p className="mt-1 text-[13px] text-muted-foreground">
        Password resets are sent here. If you can no longer open this inbox, change it now, while
        you are still signed in.
      </p>
      {done && !open && (
        <p role="status" className="mt-3 text-[13px] font-medium text-success">
          Changed. Use the new email next time you sign in.
        </p>
      )}
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true)
            setDone(false)
          }}
          className={`${PILL} ${PILL_QUIET} mt-3 h-9`}
        >
          Change sign-in email
        </button>
      ) : (
        <form onSubmit={submit} className="mt-4 max-w-md space-y-3">
          <div>
            <label htmlFor="signin-new" className={FIELD_LABEL}>
              New email
            </label>
            <input
              id="signin-new"
              name="newEmail"
              type="email"
              required
              autoComplete="email"
              className={FIELD_INPUT}
            />
          </div>
          <div>
            <label htmlFor="signin-confirm" className={FIELD_LABEL}>
              New email again
            </label>
            <input
              id="signin-confirm"
              name="confirmEmail"
              type="email"
              required
              autoComplete="off"
              className={FIELD_INPUT}
            />
            <p className="mt-1 text-[13px] text-muted-foreground">
              We do not send a confirmation, so a typo here would lock you out.
            </p>
          </div>
          <div>
            <label htmlFor="signin-password" className={FIELD_LABEL}>
              Your password
            </label>
            <input
              id="signin-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className={FIELD_INPUT}
            />
          </div>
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
              {isPending ? 'Changing…' : 'Change email'}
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
