'use client'

import { useEffect, useRef, useState } from 'react'
import { C_ERROR, C_PRIMARY, C_QUIET, C_SUB } from '@/components/chores/chore-bits'
import { FormDialog } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import { createClient } from '@/lib/supabase/client'
import { formatInZone } from '@/lib/utils/dates'

const MAX_SIDE = 1600
const STAMP = {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
} as const

/**
 * The camera, inside the app. There is deliberately no way to pick a file:
 * the photo is taken now, stamped with the time, and sent.
 * `folder` is where it goes; `onSent` gets the stored path.
 */
export function ChoreCamera({
  choreName,
  folder,
  onSent,
  onClose,
}: {
  choreName: string
  folder: string
  onSent: (path: string) => void
  onClose: () => void
}) {
  const { chapterTimeZone: zone } = useOrg()
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          'This device or browser has no camera the app can use. Open the chore on your phone.'
        )
        return
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (cancelled) {
          for (const track of s.getTracks()) track.stop()
          return
        }
        stream.current = s
        if (video.current) {
          video.current.srcObject = s
          await video.current.play().catch(() => {})
        }
        setReady(true)
      } catch {
        setError(
          'The camera could not be opened. Allow camera access for this site, or open the chore on your phone.'
        )
      }
    }
    start()
    return () => {
      cancelled = true
      for (const track of stream.current?.getTracks() ?? []) track.stop()
    }
  }, [])

  useEffect(
    () => () => {
      if (shot) URL.revokeObjectURL(shot.url)
    },
    [shot]
  )

  function take() {
    const v = video.current
    if (!v?.videoWidth) return
    const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(v.videoWidth * scale)
    canvas.height = Math.round(v.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
    // the time, written into the picture itself
    const text = `${choreName} · ${formatInZone(new Date().toISOString(), zone, STAMP)}`
    const size = Math.max(14, Math.round(canvas.width / 38))
    ctx.font = `600 ${size}px system-ui, sans-serif`
    const pad = Math.round(size * 0.6)
    const width = ctx.measureText(text).width
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.fillRect(0, canvas.height - size - pad * 2, width + pad * 2, size + pad * 2)
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, pad, canvas.height - pad - size / 2)
    canvas.toBlob(
      (blob) => {
        if (blob) setShot({ blob, url: URL.createObjectURL(blob) })
      },
      'image/jpeg',
      0.8
    )
  }

  async function send() {
    if (!shot) return
    setError('')
    setSending(true)
    try {
      const path = `${folder}/${crypto.randomUUID()}.jpg`
      const { error: failed } = await createClient()
        .storage.from('chore-photos')
        .upload(path, shot.blob, { contentType: 'image/jpeg' })
      if (failed) {
        setError('The photo could not be sent. Check your connection and try again.')
        return
      }
      onSent(path)
    } finally {
      setSending(false)
    }
  }

  return (
    <FormDialog
      title="Take the photo"
      description={`${choreName}. The photo is taken now and stamped with the time. It cannot be chosen from your photo library.`}
      onClose={onClose}
      wide
      footer={
        shot ? (
          <>
            <button
              type="button"
              className={C_QUIET}
              onClick={() => setShot(null)}
              disabled={sending}
            >
              Retake
            </button>
            <button type="button" className={C_PRIMARY} onClick={send} disabled={sending}>
              {sending ? 'Sending…' : 'Send and mark done'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className={C_QUIET} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className={C_PRIMARY} onClick={take} disabled={!ready}>
              Take photo
            </button>
          </>
        )
      }
    >
      <div className="overflow-hidden rounded-xl bg-black">
        <video
          ref={video}
          playsInline
          muted
          className={`aspect-[4/3] w-full object-cover ${shot ? 'hidden' : ''}`}
        />
        {shot && (
          // biome-ignore lint/performance/noImgElement: a local preview of the photo just taken
          <img
            src={shot.url}
            alt="What the camera just took"
            className="aspect-[4/3] w-full object-cover"
          />
        )}
      </div>
      {!ready && !error && <p className={C_SUB}>Opening the camera…</p>}
      {error && (
        <div role="alert" className={C_ERROR}>
          {error}
        </div>
      )}
    </FormDialog>
  )
}
