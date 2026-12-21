'use client'

import {
  Archive,
  ArrowRight,
  CalendarCheck,
  ClipboardCheck,
  Copy,
  DollarSign,
  Download,
  type LucideIcon,
  Pencil,
  Plus,
  Timer,
  UserRoundPlus,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  archiveRequirement,
  cloneRequirementsFromTerm,
  createRequirement,
  syncRequirementAssignments,
  updateRequirement,
} from '@/actions/requirements/manage-requirement.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { InfoHint } from '@/components/ui/info-hint'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { RequirementManagerRow } from '@/dal/requirement-managers'
import type { RequirementRow } from '@/dal/requirements'
import { useOrg } from '@/lib/context/org-context'
import { isoToZonedDate, zonedDayEndIso, zonedDayStartIso, zoneLongLabel } from '@/lib/utils/dates'
import { joinNames } from '@/lib/utils/requirement-access'

type AudienceOption = { id: string; name: string }

type TermOption = { id: string; name: string }

type Props = {
  requirements: RequirementRow[]
  /** Who runs each requirement (positions and subgroups). */
  managers: RequirementManagerRow[]
  /** Admins create, archive, copy and choose who runs what. */
  isAdmin: boolean
  /** Requirements the viewer chairs: they may edit these without being an admin. */
  chairedIds: string[]
  groupId: string
  termId: string
  termName: string
  roleTypes: AudienceOption[]
  positions: AudienceOption[]
  subgroups: AudienceOption[]
  otherTerms: TermOption[]
}

const KINDS: { value: string; label: string; help: string; icon: LucideIcon }[] = [
  {
    value: 'task',
    label: 'Task',
    help: 'Something to do once, like signing a form.',
    icon: ClipboardCheck,
  },
  {
    value: 'payment',
    label: 'Payment',
    help: 'Money owed, like dues. An officer records what comes in.',
    icon: DollarSign,
  },
  {
    value: 'attendance',
    label: 'Attendance',
    help: 'Showing up to one event. An officer marks who came.',
    icon: CalendarCheck,
  },
  {
    value: 'quota',
    label: 'Quota',
    help: 'A number to reach over the term, like 10 service hours.',
    icon: Timer,
  },
]
const KIND_BY_VALUE = new Map(KINDS.map((k) => [k.value, k]))

const ASSIGN_TO_LABELS: Record<string, string> = {
  all_active: 'All active members',
  role_types: 'Chosen roles',
  positions: 'Chosen positions',
  subgroups: 'Chosen subgroups',
  custom: 'Chosen people',
}

const CARD = 'rounded-2xl border border-border bg-card'
const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
const ICON_ACTION =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'
const HELP = 'mt-1.5 text-[13px] text-muted-foreground'

export function ManageRequirements({
  requirements,
  managers,
  isAdmin,
  chairedIds,
  groupId,
  termId,
  termName,
  roleTypes,
  positions,
  subgroups,
  otherTerms,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<RequirementRow | null>(null)
  const [archiving, setArchiving] = useState<RequirementRow | null>(null)
  const [cloneOpen, setCloneOpen] = useState(false)
  const [cloneTermId, setCloneTermId] = useState('')

  const active = requirements.filter((r) => r.is_active)
  const archived = requirements.filter((r) => !r.is_active)
  const managersFor = (id: string) => managers.filter((m) => m.requirement_id === id)

  function handleArchive() {
    if (!archiving) return
    const id = archiving.id
    setError(null)
    setNotice(null)
    startTransition(async () => {
      const result = await archiveRequirement({ id })
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      setArchiving(null)
      router.refresh()
    })
  }

  function handleSync(req: RequirementRow) {
    setError(null)
    setNotice(null)
    startTransition(async () => {
      const result = await syncRequirementAssignments({ requirementId: req.id, termId })
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      setNotice(`“${req.title}” now matches the current member list.`)
      router.refresh()
    })
  }

  function handleClone() {
    if (!cloneTermId) return
    setError(null)
    setNotice(null)
    startTransition(async () => {
      const result = await cloneRequirementsFromTerm({
        sourceTermId: cloneTermId,
        targetTermId: termId,
      })
      if (!result.success) {
        setError(result.error ?? 'The copy did not work. Please try again.')
        return
      }
      setNotice(
        `Copied ${result.data} requirement${result.data !== 1 ? 's' : ''} into ${termName}.`
      )
      setCloneOpen(false)
      setCloneTermId('')
      router.refresh()
    })
  }

  function openCreate() {
    setEditing(null)
    setDialogOpen(true)
  }

  function openEdit(req: RequirementRow) {
    setEditing(req)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="relative flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {isAdmin ? 'This term’s requirements' : 'Requirements you run'}
            </h2>
            <InfoHint
              label="About managing requirements"
              text="Create what members owe this term: tasks, payments, event attendance, or a number to reach such as service hours. Give it to everyone or to chosen roles, positions or subgroups. A requirement given to a position follows the office, so it moves to the new officer at turnover. Copy last term's set to avoid retyping, and download a spreadsheet of who has finished for national reporting."
            />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isAdmin
              ? `${active.length} active · what members owe in ${termName}`
              : `${active.length} in ${termName} · you can see everyone’s progress and act on it`}
          </p>
        </div>
        <div className={`flex flex-wrap items-center gap-2 ${isAdmin ? '' : 'hidden'}`}>
          {active.length > 0 && (
            <a
              href={`/api/export/requirements?groupId=${groupId}&termId=${termId}&termName=${encodeURIComponent(termName)}`}
              className={`${PILL} ${PILL_QUIET} gap-1.5`}
            >
              <Download size={14} />
              Download spreadsheet
            </a>
          )}
          {otherTerms.length > 0 && (
            <button
              type="button"
              onClick={() => setCloneOpen(!cloneOpen)}
              aria-expanded={cloneOpen}
              className={`${PILL} ${PILL_QUIET} gap-1.5 max-md:hidden`}
            >
              <Copy size={14} />
              Copy from another term
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className={`${PILL} ${PILL_BRAND} gap-1.5 max-md:hidden`}
          >
            <Plus size={14} />
            New requirement
          </button>
        </div>
      </div>

      {/* Creating and editing is desktop only for now (PLAN Phase 20, decision 15). */}
      {(isAdmin || chairedIds.length > 0) && (
        <p className="md:hidden rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
          {isAdmin
            ? 'Creating and editing requirements is done on a computer. Here you can follow progress and act on it.'
            : 'Editing a requirement is done on a computer. Here you can follow progress and act on it.'}
        </p>
      )}

      {error && !dialogOpen && !archiving && (
        <div role="alert" className={ERROR_BANNER}>
          {error}
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}

      {cloneOpen && (
        <div className={`${CARD} px-5 py-4`}>
          <label htmlFor="clone-term" className={FIELD_LABEL}>
            Copy every requirement from
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              id="clone-term"
              value={cloneTermId}
              onChange={(e) => setCloneTermId(e.target.value)}
              className={`${FIELD_INPUT} min-w-0 flex-1 basis-56 sm:max-w-xs`}
            >
              <option value="">Choose a term…</option>
              {otherTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleClone}
              disabled={!cloneTermId || isPending}
              className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
            >
              {isPending ? 'Copying…' : `Copy into ${termName}`}
            </button>
          </div>
          <p className={HELP}>
            Each one is copied with its due date moved to match the new term. Members start from
            zero.
          </p>
        </div>
      )}

      {active.length === 0 ? (
        <div className={`${CARD} px-5 py-10 text-center`}>
          <p className="text-sm font-semibold text-foreground">
            {isAdmin ? 'No requirements this term yet' : 'Nothing to run right now'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin
              ? `Add the first one${otherTerms.length > 0 ? ', or copy the set from another term' : ''}.`
              : 'Requirements you run that are still active show up here.'}
          </p>
        </div>
      ) : (
        <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
          {active.map((req) => {
            const kind = KIND_BY_VALUE.get(req.kind)
            const Icon = kind?.icon ?? ClipboardCheck
            const runBy = joinNames(managersFor(req.id).map((m) => m.name))
            const canEdit = isAdmin || chairedIds.includes(req.id)
            const percent =
              req.total_assignments > 0
                ? Math.round((req.completed_assignments / req.total_assignments) * 100)
                : 0
            return (
              <li
                key={req.id}
                className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3.5 md:flex-nowrap md:px-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Icon size={18} />
                </span>
                <Link href={`${pathname}/${req.id}`} className="group flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground group-hover:underline md:truncate">
                    {req.title}
                  </span>
                  <span className="block text-[13px] text-muted-foreground md:truncate">
                    {kind?.label ?? req.kind}
                    {' · '}
                    {ASSIGN_TO_LABELS[req.assign_to] ?? req.assign_to}
                    {req.due_at && (
                      <>
                        {' · Due '}
                        <DeadlineText iso={req.due_at} />
                      </>
                    )}
                  </span>
                  {runBy && (
                    <span className="mt-1 inline-block max-w-full truncate rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand align-top">
                      Run by {runBy}
                    </span>
                  )}
                </Link>
                <span className="basis-full pl-[54px] md:basis-auto md:w-[150px] md:shrink-0 md:pl-0">
                  <span className="block text-[13px] text-muted-foreground tabular-nums">
                    {req.total_assignments > 0
                      ? `${req.completed_assignments} of ${req.total_assignments} finished`
                      : 'Nobody has it yet'}
                  </span>
                  <span className="mt-1.5 block h-1.5 max-w-[150px] rounded-full bg-muted overflow-hidden">
                    <span
                      className="block h-full rounded-full bg-brand"
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                </span>
                <span className="flex basis-full items-center gap-1.5 pl-[54px] md:basis-auto md:gap-2 md:pl-0">
                  <Link
                    href={`${pathname}/${req.id}`}
                    aria-label={`Open ${req.title}`}
                    title="Open"
                    className={ICON_ACTION}
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openEdit(req)}
                      aria-label={`Edit ${req.title}`}
                      title="Edit"
                      className={`${ICON_ACTION} max-md:hidden`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleSync(req)}
                      disabled={isPending}
                      aria-label={`Update members for ${req.title}`}
                      title="Update members: give it to people who joined or changed roles since it was created"
                      className={ICON_ACTION}
                    >
                      <UserRoundPlus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null)
                        setArchiving(req)
                      }}
                      disabled={isPending}
                      aria-label={`Archive ${req.title}`}
                      title="Archive"
                      className={ICON_ACTION}
                    >
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {archived.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm font-semibold text-muted-foreground hover:text-foreground">
            {archived.length} archived requirement{archived.length !== 1 ? 's' : ''}
          </summary>
          <ul className={`${CARD} mt-2.5 divide-y divide-border overflow-hidden`}>
            {archived.map((req) => (
              <li key={req.id} className="px-4 py-3 md:px-5">
                <Link
                  href={`${pathname}/${req.id}`}
                  className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
                >
                  {req.title}
                </Link>
                <span className="text-[13px] text-muted-foreground">
                  {' · '}
                  {KIND_BY_VALUE.get(req.kind)?.label ?? req.kind}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {archiving && (
        <FormDialog
          title={`Archive “${archiving.title}”?`}
          description="Members stop seeing it on their list. What they already did is kept."
          onClose={() => setArchiving(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setArchiving(null)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleArchive}
                disabled={isPending}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Archiving…' : 'Archive'}
              </button>
            </>
          }
        >
          {error && (
            <div role="alert" className={ERROR_BANNER}>
              {error}
            </div>
          )}
        </FormDialog>
      )}

      {dialogOpen && (
        <RequirementDialog
          editing={editing}
          isAdmin={isAdmin}
          currentManagers={editing ? managersFor(editing.id) : []}
          termId={termId}
          roleTypes={roleTypes}
          positions={positions}
          subgroups={subgroups}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </div>
  )
}

type DialogProps = {
  editing: RequirementRow | null
  isAdmin: boolean
  currentManagers: RequirementManagerRow[]
  termId: string
  roleTypes: AudienceOption[]
  positions: AudienceOption[]
  subgroups: AudienceOption[]
  onClose: () => void
}

type FormState = {
  title: string
  description: string
  kind: string
  due_at: string
  occurs_at: string
  amount_dollars: string
  quota_target: string
  quota_unit: string
  requires_verification: boolean
  assign_to: string
  audience_role_type_ids: string[]
  audience_position_ids: string[]
  audience_subgroup_ids: string[]
  manager_position_ids: string[]
  manager_subgroup_ids: string[]
}

function RequirementDialog({
  editing,
  isAdmin,
  currentManagers,
  termId,
  roleTypes,
  positions,
  subgroups,
  onClose,
}: DialogProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  // Dates are chapter dates: due = end of that chapter day (Phase 19)
  const { chapterTimeZone: tz } = useOrg()
  const [form, setForm] = useState<FormState>({
    title: editing?.title ?? '',
    description: editing?.description ?? '',
    kind: editing?.kind ?? 'task',
    due_at: editing?.due_at ? isoToZonedDate(editing.due_at, tz) : '',
    occurs_at: editing?.occurs_at ? isoToZonedDate(editing.occurs_at, tz) : '',
    amount_dollars: editing?.amount_cents ? (editing.amount_cents / 100).toString() : '',
    quota_target: editing?.quota_target?.toString() ?? '',
    quota_unit: editing?.quota_unit ?? '',
    requires_verification: editing?.requires_verification ?? false,
    assign_to: editing?.assign_to ?? 'all_active',
    audience_role_type_ids: editing?.audience_role_type_ids ?? [],
    audience_position_ids: editing?.audience_position_ids ?? [],
    audience_subgroup_ids: editing?.audience_subgroup_ids ?? [],
    manager_position_ids: currentManagers.flatMap((m) => (m.position_id ? [m.position_id] : [])),
    manager_subgroup_ids: currentManagers.flatMap((m) => (m.subgroup_id ? [m.subgroup_id] : [])),
  })

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function toggleArrayItem(
    key:
      | 'audience_role_type_ids'
      | 'audience_position_ids'
      | 'audience_subgroup_ids'
      | 'manager_position_ids'
      | 'manager_subgroup_ids',
    id: string
  ) {
    setForm((f) => {
      const arr = f[key]
      return { ...f, [key]: arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id] }
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    startTransition(async () => {
      if (editing) {
        const result = await updateRequirement({
          id: editing.id,
          title: form.title,
          description: form.description || null,
          // Due = end of that chapter day; the event date = its start
          due_at: form.due_at ? zonedDayEndIso(form.due_at, tz) : null,
          occurs_at: form.occurs_at ? zonedDayStartIso(form.occurs_at, tz) : null,
          amount_cents: form.amount_dollars ? Math.round(Number(form.amount_dollars) * 100) : null,
          quota_target: form.quota_target ? Number(form.quota_target) : null,
          quota_unit: form.quota_unit || null,
          requires_verification: form.requires_verification,
          // Only an admin chooses who runs it; the chair's edit leaves it alone.
          ...(isAdmin
            ? {
                manager_position_ids: form.manager_position_ids,
                manager_subgroup_ids: form.manager_subgroup_ids,
              }
            : {}),
        })
        if (!result.success) {
          setError(result.error ?? 'Your changes were not saved. Please try again.')
          return
        }
      } else {
        const result = await createRequirement({
          title: form.title,
          description: form.description || null,
          kind: form.kind as 'task',
          // Due = end of that chapter day; the event date = its start
          due_at: form.due_at ? zonedDayEndIso(form.due_at, tz) : null,
          occurs_at: form.occurs_at ? zonedDayStartIso(form.occurs_at, tz) : null,
          amount_cents: form.amount_dollars ? Math.round(Number(form.amount_dollars) * 100) : null,
          quota_target: form.quota_target ? Number(form.quota_target) : null,
          quota_unit: form.quota_unit || null,
          requires_verification: form.requires_verification,
          assign_to: form.assign_to as 'all_active',
          audience_role_type_ids:
            form.assign_to === 'role_types' ? form.audience_role_type_ids : null,
          audience_position_ids: form.assign_to === 'positions' ? form.audience_position_ids : null,
          audience_subgroup_ids: form.assign_to === 'subgroups' ? form.audience_subgroup_ids : null,
          manager_position_ids: form.manager_position_ids,
          manager_subgroup_ids: form.manager_subgroup_ids,
          term_id: termId,
        })
        if (!result.success) {
          setError(result.error ?? 'The requirement was not created. Please try again.')
          return
        }
      }
      router.refresh()
      onClose()
    })
  }

  const isCreate = !editing
  const kind = editing?.kind ?? form.kind
  const audience =
    form.assign_to === 'role_types'
      ? { key: 'audience_role_type_ids' as const, label: 'Which roles', options: roleTypes }
      : form.assign_to === 'positions'
        ? { key: 'audience_position_ids' as const, label: 'Which positions', options: positions }
        : form.assign_to === 'subgroups'
          ? { key: 'audience_subgroup_ids' as const, label: 'Which subgroups', options: subgroups }
          : null
  const audienceMissing = audience !== null && form[audience.key].length === 0

  return (
    <FormDialog
      title={isCreate ? 'New requirement' : 'Edit requirement'}
      description={
        isCreate
          ? 'Something members owe this term.'
          : 'The kind and who it is for cannot be changed after it is created.'
      }
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          <button
            type="submit"
            form="requirement-form"
            disabled={isPending || !form.title.trim() || (isCreate && audienceMissing)}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {isPending ? 'Saving…' : isCreate ? 'Create requirement' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="requirement-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}

        <div>
          <label htmlFor="req-title" className={FIELD_LABEL}>
            Title
          </label>
          <input
            id="req-title"
            type="text"
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            required
            placeholder="e.g. Spring dues"
            className={FIELD_INPUT}
          />
        </div>

        <div>
          <label htmlFor="req-description" className={FIELD_LABEL}>
            Details <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="req-description"
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            rows={2}
            className={`${FIELD_INPUT} resize-none`}
          />
        </div>

        {isCreate && (
          <fieldset className="min-w-0">
            <legend className={FIELD_LABEL}>Kind</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {KINDS.map((k) => {
                const on = form.kind === k.value
                return (
                  <label
                    key={k.value}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 transition-colors ${on ? 'border-brand bg-brand/5' : 'border-border hover:bg-accent'}`}
                  >
                    <input
                      type="radio"
                      name="req-kind"
                      value={k.value}
                      checked={on}
                      onChange={() => update('kind', k.value)}
                      className="sr-only"
                    />
                    <k.icon
                      size={16}
                      className={`mt-0.5 shrink-0 ${on ? 'text-brand' : 'text-muted-foreground'}`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{k.label}</span>
                      <span className="block text-[13px] leading-snug text-muted-foreground">
                        {k.help}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}

        {kind === 'payment' && (
          <div>
            <label htmlFor="req-amount" className={FIELD_LABEL}>
              Amount each person owes
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <input
                id="req-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={form.amount_dollars}
                onChange={(e) => update('amount_dollars', e.target.value)}
                placeholder="0.00"
                className={`${FIELD_INPUT} pl-7`}
              />
            </div>
          </div>
        )}

        {kind === 'quota' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="req-target" className={FIELD_LABEL}>
                Number to reach
              </label>
              <input
                id="req-target"
                type="number"
                inputMode="numeric"
                min="1"
                value={form.quota_target}
                onChange={(e) => update('quota_target', e.target.value)}
                placeholder="10"
                className={FIELD_INPUT}
              />
            </div>
            <div>
              <label htmlFor="req-unit" className={FIELD_LABEL}>
                Counted in
              </label>
              <input
                id="req-unit"
                type="text"
                value={form.quota_unit}
                onChange={(e) => update('quota_unit', e.target.value)}
                placeholder="hours"
                className={FIELD_INPUT}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {kind === 'attendance' && (
            <div>
              <label htmlFor="req-occurs" className={FIELD_LABEL}>
                Event date
              </label>
              <input
                id="req-occurs"
                type="date"
                value={form.occurs_at}
                onChange={(e) => update('occurs_at', e.target.value)}
                className={FIELD_INPUT}
              />
            </div>
          )}
          <div>
            <label htmlFor="req-due" className={FIELD_LABEL}>
              Due date <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="req-due"
              type="date"
              value={form.due_at}
              onChange={(e) => update('due_at', e.target.value)}
              className={FIELD_INPUT}
            />
            <p className={HELP}>Due by 11:59 PM, {zoneLongLabel(tz)}.</p>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border px-3.5 py-3">
          <input
            type="checkbox"
            checked={form.requires_verification}
            onChange={(e) => update('requires_verification', e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-brand"
          />
          <span>
            <span className="block text-sm font-semibold text-foreground">
              An officer has to confirm it
            </span>
            <span className="block text-[13px] leading-snug text-muted-foreground">
              When a member says they are done, it waits for an officer before it counts.
            </span>
          </span>
        </label>

        {isCreate && (
          <div>
            <label htmlFor="req-assign" className={FIELD_LABEL}>
              Who is it for
            </label>
            <select
              id="req-assign"
              value={form.assign_to}
              onChange={(e) => update('assign_to', e.target.value)}
              className={FIELD_INPUT}
            >
              <option value="all_active">All active members</option>
              <option value="role_types">Chosen roles</option>
              <option value="positions">Chosen positions</option>
              <option value="subgroups">Chosen subgroups</option>
            </select>
            {form.assign_to === 'positions' && (
              <p className={HELP}>
                It follows the office, not the person: when a new officer takes over, it moves to
                them.
              </p>
            )}
          </div>
        )}

        {isCreate && audience && (
          <CheckboxGroup
            label={audience.label}
            options={audience.options}
            selected={form[audience.key]}
            onToggle={(id) => toggleArrayItem(audience.key, id)}
          />
        )}

        {isAdmin && (
          <fieldset className="min-w-0 border-t border-border pt-4">
            <legend className="sr-only">Who runs it</legend>
            <p className={FIELD_LABEL}>
              Who runs it <span className="font-normal text-muted-foreground">(optional)</span>
            </p>
            <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">
              Whoever holds one of these offices, or sits on one of these committees, can see
              everyone&rsquo;s progress and act on it. The chair can also edit it and excuse people.
              Admins can always step in.
            </p>
            <CheckboxGroup
              label="Offices"
              options={positions}
              selected={form.manager_position_ids}
              onToggle={(id) => toggleArrayItem('manager_position_ids', id)}
            />
            <div className="mt-3">
              <CheckboxGroup
                label="Committees and other subgroups"
                options={subgroups}
                selected={form.manager_subgroup_ids}
                onToggle={(id) => toggleArrayItem('manager_subgroup_ids', id)}
              />
            </div>
          </fieldset>
        )}
      </form>
    </FormDialog>
  )
}

function CheckboxGroup({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string
  options: AudienceOption[]
  selected: string[]
  onToggle: (id: string) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={FIELD_LABEL}>{label}</legend>
      {options.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">This group has none set up yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const on = selected.includes(opt.id)
            return (
              <label
                key={opt.id}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on ? 'border-brand bg-brand/10 text-brand' : 'border-border text-foreground hover:bg-accent'}`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => onToggle(opt.id)}
                  className="sr-only"
                />
                {opt.name}
              </label>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}
