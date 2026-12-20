'use client'

import { CheckCircle, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  activateTerm,
  createTerm,
  deleteTermDefinition,
  upsertTermDefinition,
} from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import type { AdminSettingsData } from '@/dal/admin'

type TermDef = AdminSettingsData['termDefinitions'][0]
type Term = AdminSettingsData['terms'][0]

/** "2026-08-20" → "Aug 20, 2026", read as a local calendar day. */
function dayText(ymd: string) {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return ymd
  return `${MONTHS[m - 1]} ${d}, ${y}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function TermDefinitionsTab({ settings }: { settings: AdminSettingsData }) {
  const [editing, setEditing] = useState<TermDef | 'new' | null>(null)
  const [creatingTerm, setCreatingTerm] = useState<TermDef | null>(null)

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Your yearly calendar</CardTitle>
              <CardDescription>
                The terms that repeat every year, like Fall and Spring, and when each one runs.
              </CardDescription>
            </div>
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
            >
              <Plus size={15} /> Add a term type
            </button>
          </div>
        </CardHeader>
        <CardContent>
          {settings.termDefinitions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              Nothing here yet. Add your first one, for example Fall.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {settings.termDefinitions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t.name}</p>
                    <p className="text-[13px] text-muted-foreground">
                      {MONTHS[t.start_month - 1]} {t.start_day} to {MONTHS[t.end_month - 1]}{' '}
                      {t.end_day}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {t.has_elections && (
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                        Elections
                      </span>
                    )}
                    {t.has_budget && (
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                        Budget
                      </span>
                    )}
                    {t.has_rush && (
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                        Rush
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setCreatingTerm(t)}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent transition-colors"
                    >
                      <Plus size={14} /> Start one
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(t)}
                      aria-label={`Edit ${t.name}`}
                      title="Edit"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {editing && (
            <TermDefForm
              existing={editing === 'new' ? null : editing}
              nextOrdinal={settings.termDefinitions.length + 1}
              onClose={() => setEditing(null)}
            />
          )}
          {creatingTerm && (
            <CreateTermForm definition={creatingTerm} onClose={() => setCreatingTerm(null)} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Terms</CardTitle>
          <CardDescription>
            The actual terms, year by year. Make one current when it begins.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {settings.terms.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              No terms yet. Use &ldquo;Start one&rdquo; on a term type above.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {settings.terms.map((t) => (
                <TermRow key={t.id} term={t} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function TermDefForm({
  existing,
  nextOrdinal,
  onClose,
}: {
  existing: TermDef | null
  nextOrdinal: number
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const [name, setName] = useState(existing?.name ?? '')
  const [startMonth, setStartMonth] = useState(existing?.start_month ?? 9)
  const [startDay, setStartDay] = useState(existing?.start_day ?? 1)
  const [endMonth, setEndMonth] = useState(existing?.end_month ?? 12)
  const [endDay, setEndDay] = useState(existing?.end_day ?? 31)
  const [hasElections, setHasElections] = useState(existing?.has_elections ?? true)
  const [hasBudget, setHasBudget] = useState(existing?.has_budget ?? true)
  const [hasRush, setHasRush] = useState(existing?.has_rush ?? false)

  function handleSave() {
    setError('')
    const slug = name
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
    startTransition(async () => {
      const result = await upsertTermDefinition({
        id: existing?.id,
        name,
        slug: existing?.slug ?? slug,
        ordinal: existing?.ordinal ?? nextOrdinal,
        start_month: startMonth,
        start_day: startDay,
        end_month: endMonth,
        end_day: endDay,
        has_elections: hasElections,
        has_budget: hasBudget,
        has_rush: hasRush,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  function handleDelete() {
    if (!existing) return
    if (!confirm(`Delete the term type "${existing.name}"? This can't be undone.`)) return
    startTransition(async () => {
      const result = await deleteTermDefinition({ id: existing.id })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <div className="mt-4 rounded-2xl border border-border bg-muted/30 p-4 md:p-5 space-y-4">
      <h4 className="text-sm font-semibold text-foreground">
        {existing ? `Edit ${existing.name}` : 'New term type'}
      </h4>
      <div>
        <label className="block text-[13px] font-semibold text-foreground mb-1.5">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Fall"
          required
          className="w-full max-w-xs px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
        />
      </div>
      <div className="grid grid-cols-2 gap-4 max-w-sm">
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Starts</label>
          <div className="flex gap-2">
            <select
              value={startMonth}
              onChange={(e) => setStartMonth(Number(e.target.value))}
              className="flex-1 px-2 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={31}
              value={startDay}
              onChange={(e) => setStartDay(Number(e.target.value))}
              className="w-16 px-2 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
            />
          </div>
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Ends</label>
          <div className="flex gap-2">
            <select
              value={endMonth}
              onChange={(e) => setEndMonth(Number(e.target.value))}
              className="flex-1 px-2 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={31}
              value={endDay}
              onChange={(e) => setEndDay(Number(e.target.value))}
              className="w-16 px-2 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
            />
          </div>
        </div>
      </div>
      <div>
        <p className="text-[13px] font-semibold text-foreground mb-2">What happens in this term</p>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={hasElections}
              onChange={(e) => setHasElections(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-[var(--brand)]"
            />
            Elections
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={hasBudget}
              onChange={(e) => setHasBudget(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-[var(--brand)]"
            />
            Budget
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={hasRush}
              onChange={(e) => setHasRush(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-[var(--brand)]"
            />
            Rush
          </label>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between">
        <div>
          {existing && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-destructive hover:bg-destructive/10 transition-colors"
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending || !name}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

function CreateTermForm({ definition, onClose }: { definition: TermDef; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const [name, setName] = useState(`${definition.name} ${currentYear}`)

  const startsOn = `${year}-${String(definition.start_month).padStart(2, '0')}-${String(definition.start_day).padStart(2, '0')}`
  const endsYear = definition.end_month < definition.start_month ? year + 1 : year
  const endsOn = `${endsYear}-${String(definition.end_month).padStart(2, '0')}-${String(definition.end_day).padStart(2, '0')}`

  function handleCreate() {
    setError('')
    startTransition(async () => {
      const result = await createTerm({
        definition_id: definition.id,
        name,
        year,
        starts_on: startsOn,
        ends_on: endsOn,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <div className="mt-4 rounded-2xl border border-border bg-muted/30 p-4 md:p-5 space-y-4">
      <h4 className="text-sm font-semibold text-foreground">Start a {definition.name} term</h4>
      <div className="grid grid-cols-2 gap-4 max-w-sm">
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-foreground mb-1.5">Year</label>
          <input
            type="number"
            value={year}
            onChange={(e) => {
              const y = Number(e.target.value)
              setYear(y)
              setName(`${definition.name} ${y}`)
            }}
            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          />
        </div>
      </div>
      <p className="text-[13px] text-muted-foreground">
        Runs {dayText(startsOn)} to {dayText(endsOn)}. It starts out as upcoming.
      </p>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleCreate}
          disabled={isPending || !name}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
        >
          {isPending ? 'Creating…' : 'Create term'}
        </button>
      </div>
    </div>
  )
}

function TermRow({ term }: { term: Term }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  function handleActivate() {
    startTransition(async () => {
      const result = await activateTerm({ termId: term.id })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-semibold text-foreground">{term.name}</p>
        <p className="text-[13px] text-muted-foreground">
          {dayText(term.starts_on)} to {dayText(term.ends_on)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {term.status === 'active' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300">
            <CheckCircle size={12} /> Current
          </span>
        ) : term.status === 'completed' ? (
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
            Finished
          </span>
        ) : (
          <>
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-900 dark:bg-sky-900/30 dark:text-sky-300">
              Upcoming
            </span>
            <button
              type="button"
              onClick={handleActivate}
              disabled={isPending}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
            >
              <Play size={13} /> {isPending ? 'Switching…' : 'Make current'}
            </button>
          </>
        )}
        {error && <span className="text-xs text-destructive">{error}</span>}
      </div>
    </div>
  )
}
