/**
 * Feedback from users to the platform admin (Phase 22). Pure: no database access.
 */

export const FEEDBACK_KINDS = [
  { value: 'idea', label: 'An idea', hint: 'Something that would make this better' },
  { value: 'friction', label: 'Something feels wrong', hint: 'Confusing, slow or awkward' },
  { value: 'bug', label: 'A bug', hint: 'Something is broken' },
] as const

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]['value']

export const FEEDBACK_STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'planned', label: 'Planned' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
  { value: 'wont_do', label: 'Won’t do' },
] as const

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]['value']

export const MAX_FEEDBACK = 4000

export type FeedbackItem = {
  id: string
  kind: FeedbackKind
  message: string
  page_path: string | null
  roles: string[]
  user_agent: string | null
  status: FeedbackStatus
  admin_notes: string | null
  status_changed_at: string | null
  created_at: string
  sender_name: string | null
  group_name: string | null
  org_id: string | null
  org_name: string | null
  org_code: string | null
}

export const kindLabel = (kind: string) =>
  FEEDBACK_KINDS.find((k) => k.value === kind)?.label ?? kind
export const statusLabel = (status: string) =>
  FEEDBACK_STATUSES.find((s) => s.value === status)?.label ?? status

/** Still waiting for something to be done. */
export const isOpen = (status: FeedbackStatus) =>
  status === 'new' || status === 'planned' || status === 'in_progress'

/** What is wrong with a message before it is sent, or null. */
export function feedbackProblem(message: string): string | null {
  const text = message.trim()
  if (!text) return 'Write a message'
  if (text.length > MAX_FEEDBACK) return `Keep the message to ${MAX_FEEDBACK} characters`
  return null
}

export type FeedbackFilter = {
  /** one status, 'open' for everything not finished, or 'all' */
  status: FeedbackStatus | 'open' | 'all'
  kind: FeedbackKind | 'all'
  /** an organization id, 'none' for feedback sent outside a chapter, or 'all' */
  org: string
}

export function filterFeedback(items: FeedbackItem[], f: FeedbackFilter): FeedbackItem[] {
  return items.filter(
    (i) =>
      (f.status === 'all' || (f.status === 'open' ? isOpen(i.status) : i.status === f.status)) &&
      (f.kind === 'all' || i.kind === f.kind) &&
      (f.org === 'all' || (f.org === 'none' ? i.org_id === null : i.org_id === f.org))
  )
}

/** How many items carry each status, plus the open and overall totals. */
export function statusCounts(
  items: FeedbackItem[]
): Record<FeedbackStatus | 'open' | 'all', number> {
  const counts = { new: 0, planned: 0, in_progress: 0, done: 0, wont_do: 0, open: 0, all: 0 }
  for (const i of items) {
    counts[i.status] += 1
    counts.all += 1
    if (isOpen(i.status)) counts.open += 1
  }
  return counts
}

/** The chapters feedback has come from, by name, for the filter. */
export function feedbackOrgs(items: FeedbackItem[]): { id: string; name: string }[] {
  const seen = new Map<string, string>()
  for (const i of items) if (i.org_id && i.org_name) seen.set(i.org_id, i.org_name)
  return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}

/** "Epsilon Theta · Chapter", or where it came from when outside a chapter. */
export function feedbackSource(i: FeedbackItem): string {
  if (!i.org_name) return 'Outside a chapter'
  return i.group_name ? `${i.org_name} · ${i.group_name}` : i.org_name
}
