import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import {
  CaughtUp,
  ChapterCard,
  ChapterOverview,
  ComingUp,
  NeedsAttention,
  ReceiptButton,
  RecentDocuments,
  SummaryCards,
  ViewSwitch,
  WaitingForOfficer,
} from '@/components/home/home-sections'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { WaitingOnYou } from '@/components/home/waiting-on-you'
import { InstallHint } from '@/components/pwa/install-hint'
import { getDashboardData, getMyOpenPollsDal } from '@/dal/dashboard'
import { getDocumentsForGroup } from '@/dal/documents'
import { getGroupContext } from '@/dal/group-context'
import {
  getMyPendingSignaturesDal,
  getReceiptsToReviewDal,
  getSubmissionsToVerifyDal,
} from '@/dal/home-screen'
import { getMyAssignments, getRequirementsForGroup } from '@/dal/requirements'
import { getMyWaitingItemsDal } from '@/dal/todo'
import { PRODUCT_NAME } from '@/lib/constants/product'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { isEnabled } from '@/lib/utils/features'
import { groupNamesFromContext } from '@/lib/utils/group-names'
import { bucketChecklist, comingUp, nextDeadline, summarizeChapter } from '@/lib/utils/home'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'
import { reachableItems, waitingRows, waitingSummary } from '@/lib/utils/todo'

const DOC_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  in_review: 'In review',
  approved: 'Approved',
  archived: 'Archived',
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/**
 * Home. Everyone opens to their own checklist ("Mine"). Group admins also get
 * a "Chapter" view: what is waiting on them and who is behind.
 */
export default async function DashboardPage({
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

  const { person, group } = ctx
  const primaryRole = ctx.roles[0]
  const base = `/${orgCode}/${groupSlug}`
  const isAdmin = resolvePermissionsFromContext(ctx).access_level === 'full'
  const view: 'mine' | 'chapter' = isAdmin && viewParam === 'chapter' ? 'chapter' : 'mine'
  const receiptsOn = isEnabled(group, 'budget')
  // Deadlines are chapter dates: bucket and label them in chapter time (Phase 19)
  const timeZone = chapterTimeZone(ctx.effectiveSettings)
  const today = dateInTimeZone(new Date(), timeZone)

  const dash = await getDashboardData(supabase, group.id)
  const termId = dash.currentTerm?.id ?? null

  const [
    assignments,
    openPolls,
    documents,
    signatures,
    requirements,
    submissions,
    receipts,
    waitingItems,
  ] = await Promise.all([
    termId ? getMyAssignments(supabase, person.id, termId) : Promise.resolve([]),
    getMyOpenPollsDal(supabase, group.id, person.id),
    getDocumentsForGroup(supabase, group.id),
    getMyPendingSignaturesDal(supabase, group.id, person.id),
    // Officer-only data: RLS would return nothing to a member anyway —
    // skipping the queries keeps the member's home fast.
    isAdmin && termId ? getRequirementsForGroup(supabase, group.id, termId) : Promise.resolve([]),
    isAdmin && termId ? getSubmissionsToVerifyDal(supabase, group.id, termId) : Promise.resolve([]),
    isAdmin && receiptsOn ? getReceiptsToReviewDal(supabase, group.id) : Promise.resolve([]),
    // What is waiting on me as an officer, admin or committee member (Phase 27.1)
    getMyWaitingItemsDal(supabase, group.id),
  ])
  const waiting = waitingRows(
    reachableItems(waitingItems, group.features as Record<string, boolean> | null),
    today,
    timeZone
  )

  const buckets = bucketChecklist(assignments, today, timeZone)
  const summary = summarizeChapter(requirements, today, timeZone)
  const waitingCount = submissions.length + receipts.length

  const upcoming = comingUp(buckets, openPolls, timeZone)
  const nothingOpen =
    buckets.overdue.length +
      signatures.length +
      upcoming.length +
      buckets.waiting.length +
      waiting.length ===
    0

  const firstName = person.nickname ?? person.full_name.split(' ')[0]
  const standing =
    primaryRole && primaryRole.statusDefinition.slug !== 'active'
      ? `${primaryRole.roleType.name} (${primaryRole.statusDefinition.name.toLowerCase()})`
      : primaryRole?.roleType.name
  const recentDocuments = documents.slice(0, 3).map((doc) => ({
    id: doc.id,
    title: doc.title,
    detail: `${DOC_STATUS_LABELS[doc.status] ?? doc.status} · ${fmtDate(doc.created_at)}`,
  }))

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-6">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Home
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5 truncate">
            {[firstName, standing, dash.currentTerm?.name].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && <ViewSwitch base={base} view={view} waitingCount={waitingCount} />}
          {view === 'mine' && (
            <Link href={`${base}/todo`} className={`${PILL} ${PILL_QUIET}`}>
              To do
            </Link>
          )}
          {receiptsOn && <ReceiptButton base={base} />}
        </div>
      </div>

      {view === 'mine' && <InstallHint productName={PRODUCT_NAME} />}

      {view === 'mine' && (
        <div className="mb-7">
          <SummaryCards
            base={base}
            done={buckets.doneCount}
            total={buckets.total}
            next={nextDeadline(upcoming)}
            waiting={
              isAdmin || waiting.length > 0
                ? { count: waiting.length, summary: waitingSummary(waiting) }
                : null
            }
            today={today}
          />
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 items-start">
        <div className="space-y-7 min-w-0">
          {view === 'chapter' ? (
            <ChapterOverview
              base={base}
              summary={summary}
              submissions={submissions}
              receipts={receipts}
              showReceipts={receiptsOn}
              today={today}
              timeZone={timeZone}
            />
          ) : nothingOpen ? (
            <CaughtUp hasAssignments={buckets.total > 0} />
          ) : (
            <>
              <WaitingOnYou rows={waiting} base={base} limit={5} />
              <NeedsAttention
                overdue={buckets.overdue}
                signatures={signatures}
                base={base}
                today={today}
                timeZone={timeZone}
              />
              <ComingUp items={upcoming} base={base} today={today} />
              <WaitingForOfficer rows={buckets.waiting} base={base} />
            </>
          )}
        </div>

        <div className="space-y-7 min-w-0">
          <ChapterCard
            base={base}
            title={groupNamesFromContext(ctx).short}
            counts={dash.memberCounts}
            officers={dash.currentOfficers}
          />
          <RecentDocuments base={base} documents={recentDocuments} />
        </div>
      </div>
    </div>
  )
}
