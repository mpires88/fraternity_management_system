import { notFound, redirect } from 'next/navigation'
import { BudgetDetail, type PollSummary } from '@/components/budget/budget-detail'
import { getBudgetDetailDal } from '@/dal/budgets'
import { getCommentsForResource } from '@/dal/documents'
import { getGroupContext } from '@/dal/group-context'
import { getBallotsForPoll, getParticipantCount, getPollById, getPollOptions } from '@/dal/polls'
import { getActivePositionHoldersDal, getBudgetedPositionsDal } from '@/dal/positions'
import { getSpendingForProposalsDal } from '@/dal/reimbursements'
import { getSubgroupsByOrg } from '@/dal/subgroups'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { rollupSpending } from '@/lib/utils/budgets'
import { canManageFromContext } from '@/lib/utils/resolve-permissions'
import { calculateResults } from '@/lib/utils/voting/calculator'
import type { VoteData } from '@/lib/utils/voting/types'

export default async function BudgetDetailPage({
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

  const canManage = canManageFromContext(ctx, 'treasurer')

  const budget = await getBudgetDetailDal(supabase, id)
  if (!budget) redirect(`/${parentSlug}/${orgSlug}/${groupSlug}/budget`)

  const [positions, subgroups, holders, comments] = await Promise.all([
    getBudgetedPositionsDal(supabase, ctx.group.id),
    getSubgroupsByOrg(supabase, ctx.group.id),
    getActivePositionHoldersDal(supabase, ctx.group.id),
    getCommentsForResource(supabase, 'budget', id),
  ])

  const myPositionIds = holders
    .filter((h) => h.person_id === ctx.person.id)
    .map((h) => h.position_id)

  // Spent against the budget. RLS only returns the full picture to the
  // treasurer and to an area's own officer, so only load (and show) the
  // proposals this viewer can truly see spending for.
  const spendingProposalIds = budget.proposals
    .filter((p) => canManage || (!!p.position_id && myPositionIds.includes(p.position_id)))
    .map((p) => p.id)
  const spending =
    spendingProposalIds.length > 0
      ? rollupSpending(await getSpendingForProposalsDal(supabase, spendingProposalIds))
      : null

  // Linked-poll outcome, computed server-side so the page can show whether
  // the ratification vote passed without a round trip to the polls page
  let pollSummary: PollSummary | null = null
  if (budget.poll_id) {
    const poll = await getPollById(supabase, budget.poll_id)
    if (poll) {
      if (poll.status === 'closed') {
        // The poll was read with the viewer's own client and is closed;
        // tally with the service role because RLS hides other members'
        // votes on a secret ballot (see getBallotsForPoll)
        const admin = createServiceRoleClient()
        const [options, ballots, participantCount] = await Promise.all([
          getPollOptions(supabase, poll.id),
          getBallotsForPoll(admin, poll.id),
          getParticipantCount(admin, poll.id),
        ])
        const result = calculateResults(
          poll.voting_method,
          ballots as unknown as VoteData[],
          options.map((o) => o.id),
          participantCount,
          poll.quorum,
          poll.method_settings as { threshold?: number }
        )
        const approveOption = options.find((o) => o.label === 'Approve')
        const rejectOption = options.find((o) => o.label === 'Reject')
        pollSummary = {
          status: poll.status,
          passed: result.passed ?? false,
          approveCount: approveOption ? (result.tally?.[approveOption.id] ?? 0) : 0,
          rejectCount: rejectOption ? (result.tally?.[rejectOption.id] ?? 0) : 0,
        }
      } else {
        pollSummary = { status: poll.status, passed: null, approveCount: 0, rejectCount: 0 }
      }
    }
  }

  const basePath = `/${parentSlug}/${orgSlug}/${groupSlug}`

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <BudgetDetail
        budget={budget}
        canManage={canManage}
        personId={ctx.person.id}
        groupId={ctx.group.id}
        basePath={basePath}
        positions={positions.map((p) => ({ id: p.id, name: p.title }))}
        subgroups={subgroups.map((s) => ({ id: s.id, name: s.name }))}
        myPositionIds={myPositionIds}
        comments={comments}
        pollSummary={pollSummary}
        spending={spending}
        spendingProposalIds={spendingProposalIds}
      />
    </div>
  )
}
