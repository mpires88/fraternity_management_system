import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ComingUp, NeedsAttention, WaitingForOfficer } from '@/components/home/home-sections'
import { WaitingOnYou } from '@/components/home/waiting-on-you'
import { getDashboardData, getMyOpenPollsDal } from '@/dal/dashboard'
import { getGroupContext } from '@/dal/group-context'
import { getMyPendingSignaturesDal } from '@/dal/home-screen'
import { getMyAssignments } from '@/dal/requirements'
import { getMyWaitingItemsDal } from '@/dal/todo'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { bucketChecklist, comingUp } from '@/lib/utils/home'
import { chapterTimeZone } from '@/lib/utils/settings'
import { reachableItems, waitingRows } from '@/lib/utils/todo'

/**
 * To do (Phase 27.1): everything open for the signed-in person in this
 * group, in two lists. "What I owe" is their own requirements, votes and
 * signatures; "Waiting on you" is what they hold up for others as an
 * officer, admin or committee member. Read-only: every line links to the
 * page where the work is done.
 */
export default async function TodoPage({
  params,
}: {
  params: Promise<{ code: string; group: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()

  const { person, group } = ctx
  const base = `/${orgCode}/${groupSlug}`
  const timeZone = chapterTimeZone(ctx.effectiveSettings)
  const today = dateInTimeZone(new Date(), timeZone)
  const termId = (await getDashboardData(supabase, group.id)).currentTerm?.id ?? null

  const [assignments, openPolls, signatures, waitingItems] = await Promise.all([
    termId ? getMyAssignments(supabase, person.id, termId) : Promise.resolve([]),
    getMyOpenPollsDal(supabase, group.id, person.id),
    getMyPendingSignaturesDal(supabase, group.id, person.id),
    getMyWaitingItemsDal(supabase, group.id),
  ])
  const buckets = bucketChecklist(assignments, today, timeZone)
  const upcoming = comingUp(buckets, openPolls, timeZone)
  const waiting = waitingRows(
    reachableItems(waitingItems, group.features as Record<string, boolean> | null),
    today,
    timeZone
  )
  const owed = buckets.overdue.length + signatures.length + upcoming.length
  const nothing = owed + buckets.waiting.length + waiting.length === 0

  return (
    <div className="p-4 md:p-8 max-w-[860px] mx-auto">
      <Link
        href={`${base}/dashboard`}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Home
      </Link>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-tight text-foreground">
        To do
      </h1>
      <p className="mt-0.5 mb-7 text-sm text-muted-foreground">
        {nothing
          ? 'Nothing is open for you right now.'
          : [
              owed > 0 && `${owed} for you to do`,
              waiting.length > 0 && `${waiting.length} waiting on you`,
              buckets.waiting.length > 0 && `${buckets.waiting.length} with an officer`,
            ]
              .filter(Boolean)
              .join(' · ')}
      </p>

      {nothing ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-[15px] font-semibold text-foreground">You’re all caught up</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Requirements, votes, signatures and anything waiting on you as an officer show up here.
          </p>
        </div>
      ) : (
        <div className="space-y-9">
          {waiting.length > 0 && <WaitingOnYou rows={waiting} base={base} />}
          {owed + buckets.waiting.length > 0 && (
            <div className="space-y-7">
              {waiting.length > 0 && (
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
                  What I owe
                </h2>
              )}
              <NeedsAttention
                overdue={buckets.overdue}
                signatures={signatures}
                base={base}
                today={today}
                timeZone={timeZone}
              />
              <ComingUp items={upcoming} base={base} today={today} />
              <WaitingForOfficer rows={buckets.waiting} base={base} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
