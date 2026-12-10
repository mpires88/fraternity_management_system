/**
 * Content-Security-Policy builder. Scripts are allowed by per-request nonce
 * ('strict-dynamic' lets a nonced script load its own chunks) — no
 * 'unsafe-inline' / 'unsafe-eval', so an injected <script> or inline handler
 * does not run. Styles keep 'unsafe-inline': Tailwind/Radix set inline style
 * attributes, and style injection is a far smaller risk than script injection.
 */
export function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: *.supabase.co",
    "font-src 'self'",
    "connect-src 'self' *.supabase.co wss://*.supabase.co *.sentry.io *.ingest.sentry.io",
    "worker-src 'self' blob:",
    "frame-src 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ')
}
