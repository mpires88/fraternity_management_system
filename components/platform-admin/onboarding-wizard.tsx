'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createNationalOrg, provisionChapter } from '@/actions/tenant-onboarding.action'
import { AdvisoryGroupForm } from '@/components/platform-admin/advisory-group-form'
import { PA_INPUT, PA_PRIMARY, PA_QUIET } from '@/components/platform-admin/pa-ui'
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
            setError(created.error ?? 'The national organization could not be added. Try again.')
            return
          }
          setCreatedNational({ id: created.data.id, name: nationalName.trim() })
          parentId = created.data.id
        }
      }
      if (!parentId) {
        setError('Pick a national organization first, or add a new one.')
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
        setError(result.error ?? 'The chapter could not be set up. Try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  if (claimPath) {
    const url = typeof window !== 'undefined' ? `${window.location.origin}${claimPath}` : claimPath
    return (
      <div className="space-y-8">
        <div className="rounded-xl border border-success/30 bg-success/10 p-5 space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            The chapter is set up
          </h2>
          <p className="text-sm text-foreground">
            The chapter, its starter roles, its first term and its first admin are all in place.
            Send the admin this invitation link. It lets them choose a password and sign in:
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs rounded-xl border border-border bg-background px-3 py-2 break-all">
              {url}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(url)}
              className="inline-flex items-center rounded-full border border-border bg-background px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent transition-colors"
            >
              Copy
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            The link works for 14 days. This page will not show it again, so copy it now.
          </p>
        </div>
        {provisioned && (
          <section className="space-y-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Add its other groups (optional)
              </h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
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
    <form onSubmit={handleSubmit} className="max-w-xl space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <Step number={1} title="National organization">
        {createdNational ? (
          <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
            <span className="font-semibold">{createdNational.name}</span> was added and will be used
            for this chapter. Reload the page to start over with a different national.
          </p>
        ) : !creatingNational && nationals.length > 0 ? (
          <div className="flex items-center gap-2">
            <select
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
              aria-label="National organization"
              className={`${PA_INPUT} min-w-0 flex-1`}
            >
              {nationals.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setCreatingNational(true)} className={PA_QUIET}>
              Add a new one
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field id="ob-national-name" label="Name">
                <input
                  id="ob-national-name"
                  type="text"
                  value={nationalName}
                  onChange={(e) => setNationalName(e.target.value)}
                  placeholder="Sigma Nu Fraternity, Inc."
                  required
                  className={`${PA_INPUT} w-full`}
                />
              </Field>
              <Field id="ob-national-slug" label="Short name for links" optional>
                <input
                  id="ob-national-slug"
                  type="text"
                  value={nationalSlug}
                  onChange={(e) => setNationalSlug(e.target.value)}
                  placeholder={slugify(nationalName) || 'Made from the name'}
                  className={`${PA_INPUT} w-full`}
                />
              </Field>
            </div>
            {nationals.length > 0 && (
              <button
                type="button"
                onClick={() => setCreatingNational(false)}
                className="text-[13px] font-medium text-muted-foreground hover:text-foreground"
              >
                Pick one that is already here instead
              </button>
            )}
          </div>
        )}
      </Step>

      <Step number={2} title="Chapter">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="ob-org-name" label="Chapter designation">
            <input
              id="ob-org-name"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Epsilon Theta"
              required
              className={`${PA_INPUT} w-full`}
            />
          </Field>
          <Field id="ob-org-slug" label="Short name for links" optional>
            <input
              id="ob-org-slug"
              type="text"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder={slugify(orgName) || 'Made from the name'}
              className={`${PA_INPUT} w-full`}
            />
          </Field>
        </div>
        <Field
          id="ob-university"
          label="School"
          optional
          hint="The school this chapter belongs to. You can add it later."
        >
          <select
            id="ob-university"
            value={universityId}
            onChange={(e) => setUniversityId(e.target.value)}
            className={`${PA_INPUT} w-full`}
          >
            <option value="">No school yet</option>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </Field>
      </Step>

      <Step number={3} title="First term">
        <Field id="ob-term" label="Term name">
          <input
            id="ob-term"
            type="text"
            value={termName}
            onChange={(e) => setTermName(e.target.value)}
            placeholder="Fall 2026"
            required
            className={`${PA_INPUT} w-full`}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="ob-starts" label="Starts">
            <input
              id="ob-starts"
              type="date"
              value={termStarts}
              onChange={(e) => setTermStarts(e.target.value)}
              required
              className={`${PA_INPUT} w-full`}
            />
          </Field>
          <Field id="ob-ends" label="Ends">
            <input
              id="ob-ends"
              type="date"
              value={termEnds}
              onChange={(e) => setTermEnds(e.target.value)}
              required
              className={`${PA_INPUT} w-full`}
            />
          </Field>
        </div>
      </Step>

      <Step number={4} title="First admin">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="ob-admin-name" label="Full name">
            <input
              id="ob-admin-name"
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              required
              className={`${PA_INPUT} w-full`}
            />
          </Field>
          <Field id="ob-admin-email" label="Email">
            <input
              id="ob-admin-email"
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              required
              className={`${PA_INPUT} w-full`}
            />
          </Field>
        </div>
        <p className="text-[13px] text-muted-foreground">
          This person gets full admin access to the chapter. You will get an invitation link to send
          them. Nothing is emailed for you.
        </p>
      </Step>

      <button type="submit" disabled={busy} className={PA_PRIMARY}>
        {busy ? 'Setting up…' : 'Set up the chapter'}
      </button>
    </form>
  )
}

function Step({
  number,
  title,
  children,
}: {
  number: number
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-foreground">
        <span
          aria-hidden="true"
          className="flex h-6 w-6 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand"
        >
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Field({
  id,
  label,
  optional,
  hint,
  children,
}: {
  id: string
  label: string
  optional?: boolean
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-semibold text-foreground">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
