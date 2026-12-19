import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { OccupancyView } from '@/components/housing/occupancy-view'
import { OfficerList } from '@/components/members/officer-list'
import { AudienceControl } from '@/components/oversight/audience-control'
import { OverseerSettingsForm } from '@/components/oversight/overseer-settings-form'
import { PageHeader } from '@/components/ui/page-header'
import { getGroupContext } from '@/dal/group-context'
import { getHousingTermsDal, getOccupancyDal } from '@/dal/housing'
import { type ContractPacketRollup, getContractPacketsDal } from '@/dal/housing-contracts'
import { getOfficerRosterDal } from '@/dal/officers'
import { getOverseenGroupsDal, getOversightRosterDal } from '@/dal/oversight'
import { holdsCurrentPositionDal } from '@/dal/positions'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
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

  const [overseen, isOfficer] = await Promise.all([
    getOverseenGroupsDal(supabase, ctx.group.id),
    isAdmin ? true : holdsCurrentPositionDal(supabase, ctx.person.id, ctx.group.id),
  ])
  const visible = overseen.filter((o) => isAdmin || (isOfficer && o.audience === 'officers'))

  if (visible.length === 0) {
    return (
      <div className="p-8">
        <PageHeader title="Oversight" description="Nothing to show" />
        <p className="text-sm text-muted-foreground">
          {overseen.length === 0
            ? `${ctx.group.name} does not oversee another group, or you are not one of the people who can see it.`
            : `Only ${ctx.group.name}'s admins can see the groups it oversees.`}
        </p>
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
  const tab = (active: boolean) =>
    `px-3 py-1.5 text-sm rounded-lg transition-colors ${
      active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
    }`

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        title="Oversight"
        description={`${selected.name} · ${selected.relationshipName.toLowerCase()} relationship`}
        info={`What ${ctx.group.name} can see of the groups it oversees. Their records are view only.`}
      />

      {visible.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Overseen groups">
          {visible.map((o) => (
            <Link key={o.groupId} href={href(o.groupId)} className={tab(o === selected)}>
              {o.name}
            </Link>
          ))}
        </nav>
      )}

      {isAdmin && (
        <AudienceControl
          relationshipId={selected.relationshipId}
          audience={selected.audience}
          viewerGroupName={ctx.group.name}
        />
      )}

      {views.length > 1 && (
        <nav className="flex flex-wrap gap-2 border-b border-border pb-3" aria-label="Sections">
          {views.map((v) => (
            <Link key={v.key} href={href(selected.groupId, v.key)} className={tab(v.key === view)}>
              {v.label}
            </Link>
          ))}
        </nav>
      )}

      {view === null && (
        <p className="text-sm text-muted-foreground">
          This relationship does not share a roster, officers or housing.
        </p>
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
  const members = await getOversightRosterDal(await createClient(), groupId)
  if (members.length === 0)
    return <p className="text-sm text-muted-foreground">No members to show.</p>
  return (
    <section className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {members.length} member{members.length !== 1 ? 's' : ''}
      </p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Role</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Email</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.membershipId} className="border-t border-border">
                <td className="px-3 py-2">{m.name}</td>
                <td className="px-3 py-2 text-muted-foreground">{m.role}</td>
                <td className="px-3 py-2 text-muted-foreground">{m.status}</td>
                <td className="px-3 py-2">
                  {m.email ? (
                    <a href={`mailto:${m.email}`} className="hover:underline">
                      {m.email}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

async function OfficersSection({ groupId, today }: { groupId: string; today: string }) {
  const roster = await getOfficerRosterDal(await createClient(), groupId, today)
  const { filled, vacant } = countOfficers(roster.sections)
  return (
    <section className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {roster.term
          ? `${roster.term.name} · ${filled} filled${vacant > 0 ? `, ${vacant} vacant` : ''}`
          : 'No officers have been entered yet.'}
        {roster.term &&
          !roster.term.isActive &&
          ` — the most recent term with officers entered${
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
  if (!termId) return <p className="text-sm text-muted-foreground">No terms yet.</p>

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
      <div className="space-y-4">
        <h2 className="text-base font-semibold">Housing contracts</h2>
        {packets.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No contracts have been sent for this term.
          </p>
        )}
        {packets.map((p) => (
          <div key={`${p.facility_name}-${p.created_at}`} className="space-y-2">
            <p className="text-sm">
              {p.facility_name} · {p.term_name} —{' '}
              <span className="text-muted-foreground">
                {p.fully_signed_count} of {p.total} fully signed
              </span>
            </p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Resident</th>
                    <th className="px-3 py-2 font-medium">Room</th>
                    <th className="px-3 py-2 font-medium">Resident</th>
                    <th className="px-3 py-2 font-medium">House manager</th>
                  </tr>
                </thead>
                <tbody>
                  {p.residents.map((r) => (
                    <tr key={r.package_id} className="border-t border-border">
                      <td className="px-3 py-2">{r.person_name}</td>
                      <td className="px-3 py-2 text-muted-foreground">{r.room_name}</td>
                      <td className="px-3 py-2">
                        {r.resident_signed
                          ? 'Signed'
                          : r.resident_status === 'declined'
                            ? 'Declined'
                            : 'Not signed'}
                      </td>
                      <td className="px-3 py-2">{r.manager_signed ? 'Signed' : 'Not signed'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
