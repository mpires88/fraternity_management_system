import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { MyRequirementDetail } from '@/components/requirements/my-requirement-detail'
import { RequirementDetailView } from '@/components/requirements/requirement-detail'
import { getGroupContext } from '@/dal/group-context'
import {
  getMyAssignmentForRequirement,
  getPendingEntriesForRequirement,
  getProgressEntries,
  getRequirementById,
  getRequirementDetail,
} from '@/dal/requirements'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'

export default async function RequirementDetailPage({
  params,
}: {
  params: Promise<{ parent: string; org: string; group: string; id: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug, id } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()
  const perms = resolvePermissionsFromContext(ctx)

  const base = `/${parentSlug}/${orgSlug}/${groupSlug}`

  const requirement = await getRequirementById(supabase, id)
  // A requirement from another group must not open under this group's URL.
  if (!requirement || requirement.group_id !== ctx.group.id) {
    return (
      <div className="p-4 md:p-8">
        <p className="text-muted-foreground">Requirement not found.</p>
      </div>
    )
  }

  const backLink = (
    <Link
      href={`${base}/requirements`}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6"
    >
      <ArrowLeft size={14} />
      Back to Requirements
    </Link>
  )

  // Members see the requirement and their own standing on it; only admins
  // get the everyone-at-once view below.
  if (perms.access_level !== 'full') {
    const assignment = await getMyAssignmentForRequirement(supabase, ctx.person.id, id)
    const entries =
      assignment && requirement.kind === 'quota'
        ? await getProgressEntries(supabase, assignment.id)
        : []
    const timeZone = chapterTimeZone(ctx.effectiveSettings)
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        {backLink}
        <MyRequirementDetail
          requirement={requirement}
          assignment={assignment}
          entries={entries}
          today={dateInTimeZone(new Date(), timeZone)}
          timeZone={timeZone}
        />
      </div>
    )
  }

  const [assignees, pendingEntries] = await Promise.all([
    getRequirementDetail(supabase, id),
    getPendingEntriesForRequirement(supabase, id),
  ])

  return (
    <div className="p-8">
      {backLink}

      <RequirementDetailView
        requirement={requirement}
        assignees={assignees}
        pendingEntries={pendingEntries}
      />
    </div>
  )
}
