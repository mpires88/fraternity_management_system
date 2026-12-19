import { notFound } from 'next/navigation'
import { getParentOrgBySlugDal, isStandaloneOrgSlugDal } from '@/dal/orgs'
import { createClient } from '@/lib/supabase/server'

/**
 * Validates the first URL segment exists as either a parent org or standalone org.
 */
export default async function ParentLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ parent: string }>
}) {
  const { parent: slug } = await params
  const supabase = await createClient()

  // Check if it's a parent org slug
  if (await getParentOrgBySlugDal(supabase, slug)) return <>{children}</>

  // Check if it's a standalone org slug (no parent)
  if (await isStandaloneOrgSlugDal(supabase, slug)) return <>{children}</>

  notFound()
}
