'use client'

import { Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { emailMemberInvites } from '@/actions/members/email-member-invites.action'
import { sendMemberInvite } from '@/actions/members/send-member-invite.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { contactEmails } from '@/lib/utils/person-emails'
import { ERROR_BANNER } from './member-styles'

/** The profile an invite or recovery link is for. */
export type InvitePerson = {
  id: string
  full_name: string
  school_email: string | null
  personal_email: string | null
  primary_email?: 'school' | 'personal' | null
  school_email_inactive?: boolean | null
  personal_email_inactive?: boolean | null
}

/**
 * A fresh invite link for someone already in the roster who has never
 * signed in. The admin copies the link and sends it, or, when the platform
 * admin has invite emails on, has the site email it.
 */
export function SendInviteDialog({
  person,
  hasOpenInvite,
  canEmail = false,
  onClose,
}: {
  person: InvitePerson
  hasOpenInvite: boolean
  /** the platform admin has invite emails on and the site can send */
  canEmail?: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const [otherEmail, setOtherEmail] = useState('')
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [emailedTo, setEmailedTo] = useState<string[] | null>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  // Emails marked as no longer used are not offered: the link does not accept them.
  const onFile = contactEmails(person)

  function make(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await sendMemberInvite({
        personId: person.id,
        email: otherEmail.trim() || null,
      })
      if (!result.success || !result.data) {
        setError(result.error ?? 'The invite link could not be made. Please try again.')
        return
      }
      setLink(`${window.location.origin}${result.data.claimPath}`)
      router.refresh()
    })
  }

  function email() {
    setError('')
    startTransition(async () => {
      const result = await emailMemberInvites({
        personIds: [person.id],
        email: otherEmail.trim() || null,
      })
      const outcome = result.data?.results[0]
      if (!result.success || !outcome) {
        setError(result.error ?? 'The invite could not be sent. Please try again.')
        return
      }
      if (!outcome.sent) {
        setError(outcome.reason)
        router.refresh()
        return
      }
      setEmailedTo(outcome.to)
      router.refresh()
    })
  }

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setError('Could not copy. Select the link and copy it yourself.')
    }
  }

  if (emailedTo) {
    return (
      <FormDialog
        title={`Invite sent to ${person.full_name}`}
        description="The link in the email works once, for 30 days."
        onClose={onClose}
        footer={
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_BRAND}`}>
            Done
          </button>
        }
      >
        <p className="text-sm text-foreground">Sent to {emailedTo.join(' and ')}.</p>
        <p className="text-[13px] text-muted-foreground">
          They choose a password and sign in with the address the email reached.
        </p>
      </FormDialog>
    )
  }

  if (link) {
    return (
      <FormDialog
        title={`Invite link for ${person.full_name}`}
        description="Nothing was emailed. Send this link yourself. It works for 30 days, and only once."
        onClose={onClose}
        footer={
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_BRAND}`}>
            Done
          </button>
        }
      >
        <div>
          <label htmlFor="member-invite-link" className={FIELD_LABEL}>
            Their invite link
          </label>
          <div className="flex items-center gap-2">
            <input
              id="member-invite-link"
              type="text"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              className={`${FIELD_INPUT} font-mono text-xs`}
            />
            <button
              type="button"
              onClick={copy}
              className={`${PILL} ${PILL_QUIET} gap-1.5 shrink-0`}
            >
              {copied && <Check size={14} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
        <p className="text-[13px] text-muted-foreground">
          When they open it they choose a password and type one of the emails this invite accepts
          {otherEmail.trim()
            ? `: ${[...onFile, otherEmail.trim()].join(', ')}`
            : `: ${onFile.join(', ')}`}
          .
        </p>
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </FormDialog>
    )
  }

  return (
    <FormDialog
      title={`Invite ${person.full_name}`}
      description="They are on the roster but have never signed in. Make a link they can use to set up their sign-in and land on this profile."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="send-invite-form"
            disabled={isPending}
            className={`${PILL} ${canEmail ? PILL_QUIET : PILL_BRAND} disabled:opacity-60`}
          >
            {isPending ? 'Working…' : canEmail ? 'Copy a link instead' : 'Make invite link'}
          </button>
          {canEmail && (
            <button
              type="button"
              onClick={email}
              disabled={isPending}
              className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
            >
              Email the invite
            </button>
          )}
        </>
      }
    >
      <form id="send-invite-form" onSubmit={make} className="space-y-4">
        <div>
          <p className={FIELD_LABEL}>{onFile.length > 1 ? 'Emails' : 'Email'} on their profile</p>
          <p className="text-sm text-foreground">
            {onFile.length > 0 ? onFile.join(' · ') : 'None in use'}
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {onFile.length === 0
              ? 'Every email on their profile is marked as no longer used, so the link needs the email they use now. Add it below.'
              : `${
                  onFile.length > 1
                    ? 'The link works with either. Whichever they type'
                    : 'The link works with this email. It'
                } becomes the email they sign in with.`}
          </p>
        </div>
        <div>
          <label htmlFor="send-invite-email" className={FIELD_LABEL}>
            {onFile.length === 0 ? 'The email they use now' : 'Another email (optional)'}
          </label>
          <input
            id="send-invite-email"
            type="email"
            value={otherEmail}
            onChange={(e) => setOtherEmail(e.target.value)}
            placeholder={onFile.length === 0 ? '' : 'If they no longer use those'}
            required={onFile.length === 0}
            className={FIELD_INPUT}
          />
          <p className="mt-1 text-[13px] text-muted-foreground">
            Only add an email you are sure is theirs: the link will work with it too.
          </p>
        </div>
        {hasOpenInvite && (
          <p className="rounded-xl bg-warning/10 px-3.5 py-2.5 text-[13px] text-foreground">
            They already have an invite link. Making a new one stops the old one working.
          </p>
        )}
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </form>
    </FormDialog>
  )
}
