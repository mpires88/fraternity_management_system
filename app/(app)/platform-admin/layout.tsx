import { redirect } from 'next/navigation'
import { FeedbackButton, FeedbackPanel } from '@/components/layout/feedback-panel'
import { PlatformNav, PlatformNavBar } from '@/components/platform-admin/platform-nav'
import { countNewFeedbackDal } from '@/dal/feedback'
import { isPlatformAdmin } from '@/lib/auth/org-context'
import { createClient } from '@/lib/supabase/server'

export default async function PlatformAdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const isAdmin = await isPlatformAdmin(supabase)
  if (!isAdmin) redirect('/')
  const newFeedback = await countNewFeedbackDal(supabase)

  return (
    <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
      <PlatformNav newFeedback={newFeedback} />
      <PlatformNavBar newFeedback={newFeedback} />
      <main className="relative min-h-0 flex-1 overflow-y-auto bg-background">
        <div className="mx-auto max-w-[1240px] p-4 md:p-8">{children}</div>
      </main>
      <FeedbackPanel groupId={null} />
      <FeedbackButton groupId={null} floating className="md:hidden" />
    </div>
  )
}
