import { OnboardingWizard } from '@/components/platform-admin/onboarding-wizard'
import { createClient } from '@/lib/supabase/server'

export default async function OnboardingPage() {
  const supabase = await createClient()

  const [{ data: nationals }, { data: universities }] = await Promise.all([
    supabase.from('parent_organizations').select('id, name, slug').order('name'),
    supabase.from('universities').select('id, name').order('name'),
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
        nationals={(nationals ?? []).map((n) => ({ id: n.id, name: n.name, slug: n.slug }))}
        universities={(universities ?? []).map((u) => ({ id: u.id, name: u.name }))}
      />
    </div>
  )
}
