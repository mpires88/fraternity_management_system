import { notFound, redirect } from 'next/navigation'
import { ChapterHistory } from '@/components/history/chapter-history'
import { getAwardsDal } from '@/dal/awards'
import { canEditHistoryDal, getHistoryOptionsDal, getPastOfficersDal } from '@/dal/chapter-history'
import { getGroupContext } from '@/dal/group-context'
import { getGroupPersonNamesDal } from '@/dal/members'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { buildHistory } from '@/lib/utils/chapter-history'
import { dateInTimeZone } from '@/lib/utils/dates'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'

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

  const today = dateInTimeZone(new Date(), chapterTimeZone(ctx.effectiveSettings))
  const [officers, awards, canEdit] = await Promise.all([
    getPastOfficersDal(supabase, ctx.group.id),
    getAwardsDal(supabase, ctx.group.id),
    canEditHistoryDal(supabase, ctx.group.id),
  ])
  // Only an admin's page loads the roster and the lists for the "add" window.
  const [options, people] = canEdit
    ? await Promise.all([
        getHistoryOptionsDal(supabase, ctx.group.id, today),
        getGroupPersonNamesDal(supabase, ctx.group.id),
      ])
    : [null, []]
  const roster = [...new Map(people.map((p) => [p.id, p])).values()].sort((a, b) =>
    a.full_name.localeCompare(b.full_name)
  )
  const base = `/${orgCode}/${groupSlug}`
  return (
    <div className="p-4 md:p-8 max-w-[1000px] mx-auto">
      <ChapterHistory
        base={base}
        groupName={ctx.group.name}
        years={buildHistory(officers, awards)}
        editor={options ? { options, people: roster } : null}
        today={today}
        memberBase={resolvePermissionsFromContext(ctx).can_view_roster ? `${base}/members` : null}
      />
    </div>
  )
}
