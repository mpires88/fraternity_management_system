import type { Metadata } from 'next'
import { Geist_Mono, Inter } from 'next/font/google'
import { headers } from 'next/headers'
import { SupabaseProvider } from '@/components/providers/supabase-provider'
import { ThemeProvider } from '@/components/providers/theme-provider'
import './globals.css'
import { ServiceWorker } from '@/components/pwa/service-worker'
import { PRODUCT_NAME, PRODUCT_SHORT_NAME } from '@/lib/constants/product'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: PRODUCT_NAME,
  description: 'Manage your chapter',
  // Home-screen install (Phase 27.2); the manifest itself is app/manifest.ts
  appleWebApp: { capable: true, title: PRODUCT_SHORT_NAME, statusBarStyle: 'default' },
  icons: { apple: '/icons/apple-touch-icon.png' },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // CSP nonce minted in middleware.ts; next-themes injects an inline script.
  const nonce = (await headers()).get('x-nonce') ?? undefined

  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <ThemeProvider nonce={nonce}>
          <SupabaseProvider>{children}</SupabaseProvider>
        </ThemeProvider>
        <ServiceWorker />
      </body>
    </html>
  )
}
