/** Shared wording and styles for the subgroup screens (no client code here). */

export const MEMBERSHIP_LABELS: Record<string, string> = {
  appointed: 'Appointed',
  elected: 'Elected',
  open: 'Open to join',
  invite_only: 'Invite only',
}

export const MEMBERSHIP_HELP: Record<string, string> = {
  appointed: 'An officer puts people in.',
  elected: 'Members are voted in.',
  open: 'Anyone in the group can join.',
  invite_only: 'People join when they are invited.',
}

export const TYPE_ORDER = [
  'exec_board',
  'committee',
  'advisory_board',
  'family_line',
  'new_member_class',
  'house_residents',
  'ad_hoc',
  'other',
]

export const TAG = 'rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground'

export const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'

export const membersText = (n: number) => `${n} member${n !== 1 ? 's' : ''}`
