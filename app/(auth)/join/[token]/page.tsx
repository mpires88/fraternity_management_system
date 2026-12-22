import Link from 'next/link'
import { JoinRequestForm } from '@/components/join/join-request-form'
import { AUTH_BUTTON, AuthShell } from '@/components/shared/auth-shell'
import { getJoinLinkInfoDal } from '@/dal/join-requests'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { publicGroupName } from '@/lib/utils/group-names'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * A group's open link (Phase 24.2): someone the chapter cannot reach by a
 * stored email asks to be matched to their profile. Read with the service
 * role, since the visitor has no account; only the group's name leaves.
 */
export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const info = UUID.test(token) ? await getJoinLinkInfoDal(createServiceRoleClient(), token) : null

  if (!info) {
    return (
      <AuthShell>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          This link is not open
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          It may have been turned off or replaced. Ask one of your chapter&apos;s officers for the
          current one.
        </p>
        <Link href="/login" className={`${AUTH_BUTTON} mt-8`}>
          Go to sign in
        </Link>
      </AuthShell>
    )
  }

  const chapter = publicGroupName({
    groupName: info.is_primary ? info.group_name : (info.primary_group_name ?? ''),
    isPrimary: true,
    orgName: info.org_name,
    legalName: info.legal_name,
    parentName: info.parent_name,
  })
  return (
    <AuthShell>
      <JoinRequestForm
        token={token}
        groupName={info.is_primary ? chapter : info.group_name}
        groupContext={info.is_primary ? null : chapter}
      />
    </AuthShell>
  )
}
