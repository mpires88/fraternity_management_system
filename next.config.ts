import type { NextConfig } from 'next'

// Content-Security-Policy is set per request in middleware.ts (it carries a nonce).
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // camera: a chore photo is taken live in the app (Phase 29.3)
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
]

const isDev = process.env.NODE_ENV === 'development'

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS?.split(',').filter(Boolean) ?? [],
  async headers() {
    // Skip in dev to avoid blocking local network access
    if (isDev) return []
    return [{ source: '/(.*)', headers: securityHeaders }]
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/**' }],
  },
}

export default nextConfig
