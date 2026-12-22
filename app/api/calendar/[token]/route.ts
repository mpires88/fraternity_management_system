import { getCalendarFeedDal } from '@/dal/calendar-feed'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { feedEventToIcs } from '@/lib/utils/calendar-feed'
import { buildIcs, type IcsEvent } from '@/lib/utils/ics'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * A person's private calendar link, for Google Calendar, Apple Calendar
 * and Outlook to subscribe to. The link is the only secret, so this reads
 * with the service role; `get_calendar_feed` decides which events that
 * person may see (the groups they are in now).
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  // Calendars sometimes ask for ".../<token>.ics".
  const token = (await params).token.replace(/\.ics$/i, '')
  if (!UUID.test(token)) return new Response('Not found', { status: 404 })

  const supabase = createServiceRoleClient()

  const feed = await getCalendarFeedDal(supabase, token)
  if (!feed) {
    return new Response('Not found', { status: 404 })
  }
  const pref = { person_id: feed.person_id }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin

  const { data: assignments } = await supabase
    .from('requirement_assignments')
    .select('id, status, requirements!inner(title, kind, due_at, occurs_at)')
    .eq('person_id', pref.person_id)
    .in('status', ['pending', 'submitted'])

  type ReqData = {
    title: string
    kind: string
    due_at: string | null
    occurs_at: string | null
  }

  const events: IcsEvent[] = feed.events.map((e) => feedEventToIcs(e, appUrl))
  for (const a of assignments ?? []) {
    const req = a.requirements as unknown as ReqData
    const date = req.kind === 'attendance' ? req.occurs_at : req.due_at
    if (!date) continue

    events.push({
      uid: `${a.id}@chapter-platform`,
      summary: `${req.kind === 'attendance' ? '[Event] ' : '[Due] '}${req.title}`,
      dtstart: date,
      description: `Status: ${a.status}`,
    })
  }

  const ics = buildIcs('Chapter Portal', events)

  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="chapter-portal.ics"',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  })
}
