'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { rebuildChapterCode, setNationalCode, setSchoolCode } from '@/actions/org-codes.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { PA_INPUT, PA_PILL, PA_QUIET } from '@/components/platform-admin/pa-ui'
import type { ChapterCodeRow, NationalCodeRow, SchoolCodeRow } from '@/dal/org-codes'
import {
  chapterCodeFrom,
  codeMatches,
  nationalCodeProblem,
  schoolCodeProblem,
  suggestSchoolCode,
  tidyCode,
} from '@/lib/utils/org-codes'

type Save = (input: { id: string; code: string }) => Promise<{ success: boolean; error?: string }>

/** One name with its code box. Saves on the button; says so, or says why not. */
function CodeRow({
  id,
  name,
  detail,
  code,
  suggestion,
  maxLength,
  problem,
  save,
}: {
  id: string
  name: string
  detail?: string | null
  code: string | null
  suggestion?: string | null
  maxLength: number
  problem: (code: string) => string | null
  save: Save
}) {
  const router = useRouter()
  const [value, setValue] = useState(code ?? '')
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const changed = value !== (code ?? '')

  function submit() {
    const wrong = problem(value)
    if (wrong) {
      setNote({ ok: false, text: wrong })
      return
    }
    start(async () => {
      const result = await save({ id, code: value })
      setNote(
        result.success
          ? { ok: true, text: 'Saved' }
          : { ok: false, text: result.error ?? 'The code was not saved.' }
      )
      if (result.success) router.refresh()
    })
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{name}</p>
        {detail && <p className="truncate text-[13px] text-muted-foreground">{detail}</p>}
      </div>
      {!code && suggestion && !value && (
        <button
          type="button"
          onClick={() => setValue(suggestion)}
          className="text-[13px] font-semibold text-brand"
        >
          Use “{suggestion}”
        </button>
      )}
      <input
        aria-label={`Code for ${name}`}
        value={value}
        maxLength={maxLength}
        placeholder="not set"
        onChange={(e) => {
          setValue(tidyCode(e.target.value))
          setNote(null)
        }}
        className={`${PA_INPUT} w-28 font-mono text-sm`}
      />
      <button type="button" onClick={submit} disabled={!changed || pending} className={PA_QUIET}>
        {pending ? 'Saving…' : 'Save'}
      </button>
      {note && (
        <p
          role={note.ok ? 'status' : 'alert'}
          className={`w-full text-right text-[13px] ${note.ok ? 'text-success' : 'text-destructive'}`}
        >
          {note.text}
        </p>
      )}
    </li>
  )
}

function ChapterRow({ chapter }: { chapter: ChapterCodeRow }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const expected = chapterCodeFrom(chapter.nationalCode, chapter.schoolCode)
  const matches = codeMatches(chapter.code, expected)
  const missing = [
    !chapter.nationalCode && 'its national has no code',
    !chapter.schoolCode && (chapter.schoolName ? 'its school has no code' : 'no school is set'),
  ].filter(Boolean)

  function rebuild() {
    setError(null)
    start(async () => {
      const result = await rebuildChapterCode({ id: chapter.id })
      if (!result.success) setError(result.error ?? 'The code was not rebuilt.')
      else router.refresh()
    })
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{chapter.name}</p>
        <p className="truncate text-[13px] text-muted-foreground">
          {[chapter.nationalName, chapter.schoolName].filter(Boolean).join(' · ') || 'Independent'}
        </p>
      </div>
      <span className="font-mono text-sm text-foreground">{chapter.code}</span>
      {expected && !matches ? (
        <button type="button" onClick={rebuild} disabled={pending} className={PA_QUIET}>
          {pending ? 'Changing…' : `Change to ${expected}`}
        </button>
      ) : expected ? (
        <span className={`${PA_PILL} bg-success/15 text-success`}>Matches</span>
      ) : (
        <span className={`${PA_PILL} bg-muted text-muted-foreground`}>
          Waiting: {missing.join(', ')}
        </span>
      )}
      {error && (
        <p role="alert" className="w-full text-right text-[13px] text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}

export function CodesManager({
  nationals,
  schools,
  chapters,
}: {
  nationals: NationalCodeRow[]
  schools: SchoolCodeRow[]
  chapters: ChapterCodeRow[]
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Nationals</CardTitle>
          <CardDescription>
            Exactly three letters each, and no two the same. Changing one does not move its
            chapters; change those below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {nationals.length === 0 ? (
            <p className="text-sm text-muted-foreground">No nationals yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {nationals.map((n) => (
                <CodeRow
                  key={n.id}
                  id={n.id}
                  name={n.name}
                  code={n.code}
                  maxLength={3}
                  problem={nationalCodeProblem}
                  save={setNationalCode}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Schools</CardTitle>
          <CardDescription>
            Two to six letters or digits: the short name people already use, such as mit, ucla or
            purdue. Where two schools share a short name, give each its own.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {schools.length === 0 ? (
            <p className="text-sm text-muted-foreground">No schools yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {schools.map((s) => (
                <CodeRow
                  key={s.id}
                  id={s.id}
                  name={s.name}
                  detail={s.abbreviation}
                  code={s.code}
                  suggestion={suggestSchoolCode(s.abbreviation)}
                  maxLength={6}
                  problem={schoolCodeProblem}
                  save={setSchoolCode}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Chapters</CardTitle>
          <CardDescription>
            The code in each chapter’s web address. When you change one, the old address keeps
            working and sends people to the new one.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chapters.length === 0 ? (
            <p className="text-sm text-muted-foreground">No chapters yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {chapters.map((c) => (
                <ChapterRow key={c.id} chapter={c} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
