import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { EventAttendance } from '@/components/events/event-attendance'
import { MeetingAgenda } from '@/components/events/meeting-agenda'
import { getEventAccessDal, getEventDetailDal, getEventRosterDal } from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import { getAgendaVoteOptionsDal, getMeetingAgendaDal } from '@/dal/meetings'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { canRunCategory } from '@/lib/utils/events'
import { groupNamesFromContext } from '@/lib/utils/group-names'

/**
 * One event. A meeting shows its agenda to everyone in the group;
 * `?view=attendance` is the attendance screen for the people who run it,
 * which is also what an event without an agenda opens on.
 */
export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; group: string; id: string }>
  searchParams: Promise<{ view?: string }>
}) {
  const { code: orgCode, group: groupSlug, id } = await params
  const { view } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()

  const eventsHref = `/${orgCode}/${groupSlug}/events`
  const event = await getEventDetailDal(supabase, id)
  // An event from another group must not open under this group's address.
  if (!event || event.group_id !== ctx.group.id) notFound()

  const [agenda, access] = await Promise.all([
    getMeetingAgendaDal(supabase, id),
    getEventAccessDal(supabase, ctx.group.id),
  ])
  const canRun = canRunCategory(access, event.category_id)
  // An agenda that exists, or one its writers can start.
  const hasAgenda = agenda !== null && (agenda.exists || (agenda.can_edit && agenda.keeps_minutes))
  const showAgenda = hasAgenda && view !== 'attendance'

  const back = (
    <Link
      href={showAgenda || !hasAgenda ? eventsHref : `${eventsHref}/${id}`}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6"
    >
      <ArrowLeft size={14} />
      {showAgenda || !hasAgenda ? 'Back to Events' : 'Back to the agenda'}
    </Link>
  )

  if (showAgenda && agenda) {
    const options = agenda.can_edit
      ? await getAgendaVoteOptionsDal(supabase, id)
      : { polls: [], proposals: [] }
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        {back}
        <MeetingAgenda
          event={event}
          agenda={agenda}
          options={options}
          groupName={groupNamesFromContext(ctx).short}
          attendanceHref={
            canRun && event.takes_attendance ? `${eventsHref}/${id}?view=attendance` : null
          }
        />
      </div>
    )
  }

  // The roster comes back empty-handed for anyone who does not run the event.
  const roster = event.takes_attendance ? await getEventRosterDal(supabase, id) : null

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      {back}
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
