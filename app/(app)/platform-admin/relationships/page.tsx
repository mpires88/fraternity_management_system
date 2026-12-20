import Link from 'next/link'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { RelationshipsManager } from '@/components/platform-admin/relationships-manager'
import { listGroupRelationshipsDal } from '@/dal/platform-admin'
import { createClient } from '@/lib/supabase/server'

export default async function RelationshipsPage() {
  const supabase = await createClient()
  const relationships = await listGroupRelationshipsDal(supabase)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relationships"
        description={
          <>
            Which groups oversee, advise or support which. Only platform administrators can start,
            end or remove a relationship; the overseeing group&apos;s own admins manage what it
            shows them. A new relationship is made with the group, on{' '}
            <Link href="/platform-admin/onboarding" className="underline hover:text-foreground">
              Set up a chapter
            </Link>
            .
          </>
        }
      />
      <RelationshipsManager relationships={relationships} />
    </div>
  )
}
