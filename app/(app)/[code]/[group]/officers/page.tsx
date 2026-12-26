import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { OfficerList } from '@/components/members/officer-list'
import { getGroupContext } from '@/dal/group-context'
import { getOfficerRosterDal } from '@/dal/officers'
import { canViewTermReportDal } from '@/dal/term-report'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { countOfficers } from '@/lib/utils/officers'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'
import { chapterTimeZone } from '@/lib/utils/settings'

/**
 * Who holds which office (PLAN 18.5). Open to every member of the group —
 * officers change each term and members need to know who to ask.
 */
export default async function OfficersPage({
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
  const perms = resolvePermissionsFromContext(ctx)
  const base = `/${orgCode}/${groupSlug}`

  const today = dateInTimeZone(new Date(), chapterTimeZone(ctx.effectiveSettings))
  const [roster, canReport] = await Promise.all([
    getOfficerRosterDal(supabase, ctx.group.id, today),
    canViewTermReportDal(supabase, ctx.group.id),
  ])
  const { filled, vacant } = countOfficers(roster.sections)
  const description = roster.term
    ? `${roster.term.name} · ${filled} filled${vacant > 0 ? `, ${vacant} open` : ''}`
    : 'No officers have been entered yet.'

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Officers
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {description}
            {roster.term && ' · Who holds each position, and how to reach them.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`${base}/history`} className={`${PILL} ${PILL_QUIET}`}>
            Past officers
          </Link>
          <Link href={`${base}/officers/notes`} className={`${PILL} ${PILL_QUIET}`}>
            Transition notes
          </Link>
          {canReport && (
            <Link href={`${base}/reports`} className={`${PILL} ${PILL_QUIET}`}>
              Semester report
            </Link>
          )}
          {perms.access_level === 'full' && (
            <Link href={`${base}/admin?tab=positions`} className={`${PILL} ${PILL_QUIET}`}>
              Change officers in Settings
            </Link>
          )}
        </div>
      </div>
      {roster.term && !roster.term.isActive && (
        <p className="mb-6 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-foreground">
          <span className="font-semibold">These are the officers for {roster.term.name}</span>, the
          most recent term with officers entered.
          {roster.activeTermName && ` None have been entered for ${roster.activeTermName} yet.`}
        </p>
      )}
      <OfficerList
        sections={roster.sections}
        memberBase={perms.can_view_roster ? `${base}/members` : undefined}
      />
    </div>
  )
}
