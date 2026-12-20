import { notFound, redirect } from 'next/navigation'
import { DocumentDetail } from '@/components/documents/document-detail'
import { getPackagesForDocumentDal } from '@/dal/document-signing'
import { getCommentsForResource, getDocumentById } from '@/dal/documents'
import { getGroupContext } from '@/dal/group-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ parent: string; org: string; group: string; documentId: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug, documentId } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()
  const perms = resolvePermissionsFromContext(ctx)
  const isAdmin = perms.access_level === 'full'

  const doc = await getDocumentById(supabase, documentId)
  if (!doc) redirect('..')

  const [comments, signingPackages] = await Promise.all([
    getCommentsForResource(supabase, 'document', documentId),
    // IP/user-agent audit data reaches the client payload only for admins
    getPackagesForDocumentDal(supabase, documentId, isAdmin),
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <DocumentDetail
        document={doc}
        comments={comments}
        signingPackages={signingPackages}
        isAdmin={isAdmin}
        personId={ctx.person.id}
      />
    </div>
  )
}
