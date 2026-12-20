import { notFound, redirect } from 'next/navigation'
import { ProspectDetailView } from '@/components/recruitment/prospect-detail-view'
import { getGroupContext } from '@/dal/group-context'
import { resolveProspectPhotoUrlDal } from '@/dal/prospect-photos'
import { getProspectDetailDal, type ProspectDetail } from '@/dal/recruitment'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { canManageFromContext } from '@/lib/utils/resolve-permissions'

export default async function ProspectDetailPage({
  params,
}: {
  params: Promise<{ parent: string; org: string; group: string; id: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug, id } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()

  const canManage = canManageFromContext(ctx, 'rush')

  const prospect = await getProspectDetailDal(supabase, id)
  if (!prospect) redirect(`/${parentSlug}/${orgSlug}/${groupSlug}/recruitment`)

  // photo_path rides along on getProspectDetailDal's select('*'); resolve it to
  // a signed URL (private bucket). The `photo_path` field isn't on the hand-
  // written ProspectDetail type yet, so read it defensively.
  const photoPath = (prospect as ProspectDetail & { photo_path?: string | null }).photo_path ?? null
  const photoUrl = await resolveProspectPhotoUrlDal(supabase, photoPath)

  const basePath = `/${parentSlug}/${orgSlug}/${groupSlug}`

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <ProspectDetailView
        prospect={prospect}
        canManage={canManage}
        personId={ctx.person.id}
        photoUrl={photoUrl}
        backHref={`${basePath}/recruitment`}
      />
    </div>
  )
}
