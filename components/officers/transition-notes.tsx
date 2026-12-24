'use client'

import { ArrowLeft, Eye } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'
import { saveTransitionNote } from '@/actions/transition-notes.action'
import { PILL, PILL_BRAND } from '@/components/home/pill-styles'
import { ERROR_BANNER, TAG } from '@/components/members/member-styles'
import { FIELD_INPUT } from '@/components/ui/form-dialog'
import { formatDay } from '@/lib/utils/dates'
import {
  type OfficeNotes,
  TRANSITION_NOTE_MAX,
  type TransitionNote,
} from '@/lib/utils/transition-notes'

/** Each office the viewer can read: the note they are writing, then the history. */
export function TransitionNotes({ base, offices }: { base: string; offices: OfficeNotes[] }) {
  return (
    <div>
      <Link
        href={`${base}/officers`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Officers
      </Link>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">
        Transition notes
      </h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        What each officer leaves for the next: how the job works, what is in progress, who to call.
        One note per term, kept for everyone who holds the office later.
      </p>
      {offices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-[15px] font-semibold text-foreground">Nothing here for you yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Transition notes are for the people who hold an office. When you hold one, its notes
            from earlier terms appear here, and you can write your own.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {offices.map((o) => (
            <section key={o.position_id} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-[17px] font-semibold text-foreground">{o.title}</h2>
              {o.writable_term_id && <NoteEditor office={o} />}
              <History office={o} />
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function NoteEditor({ office }: { office: OfficeNotes }) {
  const router = useRouter()
  const id = useId()
  const saved = office.draft?.body ?? ''
  const [body, setBody] = useState(saved)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function save() {
    if (!office.writable_term_id) return
    const termId = office.writable_term_id
    setMessage(null)
    startTransition(async () => {
      const result = await saveTransitionNote({
        position_id: office.position_id,
        term_id: termId,
        body,
      })
      if (!result.success) {
        return setMessage({ ok: false, text: result.error ?? 'Could not save. Please try again.' })
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  return (
    <div className="mt-4">
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">
        Your note for {office.writable_term_name}
      </label>
      <p className="mt-2 flex items-start gap-2 rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-foreground">
        <Eye size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground" />
        <span>
          Everyone who holds this office after you will be able to read this, and so can the admins.
          You can keep changing it until the handover period ends; after that it is locked.
        </span>
      </p>
      <textarea
        id={id}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={TRANSITION_NOTE_MAX}
        rows={10}
        placeholder="How the job works week to week. What is in progress. Accounts, contacts and deadlines the next officer needs. What you would do differently."
        className={`${FIELD_INPUT} mt-3 leading-relaxed`}
      />
      {message && !message.ok && (
        <p role="alert" className={`${ERROR_BANNER} mt-3`}>
          {message.text}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={isPending || !body.trim() || body === saved}
          className={`${PILL} ${PILL_BRAND}`}
        >
          {isPending ? 'Saving…' : 'Save note'}
        </button>
        <p role="status" className="text-[13px] text-muted-foreground">
          {message?.ok
            ? 'Saved'
            : office.draft
              ? `Last saved ${formatDay(office.draft.updated_at.slice(0, 10))}${office.draft.updated_by_name ? ` by ${office.draft.updated_by_name}` : ''}`
              : 'Not started yet'}
        </p>
      </div>
    </div>
  )
}

function History({ office }: { office: OfficeNotes }) {
  if (office.history.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        {office.writable_term_id
          ? 'No notes from earlier terms.'
          : 'No one has left a note for this office yet.'}
      </p>
    )
  }
  return (
    <div className="mt-5">
      {office.writable_term_id && (
        <h3 className="mb-2 text-sm font-semibold text-foreground">From earlier terms</h3>
      )}
      <ul className="divide-y divide-border rounded-xl border border-border">
        {office.history.map((n, i) => (
          <PastNote key={n.id} note={n} open={i === 0 && !office.writable_term_id} />
        ))}
      </ul>
    </div>
  )
}

function PastNote({ note, open }: { note: TransitionNote; open: boolean }) {
  return (
    <li>
      <details open={open} className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-3 text-sm font-medium text-foreground hover:bg-accent/50">
          <span className="flex-1">{note.term_name}</span>
          {note.updated_by_name && (
            <span className="text-[13px] font-normal text-muted-foreground">
              {note.updated_by_name}
            </span>
          )}
          <span className={TAG}>
            <span className="group-open:hidden">Read</span>
            <span className="hidden group-open:inline">Hide</span>
          </span>
        </summary>
        <p className="whitespace-pre-wrap break-words border-t border-border px-3.5 py-3 text-sm leading-relaxed text-foreground">
          {note.body}
        </p>
      </details>
    </li>
  )
}
