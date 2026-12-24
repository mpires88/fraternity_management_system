/**
 * The emails the site sends about invites, and the platform switches that
 * allow them (Phase 25.2). Pure: no sending happens here.
 */

/** The switches a platform admin sets; anything missing is off. */
export type EmailOptions = {
  /** admins may email invite links */
  invite_emails: boolean
  /** a declined request to join gets a short neutral note */
  declined_emails: boolean
}

export const EMAIL_OPTION_KEYS = ['invite_emails', 'declined_emails'] as const
export type EmailOptionKey = (typeof EMAIL_OPTION_KEYS)[number]

export function parseEmailOptions(json: unknown): EmailOptions {
  const o = json && typeof json === 'object' && !Array.isArray(json) ? json : {}
  const on = (k: EmailOptionKey) => (o as Record<string, unknown>)[k] === true
  return { invite_emails: on('invite_emails'), declined_emails: on('declined_emails') }
}

/** What the server needs before it can send anything. */
export type EmailService = {
  /** the email service has its key */
  connected: boolean
  /** the site knows its own address, which every link in an email needs */
  hasSiteUrl: boolean
}

export function emailServiceFrom(env: Record<string, string | undefined>): EmailService {
  return {
    connected: Boolean(env.RESEND_API_KEY?.trim()),
    hasSiteUrl: Boolean(env.NEXT_PUBLIC_APP_URL?.trim()),
  }
}

/**
 * Whether one kind of email may be sent now: its switch is on and the
 * service can actually send. When false the app hides the button and
 * tries nothing, so an unfinished setup never shows an error.
 */
export function canSendEmail(
  options: EmailOptions,
  key: EmailOptionKey,
  service: EmailService
): boolean {
  return options[key] && service.connected && service.hasSiteUrl
}

/** Why a switch that is on still sends nothing; null when it is ready. */
export function emailServiceGap(service: EmailService): string | null {
  if (!service.connected) return 'The email service is not connected yet.'
  if (!service.hasSiteUrl) return 'The site address (NEXT_PUBLIC_APP_URL) is not set yet.'
  return null
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export type SiteEmail = { subject: string; html: string; text: string }

function wrap(paragraphs: string[]): string {
  return paragraphs.map((p) => `<p>${p}</p>`).join('\n')
}

/** The invite: who it is for, which group, the link, and how long it lasts. */
export function inviteEmail(input: {
  personName: string
  groupName: string
  productName: string
  url: string
  /** whole days until the link runs out */
  daysLeft: number
}): SiteEmail {
  const first = input.personName.trim().split(/\s+/)[0] || 'there'
  const lasts = input.daysLeft <= 1 ? 'until tomorrow' : `for ${input.daysLeft} days`
  return {
    subject: `Your invitation to ${input.groupName} on ${input.productName}`,
    text: [
      `Hi ${first},`,
      `You are invited to ${input.groupName} on ${input.productName}. Open this link to set your password and sign in:`,
      input.url,
      `The link works once, ${lasts}. Use the email address this message was sent to.`,
      'If you were not expecting this, you can ignore it.',
    ].join('\n\n'),
    html: wrap([
      `Hi ${escapeHtml(first)},`,
      `You are invited to ${escapeHtml(input.groupName)} on ${escapeHtml(input.productName)}. Open this link to set your password and sign in:`,
      `<a href="${escapeHtml(input.url)}">Accept your invitation</a>`,
      `The link works once, ${lasts}. Use the email address this message was sent to.`,
      'If you were not expecting this, you can ignore it.',
    ]),
  }
}

/**
 * The note for a declined request to join. Fixed and neutral on purpose:
 * it never says whether a profile matched or why (user decision).
 */
export function declinedEmail(input: { groupName: string; productName: string }): SiteEmail {
  const lines = [
    'Hello,',
    `Thank you for asking to join ${input.groupName} on ${input.productName}. We were not able to confirm your request, so no account was set up.`,
    'If you think this is a mistake, please get in touch with one of the group\u2019s officers directly.',
  ]
  return {
    subject: `Your request to join ${input.groupName}`,
    text: lines.join('\n\n'),
    html: wrap(lines.map(escapeHtml)),
  }
}

/** Whole days from now until a link runs out, never less than 1. */
export function daysUntil(expiresAt: string, now: Date = new Date()): number {
  const ms = new Date(expiresAt).getTime() - now.getTime()
  return Math.max(1, Math.floor(ms / 86_400_000))
}

/** The addresses an invite goes to: lower-cased, no blanks, no repeats. */
export function inviteRecipients(...emails: (string | null | undefined)[]): string[] {
  const seen = new Set<string>()
  for (const e of emails) {
    const v = e?.trim().toLowerCase()
    if (v?.includes('@')) seen.add(v)
  }
  return [...seen]
}
