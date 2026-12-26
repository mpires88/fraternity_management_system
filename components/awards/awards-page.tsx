'use client'

import { ArrowLeft, Award as AwardIcon, Plus, Settings2, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'
import {
  archiveAwardType,
  giveAward,
  removeAward,
  saveAwardType,
  setAwardOffices,
} from '@/actions/awards.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { ERROR_BANNER, TAG } from '@/components/members/member-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import {
  type Award,
  type AwardOffice,
  type AwardSource,
  type AwardType,
  activeAwardTypes,
  awardProblem,
  awardsByYear,
} from '@/lib/utils/awards'

type Person = { id: string; full_name: string }
type Open = 'give' | 'names' | 'offices' | null

/** The group's awards by year, with the tools for those who may give them. */
export function AwardsPage({
  base,
  groupName,
  awards,
  types,
  people,
  offices,
  canGive,
  isAdmin,
  thisYear,
}: {
  base: string
  groupName: string
  awards: Award[]
  types: AwardType[]
  people: Person[]
  offices: AwardOffice[]
  canGive: boolean
  isAdmin: boolean
  thisYear: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState<Open>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const years = awardsByYear(awards)
  const usable = activeAwardTypes(types)

  function remove(a: Award) {
    const who = a.person_name ?? groupName
    if (!window.confirm(`Remove “${a.name}” (${a.year}) from ${who}?`)) return
    setError('')
    startTransition(async () => {
      const result = await removeAward({ id: a.id })
      if (!result.success) return setError(result.error ?? 'Could not remove the award.')
      router.refresh()
    })
  }

  return (
    <div>
      <Link
        href={`${base}/members`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Members
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">
            Awards
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Awards given to members and to {groupName}, by year.{' '}
            <Link href={`${base}/history`} className="font-medium text-brand hover:underline">
              See the full history
            </Link>
          </p>
        </div>
        {canGive && (
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setOpen('offices')}
                className={`${PILL} ${PILL_QUIET} gap-1.5`}
              >
                <Settings2 size={14} aria-hidden="true" />
                Who can give awards
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen('names')}
              className={`${PILL} ${PILL_QUIET}`}
            >
              Award names
            </button>
            <button
              type="button"
              onClick={() => setOpen('give')}
              className={`${PILL} ${PILL_BRAND} gap-1.5`}
            >
              <Plus size={15} aria-hidden="true" />
              Give an award
            </button>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className={`${ERROR_BANNER} mb-4`}>
          {error}
        </p>
      )}

      {years.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-[15px] font-semibold text-foreground">No awards recorded yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {canGive
              ? 'Start with the award names your group uses, then record who received each one. Past years can be added too.'
              : 'Awards appear here once an officer records them.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {years.map(({ year, awards: list }) => (
            <section key={year} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-3 text-[15px] font-semibold text-foreground tabular-nums">
                {year}
              </h2>
              <ul className="divide-y divide-border">
                {list.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
                    >
                      <AwardIcon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-foreground">
                        {a.name}
                        {a.source === 'national' && <span className={TAG}>National</span>}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {a.person_id ? (
                          <Link
                            href={`${base}/members/${a.person_id}`}
                            className="hover:text-foreground hover:underline"
                          >
                            {a.person_name}
                          </Link>
                        ) : (
                          groupName
                        )}
                      </p>
                      {a.note && <p className="mt-1 text-[13px] text-muted-foreground">{a.note}</p>}
                    </div>
                    {canGive && (
                      <button
                        type="button"
                        onClick={() => remove(a)}
                        disabled={isPending}
                        aria-label={`Remove ${a.name} from ${a.person_name ?? groupName}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {open === 'give' && (
        <GiveDialog
          groupName={groupName}
          types={usable}
          people={people}
          thisYear={thisYear}
          onNames={() => setOpen('names')}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'names' && <NamesDialog types={types} onClose={() => setOpen(null)} />}
      {open === 'offices' && <OfficesDialog offices={offices} onClose={() => setOpen(null)} />}
    </div>
  )
}

function GiveDialog({
  groupName,
  types,
  people,
  thisYear,
  onNames,
  onClose,
}: {
  groupName: string
  types: AwardType[]
  people: Person[]
  thisYear: number
  onNames: () => void
  onClose: () => void
}) {
  const router = useRouter()
  const id = useId()
  const [typeId, setTypeId] = useState(types[0]?.id ?? '')
  const [recipient, setRecipient] = useState('')
  const [year, setYear] = useState(String(thisYear))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const input = {
      award_type_id: typeId,
      person_id: recipient === 'group' ? null : recipient,
      year: Number(year),
      note: note.trim() || null,
    }
    if (!recipient) return setError('Choose who received it.')
    const problem = awardProblem(input, thisYear)
    if (problem) return setError(problem)
    setError('')
    startTransition(async () => {
      const result = await giveAward(input)
      if (!result.success) return setError(result.error ?? 'Could not record the award.')
      router.refresh()
      onClose()
    })
  }

  if (types.length === 0) {
    return (
      <FormDialog
        title="Give an award"
        description="Your group has no award names yet. Add the first one, then come back here."
        onClose={onClose}
        footer={
          <>
            <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
              Cancel
            </button>
            <button type="button" onClick={onNames} className={`${PILL} ${PILL_BRAND}`}>
              Add award names
            </button>
          </>
        }
      >
        {null}
      </FormDialog>
    )
  }

  return (
    <FormDialog
      title="Give an award"
      description="Everyone in the group can see it, and it shows on the member's profile."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form={`${id}-form`}
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND}`}
          >
            {isPending ? 'Saving…' : 'Give award'}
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
          <label htmlFor={`${id}-type`} className={FIELD_LABEL}>
            Award
          </label>
          <select
            id={`${id}-type`}
            value={typeId}
            onChange={(e) => setTypeId(e.target.value)}
            className={FIELD_INPUT}
          >
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.source === 'national' ? ' (national)' : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onNames}
            className="mt-1.5 text-[13px] font-medium text-brand hover:underline"
          >
            Not on the list? Add an award name
          </button>
        </div>
        <div>
          <label htmlFor={`${id}-who`} className={FIELD_LABEL}>
            Given to
          </label>
          <select
            id={`${id}-who`}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className={FIELD_INPUT}
          >
            <option value="">Choose…</option>
            <option value="group">{groupName} (the group itself)</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-year`} className={FIELD_LABEL}>
            Year
          </label>
          <input
            id={`${id}-year`}
            type="number"
            inputMode="numeric"
            min={1850}
            max={thisYear + 1}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className={`${FIELD_INPUT} max-w-[9rem]`}
          />
        </div>
        <div>
          <label htmlFor={`${id}-note`} className={FIELD_LABEL}>
            Note <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id={`${id}-note`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="What it was for"
            className={FIELD_INPUT}
          />
        </div>
      </form>
    </FormDialog>
  )
}

function NamesDialog({ types, onClose }: { types: AwardType[]; onClose: () => void }) {
  const router = useRouter()
  const id = useId()
  const [name, setName] = useState('')
  const [source, setSource] = useState<AwardSource>('chapter')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function run(work: () => Promise<{ success: boolean; error?: string }>, after?: () => void) {
    setError('')
    startTransition(async () => {
      const result = await work()
      if (!result.success) return setError(result.error ?? 'Could not save.')
      after?.()
      router.refresh()
    })
  }

  function add(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Enter the name of the award.')
    run(
      () => saveAwardType({ name: name.trim(), source, description: null }),
      () => setName('')
    )
  }

  return (
    <FormDialog
      wide
      title="Award names"
      description="The awards your group gives or receives. A retired name stays on the awards already given."
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className={`${PILL} ${PILL_BRAND}`}>
          Done
        </button>
      }
    >
      {error && (
        <p role="alert" className={ERROR_BANNER}>
          {error}
        </p>
      )}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2.5">
        <div className="min-w-[12rem] flex-1">
          <label htmlFor={`${id}-name`} className={FIELD_LABEL}>
            New award name
          </label>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder="Brother of the Year"
            className={FIELD_INPUT}
          />
        </div>
        <div>
          <label htmlFor={`${id}-source`} className={FIELD_LABEL}>
            Given by
          </label>
          <select
            id={`${id}-source`}
            value={source}
            onChange={(e) => setSource(e.target.value as AwardSource)}
            className={FIELD_INPUT}
          >
            <option value="chapter">This group</option>
            <option value="national">National</option>
          </select>
        </div>
        <button type="submit" disabled={isPending} className={`${PILL} ${PILL_BRAND}`}>
          Add
        </button>
      </form>
      {types.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {types.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-3.5 py-2.5">
              <p
                className={`min-w-0 flex-1 break-words text-sm ${t.archived ? 'text-muted-foreground line-through' : 'text-foreground'}`}
              >
                {t.name}
              </p>
              {t.source === 'national' && <span className={TAG}>National</span>}
              <button
                type="button"
                disabled={isPending}
                onClick={() => run(() => archiveAwardType({ id: t.id, archived: !t.archived }))}
                className="shrink-0 rounded-full px-2.5 py-1 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {t.archived ? 'Use again' : 'Retire'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </FormDialog>
  )
}

function OfficesDialog({ offices, onClose }: { offices: AwardOffice[]; onClose: () => void }) {
  const router = useRouter()
  const [chosen, setChosen] = useState(
    () => new Set(offices.filter((o) => o.can_give_awards).map((o) => o.id))
  )
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function toggle(officeId: string) {
    setChosen((old) => {
      const next = new Set(old)
      if (next.has(officeId)) next.delete(officeId)
      else next.add(officeId)
      return next
    })
  }

  function save() {
    setError('')
    startTransition(async () => {
      const result = await setAwardOffices({ positionIds: [...chosen] })
      if (!result.success) return setError(result.error ?? 'Could not save.')
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      title="Who can give awards"
      description="Admins and the presiding officer always can. Tick any other office whose holder should be able to; it follows the office from term to term."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND}`}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      {error && (
        <p role="alert" className={ERROR_BANNER}>
          {error}
        </p>
      )}
      {offices.length === 0 ? (
        <p className="text-sm text-muted-foreground">This group has no offices yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {offices.map((o) => (
            <li key={o.id}>
              <label className="flex items-center gap-3 px-3.5 py-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={o.presiding || chosen.has(o.id)}
                  disabled={o.presiding || isPending}
                  onChange={() => toggle(o.id)}
                  className="h-4 w-4 accent-brand"
                />
                <span className="min-w-0 flex-1 break-words">{o.title}</span>
                {o.presiding && <span className={TAG}>Always</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
    </FormDialog>
  )
}
