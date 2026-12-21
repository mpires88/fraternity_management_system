import { notFound } from 'next/navigation'

/**
 * Catches any address under /[code]/[group] that is not a real page. Its job
 * is to give old-style addresses (/parent-slug/org-slug/group/feature) a
 * route to match, so the group layout runs and redirects them to the short
 * address — see `legacyAddressRedirect` in the layout. A path that reaches
 * this page itself belongs to a real group and simply does not exist.
 */
export default function UnknownGroupPage() {
  notFound()
}
