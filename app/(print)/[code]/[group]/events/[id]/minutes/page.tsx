import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { MINUTES_DOCUMENT_CSS, MinutesDocument } from '@/components/events/minutes-document'
import { PrintButton } from '@/components/events/print-button'
import { getEventDetailDal } from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import { getMeetingMinutesDal, getMeetingMotionsDal, getMinutesWaitingDal } from '@/dal/meetings'
import { resolveGroupSettingsDal } from '@/dal/platform-settings'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { publicGroupNameFromContext } from '@/lib/utils/group-names'
import { quorumShare } from '@/lib/utils/minutes'
import { chapterTimeZone } from '@/lib/utils/settings'

/**
 * The published minutes of a meeting as a document to print or save as a
 * PDF. Outside the app's frame so that only the document is on the page.
 * The same people who can read the minutes in the app can open it.
 */
export default async function MinutesDocumentPage({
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

  const event = await getEventDetailDal(supabase, id)
  if (!event || event.group_id !== ctx.group.id) notFound()

  const [minutes, motions, waiting, settings] = await Promise.all([
    getMeetingMinutesDal(supabase, id),
    getMeetingMotionsDal(supabase, id),
    getMinutesWaitingDal(supabase, id),
    resolveGroupSettingsDal(supabase, ctx.group.id),
  ])
  // Only published minutes leave the app; a draft is its writers' alone.
  if (minutes?.status !== 'published' || !minutes.can_read) notFound()

  const eventHref = `/${orgCode}/${groupSlug}/events/${id}`
  return (
    <>
      <style>{MINUTES_DOCUMENT_CSS}</style>
      <div className="minutes-toolbar">
        <Link href={eventHref}>← Back to the minutes</Link>
        <span>
          Choose “Save as PDF” as the printer to keep a file.{' '}
          <PrintButton label="Print or save as PDF" />
        </span>
      </div>
      <div className="minutes-sheet">
        <MinutesDocument
          event={event}
          minutes={minutes}
          motions={motions}
          notPublished={waiting?.not_published ?? []}
          orgName={publicGroupNameFromContext(ctx)}
          tz={chapterTimeZone(settings.effective)}
          quorumShare={quorumShare(settings.effective)}
        />
      </div>
    </>
  )
}

export const metadata = { title: 'Minutes' }
