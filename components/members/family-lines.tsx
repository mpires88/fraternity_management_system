import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { MemberAvatar } from '@/components/shared/member-avatar'
import type { FamilyLines, LineageNode, LineagePerson, LineStart } from '@/lib/utils/family-lines'
import { membersText, Panel, TAG } from './member-styles'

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

const START_LABEL: Record<LineStart, string> = {
  founder: 'Founder',
  missing_big: 'No big brother on record',
  big_off_roster: 'Big brother is not on this roster',
  loop: 'Big brothers point at each other',
}

const shownName = (p: LinePerson) => p.nickname?.trim() || p.full_name
const hoverText = (p: LinePerson) =>
  [p.full_name, p.grad_year ? `Class of ${p.grad_year}` : null].filter(Boolean).join(' · ')

function HoverLabel({ person, className }: { person: LinePerson; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1 text-xs text-popover-foreground shadow-md group-hover/person:block group-focus-visible/person:block ${className}`}
    >
      {hoverText(person)}
    </span>
  )
}

/** One person on the tree: photo above the nickname. */
function TreePerson({ person, base, note }: { person: LinePerson; base: string; note?: string }) {
  return (
    <Link
      href={`${base}/members/${person.id}`}
      aria-label={hoverText(person)}
      className="group/person relative flex w-24 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-center hover:bg-accent transition-colors"
    >
      <MemberAvatar src={person.profile_photo} fullName={person.full_name} size="md" />
      <span className="block w-full truncate text-sm font-medium leading-tight text-foreground">
        {shownName(person)}
      </span>
      {note && (
        <span className="block text-[11px] leading-tight text-muted-foreground">{note}</span>
      )}
      <HoverLabel person={person} className="left-1/2 top-full mt-1 -translate-x-1/2" />
    </Link>
  )
}

/** One person in a list: photo beside the name. */
function ListPerson({ person, base, note }: { person: LinePerson; base: string; note?: string }) {
  return (
    <Link
      href={`${base}/members/${person.id}`}
      aria-label={hoverText(person)}
      className="group/person relative inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-accent transition-colors"
    >
      <MemberAvatar src={person.profile_photo} fullName={person.full_name} size="sm" />
      <span className="min-w-0">
        <span className="block text-sm font-medium leading-tight text-foreground">
          {shownName(person)}
        </span>
        <span className="block text-xs leading-tight text-muted-foreground">
          {[person.detail, note].filter(Boolean).join(' · ')}
        </span>
      </span>
      <HoverLabel person={person} className="left-10 top-full mt-1" />
    </Link>
  )
}

function Branch({
  node,
  base,
  note,
}: {
  node: LineageNode<LinePerson>
  base: string
  note?: string
}) {
  return (
    <li>
      <TreePerson person={node.person} base={base} note={note} />
      {node.littles.length > 0 && (
        <ul>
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
      <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
        <p className="font-semibold text-foreground">No family lines yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          A line starts when a member has a big brother on his profile.
        </p>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      {data.lines.map((line, i) => (
        <details
          key={line.person.id}
          open={i === 0}
          className="group/line rounded-2xl border border-border bg-card"
        >
          {/* A line has no name of its own yet; it is labelled by who starts it. */}
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-5 py-3.5 hover:bg-accent/50 [&::-webkit-details-marker]:hidden">
            <ChevronRight
              size={16}
              aria-hidden="true"
              className="text-muted-foreground transition-transform group-open/line:rotate-90"
            />
            <MemberAvatar
              src={line.person.profile_photo}
              fullName={line.person.full_name}
              size="sm"
            />
            <span className="font-semibold text-foreground">
              Starts with {shownName(line.person)}
            </span>
            <span className={`ml-auto ${TAG}`}>{membersText(line.size)}</span>
          </summary>
          <div className="ftree overflow-x-auto border-t border-border px-5 py-5">
            <ul>
              <Branch
                node={line}
                base={base}
                note={line.start === 'founder' || showGaps ? START_LABEL[line.start] : undefined}
              />
            </ul>
          </div>
        </details>
      ))}

      {showGaps && gaps.length > 0 && (
        <Panel title="Not in a family line" aside={<span className={TAG}>{gaps.length}</span>}>
          <p className="mb-3 text-sm text-muted-foreground">
            A candidate gets a nickname and a big brother when he becomes a brother. Every brother
            has a big brother unless he is a founder. Open a profile to set one.
          </p>
          <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {gaps.map((u) => (
              <li key={u.person.id}>
                <ListPerson
                  person={u.person}
                  base={base}
                  note={u.person.initiated ? undefined : 'Not a brother yet'}
                />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
