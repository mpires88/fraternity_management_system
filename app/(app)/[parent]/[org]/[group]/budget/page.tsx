import { notFound, redirect } from 'next/navigation'
import { BudgetList } from '@/components/budget/budget-list'
import { getBudgetsForGroupDal } from '@/dal/budgets'
import { getGroupContext } from '@/dal/group-context'
import { getParentGroupsDal } from '@/dal/lookups'
import { getActiveTermDal } from '@/dal/recruitment'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { canManageFromContext } from '@/lib/utils/resolve-permissions'

export default async function BudgetPage({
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

  const canManage = canManageFromContext(ctx, 'treasurer')

  const activeTerm = await getActiveTermDal(supabase, ctx.group.id)

  if (!activeTerm) {
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground mb-6">
          Budget
        </h1>
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="text-[15px] font-semibold text-foreground">No active term</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            Budgets are kept per term. An officer needs to create and activate a term first.
          </p>
        </div>
      </div>
    )
  }

  const budgets = await getBudgetsForGroupDal(supabase, ctx.group.id, activeTerm.id)

  const relatedGroups = await getParentGroupsDal(supabase, ctx.group.id)

  const basePath = `/${parentSlug}/${orgSlug}/${groupSlug}`

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <BudgetList
        budgets={budgets}
        canManage={canManage}
        basePath={basePath}
        termId={activeTerm.id}
        termName={activeTerm.name}
        relatedGroups={relatedGroups}
      />
    </div>
  )
}
