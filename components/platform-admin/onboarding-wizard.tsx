'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createNationalOrg, provisionChapter } from '@/actions/tenant-onboarding.action'
import { AdvisoryGroupForm } from '@/components/platform-admin/advisory-group-form'
import { todayLocal } from '@/lib/utils/dates'

type National = { id: string; name: string; slug: string }
type University = { id: string; name: string }
type RelationshipType = { slug: string; name: string; description: string | null }

export function OnboardingWizard({
  nationals,
  universities,
  relationshipTypes,
}: {
  nationals: National[]
  universities: University[]
  relationshipTypes: RelationshipType[]
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [claimPath, setClaimPath] = useState<string | null>(null)
  const [provisioned, setProvisioned] = useState<{ id: string; name: string } | null>(null)

  // National selection (or inline create)
  const [nationalId, setNationalId] = useState(nationals[0]?.id ?? '')
  const [creatingNational, setCreatingNational] = useState(nationals.length === 0)
  const [nationalName, setNationalName] = useState('')
  const [nationalSlug, setNationalSlug] = useState('')
  // Survives a failed provision step: the national is NOT re-created on
  // retry (re-creating died on the duplicate slug and wedged the form)
  const [createdNational, setCreatedNational] = useState<{ id: string; name: string } | null>(null)

  // Chapter details
  const [orgName, setOrgName] = useState('')
  const [orgSlug, setOrgSlug] = useState('')
  const [universityId, setUniversityId] = useState('')
  const [termName, setTermName] = useState('')
  const [termStarts, setTermStarts] = useState(todayLocal())
  const [termEnds, setTermEnds] = useState('')
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')

  const slugify = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      let parentId = nationalId
      if (creatingNational) {
        if (createdNational) {
          parentId = createdNational.id
        } else {
          const created = await createNationalOrg({
            name: nationalName.trim(),
            slug: nationalSlug || slugify(nationalName),
          })
          if (!created.success || !created.data) {
            setError(created.error ?? 'Could not create the national organization')
            return
          }
          setCreatedNational({ id: created.data.id, name: nationalName.trim() })
          parentId = created.data.id
        }
      }
      if (!parentId) {
        setError('Pick or create a national organization first')
        return
      }

      const result = await provisionChapter({
        parent_org_id: parentId,
        org_name: orgName.trim(),
        org_slug: orgSlug || slugify(orgName),
        university_id: universityId || null,
        group_name: 'Chapter',
        group_slug: 'chapter',
        term_name: termName.trim(),
        term_starts: termStarts,
        term_ends: termEnds,
        admin_name: adminName.trim(),
        admin_email: adminEmail.trim(),
      })
      if (result.success && result.data) {
        setClaimPath(result.data.claim_path)
        setProvisioned({ id: result.data.organization_id, name: orgName.trim() })
        router.refresh()
      } else {
        setError(result.error ?? 'Provisioning failed')
      }
    } finally {
      setBusy(false)
    }
  }

  if (claimPath) {
    const url = typeof window !== 'undefined' ? `${window.location.origin}${claimPath}` : claimPath
    return (
      <div className="space-y-8">
        <div className="rounded-lg border border-green-300 dark:border-green-800 bg-green-50 dark:bg-green-900/20 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-green-800 dark:text-green-300">
            Chapter provisioned 🎉
          </h2>
          <p className="text-sm text-foreground">
            Everything was created in one step: the organization, its chapter group with default
            features, starter roles, the first term, and the first admin&apos;s account shell. Send
            them this claim link — it lets them set a password and land on their new dashboard:
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-background border border-border rounded px-2 py-1.5 break-all">
              {url}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(url)}
              className="text-xs px-2 py-1.5 rounded border border-border hover:bg-muted transition-colors"
            >
              Copy
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            The link expires in 14 days. This page will not show it again — copy it now.
          </p>
        </div>
        {provisioned && (
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold">5. Advisory groups (optional)</h2>
              <p className="text-xs text-muted-foreground mt-1">
                Add {provisioned.name}&apos;s housing corporation, alumni chapter or advisory board
                now, or later from this page.
              </p>
            </div>
            <AdvisoryGroupForm
              chapters={[provisioned]}
              relationshipTypes={relationshipTypes}
              fixedChapterId={provisioned.id}
            />
          </section>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-xl">
      {error && (
        <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
          {error}
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">1. National organization</legend>
        {createdNational ? (
          <p className="text-sm rounded-md border border-border bg-muted/40 px-3 py-2">
            ✓ <span className="font-medium">{createdNational.name}</span> was created — provisioning
            will use it. Reload the page to start over with a different national.
          </p>
        ) : !creatingNational && nationals.length > 0 ? (
          <div className="flex items-center gap-2">
            <select
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
              aria-label="National organization"
              className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {nationals.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setCreatingNational(true)}
              className="text-xs px-2 py-2 rounded border border-border hover:bg-muted transition-colors"
            >
              + New national
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={nationalName}
              onChange={(e) => setNationalName(e.target.value)}
              placeholder="e.g. Sigma Nu Fraternity, Inc."
              aria-label="National organization name"
              required
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={nationalSlug}
              onChange={(e) => setNationalSlug(e.target.value)}
              placeholder={`slug (default: ${slugify(nationalName) || 'auto'})`}
              aria-label="National organization slug"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            {nationals.length > 0 && (
              <button
                type="button"
                onClick={() => setCreatingNational(false)}
                className="text-xs text-muted-foreground hover:text-foreground text-left"
              >
                ← Use an existing national instead
              </button>
            )}
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">2. Chapter</legend>
        <input
          type="text"
          value={orgName}
          onChange={(e) => setOrgName(e.target.value)}
          placeholder="Chapter entity name — e.g. Epsilon Theta"
          aria-label="Chapter name"
          required
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <input
          type="text"
          value={orgSlug}
          onChange={(e) => setOrgSlug(e.target.value)}
          placeholder={`URL slug (default: ${slugify(orgName) || 'auto'})`}
          aria-label="Chapter slug"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <select
          value={universityId}
          onChange={(e) => setUniversityId(e.target.value)}
          aria-label="University"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">University (optional — add later)</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          The school this chapter belongs to — used for per-school licensing and email matching.
        </p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">3. First term</legend>
        <input
          type="text"
          value={termName}
          onChange={(e) => setTermName(e.target.value)}
          placeholder="e.g. Fall 2026"
          aria-label="Term name"
          required
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="ob-starts" className="text-xs text-muted-foreground">
              Starts
            </label>
            <input
              id="ob-starts"
              type="date"
              value={termStarts}
              onChange={(e) => setTermStarts(e.target.value)}
              required
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ob-ends" className="text-xs text-muted-foreground">
              Ends
            </label>
            <input
              id="ob-ends"
              type="date"
              value={termEnds}
              onChange={(e) => setTermEnds(e.target.value)}
              required
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">4. First admin</legend>
        <input
          type="text"
          value={adminName}
          onChange={(e) => setAdminName(e.target.value)}
          placeholder="Full name"
          aria-label="First admin name"
          required
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <input
          type="email"
          value={adminEmail}
          onChange={(e) => setAdminEmail(e.target.value)}
          placeholder="Email — they receive the claim link"
          aria-label="First admin email"
          required
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <p className="text-xs text-muted-foreground">
          Provisioning creates their account shell with full admin access; the claim link lets them
          set a password. Nothing is emailed automatically — you send the link.
        </p>
      </fieldset>

      <button
        type="submit"
        disabled={busy}
        className="px-4 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
      >
        {busy ? 'Provisioning…' : 'Provision Chapter'}
      </button>
    </form>
  )
}
