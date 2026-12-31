'use client'

import { C_INPUT, C_LABEL, C_SUB } from '@/components/chores/chore-bits'
import { type ChoreSchedule, choreDays, DAY_SHORT, daysText } from '@/lib/utils/chores'

/** Seven toggles, Sunday to Saturday. */
export function DayPicker({
  label,
  value,
  onChange,
}: {
  label: string
  value: number[]
  onChange: (days: number[]) => void
}) {
  return (
    <fieldset>
      <legend className={C_LABEL}>{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {DAY_SHORT.map((name, day) => {
          const on = value.includes(day)
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              onClick={() =>
                onChange(
                  on ? value.filter((d) => d !== day) : [...value, day].sort((a, b) => a - b)
                )
              }
              className={`min-w-[46px] rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                on
                  ? 'bg-foreground text-background'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {name}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

type Mode = 'hand' | 'days' | 'pickup'
const CLOSE_CHOICES: [string, string][] = [
  ['', 'The usual (a week late, or when the window closes)'],
  ['0', 'At the deadline'],
  ['7', '7 hours after'],
  ['12', '12 hours after'],
  ['24', '1 day after'],
  ['48', '2 days after'],
]

/** When a chore repeats and who it goes round. */
export function ScheduleFields({
  value,
  onChange,
  members,
  barred,
  pickupDays,
}: {
  value: ChoreSchedule
  onChange: (next: ChoreSchedule) => void
  members: { id: string; name: string }[]
  /** the person saving, when they may not put themselves on the list */
  barred: string | null
  pickupDays: number[]
}) {
  const mode: Mode = value.follows_pickup
    ? 'pickup'
    : value.repeat_days.length > 0
      ? 'days'
      : 'hand'
  const set = (patch: Partial<ChoreSchedule>) => onChange({ ...value, ...patch })
  const windowed = value.window_start != null
  const known = new Set(members.map((m) => m.id))
  const picked = value.rotation.filter((id) => known.has(id))
  const closeChoices = CLOSE_CHOICES.some(([v]) => v === String(value.close_hours ?? ''))
    ? CLOSE_CHOICES
    : [
        ...CLOSE_CHOICES,
        [String(value.close_hours), `${value.close_hours} hours after`] as [string, string],
      ]

  function setMode(next: Mode) {
    if (next === 'hand') set({ follows_pickup: false, repeat_days: [] })
    if (next === 'pickup') set({ follows_pickup: true, repeat_days: [] })
    if (next === 'days')
      set({
        follows_pickup: false,
        repeat_days: value.repeat_days.length ? value.repeat_days : [0],
      })
  }

  function toggle(id: string) {
    // the list keeps the members' order, so the rotation reads top to bottom
    const next = new Set(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
    set({ rotation: members.filter((m) => next.has(m.id)).map((m) => m.id) })
  }

  return (
    <div className="space-y-4 rounded-xl border border-border p-4">
      <fieldset>
        <legend className={C_LABEL}>How often</legend>
        <div className="space-y-1.5">
          {(
            [
              ['hand', 'I will give out each turn by hand'],
              ['days', 'On set days every week'],
              ['pickup', 'The night before each trash pickup'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="radio"
                name="chore-how-often"
                checked={mode === key}
                onChange={() => setMode(key)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {mode === 'days' && (
        <DayPicker
          label="Due on"
          value={value.repeat_days}
          onChange={(days) => set({ repeat_days: days })}
        />
      )}
      {mode === 'pickup' && (
        <p className="rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-foreground">
          {pickupDays.length === 0
            ? 'No pickup days are set yet. Add them under Rules and this chore will follow them.'
            : `Falls on ${daysText(choreDays(value, pickupDays))}, the day before your ${daysText(pickupDays)} pickups. Change the pickup days under Rules.`}
        </p>
      )}

      {mode !== 'hand' && (
        <>
          <fieldset>
            <legend className={C_LABEL}>When can it be done</legend>
            <div className="space-y-1.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="radio"
                  name="chore-window"
                  checked={!windowed}
                  onChange={() => set({ window_start: null })}
                />
                Any time before the deadline
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="radio"
                  name="chore-window"
                  checked={windowed}
                  onChange={() => set({ window_start: value.window_start ?? '18:00' })}
                />
                Only between two times
              </label>
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            {windowed && (
              <div>
                <label htmlFor="sched-opens" className={C_LABEL}>
                  Opens at
                </label>
                <input
                  id="sched-opens"
                  type="time"
                  className={C_INPUT}
                  value={(value.window_start ?? '18:00').slice(0, 5)}
                  onChange={(e) => set({ window_start: e.target.value || '18:00' })}
                />
              </div>
            )}
            <div>
              <label htmlFor="sched-due" className={C_LABEL}>
                {windowed ? 'Closes at' : 'Due by'}
              </label>
              <input
                id="sched-due"
                type="time"
                className={C_INPUT}
                value={value.due_time.slice(0, 5)}
                onChange={(e) => set({ due_time: e.target.value || '21:00' })}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sched-close" className={C_LABEL}>
                Closes for good
              </label>
              <select
                id="sched-close"
                className={C_INPUT}
                value={String(value.close_hours ?? '')}
                onChange={(e) =>
                  set({ close_hours: e.target.value === '' ? null : Number(e.target.value) })
                }
              >
                {closeChoices.map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className={C_SUB}>
            Times are chapter time.
            {windowed && value.due_time.slice(0, 5) <= (value.window_start ?? '').slice(0, 5)
              ? ' This window runs past midnight into the next day.'
              : ''}
          </p>

          <fieldset>
            <legend className={C_LABEL}>Who does it</legend>
            <div className="mb-1.5 flex gap-3 text-[13px] font-semibold text-brand">
              <button
                type="button"
                className="hover:underline"
                onClick={() =>
                  set({ rotation: members.filter((m) => m.id !== barred).map((m) => m.id) })
                }
              >
                Everyone
              </button>
              <button
                type="button"
                className="hover:underline"
                onClick={() => set({ rotation: [] })}
              >
                Nobody
              </button>
            </div>
            <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-border p-2.5">
              {members.map((m) =>
                m.id === barred ? (
                  <label
                    key={m.id}
                    className="flex items-center gap-2.5 text-sm text-muted-foreground"
                  >
                    <input type="checkbox" checked={false} disabled readOnly />
                    {m.name} (you: another house manager can add you)
                  </label>
                ) : (
                  <label key={m.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={picked.includes(m.id)}
                      onChange={() => toggle(m.id)}
                    />
                    {m.name}
                  </label>
                )
              )}
            </div>
          </fieldset>
          <fieldset>
            <legend className={C_LABEL}>Each time</legend>
            <div className="space-y-1.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="radio"
                  name="chore-rotate"
                  checked={value.rotate}
                  onChange={() => set({ rotate: true })}
                />
                <span className="flex items-center gap-2">
                  The next
                  <select
                    aria-label="People each turn"
                    className="rounded-lg border border-border bg-background px-2 py-1 text-sm"
                    value={value.people_per_turn}
                    onChange={(e) => set({ people_per_turn: Number(e.target.value), rotate: true })}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  on the list, in turn
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="radio"
                  name="chore-rotate"
                  checked={!value.rotate}
                  onChange={() => set({ rotate: false })}
                />
                Everyone ticked, every time
              </label>
            </div>
          </fieldset>
          <p className={C_SUB}>
            The app fills in turns two weeks ahead and keeps going, so nobody gets this chore twice
            before everyone ticked has had it once. Saving a change replaces the turns it had filled
            in that nobody has started.
          </p>
        </>
      )}
    </div>
  )
}
