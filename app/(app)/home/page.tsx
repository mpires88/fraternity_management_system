import { redirect } from 'next/navigation'
import { OrganizationPicker } from '@/components/home/group-picker'
import { FeedbackButton } from '@/components/layout/feedback-panel'
import { getMyOrganizationsDal } from '@/dal/orgs'
import { isPlatformAdmin } from '@/lib/auth/org-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'

export default async function HomePage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const orgs = await getMyOrganizationsDal(supabase, user.id)

  if (orgs.length === 0) {
    const isAdmin = await isPlatformAdmin(supabase)
    if (isAdmin) redirect('/platform-admin')
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-lg font-semibold text-foreground">No chapter access</h1>
          <p className="text-sm text-muted-foreground mt-2">
            You don&apos;t belong to any chapter yet. Contact your chapter admin to get an invite.
          </p>
        </div>
      </div>
    )
  }

  if (orgs.length === 1) {
    const org = orgs[0]
    const basePath = `/${org.code}`
    redirect(org.groups.length === 1 ? `${basePath}/${org.groups[0].slug}/dashboard` : basePath)
  }

  return (
    <>
      <OrganizationPicker orgs={orgs} />
      <FeedbackButton groupId={null} floating />
    </>
  )
}
