import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { MyRequirementDetail } from '@/components/requirements/my-requirement-detail'
import { RequirementDetailView } from '@/components/requirements/requirement-detail'
import { getEventCategoryDal } from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import { getMyExcuseRequestsDal, getPendingExcuseRequestsDal } from '@/dal/requirement-excuses'
import { getMyRequirementAccessDal, getRequirementManagersDal } from '@/dal/requirement-managers'
import { getProgramByIdDal, getRequirementProgramIdsDal } from '@/dal/requirement-programs'
import {
  getAttendanceRateDetailDal,
  getAttendanceRateSummaryDal,
  getMyAssignmentForRequirement,
  getPendingEntriesForRequirement,
  getProgressEntries,
  getRequirementById,
  getRequirementDetail,
  refreshAttendanceRatesDal,
} from '@/dal/requirements'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { joinNames, resolveRequirementAccess } from '@/lib/utils/requirement-access'
import { effectiveManagerNames } from '@/lib/utils/requirement-programs'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'

export default async function RequirementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; group: string; id: string }>
  searchParams: Promise<{ view?: string }>
}) {
  const { code: orgCode, group: groupSlug, id } = await params
  const { view: viewParam } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()
  const perms = resolvePermissionsFromContext(ctx)

  const base = `/${orgCode}/${groupSlug}`

  const requirement = await getRequirementById(supabase, id)
  // A requirement from another group must not open under this group's URL.
  if (!requirement || requirement.group_id !== ctx.group.id) {
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
          <p className="text-sm font-semibold text-foreground">
            We could not find that requirement
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            It may have been removed, or it belongs to a different group.
          </p>
          <Link
            href={`${base}/requirements`}
            className="mt-4 inline-block text-sm font-semibold text-brand hover:underline"
          >
            Back to Requirements
          </Link>
        </div>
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

  // The program it is part of, if any (Phase 20.3).
  const programId = (await getRequirementProgramIdsDal(supabase, [id]))[id]
  const program = programId ? await getProgramByIdDal(supabase, programId) : null
  const programInfo = program
    ? { name: program.name, firmness: program.firmness, earns_label: program.earns_label }
    : null

  // Members see the requirement and their own standing on it; admins and
  // the people who run it (Phase 20.1) get the everyone-at-once view below.
  const access = resolveRequirementAccess(
    id,
    perms.access_level === 'full',
    await getMyRequirementAccessDal(supabase)
  )
  // `?view=mine` lets someone who runs it see their own part, where they can
  // ask to be excused like anyone else.
  // An attendance rate changes as events end, with no write: recount first.
  const isRate = requirement.kind === 'attendance_rate'
  let rateCategoryName: string | null = null
  if (isRate) {
    const [, category] = await Promise.all([
      refreshAttendanceRatesDal(supabase, ctx.group.id),
      requirement.rate_category_id
        ? getEventCategoryDal(supabase, requirement.rate_category_id)
        : null,
    ])
    rateCategoryName = category?.name ?? null
  }
  if (!access.canRun || viewParam === 'mine') {
    const assignment = await getMyAssignmentForRequirement(supabase, ctx.person.id, id)
    const [entries, excuseRequests, rate] = await Promise.all([
      assignment && requirement.kind === 'quota' ? getProgressEntries(supabase, assignment.id) : [],
      assignment ? getMyExcuseRequestsDal(supabase, ctx.person.id, [assignment.id]) : [],
      assignment && isRate ? getAttendanceRateDetailDal(supabase, assignment.id) : null,
    ])
    const timeZone = chapterTimeZone(ctx.effectiveSettings)
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        {backLink}
        <MyRequirementDetail
          requirement={requirement}
          program={programInfo}
          assignment={assignment}
          entries={entries}
          rate={rate}
          rateCategoryName={rateCategoryName}
          excuseRequest={excuseRequests[0]}
          everyoneHref={access.canRun ? `${base}/requirements/${id}` : undefined}
          today={dateInTimeZone(new Date(), timeZone)}
          timeZone={timeZone}
        />
      </div>
    )
  }

  const [allRows, pendingEntries, excuseRequests, managers, rateSummary] = await Promise.all([
    getRequirementDetail(supabase, id),
    getPendingEntriesForRequirement(supabase, id),
    getPendingExcuseRequestsDal(supabase, id),
    getRequirementManagersDal(supabase, [id]),
    isRate ? getAttendanceRateSummaryDal(supabase, id) : undefined,
  ])
  // People who left the audience before finishing: kept, but they do not count.
  const assignees = allRows.filter((a) => !a.voided_at)
  const voided = allRows.filter((a) => a.voided_at)

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      {backLink}

      <RequirementDetailView
        requirement={requirement}
        assignees={assignees}
        voided={voided}
        pendingEntries={pendingEntries}
        excuseRequests={excuseRequests}
        program={programInfo}
        runBy={joinNames(
          effectiveManagerNames(
            managers.map((m) => m.name),
            program
          ).names
        )}
        viewerPersonId={ctx.person.id}
        isAdmin={access.canAdmin}
        canExcuse={access.canEdit}
        myPartHref={`${base}/requirements/${id}?view=mine`}
        rateSummary={rateSummary}
        rateCategoryName={rateCategoryName}
      />
    </div>
  )
}
