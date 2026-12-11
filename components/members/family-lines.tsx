import Link from 'next/link'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { FamilyLines, LineageNode, LineagePerson, LineStart } from '@/lib/utils/family-lines'

export type LinePerson = LineagePerson & {
  full_name: string
  /** Given when a candidate becomes a brother; the tree shows it first */
  nickname: string | null
  profile_photo: string | null
  /** e.g. "Brother" */
  detail: string
  grad_year: number | null
  /** False until he becomes a brother (no big brother or nickname expected yet) */
  initiated: boolean
}

const START_LABEL: Record<LineStart, string | null> = {
  founder: 'Founder',
  missing_big: 'No big brother on record',
  big_off_roster: 'Big brother is not on this roster',
  loop: 'Big brothers point at each other',
}

function PersonLink({ person, base, note }: { person: LinePerson; base: string; note?: string }) {
  const hover = [person.full_name, person.grad_year ? `Class of ${person.grad_year}` : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <Link
      href={`${base}/members/${person.id}`}
      aria-label={hover}
      className="group/person relative inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-accent transition-colors"
    >
      <MemberAvatar src={person.profile_photo} fullName={person.full_name} size="sm" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground leading-tight">
          {person.nickname?.trim() || person.full_name}
        </span>
        <span className="block text-xs text-muted-foreground leading-tight">
          {[person.detail, note].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-10 top-full z-10 mt-1 hidden whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1 text-xs text-popover-foreground shadow-md group-hover/person:block group-focus-visible/person:block"
      >
        {hover}
      </span>
    </Link>
  )
}

function Branch({ node, base }: { node: LineageNode<LinePerson>; base: string }) {
  return (
    <li className="pt-1.5">
      <PersonLink person={node.person} base={base} />
      {node.littles.length > 0 && (
        <ul className="ml-4 border-l border-border pl-4">
          {node.littles.map((l) => (
            <Branch key={l.person.id} node={l} base={base} />
          ))}
        </ul>
      )}
    </li>
  )
}

export function FamilyLinesView({
  data,
  base,
  showGaps,
}: {
  data: FamilyLines<LinePerson>
  base: string
  /** Officers see who has no big brother on record */
  showGaps: boolean
}) {
  const gaps = data.unlinked.filter((u) => u.start !== 'founder')
  if (data.lines.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No big brothers have been recorded yet. Set one on a member&apos;s profile to start a family
        line.
      </p>
    )
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        {data.lines.map((line) => (
          <Card key={line.person.id}>
            <CardHeader>
              <CardTitle className="flex items-baseline justify-between gap-3">
                <span>{line.person.nickname?.trim() || line.person.full_name} line</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {line.size} members
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul>
                <li>
                  <PersonLink
                    person={line.person}
                    base={base}
                    note={
                      line.start === 'founder' || showGaps
                        ? (START_LABEL[line.start] ?? undefined)
                        : undefined
                    }
                  />
                  <ul className="ml-4 border-l border-border pl-4">
                    {line.littles.map((l) => (
                      <Branch key={l.person.id} node={l} base={base} />
                    ))}
                  </ul>
                </li>
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      {showGaps && gaps.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Not in a family line ({gaps.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              A candidate gets a nickname and a big brother when he becomes a brother. Every brother
              has a big brother unless he is a founder. Open a profile to set one.
            </p>
            <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {gaps.map((u) => (
                <li key={u.person.id}>
                  <PersonLink
                    person={u.person}
                    base={base}
                    note={u.person.initiated ? undefined : 'Not a brother yet'}
                  />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
