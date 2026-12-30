import { CodesManager } from '@/components/platform-admin/codes-manager'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { listChapterCodesDal, listNationalCodesDal, listSchoolCodesDal } from '@/dal/org-codes'
import { createClient } from '@/lib/supabase/server'

export default async function AddressCodesPage() {
  const supabase = await createClient()
  const [nationals, schools, chapters] = await Promise.all([
    listNationalCodesDal(supabase),
    listSchoolCodesDal(supabase),
    listChapterCodesDal(supabase),
  ])

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Address codes"
        description="A chapter’s web address starts with a short code: three letters for its national, a hyphen, then its school, as in snu-mit. Both parts are set here."
      />
      <CodesManager nationals={nationals} schools={schools} chapters={chapters} />
    </div>
  )
}
