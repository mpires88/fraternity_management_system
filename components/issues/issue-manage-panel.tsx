'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { assignIssue, deleteIssue, escalateIssue, updateIssueStatus } from '@/actions/issues.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { IssueWithDetails } from '@/dal/issues'
import { type Member, SMALL_INPUT } from './issue-labels'

const SECTION = 'px-4 py-4 md:px-5'
const SECTION_TITLE = 'text-[13px] font-semibold text-foreground'
const SECTION_HELP = 'text-[13px] text-muted-foreground mt-0.5 mb-2.5'

/** Manager controls for an active issue: status, assignee, escalation, close, delete. */
export function IssueManagePanel({
  issue,
  members,
  hasOversight,
  acting,
  act,
}: {
  issue: IssueWithDetails
  members: Member[]
  hasOversight: boolean
  acting: boolean
  act: (fn: () => Promise<{ success: boolean; error?: string }>) => void
}) {
  const [resolutionNote, setResolutionNote] = useState('')
  const [assignTo, setAssignTo] = useState(issue.assigned_to ?? '')
  const canEscalate = hasOversight && !issue.escalated_to_group_id
  const note = resolutionNote.trim()

  return (
    <div className="border-t border-border divide-y divide-border bg-muted/30 rounded-b-2xl">
      {issue.status !== 'in_progress' && (
        <div className={SECTION}>
          <div className={SECTION_TITLE}>Where it stands</div>
          <p className={SECTION_HELP}>Let the person who reported it know it is being looked at.</p>
          <div className="flex flex-wrap gap-2">
            {issue.status === 'open' && (
              <button
                type="button"
                disabled={acting}
                onClick={() =>
                  act(() => updateIssueStatus({ id: issue.id, status: 'acknowledged' }))
                }
                className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
              >
                Mark as seen
              </button>
            )}
            <button
              type="button"
              disabled={acting}
              onClick={() => act(() => updateIssueStatus({ id: issue.id, status: 'in_progress' }))}
              className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
            >
              Start working on it
            </button>
          </div>
        </div>
      )}

      <div className={SECTION}>
        <label htmlFor={`assign-${issue.id}`} className={SECTION_TITLE}>
          Who is handling it
        </label>
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          <select
            id={`assign-${issue.id}`}
            value={assignTo}
            onChange={(e) => setAssignTo(e.target.value)}
            className={`${SMALL_INPUT} min-w-0 flex-1 sm:max-w-xs`}
          >
            <option value="">Nobody yet</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={acting || assignTo === (issue.assigned_to ?? '')}
            onClick={() => act(() => assignIssue({ id: issue.id, assigned_to: assignTo || null }))}
            className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
          >
            Save
          </button>
        </div>
      </div>

      {canEscalate && (
        <div className={SECTION}>
          <div className={SECTION_TITLE}>Pass it up</div>
          <p className={SECTION_HELP}>
            Hand this to the group that oversees yours. Their managers are told and take it from
            there.
          </p>
          <button
            type="button"
            disabled={acting}
            onClick={() => {
              if (
                !confirm(
                  "Pass this issue up to the overseeing group? Their managers are notified and take over. This can't be undone from this screen."
                )
              )
                return
              act(() => escalateIssue({ id: issue.id }))
            }}
            className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
          >
            Pass up to the overseeing group
          </button>
        </div>
      )}

      <div className={SECTION}>
        <label htmlFor={`note-${issue.id}`} className={SECTION_TITLE}>
          Close it
        </label>
        <p className={SECTION_HELP}>
          Say what was done, or why it will not be fixed. The note is shown on the issue.
        </p>
        <input
          id={`note-${issue.id}`}
          type="text"
          value={resolutionNote}
          onChange={(e) => setResolutionNote(e.target.value)}
          placeholder="Plumber replaced the valve…"
          className={`${SMALL_INPUT} w-full`}
        />
        <div className="mt-2.5 flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={acting || !note}
            onClick={() =>
              act(() =>
                updateIssueStatus({ id: issue.id, status: 'resolved', resolution_note: note })
              )
            }
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            Mark as fixed
          </button>
          <button
            type="button"
            disabled={acting || !note}
            onClick={() =>
              act(() =>
                updateIssueStatus({ id: issue.id, status: 'wont_fix', resolution_note: note })
              )
            }
            className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
          >
            Close without fixing
          </button>
          <button
            type="button"
            disabled={acting}
            onClick={() => {
              if (
                !confirm(
                  'Delete this issue for good? Its history and comments are removed and its photos are no longer linked. Closing it with a note is usually the better choice.'
                )
              )
                return
              act(() => deleteIssue({ id: issue.id }))
            }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors"
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}
