'use client'

import { Image as ImageIcon } from 'lucide-react'
import { useState } from 'react'
import { getChorePhotoUrl } from '@/actions/chores.action'

/** "View photo": fetches a short-lived link when asked, then shows the picture. */
export function ChorePhoto({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle')

  async function show() {
    setState('loading')
    const result = await getChorePhotoUrl({ path })
    if (result.success && result.data) {
      setUrl(result.data)
      setState('idle')
    } else {
      setState('failed')
    }
  }

  if (url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="mt-2 block w-fit">
        {/* biome-ignore lint/performance/noImgElement: short-lived signed URL */}
        <img
          src={url}
          alt={label}
          className="max-h-64 max-w-full rounded-xl border border-border object-contain hover:opacity-90"
        />
      </a>
    )
  }
  return (
    <span className="mt-1 block">
      <button
        type="button"
        onClick={show}
        disabled={state === 'loading'}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline disabled:opacity-60"
      >
        <ImageIcon aria-hidden className="size-4" />
        {state === 'loading' ? 'Opening…' : 'View photo'}
      </button>
      {state === 'failed' && (
        <span role="alert" className="ml-2 text-[13px] text-destructive">
          The photo could not be opened.
        </span>
      )}
    </span>
  )
}
