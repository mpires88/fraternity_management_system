'use client'

import {
  ArrowUpRight,
  CircleHelp,
  ClipboardList,
  Clock,
  type LucideIcon,
  MapPin,
  Monitor,
  ShieldAlert,
  UserRound,
  Wrench,
} from 'lucide-react'
import { useState } from 'react'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import type { IssueWithDetails } from '@/dal/issues'
import { FIX_WITHIN_DAYS, fixTarget } from '@/lib/utils/issue-urgency'
import {
  ACTIVE_STATUSES,
  KIND_LABELS,
  type Member,
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_PILL,
} from './issue-labels'
import { IssueManagePanel } from './issue-manage-panel'
import { IssuePhotos } from './issue-photos'

const KIND_ICONS: Record<string, LucideIcon> = {
  maintenance: Wrench,
  safety: ShieldAlert,
  equipment: Monitor,
  operations: ClipboardList,
  other: CircleHelp,
}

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
        onError(result.error ?? 'That did not go through. Please try again.')
      }
    } finally {
      setActing(false)
    }
  }

  const isActive = ACTIVE_STATUSES.includes(issue.status)
  const Icon = KIND_ICONS[issue.kind] ?? CircleHelp
  const urgent = isActive && issue.priority === 'emergency'
  const location = [issue.facility_name, issue.room_name, issue.location_note]
    .filter(Boolean)
    .join(' · ')
  const showPriority = isActive && issue.priority !== 'medium'
  const target = isActive ? fixTarget(issue.priority, issue.created_at) : null
  const sameDay = FIX_WITHIN_DAYS[issue.priority as keyof typeof FIX_WITHIN_DAYS] === 0

  return (
    <div
      className={`rounded-2xl border bg-card ${urgent ? 'border-destructive/40' : 'border-border'}`}
    >
      <div className="flex items-start gap-3.5 px-4 py-4 md:px-5">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            urgent ? 'bg-destructive/10 text-destructive' : 'bg-brand/10 text-brand'
          }`}
        >
          <Icon size={18} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[15px] font-semibold text-foreground">{issue.title}</span>
            <span className={`${STATUS_PILL} ${STATUS_COLORS[issue.status] ?? 'bg-muted'}`}>
              {STATUS_LABELS[issue.status] ?? issue.status}
            </span>
            {showPriority && (
              <span className={`${STATUS_PILL} ${PRIORITY_COLORS[issue.priority] ?? 'bg-muted'}`}>
                {PRIORITY_LABELS[issue.priority] ?? issue.priority}
              </span>
            )}
          </div>
          <div className="text-[13px] text-muted-foreground mt-0.5">
            {KIND_LABELS[issue.kind] ?? issue.kind} · Reported by {issue.reporter_name} ·{' '}
            {new Date(issue.created_at).toLocaleDateString([], {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </div>
          {issue.description && (
            <p className="text-sm text-foreground/80 mt-2 whitespace-pre-line">
              {issue.description}
            </p>
          )}

          {(target || location || issue.assignee_name || issue.escalated_group_name) && (
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
              {target && (
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    target.daysLate > 0 ? 'font-semibold text-destructive' : ''
                  }`}
                >
                  <Clock size={14} className="shrink-0" />
                  {target.daysLate > 0
                    ? `${target.daysLate} day${target.daysLate !== 1 ? 's' : ''} overdue`
                    : sameDay
                      ? 'Fix right away'
                      : `Fix by ${target.fixBy.toLocaleDateString([], { month: 'short', day: 'numeric' })}`}
                </span>
              )}
              {location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={14} className="shrink-0" />
                  {location}
                </span>
              )}
              {issue.assignee_name && (
                <span className="inline-flex items-center gap-1.5">
                  <UserRound size={14} className="shrink-0" />
                  {issue.assignee_name} {isActive ? 'is handling it' : 'handled it'}
                </span>
              )}
              {issue.escalated_group_name && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                  <ArrowUpRight size={14} className="shrink-0" />
                  Passed up to {issue.escalated_group_name}
                </span>
              )}
            </div>
          )}

          {issue.resolution_note && (
            <div className="mt-2.5 rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm text-foreground">
              <span className="font-semibold">
                {issue.status === 'wont_fix' ? 'Why it was closed: ' : 'What was done: '}
              </span>
              {issue.resolution_note}
            </div>
          )}

          <IssuePhotos issue={issue} onError={onError} />
        </div>

        {canManage && isActive && (
          <button
            type="button"
            onClick={() => setShowActions(!showActions)}
            disabled={isPending || acting}
            aria-expanded={showActions}
            className={`${PILL} ${PILL_QUIET} shrink-0 disabled:opacity-50`}
          >
            {showActions ? 'Hide' : 'Manage'}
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
