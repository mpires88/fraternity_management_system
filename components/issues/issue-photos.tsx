'use client'

import { Image as ImageIcon } from 'lucide-react'
import { useState } from 'react'
import { getIssuePhotoUrls } from '@/actions/issues.action'
import type { IssueWithDetails } from '@/dal/issues'

/** "View N photos" link that fetches short-lived signed URLs on demand. */
export function IssuePhotos({
  issue,
  onError,
}: {
  issue: IssueWithDetails
  onError: (msg: string) => void
}) {
  const [photoUrls, setPhotoUrls] = useState<Record<string, string> | null>(null)
  const [loadingPhotos, setLoadingPhotos] = useState(false)

  async function handleShowPhotos() {
    if (!issue.photo_paths?.length || loadingPhotos) return
    setLoadingPhotos(true)
    try {
      const result = await getIssuePhotoUrls({ paths: issue.photo_paths })
      if (result.success && result.data) {
        setPhotoUrls(result.data)
      } else {
        onError('Could not load the photos')
      }
    } finally {
      setLoadingPhotos(false)
    }
  }

  if (!issue.photo_paths?.length) return null
  const photoPaths = issue.photo_paths

  return (
    <div className="mt-2.5">
      {photoUrls ? (
        <div className="flex gap-2 flex-wrap">
          {photoPaths.map((path, i) =>
            photoUrls[path] ? (
              <a
                key={path}
                href={photoUrls[path]}
                target="_blank"
                rel="noreferrer"
                className="block"
              >
                {/* biome-ignore lint/performance/noImgElement: short-lived signed URL */}
                <img
                  src={photoUrls[path]}
                  alt={`Attachment ${i + 1} for ${issue.title}`}
                  className="h-20 w-20 object-cover rounded-xl border border-border hover:opacity-90 transition-opacity"
                />
              </a>
            ) : (
              <span key={path} className="text-[13px] text-muted-foreground self-center">
                Photo {i + 1} could not be loaded
              </span>
            )
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={handleShowPhotos}
          disabled={loadingPhotos}
          className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-[13px] font-semibold text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
        >
          <ImageIcon size={14} />
          {loadingPhotos
            ? 'Loading photos…'
            : `Show ${photoPaths.length} photo${photoPaths.length !== 1 ? 's' : ''}`}
        </button>
      )}
    </div>
  )
}
