'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { useOrg } from '@/lib/context/org-context'
import {
  APPROVER_LABELS,
  TIE_RULE_LABELS,
  VOTE_RULE_LABELS,
} from '@/lib/utils/requirement-proposals'
import {
  BOARD_TIE_RULES,
  BOARD_VOTE_RULES,
  boardTieRule,
  boardVoteRule,
  CHANGE_APPROVERS,
  changeApprover,
  changeNoticeDays,
} from '@/lib/utils/settings'

type Choice<T> = { value: T; label: string; help?: string }

/** One question with a handful of answers; the answer saves when picked. */
function ChoiceField<T extends string | number>({
  settingKey,
  legend,
  saved,
  choices,
  stacked = false,
}: {
  settingKey: string
  legend: string
  saved: T
  choices: Choice<T>[]
  /** One answer per line, with its explanation. */
  stacked?: boolean
}) {
  const router = useRouter()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function choose(value: T) {
    if (value === saved) return
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings({ set: { [settingKey]: value } })
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  return (
    <div className="space-y-2">
      <fieldset
        disabled={isPending}
        className={`flex min-w-0 gap-2 ${stacked ? 'flex-col' : 'flex-wrap'}`}
      >
        <legend className="mb-2 text-[13px] font-semibold text-foreground">{legend}</legend>
        {choices.map((choice) => {
          const on = choice.value === saved
          return (
            <label
              key={String(choice.value)}
              className={`cursor-pointer border px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${stacked ? 'rounded-xl' : 'rounded-full'} ${on ? 'border-brand bg-brand/5 text-foreground' : 'border-border text-muted-foreground hover:bg-accent'}`}
            >
              <input
                type="radio"
                name={settingKey}
                checked={on}
                onChange={() => choose(choice.value)}
                className="sr-only"
              />
              {choice.label}
              {choice.help && (
                <span className="block text-[13px] font-normal text-muted-foreground">
                  {choice.help}
                </span>
              )}
            </label>
          )
        })}
      </fieldset>
      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}

const APPROVER_HELP = {
  presiding_officer: 'Whoever holds the presiding office approves or turns down each change.',
  exec_board: 'The voting members of the executive board vote on each change.',
} as const

const NOTICE_DAYS = [0, 3, 7, 14, 30]

/**
 * Who approves a harder change to a published requirement, and how much
 * warning members get (Phase 20.5b). Each group decides for itself.
 */
export function ChangeApprovalCard() {
  const { effectiveSettings } = useOrg()
  const days = changeNoticeDays(effectiveSettings)
  const dayChoices = NOTICE_DAYS.includes(days)
    ? NOTICE_DAYS
    : [...NOTICE_DAYS, days].sort((a, b) => a - b)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Changes after publishing</CardTitle>
        <CardDescription>
          Once a requirement is locked, making it harder (an earlier date, a higher amount or
          target) or adding a new one needs approval. Making one easier never does. A change that is
          already waiting keeps the rules it was proposed under.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ChoiceField
          settingKey="general.requirement_change_approver"
          legend="Who approves"
          saved={changeApprover(effectiveSettings)}
          stacked
          choices={CHANGE_APPROVERS.map((value) => ({
            value,
            label: APPROVER_LABELS[value],
            help: APPROVER_HELP[value],
          }))}
        />
        <ChoiceField
          settingKey="general.requirement_change_notice_days"
          legend="How much notice members get before a new or earlier date"
          saved={days}
          choices={dayChoices.map((value) => ({
            value,
            label: value === 0 ? 'None' : `${value} days`,
          }))}
        />
      </CardContent>
    </Card>
  )
}

const VOTE_HELP = {
  majority_all: 'On a board of 7, four must say yes. Someone who does not vote counts against.',
  majority_voting: 'Abstentions and people who have not voted are set aside once all have voted.',
  two_thirds: 'Of the yes and no votes, at least two in three are yes.',
  unanimous: 'A single no ends it. Abstaining does not block it.',
} as const

/** How the executive board votes (Phase 20.5b). Each group decides for itself. */
export function BoardVoteCard() {
  const { effectiveSettings } = useOrg()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Executive board votes</CardTitle>
        <CardDescription>
          How a vote of the executive board is counted. Only its voting members count; who they are
          is set on the board under Subgroups.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ChoiceField
          settingKey="general.board_vote_rule"
          legend="What passes"
          saved={boardVoteRule(effectiveSettings)}
          stacked
          choices={BOARD_VOTE_RULES.map((value) => ({
            value,
            label: VOTE_RULE_LABELS[value],
            help: VOTE_HELP[value],
          }))}
        />
        <ChoiceField
          settingKey="general.board_tie_rule"
          legend="If the vote is tied"
          saved={boardTieRule(effectiveSettings)}
          choices={BOARD_TIE_RULES.map((value) => ({ value, label: TIE_RULE_LABELS[value] }))}
        />
      </CardContent>
    </Card>
  )
}
