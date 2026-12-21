import { notFound, redirect } from 'next/navigation'
import { SubgroupDetailView } from '@/components/subgroups/subgroup-detail'
import { getGroupContext } from '@/dal/group-context'
import { getMembersByOrg } from '@/dal/members'
import { getSubgroupBySlug } from '@/dal/subgroups'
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
  const canManage = perms.access_level === 'full'

  const roster = canManage ? await getMembersByOrg(supabase, ctx.group.id) : []

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <SubgroupDetailView
        subgroup={subgroup}
        base={`/${orgCode}/${groupSlug}`}
        canManage={canManage}
        roster={roster.map((m) => ({ person_id: m.person.id, full_name: m.person.full_name }))}
        terminology={ctx.group.terminology}
      />
    </div>
  )
}
