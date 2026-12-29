'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useState, useTransition } from 'react'
import { updateMember } from '@/actions/members/update-member.action'
import { getUnfinishedItems } from '@/actions/requirements/readiness.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { EmailChoices } from '@/components/profile/email-choices'
import { usePeopleLimitPrompt } from '@/components/subscriptions/people-limit-prompt'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { PersonProfile } from '@/dal/person-profile'
import { type UnfinishedItem, unfinishedHeadline, warningName } from '@/lib/utils/readiness'
import { ERROR_BANNER } from './member-styles'

export function EditMemberDialog({
  profile,
  roleTypes,
  statusDefinitions,
  onClose,
}: {
  profile: PersonProfile
  roleTypes: { id: string; name: string; slug: string }[]
  statusDefinitions: { id: string; name: string; slug: string; is_base: boolean }[]
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const { guard, prompt } = usePeopleLimitPrompt()
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    full_name: profile.full_name,
    first_name: profile.first_name ?? '',
    last_name: profile.last_name ?? '',
    preferred_name: profile.preferred_name ?? '',
    nickname: profile.nickname ?? '',
    phone: profile.phone ?? '',
    personal_email: profile.personal_email ?? '',
    major: profile.major ?? '',
    bio: profile.bio ?? '',
    role_type_id: profile.membership.role_type_id ?? '',
    status_id: profile.membership.status_id ?? '',
  })

  // Changing someone's role or status is the moment unfinished requirements
  // matter (a candidate becoming a brother). Warn; never block.
  const standingChanged =
    form.role_type_id !== (profile.membership.role_type_id ?? '') ||
    form.status_id !== (profile.membership.status_id ?? '')
  const [unfinished, setUnfinished] = useState<UnfinishedItem[] | null>(null)
  useEffect(() => {
    if (!standingChanged || unfinished !== null) return
    let cancelled = false
    getUnfinishedItems({ personId: profile.id }).then((result) => {
      if (!cancelled) setUnfinished(result.success ? (result.data ?? []) : [])
    })
    return () => {
      cancelled = true
    }
  }, [standingChanged, unfinished, profile.id])
  const warning =
    standingChanged && unfinished
      ? unfinishedHeadline(
          warningName(profile.full_name, profile.preferred_name),
          unfinished.length
        )
      : null

  const [emailChoice, setEmailChoice] = useState({
    primary_email: profile.primary_email,
    school_email_inactive: profile.school_email_inactive,
    personal_email_inactive: profile.personal_email_inactive,
  })

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await guard(() =>
        updateMember({
          personId: profile.id,
          full_name: form.full_name,
          first_name: form.first_name || null,
          last_name: form.last_name || null,
          preferred_name: form.preferred_name || null,
          nickname: form.nickname || null,
          phone: form.phone || null,
          personal_email: form.personal_email || null,
          // With no personal email there is nothing to say about it
          ...(form.personal_email
            ? emailChoice
            : {
                ...emailChoice,
                personal_email_inactive: false,
                primary_email:
                  emailChoice.primary_email === 'personal' ? null : emailChoice.primary_email,
              }),
          major: form.major || null,
          bio: form.bio || null,
          role_type_id: form.role_type_id,
          status_id: form.status_id,
        })
      )
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  // Phase 28.10: bringing people back is limited (two in 90 days)
  const isAlumniStatus = (id: string) =>
    ['alumni', 'alumni_brother'].includes(statusDefinitions.find((d) => d.id === id)?.slug ?? '')
  const wasAlumni = isAlumniStatus(profile.membership.status_id ?? '')
  const becomingAlumni = !wasAlumni && isAlumniStatus(form.status_id)

  // Separate base and extended statuses for clarity
  const baseStatuses = statusDefinitions.filter((s) => s.is_base)
  const extendedStatuses = statusDefinitions.filter((s) => !s.is_base)

  return (
    <FormDialog
      wide
      title={`Edit ${profile.full_name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="edit-member-form"
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            {isPending ? 'Saving…' : warning ? 'Save anyway' : 'Save'}
          </button>
        </>
      }
    >
      <form id="edit-member-form" onSubmit={handleSubmit} className="space-y-6">
        <Section title="Role and status">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-role" className={FIELD_LABEL}>
                Role
              </label>
              <select
                id="edit-role"
                value={form.role_type_id}
                onChange={(e) => update('role_type_id', e.target.value)}
                className={FIELD_INPUT}
              >
                {roleTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-status" className={FIELD_LABEL}>
                Status
              </label>
              <select
                id="edit-status"
                value={form.status_id}
                onChange={(e) => update('status_id', e.target.value)}
                className={FIELD_INPUT}
              >
                {baseStatuses.length > 0 && (
                  <optgroup label="Built in">
                    {baseStatuses.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {extendedStatuses.length > 0 && (
                  <optgroup label="Your own">
                    {extendedStatuses.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            The role is what they are in the group. The status is how they stand right now.
          </p>
          {becomingAlumni && (
            <p role="status" className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-foreground">
              Check before saving. A group can bring only 2 people back as current members in any 90
              days.
            </p>
          )}
          {wasAlumni && !becomingAlumni && (
            <p className="text-xs text-muted-foreground">
              A group can bring 2 people back as current members in any 90 days. Past that, use
              Feedback to ask a platform admin.
            </p>
          )}
          {warning && unfinished && (
            <div
              role="status"
              className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
            >
              <p className="font-semibold text-foreground">{warning}</p>
              <ul className="mt-1.5 space-y-0.5 text-[13px] text-muted-foreground">
                {unfinished.slice(0, 6).map((item) => (
                  <li key={item.requirement_id}>
                    <span className="font-medium text-foreground">{item.title}</span>
                    {item.program_name ? ` · ${item.program_name}` : ''}
                    {item.detail ? ` · ${item.detail}` : ''}
                  </li>
                ))}
                {unfinished.length > 6 && <li>and {unfinished.length - 6} more</li>}
              </ul>
              <p className="mt-2 text-[13px] text-muted-foreground">
                You can still save. Items that no longer apply after the change stop counting; the
                record of them is kept.
              </p>
            </div>
          )}
        </Section>

        <Section title="Name">
          <Field
            label="Full name"
            value={form.full_name}
            onChange={(v) => update('full_name', v)}
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="First name"
              value={form.first_name}
              onChange={(v) => update('first_name', v)}
            />
            <Field
              label="Last name"
              value={form.last_name}
              onChange={(v) => update('last_name', v)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Goes by"
              value={form.preferred_name}
              onChange={(v) => update('preferred_name', v)}
            />
            <Field label="Nickname" value={form.nickname} onChange={(v) => update('nickname', v)} />
          </div>
        </Section>

        <Section title="Contact">
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Phone"
              value={form.phone}
              onChange={(v) => update('phone', v)}
              type="tel"
            />
            <Field
              label="Personal email"
              value={form.personal_email}
              onChange={(v) => update('personal_email', v)}
              type="email"
            />
          </div>
          <div className="mt-4">
            <EmailChoices
              whose="them"
              emails={{
                school_email: profile.school_email,
                personal_email: form.personal_email || null,
                ...emailChoice,
              }}
              onChange={(c) =>
                setEmailChoice({
                  primary_email: c.primary_email ?? null,
                  school_email_inactive: c.school_email_inactive === true,
                  personal_email_inactive: c.personal_email_inactive === true,
                })
              }
            />
          </div>
        </Section>

        <Section title="About">
          <Field label="Major" value={form.major} onChange={(v) => update('major', v)} />
          <div>
            <label htmlFor="edit-bio" className={FIELD_LABEL}>
              Bio
            </label>
            <textarea
              id="edit-bio"
              value={form.bio}
              onChange={(e) => update('bio', e.target.value)}
              rows={3}
              className={`${FIELD_INPUT} resize-none`}
            />
          </div>
        </Section>

        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </form>
      {prompt}
    </FormDialog>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-xs font-semibold text-muted-foreground">{title}</legend>
      <div className="space-y-3">{children}</div>
    </fieldset>
  )
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  required?: boolean
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className={FIELD_INPUT}
      />
    </div>
  )
}
