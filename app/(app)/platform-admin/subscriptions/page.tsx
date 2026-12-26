import { GroupSubscriptionsManager } from '@/components/platform-admin/group-subscriptions-manager'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { PlansManager } from '@/components/platform-admin/plans-manager'
import { listGroupSubscriptionsDal, listPlansDal } from '@/dal/subscriptions'
import { createClient } from '@/lib/supabase/server'

export default async function SubscriptionsPage() {
  const supabase = await createClient()
  const [plans, rows] = await Promise.all([
    listPlansDal(supabase),
    listGroupSubscriptionsDal(supabase),
  ])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscriptions"
        description="The plans on offer and what each group is on. A record only for now: nothing is charged, and no group is limited by its status."
      />
      <GroupSubscriptionsManager rows={rows} plans={plans} />
      <PlansManager plans={plans} />
    </div>
  )
}
