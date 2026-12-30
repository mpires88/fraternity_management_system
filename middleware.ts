import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'
import { buildCsp } from '@/lib/utils/csp'

export async function middleware(request: NextRequest) {
  // Per-request CSP nonce. Set on the REQUEST headers so Next.js stamps the
  // nonce onto its own scripts (it reads it from the CSP header) and the root
  // layout can pass it to next-themes via x-nonce. Skipped in dev, where
  // React needs eval and the LAN dev origin would be blocked.
  const csp = process.env.NODE_ENV === 'development' ? null : buildCsp(btoa(crypto.randomUUID()))
  if (csp) {
    request.headers.set('x-nonce', csp.match(/'nonce-([^']+)'/)?.[1] ?? '')
    request.headers.set('Content-Security-Policy', csp)
  }

  // The group layout needs the path to redirect old-style addresses
  // (/parent/org/group/…) to the short ones. Always overwritten here, so a
  // client cannot supply its own.
  request.headers.set('x-pathname', request.nextUrl.pathname)

  let supabaseResponse = NextResponse.next({ request })

  const userAgent = request.headers.get('user-agent')
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options)
          })
        },
      },
      // A refreshed session is recorded under the browser's own name, not the
      // server's (My settings → Devices).
      global: {
        headers: userAgent ? { 'User-Agent': userAgent } : {},
      },
    }
  )

  // Refresh session on every request — required for SSR auth.
  // getClaims verifies the JWT locally (JWKS) instead of hitting the Auth
  // endpoint per request like getUser; pages that need a verified user
  // still call getUser server-side.
  const { data: claimsData } = await supabase.auth.getClaims()
  const isAuthenticated = !!claimsData?.claims

  const { pathname } = request.nextUrl

  const isPublicPath =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/invite/') ||
    pathname.startsWith('/claim/') ||
    pathname.startsWith('/join/') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/update-password') ||
    // home-screen install: a phone fetches these before anyone signs in
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname === '/offline.html' ||
    pathname.startsWith('/icons/')

  if (!isAuthenticated && !isPublicPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (csp) supabaseResponse.headers.set('Content-Security-Policy', csp)

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/).*)'],
}
