'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { changeGroupRelationship } from '@/actions/group-relationships.action'
import { PA_PANEL, PA_PILL, PA_SUCCESS } from '@/components/platform-admin/pa-ui'
import type { GroupRelationshipRow } from '@/dal/platform-admin'
import {
  describeRelationshipChange,
  RELATIONSHIP_STATUS_LABELS,
  type RelationshipChange,
  relationshipChangeLabel,
  relationshipChanges,
  toRelationshipStatus,
} from '@/lib/utils/relationship-admin'

const STATUS_STYLE = {
  active: 'bg-success/10 text-success',
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  rejected: 'bg-muted text-muted-foreground',
} as const

/**
 * Platform-admin list of every relationship between groups, with the three
 * changes only a platform admin can make. Each change is confirmed in place
 * (no browser dialog) with a sentence saying what it does.
 */
export function RelationshipsManager({ relationships }: { relationships: GroupRelationshipRow[] }) {
  const router = useRouter()
  const [asking, setAsking] = useState<{ id: string; change: RelationshipChange } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function confirm(row: GroupRelationshipRow, change: RelationshipChange) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await changeGroupRelationship({ relationship_id: row.id, change })
      if (!result.success) {
        setError(result.error ?? 'That did not save')
        return
      }
      const done = change === 'remove' ? 'removed' : change === 'end' ? 'ended' : 'activated'
      setNotice(`${row.parentName} — ${row.childName}: ${done}.`)
      setAsking(null)
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className={PA_SUCCESS}>
          {notice}
        </div>
      )}

      <div className={`${PA_PANEL} overflow-hidden`}>
        <table className="w-full text-sm">
          <thead className="border-b border-border">
            <tr>
              <th
                scope="col"
                className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground"
              >
                Organization
              </th>
              <th
                scope="col"
                className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground"
              >
                Relationship
              </th>
              <th
                scope="col"
                className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-5 py-3 text-right text-xs font-semibold text-muted-foreground"
              >
                Change
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {relationships.map((row) => {
              const status = toRelationshipStatus(row.status)
              const isAsking = asking?.id === row.id
              return (
                <tr key={row.id} className="align-top">
                  <td className="px-5 py-3 text-muted-foreground">{row.organizationName}</td>
                  <td className="px-5 py-3">
                    <p className="text-foreground">
                      <span className="font-medium">{row.parentName}</span>{' '}
                      <span className="text-muted-foreground">{row.typeName.toLowerCase()}</span>{' '}
                      <span className="font-medium">{row.childName}</span>
                    </p>
                    {isAsking && asking && (
                      <div className="mt-2 rounded-md border border-border p-3 space-y-2">
                        <p className="text-sm">
                          {describeRelationshipChange(asking.change, {
                            parentName: row.parentName,
                            childName: row.childName,
                            typeName: row.typeName,
                          })}
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => confirm(row, asking.change)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-full disabled:opacity-50 transition-colors ${
                              asking.change === 'activate'
                                ? 'bg-brand text-brand-foreground hover:bg-brand-hover'
                                : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                            }`}
                          >
                            {busy
                              ? 'Saving…'
                              : `Yes, ${relationshipChangeLabel(asking.change, status).toLowerCase()}`}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setAsking(null)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-full border border-border hover:bg-muted disabled:opacity-50 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`inline-block ${PA_PILL} ${STATUS_STYLE[status]}`}>
                      {RELATIONSHIP_STATUS_LABELS[status]}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      {relationshipChanges(status).map((change) => (
                        <button
                          key={change}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setError(null)
                            setNotice(null)
                            setAsking({ id: row.id, change })
                          }}
                          className="px-3 py-1 text-xs font-semibold rounded-full border border-border hover:bg-muted disabled:opacity-50 transition-colors"
                        >
                          {relationshipChangeLabel(change, status)}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              )
            })}
            {relationships.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                  No relationships yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
