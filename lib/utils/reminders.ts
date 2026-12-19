import { dualDeadlineText, isValidTimeZone } from '@/lib/utils/dates'

/**
 * The zone server-written text (reminders, emails) uses for a person: their
 * own setting, else the chapter's (Phase 19.6). There is no device to ask.
 */
export function recipientTimeZone(personZone: string | null | undefined, chapterZone: string) {
  return personZone && isValidTimeZone(personZone) ? personZone : chapterZone
}

/** Title of a due-soon / overdue reminder, dated in the recipient's zone. */
export function dueReminderTitle(
  requirementTitle: string,
  dueAtIso: string,
  now: Date,
  recipientZone: string,
  chapterZone: string
): string {
  const due = dualDeadlineText(dueAtIso, recipientZone, chapterZone)
  return new Date(dueAtIso) < now
    ? `Overdue: "${requirementTitle}" was due ${due}`
    : `Due soon: "${requirementTitle}" is due ${due}`
}
