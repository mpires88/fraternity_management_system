import { notFound, redirect } from 'next/navigation'
import { ManageRequirements } from '@/components/requirements/manage-requirements'
import { MyRequirements } from '@/components/requirements/my-requirements'
import { PageHeader } from '@/components/ui/page-header'
import { getGroupContext } from '@/dal/group-context'
import { getOtherTermsDal, getRoleTypeOptionsDal, getSubgroupOptionsDal } from '@/dal/lookups'
import { getPositionsForGroupDal } from '@/dal/positions'
import { getActiveTermDal } from '@/dal/recruitment'
import { getMyAssignments, getRequirementsForGroup } from '@/dal/requirements'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function RequirementsPage({
  params,
}: {
  params: Promise<{ parent: string; org: string; group: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug } = await params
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

  const assignments = await getMyAssignments(supabase, ctx.person.id, activeTerm.id)

  let requirements: Awaited<ReturnType<typeof getRequirementsForGroup>> = []
  let roleTypes: { id: string; name: string }[] = []
  let positionsList: { id: string; name: string }[] = []
  let subgroupsList: { id: string; name: string }[] = []
  let otherTerms: { id: string; name: string }[] = []

  if (isAdmin) {
    requirements = await getRequirementsForGroup(supabase, ctx.group.id, activeTerm.id)

    const [roleTypeRows, positionRows, subgroupRows, otherTermRows] = await Promise.all([
      getRoleTypeOptionsDal(supabase, ctx.group.id),
      getPositionsForGroupDal(supabase, ctx.group.id),
      getSubgroupOptionsDal(supabase, ctx.group.id),
      getOtherTermsDal(supabase, ctx.group.id, activeTerm.id),
    ])

    roleTypes = roleTypeRows.map((r) => ({ id: r.id, name: r.name }))
    positionsList = positionRows.map((p) => ({ id: p.id, name: p.title }))
    subgroupsList = subgroupRows
    otherTerms = otherTermRows
  }

  return (
    <div className="p-8 space-y-10">
      <MyRequirements assignments={assignments} termName={activeTerm.name} />

      {isAdmin && (
        <div className="border-t border-border pt-8">
          <ManageRequirements
            requirements={requirements}
            groupId={ctx.group.id}
            termId={activeTerm.id}
            termName={activeTerm.name}
            roleTypes={roleTypes}
            positions={positionsList}
            subgroups={subgroupsList}
            otherTerms={otherTerms}
          />
        </div>
      )}
    </div>
  )
}
