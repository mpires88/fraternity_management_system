'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { updateRecruitmentCalendarHours } from '@/actions/recruitment.action'
import type { RecruitmentCalendarHours } from '@/dal/recruitment'
import { hourLabel } from '@/lib/utils/calendar-layout'

/** Visible-hours picker for the day/week views (applies to the whole chapter). */
export function CalendarHoursSettings({
  calendarHours,
  onClose,
}: {
  calendarHours: RecruitmentCalendarHours
  onClose: () => void
}) {
  const router = useRouter()
  const [savingHours, setSavingHours] = useState(false)
  const [formHours, setFormHours] = useState(calendarHours)
  const invalidHours = formHours.end_hour <= formHours.start_hour

  async function saveHours() {
    if (invalidHours) return
    setSavingHours(true)
    const res = await updateRecruitmentCalendarHours({
      start_hour: formHours.start_hour,
      end_hour: formHours.end_hour,
    })
    setSavingHours(false)
    if (res.success) {
      onClose()
      router.refresh()
    }
  }

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor="cal-start"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Day starts
          </label>
          <select
            id="cal-start"
            value={formHours.start_hour}
            onChange={(e) => setFormHours((h) => ({ ...h, start_hour: Number(e.target.value) }))}
            className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
          >
            {Array.from({ length: 24 }, (_, h) => h).map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cal-end" className="mb-1 block text-xs font-medium text-muted-foreground">
            Day ends
          </label>
          <select
            id="cal-end"
            value={formHours.end_hour}
            onChange={(e) => setFormHours((h) => ({ ...h, end_hour: Number(e.target.value) }))}
            className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
          >
            {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={saveHours}
          disabled={savingHours || invalidHours}
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {savingHours ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted transition-colors"
        >
          Cancel
        </button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Sets the visible hours on the Day and Week views for everyone in this chapter.
        {invalidHours && <span className="ml-1 text-destructive">End must be after start.</span>}
      </p>
    </div>
  )
}
