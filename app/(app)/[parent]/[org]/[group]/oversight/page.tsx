import { notFound, redirect } from 'next/navigation'
import { OccupancyView } from '@/components/housing/occupancy-view'
import { OfficerList } from '@/components/members/officer-list'
import { AudienceControl } from '@/components/oversight/audience-control'
import { OverseerSettingsForm } from '@/components/oversight/overseer-settings-form'
import {
  OversightContracts,
  OversightEmpty,
  OversightHeader,
  OversightRoster,
  OversightTabs,
} from '@/components/oversight/oversight-views'
import { getGroupContext } from '@/dal/group-context'
import { getHousingTermsDal, getOccupancyDal } from '@/dal/housing'
import { type ContractPacketRollup, getContractPacketsDal } from '@/dal/housing-contracts'
import { getOfficerRosterDal } from '@/dal/officers'
import { getOverseenGroupsDal, getOversightRosterDal } from '@/dal/oversight'
import { holdsCurrentPositionDal } from '@/dal/positions'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { groupNamesFromContext } from '@/lib/utils/group-names'
import { countOfficers } from '@/lib/utils/officers'
import { oversightViews, pickOversightView } from '@/lib/utils/oversight-views'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone, overseerTierFromJson } from '@/lib/utils/settings'

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : null)

/**
 * What this group may see of the groups it oversees (PLAN 18.4): roster,
 * current officers, rooms and contract status. Read-only. For the overseeing
 * group's admins, and its current officers unless a relationship is set to
 * admins only — the database enforces both; this page only predicts it.
 */
export default async function OversightPage({
  params,
  searchParams,
}: {
  params: Promise<{ parent: string; org: string; group: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug } = await params
  const query = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()
  const isAdmin = resolvePermissionsFromContext(ctx).access_level === 'full'
  const base = `/${parentSlug}/${orgSlug}/${groupSlug}/oversight`
  const viewerName = groupNamesFromContext(ctx).short

  const [overseen, isOfficer] = await Promise.all([
    getOverseenGroupsDal(supabase, ctx.group.id),
    isAdmin ? true : holdsCurrentPositionDal(supabase, ctx.person.id, ctx.group.id),
  ])
  const visible = overseen.filter((o) => isAdmin || (isOfficer && o.audience === 'officers'))

  if (visible.length === 0) {
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto space-y-6">
        <OversightHeader viewerGroupName={viewerName} />
        <OversightEmpty title="Nothing to show">
          {overseen.length === 0
            ? `${viewerName} does not oversee another group, or you are not one of the people who can see it.`
            : `Only ${viewerName}'s admins can see the groups it oversees.`}
        </OversightEmpty>
      </div>
    )
  }

  const selected = visible.find((o) => o.groupId === one(query.group)) ?? visible[0]
  // Admins of an overseeing (not merely advising) group also get the
  // settings section, where they set and lock the other group's settings
  const canSetSettings = isAdmin && selected.canSetSettings
  const views: { key: string; label: string }[] = [
    ...oversightViews(selected.permissions),
    ...(canSetSettings ? [{ key: 'settings', label: 'Settings and locks' }] : []),
  ]
  const view =
    canSetSettings && one(query.view) === 'settings'
      ? 'settings'
      : (pickOversightView(selected.permissions, one(query.view)) ??
        (canSetSettings ? 'settings' : null))
  const tier = overseerTierFromJson(selected.settings as Record<string, unknown> | null)
  const href = (groupId: string, v?: string) => `${base}?group=${groupId}${v ? `&view=${v}` : ''}`

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto space-y-6">
      <OversightHeader
        viewerGroupName={viewerName}
        selectedName={selected.name}
        relationshipName={selected.relationshipName}
        viewOnly={view !== 'settings'}
      />

      {visible.length > 1 && (
        <OversightTabs
          label="Overseen groups"
          items={visible.map((o) => ({
            key: o.groupId,
            label: o.name,
            href: href(o.groupId),
            active: o === selected,
          }))}
        />
      )}

      {isAdmin && (
        <AudienceControl
          relationshipId={selected.relationshipId}
          audience={selected.audience}
          viewerGroupName={viewerName}
        />
      )}

      {views.length > 1 && (
        <OversightTabs
          segmented
          label="Sections"
          items={views.map((v) => ({
            key: v.key,
            label: v.label,
            href: href(selected.groupId, v.key),
            active: v.key === view,
          }))}
        />
      )}

      {view === null && (
        <OversightEmpty title="Nothing is shared">
          This relationship does not share a roster, officers or housing.
        </OversightEmpty>
      )}
      {view === 'settings' && (
        <OverseerSettingsForm
          key={selected.relationshipId}
          relationshipId={selected.relationshipId}
          groupName={selected.name}
          values={(tier?.values ?? {}) as Record<string, string | number>}
          locked={tier?.locked ?? {}}
        />
      )}
      {view === 'roster' && <RosterSection groupId={selected.groupId} />}
      {view === 'officers' && (
        <OfficersSection
          groupId={selected.groupId}
          today={dateInTimeZone(new Date(), chapterTimeZone(ctx.effectiveSettings))}
        />
      )}
      {view === 'housing' && (
        <HousingSection
          groupId={selected.groupId}
          organizationId={selected.organizationId}
          requestedTermId={one(query.term)}
        />
      )}
    </div>
  )
}

async function RosterSection({ groupId }: { groupId: string }) {
  return <OversightRoster members={await getOversightRosterDal(await createClient(), groupId)} />
}

async function OfficersSection({ groupId, today }: { groupId: string; today: string }) {
  const roster = await getOfficerRosterDal(await createClient(), groupId, today)
  const { filled, vacant } = countOfficers(roster.sections)
  return (
    <section className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {roster.term
          ? `${roster.term.name} · ${filled} filled${vacant > 0 ? `, ${vacant} open` : ''}`
          : 'No officers have been entered yet.'}
        {roster.term &&
          !roster.term.isActive &&
          ` · This is the most recent term with officers entered${
            roster.activeTermName ? `; none yet for ${roster.activeTermName}` : ''
          }.`}
      </p>
      <OfficerList sections={roster.sections} />
    </section>
  )
}

async function HousingSection({
  groupId,
  organizationId,
  requestedTermId,
}: {
  groupId: string
  organizationId: string
  requestedTermId: string | null
}) {
  const supabase = await createClient()
  const allTerms = await getHousingTermsDal(supabase, groupId)
  const terms = allTerms.map((t) => ({ id: t.id, name: t.name }))
  const activeTerm = allTerms.find((t) => t.status === 'active')
  const termId =
    (requestedTermId && terms.some((t) => t.id === requestedTermId) ? requestedTermId : null) ??
    activeTerm?.id ??
    terms[0]?.id
  if (!termId) {
    return <OversightEmpty title="No terms yet">This group has not set up a term.</OversightEmpty>
  }

  const facilities = await getOccupancyDal(supabase, organizationId, termId)
  const packets = (
    await Promise.all(facilities.map((f) => getContractPacketsDal(supabase, groupId, f.id, termId)))
  ).filter((p): p is ContractPacketRollup => p !== null)

  return (
    <section className="space-y-8">
      <OccupancyView
        facilities={facilities}
        canManage={false}
        members={[]}
        terms={terms}
        selectedTermId={termId}
        activeTermId={activeTerm?.id ?? null}
      />
      <OversightContracts packets={packets} />
    </section>
  )
}
