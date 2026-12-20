'use client'

import { useState } from 'react'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { SCHOOL_YEAR_OPTIONS } from '@/lib/constants/labels'

type Props = {
  onSubmit: (data: {
    full_name: string
    email?: string | null
    phone?: string | null
    school_year?: string | null
    is_legacy?: boolean
  }) => void
  onClose: () => void
}

export function AddProspectDialog({ onSubmit, onClose }: Props) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [schoolYear, setSchoolYear] = useState('')
  const [isLegacy, setIsLegacy] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!fullName.trim()) return
    onSubmit({
      full_name: fullName.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      school_year: schoolYear.trim() || null,
      is_legacy: isLegacy,
    })
  }

  return (
    <FormDialog
      title="Add prospect"
      description="Only a name is needed. Any member can add someone they have met."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="add-prospect-form"
            disabled={!fullName.trim()}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            Add prospect
          </button>
        </>
      }
    >
      <form id="add-prospect-form" onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className={FIELD_LABEL}>Full name</span>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className={FIELD_INPUT}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={FIELD_LABEL}>Email (optional)</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={FIELD_INPUT}
            />
          </label>
          <label className="block">
            <span className={FIELD_LABEL}>Phone (optional)</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={FIELD_INPUT}
            />
          </label>
        </div>

        <label className="block">
          <span className={FIELD_LABEL}>School year (optional)</span>
          <select
            value={schoolYear}
            onChange={(e) => setSchoolYear(e.target.value)}
            className={FIELD_INPUT}
          >
            <option value="">Not sure</option>
            {SCHOOL_YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={isLegacy}
            onChange={(e) => setIsLegacy(e.target.checked)}
            className="mt-1 accent-[var(--brand)]"
          />
          <span>
            <span className="block text-sm font-semibold text-foreground">Legacy</span>
            <span className="block text-[13px] text-muted-foreground">
              A relative is or was a member.
            </span>
          </span>
        </label>
      </form>
    </FormDialog>
  )
}
