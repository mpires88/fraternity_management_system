import { redirect } from 'next/navigation'
import { GroupPicker } from '@/components/home/group-picker'
import { FeedbackButton } from '@/components/layout/feedback-panel'
import { getGroupPickerDataDal } from '@/dal/orgs'
import { createClient, getAuthUser } from '@/lib/supabase/server'

export default async function OrgLandingPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: orgCode } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const data = await getGroupPickerDataDal(supabase, user.id, orgCode)
  if (!data) redirect('/login')

  const { parentOrgName, orgName, groups } = data

  // If only one group, go straight there
  if (groups.length === 1) {
    redirect(`/${orgCode}/${groups[0].slug}/dashboard`)
  }

  return (
    <>
      <GroupPicker
        parentOrgName={parentOrgName}
        orgName={orgName}
        basePath={`/${orgCode}`}
        groups={groups}
      />
      <FeedbackButton groupId={null} floating />
    </>
  )
}
