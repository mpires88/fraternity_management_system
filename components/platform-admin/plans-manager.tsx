'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { savePlan } from '@/actions/subscriptions.action'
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
} from '@/components/admin/settings-card'
import { Input, PA_INPUT, PA_PILL } from '@/components/platform-admin/pa-ui'
import { FEATURE_CATALOG } from '@/lib/constants/features'
import {
  centsToDollars,
  dollarsToCents,
  type PeopleCounted,
  type PlanAppliesTo,
  peopleLine,
  priceLine,
  type SubscriptionPlan,
  yearlyLine,
} from '@/lib/utils/subscription'

type Draft = {
  id: string | null
  name: string
  description: string
  applies_to: PlanAppliesTo
  priceKind: 'member' | 'flat'
  peopleCounted: PeopleCounted
  perMember: string
  minimum: string
  flat: string
  includedPeople: string
  blockSize: string
  blockPrice: string
  yearly_months: number
  features: string[]
  is_active: boolean
  sort_order: number
}

function draftOf(plan: SubscriptionPlan | null, appliesTo: PlanAppliesTo, order: number): Draft {
  return {
    id: plan?.id ?? null,
    name: plan?.name ?? '',
    description: plan?.description ?? '',
    applies_to: plan?.applies_to ?? appliesTo,
    priceKind: plan
      ? plan.flat_price_cents != null
        ? 'flat'
        : 'member'
      : appliesTo === 'primary'
        ? 'member'
        : 'flat',
    peopleCounted: plan?.people_counted ?? (appliesTo === 'any' ? 'everyone' : 'officers'),
    perMember: centsToDollars(plan?.price_per_member_cents ?? null),
    minimum: centsToDollars(plan?.minimum_cents ?? null),
    flat: centsToDollars(plan?.flat_price_cents ?? null),
    includedPeople: plan?.included_people?.toString() ?? '',
    blockSize: plan?.extra_block_size?.toString() ?? '',
    blockPrice: centsToDollars(plan?.extra_block_cents ?? null),
    yearly_months: plan?.yearly_months ?? 10,
    features: plan?.features ?? [],
    is_active: plan?.is_active ?? true,
    sort_order: plan?.sort_order ?? order,
  }
}

/**
 * The plans a group can be put on. Changing one here changes what new
 * subscribers get; a group already on it keeps its terms until it is
 * moved (the Groups list below).
 */
const SELECT = `${PA_INPUT} w-full disabled:opacity-60`

export function PlansManager({ plans }: { plans: SubscriptionPlan[] }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const sections = [
    {
      key: 'primary' as const,
      title: 'Chapter plans',
      help: 'For the chapter itself. Usually priced per member a month, with a minimum.',
    },
    {
      key: 'secondary' as const,
      title: 'Add-on group plans',
      help: 'For a group beside the chapter. Usually one flat price a month that covers a number of people, with more sold in lots.',
    },
    {
      key: 'any' as const,
      title: 'Plans for either',
      help: 'Products a chapter or another group can buy, each for itself, such as house issues only.',
    },
  ]

  function open(next: Draft) {
    setDraft(next)
    setError('')
  }

  function save() {
    if (!draft) return
    const primary = draft.priceKind === 'member'
    const perMember = dollarsToCents(draft.perMember)
    const minimum = draft.minimum.trim() === '' ? null : dollarsToCents(draft.minimum)
    const flat = dollarsToCents(draft.flat)
    if (primary && perMember == null)
      return setError('Enter the price per member, such as 3 or 4.50.')
    if (primary && draft.minimum.trim() !== '' && minimum == null)
      return setError('The minimum should be an amount, such as 75.')
    if (!primary && flat == null) return setError('Enter the monthly price, such as 50.')
    // A flat plan may limit people: all three numbers, or none of them.
    const limited = !primary && draft.includedPeople.trim() !== ''
    const includedPeople = limited ? Number(draft.includedPeople) : null
    const blockSize = limited ? Number(draft.blockSize) : null
    const blockPrice = limited ? dollarsToCents(draft.blockPrice) : null
    if (limited && (!Number.isInteger(includedPeople) || (includedPeople ?? 0) < 1))
      return setError('People included should be a whole number, such as 15.')
    if (limited && (!Number.isInteger(blockSize) || (blockSize ?? 0) < 1))
      return setError('Say how many extra people are sold at a time, such as 10.')
    if (limited && blockPrice == null)
      return setError('Enter the monthly price of those extra people, such as 20.')
    setError('')
    startTransition(async () => {
      const result = await savePlan({
        id: draft.id,
        name: draft.name,
        description: draft.description.trim() || null,
        applies_to: draft.applies_to,
        price_per_member_cents: primary ? perMember : null,
        minimum_cents: primary ? minimum : null,
        flat_price_cents: primary ? null : flat,
        yearly_months: draft.yearly_months,
        features: draft.features,
        is_active: draft.is_active,
        sort_order: draft.sort_order,
        included_people: includedPeople,
        extra_block_size: blockSize,
        extra_block_cents: blockPrice,
        people_counted: limited ? draft.peopleCounted : 'officers',
      })
      if (!result.success) {
        setError(result.error ?? 'The plan was not saved. Please try again.')
        return
      }
      setDraft(null)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plans</CardTitle>
        <CardDescription>
          What a group can be put on. Changing a plan changes what new subscribers get; a group
          already on it keeps its price and features until you move it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {sections.map((section) => {
          const list = plans.filter((p) => p.applies_to === section.key)
          return (
            <div key={section.key}>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{section.title}</h3>
                  <p className="text-[13px] text-muted-foreground">{section.help}</p>
                </div>
                <button
                  type="button"
                  className={S_QUIET}
                  onClick={() =>
                    open(draftOf(null, section.key, (list.at(-1)?.sort_order ?? 0) + 1))
                  }
                >
                  <Plus size={14} aria-hidden="true" /> New plan
                </button>
              </div>
              {list.length === 0 ? (
                <p className="rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-muted-foreground">
                  No plans yet.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {list.map((plan) => (
                    <li key={plan.id} className="flex flex-wrap items-start gap-3 px-3.5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                          {plan.name}
                          {!plan.is_active && (
                            <span className={`${PA_PILL} bg-muted text-muted-foreground`}>
                              Retired
                            </span>
                          )}
                        </p>
                        <p className="text-[13px] text-foreground">
                          {priceLine(plan)}
                          {yearlyLine(plan) && (
                            <span className="text-muted-foreground"> · {yearlyLine(plan)}</span>
                          )}
                        </p>
                        {peopleLine(plan) && (
                          <p className="text-[13px] text-muted-foreground">{peopleLine(plan)}</p>
                        )}
                        {plan.description && (
                          <p className="mt-0.5 text-[13px] text-muted-foreground">
                            {plan.description}
                          </p>
                        )}
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          {plan.features.length === 0
                            ? 'No extra features.'
                            : `Includes ${FEATURE_CATALOG.filter((f) =>
                                plan.features.includes(f.key)
                              )
                                .map((f) => f.label)
                                .join(', ')}.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={S_QUIET}
                        onClick={() => open(draftOf(plan, plan.applies_to, plan.sort_order))}
                        aria-label={`Edit ${plan.name}`}
                      >
                        Edit
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}

        {draft && (
          <form
            className="space-y-4 rounded-2xl border border-brand/30 bg-brand/5 p-4"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <h3 className="text-sm font-semibold text-foreground">
              {draft.id
                ? `Edit ${draft.name || 'plan'}`
                : draft.applies_to === 'primary'
                  ? 'New chapter plan'
                  : draft.applies_to === 'secondary'
                    ? 'New add-on group plan'
                    : 'New plan for either'}
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="plan-name" className={S_LABEL}>
                  Name
                </label>
                <Input
                  id="plan-name"
                  value={draft.name}
                  maxLength={60}
                  required
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="plan-order" className={S_LABEL}>
                  Order in the list
                </label>
                <Input
                  id="plan-order"
                  type="number"
                  min={0}
                  max={1000}
                  value={draft.sort_order}
                  onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div>
              <label htmlFor="plan-description" className={S_LABEL}>
                Short description
              </label>
              <Input
                id="plan-description"
                value={draft.description}
                maxLength={300}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="plan-for" className={S_LABEL}>
                  Who can buy it
                </label>
                <select
                  id="plan-for"
                  className={SELECT}
                  value={draft.applies_to}
                  onChange={(e) =>
                    setDraft({ ...draft, applies_to: e.target.value as PlanAppliesTo })
                  }
                >
                  <option value="primary">Chapters</option>
                  <option value="secondary">Groups beside the chapter</option>
                  <option value="any">Either</option>
                </select>
              </div>
              <div>
                <label htmlFor="plan-price-kind" className={S_LABEL}>
                  How it is priced
                </label>
                <select
                  id="plan-price-kind"
                  className={SELECT}
                  value={draft.priceKind}
                  onChange={(e) =>
                    setDraft({ ...draft, priceKind: e.target.value as 'member' | 'flat' })
                  }
                >
                  <option value="member">Per member a month</option>
                  <option value="flat">One flat price a month</option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {draft.priceKind === 'member' ? (
                <>
                  <div>
                    <label htmlFor="plan-per-member" className={S_LABEL}>
                      Per member a month ($)
                    </label>
                    <Input
                      id="plan-per-member"
                      inputMode="decimal"
                      value={draft.perMember}
                      onChange={(e) => setDraft({ ...draft, perMember: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="plan-minimum" className={S_LABEL}>
                      Minimum a month ($)
                    </label>
                    <Input
                      id="plan-minimum"
                      inputMode="decimal"
                      placeholder="None"
                      value={draft.minimum}
                      onChange={(e) => setDraft({ ...draft, minimum: e.target.value })}
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label htmlFor="plan-flat" className={S_LABEL}>
                    Price a month ($)
                  </label>
                  <Input
                    id="plan-flat"
                    inputMode="decimal"
                    value={draft.flat}
                    onChange={(e) => setDraft({ ...draft, flat: e.target.value })}
                  />
                </div>
              )}
              {draft.priceKind === 'flat' && (
                <>
                  <div>
                    <label htmlFor="plan-people" className={S_LABEL}>
                      People included
                    </label>
                    <Input
                      id="plan-people"
                      inputMode="numeric"
                      placeholder="No limit"
                      value={draft.includedPeople}
                      onChange={(e) => setDraft({ ...draft, includedPeople: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="plan-block" className={S_LABEL}>
                      Extra people, sold in lots of
                    </label>
                    <Input
                      id="plan-block"
                      inputMode="numeric"
                      value={draft.blockSize}
                      onChange={(e) => setDraft({ ...draft, blockSize: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="plan-block-price" className={S_LABEL}>
                      Price of each lot a month ($)
                    </label>
                    <Input
                      id="plan-block-price"
                      inputMode="decimal"
                      value={draft.blockPrice}
                      onChange={(e) => setDraft({ ...draft, blockPrice: e.target.value })}
                    />
                  </div>
                </>
              )}
              {draft.priceKind === 'flat' && (
                <div>
                  <label htmlFor="plan-counted" className={S_LABEL}>
                    Who counts as a person
                  </label>
                  <select
                    id="plan-counted"
                    className={SELECT}
                    value={draft.peopleCounted}
                    disabled={draft.includedPeople.trim() === ''}
                    onChange={(e) =>
                      setDraft({ ...draft, peopleCounted: e.target.value as PeopleCounted })
                    }
                  >
                    <option value="officers">Officers and admins only</option>
                    <option value="everyone">Every current member</option>
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="plan-yearly" className={S_LABEL}>
                  A year costs (months)
                </label>
                <Input
                  id="plan-yearly"
                  type="number"
                  min={1}
                  max={12}
                  value={draft.yearly_months}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      yearly_months: Math.min(12, Math.max(1, Number(e.target.value) || 12)),
                    })
                  }
                />
              </div>
            </div>
            <fieldset>
              <legend className={S_LABEL}>Features included</legend>
              <p className="-mt-1 mb-2 text-[13px] text-muted-foreground">
                Home, Requirements, Polls and Documents are in every plan. The rest are hidden from
                a group whose plan leaves them out, once Features by plan is turned on below.
              </p>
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
                    No longer offered. Groups already on it are not affected.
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
                {isPending ? 'Saving…' : 'Save plan'}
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
