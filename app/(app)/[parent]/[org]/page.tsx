import { redirect } from 'next/navigation'
import { GroupPicker } from '@/components/home/group-picker'
import { getGroupPickerDataDal } from '@/dal/orgs'
import { createClient, getAuthUser } from '@/lib/supabase/server'

export default async function OrgLandingPage({
  params,
}: {
  params: Promise<{ parent: string; org: string }>
}) {
  const { parent: parentSlug, org: orgSlug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const data = await getGroupPickerDataDal(supabase, user.id, parentSlug, orgSlug)
  if (!data) redirect('/login')

  const { parentOrgName, orgName, groups } = data

  // If only one group, go straight there
  if (groups.length === 1) {
    redirect(`/${parentSlug}/${orgSlug}/${groups[0].slug}/dashboard`)
  }

  return (
    <GroupPicker
      parentOrgName={parentOrgName}
      orgName={orgName}
      basePath={`/${parentSlug}/${orgSlug}`}
      groups={groups}
    />
  )
}
