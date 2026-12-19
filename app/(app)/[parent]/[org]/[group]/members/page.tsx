import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { InviteMemberButton } from '@/components/members/invite-member-dialog'
import { MembersTable } from '@/components/members/members-table'
import { buttonVariants } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { getGroupContext } from '@/dal/group-context'
import { getRoleTypeOptionsDal } from '@/dal/lookups'
import { getMembersByOrg } from '@/dal/members'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function MembersPage({
  params,
}: {
  params: Promise<{ parent: string; org: string; group: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()
  const perms = resolvePermissionsFromContext(ctx)

  if (!perms.can_view_roster) {
    return (
      <div className="p-8">
        <p className="text-muted-foreground">
          You don&apos;t have permission to view the member roster.
        </p>
      </div>
    )
  }

  const members = await getMembersByOrg(supabase, ctx.group.id)

  const roleTypes = await getRoleTypeOptionsDal(supabase, ctx.group.id)

  const canInvite = perms.access_level === 'full'

  return (
    <div className="p-8">
      <PageHeader
        title="Members"
        description={`${members.length} member${members.length !== 1 ? 's' : ''}`}
        info="View and search the full roster. Click any member to see their profile, role history, and requirement status."
      >
        <Link
          href={`/${parentSlug}/${orgSlug}/${groupSlug}/members/family-lines`}
          className={buttonVariants({ variant: 'outline' })}
        >
          Family lines
        </Link>
        {canInvite && (
          <InviteMemberButton
            membershipTypes={
              (roleTypes ?? []) as {
                id: string
                name: string
                slug: string
                is_default: boolean | null
              }[]
            }
          />
        )}
      </PageHeader>

      <MembersTable
        members={members}
        parentSlug={parentSlug}
        orgSlug={orgSlug}
        groupSlug={groupSlug}
      />
    </div>
  )
}
