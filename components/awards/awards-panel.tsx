import { Award as AwardIcon } from 'lucide-react'
import { Panel, TAG } from '@/components/members/member-styles'
import { type Award, sortPersonAwards } from '@/lib/utils/awards'

/** One person's awards on their profile. Hidden when there are none. */
export function AwardsPanel({ awards }: { awards: Award[] }) {
  if (awards.length === 0) return null
  return (
    <Panel title="Awards">
      <ul className="space-y-3.5">
        {sortPersonAwards(awards).map((a) => (
          <li key={a.id} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
            >
              <AwardIcon size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 break-words text-sm font-medium text-foreground">
                {a.name}
                {a.source === 'national' && <span className={TAG}>National</span>}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">{a.year}</p>
              {a.note && <p className="mt-0.5 text-[13px] text-muted-foreground">{a.note}</p>}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
