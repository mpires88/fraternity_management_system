import { GroupSubscriptionsManager } from '@/components/platform-admin/group-subscriptions-manager'
import { LapseSettingsCard, PeopleLimitCard } from '@/components/platform-admin/lapse-settings-card'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { PlansManager } from '@/components/platform-admin/plans-manager'
import {
  getLapseSettingsDal,
  getPeopleLimitEnabledDal,
  listGroupSubscriptionsDal,
  listPlansDal,
} from '@/dal/subscriptions'
import { createClient } from '@/lib/supabase/server'
import { peopleCovered } from '@/lib/utils/subscription'

export default async function SubscriptionsPage() {
  const supabase = await createClient()
  const [plans, rows, lapse, peopleLimit] = await Promise.all([
    listPlansDal(supabase),
    listGroupSubscriptionsDal(supabase),
    getLapseSettingsDal(supabase),
    getPeopleLimitEnabledDal(supabase),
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
      <PeopleLimitCard
        enabled={peopleLimit}
        overCount={
          rows.filter((r) => {
            const covered = peopleCovered(r)
            return covered != null && (r.people_count ?? 0) > covered
          }).length
        }
      />
    </div>
  )
}
