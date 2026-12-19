import { notFound, redirect } from 'next/navigation'
import { ManageRequirements } from '@/components/requirements/manage-requirements'
import { MyRequirements } from '@/components/requirements/my-requirements'
import { PageHeader } from '@/components/ui/page-header'
import { SegmentedLinks } from '@/components/ui/segmented-links'
import { getGroupContext } from '@/dal/group-context'
import { getOtherTermsDal, getRoleTypeOptionsDal, getSubgroupOptionsDal } from '@/dal/lookups'
import { getPositionsForGroupDal } from '@/dal/positions'
import { getActiveTermDal } from '@/dal/recruitment'
import { getMyAssignments, getRequirementsForGroup } from '@/dal/requirements'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'

export default async function RequirementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ parent: string; org: string; group: string }>
  searchParams: Promise<{ view?: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug } = await params
  const { view: viewParam } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()
  const perms = resolvePermissionsFromContext(ctx)

  const activeTerm = await getActiveTermDal(supabase, ctx.group.id)

  if (!activeTerm) {
    return (
      <div className="p-8">
        <PageHeader
          title="Requirements"
          description="No active term. An officer needs to create and activate a term in Settings first."
        />
      </div>
    )
  }

  const isAdmin = perms.access_level === 'full'
  const view: 'mine' | 'manage' = isAdmin && viewParam === 'manage' ? 'manage' : 'mine'
  const base = `/${parentSlug}/${orgSlug}/${groupSlug}/requirements`
  // Deadlines are chapter dates: sort them into overdue / to do in chapter time
  const timeZone = chapterTimeZone(ctx.effectiveSettings)
  const today = dateInTimeZone(new Date(), timeZone)

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-6">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          Requirements
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">{activeTerm.name}</p>
      </div>
      {isAdmin && (
        <SegmentedLinks
          label="Requirements view"
          items={[
            { href: base, label: 'Mine', active: view === 'mine' },
            { href: `${base}?view=manage`, label: 'Manage', active: view === 'manage' },
          ]}
        />
      )}
    </div>
  )

  if (view === 'mine') {
    const assignments = await getMyAssignments(supabase, ctx.person.id, activeTerm.id)
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        {header}
        <div className="max-w-3xl">
          <MyRequirements assignments={assignments} today={today} timeZone={timeZone} />
        </div>
      </div>
    )
  }

  const [requirements, roleTypeRows, positionRows, subgroupRows, otherTerms] = await Promise.all([
    getRequirementsForGroup(supabase, ctx.group.id, activeTerm.id),
    getRoleTypeOptionsDal(supabase, ctx.group.id),
    getPositionsForGroupDal(supabase, ctx.group.id),
    getSubgroupOptionsDal(supabase, ctx.group.id),
    getOtherTermsDal(supabase, ctx.group.id, activeTerm.id),
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      {header}
      <ManageRequirements
        requirements={requirements}
        groupId={ctx.group.id}
        termId={activeTerm.id}
        termName={activeTerm.name}
        roleTypes={roleTypeRows.map((r) => ({ id: r.id, name: r.name }))}
        positions={positionRows.map((p) => ({ id: p.id, name: p.title }))}
        subgroups={subgroupRows}
        otherTerms={otherTerms}
      />
    </div>
  )
}
