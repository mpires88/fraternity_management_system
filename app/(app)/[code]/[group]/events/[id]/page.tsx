import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { EventAttendance } from '@/components/events/event-attendance'
import { getEventDetailDal, getEventRosterDal } from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'

/** Taking attendance at one event: for the people who run it. */
export default async function EventAttendancePage({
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

  const eventsHref = `/${orgCode}/${groupSlug}/events`
  const event = await getEventDetailDal(supabase, id)
  // An event from another group must not open under this group's address.
  if (!event || event.group_id !== ctx.group.id) notFound()
  // The roster comes back empty-handed for anyone who does not run the event.
  const roster = event.takes_attendance ? await getEventRosterDal(supabase, id) : null

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <Link
        href={eventsHref}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6"
      >
        <ArrowLeft size={14} />
        Back to Events
      </Link>
      {roster ? (
        <EventAttendance event={event} roster={roster} />
      ) : (
        <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
          <p className="text-base font-semibold text-foreground">{event.title}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {event.takes_attendance
              ? 'Attendance is taken by the officers who run this event.'
              : 'Attendance is not taken at this event.'}
          </p>
        </div>
      )}
    </div>
  )
}
