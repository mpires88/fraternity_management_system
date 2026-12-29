'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  addChoreTurn,
  checkChore,
  excuseChore,
  markChoreMissed,
  removeChoreTurn,
  saveChore,
  saveChoreSettings,
  sendChoreBack,
} from '@/actions/chores.action'
import {
  C_CARD,
  C_ERROR,
  C_H2,
  C_INPUT,
  C_LABEL,
  C_PRIMARY,
  C_QUIET,
  C_SUB,
  dueText,
  TurnPill,
  when,
} from '@/components/chores/chore-bits'
import { FormDialog } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import {
  type Chore,
  type ChoreSettings,
  type ChoreTurn,
  type Consequence,
  checklistFromText,
  dollarsToCents,
  formatDollars,
  formatPoints,
  pointsToTenths,
  rewardAllowed,
  sortForManager,
  type TallyRow,
  tallyLine,
  turnView,
} from '@/lib/utils/chores'
import { isoToZonedDateTime, zonedDateTimeToIso } from '@/lib/utils/dates'

type Result = { success: boolean; error?: string }
type Filter = 'all' | 'check' | 'overdue'
type Dialog =
  | { kind: 'chore'; chore: Chore | null }
  | { kind: 'turn' }
  | { kind: 'sendBack'; turn: ChoreTurn }
  | { kind: 'excuse'; turn: ChoreTurn }
  | null

/** The house manager's side: every turn, the chore list, the rules and the term tally. */
export function ManageChores({
  turns,
  chores,
  settings,
  tally,
  members,
}: {
  turns: ChoreTurn[]
  chores: Chore[]
  settings: ChoreSettings
  tally: TallyRow[]
  members: { id: string; name: string }[]
}) {
  const router = useRouter()
  const { chapterTimeZone: zone } = useOrg()
  const [filter, setFilter] = useState<Filter>('all')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const now = new Date()

  const sorted = sortForManager(turns, now)
  const toCheck = sorted.filter((t) => turnView(t, now) === 'waiting')
  const overdue = sorted.filter((t) => turnView(t, now) === 'overdue')
  const shown = filter === 'check' ? toCheck : filter === 'overdue' ? overdue : sorted
  const active = chores.filter((c) => c.is_active)

  function run(action: () => Promise<Result>) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not go through. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <section aria-labelledby="house-chores" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="house-chores" className={C_H2}>
            The house
          </h2>
          <p className={C_SUB}>Only house managers see who has and has not done a chore.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={C_QUIET}
            onClick={() => setDialog({ kind: 'chore', chore: null })}
          >
            New chore
          </button>
          <button
            type="button"
            className={C_PRIMARY}
            disabled={active.length === 0}
            onClick={() => setDialog({ kind: 'turn' })}
          >
            Give out a turn
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className={C_ERROR}>
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `All (${sorted.length})`],
            ['check', `To check (${toCheck.length})`],
            ['overdue', `Overdue (${overdue.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
              filter === key
                ? 'bg-foreground text-background'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className={`${C_CARD} px-5 py-8 text-center`}>
          <p className="text-sm text-muted-foreground">
            {active.length === 0
              ? 'Start by adding a chore, then give out turns.'
              : filter === 'all'
                ? 'No turns have been given out.'
                : 'Nothing here.'}
          </p>
        </div>
      ) : (
        <ul className={`${C_CARD} divide-y divide-border`}>
          {shown.map((t) => {
            const view = turnView(t, now)
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="text-sm font-semibold text-foreground">
                    {t.chore_name} · {t.person_name}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {view === 'sent_back' && t.fix_by
                      ? `Sent back · fix by ${when(t.fix_by, zone)}`
                      : dueText(t, zone)}
                    {view === 'waiting' && t.done_at && ` · marked done ${when(t.done_at, zone)}`}
                    {view === 'missed' &&
                      (t.missed_by_hand ? ' · marked by hand' : ' · by the app')}
                  </p>
                  {view === 'waiting' && t.done_note && (
                    <p className="mt-0.5 text-[13px] text-foreground">Note: “{t.done_note}”</p>
                  )}
                  {view === 'excused' && (
                    <p className="mt-0.5 text-[13px] text-foreground">
                      Excused: “{t.excuse_reason}”
                    </p>
                  )}
                </div>
                <TurnPill view={view} />
                <div className="flex flex-wrap gap-1.5">
                  {view === 'waiting' && (
                    <>
                      <button
                        type="button"
                        className={C_PRIMARY}
                        disabled={isPending}
                        onClick={() => run(() => checkChore({ turn_id: t.id }))}
                      >
                        Check off
                      </button>
                      <button
                        type="button"
                        className={C_QUIET}
                        disabled={isPending}
                        onClick={() => setDialog({ kind: 'sendBack', turn: t })}
                      >
                        Send back
                      </button>
                    </>
                  )}
                  {view === 'overdue' && (
                    <button
                      type="button"
                      className={C_QUIET}
                      disabled={isPending}
                      onClick={() => run(() => markChoreMissed({ turn_id: t.id }))}
                    >
                      Mark missed
                    </button>
                  )}
                  {view === 'missed' && (
                    <button
                      type="button"
                      className={C_QUIET}
                      disabled={isPending}
                      onClick={() => setDialog({ kind: 'excuse', turn: t })}
                    >
                      Excuse
                    </button>
                  )}
                  {view === 'excused' && (
                    <button
                      type="button"
                      className={C_QUIET}
                      disabled={isPending}
                      onClick={() => run(() => excuseChore({ turn_id: t.id, reason: null }))}
                    >
                      Take back
                    </button>
                  )}
                  {(view === 'todo' || view === 'locked' || view === 'overdue') && (
                    <button
                      type="button"
                      className={C_QUIET}
                      disabled={isPending}
                      onClick={() => run(() => removeChoreTurn({ turn_id: t.id }))}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className={`${C_CARD} p-5`}>
          <p className="text-[13px] font-semibold text-foreground">Chore list</p>
          {chores.length === 0 ? (
            <p className={`${C_SUB} mt-2`}>No chores yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {chores.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">
                      {c.name}
                      {!c.is_active && <span className="text-muted-foreground"> · retired</span>}
                    </p>
                    <p className="text-[13px] text-muted-foreground">
                      {c.needs_check ? 'Checked by a house manager' : 'Counts when marked'}
                      {amountsText(c, settings.consequence)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-[13px] font-semibold text-brand hover:underline"
                    onClick={() => setDialog({ kind: 'chore', chore: c })}
                  >
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <RulesCard settings={settings} />
      </div>

      <div className={`${C_CARD} p-5`}>
        <p className="text-[13px] font-semibold text-foreground">Term tally</p>
        {tally.length === 0 ? (
          <p className={`${C_SUB} mt-2`}>Nothing to count yet this term.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[13px] text-muted-foreground">
                  <th className="py-1.5 pr-3 font-medium">Member</th>
                  <th className="py-1.5 pr-3 font-medium">Done</th>
                  <th className="py-1.5 pr-3 font-medium">Missed</th>
                  <th className="py-1.5 pr-3 font-medium">Excused</th>
                  {settings.consequence !== 'none' && <th className="py-1.5 font-medium">Tally</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tally.map((row) => (
                  <tr key={row.person_id}>
                    <td className="py-2 pr-3 text-foreground">{row.full_name}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.done}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.missed}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.excused}</td>
                    {settings.consequence !== 'none' && (
                      <td className="py-2 font-semibold tabular-nums">
                        {tallyLine(row, settings.consequence)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {dialog?.kind === 'chore' && (
        <ChoreDialog
          chore={dialog.chore}
          consequence={settings.consequence}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'turn' && (
        <TurnDialog chores={active} members={members} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'sendBack' && (
        <ReasonDialog
          title={`Send back ${dialog.turn.chore_name}`}
          description={`${dialog.turn.person_name} gets extra time to fix it. It is not a miss.`}
          label="What needs fixing"
          withDeadline
          submit="Send back"
          onClose={() => setDialog(null)}
          onSubmit={(reason, fixBy) =>
            sendChoreBack({ turn_id: dialog.turn.id, reason, fix_by: fixBy ?? '' })
          }
        />
      )}
      {dialog?.kind === 'excuse' && (
        <ReasonDialog
          title={`Excuse ${dialog.turn.person_name}`}
          description="The penalty comes off the term tally. The reason is kept."
          label="Reason"
          submit="Excuse the miss"
          onClose={() => setDialog(null)}
          onSubmit={(reason) => excuseChore({ turn_id: dialog.turn.id, reason })}
        />
      )}
    </section>
  )
}

function amountsText(c: Chore, consequence: Consequence): string {
  if (consequence === 'fines' && c.penalty_cents > 0)
    return ` · ${formatDollars(c.penalty_cents)} if missed`
  if (consequence === 'points' && c.penalty_tenths > 0)
    return ` · ${formatPoints(c.penalty_tenths)} if missed`
  return ''
}

const FOOT_CANCEL =
  'inline-flex h-10 items-center rounded-full px-4 text-[13px] font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50'
const FOOT_GO =
  'inline-flex h-10 items-center rounded-full bg-brand px-5 text-[13px] font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50'

function useSubmit(onClose: () => void) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  function submit(action: () => Promise<Result>) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That was not saved. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }
  return { error, setError, isPending, submit }
}

function RulesCard({ settings }: { settings: ChoreSettings }) {
  const router = useRouter()
  const [consequence, setConsequence] = useState(settings.consequence)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const changed = consequence !== settings.consequence

  function save() {
    setError('')
    startTransition(async () => {
      const result = await saveChoreSettings({ ...settings, consequence })
      if (!result.success) {
        setError(result.error ?? 'The rules were not saved. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className={`${C_CARD} p-5`}>
      <p className="text-[13px] font-semibold text-foreground">Rules</p>
      <fieldset className="mt-2">
        <legend className={C_SUB}>What a missed chore costs in this house</legend>
        <div className="mt-2 space-y-1.5">
          {(
            [
              ['none', 'Nothing', 'Misses are counted, with no fine or points.'],
              ['fines', 'A fine', 'Added up over the term and put on the bill at the end.'],
              ['points', 'Points', 'Added up over the term and taken off room lottery points.'],
            ] as const
          ).map(([value, label, help]) => (
            <label key={value} className="flex cursor-pointer items-start gap-2.5 text-sm">
              <input
                type="radio"
                name="consequence"
                className="mt-1"
                checked={consequence === value}
                onChange={() => setConsequence(value)}
              />
              <span>
                <span className="font-medium text-foreground">{label}</span>
                <span className="block text-[13px] text-muted-foreground">{help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <div role="alert" className={`${C_ERROR} mt-3`}>
          {error}
        </div>
      )}
      <button
        type="button"
        className={`${C_PRIMARY} mt-4`}
        disabled={!changed || isPending}
        onClick={save}
      >
        {isPending ? 'Saving…' : 'Save rules'}
      </button>
    </div>
  )
}

function ChoreDialog({
  chore,
  consequence,
  onClose,
}: {
  chore: Chore | null
  consequence: Consequence
  onClose: () => void
}) {
  const { error, setError, isPending, submit } = useSubmit(onClose)
  const [name, setName] = useState(chore?.name ?? '')
  const [checklist, setChecklist] = useState((chore?.checklist ?? []).join('\n'))
  const [needsCheck, setNeedsCheck] = useState(chore?.needs_check ?? true)
  const [active, setActive] = useState(chore?.is_active ?? true)
  const money = consequence === 'fines'
  const points = consequence === 'points'
  const [penalty, setPenalty] = useState(
    money
      ? chore?.penalty_cents
        ? String(chore.penalty_cents / 100)
        : ''
      : chore?.penalty_tenths
        ? String(chore.penalty_tenths / 10)
        : ''
  )

  function save() {
    if (!name.trim()) return setError('Name the chore.')
    const amount = money ? dollarsToCents(penalty) : points ? pointsToTenths(penalty) : 0
    if (amount == null)
      return setError(
        money
          ? 'The fine should be an amount, such as 10.'
          : 'Points go to one decimal, such as 1 or 0.5.'
      )
    // The pick-up reward is kept as it was unless it would no longer be below the penalty.
    const keep = (penaltyNow: number, reward: number) =>
      rewardAllowed(penaltyNow, reward) ? reward : 0
    const cents = money ? amount : (chore?.penalty_cents ?? 0)
    const tenths = points ? amount : (chore?.penalty_tenths ?? 0)
    submit(() =>
      saveChore({
        id: chore?.id ?? null,
        name,
        checklist: checklistFromText(checklist),
        requires_photo: chore?.requires_photo ?? false,
        needs_check: needsCheck,
        penalty_cents: cents,
        reward_cents: keep(cents, chore?.reward_cents ?? 0),
        penalty_tenths: tenths,
        reward_tenths: keep(tenths, chore?.reward_tenths ?? 0),
        is_active: active,
      })
    )
  }

  return (
    <FormDialog
      title={chore ? 'Edit chore' : 'New chore'}
      description="Changes apply to turns given out from now on. Turns already given out keep their rules."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className={FOOT_CANCEL} onClick={onClose} disabled={isPending}>
            Cancel
          </button>
          <button type="button" className={FOOT_GO} onClick={save} disabled={isPending}>
            {isPending ? 'Saving…' : 'Save chore'}
          </button>
        </>
      }
    >
      <div>
        <label htmlFor="chore-name" className={C_LABEL}>
          Name
        </label>
        <input
          id="chore-name"
          className={C_INPUT}
          maxLength={80}
          placeholder="Kitchen cleanup"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="chore-checklist" className={C_LABEL}>
          What done looks like
        </label>
        <textarea
          id="chore-checklist"
          className={`${C_INPUT} min-h-[96px]`}
          placeholder={'One line each\nCounters and stove wiped down\nFloor swept'}
          value={checklist}
          onChange={(e) => setChecklist(e.target.value)}
        />
      </div>
      <fieldset>
        <legend className={C_LABEL}>It counts as done</legend>
        <div className="space-y-1.5">
          {(
            [
              [true, 'After a house manager checks'],
              [false, 'When the person marks it'],
            ] as const
          ).map(([value, label]) => (
            <label key={label} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="radio"
                name="needs-check"
                checked={needsCheck === value}
                onChange={() => setNeedsCheck(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {(money || points) && (
        <div>
          <label htmlFor="chore-penalty" className={C_LABEL}>
            {money ? 'Fine for a miss ($)' : 'Points lost for a miss'}
          </label>
          <input
            id="chore-penalty"
            className={C_INPUT}
            inputMode="decimal"
            placeholder={money ? '10' : '1'}
            value={penalty}
            onChange={(e) => setPenalty(e.target.value)}
          />
        </div>
      )}
      <p className={C_SUB}>A photo taken in the app can be required once photos are added.</p>
      {chore && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} />
          Retire this chore (no new turns)
        </label>
      )}
      {error && (
        <div role="alert" className={C_ERROR}>
          {error}
        </div>
      )}
    </FormDialog>
  )
}

function TurnDialog({
  chores,
  members,
  onClose,
}: {
  chores: Chore[]
  members: { id: string; name: string }[]
  onClose: () => void
}) {
  const { chapterTimeZone: zone } = useOrg()
  const { error, setError, isPending, submit } = useSubmit(onClose)
  const [choreId, setChoreId] = useState(chores[0]?.id ?? '')
  const [people, setPeople] = useState<string[]>([])
  const [windowed, setWindowed] = useState(false)
  const tomorrow = isoToZonedDateTime(new Date(Date.now() + 24 * 3600_000).toISOString(), zone)
  const [opens, setOpens] = useState(`${tomorrow.slice(0, 10)}T18:00`)
  const [due, setDue] = useState(`${tomorrow.slice(0, 10)}T21:00`)
  const [closes, setCloses] = useState('')

  function toggle(id: string) {
    setPeople((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  function save() {
    if (!choreId) return setError('Choose a chore.')
    if (people.length === 0) return setError('Choose who does it.')
    if (!due) return setError('Set the deadline.')
    let dueIso: string
    let opensIso: string | null = null
    let closesIso: string | null = null
    try {
      dueIso = zonedDateTimeToIso(due, zone)
      if (windowed) opensIso = zonedDateTimeToIso(opens, zone)
      if (closes) closesIso = zonedDateTimeToIso(closes, zone)
    } catch {
      return setError('One of the times is not filled in.')
    }
    if (opensIso && opensIso >= dueIso) return setError('The window has to open before it closes.')
    if (closesIso && closesIso < dueIso)
      return setError('The final closing time cannot be before the deadline.')
    submit(() =>
      addChoreTurn({
        chore_id: choreId,
        person_ids: people,
        opens_at: opensIso,
        due_at: dueIso,
        closes_at: closesIso,
      })
    )
  }

  return (
    <FormDialog
      title="Give out a turn"
      description="Pick more than one person for a shared turn. Each marks their own part done."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className={FOOT_CANCEL} onClick={onClose} disabled={isPending}>
            Cancel
          </button>
          <button type="button" className={FOOT_GO} onClick={save} disabled={isPending}>
            {isPending ? 'Saving…' : 'Give out'}
          </button>
        </>
      }
    >
      <div>
        <label htmlFor="turn-chore" className={C_LABEL}>
          Chore
        </label>
        <select
          id="turn-chore"
          className={C_INPUT}
          value={choreId}
          onChange={(e) => setChoreId(e.target.value)}
        >
          {chores.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className={C_LABEL}>Who does it</legend>
        <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-border p-2.5">
          {members.map((m) => (
            <label key={m.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={people.includes(m.id)}
                onChange={() => toggle(m.id)}
              />
              {m.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={C_LABEL}>When can it be done</legend>
        <div className="space-y-1.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input
              type="radio"
              name="window"
              checked={!windowed}
              onChange={() => setWindowed(false)}
            />
            Any time before the deadline
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input
              type="radio"
              name="window"
              checked={windowed}
              onChange={() => setWindowed(true)}
            />
            Only between two times
          </label>
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        {windowed && (
          <div>
            <label htmlFor="turn-opens" className={C_LABEL}>
              Opens
            </label>
            <input
              id="turn-opens"
              type="datetime-local"
              className={C_INPUT}
              value={opens}
              onChange={(e) => setOpens(e.target.value)}
            />
          </div>
        )}
        <div>
          <label htmlFor="turn-due" className={C_LABEL}>
            {windowed ? 'Closes (a miss after this)' : 'Deadline'}
          </label>
          <input
            id="turn-due"
            type="datetime-local"
            className={C_INPUT}
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        </div>
        {!windowed && (
          <div>
            <label htmlFor="turn-closes" className={C_LABEL}>
              Closes for good (optional)
            </label>
            <input
              id="turn-closes"
              type="datetime-local"
              className={C_INPUT}
              value={closes}
              onChange={(e) => setCloses(e.target.value)}
            />
          </div>
        )}
      </div>
      <p className={C_SUB}>
        {windowed
          ? 'When the window closes with nothing done, the app records a miss.'
          : 'After the deadline it shows as overdue and can still be done late, until you mark it missed or it closes for good. Left empty, it closes for good a week after the deadline.'}{' '}
        Times are chapter time.
      </p>
      {error && (
        <div role="alert" className={C_ERROR}>
          {error}
        </div>
      )}
    </FormDialog>
  )
}

function ReasonDialog({
  title,
  description,
  label,
  submit: submitLabel,
  withDeadline = false,
  onClose,
  onSubmit,
}: {
  title: string
  description: string
  label: string
  submit: string
  withDeadline?: boolean
  onClose: () => void
  onSubmit: (reason: string, fixBy: string | null) => Promise<Result>
}) {
  const { chapterTimeZone: zone } = useOrg()
  const { error, setError, isPending, submit } = useSubmit(onClose)
  const [reason, setReason] = useState('')
  const [fixBy, setFixBy] = useState(
    isoToZonedDateTime(new Date(Date.now() + 24 * 3600_000).toISOString(), zone)
  )

  function save() {
    if (!reason.trim()) return setError(withDeadline ? 'Say what needs fixing.' : 'Give a reason.')
    let iso: string | null = null
    if (withDeadline) {
      try {
        iso = zonedDateTimeToIso(fixBy, zone)
      } catch {
        return setError('Set the new deadline.')
      }
      if (new Date(iso).getTime() <= Date.now())
        return setError('The new deadline has to be in the future.')
    }
    submit(() => onSubmit(reason.trim(), iso))
  }

  return (
    <FormDialog
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={FOOT_CANCEL} onClick={onClose} disabled={isPending}>
            Cancel
          </button>
          <button type="button" className={FOOT_GO} onClick={save} disabled={isPending}>
            {isPending ? 'Saving…' : submitLabel}
          </button>
        </>
      }
    >
      <div>
        <label htmlFor="reason" className={C_LABEL}>
          {label}
        </label>
        <textarea
          id="reason"
          className={`${C_INPUT} min-h-[80px]`}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      {withDeadline && (
        <div>
          <label htmlFor="fix-by" className={C_LABEL}>
            Give them until
          </label>
          <input
            id="fix-by"
            type="datetime-local"
            className={C_INPUT}
            value={fixBy}
            onChange={(e) => setFixBy(e.target.value)}
          />
        </div>
      )}
      {error && (
        <div role="alert" className={C_ERROR}>
          {error}
        </div>
      )}
    </FormDialog>
  )
}
