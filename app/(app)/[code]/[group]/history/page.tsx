import { notFound, redirect } from 'next/navigation'
import { ChapterHistory } from '@/components/history/chapter-history'
import { getAwardsDal } from '@/dal/awards'
import { getPastOfficersDal } from '@/dal/chapter-history'
import { getGroupContext } from '@/dal/group-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { buildHistory } from '@/lib/utils/chapter-history'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

/** The group's history: officers of every term and awards of every year. Open to its members. */
export default async function HistoryPage({
  params,
}: {
  params: Promise<{ code: string; group: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()

  const [officers, awards] = await Promise.all([
    getPastOfficersDal(supabase, ctx.group.id),
    getAwardsDal(supabase, ctx.group.id),
  ])
  const base = `/${orgCode}/${groupSlug}`
  return (
    <div className="p-4 md:p-8 max-w-[1000px] mx-auto">
      <ChapterHistory
        base={base}
        groupName={ctx.group.name}
        years={buildHistory(officers, awards)}
        memberBase={resolvePermissionsFromContext(ctx).can_view_roster ? `${base}/members` : null}
      />
    </div>
  )
}
