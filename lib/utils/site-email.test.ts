import { describe, expect, it } from 'vitest'
import {
  canSendEmail,
  DEFAULT_EMAIL_TEMPLATES,
  daysUntil,
  declinedEmail,
  emailServiceFrom,
  emailServiceGap,
  emailTemplateProblem,
  inviteEmail,
  inviteRecipients,
  parseEmailOptions,
  parseEmailTemplates,
  renderEmail,
  sampleEmail,
  templateFor,
} from './site-email'

const READY = { connected: true, hasSiteUrl: true }

describe('parseEmailOptions', () => {
  it('is off unless a switch is exactly true', () => {
    expect(parseEmailOptions(null)).toEqual({ invite_emails: false, declined_emails: false })
    expect(parseEmailOptions({ invite_emails: 'yes', declined_emails: 1 })).toEqual({
      invite_emails: false,
      declined_emails: false,
    })
    expect(parseEmailOptions({ invite_emails: true })).toEqual({
      invite_emails: true,
      declined_emails: false,
    })
    expect(parseEmailOptions([true])).toEqual({ invite_emails: false, declined_emails: false })
  })
})

describe('canSendEmail', () => {
  const on = { invite_emails: true, declined_emails: false }
  it('needs the switch and a working service', () => {
    expect(canSendEmail(on, 'invite_emails', READY)).toBe(true)
    expect(canSendEmail(on, 'declined_emails', READY)).toBe(false)
    expect(canSendEmail(on, 'invite_emails', { connected: false, hasSiteUrl: true })).toBe(false)
    expect(canSendEmail(on, 'invite_emails', { connected: true, hasSiteUrl: false })).toBe(false)
  })
  it('reads the service from the environment', () => {
    expect(emailServiceFrom({})).toEqual({ connected: false, hasSiteUrl: false })
    expect(emailServiceFrom({ RESEND_API_KEY: ' ', NEXT_PUBLIC_APP_URL: 'https://x.app' })).toEqual(
      { connected: false, hasSiteUrl: true }
    )
    expect(emailServiceGap(READY)).toBeNull()
    expect(emailServiceGap({ connected: false, hasSiteUrl: false })).toMatch(/not connected/)
    expect(emailServiceGap({ connected: true, hasSiteUrl: false })).toMatch(/NEXT_PUBLIC_APP_URL/)
  })
})

describe('inviteEmail', () => {
  const mail = inviteEmail({
    personName: 'Devon <b>Brooks</b>',
    groupName: 'MIT Chapter of Sigma Nu & Friends',
    productName: 'Chapter Portal',
    url: 'https://chapterportal.app/claim/abc?x=1&y=2',
    daysLeft: 30,
  })
  it('greets by first name and carries the link', () => {
    expect(mail.subject).toBe(
      'Your invitation to MIT Chapter of Sigma Nu & Friends on Chapter Portal'
    )
    expect(mail.text).toContain('Hi Devon,')
    expect(mail.text).toContain('https://chapterportal.app/claim/abc?x=1&y=2')
    expect(mail.text).toContain('for 30 days')
  })
  it('escapes what it puts in the page', () => {
    expect(mail.html).toContain('Sigma Nu &amp; Friends')
    expect(mail.html).toContain(
      '<a href="https://chapterportal.app/claim/abc?x=1&amp;y=2">https://chapterportal.app/claim/abc?x=1&amp;y=2</a>'
    )
    expect(mail.html).not.toContain('<b>')
  })
  it('handles a missing name and a last day', () => {
    const m = inviteEmail({
      personName: ' ',
      groupName: 'G',
      productName: 'P',
      url: 'u',
      daysLeft: 1,
    })
    expect(m.text).toContain('Hi there,')
    expect(m.text).toContain('for 1 day.')
  })
})

describe('declinedEmail', () => {
  it('is neutral: no reason, no word on a match', () => {
    const m = declinedEmail({ groupName: 'Epsilon Theta', productName: 'Chapter Portal' })
    expect(m.subject).toBe('Your request to join Epsilon Theta')
    expect(m.text).toContain('not able to confirm your request')
    expect(m.text).not.toMatch(/match|profile|roster|declin/i)
  })
})

describe('daysUntil and inviteRecipients', () => {
  it('counts whole days, at least one', () => {
    const now = new Date('2026-12-24T12:00:00Z')
    expect(daysUntil('2027-01-23T12:00:00Z', now)).toBe(30)
    expect(daysUntil('2026-12-24T13:00:00Z', now)).toBe(1)
    expect(daysUntil('2026-12-01T00:00:00Z', now)).toBe(1)
  })
  it('drops blanks and repeats', () => {
    expect(inviteRecipients(' A@x.edu ', 'a@x.edu', null, '', 'b@home.com', 'nope')).toEqual([
      'a@x.edu',
      'b@home.com',
    ])
  })
})

describe('editable wording', () => {
  const custom = { subject: 'Join {group}', body: 'Hey {first_name}!\nLine two.\n\n{link}' }
  it('uses the saved wording, else the original', () => {
    expect(templateFor({}, 'invite')).toBe(DEFAULT_EMAIL_TEMPLATES.invite)
    expect(templateFor({ invite: custom }, 'invite')).toBe(custom)
    expect(templateFor({ invite: custom }, 'declined')).toBe(DEFAULT_EMAIL_TEMPLATES.declined)
  })
  it('keeps only well-formed saved wording', () => {
    expect(parseEmailTemplates(null)).toEqual({})
    expect(
      parseEmailTemplates({ invite: custom, declined: { subject: ' ', body: 'x' }, other: custom })
    ).toEqual({ invite: custom })
  })
  it('fills the words in braces and builds paragraphs', () => {
    const m = inviteEmail(
      {
        personName: 'Devon Brooks',
        groupName: 'A & B',
        productName: 'P',
        url: 'https://x.app/c/1',
        daysLeft: 3,
      },
      custom
    )
    expect(m.subject).toBe('Join A & B')
    expect(m.text).toBe('Hey Devon!\nLine two.\n\nhttps://x.app/c/1')
    expect(m.html).toBe(
      '<p>Hey Devon!<br>Line two.</p>\n<p><a href="https://x.app/c/1">https://x.app/c/1</a></p>'
    )
  })
  it('leaves an unknown word as written', () => {
    expect(renderEmail({ subject: 's', body: '{nope}' }, {}).text).toBe('{nope}')
  })
  it('says what is wrong with a wording', () => {
    const problem = (kind: 'invite' | 'declined', subject: string, body: string) =>
      emailTemplateProblem(kind, { subject, body })
    expect(emailTemplateProblem('invite', DEFAULT_EMAIL_TEMPLATES.invite)).toBeNull()
    expect(emailTemplateProblem('declined', DEFAULT_EMAIL_TEMPLATES.declined)).toBeNull()
    expect(problem('invite', 'Hi', 'No link here')).toMatch(/needs \{link\}/)
    expect(problem('invite', '{link}', '{link}')).toMatch(/not the subject/)
    expect(problem('declined', 'Hi', 'See {link}')).toMatch(/\{link\} is not/)
    expect(problem('invite', ' ', '{link}')).toMatch(/subject/)
    expect(problem('invite', 'a\nb', '{link}')).toMatch(/one line/)
    expect(problem('invite', 'Hi', `{link}${'x'.repeat(4000)}`)).toMatch(/under 4000/)
  })
  it('shows a sample with made-up values', () => {
    const m = sampleEmail('invite', DEFAULT_EMAIL_TEMPLATES.invite, 'Chapter Portal')
    expect(m.subject).toBe('Your invitation to Example Chapter on Chapter Portal')
    expect(m.text).toContain('Hi Jordan,')
    expect(sampleEmail('declined', DEFAULT_EMAIL_TEMPLATES.declined, 'P').text).toContain(
      'Example Chapter'
    )
  })
})
