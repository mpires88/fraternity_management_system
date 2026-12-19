import { AdvisoryGroupForm } from '@/components/platform-admin/advisory-group-form'
import { OnboardingWizard } from '@/components/platform-admin/onboarding-wizard'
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
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Onboard a Chapter</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Creates the organization, its chapter group with the platform&apos;s default features,
          starter roles, the first term, and the first admin&apos;s claim link — all in one atomic
          step.
        </p>
      </div>
      <OnboardingWizard
        nationals={nationals.map((n) => ({ id: n.id, name: n.name, slug: n.slug }))}
        universities={universities}
        relationshipTypes={relationshipTypes}
      />

      {organizations.length > 0 && (
        <section className="space-y-3 border-t border-border pt-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Add an advisory group to an existing chapter
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              A housing corporation, alumni chapter or advisory board, with its relationship to the
              chapter and its first admin — created in one step.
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
