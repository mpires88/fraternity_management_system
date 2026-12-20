import Link from 'next/link'
import { RelationshipsManager } from '@/components/platform-admin/relationships-manager'
import { listGroupRelationshipsDal } from '@/dal/platform-admin'
import { createClient } from '@/lib/supabase/server'

export default async function RelationshipsPage() {
  const supabase = await createClient()
  const relationships = await listGroupRelationshipsDal(supabase)

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Group relationships</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Which groups oversee, advise or support which. Only platform admins can start, end or
          remove a relationship; the overseeing group&apos;s own admins manage what it shows them.
          New relationships are created with the group, on{' '}
          <Link href="/platform-admin/onboarding" className="underline hover:text-foreground">
            Onboard Chapter
          </Link>
          .
        </p>
      </div>
      <RelationshipsManager relationships={relationships} />
    </div>
  )
}
