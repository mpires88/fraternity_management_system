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

/** The kinds of email whose wording the platform admin can edit. */
export const EMAIL_KINDS = ['invite', 'declined'] as const
export type EmailKind = (typeof EMAIL_KINDS)[number]

/** A subject and a body; the body is plain text with blank lines between paragraphs. */
export type EmailTemplate = { subject: string; body: string }
export type EmailTemplates = Partial<Record<EmailKind, EmailTemplate>>

/** The words in braces each kind may use, and what they stand for. */
export const EMAIL_PLACEHOLDERS: Record<EmailKind, { token: string; meaning: string }[]> = {
  invite: [
    { token: 'first_name', meaning: 'their first name' },
    { token: 'name', meaning: 'their full name' },
    { token: 'group', meaning: 'the group they are invited to' },
    { token: 'product', meaning: 'the name of this site' },
    { token: 'link', meaning: 'their invite link (required)' },
    { token: 'days', meaning: 'how long the link lasts, such as “30 days”' },
  ],
  declined: [
    { token: 'group', meaning: 'the group they asked to join' },
    { token: 'product', meaning: 'the name of this site' },
  ],
}

/** The wording built into the app, used until a kind is edited. */
export const DEFAULT_EMAIL_TEMPLATES: Record<EmailKind, EmailTemplate> = {
  invite: {
    subject: 'Your invitation to {group} on {product}',
    body: [
      'Hi {first_name},',
      'You are invited to {group} on {product}. Open this link to set your password and sign in:',
      '{link}',
      'The link works once, for {days}. Use the email address this message was sent to.',
      'If you were not expecting this, you can ignore it.',
    ].join('\n\n'),
  },
  // Neutral on purpose: no reason, and no word on whether a profile
  // matched (user decision).
  declined: {
    subject: 'Your request to join {group}',
    body: [
      'Hello,',
      'Thank you for asking to join {group} on {product}. We were not able to confirm your request, so no account was set up.',
      'If you think this is a mistake, please get in touch with one of the group’s officers directly.',
    ].join('\n\n'),
  },
}

export const EMAIL_SUBJECT_MAX = 150
export const EMAIL_BODY_MAX = 4000

/** Saved wording, keeping only well-formed kinds. */
export function parseEmailTemplates(json: unknown): EmailTemplates {
  const out: EmailTemplates = {}
  if (!json || typeof json !== 'object' || Array.isArray(json)) return out
  for (const kind of EMAIL_KINDS) {
    const t = (json as Record<string, unknown>)[kind]
    if (!t || typeof t !== 'object') continue
    const { subject, body } = t as Record<string, unknown>
    if (typeof subject === 'string' && typeof body === 'string' && subject.trim() && body.trim()) {
      out[kind] = { subject, body }
    }
  }
  return out
}

/** The wording in force for a kind: the saved one, else the original. */
export function templateFor(templates: EmailTemplates, kind: EmailKind): EmailTemplate {
  return templates[kind] ?? DEFAULT_EMAIL_TEMPLATES[kind]
}

const TOKEN = /\{([a-z_]+)\}/g

/** What is wrong with a wording before it is saved; null when it is fine. */
export function emailTemplateProblem(kind: EmailKind, template: EmailTemplate): string | null {
  const subject = template.subject.trim()
  const body = template.body.trim()
  if (!subject) return 'Write a subject.'
  if (!body) return 'Write the message.'
  if (/[\r\n]/.test(subject)) return 'The subject must be one line.'
  if (subject.length > EMAIL_SUBJECT_MAX) {
    return `Keep the subject under ${EMAIL_SUBJECT_MAX} characters.`
  }
  if (body.length > EMAIL_BODY_MAX) return `Keep the message under ${EMAIL_BODY_MAX} characters.`
  if (subject.includes('{link}')) return 'Put {link} in the message, not the subject.'
  const known = new Set(EMAIL_PLACEHOLDERS[kind].map((p) => p.token))
  for (const m of `${subject}\n${body}`.matchAll(TOKEN)) {
    if (!known.has(m[1])) return `{${m[1]}} is not a word this email can fill in.`
  }
  if (kind === 'invite' && !body.includes('{link}')) {
    return 'The message needs {link}, or nobody can accept the invite.'
  }
  return null
}

function fill(text: string, values: Record<string, string>): string {
  return text.replace(TOKEN, (whole, token: string) => values[token] ?? whole)
}

/**
 * Turns a wording and its values into the message that is sent: plain
 * text as written, and a page version with paragraphs at blank lines and
 * any address in `links` made clickable.
 */
export function renderEmail(
  template: EmailTemplate,
  values: Record<string, string>,
  links: string[] = []
): SiteEmail {
  const text = fill(template.body.trim(), values)
  let html = text
    .split(/\n\s*\n/)
    .map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('\n')
  for (const url of links) {
    const safe = escapeHtml(url)
    html = html.split(safe).join(`<a href="${safe}">${safe}</a>`)
  }
  return { subject: fill(template.subject.trim(), values).replace(/\s+/g, ' '), text, html }
}

/** The invite: who it is for, which group, the link, and how long it lasts. */
export function inviteEmail(
  input: {
    personName: string
    groupName: string
    productName: string
    url: string
    /** whole days until the link runs out */
    daysLeft: number
  },
  template: EmailTemplate = DEFAULT_EMAIL_TEMPLATES.invite
): SiteEmail {
  const name = input.personName.trim()
  return renderEmail(
    template,
    {
      first_name: name.split(/\s+/)[0] || 'there',
      name: name || 'there',
      group: input.groupName,
      product: input.productName,
      link: input.url,
      days: input.daysLeft === 1 ? '1 day' : `${input.daysLeft} days`,
    },
    [input.url]
  )
}

/** The note for a declined request to join. */
export function declinedEmail(
  input: { groupName: string; productName: string },
  template: EmailTemplate = DEFAULT_EMAIL_TEMPLATES.declined
): SiteEmail {
  return renderEmail(template, { group: input.groupName, product: input.productName })
}

/** Made-up values, so the settings page can show what a wording will look like. */
export function sampleEmail(
  kind: EmailKind,
  template: EmailTemplate,
  productName: string
): SiteEmail {
  return kind === 'invite'
    ? inviteEmail(
        {
          personName: 'Jordan Avery',
          groupName: 'Example Chapter',
          productName,
          url: 'https://example.com/claim/sample-link',
          daysLeft: 30,
        },
        template
      )
    : declinedEmail({ groupName: 'Example Chapter', productName }, template)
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
