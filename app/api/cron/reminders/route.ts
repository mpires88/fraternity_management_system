import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { runChoreTimerDal } from '@/dal/chores'
import { runMinutesRemindersDal } from '@/dal/meetings'
import { emailPrefsOf } from '@/dal/person-profile'
import { resolveGroupSettingsDal } from '@/dal/platform-settings'
import { deliverPushDal } from '@/dal/push'
import { runReviewReferralsDal } from '@/dal/requirement-review'
import { EMAIL_FROM, NOTIFICATION_TYPES } from '@/lib/constants/notifications'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { DEFAULT_TIME_ZONE } from '@/lib/utils/dates'
import { escapeHtml } from '@/lib/utils/escape-html'
import { buildGroupHref } from '@/lib/utils/hrefs'
import { bestEmail } from '@/lib/utils/person-emails'
import { dueReminderTitle, recipientTimeZone } from '@/lib/utils/reminders'
import { chapterTimeZone } from '@/lib/utils/settings'

export async function GET(request: Request) {
  // Fail closed: with CRON_SECRET unset the comparison below would accept the
  // literal header "Bearer undefined".
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    return NextResponse.json({ error: 'Cron is not configured' }, { status: 503 })
  }
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServiceRoleClient()

  // Phase 20.10: refer what is overdue past each group's grace period to its
  // review committee, and tell the people concerned (in the app only).
  const referred = await runReviewReferralsDal(supabase, null)

  // Phase 21.6: minutes nearing or past their publishing deadline.
  const minutes = await runMinutesRemindersDal(supabase)

  // Phase 29.6: chores — record misses, fill in coming turns, and send the
  // day's reminders. /api/cron/chores does the same between daily runs.
  const chores = await runChoreTimerDal(supabase, true)

  const now = new Date()
  // due_at is a timestamptz — compare instants, not UTC date strings.
  const threeDaysOut = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString()

  const { data: dueSoon } = await supabase
    .from('requirement_assignments')
    .select('id, person_id, requirement_id, requirements!inner(title, due_at, group_id)')
    .in('status', ['pending', 'submitted'])
    .not('requirements.due_at', 'is', null)
    .lte('requirements.due_at', threeDaysOut)

  if (!dueSoon || dueSoon.length === 0) {
    return NextResponse.json({ notified: 0, emailed: 0, referred, minutes, chores })
  }

  const { data: existingNotifs } = await supabase
    .from('notifications')
    .select('group_key')
    .eq('type', NOTIFICATION_TYPES.DUE_SOON)
    .in(
      'group_key',
      dueSoon.map((a) => `${NOTIFICATION_TYPES.DUE_SOON}:${a.id}`)
    )

  const alreadyNotified = new Set((existingNotifs ?? []).map((n) => n.group_key))

  type ReqData = { title: string; due_at: string; group_id: string }
  const toNotify = dueSoon.filter(
    (a) => !alreadyNotified.has(`${NOTIFICATION_TYPES.DUE_SOON}:${a.id}`)
  )

  if (toNotify.length > 0) {
    // Resolve each group's slug path once so hrefs are group-prefixed
    const groupIds = [
      ...new Set(toNotify.map((a) => (a.requirements as unknown as ReqData).group_id)),
    ]
    const { data: groupRows } = await supabase
      .from('groups')
      .select('id, slug, organizations(code)')
      .in('id', groupIds)

    const hrefByGroup = new Map<string, string>()
    type GroupPathRow = { id: string; slug: string; organizations: { code: string } | null }
    for (const g of (groupRows ?? []) as GroupPathRow[]) {
      if (g.organizations?.code) {
        hrefByGroup.set(
          g.id,
          buildGroupHref({ orgCode: g.organizations.code, groupSlug: g.slug }, '/requirements')
        )
      }
    }

    // Dates are written for the recipient: their own zone, else the chapter's
    // (Phase 19.6). A group whose settings fail to load falls back to the default.
    const zoneByGroup = new Map<string, string>()
    await Promise.all(
      groupIds.map(async (id) => {
        const zone = await resolveGroupSettingsDal(supabase, id)
          .then((r) => chapterTimeZone(r.effective))
          .catch(() => DEFAULT_TIME_ZONE)
        zoneByGroup.set(id, zone)
      })
    )
    const { data: zoneRows } = await supabase
      .from('persons')
      .select('id, time_zone')
      .in('id', [...new Set(toNotify.map((a) => a.person_id))])
    const zoneByPerson = new Map((zoneRows ?? []).map((p) => [p.id, p.time_zone]))

    const rows = toNotify.map((a) => {
      const req = a.requirements as unknown as ReqData
      const chapterZone = zoneByGroup.get(req.group_id) ?? DEFAULT_TIME_ZONE
      return {
        person_id: a.person_id,
        group_id: req.group_id,
        type: NOTIFICATION_TYPES.DUE_SOON,
        group_key: `${NOTIFICATION_TYPES.DUE_SOON}:${a.id}`,
        title: dueReminderTitle(
          req.title,
          req.due_at,
          now,
          recipientTimeZone(zoneByPerson.get(a.person_id), chapterZone),
          chapterZone
        ),
        href: hrefByGroup.get(req.group_id) ?? '/',
      }
    })

    const { error: insertError } = await supabase.from('notifications').insert(rows)
    // also to the phones of people who asked for it (Phase 27.3)
    if (!insertError) await deliverPushDal(rows)
  }

  let emailedCount = 0

  const { data: unsentNotifs } = await supabase
    .from('notifications')
    .select('id, person_id, title')
    .eq('type', NOTIFICATION_TYPES.DUE_SOON)
    .is('emailed_at', null)
    .is('read_at', null)

  if (unsentNotifs && unsentNotifs.length > 0) {
    const personIds = [...new Set(unsentNotifs.map((n) => n.person_id))]

    const { data: prefs } = await supabase
      .from('notification_preferences')
      .select('person_id')
      .in('person_id', personIds)
      .eq('email_enabled', true)

    const optedIn = new Set((prefs ?? []).map((p) => p.person_id))

    if (optedIn.size > 0) {
      // persons has personal_email/school_email — there is no plain email column
      const { data: persons } = await supabase
        .from('persons')
        .select('*')
        .in('id', [...optedIn])

      const personMap = new Map((persons ?? []).map((p) => [p.id, p]))

      const byPerson = new Map<string, { titles: string[]; notifIds: string[] }>()
      for (const n of unsentNotifs) {
        if (!optedIn.has(n.person_id)) continue
        if (!byPerson.has(n.person_id)) {
          byPerson.set(n.person_id, { titles: [], notifIds: [] })
        }
        const entry = byPerson.get(n.person_id)!
        entry.titles.push(n.title)
        entry.notifIds.push(n.id)
      }

      if (process.env.RESEND_API_KEY) {
        const resend = new Resend(process.env.RESEND_API_KEY)

        for (const [personId, { titles, notifIds }] of byPerson) {
          const person = personMap.get(personId)
          // The person's primary email, never one they marked as no longer used
          const email = person ? bestEmail({ ...person, ...emailPrefsOf(person) }) : null
          if (!person || !email) continue

          const listHtml = titles.map((t) => `<li>${escapeHtml(t)}</li>`).join('')
          const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.example.com'

          await resend.emails.send({
            from: EMAIL_FROM,
            to: email,
            subject: `${titles.length} requirement${titles.length > 1 ? 's' : ''} due soon`,
            html: `<p>Hi ${escapeHtml(person.full_name ?? '')},</p>
<p>You have upcoming requirements:</p>
<ul>${listHtml}</ul>
<p><a href="${appUrl}">Open the app to view your requirements</a></p>`,
          })

          await supabase
            .from('notifications')
            .update({ emailed_at: new Date().toISOString() })
            .in('id', notifIds)

          emailedCount++
        }
      }
    }
  }

  return NextResponse.json({
    notified: toNotify.length,
    emailed: emailedCount,
    referred,
    minutes,
    chores,
  })
}
