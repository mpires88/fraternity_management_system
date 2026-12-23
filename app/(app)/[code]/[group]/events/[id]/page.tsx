import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { EventAttendance } from '@/components/events/event-attendance'
import { EventCheckIn } from '@/components/events/event-check-in'
import { MeetingAgenda } from '@/components/events/meeting-agenda'
import { MinutesEditor, MinutesView } from '@/components/events/meeting-minutes'
import {
  getEventAccessDal,
  getEventDetailDal,
  getEventRosterDal,
  getMyAttendanceDal,
} from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import {
  getAgendaRequestsDal,
  getAgendaVoteOptionsDal,
  getMeetingAgendaDal,
  getMeetingMinutesDal,
  getMeetingMotionsDal,
  getMinutesWaitingDal,
} from '@/dal/meetings'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { closedReaders } from '@/lib/utils/agenda'
import { canRunCategory } from '@/lib/utils/events'
import { groupNamesFromContext } from '@/lib/utils/group-names'

/**
 * One event. A meeting shows its agenda to everyone in the group, and once
 * it has started its minutes: the draft to the people who write them, the
 * published minutes to their readers. `?view=agenda` goes back to the
 * agenda; `?view=attendance` is the attendance screen for the people who
 * run the event, which is also what an event without an agenda opens on.
 * There a member sees how they are marked and can check in with the code.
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

  const [agenda, access, minutes, requests, motions, waiting] = await Promise.all([
    getMeetingAgendaDal(supabase, id),
    getEventAccessDal(supabase, ctx.group.id),
    getMeetingMinutesDal(supabase, id),
    getAgendaRequestsDal(supabase, id),
    getMeetingMotionsDal(supabase, id),
    getMinutesWaitingDal(supabase, id),
  ])
  // Whoever writes the minutes takes the roll call too.
  const canRun = canRunCategory(access, event.category_id) || minutes?.can_write === true
  // An agenda that exists, or one its writers can start.
  const hasAgenda = agenda !== null && (agenda.exists || (agenda.can_edit && agenda.keeps_minutes))
  const showAgenda = hasAgenda && view !== 'attendance'
  const groupName = groupNamesFromContext(ctx).short
  const eventHref = `${eventsHref}/${id}`
  const attendanceHref = canRun && event.takes_attendance ? `${eventHref}?view=attendance` : null
  // The minutes take over the event's page once the meeting has started.
  const started = minutes?.can_read === true && minutes.called_to_order_at !== null
  const showMinutes =
    showAgenda &&
    view !== 'agenda' &&
    started &&
    (minutes.status === 'published' || minutes.can_write)

  const back = (
    <Link
      href={(showAgenda && !(started && view === 'agenda')) || !hasAgenda ? eventsHref : eventHref}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6"
    >
      <ArrowLeft size={14} />
      {(showAgenda && !(started && view === 'agenda')) || !hasAgenda
        ? 'Back to Events'
        : started
          ? 'Back to the minutes'
          : 'Back to the agenda'}
    </Link>
  )

  // A member checks in on the meeting's own page, agenda or minutes.
  const checkIn =
    showAgenda && event.takes_attendance && !canRun ? (
      <div className="mb-4 max-w-md">
        <EventCheckIn
          eventId={event.id}
          startsAt={event.starts_at}
          endsAt={event.ends_at}
          myStatus={(await getMyAttendanceDal(supabase, ctx.person.id, [id]))[id] ?? null}
        />
      </div>
    ) : null

  if (showMinutes && agenda && minutes) {
    const shared = {
      event,
      minutes,
      motions,
      notPublished: waiting?.not_published ?? [],
      groupName,
      closedReaders: closedReaders(agenda, groupName),
      agendaHref: `${eventHref}?view=agenda`,
    }
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        {back}
        {checkIn}
        {minutes.status === 'published' ? (
          <MinutesView {...shared} exportHref={`${eventHref}/minutes`} />
        ) : (
          <MinutesEditor {...shared} attendanceHref={attendanceHref} eventsHref={eventsHref} />
        )}
      </div>
    )
  }

  if (showAgenda && agenda) {
    const options = agenda.can_edit
      ? await getAgendaVoteOptionsDal(supabase, id)
      : { polls: [], proposals: [] }
    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
        {back}
        {checkIn}
        <MeetingAgenda
          event={event}
          agenda={agenda}
          options={options}
          groupName={groupName}
          attendanceHref={attendanceHref}
          minutes={minutes}
          minutesHref={eventHref}
          requests={agenda.exists ? requests : null}
          motions={motions}
          waiting={waiting}
          eventsHref={eventsHref}
        />
      </div>
    )
  }

  // The roster comes back empty-handed for anyone who does not run the event.
  const roster = event.takes_attendance ? await getEventRosterDal(supabase, id) : null
  const myStatus =
    event.takes_attendance && !roster
      ? ((await getMyAttendanceDal(supabase, ctx.person.id, [id]))[id] ?? null)
      : null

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
          {event.takes_attendance && (
            <div className="mx-auto mt-5 max-w-md">
              <EventCheckIn
                eventId={event.id}
                startsAt={event.starts_at}
                endsAt={event.ends_at}
                myStatus={myStatus}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
