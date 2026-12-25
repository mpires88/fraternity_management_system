'use client'

import {
  type EmailSlot,
  emailEntries,
  type PersonEmails,
  withInactive,
} from '@/lib/utils/person-emails'

const TAG_ON = 'rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand'
const TAG_OFF = 'rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground'
const ACTION =
  'rounded-full px-2.5 py-1 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-60'
const SLOT_LABEL: Record<EmailSlot, string> = { school: 'School', personal: 'Personal' }

type Choice = Pick<
  PersonEmails,
  'primary_email' | 'school_email_inactive' | 'personal_email_inactive'
>

/**
 * Which email is the main one, and which is no longer used. An email is
 * never removed here: one marked as no longer used stays on the profile
 * and the site stops writing to it.
 */
export function EmailChoices({
  emails,
  onChange,
  disabled = false,
  whose = 'you',
}: {
  emails: PersonEmails
  onChange: (change: Choice) => void
  disabled?: boolean
  /** 'you' on your own profile, 'them' when an officer edits someone */
  whose?: 'you' | 'them'
}) {
  const entries = emailEntries(emails)
  if (entries.length === 0) return null
  const mine = whose === 'you'
  return (
    <div>
      <p className="text-sm font-medium text-foreground">
        {mine ? 'Which email should we use?' : 'Which email should the site use?'}
      </p>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        {mine
          ? 'Emails from the site go to your primary one. Mark an email you no longer use and we stop writing to it; it stays on your profile.'
          : 'Emails from the site go to the primary one. Mark one they no longer use and the site stops writing to it; it stays on the profile.'}
      </p>
      <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
        {entries.map((e) => (
          <li key={e.slot} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5">
            <div className="min-w-0 flex-1 max-sm:basis-full">
              <p
                className={`break-words text-sm ${e.inactive ? 'text-muted-foreground line-through' : 'text-foreground'}`}
              >
                {e.address}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {SLOT_LABEL[e.slot]} email
                {e.primary && <span className={TAG_ON}>Primary</span>}
                {e.inactive && <span className={TAG_OFF}>No longer used</span>}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1 max-sm:-ml-2.5">
              {!e.primary && !e.inactive && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      primary_email: e.slot,
                      school_email_inactive: emails.school_email_inactive === true,
                      personal_email_inactive: emails.personal_email_inactive === true,
                    })
                  }
                  className={ACTION}
                >
                  Make primary
                </button>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(withInactive(emails, e.slot, !e.inactive))}
                className={ACTION}
              >
                {e.inactive ? 'In use again' : 'No longer used'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
