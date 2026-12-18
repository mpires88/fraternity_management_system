import Link from 'next/link'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { Card, CardContent } from '@/components/ui/card'
import { getLabel, POSITION_TYPE_LABELS } from '@/lib/constants/labels'
import { addDays, formatDay } from '@/lib/utils/dates'
import type { OfficerSection } from '@/lib/utils/officers'

/**
 * A group's officers by position (PLAN 18.5). `memberBase` links each name to
 * the member's profile; leave it out where the viewer cannot open profiles
 * (an overseer's read-only view, 18.4).
 */
export function OfficerList({
  sections,
  memberBase,
}: {
  sections: OfficerSection[]
  memberBase?: string
}) {
  if (sections.length === 0) {
    return <p className="text-sm text-muted-foreground">No positions have been set up yet.</p>
  }

  // A lone "Other" heading says nothing — the group has not typed its positions
  const showHeadings = sections.length > 1 || sections[0].type !== 'other'

  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <section key={section.type}>
          {showHeadings && (
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              {getLabel(POSITION_TYPE_LABELS, section.type)}
            </h2>
          )}
          <Card>
            <CardContent className="py-1">
              <ul className="divide-y divide-border">
                {section.rows.map(({ position, holders }) => (
                  <li
                    key={position.id}
                    className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-start sm:gap-6"
                  >
                    <p className="text-sm font-medium text-foreground sm:w-56 sm:shrink-0 sm:pt-1">
                      {position.title}
                    </p>
                    {!holders.some((h) => !h.outgoing_until) && holders.length > 0 && (
                      <p className="text-sm text-muted-foreground sm:pt-1">Vacant</p>
                    )}
                    {holders.length === 0 ? (
                      <p className="text-sm text-muted-foreground sm:pt-1">Vacant</p>
                    ) : (
                      <ul className="min-w-0 flex-1 space-y-2">
                        {holders.map((h) => (
                          <li key={h.person_id} className="flex items-center gap-2.5 min-w-0">
                            <MemberAvatar src={h.profile_photo} fullName={h.full_name} size="sm" />
                            <span className="min-w-0">
                              <span className="flex items-center gap-2 text-sm text-foreground">
                                {memberBase ? (
                                  <Link
                                    href={`${memberBase}/${h.person_id}`}
                                    className="truncate hover:underline"
                                  >
                                    {h.full_name}
                                  </Link>
                                ) : (
                                  <span className="truncate">{h.full_name}</span>
                                )}
                                {h.is_acting && !h.outgoing_until && (
                                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
                                    Acting
                                  </span>
                                )}
                                {h.outgoing_until && (
                                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
                                    Outgoing · helping until{' '}
                                    {formatDay(addDays(h.outgoing_until, -1))}
                                  </span>
                                )}
                              </span>
                              {h.email && (
                                <a
                                  href={`mailto:${h.email}`}
                                  className="block truncate text-xs text-muted-foreground hover:text-foreground"
                                >
                                  {h.email}
                                </a>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      ))}
    </div>
  )
}
