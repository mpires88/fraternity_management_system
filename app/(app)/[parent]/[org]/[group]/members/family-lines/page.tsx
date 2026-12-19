import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { FamilyLinesView, type LinePerson } from '@/components/members/family-lines'
import { buttonVariants } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { getGroupContext } from '@/dal/group-context'
import { getMembersByOrg } from '@/dal/members'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { buildFamilyLines } from '@/lib/utils/family-lines'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function FamilyLinesPage({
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
  const base = `/${parentSlug}/${orgSlug}/${groupSlug}`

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
  const people: LinePerson[] = members.map((m) => ({
    id: m.person_id,
    bigId: m.person.big_id,
    full_name: m.person.full_name,
    nickname: m.person.nickname,
    profile_photo: m.person.profile_photo,
    detail: m.role_type?.name ?? '',
    grad_year: m.person.expected_grad_year,
    initiated: !!m.person.initiation_date,
  }))
  // Founders cannot be marked yet (needs supabase/proposed/founder_flag.sql),
  // so every line start shows as a gap to officers for now.
  const data = buildFamilyLines(people)

  return (
    <div className="p-8">
      <PageHeader
        title="Family lines"
        description={`${data.lines.length} line${data.lines.length !== 1 ? 's' : ''}`}
        info="Each line runs from its first big brother down through his littles, shown by nickname. Hover over someone for his name and class year. Nicknames and big brothers are set on a member's profile."
      >
        <Link href={`${base}/members`} className={buttonVariants({ variant: 'outline' })}>
          Back to the roster
        </Link>
      </PageHeader>
      <FamilyLinesView data={data} base={base} showGaps={perms.access_level === 'full'} />
    </div>
  )
}
