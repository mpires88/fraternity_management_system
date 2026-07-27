import { redirect } from 'next/navigation'
import { AdminsManager } from '@/components/platform-admin/admins-manager'
import { listPlatformAdmins } from '@/dal/platform-admin'
import { createClient, getAuthUser } from '@/lib/supabase/server'

export default async function AdminsPage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const admins = await listPlatformAdmins(supabase)

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Platform Admins</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {admins.length} super user{admins.length !== 1 ? 's' : ''} with full platform access.
          Invite by email or revoke — the last admin can never be removed.
        </p>
      </div>

      <AdminsManager
        admins={admins.map((a) => ({ id: a.id, email: a.email, created_at: a.created_at }))}
        myUserId={user.id}
      />
    </div>
  )
}
