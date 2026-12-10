/**
 * Returns `next` only when it is a path on this site; otherwise the fallback.
 * Rejects absolute URLs, protocol-relative `//host`, backslash tricks, and
 * anything like `@evil.com` that changes the host once appended to an origin.
 */
export function safeRedirectPath(next: string | null | undefined, fallback = '/'): string {
  if (!next?.startsWith('/')) return fallback
  if (next.startsWith('//') || next.includes('\\')) return fallback
  try {
    const base = 'http://internal.invalid'
    const url = new URL(next, base)
    if (url.origin !== base) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
