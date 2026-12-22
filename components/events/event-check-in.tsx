'use client'

import { ClipboardCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { checkInToEvent } from '@/actions/events.action'
import { PILL, PILL_BRAND } from '@/components/home/pill-styles'
import { type AttendanceStatus, checkinOpen, myAttendanceLine } from '@/lib/utils/events'

/**
 * A member's own attendance at one event: how they are marked, and the box
 * for the check-in code while the event is going on. Used in the calendar
 * pop-up and on the event's own page.
 */
export function EventCheckIn({
  eventId,
  startsAt,
  endsAt,
  myStatus,
}: {
  eventId: string
  startsAt: string
  endsAt: string | null
  myStatus: AttendanceStatus | null
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [code, setCode] = useState('')
  const [checkedIn, setCheckedIn] = useState(false)
  const [error, setError] = useState('')
  const status = checkedIn ? 'present' : myStatus
  const canCheckIn = status !== 'present' && checkinOpen(startsAt, endsAt, new Date())

  function handleCheckIn(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await checkInToEvent({ eventId, code })
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      setCheckedIn(true)
      router.refresh()
    })
  }

  return (
    <div className="rounded-xl bg-muted px-3.5 py-3 text-left">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <ClipboardCheck size={14} className="shrink-0 text-brand" />
        {canCheckIn
          ? 'Check in with the code the officer gives out'
          : myAttendanceLine(status, startsAt, new Date())}
      </p>
      {canCheckIn && (
        <form onSubmit={handleCheckIn} className="mt-2.5 flex items-center gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Check-in code"
            aria-label="Check-in code"
            autoCapitalize="characters"
            autoComplete="off"
            className="h-9 min-w-0 flex-1 rounded-full border border-border bg-card px-3.5 text-sm uppercase tracking-widest text-foreground placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-brand"
          />
          <button
            type="submit"
            disabled={isPending || code.trim() === ''}
            className={`${PILL} ${PILL_BRAND} h-9 disabled:opacity-60`}
          >
            {isPending ? 'Checking…' : 'Check in'}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
