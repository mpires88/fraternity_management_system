'use client'

import { Bug, Lightbulb, MessageCircleWarning } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateFeedback } from '@/actions/feedback.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { EmptyCard, PA_PANEL, PA_PILL } from '@/components/platform-admin/pa-ui'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import {
  FEEDBACK_KINDS,
  FEEDBACK_STATUSES,
  type FeedbackFilter,
  type FeedbackItem,
  type FeedbackStatus,
  feedbackOrgs,
  feedbackSource,
  filterFeedback,
  kindLabel,
  statusCounts,
  statusLabel,
} from '@/lib/utils/feedback'

const KIND_ICON = { idea: Lightbulb, friction: MessageCircleWarning, bug: Bug } as const

const STATUS_TONE: Record<FeedbackStatus, string> = {
  new: 'bg-brand/10 text-brand',
  planned: 'bg-warning/15 text-warning',
  in_progress: 'bg-warning/15 text-warning',
  done: 'bg-success/15 text-success',
  wont_do: 'bg-muted text-muted-foreground',
}

const SELECT = `${FIELD_INPUT} h-10 py-0 pr-8 w-auto`

function when(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** The platform admin's list of everything users have sent, with tracking. */
export function FeedbackManager({ items }: { items: FeedbackItem[] }) {
  const [filter, setFilter] = useState<FeedbackFilter>({ status: 'open', kind: 'all', org: 'all' })
  const [openId, setOpenId] = useState<string | null>(null)
  const counts = statusCounts(items)
  const orgs = feedbackOrgs(items)
  const shown = filterFeedback(items, filter)
  const open = items.find((i) => i.id === openId) ?? null

  const tabs: { value: FeedbackFilter['status']; label: string }[] = [
    { value: 'open', label: 'Open' },
    ...FEEDBACK_STATUSES,
    { value: 'all', label: 'All' },
  ]

  if (items.length === 0) {
    return (
      <EmptyCard title="No feedback yet">
        Members send it from the Feedback panel on the right edge of every page.
      </EmptyCard>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={filter.status === t.value}
            onClick={() => setFilter({ ...filter, status: t.value })}
            className={`${PILL} h-9 px-3.5 text-[13px] ${filter.status === t.value ? PILL_BRAND : PILL_QUIET}`}
          >
            {t.label}
            <span className="ml-1.5 tabular-nums opacity-70">{counts[t.value]}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label>
          <span className={FIELD_LABEL}>Kind</span>
          <select
            value={filter.kind}
            onChange={(e) =>
              setFilter({ ...filter, kind: e.target.value as FeedbackFilter['kind'] })
            }
            className={SELECT}
          >
            <option value="all">Every kind</option>
            {FEEDBACK_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={FIELD_LABEL}>Chapter</span>
          <select
            value={filter.org}
            onChange={(e) => setFilter({ ...filter, org: e.target.value })}
            className={SELECT}
          >
            <option value="all">Every chapter</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
            <option value="none">Outside a chapter</option>
          </select>
        </label>
      </div>

      {shown.length === 0 ? (
        <EmptyCard title="Nothing matches">Try another status, kind or chapter.</EmptyCard>
      ) : (
        <ul className={`${PA_PANEL} divide-y divide-border overflow-hidden`}>
          {shown.map((i) => {
            const Icon = KIND_ICON[i.kind] ?? Lightbulb
            return (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(i.id)}
                  className="flex w-full items-start gap-3.5 px-5 py-4 text-left transition-colors hover:bg-accent/50"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm text-foreground">{i.message}</span>
                    <span className="mt-1 block text-[13px] text-muted-foreground">
                      {kindLabel(i.kind)} · {i.sender_name ?? 'Unknown'} · {feedbackSource(i)} ·{' '}
                      {when(i.created_at)}
                    </span>
                    {i.admin_notes && (
                      <span className="mt-1 line-clamp-1 block text-[13px] text-muted-foreground italic">
                        Note: {i.admin_notes}
                      </span>
                    )}
                  </span>
                  <span className={`${PA_PILL} ${STATUS_TONE[i.status]}`}>
                    {statusLabel(i.status)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {open && <FeedbackDetail key={open.id} item={open} onClose={() => setOpenId(null)} />}
    </div>
  )
}

function FeedbackDetail({ item, onClose }: { item: FeedbackItem; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [status, setStatus] = useState<FeedbackStatus>(item.status)
  const [notes, setNotes] = useState(item.admin_notes ?? '')
  const [error, setError] = useState('')
  const changed = status !== item.status || notes.trim() !== (item.admin_notes ?? '')

  function save() {
    setError('')
    startTransition(async () => {
      const result = await updateFeedback({ id: item.id, status, notes })
      if (!result.success) {
        setError(result.error ?? 'That did not save. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      wide
      title={kindLabel(item.kind)}
      description={`${item.sender_name ?? 'Unknown'} · ${feedbackSource(item)} · ${when(item.created_at)}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Close
          </button>
          <button
            type="button"
            disabled={isPending || !changed}
            onClick={save}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <p className="rounded-xl bg-muted/60 px-4 py-3 text-sm whitespace-pre-line text-foreground">
        {item.message}
      </p>
      <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
        <dt className="text-muted-foreground">Sent from</dt>
        <dd className="break-all text-foreground">
          {item.page_path ? (
            <a
              href={item.page_path}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-brand hover:underline"
            >
              {item.page_path}
            </a>
          ) : (
            'Not recorded'
          )}
        </dd>
        <dt className="text-muted-foreground">Their roles</dt>
        <dd className="text-foreground">
          {item.roles.length > 0 ? item.roles.join(', ') : 'None'}
        </dd>
        {item.user_agent && (
          <>
            <dt className="text-muted-foreground">Browser</dt>
            <dd className="break-words text-muted-foreground">{item.user_agent}</dd>
          </>
        )}
        {item.status_changed_at && (
          <>
            <dt className="text-muted-foreground">Status set</dt>
            <dd className="text-foreground">{when(item.status_changed_at)}</dd>
          </>
        )}
      </dl>
      <label className="block">
        <span className={FIELD_LABEL}>Status</span>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as FeedbackStatus)}
          className={FIELD_INPUT}
        >
          {FEEDBACK_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={FIELD_LABEL}>Your notes</span>
        <textarea
          value={notes}
          rows={4}
          maxLength={4000}
          placeholder="Only platform admins see these."
          onChange={(e) => setNotes(e.target.value)}
          className={`${FIELD_INPUT} h-auto`}
        />
      </label>
      {error && (
        <p role="alert" className="text-[13px] text-destructive">
          {error}
        </p>
      )}
    </FormDialog>
  )
}
