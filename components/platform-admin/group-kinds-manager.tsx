'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { saveGroupKind } from '@/actions/subscriptions.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_LABEL,
  S_PRIMARY,
  S_QUIET,
  SettingsSelect,
} from '@/components/admin/settings-card'
import { Input, PA_PILL } from '@/components/platform-admin/pa-ui'
import { FEATURE_CATALOG } from '@/lib/constants/features'
import {
  formatCents,
  type GroupKind,
  kindSlug,
  type SubscriptionPlan,
  seesLine,
} from '@/lib/utils/subscription'

type Relationship = { id: string; name: string; sees: Record<string, boolean> }

type Draft = {
  id: string | null
  name: string
  description: string
  relationship: string
  plan: string
  /** false = the usual starting features */
  ownFeatures: boolean
  features: string[]
  is_active: boolean
  sort_order: number
}

/**
 * The kinds of group this national allows beside a chapter. Adding a
 * group to a chapter means picking one of these.
 */
export function GroupKindsManager({
  parentOrganizationId,
  nationalName,
  kinds,
  relationships,
  plans,
}: {
  parentOrganizationId: string
  nationalName: string
  kinds: GroupKind[]
  relationships: Relationship[]
  /** add-on plans only */
  plans: SubscriptionPlan[]
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function open(kind: GroupKind | null) {
    setError('')
    setDraft({
      id: kind?.id ?? null,
      name: kind?.name ?? '',
      description: kind?.description ?? '',
      relationship: kind?.relationship_type_id ?? relationships[0]?.id ?? '',
      plan: kind ? (kind.plan_id ?? '') : (plans[0]?.id ?? ''),
      ownFeatures: kind?.features != null,
      features: kind?.features ?? [],
      is_active: kind?.is_active ?? true,
      sort_order: kind?.sort_order ?? (kinds.at(-1)?.sort_order ?? 0) + 1,
    })
  }

  function save() {
    if (!draft) return
    const existing = kinds.find((k) => k.id === draft.id)
    const slug = existing?.slug ?? kindSlug(draft.name)
    if (slug.length < 2) return setError('Give the kind a name with letters in it.')
    if (slug === 'chapter') return setError('“Chapter” is the chapter itself. Pick another name.')
    if (!draft.relationship) return setError('Choose how it relates to the chapter.')
    setError('')
    startTransition(async () => {
      const result = await saveGroupKind({
        id: draft.id,
        parent_organization_id: parentOrganizationId,
        slug,
        name: draft.name,
        description: draft.description.trim() || null,
        relationship_type_id: draft.relationship,
        plan_id: draft.plan || null,
        features: draft.ownFeatures ? draft.features : null,
        is_active: draft.is_active,
        sort_order: draft.sort_order,
      })
      if (!result.success) {
        setError(result.error ?? 'The kind was not saved. Please try again.')
        return
      }
      setDraft(null)
      router.refresh()
    })
  }

  const chosen = relationships.find((r) => r.id === draft?.relationship)

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle>Group kinds</CardTitle>
            <CardDescription>
              The groups a chapter of {nationalName} can have beside it. Adding a group to a chapter
              means picking one of these. Changing a kind affects groups added from now on.
            </CardDescription>
          </div>
          <button type="button" className={S_QUIET} onClick={() => open(null)}>
            <Plus size={14} aria-hidden="true" /> New kind
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {kinds.length === 0 ? (
          <p className="rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-muted-foreground">
            No kinds yet, so no group can be added beside a chapter of this national.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {kinds.map((kind) => (
              <li key={kind.id} className="flex flex-wrap items-start gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    {kind.name}
                    {!kind.is_active && (
                      <span className={`${PA_PILL} bg-muted text-muted-foreground`}>Retired</span>
                    )}
                  </p>
                  {kind.description && (
                    <p className="text-[13px] text-muted-foreground">{kind.description}</p>
                  )}
                  <p className="mt-0.5 text-[13px] text-foreground">
                    {kind.relationship_name} the chapter. {seesLine(kind.sees)}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {kind.plan_name && kind.plan_flat_price_cents != null
                      ? `${kind.plan_name}, ${formatCents(kind.plan_flat_price_cents)} a month`
                      : 'No plan'}
                    {' · '}
                    {kind.features == null
                      ? 'Starts with the usual features'
                      : kind.features.length === 0
                        ? 'Starts with no extra features'
                        : `Starts with ${FEATURE_CATALOG.filter((f) =>
                            kind.features?.includes(f.key)
                          )
                            .map((f) => f.label)
                            .join(', ')}`}
                  </p>
                </div>
                <button
                  type="button"
                  className={S_QUIET}
                  aria-label={`Edit ${kind.name}`}
                  onClick={() => open(kind)}
                >
                  Edit
                </button>
              </li>
            ))}
          </ul>
        )}

        {draft && (
          <form
            className="space-y-4 rounded-2xl border border-brand/30 bg-brand/5 p-4"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <h3 className="text-sm font-semibold text-foreground">
              {draft.id ? `Edit ${draft.name || 'kind'}` : 'New kind of group'}
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="kind-name" className={S_LABEL}>
                  Name
                </label>
                <Input
                  id="kind-name"
                  value={draft.name}
                  maxLength={60}
                  required
                  placeholder="Parents' Club"
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="kind-order" className={S_LABEL}>
                  Order in the list
                </label>
                <Input
                  id="kind-order"
                  type="number"
                  min={0}
                  max={1000}
                  value={draft.sort_order}
                  onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div>
              <label htmlFor="kind-description" className={S_LABEL}>
                Short description
              </label>
              <Input
                id="kind-description"
                value={draft.description}
                maxLength={300}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="kind-relationship" className={S_LABEL}>
                  How it relates to the chapter
                </label>
                <SettingsSelect
                  id="kind-relationship"
                  className="w-full"
                  value={draft.relationship}
                  onChange={(e) => setDraft({ ...draft, relationship: e.target.value })}
                >
                  {relationships.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </SettingsSelect>
                {chosen && (
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    {seesLine(chosen.sees)}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="kind-plan" className={S_LABEL}>
                  Plan
                </label>
                <SettingsSelect
                  id="kind-plan"
                  className="w-full"
                  value={draft.plan}
                  onChange={(e) => setDraft({ ...draft, plan: e.target.value })}
                >
                  <option value="">No plan</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCents(p.flat_price_cents ?? 0)} a month)
                    </option>
                  ))}
                </SettingsSelect>
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  A different price needs its own add-on plan, made on the Subscriptions page.
                </p>
              </div>
            </div>
            <fieldset>
              <legend className={S_LABEL}>What it starts with</legend>
              <label className="mb-2 flex items-start gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[var(--brand)]"
                  checked={draft.ownFeatures}
                  onChange={(e) => setDraft({ ...draft, ownFeatures: e.target.checked })}
                />
                <span>
                  Choose the features
                  <span className="block text-[13px] text-muted-foreground">
                    Otherwise a new group of this kind starts with the same features a chapter does.
                    Its admins cannot change them; a platform admin can.
                  </span>
                </span>
              </label>
              {draft.ownFeatures && (
                <div className="grid gap-x-6 gap-y-1.5 md:grid-cols-2">
                  {FEATURE_CATALOG.map((f) => (
                    <label key={f.key} className="flex items-start gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 accent-[var(--brand)]"
                        checked={draft.features.includes(f.key)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            features: e.target.checked
                              ? [...draft.features, f.key]
                              : draft.features.filter((k) => k !== f.key),
                          })
                        }
                      />
                      {f.label}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            {draft.id && (
              <label className="flex items-start gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[var(--brand)]"
                  checked={!draft.is_active}
                  onChange={(e) => setDraft({ ...draft, is_active: !e.target.checked })}
                />
                <span>
                  Retired
                  <span className="block text-[13px] text-muted-foreground">
                    No longer offered when adding a group. Groups of this kind stay as they are.
                  </span>
                </span>
              </label>
            )}
            {error && (
              <div role="alert" className={S_ERROR}>
                {error}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={S_PRIMARY} disabled={isPending}>
                {isPending ? 'Saving…' : 'Save kind'}
              </button>
              <button
                type="button"
                className={S_QUIET}
                onClick={() => setDraft(null)}
                disabled={isPending}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
