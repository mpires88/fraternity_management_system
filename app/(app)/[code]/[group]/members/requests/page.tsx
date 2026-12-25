import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { JoinRequestsManager } from '@/components/members/join-requests-manager'
import { getGroupContext } from '@/dal/group-context'
import { getJoinLinkDal, listJoinRequestsDal } from '@/dal/join-requests'
import { getMemberLoginStatesDal, getMembersByOrg } from '@/dal/members'
import { getSendableEmailsDal } from '@/dal/platform-settings'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import type { JoinCandidate } from '@/lib/utils/join-requests'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

/** Requests to join through the group's open link: admins only. */
export default async function JoinRequestsPage({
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
  if (resolvePermissionsFromContext(ctx).access_level !== 'full') notFound()

  const [link, requests, members, logins, sendable] = await Promise.all([
    getJoinLinkDal(supabase, ctx.group.id),
    listJoinRequestsDal(supabase, ctx.group.id),
    getMembersByOrg(supabase, ctx.group.id),
    getMemberLoginStatesDal(supabase, ctx.group.id),
    getSendableEmailsDal(supabase),
  ])

  // A request can only be linked to a profile nobody has signed in to.
  const signedIn = new Set(logins.filter((l) => l.state === 'signed_in').map((l) => l.person_id))
  const nameOf = new Map(members.map((m) => [m.person_id, m.person.full_name]))
  const seen = new Set<string>()
  const candidates: JoinCandidate[] = []
  for (const m of members) {
    if (signedIn.has(m.person_id) || seen.has(m.person_id)) continue
    seen.add(m.person_id)
    const p = m.person
    candidates.push({
      person_id: m.person_id,
      full_name: p.full_name,
      first_name: p.first_name,
      last_name: p.last_name,
      preferred_name: p.preferred_name,
      nickname: p.nickname,
      school_email: p.school_email,
      personal_email: p.personal_email,
      phone: p.phone,
      member_number: p.member_number,
      expected_grad_year: p.expected_grad_year,
      initiation_date: p.initiation_date,
      big_name: p.big_id ? (nameOf.get(p.big_id) ?? null) : null,
    })
  }

  const base = `/${orgCode}/${groupSlug}`
  return (
    <div className="p-4 md:p-8 max-w-[1000px] mx-auto">
      <Link
        href={`${base}/members`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-brand"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Members
      </Link>
      <h1 className="mt-3 text-[28px] leading-tight font-semibold tracking-tight text-foreground">
        Requests to join
      </h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        For members and alumni you cannot reach by an email on file. Each request waits for you:
        link it to their roster profile, or decline it.
      </p>
      <JoinRequestsManager
        link={link}
        requests={requests}
        candidates={candidates}
        matchedNames={Object.fromEntries(nameOf)}
        declineEmails={sendable.declined_emails}
      />
    </div>
  )
}
