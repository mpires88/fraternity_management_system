import { notFound, redirect } from 'next/navigation'
import { SubgroupDetailView } from '@/components/subgroups/subgroup-detail'
import { getGroupContext } from '@/dal/group-context'
import { getMembersByOrg } from '@/dal/members'
import { getPositionsForGroupDal } from '@/dal/positions'
import { getMyManagedSubgroupIdsDal, getSubgroupBySlug } from '@/dal/subgroups'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function SubgroupDetailPage({
  params,
}: {
  params: Promise<{ code: string; group: string; slug: string }>
}) {
  const { code: orgCode, group: groupSlug, slug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()

  const subgroup = await getSubgroupBySlug(supabase, ctx.group.id, slug)
  if (!subgroup) notFound()

  const perms = resolvePermissionsFromContext(ctx)
  const canAdmin = perms.access_level === 'full'
  // An archived subgroup is for admins only (to bring it back).
  if (subgroup.archived_at && !canAdmin) notFound()
  // Admins, the office that leads it, the rush chair for a new member class.
  const canManage = canAdmin || (await getMyManagedSubgroupIdsDal(supabase)).includes(subgroup.id)

  const [roster, positions] = await Promise.all([
    canManage ? getMembersByOrg(supabase, ctx.group.id) : [],
    canAdmin ? getPositionsForGroupDal(supabase, ctx.group.id) : [],
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <SubgroupDetailView
        subgroup={subgroup}
        base={`/${orgCode}/${groupSlug}`}
        canManage={canManage}
        canAdmin={canAdmin}
        positions={positions.map((p) => ({ id: p.id, title: p.title }))}
        roster={roster.map((m) => ({ person_id: m.person.id, full_name: m.person.full_name }))}
        terminology={ctx.group.terminology}
      />
    </div>
  )
}
