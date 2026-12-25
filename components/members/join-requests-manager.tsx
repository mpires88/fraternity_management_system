'use client'

import { Check, Copy } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { decideJoinRequest, setJoinLink } from '@/actions/members/join-requests.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { JoinLink } from '@/dal/join-requests'
import {
  type JoinCandidate,
  type JoinRequest,
  MATCH_LABEL,
  matchStrength,
  rankJoinMatches,
} from '@/lib/utils/join-requests'
import { ERROR_BANNER } from './member-styles'

const CARD = 'rounded-2xl border border-border bg-card'
const STRENGTH_STYLE = {
  strong: 'bg-success/15 text-success',
  likely: 'bg-brand/10 text-brand',
  weak: 'bg-muted text-muted-foreground',
} as const

function CopyRow({ id, label, value }: { id: string; label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div>
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          className={`${FIELD_INPUT} font-mono text-xs`}
        />
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(value)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
          className={`${PILL} ${PILL_QUIET} shrink-0 gap-1.5`}
        >
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

/** The group's open link: on, off, or a new address. */
function LinkCard({ link }: { link: JoinLink | null }) {
  const router = useRouter()
  const [origin, setOrigin] = useState('')
  const [confirmNew, setConfirmNew] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  useEffect(() => setOrigin(window.location.origin), [])

  function change(action: 'on' | 'off' | 'new') {
    setError('')
    startTransition(async () => {
      const result = await setJoinLink({ action })
      if (!result.success) setError(result.error ?? 'The link could not be changed.')
      setConfirmNew(false)
      router.refresh()
    })
  }

  const on = link?.enabled === true
  return (
    <section className={`${CARD} p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="text-base font-semibold text-foreground">
            Open join link{' '}
            <span
              className={`ml-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ${on ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}
            >
              {on ? 'On' : 'Off'}
            </span>
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            One link you can post where alumni will see it. Anyone who opens it can send a request;
            nobody gets in until you link them to their profile here.
          </p>
        </div>
        <button
          type="button"
          disabled={isPending}
          onClick={() => change(on ? 'off' : 'on')}
          className={`${PILL} ${on ? PILL_QUIET : PILL_BRAND} h-9 disabled:opacity-60`}
        >
          {on ? 'Turn off' : 'Turn on'}
        </button>
      </div>
      {on && link && origin && (
        <div className="mt-4 space-y-3">
          <CopyRow id="join-link" label="The link" value={`${origin}/join/${link.token}`} />
          {confirmNew ? (
            <div className="rounded-xl bg-warning/10 px-4 py-3">
              <p className="text-[13px] text-foreground">
                A new address stops the old one working everywhere you posted it.
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => change('new')}
                  className={`${PILL} ${PILL_QUIET} h-9 disabled:opacity-60`}
                >
                  Make a new address
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmNew(false)}
                  className={`${PILL} ${PILL_QUIET} h-9`}
                >
                  Keep this one
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmNew(true)}
              className="text-[13px] font-semibold text-brand hover:underline"
            >
              Getting junk requests? Make a new address
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className={`${ERROR_BANNER} mt-3`}>
          {error}
        </p>
      )}
    </section>
  )
}

function Fact({ label, value }: { label: string; value: string | number | null }) {
  if (value === null || value === '') return null
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground break-words">{value}</dd>
    </div>
  )
}

function CandidateLine({ c }: { c: JoinCandidate }) {
  const facts = [
    c.member_number ? `#${c.member_number}` : null,
    c.expected_grad_year ? `Class of ${c.expected_grad_year}` : null,
    c.school_email,
    c.personal_email,
  ].filter(Boolean)
  return <span className="block text-[13px] text-muted-foreground">{facts.join(' · ')}</span>
}

function RequestCard({
  request,
  candidates,
  declineEmails,
  onLinked,
}: {
  request: JoinRequest
  candidates: JoinCandidate[]
  declineEmails: boolean
  onLinked: (name: string, email: string, claimPath: string, emailed: boolean) => void
}) {
  const router = useRouter()
  const matches = useMemo(() => rankJoinMatches(request, candidates), [request, candidates])
  const [search, setSearch] = useState('')
  const [confirmDecline, setConfirmDecline] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const found = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (q.length < 2) return []
    const shown = new Set(matches.map((m) => m.candidate.person_id))
    return candidates
      .filter(
        (c) =>
          !shown.has(c.person_id) &&
          [c.full_name, c.nickname, c.member_number, c.school_email, c.personal_email].some((v) =>
            v?.toLowerCase().includes(q)
          )
      )
      .slice(0, 5)
  }, [search, candidates, matches])

  function link(c: JoinCandidate) {
    setError('')
    startTransition(async () => {
      const result = await decideJoinRequest({
        action: 'link',
        requestId: request.id,
        personId: c.person_id,
      })
      if (!result.success || !result.data?.claimPath) {
        setError(result.error ?? 'The request could not be linked. Please try again.')
        return
      }
      onLinked(c.full_name, request.email, result.data.claimPath, result.data.emailed)
      router.refresh()
    })
  }

  function decline() {
    setError('')
    startTransition(async () => {
      const result = await decideJoinRequest({ action: 'decline', requestId: request.id })
      if (!result.success) {
        setError(result.error ?? 'The request could not be declined. Please try again.')
        return
      }
      router.refresh()
    })
  }

  const linkButton = (c: JoinCandidate) => (
    <button
      type="button"
      disabled={isPending}
      onClick={() => link(c)}
      className={`${PILL} ${PILL_BRAND} h-8 shrink-0 px-3 text-[13px] disabled:opacity-60`}
    >
      Link to this profile
    </button>
  )

  return (
    <article className={`${CARD} overflow-hidden`}>
      <div className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">{request.full_name}</h3>
          <span className="text-xs text-muted-foreground">
            Sent {new Date(request.created_at).toLocaleDateString([], { dateStyle: 'medium' })}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 md:grid-cols-3">
          <Fact label="Email now" value={request.email} />
          <Fact label="Name in school" value={request.name_in_school} />
          <Fact label="Graduation year" value={request.grad_year} />
          <Fact label="School email then" value={request.old_school_email} />
          <Fact label="Other email then" value={request.old_personal_email} />
          <Fact label="Phone" value={request.phone} />
          <Fact label="Member number" value={request.member_number} />
          <Fact label="Initiated" value={request.initiation_year} />
          <Fact label="Big brother" value={request.big_name} />
        </dl>
        {request.note && (
          <p className="mt-3 rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm text-foreground whitespace-pre-wrap">
            {request.note}
          </p>
        )}
      </div>

      <div className="border-t border-border bg-muted/30 p-5">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Profiles nobody has signed in to that could be theirs
        </h4>
        {matches.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing they entered matches a profile. Search the roster below, or decline.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {matches.map((m) => (
              <li
                key={m.candidate.person_id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 max-sm:flex-col max-sm:items-start"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-foreground">{m.candidate.full_name}</span>
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${STRENGTH_STYLE[matchStrength(m.score)]}`}
                  >
                    {MATCH_LABEL[matchStrength(m.score)]}
                  </span>
                  <CandidateLine c={m.candidate} />
                  <span className="mt-1 block text-[13px] text-foreground">
                    {m.reasons.join(' · ')}
                  </span>
                </div>
                {linkButton(m.candidate)}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3">
          <label htmlFor={`find-${request.id}`} className="sr-only">
            Find another profile
          </label>
          <input
            id={`find-${request.id}`}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find another profile by name, number or email"
            className={`${FIELD_INPUT} bg-card`}
          />
          {search.trim().length >= 2 && (
            <ul className="mt-2 space-y-2">
              {found.length === 0 && (
                <li className="text-[13px] text-muted-foreground">
                  No other profile without a sign-in matches that.
                </li>
              )}
              {found.map((c) => (
                <li
                  key={c.person_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 max-sm:flex-col max-sm:items-start"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-foreground">{c.full_name}</span>
                    <CandidateLine c={c} />
                  </div>
                  {linkButton(c)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {confirmDecline ? (
            <>
              <span className="text-[13px] text-foreground">
                {declineEmails
                  ? 'Decline? They get a short email that gives no reason, and can send another request.'
                  : 'Decline? They are not told, and can send another request.'}
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={decline}
                className={`${PILL} ${PILL_QUIET} h-8 px-3 text-[13px] text-destructive disabled:opacity-60`}
              >
                Decline request
              </button>
              <button
                type="button"
                onClick={() => setConfirmDecline(false)}
                className={`${PILL} ${PILL_QUIET} h-8 px-3 text-[13px]`}
              >
                Keep
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDecline(true)}
              className="text-[13px] font-semibold text-muted-foreground hover:text-destructive"
            >
              Not one of ours? Decline
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className={`${ERROR_BANNER} mt-3`}>
            {error}
          </p>
        )}
      </div>
    </article>
  )
}

/** The open link, the requests waiting, and what was decided before. */
export function JoinRequestsManager({
  link,
  requests,
  candidates,
  matchedNames,
  declineEmails = false,
}: {
  link: JoinLink | null
  requests: JoinRequest[]
  candidates: JoinCandidate[]
  /** person id → name, for requests already linked */
  matchedNames: Record<string, string>
  /** a declined request is sent the platform's short neutral note */
  declineEmails?: boolean
}) {
  const [linked, setLinked] = useState<{
    name: string
    email: string
    url: string
    emailed: boolean
  } | null>(null)
  const waiting = requests.filter((r) => r.status === 'pending')
  const decided = requests.filter((r) => r.status !== 'pending')

  return (
    <div className="space-y-6">
      <LinkCard link={link} />

      <section>
        <h2 className="mb-3 text-base font-semibold text-foreground">
          Waiting for you{' '}
          <span className="font-normal text-muted-foreground">{waiting.length}</span>
        </h2>
        {waiting.length === 0 ? (
          <div className={`${CARD} px-6 py-10 text-center`}>
            <p className="font-semibold text-foreground">No requests waiting</p>
            <p className="mt-1 text-sm text-muted-foreground">
              New ones show here as people use the link.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {waiting.map((r) => (
              <RequestCard
                key={r.id}
                request={r}
                candidates={candidates}
                declineEmails={declineEmails}
                onLinked={(name, email, claimPath, emailed) =>
                  setLinked({
                    name,
                    email,
                    url: `${window.location.origin}${claimPath}`,
                    emailed,
                  })
                }
              />
            ))}
          </div>
        )}
      </section>

      {decided.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-foreground">Decided</h2>
          <ul className={`${CARD} divide-y divide-border`}>
            {decided.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
              >
                <span className="min-w-0">
                  <span className="font-medium text-foreground">{r.full_name}</span>
                  <span className="block text-[13px] text-muted-foreground">{r.email}</span>
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {r.status === 'linked'
                    ? `Linked to ${(r.matched_person_id && matchedNames[r.matched_person_id]) || 'a profile'}`
                    : 'Declined'}
                  {r.decided_at
                    ? ` · ${new Date(r.decided_at).toLocaleDateString([], { dateStyle: 'medium' })}`
                    : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {linked && (
        <FormDialog
          title={`Linked to ${linked.name}`}
          description={
            linked.emailed
              ? `We emailed this link to ${linked.email}: they choose a password and land on that profile. It works for 30 days, and only once.`
              : `Nothing was emailed. Send this link to ${linked.email} yourself: they choose a password and land on that profile. It works for 30 days, and only once.`
          }
          onClose={() => setLinked(null)}
          footer={
            <button
              type="button"
              onClick={() => setLinked(null)}
              className={`${PILL} ${PILL_BRAND}`}
            >
              Done
            </button>
          }
        >
          <CopyRow id="linked-invite" label="Their invite link" value={linked.url} />
          <p className="text-[13px] text-muted-foreground">
            Lost it? Make another from the Members page: they show there as “Invited, has not signed
            in”.
          </p>
        </FormDialog>
      )}
    </div>
  )
}
