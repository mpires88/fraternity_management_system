'use client'

import { Plus, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'
import { addPastOfficer, removePastOfficer } from '@/actions/history.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { ERROR_BANNER } from '@/components/members/member-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { HistoryOptions } from '@/dal/chapter-history'

type Person = { id: string; full_name: string }
const OTHER = 'other'

/** The button and window for entering officers of semesters that are over. */
export function AddPastOfficersButton({
  options,
  people,
  thisYear,
}: {
  options: HistoryOptions
  people: Person[]
  thisYear: number
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_BRAND} gap-1.5`}
      >
        <Plus size={15} aria-hidden="true" />
        Add past officers
      </button>
      {open && (
        <AddDialog
          options={options}
          people={people}
          thisYear={thisYear}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

function AddDialog({
  options,
  people,
  thisYear,
  onClose,
}: {
  options: HistoryOptions
  people: Person[]
  thisYear: number
  onClose: () => void
}) {
  const router = useRouter()
  const id = useId()
  const [term, setTerm] = useState(options.terms[0]?.id ?? OTHER)
  const [definition, setDefinition] = useState(options.definitions[0]?.id ?? '')
  const [year, setYear] = useState(String(thisYear - 1))
  const [office, setOffice] = useState('')
  const [person, setPerson] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function add(e: React.FormEvent) {
    e.preventDefault()
    if (!office) return setError('Choose the office.')
    if (!person) return setError('Choose who held it.')
    const other = term === OTHER
    if (other && (!definition || !/^\d{4}$/.test(year))) return setError('Choose the semester.')
    setError('')
    startTransition(async () => {
      const result = await addPastOfficer({
        term_id: other ? null : term,
        definition_id: other ? definition : null,
        year: other ? Number(year) : null,
        position_id: office,
        person_id: person,
      })
      if (!result.success) return setError(result.error ?? 'Could not add. Please try again.')
      const termName = other
        ? `${options.definitions.find((d) => d.id === definition)?.name ?? ''} ${year}`
        : (options.terms.find((t) => t.id === term)?.name ?? '')
      setAdded((list) => [
        `${people.find((p) => p.id === person)?.full_name}, ${options.offices.find((o) => o.id === office)?.title}, ${termName}`,
        ...list,
      ])
      // keep the semester, clear the rest: the next entry is usually the same term
      setPerson('')
      setOffice('')
      router.refresh()
    })
  }

  return (
    <FormDialog
      wide
      title="Add past officers"
      description="For semesters that are over. An entry here is a record only: it gives nobody an officer's access today. This term's officers are changed in Settings."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Done
          </button>
          <button
            type="submit"
            form={`${id}-form`}
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND}`}
          >
            {isPending ? 'Adding…' : 'Add officer'}
          </button>
        </>
      }
    >
      <form id={`${id}-form`} onSubmit={add} className="space-y-4">
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
        <div>
          <label htmlFor={`${id}-term`} className={FIELD_LABEL}>
            Semester
          </label>
          <select
            id={`${id}-term`}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            className={FIELD_INPUT}
          >
            {options.terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value={OTHER}>An earlier semester…</option>
          </select>
        </div>
        {term === OTHER && (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor={`${id}-def`} className={FIELD_LABEL}>
                Term
              </label>
              <select
                id={`${id}-def`}
                value={definition}
                onChange={(e) => setDefinition(e.target.value)}
                className={FIELD_INPUT}
              >
                {options.definitions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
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
                max={thisYear}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className={FIELD_INPUT}
              />
            </div>
          </div>
        )}
        <div>
          <label htmlFor={`${id}-office`} className={FIELD_LABEL}>
            Office
          </label>
          <select
            id={`${id}-office`}
            value={office}
            onChange={(e) => {
              setOffice(e.target.value)
              setError('')
            }}
            className={FIELD_INPUT}
          >
            <option value="">Choose…</option>
            {options.offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-person`} className={FIELD_LABEL}>
            Held by
          </label>
          <select
            id={`${id}-person`}
            value={person}
            onChange={(e) => {
              setPerson(e.target.value)
              setError('')
            }}
            className={FIELD_INPUT}
          >
            <option value="">Choose…</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            Anyone on the roster, alumni included. Someone missing needs a profile first.
          </p>
        </div>
      </form>
      {added.length > 0 && (
        <div role="status" className="rounded-xl bg-muted px-3.5 py-3">
          <p className="text-[13px] font-semibold text-foreground">Added</p>
          <ul className="mt-1 space-y-0.5 text-[13px] text-muted-foreground">
            {added.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </FormDialog>
  )
}

/** A small "remove" beside a past entry, for someone who may edit the history. */
export function RemovePastOfficerButton({
  assignmentId,
  label,
}: {
  assignmentId: string
  /** "Marcus Hale as Treasurer, Spring 2026" */
  label: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function remove() {
    if (!window.confirm(`Remove ${label} from the history?`)) return
    startTransition(async () => {
      const result = await removePastOfficer({ assignment_id: assignmentId })
      if (!result.success) window.alert(result.error ?? 'Could not remove.')
      else router.refresh()
    })
  }
  return (
    <button
      type="button"
      onClick={remove}
      disabled={isPending}
      aria-label={`Remove ${label}`}
      className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full align-middle text-muted-foreground hover:bg-accent hover:text-foreground print:hidden"
    >
      <X size={12} aria-hidden="true" />
    </button>
  )
}
