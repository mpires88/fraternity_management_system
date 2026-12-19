import { notFound, redirect } from 'next/navigation'
import { EventsCalendar } from '@/components/events/events-calendar'
import { PageHeader } from '@/components/ui/page-header'
import { getCategoriesForGroupDal, getEventsWithCategoriesDal } from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'

export default async function EventsPage({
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

  const [events, categories] = await Promise.all([
    getEventsWithCategoriesDal(supabase, ctx.group.id),
    getCategoriesForGroupDal(supabase, ctx.group.id),
  ])

  return (
    <div className="p-8">
      <PageHeader
        title="Events"
        info="The group calendar showing all scheduled events. Switch between week, month, and list views. Filter by category using the dropdown."
      />
      <EventsCalendar events={events} categories={categories} />
    </div>
  )
}
