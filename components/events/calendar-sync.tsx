'use client'

import { CalendarPlus, Check, Copy } from 'lucide-react'
import { useEffect, useState, useTransition } from 'react'
import { regenerateFeedToken } from '@/actions/notifications.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FormDialog } from '@/components/ui/form-dialog'
import { feedUrl, subscribeLinks } from '@/lib/utils/calendar-feed'

const ROW =
  'flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3'

/**
 * "Sync to my calendar": the member's private calendar link, with one-tap
 * subscribing for Google and Apple Calendar. The calendar then shows every
 * event of the groups they are in and keeps itself up to date.
 */
export function CalendarSync({ token: initialToken }: { token: string | null }) {
  const [open, setOpen] = useState(false)
  const [token, setToken] = useState(initialToken)
  const [origin, setOrigin] = useState('')
  const [copied, setCopied] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  useEffect(() => setOrigin(window.location.origin), [])

  const url = token && origin ? feedUrl(origin, token) : null
  const links = url ? subscribeLinks(url) : null

  function newLink() {
    setError('')
    startTransition(async () => {
      const result = await regenerateFeedToken()
      if (!result.success || !result.data) {
        setError('The link could not be made. Please try again.')
        return
      }
      setToken(result.data)
      setConfirmReset(false)
    })
  }

  async function copy() {
    if (!url) return
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_QUIET} h-9 shrink-0 gap-1.5`}
      >
        <CalendarPlus size={16} aria-hidden="true" />
        <span className="md:hidden">Sync</span>
        <span className="hidden md:inline">Sync to my calendar</span>
      </button>
      {open && (
        <FormDialog
          wide
          title="Sync to my calendar"
          description="See your chapter's events in the calendar you already use. It shows each event's name, time and place with a link back here, and updates itself when events change."
          onClose={() => setOpen(false)}
          footer={
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={`${PILL} ${PILL_QUIET}`}
            >
              Done
            </button>
          }
        >
          {!links ? (
            <div className={ROW}>
              <p className="text-sm text-foreground">You do not have a calendar link yet.</p>
              <button
                type="button"
                disabled={isPending}
                onClick={newLink}
                className={`${PILL} ${PILL_BRAND} h-9 shrink-0 disabled:opacity-60`}
              >
                {isPending ? 'Making…' : 'Make my link'}
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className={ROW}>
                  <span>
                    <span className="block text-sm font-semibold text-foreground">
                      Google Calendar
                    </span>
                    <span className="block text-[13px] text-muted-foreground">
                      Opens Google Calendar and asks to add it.
                    </span>
                  </span>
                  <a
                    href={links.google}
                    target="_blank"
                    rel="noreferrer"
                    className={`${PILL} ${PILL_BRAND} h-9 shrink-0`}
                  >
                    Add
                  </a>
                </div>
                <div className={ROW}>
                  <span>
                    <span className="block text-sm font-semibold text-foreground">
                      Apple Calendar
                    </span>
                    <span className="block text-[13px] text-muted-foreground">
                      On an iPhone, iPad or Mac. Also works for Outlook on a computer.
                    </span>
                  </span>
                  <a href={links.webcal} className={`${PILL} ${PILL_BRAND} h-9 shrink-0`}>
                    Add
                  </a>
                </div>
                <div className={ROW}>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">
                      Another calendar
                    </span>
                    <span className="block text-[13px] text-muted-foreground">
                      Copy the link and choose “subscribe” or “add from URL” there.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={copy}
                    className={`${PILL} ${PILL_QUIET} h-9 shrink-0 gap-1.5`}
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? 'Copied' : 'Copy link'}
                  </button>
                </div>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-[13px] text-muted-foreground">
                <li>
                  It is one-way: changes made here reach your calendar, usually within a few hours
                  (Google can take up to a day).
                </li>
                <li>
                  Attendance, agendas, minutes and votes stay here. Open the link in the entry to
                  get to them.
                </li>
                <li>
                  The link is yours alone and works without signing in, so do not share it. It also
                  carries your requirement deadlines.
                </li>
              </ul>
              {confirmReset ? (
                <div className="rounded-xl bg-warning/10 px-4 py-3">
                  <p className="text-[13px] text-foreground">
                    A new link stops the old one working. Any calendar using it will need to be
                    added again.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={newLink}
                      className={`${PILL} ${PILL_QUIET} h-9 disabled:opacity-60`}
                    >
                      {isPending ? 'Making…' : 'Make a new link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className={`${PILL} ${PILL_QUIET} h-9`}
                    >
                      Keep this one
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-[13px] font-semibold text-brand hover:underline"
                >
                  Shared it by mistake? Make a new link
                </button>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          )}
        </FormDialog>
      )}
    </>
  )
}
