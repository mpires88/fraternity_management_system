import { notFound, redirect } from 'next/navigation'
import { ChangeProposals } from '@/components/requirements/change-proposals'
import { EntriesToConfirm } from '@/components/requirements/entries-to-confirm'
import { ManageRequirements } from '@/components/requirements/manage-requirements'
import { MyRequirements } from '@/components/requirements/my-requirements'
import { MyReviewCase } from '@/components/requirements/my-review-case'
import { PageHeader } from '@/components/ui/page-header'
import { SegmentedLinks } from '@/components/ui/segmented-links'
import { getEventCategoriesDal } from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import {
  getOtherTermsDal,
  getRoleTypeOptionsDal,
  getStatusOptionsDal,
  getSubgroupOptionsDal,
} from '@/dal/lookups'
import { getPositionsForGroupDal } from '@/dal/positions'
import { getActiveTermDal } from '@/dal/recruitment'
import { getMyExcuseRequestsDal } from '@/dal/requirement-excuses'
import { getMyRequirementAccessDal, getRequirementManagersDal } from '@/dal/requirement-managers'
import { getProgramsForGroupDal, getRequirementProgramIdsDal } from '@/dal/requirement-programs'
import { getChangeContextDal, getChangeProposalsDal } from '@/dal/requirement-proposals'
import {
  getMyReviewCasesDal,
  getReviewCasesDal,
  runReviewReferralsDal,
} from '@/dal/requirement-review'
import {
  getEntriesAwaitingMeDal,
  getMyAssignments,
  getRequirementsForGroup,
  refreshAttendanceRatesDal,
} from '@/dal/requirements'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { latestExcuseByAssignment } from '@/lib/utils/requirement-excuses'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone, reviewCommitteeSubgroupId } from '@/lib/utils/settings'

export default async function RequirementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; group: string }>
  searchParams: Promise<{ view?: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const { view: viewParam } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()
  const perms = resolvePermissionsFromContext(ctx)

  const activeTerm = await getActiveTermDal(supabase, ctx.group.id)

  if (!activeTerm) {
    return (
      <div className="p-8">
        <PageHeader
          title="Requirements"
          description="No active term. An officer needs to create and activate a term in Settings first."
        />
      </div>
    )
  }

  const isAdmin = perms.access_level === 'full'
  // Officers and committee members who run a requirement get the second tab
  // too, limited to the ones they run (Phase 20.1).
  const myAccess = await getMyRequirementAccessDal(supabase)
  // An attendance rate changes as events end, with no write: recount before
  // anything is read. It does nothing in a group with no such requirement.
  await refreshAttendanceRatesDal(supabase, ctx.group.id)
  // The review committee (Phase 20.10): refer what is overdue past the grace
  // period. It does nothing when the group has no committee or nothing changed.
  const hasReview = reviewCommitteeSubgroupId(ctx.effectiveSettings) !== null
  if (hasReview) await runReviewReferralsDal(supabase, ctx.group.id)
  const [reviewList, myReview] = hasReview
    ? await Promise.all([
        getReviewCasesDal(supabase, ctx.group.id),
        getMyReviewCasesDal(supabase, ctx.group.id),
      ])
    : [null, { committee_name: null, cases: [] }]
  const openCases = reviewList?.cases.filter((c) => c.status === 'open').length ?? 0
  const allRequirements = await getRequirementsForGroup(supabase, ctx.group.id, activeTerm.id)
  const requirements = isAdmin
    ? allRequirements
    : allRequirements.filter((r) => myAccess.runIds.includes(r.id))
  const canManage = isAdmin || requirements.length > 0
  const view: 'mine' | 'manage' = canManage && viewParam === 'manage' ? 'manage' : 'mine'
  const base = `/${orgCode}/${groupSlug}/requirements`
  // Deadlines are chapter dates: sort them into overdue / to do in chapter time
  const timeZone = chapterTimeZone(ctx.effectiveSettings)
  const today = dateInTimeZone(new Date(), timeZone)

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-6">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          Requirements
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">{activeTerm.name}</p>
      </div>
      {(canManage || reviewList) && (
        <SegmentedLinks
          label="Requirements view"
          items={[
            { href: base, label: 'Mine', active: view === 'mine' },
            ...(canManage
              ? [
                  {
                    href: `${base}?view=manage`,
                    label: isAdmin ? 'Manage' : 'I run',
                    active: view === 'manage',
                  },
                ]
              : []),
            ...(reviewList
              ? [{ href: `${base}/review`, label: 'Review', active: false, count: openCases }]
              : []),
          ]}
        />
      )}
    </div>
  )

  // Changes waiting for approval (Phase 20.5b): shown in either view to the
  // people who may see them. The functions answer with nothing for anyone else.
  const [proposals, changeContext] = await Promise.all([
    getChangeProposalsDal(supabase, ctx.group.id, activeTerm.id),
    getChangeContextDal(supabase, ctx.group.id),
  ])
  const changeProposals = (
    <ChangeProposals
      proposals={proposals}
      viewer={{
        personId: ctx.person.id,
        isAdmin,
        isPresiding: changeContext.is_presiding,
        isBoardVoter: changeContext.is_board_voter,
      }}
      voterIds={changeContext.voter_ids}
      hasPresidingOfficer={changeContext.has_presiding_officer}
    />
  )

  if (view === 'mine') {
    const assignments = await getMyAssignments(supabase, ctx.person.id, activeTerm.id)
    const [programs, programIdByRequirement] = await Promise.all([
      getProgramsForGroupDal(supabase, ctx.group.id, activeTerm.id),
      getRequirementProgramIdsDal(
        supabase,
        assignments.map((a) => a.requirement_id)
      ),
    ])
    const excuses = latestExcuseByAssignment(
      await getMyExcuseRequestsDal(
        supabase,
        ctx.person.id,
        assignments.map((a) => a.id)
      )
    )
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        {header}
        <div className="max-w-3xl">
          <MyReviewCase
            cases={myReview.cases}
            committeeName={myReview.committee_name}
            timeZone={timeZone}
          />
          <EntriesToConfirm entries={await getEntriesAwaitingMeDal(supabase, ctx.group.id)} />
          {changeProposals}
          <MyRequirements
            assignments={assignments}
            programs={programs}
            programIdByRequirement={programIdByRequirement}
            excuses={excuses}
            today={today}
            timeZone={timeZone}
          />
        </div>
      </div>
    )
  }

  const [
    managers,
    allPrograms,
    programIdByRequirement,
    roleTypeRows,
    statusRows,
    positionRows,
    subgroupRows,
    otherTerms,
    eventCategories,
  ] = await Promise.all([
    getRequirementManagersDal(
      supabase,
      requirements.map((r) => r.id)
    ),
    // Every term's programs: this term's to show, the others' to copy from.
    getProgramsForGroupDal(supabase, ctx.group.id),
    getRequirementProgramIdsDal(
      supabase,
      requirements.map((r) => r.id)
    ),
    getRoleTypeOptionsDal(supabase, ctx.group.id),
    getStatusOptionsDal(supabase, ctx.group.id),
    getPositionsForGroupDal(supabase, ctx.group.id),
    getSubgroupOptionsDal(supabase, ctx.group.id),
    getOtherTermsDal(supabase, ctx.group.id, activeTerm.id),
    getEventCategoriesDal(supabase, ctx.group.id),
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      {header}
      {changeProposals}
      <ManageRequirements
        requirements={requirements}
        proposedIds={proposals.filter((p) => p.status === 'pending').map((p) => p.requirement_id)}
        managers={managers}
        programs={allPrograms.filter((p) => p.term_id === activeTerm.id)}
        programIdByRequirement={programIdByRequirement}
        otherTermPrograms={allPrograms
          .filter((p) => p.term_id !== activeTerm.id)
          .map((p) => ({ id: p.id, name: p.name, term_id: p.term_id }))}
        isAdmin={isAdmin}
        chairedIds={myAccess.chairedIds}
        groupId={ctx.group.id}
        termId={activeTerm.id}
        termName={activeTerm.name}
        roleTypes={roleTypeRows.map((r) => ({ id: r.id, name: r.name }))}
        statuses={statusRows.map((s) => ({ id: s.id, name: s.name }))}
        positions={positionRows.map((p) => ({ id: p.id, name: p.title }))}
        subgroups={subgroupRows}
        eventCategories={eventCategories.map((c) => ({
          id: c.id,
          name: c.name,
          archived: Boolean(c.archived_at),
        }))}
        otherTerms={otherTerms}
      />
    </div>
  )
}
