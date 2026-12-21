'use client'

import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import type { PersonProfile } from '@/dal/person-profile'
import { EditMemberDialog } from './edit-member-dialog'

export function EditMemberButton({
  profile,
  roleTypes,
  statusDefinitions,
}: {
  profile: PersonProfile
  roleTypes: { id: string; name: string; slug: string }[]
  statusDefinitions: { id: string; name: string; slug: string; is_base: boolean }[]
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_QUIET} gap-1.5`}
      >
        <Pencil size={13} aria-hidden="true" />
        Edit
      </button>
      {open && (
        <EditMemberDialog
          profile={profile}
          roleTypes={roleTypes}
          statusDefinitions={statusDefinitions}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
