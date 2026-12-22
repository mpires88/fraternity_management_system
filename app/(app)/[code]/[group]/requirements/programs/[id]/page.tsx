import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ProgramReadiness } from '@/components/requirements/program-readiness'
import { getGroupContext } from '@/dal/group-context'
import { getMyRequirementAccessDal } from '@/dal/requirement-managers'
import { getProgramByIdDal } from '@/dal/requirement-programs'
import {
  getProgramReadinessDal,
  getTermNameDal,
  refreshAttendanceRatesDal,
} from '@/dal/requirements'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { buildReadiness } from '@/lib/utils/readiness'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

/** The readiness list of one program: admins, and the people who run it. */
export default async function ProgramReadinessPage({
  params,
}: {
  params: Promise<{ code: string; group: string; id: string }>
}) {
  const { code: orgCode, group: groupSlug, id } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()
  const isAdmin = resolvePermissionsFromContext(ctx).access_level === 'full'
  const requirementsHref = `/${orgCode}/${groupSlug}/requirements`

  const backLink = (
    <Link
      href={`${requirementsHref}?view=manage`}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6"
    >
      <ArrowLeft size={14} />
      Back to Requirements
    </Link>
  )
  const missing = (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      {backLink}
      <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
        <p className="text-sm font-semibold text-foreground">We could not find that program</p>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been removed, it belongs to a different group, or its readiness list is only
          for admins and the people who run it.
        </p>
      </div>
    </div>
  )

  const program = await getProgramByIdDal(supabase, id)
  // A program from another group must not open under this group's URL.
  if (!program || program.group_id !== ctx.group.id) return missing

  // Rates move as events end, with no write: recount before reading.
  await refreshAttendanceRatesDal(supabase, ctx.group.id)
  const [{ requirements, assignments }, access, termName] = await Promise.all([
    getProgramReadinessDal(supabase, id),
    getMyRequirementAccessDal(supabase),
    getTermNameDal(supabase, program.term_id),
  ])
  // Someone who is not an admin sees the requirements they run, nothing else.
  const visible = isAdmin ? requirements : requirements.filter((r) => access.runIds.includes(r.id))
  if (!isAdmin && visible.length === 0) return missing

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      {backLink}
      <ProgramReadiness
        program={program}
        termName={termName ?? ''}
        requirementCount={visible.length}
        partial={visible.length < requirements.length}
        people={buildReadiness(visible, assignments)}
        requirementsHref={requirementsHref}
      />
    </div>
  )
}
