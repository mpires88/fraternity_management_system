import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { FamilyLinesView, type LinePerson } from '@/components/members/family-lines'
import { NoRosterAccess } from '@/components/members/member-styles'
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

  if (!perms.can_view_roster) return <NoRosterAccess />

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
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <Link
        href={`${base}/members`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-5 transition-colors"
      >
        <ArrowLeft size={14} aria-hidden="true" /> All members
      </Link>
      <div className="mb-6">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          Family lines
        </h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          {data.lines.length} line{data.lines.length !== 1 ? 's' : ''} · Each line runs from its
          first big brother down through his littles, shown by nickname. Point at someone to see his
          name and class year.
        </p>
      </div>
      <FamilyLinesView data={data} base={base} showGaps={perms.access_level === 'full'} />
    </div>
  )
}
