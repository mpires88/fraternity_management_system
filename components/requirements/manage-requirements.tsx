'use client'

import {
  Archive,
  ArrowRight,
  CalendarCheck,
  ClipboardCheck,
  Copy,
  DollarSign,
  Download,
  FolderPlus,
  ListChecks,
  Lock,
  type LucideIcon,
  Pencil,
  Percent,
  Plus,
  Send,
  Timer,
  UserRoundPlus,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  proposeLateAdditions,
  proposeRequirementChange,
} from '@/actions/requirements/change-proposal.action'
import {
  archiveRequirement,
  cloneRequirementsFromTerm,
  createRequirement,
  syncRequirementAssignments,
  updateRequirement,
} from '@/actions/requirements/manage-requirement.action'
import { archiveProgram, createProgram, updateProgram } from '@/actions/requirements/program.action'
import { publishRequirements } from '@/actions/requirements/publish.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { InfoHint } from '@/components/ui/info-hint'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { RequirementManagerRow } from '@/dal/requirement-managers'
import type { RequirementRow } from '@/dal/requirements'
import { useOrg } from '@/lib/context/org-context'
import { isoToZonedDate, zonedDayEndIso, zonedDayStartIso, zoneLongLabel } from '@/lib/utils/dates'
import { joinNames } from '@/lib/utils/requirement-access'
import { ENTRY_CONFIRMATION_OPTIONS, type EntryConfirmation } from '@/lib/utils/requirement-entries'
import {
  effectiveManagerNames,
  FIRMNESS,
  groupByProgram,
  type ProgramFirmness,
  type ProgramRow,
} from '@/lib/utils/requirement-programs'
import {
  APPROVER_LABELS,
  changedRules,
  PROPOSAL_REASON_MAX,
  PROPOSAL_REASON_MIN,
} from '@/lib/utils/requirement-proposals'
import {
  fixWindowEnds,
  fixWindowLabel,
  harderChanges,
  inFixWindow,
  LATE_REASON_MAX,
  LATE_REASON_MIN,
  lockedChangeProblem,
  needsLateReason,
} from '@/lib/utils/requirement-stage'
import { describeAudience } from '@/lib/utils/requirements'
import { changeApprover, changeNoticeDays, fixWindowHours } from '@/lib/utils/settings'

type AudienceOption = { id: string; name: string }

type TermOption = { id: string; name: string }

type Props = {
  requirements: RequirementRow[]
  /** Who runs each requirement (positions and subgroups). */
  managers: RequirementManagerRow[]
  /** This term's active programs. */
  programs: ProgramRow[]
  /** Which program each requirement belongs to (absent = none). */
  programIdByRequirement: Record<string, string>
  /** Programs of the other terms, for copying one program at a time. */
  otherTermPrograms: { id: string; name: string; term_id: string }[]
  /** Admins create, archive, copy and choose who runs what. */
  isAdmin: boolean
  /** Requirements the viewer chairs: they may edit these without being an admin. */
  chairedIds: string[]
  /** Requirements with a change (or their late addition) waiting for approval. */
  proposedIds: string[]
  groupId: string
  termId: string
  termName: string
  roleTypes: AudienceOption[]
  statuses: AudienceOption[]
  positions: AudienceOption[]
  subgroups: AudienceOption[]
  /** Event categories, for attendance-rate requirements. */
  eventCategories: EventCategoryOption[]
  otherTerms: TermOption[]
}

export type EventCategoryOption = { id: string; name: string; archived: boolean }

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
  {
    value: 'attendance_rate',
    label: 'Attendance rate',
    help: 'A share of events to attend, like 75% of chapter meetings. Counted automatically.',
    icon: Percent,
  },
]
const KIND_BY_VALUE = new Map(KINDS.map((k) => [k.value, k]))

const CARD = 'rounded-2xl border border-border bg-card'
const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
const ICON_ACTION =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'
const HELP = 'mt-1.5 text-[13px] text-muted-foreground'

export function ManageRequirements({
  requirements,
  managers,
  programs,
  programIdByRequirement,
  otherTermPrograms,
  isAdmin,
  chairedIds,
  proposedIds,
  groupId,
  termId,
  termName,
  roleTypes,
  statuses,
  positions,
  subgroups,
  eventCategories,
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
  const [cloneProgramId, setCloneProgramId] = useState('')
  /** The program a new requirement starts in ('' = none). */
  const [createInProgram, setCreateInProgram] = useState('')
  const [programDialog, setProgramDialog] = useState<{ editing: ProgramRow | null } | null>(null)
  const [archivingProgram, setArchivingProgram] = useState<ProgramRow | null>(null)
  const [publishOpen, setPublishOpen] = useState(false)
  const [publishReason, setPublishReason] = useState('')

  const audienceNames = Object.fromEntries(
    [...roleTypes, ...statuses, ...positions, ...subgroups].map((o) => [o.id, o.name])
  )
  const active = requirements.filter((r) => r.is_active)
  const archived = requirements.filter((r) => !r.is_active)
  // Drafts: members do not see them and nobody has them yet (Phase 20.5a).
  const drafts = active.filter((r) => r.stage === 'draft')
  // Drafts already sent for approval as late additions wait there (Phase 20.5b).
  const unsentDrafts = drafts.filter((r) => !proposedIds.includes(r.id))
  const { effectiveSettings } = useOrg()
  const approverLabel = APPROVER_LABELS[changeApprover(effectiveSettings)].toLowerCase()
  // How long after publishing an admin can still correct one (a chapter setting).
  const fixHours = fixWindowHours(effectiveSettings)
  const managersFor = (id: string) => managers.filter((m) => m.requirement_id === id)
  // Admins see every program (an empty one needs its first requirement);
  // people who run something see only the programs their requirements are in.
  const sections = groupByProgram(active, programIdByRequirement, programs, isAdmin)
  const hasPrograms = sections.some((s) => s.program !== null)
  const cloneTermPrograms = otherTermPrograms.filter((p) => p.term_id === cloneTermId)

  function handleArchiveProgram() {
    if (!archivingProgram) return
    const { id, name } = archivingProgram
    setError(null)
    setNotice(null)
    startTransition(async () => {
      const result = await archiveProgram({ id })
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      setArchivingProgram(null)
      setNotice(`“${name}” and its requirements were archived.`)
      router.refresh()
    })
  }

  function handlePublish(late: boolean) {
    const count = unsentDrafts.length
    setError(null)
    setNotice(null)
    startTransition(async () => {
      // Adding to a term that is already published needs approval first.
      if (late) {
        const result = await proposeLateAdditions({ termId, reason: publishReason })
        if (!result.success) {
          setError(result.error ?? 'That did not work. Please try again.')
          return
        }
        setPublishOpen(false)
        setPublishReason('')
        setNotice(
          `Sent ${count} requirement${count !== 1 ? 's' : ''} for approval by ${approverLabel}. Members see ${count !== 1 ? 'them' : 'it'} only once approved.`
        )
        router.refresh()
        return
      }
      const result = await publishRequirements({ termId })
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      setPublishOpen(false)
      setPublishReason('')
      setNotice(
        `Published ${count} requirement${count !== 1 ? 's' : ''}. Members can see ${count !== 1 ? 'them' : 'it'} now and were told once.`
      )
      router.refresh()
    })
  }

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
        ...(cloneProgramId ? { programId: cloneProgramId } : {}),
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
      setCloneProgramId('')
      router.refresh()
    })
  }

  function openCreate(programId = '') {
    setEditing(null)
    setCreateInProgram(programId)
    setDialogOpen(true)
  }

  function openEdit(req: RequirementRow) {
    setEditing(req)
    setDialogOpen(true)
  }

  function renderRow(req: RequirementRow) {
    const kind = KIND_BY_VALUE.get(req.kind)
    const Icon = kind?.icon ?? ClipboardCheck
    // Named on the requirement itself; a program's own offices show on its header.
    const runBy = joinNames(managersFor(req.id).map((m) => m.name))
    const canEdit = isAdmin || chairedIds.includes(req.id)
    const isDraft = req.stage === 'draft'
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
          <span className="flex items-center gap-2">
            <span className="min-w-0 text-sm font-semibold text-foreground group-hover:underline md:truncate">
              {req.title}
            </span>
            {isDraft && (
              <span className="shrink-0 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-warning">
                {proposedIds.includes(req.id) ? 'Waiting for approval' : 'Draft'}
              </span>
            )}
            {!isDraft && proposedIds.includes(req.id) && (
              <span className="shrink-0 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand">
                Change waiting
              </span>
            )}
          </span>
          <span className="block text-[13px] text-muted-foreground md:truncate">
            {kind?.label ?? req.kind}
            {' · '}
            {describeAudience(req, audienceNames)}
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
            {isDraft
              ? 'Not published yet'
              : req.total_assignments > 0
                ? `${req.completed_assignments} of ${req.total_assignments} finished`
                : 'Nobody has it yet'}
          </span>
          {!isDraft && (
            <span className="mt-1.5 block h-1.5 max-w-[150px] rounded-full bg-muted overflow-hidden">
              <span
                className="block h-full rounded-full bg-brand"
                style={{ width: `${percent}%` }}
              />
            </span>
          )}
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
          {isAdmin && !isDraft && (
            <button
              type="button"
              onClick={() => handleSync(req)}
              disabled={isPending}
              aria-label={`Update members for ${req.title}`}
              title="Update members: this happens by itself during the term. Use it to catch up anyone still missing."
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
              text="New requirements start as drafts that members cannot see; publish them when the set is ready. For a short while after publishing (48 hours unless your settings say otherwise) an admin can still correct a mistake; from then on they can be made easier but not harder. Create what members owe this term: tasks, payments, event attendance, or a number to reach such as service hours. Give it to everyone or to chosen roles, positions or subgroups. A requirement given to a position follows the office, so it moves to the new officer at turnover. Copy last term's set to avoid retyping, and download a spreadsheet of who has finished for national reporting."
            />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isAdmin
              ? `${active.length - drafts.length} published${drafts.length > 0 ? `, ${drafts.length} draft${drafts.length !== 1 ? 's' : ''}` : ''} · what members owe in ${termName}`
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
            onClick={() => {
              setError(null)
              setProgramDialog({ editing: null })
            }}
            className={`${PILL} ${PILL_QUIET} gap-1.5 max-md:hidden`}
          >
            <FolderPlus size={14} />
            New program
          </button>
          <button
            type="button"
            onClick={() => openCreate()}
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

      {error &&
        !dialogOpen &&
        !archiving &&
        !programDialog &&
        !archivingProgram &&
        !publishOpen && (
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

      {drafts.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-warning/40 bg-warning/10 px-5 py-4">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-sm font-semibold text-foreground">
              {drafts.length} draft{drafts.length !== 1 ? 's' : ''} not published yet
            </p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {unsentDrafts.length === 0
                ? 'All of them are waiting for approval. Members see them once approved.'
                : isAdmin
                  ? 'Members cannot see drafts and nobody has them yet. Change anything you like, then publish them together.'
                  : 'Members cannot see drafts yet. An admin publishes them.'}
            </p>
          </div>
          {isAdmin && unsentDrafts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setError(null)
                setPublishOpen(true)
              }}
              disabled={isPending}
              className={`${PILL} ${PILL_BRAND} gap-1.5 px-4 py-2 disabled:opacity-50`}
            >
              <Send size={14} />
              Publish {unsentDrafts.length} draft{unsentDrafts.length !== 1 ? 's' : ''}
            </button>
          )}
        </div>
      )}

      {publishOpen && (
        <PublishDialog
          drafts={unsentDrafts}
          approverLabel={approverLabel}
          noticeDays={changeNoticeDays(effectiveSettings)}
          late={needsLateReason(
            active.filter((r) => r.stage === 'published').map((r) => r.published_at),
            fixHours,
            new Date()
          )}
          fixHours={fixHours}
          reason={publishReason}
          onReason={setPublishReason}
          error={error}
          busy={isPending}
          onPublish={handlePublish}
          onClose={() => setPublishOpen(false)}
        />
      )}

      {cloneOpen && (
        <div className={`${CARD} px-5 py-4`}>
          <label htmlFor="clone-term" className={FIELD_LABEL}>
            Copy from
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              id="clone-term"
              value={cloneTermId}
              onChange={(e) => {
                setCloneTermId(e.target.value)
                setCloneProgramId('')
              }}
              className={`${FIELD_INPUT} min-w-0 flex-1 basis-56 sm:max-w-xs`}
            >
              <option value="">Choose a term…</option>
              {otherTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {cloneTermPrograms.length > 0 && (
              <select
                aria-label="What to copy"
                value={cloneProgramId}
                onChange={(e) => setCloneProgramId(e.target.value)}
                className={`${FIELD_INPUT} min-w-0 flex-1 basis-56 sm:max-w-xs`}
              >
                <option value="">Everything</option>
                {cloneTermPrograms.map((p) => (
                  <option key={p.id} value={p.id}>
                    Only {p.name}
                  </option>
                ))}
              </select>
            )}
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
            Each requirement is copied with its due date moved to match the new term, in the same
            program and run by the same offices and committees. Members start from zero.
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
        sections.map((section) => (
          <section key={section.program?.id ?? 'none'} className={`${CARD} overflow-hidden`}>
            {section.program ? (
              <ProgramHeader
                program={section.program}
                audienceNames={audienceNames}
                count={section.items.length}
                readinessHref={`${pathname}/programs/${section.program.id}`}
                isAdmin={isAdmin}
                busy={isPending}
                onAdd={() => openCreate(section.program?.id)}
                onEdit={() => {
                  setError(null)
                  setProgramDialog({ editing: section.program })
                }}
                onArchive={() => {
                  setError(null)
                  setArchivingProgram(section.program)
                }}
              />
            ) : (
              hasPrograms && (
                <div className="border-b border-border bg-muted/40 px-4 py-3 md:px-5">
                  <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
                    Not in a program
                  </h3>
                </div>
              )
            )}
            {section.items.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted-foreground md:px-5">
                Nothing in this program yet. Add its first requirement.
              </p>
            ) : (
              <ul className="divide-y divide-border">{section.items.map(renderRow)}</ul>
            )}
          </section>
        ))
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

      {archivingProgram && (
        <FormDialog
          title={`Archive “${archivingProgram.name}”?`}
          description="The program and every requirement in it leave members' lists. What they already did is kept."
          onClose={() => setArchivingProgram(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setArchivingProgram(null)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleArchiveProgram}
                disabled={isPending}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Archiving…' : 'Archive program'}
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

      {programDialog && (
        <ProgramDialog
          editing={programDialog.editing}
          termId={termId}
          roleTypes={roleTypes}
          statuses={statuses}
          positions={positions}
          subgroups={subgroups}
          onClose={() => setProgramDialog(null)}
        />
      )}

      {dialogOpen && (
        <RequirementDialog
          editing={editing}
          programs={programs}
          currentProgramId={editing ? (programIdByRequirement[editing.id] ?? '') : createInProgram}
          isAdmin={isAdmin}
          currentManagers={editing ? managersFor(editing.id) : []}
          hasOpenProposal={editing ? proposedIds.includes(editing.id) : false}
          onSentForApproval={(title) =>
            setNotice(
              `Your change to “${title}” was sent for approval by ${approverLabel}. Nothing changes for members until it is approved.`
            )
          }
          termId={termId}
          roleTypes={roleTypes}
          statuses={statuses}
          positions={positions}
          subgroups={subgroups}
          eventCategories={eventCategories}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </div>
  )
}

type DialogProps = {
  editing: RequirementRow | null
  programs: ProgramRow[]
  /** '' = not in a program */
  currentProgramId: string
  isAdmin: boolean
  currentManagers: RequirementManagerRow[]
  /** This requirement already has a change waiting for approval. */
  hasOpenProposal: boolean
  onSentForApproval: (title: string) => void
  termId: string
  roleTypes: AudienceOption[]
  statuses: AudienceOption[]
  positions: AudienceOption[]
  subgroups: AudienceOption[]
  eventCategories: EventCategoryOption[]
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
  entry_confirmation: EntryConfirmation
  count_each_person_once: boolean
  /** Attendance rate: '' = every event that takes attendance. */
  rate_category_id: string
  assign_to: string
  audience_role_type_ids: string[]
  audience_status_ids: string[]
  audience_position_ids: string[]
  audience_subgroup_ids: string[]
  manager_position_ids: string[]
  manager_subgroup_ids: string[]
  program_id: string
}

function RequirementDialog({
  editing,
  programs,
  currentProgramId,
  isAdmin,
  currentManagers,
  hasOpenProposal,
  onSentForApproval,
  termId,
  roleTypes,
  statuses,
  positions,
  subgroups,
  eventCategories,
  onClose,
}: DialogProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  // Set once a save turned out to make a published requirement harder: the
  // same form then asks for a reason and sends it for approval (Phase 20.5b).
  const [harder, setHarder] = useState<string[] | null>(null)
  const [proposalReason, setProposalReason] = useState('')

  // Dates are chapter dates: due = end of that chapter day (Phase 19)
  const { chapterTimeZone: tz, effectiveSettings } = useOrg()
  // For a while after publishing (a chapter setting) an admin can still correct a mistake.
  const fixHours = fixWindowHours(effectiveSettings)
  const fixing =
    isAdmin &&
    editing?.stage === 'published' &&
    inFixWindow(editing.published_at, fixHours, new Date())
  const fixUntil = fixing
    ? fixWindowEnds(editing?.published_at ?? null, fixHours)?.toLocaleString(undefined, {
        weekday: 'long',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null
  const startProgram = editing ? undefined : programs.find((p) => p.id === currentProgramId)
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
    entry_confirmation: editing?.entry_confirmation ?? 'runners',
    count_each_person_once: editing?.count_each_person_once ?? false,
    rate_category_id: editing?.rate_category_id ?? '',
    // A new requirement starts with its program's "who it is for".
    assign_to: editing?.assign_to ?? startProgram?.assign_to ?? 'all_active',
    audience_role_type_ids:
      editing?.audience_role_type_ids ?? startProgram?.audience_role_type_ids ?? [],
    audience_status_ids: editing?.audience_status_ids ?? startProgram?.audience_status_ids ?? [],
    audience_position_ids:
      editing?.audience_position_ids ?? startProgram?.audience_position_ids ?? [],
    audience_subgroup_ids:
      editing?.audience_subgroup_ids ?? startProgram?.audience_subgroup_ids ?? [],
    program_id: currentProgramId,
    manager_position_ids: currentManagers.flatMap((m) => (m.position_id ? [m.position_id] : [])),
    manager_subgroup_ids: currentManagers.flatMap((m) => (m.subgroup_id ? [m.subgroup_id] : [])),
  })

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  /** Choosing a program on a new requirement brings in the program's "who it is for". */
  function pickProgram(programId: string) {
    const program = programs.find((p) => p.id === programId)
    setForm((f) =>
      editing || !program
        ? { ...f, program_id: programId }
        : {
            ...f,
            program_id: programId,
            assign_to: program.assign_to,
            audience_role_type_ids: program.audience_role_type_ids ?? [],
            audience_status_ids: program.audience_status_ids ?? [],
            audience_position_ids: program.audience_position_ids ?? [],
            audience_subgroup_ids: program.audience_subgroup_ids ?? [],
          }
    )
  }

  function toggleArrayItem(
    key:
      | 'audience_role_type_ids'
      | 'audience_status_ids'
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

    if (form.kind === 'attendance_rate') {
      const share = Number(form.quota_target)
      if (!Number.isInteger(share) || share < 1 || share > 100) {
        setError('Enter the share to reach as a whole number from 1 to 100.')
        return
      }
    }

    // Due = end of that chapter day; the event date = its start
    const rules = {
      due_at: form.due_at ? zonedDayEndIso(form.due_at, tz) : null,
      occurs_at: form.occurs_at ? zonedDayStartIso(form.occurs_at, tz) : null,
      amount_cents: form.amount_dollars ? Math.round(Number(form.amount_dollars) * 100) : null,
      quota_target: form.quota_target ? Number(form.quota_target) : null,
      requires_verification: form.kind === 'attendance_rate' ? false : form.requires_verification,
    }
    // Published = locked: say why here rather than after a round trip.
    let sendForApproval = false
    if (editing && editing.stage === 'published' && !fixing) {
      if (strictProgram) {
        const problem = lockedChangeProblem(editing, rules, true)
        if (problem) {
          setError(problem)
          return
        }
      } else {
        const nowHarder = harderChanges(editing, rules)
        if (nowHarder.length > 0) {
          if (hasOpenProposal) {
            setError(
              'This requirement already has a change waiting for approval. Wait for the decision, or withdraw it first.'
            )
            return
          }
          // First time: explain and ask for the reason.
          if (harder === null || proposalReason.trim().length < PROPOSAL_REASON_MIN) {
            setHarder(nowHarder)
            return
          }
          sendForApproval = true
        } else if (harder !== null) {
          setHarder(null)
        }
      }
    }

    startTransition(async () => {
      if (editing && sendForApproval) {
        // The wording is saved now; the rules wait for approval.
        const saved = await updateRequirement({
          id: editing.id,
          title: form.title,
          description: form.description || null,
          due_at: editing.due_at,
          occurs_at: editing.occurs_at,
          amount_cents: editing.amount_cents,
          quota_target: editing.quota_target,
          requires_verification: editing.requires_verification,
          quota_unit: form.quota_unit || null,
        })
        if (!saved.success) {
          setError(saved.error ?? 'Your changes were not saved. Please try again.')
          return
        }
        const result = await proposeRequirementChange({
          requirementId: editing.id,
          changes: changedRules(editing, rules),
          reason: proposalReason,
        })
        if (!result.success) {
          setError(result.error ?? 'The change was not sent for approval. Please try again.')
          return
        }
        onSentForApproval(form.title)
      } else if (editing) {
        const result = await updateRequirement({
          id: editing.id,
          title: form.title,
          description: form.description || null,
          ...rules,
          quota_unit: form.quota_unit || null,
          // How entries are confirmed is settled when it is published.
          ...(editing.kind === 'quota' && (editing.stage === 'draft' || fixing)
            ? {
                entry_confirmation: form.entry_confirmation,
                count_each_person_once:
                  form.entry_confirmation === 'named_member' && form.count_each_person_once,
              }
            : {}),
          // Which events count is settled when it is published.
          ...(editing.kind === 'attendance_rate' && (editing.stage === 'draft' || fixing)
            ? { rate_category_id: form.rate_category_id || null }
            : {}),
          ...(editing.stage === 'draft'
            ? {
                assign_to: form.assign_to as 'all_active',
                audience_role_type_ids: form.audience_role_type_ids,
                audience_status_ids: form.audience_status_ids,
                audience_position_ids: form.audience_position_ids,
                audience_subgroup_ids: form.audience_subgroup_ids,
              }
            : {}),
          // Only an admin chooses who runs it; the chair's edit leaves it alone.
          ...(isAdmin
            ? {
                program_id: form.program_id || null,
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
          requires_verification:
            form.kind === 'quota' || form.kind === 'attendance_rate'
              ? false
              : form.requires_verification,
          ...(form.kind === 'attendance_rate'
            ? { rate_category_id: form.rate_category_id || null }
            : {}),
          ...(form.kind === 'quota'
            ? {
                entry_confirmation: form.entry_confirmation,
                count_each_person_once:
                  form.entry_confirmation === 'named_member' && form.count_each_person_once,
              }
            : {}),
          assign_to: form.assign_to as 'all_active',
          audience_role_type_ids:
            form.assign_to === 'role_types' ? form.audience_role_type_ids : null,
          audience_status_ids: form.assign_to === 'statuses' ? form.audience_status_ids : null,
          audience_position_ids: form.assign_to === 'positions' ? form.audience_position_ids : null,
          audience_subgroup_ids: form.assign_to === 'subgroups' ? form.audience_subgroup_ids : null,
          manager_position_ids: form.manager_position_ids,
          manager_subgroup_ids: form.manager_subgroup_ids,
          program_id: form.program_id || null,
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
  // Who it is for can change until it is published.
  const isDraft = !editing || editing.stage === 'draft'
  const strictProgram = programs.find((p) => p.id === currentProgramId)?.firmness === 'strict'
  const inherited = effectiveManagerNames(
    [],
    programs.find((p) => p.id === form.program_id)
  )
  const kind = editing?.kind ?? form.kind
  const audience =
    form.assign_to === 'role_types'
      ? { key: 'audience_role_type_ids' as const, label: 'Which roles', options: roleTypes }
      : form.assign_to === 'statuses'
        ? { key: 'audience_status_ids' as const, label: 'Which statuses', options: statuses }
        : form.assign_to === 'positions'
          ? { key: 'audience_position_ids' as const, label: 'Which positions', options: positions }
          : form.assign_to === 'subgroups'
            ? {
                key: 'audience_subgroup_ids' as const,
                label: 'Which subgroups',
                options: subgroups,
              }
            : null
  const audienceMissing = audience !== null && form[audience.key].length === 0

  return (
    <FormDialog
      title={isCreate ? 'New requirement' : 'Edit requirement'}
      description={
        isCreate
          ? 'Something members owe this term.'
          : isDraft
            ? 'A draft: members cannot see it yet. Everything but the kind can still change.'
            : fixing
              ? `Just published: you can still correct it until ${fixUntil}. After that it can only be made easier. Its kind and who it is for are already fixed.`
              : strictProgram
                ? 'Published in a strict program: only the title and details can change.'
                : 'Published: the wording can change and it can be made easier (a later date, a lower target). Making it harder needs approval.'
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
            disabled={isPending || !form.title.trim() || (isDraft && audienceMissing)}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {isPending
              ? 'Saving…'
              : isCreate
                ? 'Create requirement'
                : harder
                  ? 'Send for approval'
                  : 'Save changes'}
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
        {harder && (
          <div className="rounded-xl border border-brand/30 bg-brand/5 px-4 py-3.5">
            <p className="text-sm font-semibold text-foreground">
              This makes it harder for members
            </p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              It is published, so {harder.join(', ')} needs approval by{' '}
              {APPROVER_LABELS[changeApprover(effectiveSettings)].toLowerCase()}. Nothing changes
              for members until then; they are told the reason when it is approved. A new date must
              be at least {changeNoticeDays(effectiveSettings)} days away.
            </p>
            <label htmlFor="proposal-reason" className={`${FIELD_LABEL} mt-3`}>
              Why is this change needed?
            </label>
            <textarea
              id="proposal-reason"
              value={proposalReason}
              onChange={(e) => setProposalReason(e.target.value)}
              rows={2}
              required
              minLength={PROPOSAL_REASON_MIN}
              maxLength={PROPOSAL_REASON_MAX}
              className={`${FIELD_INPUT} resize-none`}
            />
          </div>
        )}

        {isAdmin && programs.length > 0 && (
          <div>
            <label htmlFor="req-program" className={FIELD_LABEL}>
              Program
            </label>
            <select
              id="req-program"
              value={form.program_id}
              onChange={(e) => pickProgram(e.target.value)}
              className={FIELD_INPUT}
            >
              <option value="">Not in a program</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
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

        {kind === 'attendance_rate' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="req-rate" className={FIELD_LABEL}>
                Share to attend (%)
              </label>
              <input
                id="req-rate"
                type="number"
                inputMode="numeric"
                min="1"
                max="100"
                step="1"
                value={form.quota_target}
                onChange={(e) => update('quota_target', e.target.value)}
                placeholder="75"
                className={FIELD_INPUT}
              />
            </div>
            <div>
              <label htmlFor="req-rate-category" className={FIELD_LABEL}>
                Which events count
              </label>
              <select
                id="req-rate-category"
                value={form.rate_category_id}
                onChange={(e) => update('rate_category_id', e.target.value)}
                disabled={!isCreate && !isDraft && !fixing}
                className={FIELD_INPUT}
              >
                <option value="">All events where attendance is taken</option>
                {eventCategories
                  .filter((c) => !c.archived || c.id === form.rate_category_id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <p className={`${HELP} sm:col-span-2`}>
              Filled in automatically from event attendance. Only events that have happened count,
              each member is measured from the day they joined, and an excused absence is left out.
              It is settled at the due date, or at the end of the term when there is none.
              {!isCreate && !isDraft && !fixing
                ? ' Which events count was settled when the requirement was published.'
                : ''}
            </p>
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

        {kind === 'quota' && (
          <fieldset disabled={!isDraft && !fixing} className="space-y-2">
            <legend className={FIELD_LABEL}>Who confirms each entry</legend>
            <div className="overflow-hidden rounded-xl border border-border divide-y divide-border">
              {ENTRY_CONFIRMATION_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-start gap-2.5 px-3.5 py-2.5 has-[:disabled]:cursor-default"
                >
                  <input
                    type="radio"
                    name="req-entry-confirmation"
                    checked={form.entry_confirmation === option.value}
                    onChange={() => update('entry_confirmation', option.value)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-foreground">
                      {option.label}
                    </span>
                    <span className="block text-[13px] leading-snug text-muted-foreground">
                      {option.help}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {form.entry_confirmation === 'named_member' && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border px-3.5 py-3 has-[:disabled]:cursor-default">
                <input
                  type="checkbox"
                  checked={form.count_each_person_once}
                  onChange={(e) => update('count_each_person_once', e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-brand"
                />
                <span>
                  <span className="block text-sm font-semibold text-foreground">
                    Each person counts once
                  </span>
                  <span className="block text-[13px] leading-snug text-muted-foreground">
                    A member cannot name the same person twice. Use it for “interview 10 different
                    brothers”.
                  </span>
                </span>
              </label>
            )}
            {!isDraft && !fixing && (
              <p className={HELP}>This was settled when the requirement was published.</p>
            )}
          </fieldset>
        )}

        <label
          className={`flex cursor-pointer items-start gap-2.5 rounded-xl border border-border px-3.5 py-3 ${kind === 'quota' || kind === 'attendance_rate' ? 'hidden' : ''}`}
        >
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

        {isDraft && (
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
              <option value="statuses">Chosen statuses</option>
              <option value="role_types">Chosen roles</option>
              <option value="positions">Chosen positions</option>
              <option value="subgroups">Chosen subgroups</option>
            </select>
            <p className={HELP}>
              {form.assign_to === 'positions'
                ? 'Whoever takes one of these offices during the term gets it too.'
                : form.assign_to === 'all_active'
                  ? 'Everyone in good standing. People who are away, alumni or expelled are left out. Anyone who becomes active during the term gets it by themselves.'
                  : 'Anyone who comes into this during the term gets it by themselves. If they leave before finishing, their item is kept but stops counting.'}
            </p>
          </div>
        )}

        {isDraft && audience && (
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
              {inherited.fromProgram &&
                ` Leave both empty and it is run by its program: ${joinNames(inherited.names)}.`}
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

/** The strip at the top of a program's card: what it is, who it is for, who runs it. */
function ProgramHeader({
  program,
  audienceNames,
  count,
  readinessHref,
  isAdmin,
  busy,
  onAdd,
  onEdit,
  onArchive,
}: {
  program: ProgramRow
  audienceNames: Record<string, string>
  count: number
  /** where each person stands across the program */
  readinessHref: string
  isAdmin: boolean
  busy: boolean
  onAdd: () => void
  onEdit: () => void
  onArchive: () => void
}) {
  const strict = program.firmness === 'strict'
  const runBy = joinNames(program.managers.map((m) => m.name))
  const facts: { label: string; value: string }[] = [
    { label: 'For', value: describeAudience(program, audienceNames) },
    { label: 'Run by', value: runBy || 'Admins' },
    ...(program.earns_label ? [{ label: 'Earns', value: program.earns_label }] : []),
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-border bg-muted/40 px-4 py-3.5 md:px-5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="text-[17px] font-semibold tracking-tight text-foreground">
            {program.name}
          </h3>
          <span
            title={FIRMNESS[program.firmness].help}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${strict ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground'}`}
          >
            {strict && <Lock size={11} aria-hidden="true" />}
            {FIRMNESS[program.firmness].label}
          </span>
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {count} requirement{count !== 1 ? 's' : ''}
          </span>
        </div>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {facts.map((fact, i) => (
            <span key={fact.label}>
              {i > 0 && ' · '}
              <span className="font-semibold text-foreground">{fact.label}</span> {fact.value}
            </span>
          ))}
        </p>
        {program.description && (
          <p className="mt-1 max-w-3xl text-[13px] text-muted-foreground">{program.description}</p>
        )}
      </div>
      <Link
        href={readinessHref}
        className={`${PILL} ${PILL_QUIET} gap-1.5 px-3.5 py-1.5 text-[13px]`}
      >
        <ListChecks className="h-4 w-4" aria-hidden="true" />
        Readiness
      </Link>
      {isAdmin && (
        <div className="flex items-center gap-2 max-md:hidden">
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Add a requirement to ${program.name}`}
            title="Add a requirement"
            className={ICON_ACTION}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${program.name}`}
            title="Edit program"
            className={ICON_ACTION}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onArchive}
            disabled={busy}
            aria-label={`Archive ${program.name}`}
            title="Archive program"
            className={ICON_ACTION}
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

type ProgramFormState = {
  name: string
  description: string
  firmness: ProgramFirmness
  earns_label: string
  assign_to: string
  audience_role_type_ids: string[]
  audience_status_ids: string[]
  audience_position_ids: string[]
  audience_subgroup_ids: string[]
  manager_position_ids: string[]
  manager_subgroup_ids: string[]
}

type ProgramArrayKey =
  | 'audience_role_type_ids'
  | 'audience_status_ids'
  | 'audience_position_ids'
  | 'audience_subgroup_ids'
  | 'manager_position_ids'
  | 'manager_subgroup_ids'

/** Create or edit a program: a named set of requirements with shared defaults. Admins only. */
function ProgramDialog({
  editing,
  termId,
  roleTypes,
  statuses,
  positions,
  subgroups,
  onClose,
}: {
  editing: ProgramRow | null
  termId: string
  roleTypes: AudienceOption[]
  statuses: AudienceOption[]
  positions: AudienceOption[]
  subgroups: AudienceOption[]
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [form, setForm] = useState<ProgramFormState>({
    name: editing?.name ?? '',
    description: editing?.description ?? '',
    firmness: editing?.firmness ?? 'flexible',
    earns_label: editing?.earns_label ?? '',
    assign_to: editing?.assign_to ?? 'all_active',
    audience_role_type_ids: editing?.audience_role_type_ids ?? [],
    audience_status_ids: editing?.audience_status_ids ?? [],
    audience_position_ids: editing?.audience_position_ids ?? [],
    audience_subgroup_ids: editing?.audience_subgroup_ids ?? [],
    manager_position_ids:
      editing?.managers.flatMap((m) => (m.position_id ? [m.position_id] : [])) ?? [],
    manager_subgroup_ids:
      editing?.managers.flatMap((m) => (m.subgroup_id ? [m.subgroup_id] : [])) ?? [],
  })

  function update<K extends keyof ProgramFormState>(key: K, value: ProgramFormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function toggle(key: ProgramArrayKey, id: string) {
    setForm((f) => {
      const arr = f[key]
      return { ...f, [key]: arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id] }
    })
  }

  const audience =
    form.assign_to === 'role_types'
      ? { key: 'audience_role_type_ids' as const, label: 'Which roles', options: roleTypes }
      : form.assign_to === 'statuses'
        ? { key: 'audience_status_ids' as const, label: 'Which statuses', options: statuses }
        : form.assign_to === 'positions'
          ? { key: 'audience_position_ids' as const, label: 'Which positions', options: positions }
          : form.assign_to === 'subgroups'
            ? {
                key: 'audience_subgroup_ids' as const,
                label: 'Which subgroups',
                options: subgroups,
              }
            : null
  const audienceMissing = audience !== null && form[audience.key].length === 0

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const fields = {
      name: form.name,
      description: form.description || null,
      firmness: form.firmness,
      earns_label: form.earns_label || null,
      assign_to: form.assign_to,
      audience_role_type_ids: form.audience_role_type_ids,
      audience_status_ids: form.audience_status_ids,
      audience_position_ids: form.audience_position_ids,
      audience_subgroup_ids: form.audience_subgroup_ids,
      manager_position_ids: form.manager_position_ids,
      manager_subgroup_ids: form.manager_subgroup_ids,
    }
    startTransition(async () => {
      const result = editing
        ? await updateProgram({ id: editing.id, ...fields })
        : await createProgram({ term_id: termId, ...fields })
      if (!result.success) {
        setError(result.error ?? 'The program was not saved. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      title={editing ? 'Edit program' : 'New program'}
      description="A named set of requirements, like Chapter obligations or a New Member Program."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          <button
            type="submit"
            form="program-form"
            disabled={isPending || !form.name.trim() || audienceMissing}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {isPending ? 'Saving…' : editing ? 'Save changes' : 'Create program'}
          </button>
        </>
      }
    >
      <form id="program-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}

        <div>
          <label htmlFor="program-name" className={FIELD_LABEL}>
            Name
          </label>
          <input
            id="program-name"
            type="text"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            required
            maxLength={120}
            placeholder="e.g. New Member Program"
            className={FIELD_INPUT}
          />
        </div>

        <div>
          <label htmlFor="program-description" className={FIELD_LABEL}>
            Details <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="program-description"
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            rows={2}
            maxLength={2000}
            className={`${FIELD_INPUT} resize-none`}
          />
        </div>

        <fieldset className="min-w-0">
          <legend className={FIELD_LABEL}>How firm is it</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(FIRMNESS) as ProgramFirmness[]).map((value) => {
              const on = form.firmness === value
              return (
                <label
                  key={value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 transition-colors ${on ? 'border-brand bg-brand/5' : 'border-border hover:bg-accent'}`}
                >
                  <input
                    type="radio"
                    name="program-firmness"
                    value={value}
                    checked={on}
                    onChange={() => update('firmness', value)}
                    className="sr-only"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">
                      {FIRMNESS[value].label}
                    </span>
                    <span className="block text-[13px] leading-snug text-muted-foreground">
                      {FIRMNESS[value].help}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="program-earns" className={FIELD_LABEL}>
            What finishing it earns{' '}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="program-earns"
            type="text"
            value={form.earns_label}
            onChange={(e) => update('earns_label', e.target.value)}
            maxLength={120}
            placeholder="e.g. Eligible for initiation"
            className={FIELD_INPUT}
          />
          <p className={HELP}>Shown to members next to their progress. It is only a label.</p>
        </div>

        <div>
          <label htmlFor="program-assign" className={FIELD_LABEL}>
            Who it is usually for
          </label>
          <select
            id="program-assign"
            value={form.assign_to}
            onChange={(e) => update('assign_to', e.target.value)}
            className={FIELD_INPUT}
          >
            <option value="all_active">All active members</option>
            <option value="statuses">Chosen statuses</option>
            <option value="role_types">Chosen roles</option>
            <option value="positions">Chosen positions</option>
            <option value="subgroups">Chosen subgroups</option>
          </select>
          <p className={HELP}>
            New requirements in this program start with this. One requirement can still differ.
          </p>
        </div>

        {audience && (
          <CheckboxGroup
            label={audience.label}
            options={audience.options}
            selected={form[audience.key]}
            onToggle={(id) => toggle(audience.key, id)}
          />
        )}

        <fieldset className="min-w-0 border-t border-border pt-4">
          <legend className="sr-only">Who runs it</legend>
          <p className={FIELD_LABEL}>
            Who runs it <span className="font-normal text-muted-foreground">(optional)</span>
          </p>
          <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">
            They run every requirement in the program that does not name its own office or
            committee. Leave empty and admins run it.
          </p>
          <CheckboxGroup
            label="Offices"
            options={positions}
            selected={form.manager_position_ids}
            onToggle={(id) => toggle('manager_position_ids', id)}
          />
          <div className="mt-3">
            <CheckboxGroup
              label="Committees and other subgroups"
              options={subgroups}
              selected={form.manager_subgroup_ids}
              onToggle={(id) => toggle('manager_subgroup_ids', id)}
            />
          </div>
        </fieldset>
      </form>
    </FormDialog>
  )
}

/** The one deliberate step that shows drafts to members and locks them. */
function PublishDialog({
  drafts,
  approverLabel,
  noticeDays,
  late,
  fixHours,
  reason,
  onReason,
  error,
  busy,
  onPublish,
  onClose,
}: {
  drafts: RequirementRow[]
  /** Who approves a late addition, in words ("the presiding officer"). */
  approverLabel: string
  noticeDays: number
  /** The term's requirements are already published and past the fix window. */
  late: boolean
  fixHours: number
  reason: string
  onReason: (value: string) => void
  error: string | null
  busy: boolean
  onPublish: (late: boolean) => void
  onClose: () => void
}) {
  const count = drafts.length
  const reasonMissing = late && reason.trim().length < LATE_REASON_MIN
  return (
    <FormDialog
      title={
        late
          ? `Send ${count} requirement${count !== 1 ? 's' : ''} for approval?`
          : `Publish ${count} requirement${count !== 1 ? 's' : ''}?`
      }
      description={
        late
          ? `This term’s requirements are already published, so adding to them needs approval by ${approverLabel}. Once approved, members see ${count !== 1 ? 'them' : 'it'} and are told, with your reason. A due date must be at least ${noticeDays} days away when it is approved.`
          : `Members will see them and be told once. ${fixHours > 0 ? `You have ${fixWindowLabel(fixHours)} to correct a mistake. After that they are locked` : 'They are locked right away'}: you can make one easier, but not harder. They cannot go back to drafts, and who they are for cannot change.`
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Not yet
          </button>
          <button
            type="button"
            onClick={() => onPublish(late)}
            disabled={busy || reasonMissing}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {busy ? 'Sending…' : late ? 'Send for approval' : 'Publish'}
          </button>
        </>
      }
    >
      {error && (
        <div role="alert" className={ERROR_BANNER}>
          {error}
        </div>
      )}
      <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
        {drafts.map((r) => (
          <li key={r.id} className="px-4 py-2.5 text-sm text-foreground">
            {r.title}
            <span className="block text-[13px] text-muted-foreground">
              {KIND_BY_VALUE.get(r.kind)?.label ?? r.kind}
              {r.due_at && (
                <>
                  {' · Due '}
                  <DeadlineText iso={r.due_at} />
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      {late && (
        <div>
          <label htmlFor="publish-reason" className={FIELD_LABEL}>
            Why are these being added now?
          </label>
          <textarea
            id="publish-reason"
            value={reason}
            onChange={(e) => onReason(e.target.value)}
            rows={2}
            maxLength={LATE_REASON_MAX}
            className={`${FIELD_INPUT} resize-none`}
          />
          <p className={HELP}>
            Shown to {approverLabel} now, and to members with the notice once approved.
          </p>
        </div>
      )}
    </FormDialog>
  )
}
