'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { updateRecruitmentCalendarHours } from '@/actions/recruitment.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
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
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor="cal-start"
            className="mb-1.5 block text-[13px] font-semibold text-foreground"
          >
            Day starts
          </label>
          <select
            id="cal-start"
            value={formHours.start_hour}
            onChange={(e) => setFormHours((h) => ({ ...h, start_hour: Number(e.target.value) }))}
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {Array.from({ length: 24 }, (_, h) => h).map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="cal-end"
            className="mb-1.5 block text-[13px] font-semibold text-foreground"
          >
            Day ends
          </label>
          <select
            id="cal-end"
            value={formHours.end_hour}
            onChange={(e) => setFormHours((h) => ({ ...h, end_hour: Number(e.target.value) }))}
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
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
          className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
        >
          {savingHours ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
          Cancel
        </button>
      </div>
      <p className="mt-2.5 text-[13px] text-muted-foreground">
        Sets the hours shown in the Day and Week views for everyone in this group.
        {invalidHours && <span className="ml-1 text-destructive">End must be after start.</span>}
      </p>
    </div>
  )
}
