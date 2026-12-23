'use client'

import { MailCheck } from 'lucide-react'
import { useState, useTransition } from 'react'
import { submitJoinRequest } from '@/actions/members/join-requests.action'
import { AUTH_BUTTON, AUTH_ERROR, AUTH_INPUT, AUTH_LABEL } from '@/components/shared/auth-shell'

const HINT = 'text-[13px] text-muted-foreground'

type Field = {
  name: string
  label: string
  type?: string
  autoComplete?: string
  inputMode?: 'numeric' | 'tel' | 'email'
  hint?: string
}

const ABOUT_THEN: Field[] = [
  { name: 'name_in_school', label: 'Name you went by in school, if different' },
  { name: 'grad_year', label: 'Graduation year', inputMode: 'numeric' },
  { name: 'old_school_email', label: 'School email back then', type: 'email' },
  { name: 'old_personal_email', label: 'Another email you used back then', type: 'email' },
  { name: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel' },
  { name: 'member_number', label: 'Member number' },
  { name: 'initiation_year', label: 'Year you were initiated', inputMode: 'numeric' },
  { name: 'big_name', label: 'Your big brother’s name' },
]

/**
 * The form behind a group's open link. It only ever answers "an officer
 * will review this": it never says whether a profile was found.
 */
export function JoinRequestForm({
  token,
  groupName,
  groupContext,
}: {
  token: string
  groupName: string
  groupContext: string | null
}) {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    startTransition(async () => {
      const result = await submitJoinRequest({ ...fields, token })
      if (!result.success || !result.data || 'error' in result.data) {
        setError(
          (result.data && 'error' in result.data ? result.data.error : result.error) ??
            'Your request could not be sent. Please try again.'
        )
        return
      }
      setSent(true)
    })
  }

  if (sent) {
    return (
      <div role="status">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand"
        >
          <MailCheck size={22} />
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground">
          Thanks, your request is in
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          An officer of {groupName} will review it. If they can match you to your record, they will
          send a sign-in link to the email you gave. There is nothing more to do for now.
        </p>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Ask to join</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        For members and alumni of <span className="font-medium text-foreground">{groupName}</span>
        {groupContext ? ` (${groupContext})` : ''}. Tell us who you are and an officer will match
        you to your record.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-5">
        <div className="space-y-2">
          <label htmlFor="join-full_name" className={AUTH_LABEL}>
            Full name
          </label>
          <input
            id="join-full_name"
            name="full_name"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            className={AUTH_INPUT}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="join-email" className={AUTH_LABEL}>
            Email you use now
          </label>
          <input
            id="join-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className={AUTH_INPUT}
          />
          <p className={HINT}>Your sign-in link will be sent here.</p>
        </div>

        <fieldset className="space-y-4 border-t border-border pt-5">
          <legend className="text-sm font-semibold text-foreground">
            Help us find your record
          </legend>
          <p className={HINT}>
            All optional. Fill in what you remember: the more you give, the quicker an officer can
            be sure it is you.
          </p>
          {ABOUT_THEN.map((f) => (
            <div key={f.name} className="space-y-2">
              <label htmlFor={`join-${f.name}`} className={AUTH_LABEL}>
                {f.label}
              </label>
              <input
                id={`join-${f.name}`}
                name={f.name}
                type={f.type ?? 'text'}
                inputMode={f.inputMode}
                autoComplete={f.autoComplete ?? 'off'}
                maxLength={f.type === 'email' ? 254 : 120}
                className={AUTH_INPUT}
              />
            </div>
          ))}
          <div className="space-y-2">
            <label htmlFor="join-note" className={AUTH_LABEL}>
              Anything else that would help
            </label>
            <textarea
              id="join-note"
              name="note"
              rows={3}
              maxLength={1000}
              className={`${AUTH_INPUT} h-auto py-2.5`}
            />
          </div>
        </fieldset>

        {/* Left empty by people; robots fill it in. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        {error && (
          <p role="alert" className={AUTH_ERROR}>
            {error}
          </p>
        )}
        <button type="submit" disabled={isPending} className={AUTH_BUTTON}>
          {isPending ? 'Sending…' : 'Send my request'}
        </button>
        <p className={HINT}>Only {groupName}&apos;s officers see what you enter here.</p>
      </form>
    </>
  )
}
