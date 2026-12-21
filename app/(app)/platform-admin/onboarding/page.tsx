import { AdvisoryGroupForm } from '@/components/platform-admin/advisory-group-form'
import { OnboardingWizard } from '@/components/platform-admin/onboarding-wizard'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import {
  listOrganizations,
  listParentOrgs,
  listRelationshipTypesDal,
  listUniversitiesDal,
} from '@/dal/platform-admin'
import { createClient } from '@/lib/supabase/server'

export default async function OnboardingPage() {
  const supabase = await createClient()

  const [nationals, universities, organizations, relationshipTypes] = await Promise.all([
    listParentOrgs(supabase),
    listUniversitiesDal(supabase),
    listOrganizations(supabase),
    listRelationshipTypesDal(supabase),
  ])

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Set up a chapter"
        description="One step creates the chapter, its starter roles, its first term and an invitation link for its first admin."
      />
      <OnboardingWizard
        nationals={nationals.map((n) => ({ id: n.id, name: n.name, slug: n.slug }))}
        universities={universities}
        relationshipTypes={relationshipTypes}
      />

      {organizations.length > 0 && (
        <section className="space-y-4 border-t border-border pt-8">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Add a group to a chapter that is already here
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              A housing corporation, alumni chapter or advisory board, with its link to the chapter
              and an invitation for its first admin.
            </p>
          </div>
          <AdvisoryGroupForm
            chapters={organizations.map((o) => ({ id: o.id, name: o.name }))}
            relationshipTypes={relationshipTypes}
          />
        </section>
      )}
    </div>
  )
}
