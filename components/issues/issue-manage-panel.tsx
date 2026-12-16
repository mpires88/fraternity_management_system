'use client'

import { useState } from 'react'
import { assignIssue, deleteIssue, escalateIssue, updateIssueStatus } from '@/actions/issues.action'
import type { IssueWithDetails } from '@/dal/issues'
import type { Member } from './issue-labels'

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

  return (
    <div className="border-t border-border pt-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        {issue.status === 'open' && (
          <button
            type="button"
            disabled={acting}
            onClick={() => act(() => updateIssueStatus({ id: issue.id, status: 'acknowledged' }))}
            className="text-sm px-3 py-1.5 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            Acknowledge
          </button>
        )}
        {['open', 'acknowledged'].includes(issue.status) && (
          <button
            type="button"
            disabled={acting}
            onClick={() => act(() => updateIssueStatus({ id: issue.id, status: 'in_progress' }))}
            className="text-sm px-3 py-1.5 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
          >
            Mark In Progress
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <select
          value={assignTo}
          onChange={(e) => setAssignTo(e.target.value)}
          className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
        >
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={acting}
          onClick={() => act(() => assignIssue({ id: issue.id, assigned_to: assignTo || null }))}
          className="text-sm px-3 py-1.5 rounded-md border border-border hover:bg-muted disabled:opacity-50 transition-colors"
        >
          Assign
        </button>
      </div>

      {hasOversight && !issue.escalated_to_group_id && (
        <button
          type="button"
          disabled={acting}
          onClick={() => {
            if (
              !confirm(
                "Escalate this issue to the overseeing group? Their managers are notified and take over triage — this can't be undone from this screen."
              )
            )
              return
            act(() => escalateIssue({ id: issue.id }))
          }}
          className="text-sm px-3 py-1.5 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
        >
          Escalate
        </button>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={resolutionNote}
          onChange={(e) => setResolutionNote(e.target.value)}
          placeholder="Resolution note (required to close)"
          className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={acting || !resolutionNote}
          onClick={() =>
            act(() =>
              updateIssueStatus({
                id: issue.id,
                status: 'resolved',
                resolution_note: resolutionNote,
              })
            )
          }
          className="text-sm px-3 py-1.5 rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          Resolve
        </button>
        <button
          type="button"
          disabled={acting || !resolutionNote}
          onClick={() =>
            act(() =>
              updateIssueStatus({
                id: issue.id,
                status: 'wont_fix',
                resolution_note: resolutionNote,
              })
            )
          }
          className="text-sm px-3 py-1.5 rounded-md text-muted-foreground hover:bg-muted disabled:opacity-50 transition-colors"
        >
          Won't Fix
        </button>
      </div>

      <button
        type="button"
        disabled={acting}
        onClick={() => {
          if (
            !confirm(
              'Delete this issue permanently? Its history and comments are removed and photos are no longer linked. Usually "Won\'t Fix" with a note is the better choice.'
            )
          )
            return
          act(() => deleteIssue({ id: issue.id }))
        }}
        className="text-xs text-red-500 hover:text-red-700 transition-colors"
      >
        Delete
      </button>
    </div>
  )
}
