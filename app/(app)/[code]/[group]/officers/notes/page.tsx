import { notFound, redirect } from 'next/navigation'
import { TransitionNotes } from '@/components/officers/transition-notes'
import { getGroupContext } from '@/dal/group-context'
import { getMyTransitionOfficesDal, getTransitionNotesDal } from '@/dal/transition-notes'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { notesByOffice } from '@/lib/utils/transition-notes'

/** Transition notes for the offices the viewer holds, has held, or administers. */
export default async function TransitionNotesPage({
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

  const [offices, notes] = await Promise.all([
    getMyTransitionOfficesDal(supabase, ctx.group.id),
    getTransitionNotesDal(supabase, ctx.group.id),
  ])

  return (
    <div className="p-4 md:p-8 max-w-[900px] mx-auto">
      <TransitionNotes base={`/${orgCode}/${groupSlug}`} offices={notesByOffice(offices, notes)} />
    </div>
  )
}
