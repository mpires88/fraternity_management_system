const PHASES: {
  phase: number
  name: string
  status: 'complete' | 'in-progress' | 'schema-done' | 'not-started'
  description: string
  detail?: string
}[] = [
  {
    phase: 0,
    name: 'Ground Truth & Patterns',
    status: 'complete',
    description:
      'Migrated hand-rolled actions to the framework, deleted dead code, regenerated schema reference, finished the password reset loop, audited RLS policies, cleaned up sidebar links, and built term management UI.',
  },
  {
    phase: 1,
    name: 'Requirements Engine Core',
    status: 'complete',
    description:
      'Schema for requirements and assignments with audit logging. DAL, actions, and Zod validations for CRUD and audience expansion. Requirements page with officer manage view and member checklist. Dashboard card. Clone-from-previous-term flow.',
  },
  {
    phase: 2,
    name: 'Fulfillment Flows',
    status: 'complete',
    description:
      'Officer detail page with per-assignee status actions, bulk attendance check-in, and verification. Member self-service (mark tasks done, log hours). Progress entries with approval workflow. Term completion CSV export.',
  },
  {
    phase: 3,
    name: 'Notifications & Email',
    status: 'complete',
    description:
      'Notifications table with bell UI and unread counts. Due-soon reminders via daily cron with Resend email digest. ICS calendar feed for requirement due dates and attendance events.',
  },
  {
    phase: 4,
    name: 'Production Deployment',
    status: 'in-progress',
    description:
      'Production Supabase project, Vercel deployment, real data import, and pilot with officers + chapter.',
    detail:
      'Tasks 4.1–4.2 complete (infra). 4.3 prep done (export/import scripts updated). Production launch pending — urgent for fall rush. 4.4 (S3 file storage) decision pending.',
  },
  {
    phase: 5,
    name: 'Voting',
    status: 'complete',
    description:
      'Polls engine with plurality, approval, supermajority, and RCV counting methods. Quorum enforcement, abstentions, proxy voting. Poll lifecycle, ballot UI, and results view. 16 unit tests for vote calculators.',
  },
  {
    phase: 6,
    name: 'Documents & Commenting',
    status: 'complete',
    description:
      'Documents table with draft/review/approved lifecycle and file uploads. Polymorphic threaded comments with resolution. Comment-to-requirement links. Document-poll approval wiring for budget votes.',
  },
  {
    phase: 7,
    name: 'Identity & Claims',
    status: 'complete',
    description:
      'Auth identity decoupled from person identity via auth_user_id. Claim token system for member onboarding. Profile page with inline editing and photo upload. Change request system for admin-field edits.',
  },
  {
    phase: 8,
    name: 'Hardening',
    status: 'complete',
    description:
      'Security fixes (claim-token lockdown, personId through actions, RLS hardening), performance pass (React cache, parallel queries, JWT middleware), PII minimization, persona test suite, alumni group setup, notification triggers.',
  },
  {
    phase: 9,
    name: 'Module Permissions',
    status: 'complete',
    description:
      'Position-based module permissions. Rush chair, treasurer, and house manager can manage their modules without full admin access. DB helper + app-layer canManage() gate.',
  },
  {
    phase: 10,
    name: 'Recruitment',
    status: 'complete',
    description:
      'Prospect pipeline with events, check-in, and feedback. Secret bid votes via the polls engine with configurable thresholds. One-click conversion to member with claim invite and candidate-class subgroup. Dashboard redesign.',
  },
  {
    phase: 11,
    name: 'Budgets',
    status: 'schema-done',
    description:
      'Structured budgets with per-position proposals and line items. Cross-group approval (housing corp approves chapter budgets). Three approval modes: approver, vote, or approver-then-vote. Reimbursement workflow with receipt uploads and credit application.',
  },
  {
    phase: 12,
    name: 'Housing: Points & Lottery',
    status: 'schema-done',
    description:
      'Housing point system (activity + seniority + manual adjustments). Live lottery draft with DB-enforced turns, configurable pick timers, and auto-skip. Draft-day polling UI for members.',
  },
  {
    phase: 13,
    name: 'Issues',
    status: 'schema-done',
    description:
      'Generalized service request pipeline. Members report maintenance, safety, equipment, or operational issues. Triaged by house manager, optionally escalated to the housing corp via group_relationships. Photo uploads and comment threads.',
  },
  {
    phase: 14,
    name: 'Housing Extras',
    status: 'schema-done',
    description:
      'Direct room assignment management (first-class, not just post-lottery). Document signing system for housing contracts with multi-signer workflows, tamper detection, and audit trail.',
    detail:
      'Signing tables (document_packages, document_signatures) specified but not yet migrated.',
  },
  {
    phase: 15,
    name: 'Term Rollover Wizard',
    status: 'not-started',
    description:
      'Guided stateless checklist for end-of-term transition: officer elections, position turnover, term activation, requirement cloning, recruitment data purge, and budget cycle reset.',
  },
  {
    phase: 16,
    name: 'Platform Settings & Multi-Tenant',
    status: 'not-started',
    description:
      'Three-tier settings hierarchy (platform default → national override → group override) with lock markers. Tenant onboarding wizard, national settings surface, integrations status page, and billing groundwork.',
  },
]

const STATUS_STYLES: Record<
  string,
  { bg: string; text: string; label: string; ringColor: string }
> = {
  complete: {
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-600 dark:text-emerald-400',
    label: 'Complete',
    ringColor: 'ring-emerald-500/30',
  },
  'in-progress': {
    bg: 'bg-amber-500/10',
    text: 'text-amber-600 dark:text-amber-400',
    label: 'In Progress',
    ringColor: 'ring-amber-500/30',
  },
  'schema-done': {
    bg: 'bg-blue-500/10',
    text: 'text-blue-600 dark:text-blue-400',
    label: 'Schema Done',
    ringColor: 'ring-blue-500/30',
  },
  'not-started': {
    bg: 'bg-zinc-500/10',
    text: 'text-zinc-500',
    label: 'Not Started',
    ringColor: 'ring-zinc-500/30',
  },
}

// Future considerations beyond the approved 9–16 roadmap (docs/PLAN.md §15).
// Priority-ordered by centrality, not a build sequence.
const IDEA_TAG_STYLES: Record<string, { bg: string; text: string; label: string; ring: string }> = {
  gap: {
    bg: 'bg-violet-500/10',
    text: 'text-violet-600 dark:text-violet-400',
    label: 'Gap',
    ring: 'ring-violet-500/30',
  },
  parked: {
    bg: 'bg-amber-500/10',
    text: 'text-amber-600 dark:text-amber-400',
    label: 'Parked',
    ring: 'ring-amber-500/30',
  },
  planned: {
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-600 dark:text-emerald-400',
    label: 'Planned',
    ring: 'ring-emerald-500/30',
  },
}

const IDEA_TRACKS: {
  track: string
  items: {
    name: string
    tag: 'gap' | 'parked' | 'planned'
    description: string
    guardrail?: string
  }[]
}[] = [
  {
    track: 'Foundational engines — build first',
    items: [
      {
        name: 'Points & standards ledger',
        tag: 'gap',
        description:
          'Chapter-wide accountability: earn points for attendance & service, lose them for misses, roll into standing, trigger fines. Generalizes the housing-lottery point adjustments already built.',
      },
      {
        name: 'Attendance capture',
        tag: 'parked',
        description:
          'First-class check-in / RSVP for meetings and every event type. The raw input to points, dues fines, and eligibility. Generalizes recruitment check-in across all events.',
      },
      {
        name: 'Member dues & accounts receivable',
        tag: 'parked',
        description:
          'Dues schedules, payment plans, per-member balances, reminders, fines. The money-in counterpart to budgets and reimbursements.',
        guardrail: 'Track whether the obligation is satisfied — never process payments.',
      },
    ],
  },
  {
    track: 'Governance & rhythm',
    items: [
      {
        name: 'Meetings module',
        tag: 'parked',
        description:
          'Agendas, attendance, minutes → action items (each a task requirement linked to the meeting). The operational center of gravity.',
      },
      {
        name: 'Elections',
        tag: 'parked',
        description: 'Nominations, eligibility, and slates on top of the existing polls engine.',
      },
      {
        name: 'Standards / judicial case tracking',
        tag: 'gap',
        description:
          'The process only — a case exists, a hearing is scheduled, outcome = a status change.',
        guardrail: 'No allegations, deliberations, or hearing records — those stay off-platform.',
      },
    ],
  },
  {
    track: 'Membership lifecycle',
    items: [
      {
        name: 'New-member education',
        tag: 'gap',
        description:
          'Curriculum modules, educator sign-offs, progression to initiation. Composes on requirements + the new-member-class subgroup.',
      },
      {
        name: 'Big / Little (family lines)',
        tag: 'gap',
        description: 'Pairing tool + lineage view over the existing family-line subgroup type.',
      },
      {
        name: 'Alumni engagement',
        tag: 'gap',
        description: 'Mentorship, directory, event invites, giving history (determination-only).',
      },
      {
        name: 'Awards & chapter history',
        tag: 'gap',
        description: 'Recognition, service awards, composite archive.',
      },
    ],
  },
  {
    track: 'Events & service',
    items: [
      {
        name: 'Unified calendar + events + RSVP',
        tag: 'parked',
        description:
          'Generalize the recruitment calendar across social, philanthropy, and brotherhood events.',
      },
      {
        name: 'Philanthropy & service reporting',
        tag: 'gap',
        description: 'Hours and dollars raised, aggregated for award and national submissions.',
      },
      {
        name: 'Risk mgmt / event registration',
        tag: 'gap',
        description: 'Pre-event form completion required by many nationals.',
        guardrail: 'Checklist determination only — no guest lists or alcohol records.',
      },
      {
        name: 'Academic support',
        tag: 'gap',
        description: 'Study-table sign-in / study hours.',
        guardrail: 'Store hour determinations, never grades or GPAs.',
      },
    ],
  },
  {
    track: 'Communications',
    items: [
      {
        name: 'Announcements / broadcast',
        tag: 'parked',
        description:
          'In-app + email (+ future SMS/push), targeted by subgroup / role / status audience.',
      },
      {
        name: 'Member directory',
        tag: 'parked',
        description:
          'Searchable roster with roles, committees, and contact — honoring PII-minimization boundaries.',
      },
    ],
  },
  {
    track: 'Compliance & reporting',
    items: [
      {
        name: 'National / university dashboard',
        tag: 'gap',
        description:
          'Roster submissions, dues remittance, insurance/990-N, risk-education certs, aggregate GPA thresholds. A cross-chapter differentiator for national HQ.',
        guardrail: 'Certifications & thresholds as determinations — never individual grades.',
      },
      {
        name: 'National starter template pack',
        tag: 'parked',
        description: 'One-click chapter onboarding (specced in Phase 7 parking).',
      },
    ],
  },
  {
    track: 'Insight, continuity & house',
    items: [
      {
        name: 'Analytics / at-risk dashboards',
        tag: 'gap',
        description:
          'Engagement, attendance trends, financial health, recruitment funnel; flag members drifting early.',
      },
      {
        name: 'Officer transition / knowledge base',
        tag: 'planned',
        description:
          'Phase 15 does the mechanical rollover; SOPs + institutional memory is the broader need.',
      },
      {
        name: 'Chores: recurrence + rotation',
        tag: 'parked',
        description:
          'Recurring-requirement generator — not chore-specific (meetings, study hours, inspections want it too).',
      },
      {
        name: 'House inventory / keys / meal plan',
        tag: 'gap',
        description: 'Operational house records on the Phase 12–14 facilities model.',
      },
    ],
  },
]

export default function ProgressPage() {
  const completed = PHASES.filter((p) => p.status === 'complete').length
  const inProgress = PHASES.filter((p) => p.status === 'in-progress').length
  const schemaDone = PHASES.filter((p) => p.status === 'schema-done').length
  const notStarted = PHASES.filter((p) => p.status === 'not-started').length
  const pct = Math.round((completed / PHASES.length) * 100)

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Project Progress</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Implementation phases from the active plan (docs/PLAN.md)
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <SummaryCard
          value={completed}
          label="Complete"
          accent="text-emerald-600 dark:text-emerald-400"
        />
        <SummaryCard
          value={inProgress}
          label="In Progress"
          accent="text-amber-600 dark:text-amber-400"
        />
        <SummaryCard
          value={schemaDone}
          label="Schema Done"
          accent="text-blue-600 dark:text-blue-400"
        />
        <SummaryCard value={notStarted} label="Not Started" accent="text-zinc-500" />
      </div>

      <div className="rounded-lg border border-border overflow-hidden">
        <div className="px-5 py-3 bg-muted/40 flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">Overall</span>
          <span className="text-sm tabular-nums text-muted-foreground">
            {completed}/{PHASES.length} phases ({pct}%)
          </span>
        </div>
        <div className="h-1.5 bg-muted">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="space-y-3">
        {PHASES.map((phase) => {
          const style = STATUS_STYLES[phase.status]
          return (
            <div key={phase.phase} className="rounded-lg border border-border px-5 py-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-sm font-mono tabular-nums text-muted-foreground shrink-0">
                    {phase.phase}
                  </span>
                  <h3 className="text-sm font-semibold text-foreground">{phase.name}</h3>
                </div>
                <span
                  className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ring-1 ${style.bg} ${style.text} ${style.ringColor}`}
                >
                  {style.label}
                </span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{phase.description}</p>
              {phase.detail && (
                <p className="text-xs text-muted-foreground/80 italic">{phase.detail}</p>
              )}
            </div>
          )
        })}
      </div>

      {/* Additional ideas — future considerations beyond the roadmap (docs/PLAN.md §15) */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Additional Ideas</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Future considerations beyond the roadmap (docs/PLAN.md §15). Priority-ordered by
            centrality, not a build sequence. Most compose on the existing requirements engine; the
            sensitive ones carry a liability guardrail.
          </p>
        </div>

        {IDEA_TRACKS.map((track) => (
          <div key={track.track} className="rounded-lg border border-border overflow-hidden">
            <div className="px-5 py-2.5 bg-muted/40">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {track.track}
              </span>
            </div>
            <div className="divide-y divide-border">
              {track.items.map((idea) => {
                const style = IDEA_TAG_STYLES[idea.tag]
                return (
                  <div key={idea.name} className="px-5 py-3 space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-semibold text-foreground">{idea.name}</h3>
                      <span
                        className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ring-1 ${style.bg} ${style.text} ${style.ring}`}
                      >
                        {style.label}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {idea.description}
                    </p>
                    {idea.guardrail && (
                      <p className="text-xs text-amber-600/90 dark:text-amber-400/90">
                        ⚠ {idea.guardrail}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SummaryCard({ value, label, accent }: { value: number; label: string; accent: string }) {
  return (
    <div className="rounded-lg border border-border px-4 py-3">
      <p className={`text-2xl font-semibold tabular-nums ${accent}`}>{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  )
}
