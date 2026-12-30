import { notFound, redirect } from 'next/navigation'
import { StandingView } from '@/components/standing/standing-view'
import { getGroupContext } from '@/dal/group-context'
import { getPersonProfile } from '@/dal/person-profile'
import { getMemberStandingDal } from '@/dal/standing'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'

/** One member's standing, for the group's admins (and the member, who is sent to their own page). */
export default async function MemberStandingPage({
  params,
}: {
  params: Promise<{ code: string; group: string; id: string }>
}) {
  const { code: orgCode, group: groupSlug, id } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()
  const base = `/${orgCode}/${groupSlug}`
  if (id === ctx.person.id) redirect(`${base}/profile/standing`)
  // Only the member and the group's admins see a standing page.
  if (resolvePermissionsFromContext(ctx).access_level !== 'full') notFound()

  const profile = await getPersonProfile(supabase, id, ctx.group.id)
  if (!profile) notFound()
  const today = dateInTimeZone(new Date(), chapterTimeZone(ctx.effectiveSettings))
  const terms = await getMemberStandingDal(supabase, ctx.group.id, id, false, today)
  return (
    <div className="p-4 md:p-8 max-w-[900px] mx-auto">
      <StandingView
        terms={terms}
        name={profile.full_name}
        back={{ href: `${base}/members/${id}`, label: profile.full_name }}
      />
    </div>
  )
}
