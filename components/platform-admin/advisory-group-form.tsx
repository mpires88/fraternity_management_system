'use client'

import { useState } from 'react'
import { provisionAdvisoryGroup } from '@/actions/tenant-onboarding.action'
import { ADVISORY_GROUP_TYPES } from '@/lib/validations/tenant-onboarding'

type Chapter = { id: string; name: string }
type RelationshipType = { slug: string; name: string; description: string | null }
type Done = { name: string; claimPath: string | null; adminWasExisting: boolean }

const INPUT =
  'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!chapterId) {
      setError('Pick a chapter first')
      return
    }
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
        setError(result.error ?? 'The group could not be added. Try again.')
        return
      }
      const created: Done = {
        name: name.trim(),
        claimPath: result.data.claim_path,
        adminWasExisting: result.data.admin_was_existing,
      }
      setDone((d) => [...d, created])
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
          className="rounded-xl border border-success/30 bg-success/10 p-4 space-y-2 text-sm"
        >
          <p className="font-semibold text-foreground">{d.name} was added.</p>
          {d.claimPath ? (
            <>
              <p>Send its first admin this invitation link. It will not be shown again:</p>
              <code className="block text-xs rounded-xl border border-border bg-background px-3 py-2 break-all">
                {origin}
                {d.claimPath}
              </code>
            </>
          ) : (
            <p>
              Its first admin already has an account, so there is no link to send. The group shows
              up in their list the next time they sign in.
            </p>
          )}
          {d.adminWasExisting && d.claimPath && (
            <p className="text-xs text-muted-foreground">
              That email matched someone already on a roster, so the group was added to them.
            </p>
          )}
        </div>
      ))}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-border bg-card p-5"
      >
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {!fixedChapterId && (
          <label className="block space-y-1.5 text-[13px] font-semibold text-foreground">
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5 text-[13px] font-semibold text-foreground">
            Group name
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Housing Corporation"
              required
              className={`${INPUT} font-normal`}
            />
          </label>
          <label className="block space-y-1.5 text-[13px] font-semibold text-foreground">
            Short name for links{' '}
            <span className="font-normal text-muted-foreground">(optional)</span>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder={slugify(name) || 'Made from the name'}
              className={`${INPUT} font-normal`}
            />
          </label>
          <label className="block space-y-1.5 text-[13px] font-semibold text-foreground">
            Kind of group
            <select
              value={groupType}
              onChange={(e) => setGroupType(e.target.value)}
              className={`${INPUT} font-normal`}
            >
              {ADVISORY_GROUP_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-[13px] font-semibold text-foreground">
            Link to the chapter
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className={`${INPUT} font-normal`}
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

        <label className="flex items-start gap-2.5 rounded-xl border border-border bg-background px-3.5 py-3 text-sm">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--brand)]"
          />
          <span>
            <span className="font-semibold text-foreground">The link is active now</span>
            <span className="block text-xs text-muted-foreground">
              Untick this to keep the group on record without letting it see anything of the chapter
              yet.
            </span>
          </span>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5 text-[13px] font-semibold text-foreground">
            First admin&apos;s full name
            <input
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              required
              className={`${INPUT} font-normal`}
            />
          </label>
          <label className="block space-y-1.5 text-[13px] font-semibold text-foreground">
            First admin&apos;s email
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              required
              className={`${INPUT} font-normal`}
            />
          </label>
        </div>
        <p className="text-[13px] text-muted-foreground">
          If that email already belongs to someone on a roster, the group is added to that person
          instead of making a second record. Nothing is emailed for you.
        </p>

        <button
          type="submit"
          disabled={busy || relationshipTypes.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
        >
          {busy ? 'Adding…' : 'Add the group'}
        </button>
      </form>
    </div>
  )
}
