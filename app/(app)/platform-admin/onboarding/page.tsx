import { OnboardingWizard } from '@/components/platform-admin/onboarding-wizard'
import { listParentOrgs, listUniversitiesDal } from '@/dal/platform-admin'
import { createClient } from '@/lib/supabase/server'

export default async function OnboardingPage() {
  const supabase = await createClient()

  const [nationals, universities] = await Promise.all([
    listParentOrgs(supabase),
    listUniversitiesDal(supabase),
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
      />
    </div>
  )
}
