import { notFound, redirect } from 'next/navigation'
import { DocumentsView } from '@/components/documents/documents-view'
import { getDocumentsForGroup } from '@/dal/documents'
import { getGroupContext } from '@/dal/group-context'
import { getMyPendingSignaturesDal } from '@/dal/home-screen'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { publicGroupNameFromContext } from '@/lib/utils/group-names'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function DocumentsPage({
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
  const perms = resolvePermissionsFromContext(ctx)
  const isAdmin = perms.access_level === 'full'

  const [documents, toSign] = await Promise.all([
    getDocumentsForGroup(supabase, ctx.group.id),
    getMyPendingSignaturesDal(supabase, ctx.group.id, ctx.person.id),
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <DocumentsView
        documents={documents}
        toSign={toSign}
        isAdmin={isAdmin}
        groupName={publicGroupNameFromContext(ctx)}
      />
    </div>
  )
}
