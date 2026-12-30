'use client'

import { Pencil, Plus, Users } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'
import {
  deleteCampusActivity,
  saveCampusActivity,
} from '@/actions/profile/campus-activities.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { ERROR_BANNER, Panel } from '@/components/members/member-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import {
  activityProblem,
  activityRange,
  type CampusActivity,
  isLeadership,
  MONTH_NAMES,
  monthDate,
  monthParts,
} from '@/lib/utils/campus-activities'

const TILE =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground'
const ICON_BTN =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground'

/**
 * Campus involvement: organizations outside the chapter, with or without
 * a position, and the months. `editable` is the person's own profile;
 * the action only ever writes the caller's own entries.
 */
export function CampusCard({
  activities,
  editable,
  today,
}: {
  activities: CampusActivity[]
  editable: boolean
  /** YYYY-MM-DD in the viewer's zone */
  today: string
}) {
  const [editing, setEditing] = useState<CampusActivity | 'new' | null>(null)
  if (!editable && activities.length === 0) return null
  return (
    <Panel
      title="On campus"
      aside={
        editable && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className={`${PILL} ${PILL_QUIET}`}
          >
            <Plus size={15} aria-hidden="true" />
            Add
          </button>
        )
      }
    >
      {activities.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Add the clubs, teams and other organizations you are part of, and any position you hold in
          them. Your chapter can see this list.
        </p>
      ) : (
        <ul className="space-y-3.5">
          {activities.map((a) => (
            <li key={a.id} className="flex items-start gap-3">
              <span aria-hidden="true" className={TILE}>
                <Users size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-foreground">
                  {isLeadership(a) ? `${a.role}, ${a.organization}` : a.organization}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isLeadership(a) ? '' : 'Member · '}
                  {activityRange(a)}
                </p>
              </div>
              {editable && (
                <button
                  type="button"
                  onClick={() => setEditing(a)}
                  aria-label={`Edit ${a.organization}`}
                  className={ICON_BTN}
                >
                  <Pencil size={14} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <ActivityDialog
          activity={editing === 'new' ? null : editing}
          today={today}
          onClose={() => setEditing(null)}
        />
      )}
    </Panel>
  )
}

function ActivityDialog({
  activity,
  today,
  onClose,
}: {
  activity: CampusActivity | null
  today: string
  onClose: () => void
}) {
  const router = useRouter()
  const id = useId()
  const now = monthParts(today)
  const start = activity ? monthParts(activity.started_on) : now
  const end = activity?.ended_on ? monthParts(activity.ended_on) : now
  const [organization, setOrganization] = useState(activity?.organization ?? '')
  const [role, setRole] = useState(activity?.role ?? '')
  const [startMonth, setStartMonth] = useState(start.month)
  const [startYear, setStartYear] = useState(start.year)
  const [current, setCurrent] = useState(activity ? !activity.ended_on : true)
  const [endMonth, setEndMonth] = useState(end.month)
  const [endYear, setEndYear] = useState(end.year)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const years = Array.from({ length: 60 }, (_, i) => now.year - i)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const input = {
      organization: organization.trim(),
      role: role.trim() || null,
      started_on: monthDate(startYear, startMonth),
      ended_on: current ? null : monthDate(endYear, endMonth),
    }
    const problem = activityProblem(input, today)
    if (problem) return setError(problem)
    setError('')
    startTransition(async () => {
      const result = await saveCampusActivity({ ...input, id: activity?.id })
      if (!result.success) return setError(result.error ?? 'Could not save. Please try again.')
      router.refresh()
      onClose()
    })
  }

  function remove() {
    if (!activity) return
    startTransition(async () => {
      const result = await deleteCampusActivity({ id: activity.id })
      if (!result.success) return setError(result.error ?? 'Could not remove. Please try again.')
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      title={activity ? 'Edit this entry' : 'Add an organization'}
      description="A club, team, council or other group outside the chapter. Your chapter can see it."
      onClose={onClose}
      footer={
        <>
          {activity && (
            <button
              type="button"
              onClick={remove}
              disabled={isPending}
              className={`${PILL} ${PILL_QUIET} mr-auto text-destructive`}
            >
              Remove
            </button>
          )}
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form={`${id}-form`}
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND}`}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <form id={`${id}-form`} onSubmit={submit} className="space-y-4">
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
        <div>
          <label htmlFor={`${id}-org`} className={FIELD_LABEL}>
            Organization
          </label>
          <input
            id={`${id}-org`}
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            maxLength={120}
            placeholder="Chess Club"
            className={FIELD_INPUT}
          />
        </div>
        <div>
          <label htmlFor={`${id}-role`} className={FIELD_LABEL}>
            Position <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id={`${id}-role`}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            maxLength={120}
            placeholder="President"
            className={FIELD_INPUT}
          />
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            Leave empty if you are a member without a position. Held two positions? Add an entry for
            each.
          </p>
        </div>
        <MonthYear
          legend="From"
          month={startMonth}
          year={startYear}
          years={years}
          onMonth={setStartMonth}
          onYear={setStartYear}
        />
        <label className="flex items-center gap-2.5 text-sm text-foreground">
          <input
            type="checkbox"
            checked={current}
            onChange={(e) => setCurrent(e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          I am still involved
        </label>
        {!current && (
          <MonthYear
            legend="Until"
            month={endMonth}
            year={endYear}
            years={years}
            onMonth={setEndMonth}
            onYear={setEndYear}
          />
        )}
      </form>
    </FormDialog>
  )
}

function MonthYear({
  legend,
  month,
  year,
  years,
  onMonth,
  onYear,
}: {
  legend: string
  month: number
  year: number
  years: number[]
  onMonth: (m: number) => void
  onYear: (y: number) => void
}) {
  return (
    <fieldset>
      <legend className={FIELD_LABEL}>{legend}</legend>
      <div className="grid grid-cols-2 gap-2.5">
        <select
          aria-label={`${legend} month`}
          value={month}
          onChange={(e) => onMonth(Number(e.target.value))}
          className={FIELD_INPUT}
        >
          {MONTH_NAMES.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label={`${legend} year`}
          value={year}
          onChange={(e) => onYear(Number(e.target.value))}
          className={FIELD_INPUT}
        >
          {(years.includes(year) ? years : [year, ...years]).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  )
}
