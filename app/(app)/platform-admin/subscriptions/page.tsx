import { GroupSubscriptionsManager } from '@/components/platform-admin/group-subscriptions-manager'
import { LapseSettingsCard } from '@/components/platform-admin/lapse-settings-card'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { PlansManager } from '@/components/platform-admin/plans-manager'
import { getLapseSettingsDal, listGroupSubscriptionsDal, listPlansDal } from '@/dal/subscriptions'
import { createClient } from '@/lib/supabase/server'

export default async function SubscriptionsPage() {
  const supabase = await createClient()
  const [plans, rows, lapse] = await Promise.all([
    listPlansDal(supabase),
    listGroupSubscriptionsDal(supabase),
    getLapseSettingsDal(supabase),
  ])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscriptions"
        description="The plans on offer and what each group is on. Nothing is charged yet. A status limits a group only if you turn that on under Overdue payments."
      />
      <GroupSubscriptionsManager rows={rows} plans={plans} />
      <PlansManager plans={plans} />
      <LapseSettingsCard
        enabled={lapse.enabled}
        readOnlyDays={lapse.readOnlyDays}
        lockDays={lapse.lockDays}
        overdueCount={
          rows.filter((r) => r.status === 'past_due' || r.status === 'cancelled').length
        }
      />
    </div>
  )
}
