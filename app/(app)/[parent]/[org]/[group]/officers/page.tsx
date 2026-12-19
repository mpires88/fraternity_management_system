import { notFound, redirect } from 'next/navigation'
import { OfficerList } from '@/components/members/officer-list'
import { PageHeader } from '@/components/ui/page-header'
import { getGroupContext } from '@/dal/group-context'
import { getOfficerRosterDal } from '@/dal/officers'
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

  const today = dateInTimeZone(new Date(), chapterTimeZone(ctx.effectiveSettings))
  const roster = await getOfficerRosterDal(supabase, ctx.group.id, today)
  const { filled, vacant } = countOfficers(roster.sections)
  const description = roster.term
    ? `${roster.term.name} · ${filled} filled${vacant > 0 ? `, ${vacant} vacant` : ''}`
    : 'No officers have been entered yet'

  return (
    <div className="p-8">
      <PageHeader
        title="Officers"
        description={description}
        info="Who holds each position this term, and how to reach them. Admins assign officers in Settings."
      />
      {roster.term && !roster.term.isActive && (
        <p className="mb-6 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          These are the officers on record for {roster.term.name}, the most recent term with
          officers entered.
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
