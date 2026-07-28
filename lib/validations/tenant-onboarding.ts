import { z } from 'zod'

const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,60}$/, 'Lowercase letters, digits and dashes only')

export const createNationalOrgSchema = z.object({
  name: z.string().min(2).max(120),
  slug,
  primary_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  secondary_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
})

export const provisionChapterSchema = z.object({
  parent_org_id: z.string().uuid(),
  org_name: z.string().min(2).max(120),
  org_slug: slug,
  university_id: z.string().uuid().nullable().optional(),
  group_name: z.string().min(2).max(120).default('Chapter'),
  group_slug: slug.default('chapter'),
  term_name: z.string().min(2).max(60),
  term_starts: z.iso.date(),
  term_ends: z.iso.date(),
  admin_name: z.string().min(2).max(120),
  admin_email: z.string().email().max(255),
})
