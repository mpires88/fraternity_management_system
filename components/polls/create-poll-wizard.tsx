'use client'

import { X } from 'lucide-react'
import { type ReactNode, useState, useTransition } from 'react'
import { createPoll } from '@/actions/polls.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'

type Method = 'plurality' | 'approval' | 'rcv' | 'supermajority'

const METHODS: { id: Method; name: string; explain: string; goodFor: string }[] = [
  {
    id: 'plurality',
    name: 'Pick one',
    explain: 'Each person picks one choice. The choice with the most votes wins.',
    goodFor: 'Simple decisions, like a shirt design or a date.',
  },
  {
    id: 'approval',
    name: 'Pick any number',
    explain:
      'Each person ticks every choice they are fine with. The choice with the most ticks wins.',
    goodFor: 'Finding what most people can live with.',
  },
  {
    id: 'rcv',
    name: 'Ranked choice',
    explain:
      'Each person ranks the choices. The last-place choice is dropped and its votes move to those voters’ next pick, until one choice has a majority.',
    goodFor: 'Elections with three or more candidates.',
  },
  {
    id: 'supermajority',
    name: 'Motion',
    explain: 'A yes-or-no question. It passes only if Yes reaches a set share of the votes.',
    goodFor: 'Bylaw changes, budgets and other formal decisions.',
  },
]

const THRESHOLDS = [
  { value: '0.5', name: 'Half', detail: '50% or more' },
  { value: '0.667', name: 'Two-thirds', detail: '66.7% or more' },
  { value: '0.75', name: 'Three-quarters', detail: '75% or more' },
]

const STEPS = ['Question', 'How people vote', 'Choices', 'Rules', 'Review'] as const

const CARD = 'flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left cursor-pointer'
const CARD_ON = 'border-brand bg-brand/5'
const CARD_OFF = 'border-border hover:bg-accent'
const HELP = 'text-[13px] text-muted-foreground'

type Choice = { key: number; value: string }

function RadioCard({
  name,
  checked,
  onChange,
  children,
}: {
  name: string
  checked: boolean
  onChange: () => void
  children: ReactNode
}) {
  return (
    <label className={`${CARD} ${checked ? CARD_ON : CARD_OFF}`}>
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-1 accent-[var(--brand)]"
      />
      <span className="min-w-0">{children}</span>
    </label>
  )
}

export function CreatePollWizard({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [step, setStep] = useState(0)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [method, setMethod] = useState<Method>('plurality')
  const [threshold, setThreshold] = useState('0.667')
  const [choices, setChoices] = useState<Choice[]>([
    { key: 0, value: '' },
    { key: 1, value: '' },
  ])
  const [nextKey, setNextKey] = useState(2)
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public')
  const [quorum, setQuorum] = useState('')
  const [allowAbstain, setAllowAbstain] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const isMotion = method === 'supermajority'
  const filled = choices.map((c) => c.value.trim()).filter(Boolean)
  const quorumNumber = quorum.trim() === '' ? null : Number(quorum)
  const quorumValid = quorumNumber === null || (Number.isInteger(quorumNumber) && quorumNumber > 0)
  const thresholdInfo = THRESHOLDS.find((t) => t.value === threshold) ?? THRESHOLDS[1]
  const methodInfo = METHODS.find((m) => m.id === method) ?? METHODS[0]

  const stepValid = [
    title.trim().length > 0,
    true,
    isMotion ? filled.length === 2 && choices.length === 2 : filled.length >= 2,
    quorumValid,
    true,
  ][step]

  function chooseMethod(next: Method) {
    const untouched = filled.length === 0
    const wasYesNo = isMotion && filled.join('|') === 'Yes|No'
    if (next === 'supermajority' && (untouched || choices.length !== 2)) {
      setChoices([
        { key: nextKey, value: 'Yes' },
        { key: nextKey + 1, value: 'No' },
      ])
      setNextKey(nextKey + 2)
    } else if (next !== 'supermajority' && wasYesNo) {
      setChoices([
        { key: nextKey, value: '' },
        { key: nextKey + 1, value: '' },
      ])
      setNextKey(nextKey + 2)
    }
    setMethod(next)
  }

  function save() {
    setError(null)
    startTransition(async () => {
      const result = await createPoll({
        title: title.trim(),
        description: description.trim() || undefined,
        voting_method: method,
        vote_privacy: privacy,
        quorum: quorumNumber ?? undefined,
        allow_abstain: allowAbstain,
        method_settings: isMotion ? { threshold: Number.parseFloat(threshold) } : {},
        options: filled.map((label) => ({ label })),
      })
      if (result.success) onCreated()
      else setError('The poll was not created. Try again.')
    })
  }

  const last = step === STEPS.length - 1

  return (
    <FormDialog
      wide
      title="New poll"
      description={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`}
      onClose={onClose}
      footer={
        <>
          {step > 0 && (
            <button
              type="button"
              className={`${PILL} ${PILL_QUIET} mr-auto`}
              onClick={() => setStep(step - 1)}
            >
              Back
            </button>
          )}
          <button type="button" className={`${PILL} ${PILL_QUIET}`} onClick={onClose}>
            Cancel
          </button>
          {last ? (
            <button
              type="button"
              className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
              disabled={isPending}
              onClick={save}
            >
              {isPending ? 'Saving…' : 'Save draft'}
            </button>
          ) : (
            <button
              type="button"
              className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
              disabled={!stepValid}
              onClick={() => setStep(step + 1)}
            >
              Next
            </button>
          )}
        </>
      }
    >
      <div className="flex gap-1.5" aria-hidden="true">
        {STEPS.map((name, i) => (
          <span
            key={name}
            className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-muted'}`}
          />
        ))}
      </div>

      {step === 0 && (
        <>
          <label className="block">
            <span className={FIELD_LABEL}>What are you asking?</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={FIELD_INPUT}
              placeholder="e.g. Where should we hold spring formal?"
            />
          </label>
          <label className="block">
            <span className={FIELD_LABEL}>Details (optional)</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={FIELD_INPUT}
              rows={3}
              placeholder="Anything voters should know before they decide."
            />
          </label>
        </>
      )}

      {step === 1 && (
        <>
          <div className="space-y-2">
            {METHODS.map((m) => (
              <RadioCard
                key={m.id}
                name="method"
                checked={method === m.id}
                onChange={() => chooseMethod(m.id)}
              >
                <span className="block text-sm font-semibold text-foreground">{m.name}</span>
                <span className={`block ${HELP}`}>{m.explain}</span>
                <span className={`block ${HELP} mt-0.5`}>
                  <span className="font-semibold">Good for:</span> {m.goodFor}
                </span>
              </RadioCard>
            ))}
          </div>
          {isMotion && (
            <div>
              <span className={FIELD_LABEL}>How much Yes does it need to pass?</span>
              <div className="grid grid-cols-3 gap-2">
                {THRESHOLDS.map((t) => (
                  <RadioCard
                    key={t.value}
                    name="threshold"
                    checked={threshold === t.value}
                    onChange={() => setThreshold(t.value)}
                  >
                    <span className="block text-sm font-semibold text-foreground">{t.name}</span>
                    <span className={`block ${HELP}`}>{t.detail}</span>
                  </RadioCard>
                ))}
              </div>
              <p className={`${HELP} mt-2`}>
                The share is counted among people who vote Yes or No. Abstentions are left out.
              </p>
            </div>
          )}
        </>
      )}

      {step === 2 && (
        <div>
          <span className={FIELD_LABEL}>
            {isMotion ? 'The two choices' : 'Choices (at least two)'}
          </span>
          <p className={`${HELP} mb-2.5`}>
            {isMotion
              ? `The first choice is the one that has to reach ${thresholdInfo.name.toLowerCase()} (${thresholdInfo.detail}) for the motion to pass. You can reword them, but keep the first as the Yes side.`
              : method === 'rcv'
                ? 'Voters will put these in order. Three or more works best.'
                : 'Voters will see them in this order.'}
          </p>
          <div className="space-y-2">
            {choices.map((choice, i) => (
              <div key={choice.key} className="flex items-center gap-2">
                <input
                  aria-label={`Choice ${i + 1}`}
                  value={choice.value}
                  onChange={(e) =>
                    setChoices(
                      choices.map((c) =>
                        c.key === choice.key ? { ...c, value: e.target.value } : c
                      )
                    )
                  }
                  className={FIELD_INPUT}
                  placeholder={`Choice ${i + 1}`}
                />
                {!isMotion && choices.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove choice ${i + 1}`}
                    onClick={() => setChoices(choices.filter((c) => c.key !== choice.key))}
                    className="rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-destructive"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {!isMotion && (
            <button
              type="button"
              onClick={() => {
                setChoices([...choices, { key: nextKey, value: '' }])
                setNextKey(nextKey + 1)
              }}
              className="mt-2 text-[13px] font-semibold text-brand hover:underline"
            >
              + Add a choice
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <>
          <div>
            <span className={FIELD_LABEL}>Who can see how each person voted?</span>
            <div className="space-y-2">
              <RadioCard
                name="privacy"
                checked={privacy === 'public'}
                onChange={() => setPrivacy('public')}
              >
                <span className="block text-sm font-semibold text-foreground">Open vote</span>
                <span className={`block ${HELP}`}>
                  Once voting closes, each person’s vote is on record for members of the group.
                </span>
              </RadioCard>
              <RadioCard
                name="privacy"
                checked={privacy === 'private'}
                onChange={() => setPrivacy('private')}
              >
                <span className="block text-sm font-semibold text-foreground">Secret ballot</span>
                <span className={`block ${HELP}`}>
                  Members never see how anyone else voted. Officers who run the poll still have the
                  record.
                </span>
              </RadioCard>
            </div>
          </div>

          <label className="block">
            <span className={FIELD_LABEL}>Quorum (optional)</span>
            <input
              type="number"
              min={1}
              value={quorum}
              onChange={(e) => setQuorum(e.target.value)}
              className={`${FIELD_INPUT} max-w-[180px]`}
              placeholder="No minimum"
            />
            <span className={`block ${HELP} mt-1.5`}>
              The fewest ballots needed for the vote to count. If fewer people vote, there is no
              result. Abstentions count toward it.
            </span>
            {!quorumValid && (
              <span role="alert" className="block text-[13px] text-destructive mt-1">
                Enter a whole number above zero, or leave it blank.
              </span>
            )}
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={allowAbstain}
              onChange={() => setAllowAbstain(!allowAbstain)}
              className="mt-1 accent-[var(--brand)]"
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">
                Let people abstain
              </span>
              <span className={`block ${HELP}`}>
                An abstention shows the person took part without backing any choice.
              </span>
            </span>
          </label>
        </>
      )}

      {step === 4 && (
        <>
          <dl className="rounded-xl border border-border divide-y divide-border text-sm">
            {(
              [
                ['Question', title.trim()],
                ...(description.trim() ? [['Details', description.trim()]] : []),
                [
                  'How people vote',
                  isMotion
                    ? `Motion · passes with ${thresholdInfo.name.toLowerCase()} (${thresholdInfo.detail})`
                    : methodInfo.name,
                ],
                ['Choices', filled.join(' · ')],
                ['Ballots', privacy === 'private' ? 'Secret ballot' : 'Open vote'],
                ['Quorum', quorumNumber === null ? 'No minimum' : `${quorumNumber} ballots`],
                ['Abstaining', allowAbstain ? 'Allowed' : 'Not allowed'],
              ] as [string, string][]
            ).map(([label, value]) => (
              <div key={label} className="flex gap-4 px-4 py-2.5">
                <dt className="w-32 shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 font-medium text-foreground break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <p className={HELP}>
            This saves a draft. Nobody can vote yet: next you add the members who can vote, then
            open voting. A draft cannot be edited, so check it now.
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </>
      )}
    </FormDialog>
  )
}
