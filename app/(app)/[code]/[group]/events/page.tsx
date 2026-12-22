import { notFound, redirect } from 'next/navigation'
import { CalendarSync } from '@/components/events/calendar-sync'
import { EventsCalendar } from '@/components/events/events-calendar'
import {
  getEventAccessDal,
  getEventCategoriesDal,
  getEventsWithCategoriesDal,
  getMyAttendanceDal,
} from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import { getAgendaEventIdsDal } from '@/dal/meetings'
import { getNotificationPrefs } from '@/dal/notifications'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { groupNamesFromContext } from '@/lib/utils/group-names'

export default async function EventsPage({
  params,
}: {
  params: Promise<{ code: string; group: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()

  const [events, categories, access, agendaEventIds, prefs] = await Promise.all([
    getEventsWithCategoriesDal(supabase, ctx.group.id),
    getEventCategoriesDal(supabase, ctx.group.id),
    getEventAccessDal(supabase, ctx.group.id),
    getAgendaEventIdsDal(supabase, ctx.group.id),
    getNotificationPrefs(supabase, ctx.person.id),
  ])
  const myAttendance = await getMyAttendanceDal(
    supabase,
    ctx.person.id,
    events.filter((e) => e.takes_attendance).map((e) => e.id)
  )

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Events
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Everything on the {groupNamesFromContext(ctx).short} calendar.
          </p>
        </div>
        <CalendarSync token={prefs.calendar_feed_token ?? null} />
      </div>
      <EventsCalendar
        events={events}
        categories={categories}
        access={access}
        myAttendance={myAttendance}
        agendaEventIds={agendaEventIds}
        baseHref={`/${orgCode}/${groupSlug}/events`}
      />
    </div>
  )
}
