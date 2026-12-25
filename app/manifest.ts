import type { MetadataRoute } from 'next'
import { PRODUCT_NAME, PRODUCT_SHORT_NAME } from '@/lib/constants/product'

/**
 * What a phone needs to add the site to its home screen (Phase 27.2).
 * Served at /manifest.webmanifest. The colour is the platform's indigo,
 * `oklch(0.45 0.15 270)`, as a hex value because phones do not read oklch.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: PRODUCT_NAME,
    short_name: PRODUCT_SHORT_NAME,
    description: 'Manage your chapter',
    // "/" sends a signed-in person on to their group
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#364ba7',
    theme_color: '#364ba7',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
