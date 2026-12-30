import { notFound, redirect } from 'next/navigation'
import { StandingView } from '@/components/standing/standing-view'
import { getGroupContext } from '@/dal/group-context'
import { getMemberStandingDal } from '@/dal/standing'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { chapterTimeZone } from '@/lib/utils/settings'

/** The signed-in member's own standing in this group. */
export default async function MyStandingPage({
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
  const terms = await getMemberStandingDal(supabase, ctx.group.id, ctx.person.id, true, today)
  return (
    <div className="p-4 md:p-8 max-w-[900px] mx-auto">
      <StandingView
        terms={terms}
        name={null}
        back={{ href: `/${orgCode}/${groupSlug}/profile`, label: 'My profile' }}
      />
    </div>
  )
}
