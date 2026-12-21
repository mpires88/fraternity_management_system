/**
 * Pill button styles for the home screen. Kept out of any `'use client'`
 * file on purpose: a server component that imports a string from a client
 * module gets a reference, not the string, and the classes silently vanish.
 */
export const PILL =
  'inline-flex items-center rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors'
export const PILL_BRAND = 'bg-brand text-brand-foreground hover:bg-brand-hover'
export const PILL_DESTRUCTIVE = 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
export const PILL_QUIET = 'border border-border bg-background text-foreground hover:bg-accent'
