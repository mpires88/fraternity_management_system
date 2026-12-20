'use client'

import { useState } from 'react'
import {
  previewAdvisoryGroupAdmin,
  provisionAdvisoryGroup,
} from '@/actions/tenant-onboarding.action'
import type { AdvisoryAdminPreview } from '@/lib/utils/advisory-admin'
import { ADVISORY_GROUP_TYPES } from '@/lib/validations/tenant-onboarding'

type Chapter = { id: string; name: string }
type RelationshipType = { slug: string; name: string; description: string | null }
type Done = { name: string; claimPath: string | null; adminWasExisting: boolean }

const INPUT = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm'

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)

/**
 * Setup step for advisory groups (18.7): adds a housing corporation, alumni
 * chapter or advisory board beside a chapter, with its relationship to the
 * chapter and its first admin. Can be used again for each group.
 */
export function AdvisoryGroupForm({
  chapters,
  relationshipTypes,
  fixedChapterId,
}: {
  chapters: Chapter[]
  relationshipTypes: RelationshipType[]
  /** Set right after provisioning: the form is for that chapter only */
  fixedChapterId?: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<Done[]>([])
  /** Set once the email has been looked up: the form waits for a confirmation */
  const [preview, setPreview] = useState<AdvisoryAdminPreview | null>(null)

  const [chapterId, setChapterId] = useState(fixedChapterId ?? chapters[0]?.id ?? '')
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [groupType, setGroupType] = useState<string>(ADVISORY_GROUP_TYPES[0].value)
  const [relationship, setRelationship] = useState(
    relationshipTypes.find((t) => t.slug === 'oversees')?.slug ?? relationshipTypes[0]?.slug ?? ''
  )
  const [active, setActive] = useState(true)
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')

  const selectedType = relationshipTypes.find((t) => t.slug === relationship)

  /** Step 1: look the email up and show what will happen. Creates nothing. */
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!chapterId) {
      setError('Pick a chapter first')
      return
    }
    setBusy(true)
    try {
      const result = await previewAdvisoryGroupAdmin({ admin_email: adminEmail.trim() })
      if (!result.success || !result.data) {
        setError(result.error ?? 'Could not check that email')
        return
      }
      setPreview(result.data)
    } finally {
      setBusy(false)
    }
  }

  /** Step 2: the platform admin has seen the match and confirmed. */
  async function handleConfirm() {
    setError(null)
    setBusy(true)
    try {
      const result = await provisionAdvisoryGroup({
        organization_id: chapterId,
        group_name: name.trim(),
        group_slug: slug || slugify(name),
        group_type: groupType as (typeof ADVISORY_GROUP_TYPES)[number]['value'],
        relationship_slug: relationship,
        active,
        admin_name: adminName.trim(),
        admin_email: adminEmail.trim(),
      })
      if (!result.success || !result.data) {
        setError(result.error ?? 'Could not create the group')
        return
      }
      const created: Done = {
        name: name.trim(),
        claimPath: result.data.claim_path,
        adminWasExisting: result.data.admin_was_existing,
      }
      setDone((d) => [...d, created])
      setPreview(null)
      setName('')
      setSlug('')
      setAdminName('')
      setAdminEmail('')
    } finally {
      setBusy(false)
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  return (
    <div className="space-y-4 max-w-xl">
      {done.map((d) => (
        <div
          key={d.name}
          className="rounded-lg border border-green-300 dark:border-green-800 bg-green-50 dark:bg-green-900/20 p-3 space-y-2 text-sm"
        >
          <p className="font-medium text-green-800 dark:text-green-300">{d.name} was created.</p>
          {d.claimPath ? (
            <>
              <p>Send its first admin this claim link — it will not be shown again:</p>
              <code className="block text-xs bg-background border border-border rounded px-2 py-1.5 break-all">
                {origin}
                {d.claimPath}
              </code>
            </>
          ) : (
            <p>
              Its first admin already has an account, so there is no link to send — the group
              appears in their group list the next time they sign in.
            </p>
          )}
          {d.adminWasExisting && d.claimPath && (
            <p className="text-xs text-muted-foreground">
              That email matched a person already on a roster; the group was added to them.
            </p>
          )}
        </div>
      ))}

      {preview && (
        <div className="rounded-lg border border-border p-3 space-y-3 text-sm">
          {error && (
            <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
              {error}
            </div>
          )}
          <p className="font-medium">Check the first admin before creating {name.trim()}</p>
          {preview.outcome === 'new' && (
            <p>
              Nobody on the platform has <strong>{adminEmail.trim()}</strong>. A new person,{' '}
              <strong>{adminName.trim()}</strong>, will be created.
            </p>
          )}
          {preview.outcome === 'existing' && (
            <>
              <p>
                <strong>{adminEmail.trim()}</strong> already belongs to{' '}
                <strong>{preview.match.full_name}</strong>. The group will be added to that person;
                no second record is created and the name you typed is not used.
              </p>
              <p className="text-xs text-muted-foreground">
                {preview.match.groups.length > 0
                  ? `Currently in: ${preview.match.groups.join(', ')}. `
                  : 'Not in any group right now. '}
                {preview.match.has_account
                  ? 'Has an account already.'
                  : 'Has not signed in yet — you will get a claim link to send.'}
              </p>
            </>
          )}
          {preview.outcome === 'ambiguous' && (
            <>
              <p>
                More than one person has <strong>{adminEmail.trim()}</strong>, so the group cannot
                be created with it. Go back and use an address only one person has.
              </p>
              <ul className="text-xs text-muted-foreground list-disc pl-5">
                {preview.matches.map((m) => (
                  <li key={m.person_id}>
                    {m.full_name}
                    {m.groups.length > 0 ? ` — ${m.groups.join(', ')}` : ''}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="flex gap-2">
            {preview.outcome !== 'ambiguous' && (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={busy}
                className="px-4 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                {busy ? 'Creating…' : 'Confirm and create'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError(null)
                setPreview(null)
              }}
              disabled={busy}
              className="px-4 py-2 text-sm font-medium rounded-md border border-border hover:bg-muted disabled:opacity-50 transition-colors"
            >
              Back
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className={preview ? 'hidden' : 'space-y-4'}>
        {error && !preview && (
          <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
            {error}
          </div>
        )}

        {!fixedChapterId && (
          <label className="block space-y-1 text-xs text-muted-foreground">
            Chapter
            <select
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className={INPUT}
            >
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name, e.g. Housing Corporation"
            aria-label="Advisory group name"
            required
            className={INPUT}
          />
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={`slug (default: ${slugify(name) || 'auto'})`}
            aria-label="Advisory group slug"
            className={INPUT}
          />
          <label className="block space-y-1 text-xs text-muted-foreground">
            Kind of group
            <select
              value={groupType}
              onChange={(e) => setGroupType(e.target.value)}
              className={INPUT}
            >
              {ADVISORY_GROUP_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs text-muted-foreground">
            Relationship to the chapter
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className={INPUT}
            >
              {relationshipTypes.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {selectedType?.description && (
          <p className="text-xs text-muted-foreground">{selectedType.description}</p>
        )}

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="mt-1"
          />
          <span>
            Relationship is active now
            <span className="block text-xs text-muted-foreground">
              Untick for a dormant group: it is kept on record but sees nothing of the chapter until
              the relationship is accepted.
            </span>
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
            placeholder="First admin's full name"
            aria-label="Advisory group admin name"
            required
            className={INPUT}
          />
          <input
            type="email"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="First admin's email"
            aria-label="Advisory group admin email"
            required
            className={INPUT}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          If that email already belongs to someone on a roster, the group is added to that person
          rather than creating a second record — you will be shown who before anything is created.
          Nothing is emailed automatically.
        </p>

        <button
          type="submit"
          disabled={busy || relationshipTypes.length === 0}
          className="px-4 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {busy ? 'Checking…' : 'Check and continue'}
        </button>
      </form>
    </div>
  )
}
