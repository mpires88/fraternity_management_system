'use client'

import { ArrowDown, ArrowUp, Copy, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import {
  archiveMeetingTemplate,
  saveMeetingTemplate,
  updateCategoryMinutes,
} from '@/actions/meetings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_ICON,
  S_PRIMARY,
  S_QUIET,
} from '@/components/admin/settings-card'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import { requestHoursLabel } from '@/lib/utils/agenda-requests'
import {
  AUDIENCE_CHOICE_LABELS,
  type AudienceChoice,
  audienceLabel,
  audienceProblem,
  BUILT_IN_TEMPLATE_ID,
  type CategoryMinutes,
  CLOSED_AUDIENCES,
  type ClosedAudience,
  canBeClosed,
  closedChoice,
  MAX_TEMPLATE_SECTIONS,
  type MeetingTemplate,
  MINUTES_AUDIENCES,
  type MinutesAudience,
  moveSection,
  openChoice,
  PUBLISH_DAY_CHOICES,
  publishDaysLabel,
  SECTION_KIND_LABELS,
  SECTION_KINDS,
  type SectionKind,
  sectionsSummary,
  type TemplateSection,
  templateProblem,
  usableTemplates,
} from '@/lib/utils/meetings'
import { agendaRequestHours, lateCountsAsPresent, minutesPublishDays } from '@/lib/utils/settings'

const TAG = 'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold'
const HELP = 'mt-1.5 text-[13px] leading-snug text-muted-foreground'

type Named = { id: string; name: string }
type Position = { id: string; title: string }

/** One "readable by" choice: the kind of audience, then its detail. */
function AudiencePicker({
  id,
  label,
  kinds,
  value,
  onChange,
  statuses,
  subgroups,
}: {
  id: string
  label: string
  kinds: readonly MinutesAudience[]
  value: AudienceChoice
  onChange: (next: AudienceChoice) => void
  statuses: Named[]
  subgroups: Named[]
}) {
  return (
    <div>
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <select
        id={id}
        value={value.audience}
        onChange={(e) => onChange({ ...value, audience: e.target.value as MinutesAudience })}
        className={FIELD_INPUT}
      >
        {kinds.map((kind) => (
          <option key={kind} value={kind}>
            {AUDIENCE_CHOICE_LABELS[kind]}
          </option>
        ))}
      </select>
      {value.audience === 'statuses' && (
        <fieldset className="mt-2 flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">{label}: statuses</legend>
          {statuses.map((s) => {
            const on = value.status_ids.includes(s.id)
            return (
              <label
                key={s.id}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on ? 'border-brand bg-brand/5 text-foreground' : 'border-border text-muted-foreground hover:bg-accent'}`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    onChange({
                      ...value,
                      status_ids: on
                        ? value.status_ids.filter((x) => x !== s.id)
                        : [...value.status_ids, s.id],
                    })
                  }
                  className="sr-only"
                />
                {s.name}
              </label>
            )
          })}
        </fieldset>
      )}
      {value.audience === 'subgroup' && (
        <select
          aria-label={`${label}: subgroup`}
          value={value.subgroup_id ?? ''}
          onChange={(e) => onChange({ ...value, subgroup_id: e.target.value || null })}
          className={`${FIELD_INPUT} mt-2`}
        >
          <option value="">Choose a subgroup</option>
          {subgroups.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

type MinutesForm = {
  keeps_minutes: boolean
  position: string
  template: string
  open: AudienceChoice
  closed: AudienceChoice
}

/**
 * For each kind of meeting: whether minutes are kept, who takes them, the
 * template a meeting starts from, and who can read them (Phase 21.1).
 */
export function MinutesCard({
  categories,
  templates,
  positions,
  statuses,
  subgroups,
  groupName,
}: {
  categories: CategoryMinutes[]
  templates: MeetingTemplate[]
  positions: Position[]
  statuses: Named[]
  subgroups: Named[]
  groupName: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState<CategoryMinutes | null>(null)
  const [form, setForm] = useState<MinutesForm | null>(null)
  const [error, setError] = useState('')
  const lookups = { groupName, statuses, subgroups }
  const choices = usableTemplates(templates)
  const withAttendance = categories.filter((c) => c.takes_attendance)
  const without = categories.filter((c) => !c.takes_attendance)

  function open(category: CategoryMinutes) {
    setError('')
    setForm({
      keeps_minutes: category.keeps_minutes,
      position: category.minutes_position_id ?? '',
      template: category.minutes_template_id ?? BUILT_IN_TEMPLATE_ID,
      open: openChoice(category),
      closed: closedChoice(category),
    })
    setEditing(category)
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!editing || !form) return
    const problem = form.keeps_minutes
      ? (audienceProblem(form.open) ?? audienceProblem(form.closed))
      : null
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    startTransition(async () => {
      const result = await updateCategoryMinutes({
        id: editing.id,
        keeps_minutes: form.keeps_minutes,
        minutes_position_id: form.position || null,
        minutes_template_id: form.template === BUILT_IN_TEMPLATE_ID ? null : form.template,
        minutes_audience: form.open.audience,
        minutes_audience_status_ids: form.open.status_ids,
        minutes_audience_subgroup_id: form.open.subgroup_id,
        closed_audience: form.closed.audience as ClosedAudience,
        closed_audience_status_ids: form.closed.status_ids,
        closed_audience_subgroup_id: form.closed.subgroup_id,
      })
      if (!result.success) {
        setError(result.error ?? 'That did not save. Please try again.')
        return
      }
      setEditing(null)
      router.refresh()
    })
  }

  function takenBy(c: CategoryMinutes): string {
    return positions.find((p) => p.id === c.minutes_position_id)?.title ?? 'the presiding officer'
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Minutes</CardTitle>
        <CardDescription>
          For each kind of meeting: who writes the minutes and who can read them. The presiding
          officer can always write them, and can hand the job to someone else for one meeting.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {withAttendance.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {withAttendance.map((c) => (
              <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    {c.name}
                    <span
                      className={`${TAG} ${c.keeps_minutes ? 'bg-brand/10 text-brand' : 'bg-muted text-muted-foreground'}`}
                    >
                      {c.keeps_minutes ? 'Keeps minutes' : 'No minutes'}
                    </span>
                  </p>
                  {c.keeps_minutes && (
                    <>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">
                        Taken by {takenBy(c)}. Readable by {audienceLabel(openChoice(c), lookups)}.
                      </p>
                      <p className="text-[13px] text-muted-foreground">
                        Closed sections readable by {audienceLabel(closedChoice(c), lookups)}.
                      </p>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => open(c)}
                  aria-label={`Edit minutes for ${c.name}`}
                  title="Edit"
                  className={S_ICON}
                >
                  <Pencil size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[13px] text-muted-foreground">
          {withAttendance.length === 0
            ? 'Minutes start with the roll call, so only a kind of event that takes attendance can keep them. Turn attendance on for it under Events.'
            : without.length > 0
              ? `Minutes start with the roll call, so they need attendance. Not listed, because attendance is not taken: ${without.map((c) => c.name).join(', ')}.`
              : 'Minutes start with the roll call, so they need attendance.'}
        </p>
      </CardContent>

      {editing && form && (
        <FormDialog
          wide
          title={`Minutes for ${editing.name}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" onClick={() => setEditing(null)} className={S_QUIET}>
                Cancel
              </button>
              <button
                type="submit"
                form="category-minutes-form"
                disabled={isPending}
                className={S_PRIMARY}
              >
                {isPending ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          <form id="category-minutes-form" onSubmit={save} className="space-y-4">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border px-3.5 py-3">
              <input
                type="checkbox"
                checked={form.keeps_minutes}
                onChange={(e) => setForm({ ...form, keeps_minutes: e.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-brand"
              />
              <span>
                <span className="block text-sm font-semibold text-foreground">
                  Minutes are kept
                </span>
                <span className="block text-[13px] leading-snug text-muted-foreground">
                  Each of these meetings gets an agenda and minutes.
                </span>
              </span>
            </label>
            {form.keeps_minutes && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cm-position" className={FIELD_LABEL}>
                      Minutes taken by
                    </label>
                    <select
                      id="cm-position"
                      value={form.position}
                      onChange={(e) => setForm({ ...form, position: e.target.value })}
                      className={FIELD_INPUT}
                    >
                      <option value="">The presiding officer</option>
                      {positions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cm-template" className={FIELD_LABEL}>
                      Starts from the template
                    </label>
                    <select
                      id="cm-template"
                      value={form.template}
                      onChange={(e) => setForm({ ...form, template: e.target.value })}
                      className={FIELD_INPUT}
                    >
                      {choices.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <AudiencePicker
                  id="cm-open"
                  label="Readable by"
                  kinds={MINUTES_AUDIENCES}
                  value={form.open}
                  onChange={(next) => setForm({ ...form, open: next })}
                  statuses={statuses}
                  subgroups={subgroups}
                />
                <div>
                  <AudiencePicker
                    id="cm-closed"
                    label="Closed sections readable by"
                    kinds={CLOSED_AUDIENCES}
                    value={form.closed}
                    onChange={(next) => setForm({ ...form, closed: next })}
                    statuses={statuses}
                    subgroups={subgroups}
                  />
                  <p className={HELP}>
                    Everyone else sees only that a closed session was held, and the results the
                    note-taker chooses to release.
                  </p>
                </div>
              </>
            )}
            {error && <p className={S_ERROR}>{error}</p>}
          </form>
        </FormDialog>
      )}
    </Card>
  )
}

const DEADLINE_KEY = 'general.minutes_publish_days'

/** How long the note-taker has to publish after a meeting ends (Phase 21.1). */
export function PublishDeadlineCard() {
  const { effectiveSettings } = useOrg()
  const router = useRouter()
  const saved = minutesPublishDays(effectiveSettings)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  // A value saved some other way still shows as a choice. "No deadline" stays last.
  const choices = PUBLISH_DAY_CHOICES.includes(saved)
    ? PUBLISH_DAY_CHOICES
    : [...PUBLISH_DAY_CHOICES.filter((d) => d !== 0), saved].sort((a, b) => a - b).concat(0)

  function choose(value: number) {
    if (value === saved) return
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings({ set: { [DEADLINE_KEY]: value } })
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Publishing deadline</CardTitle>
        <CardDescription>
          How long after a meeting ends the note-taker has to publish the minutes. After that the
          draft passes to the presiding officer to finish and publish. Nothing is ever published by
          itself.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <fieldset disabled={isPending} className="flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">Time to publish minutes</legend>
          {choices.map((days) => {
            const on = days === saved
            return (
              <label
                key={days}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on ? 'border-brand bg-brand/5 text-foreground' : 'border-border text-muted-foreground hover:bg-accent'}`}
              >
                <input
                  type="radio"
                  name="minutes-publish-days"
                  checked={on}
                  onChange={() => choose(days)}
                  className="sr-only"
                />
                {publishDaysLabel(days)}
              </label>
            )
          })}
        </fieldset>
        {message && (
          <p
            role={message.ok ? 'status' : 'alert'}
            className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

const REQUEST_KEY = 'general.agenda_request_hours'
const REQUEST_HOUR_CHOICES = [0, 12, 24, 48, 72]

/** How long before a meeting members' requests for agenda time close. */
export function AgendaRequestsCard() {
  const { effectiveSettings } = useOrg()
  const router = useRouter()
  const saved = agendaRequestHours(effectiveSettings)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const choices = REQUEST_HOUR_CHOICES.includes(saved)
    ? REQUEST_HOUR_CHOICES
    : [...REQUEST_HOUR_CHOICES, saved].sort((a, b) => a - b)

  function choose(value: number) {
    if (value === saved) return
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings({ set: { [REQUEST_KEY]: value } })
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Requests for agenda time</CardTitle>
        <CardDescription>
          Any member can ask the presiding officer for time at a meeting: to give a report, discuss
          a matter or make a motion. The presiding officer adds it to the agenda or declines it with
          a reason. This is when requests close, so the agenda can settle before the meeting.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <fieldset disabled={isPending} className="flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">Requests close</legend>
          {choices.map((hours) => {
            const on = hours === saved
            return (
              <label
                key={hours}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on ? 'border-brand bg-brand/5 text-foreground' : 'border-border text-muted-foreground hover:bg-accent'}`}
              >
                <input
                  type="radio"
                  name="agenda-request-hours"
                  checked={on}
                  onChange={() => choose(hours)}
                  className="sr-only"
                />
                {requestHoursLabel(hours)}
              </label>
            )
          })}
        </fieldset>
        {message && (
          <p
            role={message.ok ? 'status' : 'alert'}
            className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

const LATE_KEY = 'general.late_counts_as_present'

/** Whether arriving late at a meeting still counts as attending it. */
export function LateArrivalCard() {
  const { effectiveSettings } = useOrg()
  const router = useRouter()
  const saved = lateCountsAsPresent(effectiveSettings)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function choose(value: boolean) {
    if (value === saved) return
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings({ set: { [LATE_KEY]: value } })
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Arriving late</CardTitle>
        <CardDescription>
          A member marked present after the roll call was taken is recorded as arriving late, with
          the time. This decides whether that still counts as attending, for requirements that ask
          for a share of meetings. Leaving early is recorded too and always counts as attending.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <fieldset disabled={isPending} className="flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">A late arrival counts as</legend>
          {[
            { value: true, label: 'Counts as present' },
            { value: false, label: 'Counts as absent' },
          ].map((choice) => {
            const on = choice.value === saved
            return (
              <label
                key={choice.label}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on ? 'border-brand bg-brand/5 text-foreground' : 'border-border text-muted-foreground hover:bg-accent'}`}
              >
                <input
                  type="radio"
                  name="late-counts"
                  checked={on}
                  onChange={() => choose(choice.value)}
                  className="sr-only"
                />
                {choice.label}
              </label>
            )
          })}
        </fieldset>
        {message && (
          <p
            role={message.ok ? 'status' : 'alert'}
            className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

type TemplateForm = { id: string | null; name: string; sections: TemplateSection[] }

/**
 * The sections a meeting starts with (Phase 21.1). The built-in template can
 * be copied, not changed; a group's own can be edited and archived.
 */
export function MeetingTemplatesCard({ templates }: { templates: MeetingTemplate[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [form, setForm] = useState<TemplateForm | null>(null)
  const [formError, setFormError] = useState('')
  const [error, setError] = useState('')
  const inUse = usableTemplates(templates)
  const archived = templates.filter((t) => t.archived_at !== null)

  function open(next: TemplateForm) {
    setFormError('')
    setForm(next)
  }

  function copyName(name: string): string {
    const taken = new Set(templates.map((t) => t.name.toLowerCase()))
    let candidate = `${name} (copy)`
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${name} (copy ${n})`
    return candidate
  }

  function setSection(index: number, patch: Partial<TemplateSection>) {
    if (!form) return
    setForm({
      ...form,
      sections: form.sections.map((s, i) => {
        if (i !== index) return s
        const next = { ...s, ...patch }
        return canBeClosed(next.kind) ? next : { ...next, is_closed: false }
      }),
    })
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    const problem = templateProblem(form.name, form.sections)
    if (problem) {
      setFormError(problem)
      return
    }
    setFormError('')
    startTransition(async () => {
      const result = await saveMeetingTemplate({
        ...(form.id ? { id: form.id } : {}),
        name: form.name,
        sections: form.sections,
      })
      if (!result.success) {
        setFormError(result.error ?? 'The template was not saved. Please try again.')
        return
      }
      setForm(null)
      router.refresh()
    })
  }

  function setArchived(template: MeetingTemplate, value: boolean) {
    setError('')
    setFormError('')
    startTransition(async () => {
      const result = await archiveMeetingTemplate({ id: template.id, archived: value })
      if (!result.success) {
        const text = result.error ?? 'That did not save. Please try again.'
        if (form) setFormError(text)
        else setError(text)
        return
      }
      setForm(null)
      router.refresh()
    })
  }

  const editingTemplate = form?.id ? templates.find((t) => t.id === form.id) : undefined

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>Templates</CardTitle>
            <CardDescription>
              The sections a meeting starts with. Sections can still be added or removed during a
              meeting.
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={() =>
              open({
                id: null,
                name: '',
                sections: [
                  { title: 'Roll call', kind: 'roll_call', is_closed: false },
                  { title: 'Approval of the last minutes', kind: 'approval', is_closed: false },
                ],
              })
            }
            className={`${S_PRIMARY} shrink-0`}
          >
            <Plus size={15} />
            New template
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p className={S_ERROR}>{error}</p>}
        <ul className="divide-y divide-border rounded-xl border border-border">
          {inUse.map((t) => {
            const builtIn = t.group_id === null
            return (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    {t.name}
                    {builtIn && (
                      <span className={`${TAG} bg-muted text-muted-foreground`}>Built in</span>
                    )}
                  </p>
                  <p className="text-[13px] text-muted-foreground">{sectionsSummary(t.sections)}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    open({ id: null, name: copyName(t.name), sections: [...t.sections] })
                  }
                  aria-label={`Copy ${t.name}`}
                  title="Copy"
                  className={S_ICON}
                >
                  <Copy size={15} />
                </button>
                {!builtIn && (
                  <button
                    type="button"
                    onClick={() => open({ id: t.id, name: t.name, sections: [...t.sections] })}
                    aria-label={`Edit ${t.name}`}
                    title="Edit"
                    className={S_ICON}
                  >
                    <Pencil size={15} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        {archived.length > 0 && (
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-foreground">Archived</p>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {archived.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                  <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{t.name}</p>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setArchived(t, false)}
                    className={S_QUIET}
                  >
                    Bring back
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>

      {form && (
        <FormDialog
          wide
          title={form.id ? `Edit ${editingTemplate?.name ?? 'template'}` : 'New template'}
          onClose={() => setForm(null)}
          footer={
            <>
              {editingTemplate && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setArchived(editingTemplate, true)}
                  className={`${S_QUIET} mr-auto`}
                >
                  Archive
                </button>
              )}
              <button type="button" onClick={() => setForm(null)} className={S_QUIET}>
                Cancel
              </button>
              <button
                type="submit"
                form="meeting-template-form"
                disabled={isPending}
                className={S_PRIMARY}
              >
                {isPending ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          <form id="meeting-template-form" onSubmit={save} className="space-y-4">
            <div>
              <label htmlFor="mt-name" className={FIELD_LABEL}>
                Name
              </label>
              <input
                id="mt-name"
                type="text"
                required
                maxLength={60}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={FIELD_INPUT}
              />
            </div>
            <div>
              <p className={FIELD_LABEL}>Sections, in order</p>
              <ol className="space-y-2">
                {form.sections.map((s, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: rows have no id and are edited in place
                  <li key={i} className="rounded-xl border border-border p-3">
                    <div className="flex items-center gap-2">
                      <span className="w-5 shrink-0 text-center text-[13px] font-semibold tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <input
                        type="text"
                        aria-label={`Section ${i + 1} title`}
                        maxLength={80}
                        value={s.title}
                        onChange={(e) => setSection(i, { title: e.target.value })}
                        className={`${FIELD_INPUT} min-w-0 flex-1`}
                      />
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={() =>
                          setForm({ ...form, sections: moveSection(form.sections, i, -1) })
                        }
                        aria-label={`Move section ${i + 1} up`}
                        title="Move up"
                        className={`${S_ICON} disabled:opacity-30`}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={i === form.sections.length - 1}
                        onClick={() =>
                          setForm({ ...form, sections: moveSection(form.sections, i, 1) })
                        }
                        aria-label={`Move section ${i + 1} down`}
                        title="Move down"
                        className={`${S_ICON} disabled:opacity-30`}
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, sections: form.sections.filter((_, j) => j !== i) })
                        }
                        aria-label={`Remove section ${i + 1}`}
                        title="Remove"
                        className={S_ICON}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 pl-7">
                      <select
                        aria-label={`Section ${i + 1} kind`}
                        value={s.kind}
                        onChange={(e) => setSection(i, { kind: e.target.value as SectionKind })}
                        className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-[13px] text-foreground"
                      >
                        {SECTION_KINDS.map((kind) => (
                          <option key={kind} value={kind}>
                            {SECTION_KIND_LABELS[kind]}
                          </option>
                        ))}
                      </select>
                      {canBeClosed(s.kind) ? (
                        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-foreground">
                          <input
                            type="checkbox"
                            checked={s.is_closed}
                            onChange={(e) => setSection(i, { is_closed: e.target.checked })}
                            className="h-4 w-4 rounded border-input accent-brand"
                          />
                          <Lock size={13} className="text-muted-foreground" />
                          Closed section
                        </label>
                      ) : (
                        <span className="text-[13px] text-muted-foreground">Always open</span>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                disabled={form.sections.length >= MAX_TEMPLATE_SECTIONS}
                onClick={() =>
                  setForm({
                    ...form,
                    sections: [...form.sections, { title: '', kind: 'general', is_closed: false }],
                  })
                }
                className={`${S_QUIET} mt-2`}
              >
                <Plus size={14} />
                Add a section
              </button>
              <p className={HELP}>
                The kind decides what a section does in the meeting: roll call takes attendance,
                approval is where the last minutes are approved, and reports get a box for each
                officer. Those three are always open. A general section can be closed.
              </p>
            </div>
            {formError && <p className={S_ERROR}>{formError}</p>}
          </form>
        </FormDialog>
      )}
    </Card>
  )
}
