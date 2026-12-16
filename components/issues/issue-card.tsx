'use client'

import { useState } from 'react'
import type { IssueWithDetails } from '@/dal/issues'
import {
  KIND_LABELS,
  type Member,
  PRIORITY_COLORS,
  STATUS_COLORS,
  STATUS_LABELS,
} from './issue-labels'
import { IssueManagePanel } from './issue-manage-panel'
import { IssuePhotos } from './issue-photos'

/** One issue: summary, location, assignee, photos, and (for managers) actions. */
export function IssueCard({
  issue,
  canManage,
  members,
  hasOversight,
  onAction,
  onError,
  isPending,
}: {
  issue: IssueWithDetails
  canManage: boolean
  members: Member[]
  hasOversight: boolean
  onAction: () => void
  onError: (msg: string) => void
  isPending: boolean
}) {
  const [showActions, setShowActions] = useState(false)
  const [acting, setActing] = useState(false)

  async function act(fn: () => Promise<{ success: boolean; error?: string }>) {
    setActing(true)
    try {
      const result = await fn()
      if (result.success) {
        setShowActions(false)
        onAction()
      } else {
        onError(result.error ?? 'Operation failed')
      }
    } finally {
      setActing(false)
    }
  }

  const isActive = ['open', 'acknowledged', 'in_progress'].includes(issue.status)

  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium">{issue.title}</span>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[issue.status] ?? ''}`}
            >
              {STATUS_LABELS[issue.status] ?? issue.status}
            </span>
            <span className={`text-xs ${PRIORITY_COLORS[issue.priority] ?? ''}`}>
              {issue.priority.charAt(0).toUpperCase() + issue.priority.slice(1)}
            </span>
          </div>
          {issue.description && (
            <div className="text-sm mt-1 text-muted-foreground">{issue.description}</div>
          )}
          <div className="text-xs text-muted-foreground mt-1 space-x-2">
            <span>{KIND_LABELS[issue.kind] ?? issue.kind}</span>
            <span>&middot;</span>
            <span>by {issue.reporter_name}</span>
            <span>&middot;</span>
            <span>{new Date(issue.created_at).toLocaleDateString()}</span>
          </div>
          {(issue.facility_name || issue.room_name || issue.location_note) && (
            <div className="text-xs text-muted-foreground mt-0.5">
              {[issue.facility_name, issue.room_name, issue.location_note]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
          {issue.assignee_name && (
            <div className="text-xs text-muted-foreground mt-0.5">
              Assigned to {issue.assignee_name}
            </div>
          )}
          {issue.escalated_group_name && (
            <div className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
              Escalated to {issue.escalated_group_name}
            </div>
          )}
          {issue.resolution_note && (
            <div className="text-xs text-muted-foreground mt-0.5">
              Resolution: {issue.resolution_note}
            </div>
          )}
          <IssuePhotos issue={issue} onError={onError} />
        </div>

        {canManage && isActive && (
          <button
            type="button"
            onClick={() => setShowActions(!showActions)}
            disabled={isPending || acting}
            className="text-xs px-2 py-1 rounded border border-border text-muted-foreground hover:bg-muted transition-colors shrink-0"
          >
            Manage
          </button>
        )}
      </div>

      {showActions && canManage && isActive && (
        <IssueManagePanel
          issue={issue}
          members={members}
          hasOversight={hasOversight}
          acting={acting}
          act={act}
        />
      )}
    </div>
  )
}
