import { Calendar, FileText, Vote } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import {
  ChapterOverview,
  MyChecklist,
  ProgressCard,
  ReceiptButton,
  ViewSwitch,
  WaitingBanner,
} from '@/components/home/home-sections'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { getDashboardData, getMyOpenPollsDal } from '@/dal/dashboard'
import { getDocumentsForGroup } from '@/dal/documents'
import { getGroupContext } from '@/dal/group-context'
import {
  getMyPendingSignaturesDal,
  getReceiptsToReviewDal,
  getSubmissionsToVerifyDal,
} from '@/dal/home-screen'
import { getMyAssignments, getRequirementsForGroup } from '@/dal/requirements'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { isEnabled } from '@/lib/utils/features'
import { bucketChecklist, summarizeChapter } from '@/lib/utils/home'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'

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
  params: Promise<{ parent: string; org: string; group: string }>
  searchParams: Promise<{ view?: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug } = await params
  const { view: viewParam } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()

  const { person, group } = ctx
  const primaryRole = ctx.roles[0]
  const base = `/${parentSlug}/${orgSlug}/${groupSlug}`
  const isAdmin = resolvePermissionsFromContext(ctx).access_level === 'full'
  const view: 'mine' | 'chapter' = isAdmin && viewParam === 'chapter' ? 'chapter' : 'mine'
  const receiptsOn = isEnabled(group, 'budget')
  // Deadlines are chapter dates: bucket and label them in chapter time (Phase 19)
  const timeZone = chapterTimeZone(ctx.effectiveSettings)
  const today = dateInTimeZone(new Date(), timeZone)

  const dash = await getDashboardData(supabase, group.id)
  const termId = dash.currentTerm?.id ?? null

  const [assignments, openPolls, documents, signatures, requirements, submissions, receipts] =
    await Promise.all([
      termId ? getMyAssignments(supabase, person.id, termId) : Promise.resolve([]),
      getMyOpenPollsDal(supabase, group.id, person.id),
      getDocumentsForGroup(supabase, group.id),
      getMyPendingSignaturesDal(supabase, group.id, person.id),
      // Officer-only data: RLS would return nothing to a member anyway —
      // skipping the queries keeps the member's home fast.
      isAdmin && termId ? getRequirementsForGroup(supabase, group.id, termId) : Promise.resolve([]),
      isAdmin && termId
        ? getSubmissionsToVerifyDal(supabase, group.id, termId)
        : Promise.resolve([]),
      isAdmin && receiptsOn ? getReceiptsToReviewDal(supabase, group.id) : Promise.resolve([]),
    ])

  const buckets = bucketChecklist(assignments, today, timeZone)
  const summary = summarizeChapter(requirements, today, timeZone)
  const waitingCount = submissions.length + receipts.length

  const currentMemberTotal =
    dash.memberCounts.active + dash.memberCounts.candidate + dash.memberCounts.away
  const memberSegments = [
    { label: 'Active', count: dash.memberCounts.active, color: 'bg-success' },
    { label: 'Candidates', count: dash.memberCounts.candidate, color: 'bg-info' },
    { label: 'Away', count: dash.memberCounts.away, color: 'bg-muted-foreground' },
  ]
  const recentDocuments = documents.slice(0, 3)

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground truncate">
            Hi, {person.nickname ?? person.full_name.split(' ')[0]}
          </h1>
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            {primaryRole && (
              <Badge variant="secondary" className="gap-1.5 px-2.5 py-1">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: primaryRole.roleType.color ?? 'var(--brand)' }}
                />
                {primaryRole.roleType.name}
                {primaryRole.statusDefinition.slug !== 'active' && (
                  <span className="text-muted-foreground capitalize">
                    · {primaryRole.statusDefinition.name}
                  </span>
                )}
              </Badge>
            )}
            {dash.currentTerm && (
              <Badge variant="outline" className="gap-1.5 px-2.5 py-1">
                <Calendar size={12} />
                {dash.currentTerm.name}
              </Badge>
            )}
          </div>
        </div>
        {receiptsOn && <ReceiptButton base={base} />}
      </div>

      {isAdmin && (
        <div className="mb-4">
          <ViewSwitch base={base} view={view} waitingCount={waitingCount} />
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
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
          ) : (
            <>
              <ProgressCard
                done={buckets.doneCount}
                total={buckets.total}
                termName={dash.currentTerm?.name ?? null}
              />
              {isAdmin && <WaitingBanner base={base} count={waitingCount} />}
              {openPolls.length > 0 && (
                <section>
                  <h2 className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground mb-2 px-1">
                    Votes open
                  </h2>
                  <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                    {openPolls.map((p) => (
                      <li key={p.id} className="flex items-center gap-3 px-3.5 py-3">
                        <Vote size={18} className="text-info shrink-0" aria-hidden="true" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-semibold text-foreground truncate">
                            {p.title}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {p.closes_at ? `Closes ${fmtDate(p.closes_at)}` : 'Open poll'}
                          </span>
                        </span>
                        <Link
                          href={`${base}/polls`}
                          className="inline-flex items-center rounded-full px-3.5 py-1.5 text-[13px] font-semibold bg-brand text-brand-foreground hover:bg-brand-hover"
                        >
                          Vote
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <MyChecklist
                buckets={buckets}
                signatures={signatures}
                base={base}
                today={today}
                timeZone={timeZone}
              />
            </>
          )}
        </div>

        {/* Rail: membership + recent documents */}
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-0">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-foreground">Membership</p>
                <Link
                  href={`${base}/members`}
                  className="text-[11.5px] font-medium text-brand hover:underline"
                >
                  Roster →
                </Link>
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-2xl font-semibold tabular-nums">{currentMemberTotal}</span>
                <span className="text-xs text-muted-foreground">current members</span>
              </div>
              {currentMemberTotal > 0 && (
                <div
                  className="flex gap-0.5 h-2.5 rounded-full overflow-hidden mb-3"
                  role="img"
                  aria-label={memberSegments
                    .map((s) => `${s.count} ${s.label.toLowerCase()}`)
                    .join(', ')}
                >
                  {memberSegments
                    .filter((s) => s.count > 0)
                    .map((s) => (
                      <div key={s.label} className={s.color} style={{ flexGrow: s.count }} />
                    ))}
                </div>
              )}
              <div className="space-y-1.5">
                {memberSegments.map((s) => (
                  <div key={s.label} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span className={`w-2 h-2 rounded-[3px] ${s.color}`} />
                      {s.label}
                    </span>
                    <span className="font-semibold tabular-nums">{s.count}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-border mt-3 pt-2.5 text-xs">
                <span className="text-muted-foreground">
                  +{' '}
                  <span className="font-semibold text-foreground tabular-nums">
                    {dash.memberCounts.alumni}
                  </span>{' '}
                  alumni
                </span>
                {dash.currentOfficers.length > 0 && (
                  <span className="text-muted-foreground tabular-nums">
                    {dash.currentOfficers.length} officers
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {dash.currentOfficers.length > 0 && (
            <Card>
              <CardContent className="pt-0">
                <p className="text-xs font-semibold text-foreground mb-1">Current officers</p>
                <div className="divide-y divide-border">
                  {dash.currentOfficers.slice(0, 6).map((o) => (
                    <Link
                      key={`${o.person_id}-${o.position_title}`}
                      href={`${base}/members/${o.person_id}`}
                      className="flex items-center justify-between gap-2 py-2 group"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-brand/10 grid place-items-center text-[11px] font-medium text-brand shrink-0">
                          {o.person_name.charAt(0)}
                        </span>
                        <span className="text-[12.5px] text-foreground truncate group-hover:text-brand transition-colors">
                          {o.person_name}
                        </span>
                      </span>
                      <span className="text-[11.5px] text-muted-foreground shrink-0">
                        {o.position_title}
                      </span>
                    </Link>
                  ))}
                </div>
                {dash.currentOfficers.length > 6 && (
                  <Link
                    href={`${base}/officers`}
                    className="block text-[11.5px] font-medium text-brand hover:underline pt-2"
                  >
                    All {dash.currentOfficers.length} officers →
                  </Link>
                )}
              </CardContent>
            </Card>
          )}

          {recentDocuments.length > 0 && (
            <Card>
              <CardContent className="pt-0">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-foreground">Recent documents</p>
                  <Link
                    href={`${base}/documents`}
                    className="text-[11.5px] font-medium text-brand hover:underline"
                  >
                    All →
                  </Link>
                </div>
                <div className="divide-y divide-border">
                  {recentDocuments.map((doc) => (
                    <Link
                      key={doc.id}
                      href={`${base}/documents/${doc.id}`}
                      className="flex items-center gap-2.5 py-2.5 group"
                    >
                      <FileText size={14} className="text-muted-foreground shrink-0" />
                      <span className="flex-1 min-w-0">
                        <span className="block text-[12.5px] font-medium text-foreground truncate group-hover:text-brand transition-colors">
                          {doc.title}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          {DOC_STATUS_LABELS[doc.status] ?? doc.status} · {fmtDate(doc.created_at)}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
