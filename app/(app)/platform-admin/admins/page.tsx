import { redirect } from 'next/navigation'
import { AdminsManager } from '@/components/platform-admin/admins-manager'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { listPlatformAdmins } from '@/dal/platform-admin'
import { createClient, getAuthUser } from '@/lib/supabase/server'

export default async function AdminsPage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const admins = await listPlatformAdmins(supabase)

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Administrators"
        description={`${admins.length} ${admins.length === 1 ? 'person has' : 'people have'} full access to every chapter on the platform. The last administrator can never be removed.`}
      />

      <AdminsManager
        admins={admins.map((a) => ({ id: a.id, email: a.email, created_at: a.created_at }))}
        myUserId={user.id}
      />
    </div>
  )
}
