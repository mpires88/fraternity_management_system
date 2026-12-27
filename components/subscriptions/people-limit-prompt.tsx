'use client'

import { type ReactNode, useCallback, useRef, useState } from 'react'
import { approveExtraPeople, getOneMorePersonQuote } from '@/actions/subscriptions.action'
import { FormDialog } from '@/components/ui/form-dialog'
import { formatDay } from '@/lib/utils/dates'
import { type ExtraPeopleQuote, isPeopleLimitError, quoteLine } from '@/lib/utils/subscription'

type Result = { success: boolean; error?: string }
const DATE = { month: 'long', day: 'numeric', year: 'numeric' } as const

/**
 * For a screen that gives someone a role or an office. Wrap the action in
 * `guard`: if the group's plan is full, the admin is shown what room for
 * more people costs, and on their yes the cost is approved and the action
 * runs again. On a no, or for anyone who cannot approve, the original
 * refusal comes back as it was. Render `prompt` somewhere in the screen.
 */
export function usePeopleLimitPrompt(): {
  guard: <R extends Result>(run: () => Promise<R>) => Promise<R>
  prompt: ReactNode
} {
  const [quote, setQuote] = useState<ExtraPeopleQuote | null>(null)
  const [busy, setBusy] = useState(false)
  const answer = useRef<((approved: boolean) => void) | null>(null)

  const guard = useCallback(async <R extends Result>(run: () => Promise<R>): Promise<R> => {
    // A handover can bring in several people at once, so ask again if one
    // approval was not enough; three is far more than a real case needs.
    let result = await run()
    for (let i = 0; i < 3 && !result.success && isPeopleLimitError(result.error); i++) {
      const quoted = await getOneMorePersonQuote()
      if (!quoted.success || !quoted.data) return result
      setQuote(quoted.data)
      const approved = await new Promise<boolean>((resolve) => {
        answer.current = resolve
      })
      if (!approved) {
        setQuote(null)
        return result
      }
      setBusy(true)
      const saved = await approveExtraPeople({ blocks_to: quoted.data.blocks_to })
      if (!saved.success) {
        setBusy(false)
        setQuote(null)
        return { ...result, error: saved.error ?? result.error }
      }
      result = await run()
      setBusy(false)
      setQuote(null)
    }
    return result
  }, [])

  const prompt = quote ? (
    <PeopleLimitDialog quote={quote} busy={busy} onAnswer={(yes) => answer.current?.(yes)} />
  ) : null

  return { guard, prompt }
}

/** The window itself: what room for more people costs, and a yes or no. */
export function PeopleLimitDialog({
  quote,
  busy,
  onAnswer,
}: {
  quote: ExtraPeopleQuote
  busy: boolean
  onAnswer: (approved: boolean) => void
}) {
  return (
    <FormDialog
      title="This needs room for more people"
      description={`The plan covers ${quote.covers_now} people who hold an office or an admin role, and they are all taken.`}
      onClose={() => !busy && onAnswer(false)}
      footer={
        <>
          <button
            type="button"
            onClick={() => onAnswer(false)}
            disabled={busy}
            className="inline-flex h-10 items-center rounded-full px-4 text-[13px] font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true)}
            disabled={busy}
            className="inline-flex h-10 items-center rounded-full bg-brand px-5 text-[13px] font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Approve and continue'}
          </button>
        </>
      }
    >
      <p className="text-sm text-foreground">
        {quoteLine(quote, quote.renews_on ? formatDay(quote.renews_on, DATE) : null)}
      </p>
      <p className="text-[13px] text-muted-foreground">
        Ordinary members are never counted. You can give this room back later under Settings,
        Subscription.
      </p>
    </FormDialog>
  )
}
