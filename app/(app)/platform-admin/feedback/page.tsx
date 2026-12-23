import { FeedbackManager } from '@/components/platform-admin/feedback-manager'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { listPlatformFeedbackDal } from '@/dal/feedback'
import { createClient } from '@/lib/supabase/server'
import { statusCounts } from '@/lib/utils/feedback'

/** What users have sent from the Feedback panel, for the platform admin to track. */
export default async function FeedbackPage() {
  const supabase = await createClient()
  const items = (await listPlatformFeedbackDal(supabase)) ?? []
  const counts = statusCounts(items)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feedback"
        description={
          items.length === 0
            ? 'Ideas, rough edges and bugs sent by members from any page.'
            : `${counts.new} new and ${counts.open} open, of ${counts.all} sent. Only platform admins see this; the sender is not shown a status.`
        }
      />
      <FeedbackManager items={items} />
    </div>
  )
}
