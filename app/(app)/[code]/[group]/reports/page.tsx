import { notFound, redirect } from 'next/navigation'
import { TermReportView } from '@/components/reports/term-report-view'
import { getGroupContext } from '@/dal/group-context'
import { canViewTermReportDal, getReportTermsDal, getTermReportDal } from '@/dal/term-report'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { chapterTimeZone } from '@/lib/utils/settings'
import { defaultReportTerm } from '@/lib/utils/term-report'

/** The semester report: admins, the presiding officer and platform admins. */
export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; group: string }>
  searchParams: Promise<{ term?: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const { term: wanted } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()
  if (!(await canViewTermReportDal(supabase, ctx.group.id))) notFound()

  const terms = await getReportTermsDal(supabase, ctx.group.id)
  const today = dateInTimeZone(new Date(), chapterTimeZone(ctx.effectiveSettings))
  const term = terms.find((t) => t.id === wanted) ?? defaultReportTerm(terms, today)
  const report = term ? await getTermReportDal(supabase, ctx.group.id, term.id) : null

  return (
    <div className="p-4 md:p-8 max-w-[1100px] mx-auto">
      <TermReportView
        base={`/${orgCode}/${groupSlug}`}
        groupName={ctx.group.name}
        terms={terms.map((t) => ({ id: t.id, name: t.name }))}
        report={report}
        today={today}
      />
    </div>
  )
}
