'use client'

import { ArrowRight, Check, Scale, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  decideRequirementChange,
  voteRequirementChange,
  withdrawRequirementChange,
} from '@/actions/requirements/change-proposal.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { ChangeProposalRow } from '@/dal/requirement-proposals'
import { useOrg } from '@/lib/context/org-context'
import { formatInZone } from '@/lib/utils/dates'
import {
  describeChanges,
  type ProposalVote,
  proposalActions,
  proposalBefore,
  proposalStatusLabel,
  tallyLabel,
  tallyVotes,
  type ViewerRole,
  VOTE_RULE_LABELS,
} from '@/lib/utils/requirement-proposals'

const TAG =
  'inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground'
const VOTES: { value: ProposalVote; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'abstain', label: 'Abstain' },
]

/**
 * Changes waiting for approval (Phase 20.5b), and those decided in the last
 * two weeks. Shown to the people who can see them: admins, whoever runs the
 * requirement, the presiding officer and voting members of the executive
 * board. Works on phones: deciding and voting are not set-up work.
 */
export function ChangeProposals({
  proposals,
  viewer,
  voterIds,
  hasPresidingOfficer,
}: {
  proposals: ChangeProposalRow[]
  viewer: ViewerRole
  /** People with a vote on the executive board right now. */
  voterIds: string[]
  hasPresidingOfficer: boolean
}) {
  const open = proposals.filter((p) => p.status === 'pending')
  const decided = proposals.filter((p) => p.status !== 'pending')
  if (proposals.length === 0) return null

  return (
    <section
      aria-label="Changes waiting for approval"
      className="mb-6 rounded-2xl border border-border bg-card"
    >
      <div className="flex items-center gap-2.5 px-4 pt-4 md:px-5 md:pt-5">
        <Scale size={17} className="shrink-0 text-brand" aria-hidden="true" />
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {open.length > 0
            ? `${open.length} change${open.length !== 1 ? 's' : ''} waiting for approval`
            : 'Recent decisions'}
        </h2>
      </div>
      <p className="mt-0.5 px-4 text-sm text-muted-foreground md:px-5">
        Making a published requirement harder, or adding one after the others went out, needs
        approval. Members are told only when a change is approved.
      </p>
      <ul className="mt-2 divide-y divide-border">
        {open.map((p) => (
          <ProposalItem
            key={p.id}
            proposal={p}
            viewer={viewer}
            voterIds={voterIds}
            hasPresidingOfficer={hasPresidingOfficer}
          />
        ))}
      </ul>
      {decided.length > 0 && (
        <>
          {open.length > 0 && (
            <p className="border-t border-border px-4 pt-3.5 text-[13px] font-semibold text-foreground md:px-5">
              Decided in the last two weeks
            </p>
          )}
          <ul className="divide-y divide-border">
            {decided.map((p) => (
              <ProposalItem
                key={p.id}
                proposal={p}
                viewer={viewer}
                voterIds={voterIds}
                hasPresidingOfficer={hasPresidingOfficer}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function ProposalItem({
  proposal: p,
  viewer,
  voterIds,
  hasPresidingOfficer,
}: {
  proposal: ChangeProposalRow
  viewer: ViewerRole
  voterIds: string[]
  hasPresidingOfficer: boolean
}) {
  const router = useRouter()
  const { chapterTimeZone } = useOrg()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [declining, setDeclining] = useState(false)
  const [note, setNote] = useState('')

  const can = proposalActions(p, viewer)
  const isOpen = p.status === 'pending'
  const tally = tallyVotes(voterIds, p.votes)
  const myVote = p.votes.find((v) => v.person_id === viewer.personId)?.vote ?? null
  const date = (iso: string) =>
    formatInZone(iso, chapterTimeZone, { month: 'short', day: 'numeric', year: 'numeric' })
  const lines =
    p.kind === 'change'
      ? describeChanges(proposalBefore(p, p.requirement), p.changes, {
          date,
          quotaUnit: p.requirement.quota_unit,
        })
      : []
  // A change decided before the old values were kept: the requirement has
  // moved on, so there is no honest "from" to show.
  const fromKnown = isOpen || p.previous !== null
  // Nobody can decide: say so, rather than leave it waiting silently.
  const stuck =
    isOpen &&
    ((p.approver === 'presiding_officer' || p.tied) && !hasPresidingOfficer
      ? 'Nobody holds the presiding office right now, so nobody can decide this. Set the office up in Settings, Positions, and enter who holds it at the new term rollover.'
      : p.approver === 'exec_board' && !p.tied && voterIds.length === 0
        ? 'The executive board has no voting members, so this cannot be voted on. Add them under Subgroups.'
        : null)

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      setDeclining(false)
      router.refresh()
    })
  }

  return (
    <li className={`px-4 py-4 md:px-5 ${isOpen ? '' : 'opacity-80'}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <p className="min-w-0 text-sm font-semibold text-foreground">
          {p.kind === 'publish' ? 'Add: ' : ''}
          {p.requirement.title}
        </p>
        <span
          className={`${TAG} ${p.status === 'approved' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : ''}`}
        >
          {proposalStatusLabel(p)}
        </span>
      </div>

      {p.kind === 'publish' ? (
        <p className="mt-1 text-sm text-foreground">
          A new requirement for this term
          {p.requirement.due_at ? `, due ${date(p.requirement.due_at)}` : ''}.
        </p>
      ) : (
        <ul className="mt-1 space-y-0.5">
          {lines.map((line) => (
            <li
              key={line.label}
              className="flex flex-wrap items-center gap-x-1.5 text-sm text-foreground"
            >
              <span className="text-muted-foreground">{line.label}:</span>
              {fromKnown && (
                <>
                  <span className="text-muted-foreground line-through">{line.from}</span>
                  <ArrowRight size={13} className="text-muted-foreground" aria-label="becomes" />
                </>
              )}
              <span className="font-semibold">{line.to}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-1.5 text-[13px] text-muted-foreground">
        “{p.reason}” · {p.proposer_name}, {date(p.created_at)}
      </p>
      {!isOpen && p.decided_at && (
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {p.decided_by_name ? `${p.decided_by_name}, ` : ''}
          {date(p.decided_at)}
          {p.decision_note ? ` · “${p.decision_note}”` : ''}
        </p>
      )}
      {p.approver === 'exec_board' && (isOpen || tally.yes + tally.no + tally.abstain > 0) && (
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {tallyLabel(tally)}
          {isOpen ? ` · Passes with: ${VOTE_RULE_LABELS[p.vote_rule].toLowerCase()}` : ''}
        </p>
      )}
      {stuck && <p className="mt-1.5 text-[13px] font-semibold text-destructive">{stuck}</p>}

      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {(can.vote || can.decide || can.withdraw) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {can.vote && !p.tied && (
            <fieldset disabled={isPending} className="flex min-w-0 flex-wrap items-center gap-2">
              <legend className="sr-only">Your vote on {p.requirement.title}</legend>
              {VOTES.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  aria-pressed={myVote === v.value}
                  onClick={() =>
                    run(() => voteRequirementChange({ proposalId: p.id, vote: v.value }))
                  }
                  className={`${PILL} px-4 py-2 disabled:opacity-50 ${myVote === v.value ? PILL_BRAND : PILL_QUIET}`}
                >
                  {v.label}
                </button>
              ))}
              <span className="text-[13px] text-muted-foreground">
                {myVote ? 'You can change your vote until it is decided.' : 'Your vote'}
              </span>
            </fieldset>
          )}
          {can.decide && !declining && (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  run(() => decideRequirementChange({ proposalId: p.id, approve: true }))
                }
                className={`${PILL} ${PILL_BRAND} gap-1.5 px-4 py-2 disabled:opacity-50`}
              >
                <Check size={14} /> Approve
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => setDeclining(true)}
                className={`${PILL} ${PILL_QUIET} gap-1.5 px-4 py-2 disabled:opacity-50`}
              >
                <X size={14} /> Turn down
              </button>
            </>
          )}
          {can.withdraw && !declining && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => withdrawRequirementChange({ proposalId: p.id }))}
              className={`${PILL} ${PILL_QUIET} ml-auto px-4 py-2 disabled:opacity-50`}
            >
              Withdraw
            </button>
          )}
        </div>
      )}

      {declining && (
        <div className="mt-3 space-y-2">
          <label
            htmlFor={`decline-${p.id}`}
            className="block text-[13px] font-semibold text-foreground"
          >
            Why is it turned down? (optional)
          </label>
          <textarea
            id={`decline-${p.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={500}
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                run(() =>
                  decideRequirementChange({
                    proposalId: p.id,
                    approve: false,
                    note: note.trim() || null,
                  })
                )
              }
              className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
            >
              Turn it down
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => setDeclining(false)}
              className={`${PILL} ${PILL_QUIET} px-4 py-2`}
            >
              Back
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
