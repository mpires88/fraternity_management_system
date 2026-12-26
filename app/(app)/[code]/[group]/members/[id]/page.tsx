import { notFound, redirect } from 'next/navigation'
import { MemberProfileView } from '@/components/members/member-profile-view'
import { getPersonAwardsDal } from '@/dal/awards'
import { getGroupContext } from '@/dal/group-context'
import { getRoleTypeOptionsDal, getStatusOptionsDal } from '@/dal/lookups'
import { getMemberLoginStatesDal } from '@/dal/members'
import { getPersonActivitiesDal } from '@/dal/person-activities'
import { getPersonAddressesDal } from '@/dal/person-addresses'
import { getPersonProfile } from '@/dal/person-profile'
import { getSendableEmailsDal } from '@/dal/platform-settings'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function MemberProfilePage({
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
  const perms = resolvePermissionsFromContext(ctx)
  if (!perms.can_view_roster) notFound()

  const profile = await getPersonProfile(supabase, id, ctx.group.id)
  if (!profile) notFound()

  // Addresses are for the person and the group's admins (RLS returns nothing
  // to anyone else, so the card is hidden rather than shown empty).
  const isSelf = profile.id === ctx.person.id
  const isAdmin = perms.access_level === 'full'
  const today = dateInTimeZone()

  const [roleTypes, statusDefs, addresses, logins, sendable, activities, awards] =
    await Promise.all([
      getRoleTypeOptionsDal(supabase, ctx.group.id),
      getStatusOptionsDal(supabase, ctx.group.id),
      isSelf || isAdmin ? getPersonAddressesDal(supabase, id, today) : null,
      isAdmin && !isSelf ? getMemberLoginStatesDal(supabase, ctx.group.id) : [],
      isAdmin && !isSelf ? getSendableEmailsDal(supabase) : null,
      getPersonActivitiesDal(supabase, id),
      getPersonAwardsDal(supabase, ctx.group.id, id),
    ])
  const login = logins.find((l) => l.person_id === profile.id)

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <MemberProfileView
        profile={profile}
        base={`/${orgCode}/${groupSlug}`}
        isSelf={isSelf}
        isAdmin={isAdmin}
        roleTypes={(roleTypes ?? []) as { id: string; name: string; slug: string }[]}
        statusDefinitions={
          (statusDefs ?? []) as { id: string; name: string; slug: string; is_base: boolean }[]
        }
        addresses={addresses}
        activities={activities}
        awards={awards}
        today={today}
        canRecover={ctx.isPlatformAdmin}
        canEmailInvites={sendable?.invite_emails === true}
        login={
          login ? { state: login.state, hasOpenInvite: login.invite_expires_at != null } : null
        }
      />
    </div>
  )
}
