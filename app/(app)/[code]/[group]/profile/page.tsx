import { notFound, redirect } from 'next/navigation'
import { ProfilePage } from '@/components/profile/profile-page'
import { getPersonAwardsDal } from '@/dal/awards'
import { getMyChangeRequests } from '@/dal/change-requests'
import { getGroupContext } from '@/dal/group-context'
import { getPersonActivitiesDal } from '@/dal/person-activities'
import { getPersonAddressesDal } from '@/dal/person-addresses'
import { getPersonProfile } from '@/dal/person-profile'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'

export default async function MyProfileRoute({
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

  const today = dateInTimeZone()
  const [profile, changeRequests, addresses, activities, awards] = await Promise.all([
    getPersonProfile(supabase, ctx.person.id, ctx.group.id),
    getMyChangeRequests(supabase, ctx.person.id),
    getPersonAddressesDal(supabase, ctx.person.id, today),
    getPersonActivitiesDal(supabase, ctx.person.id),
    getPersonAwardsDal(supabase, ctx.group.id, ctx.person.id),
  ])
  if (!profile) redirect('/login')

  return (
    <ProfilePage
      profile={profile}
      groupId={ctx.group.id}
      changeRequests={changeRequests}
      addresses={addresses}
      activities={activities}
      awards={awards}
      today={today}
    />
  )
}
