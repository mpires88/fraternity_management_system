import { Mail } from 'lucide-react'
import Link from 'next/link'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { getLabel, POSITION_TYPE_LABELS } from '@/lib/constants/labels'
import { addDays, formatDay } from '@/lib/utils/dates'
import type { OfficerSection } from '@/lib/utils/officers'
import { TAG } from './member-styles'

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
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
        <p className="font-semibold text-foreground">No positions set up yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Once an admin adds positions in Settings, the people who hold them show here.
        </p>
      </div>
    )
  }

  // A lone "Other" heading says nothing — the group has not typed its positions
  const showHeadings = sections.length > 1 || sections[0].type !== 'other'

  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.type}>
          {showHeadings && (
            <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">
              {getLabel(POSITION_TYPE_LABELS, section.type)}
            </h2>
          )}
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {section.rows.map(({ position, holders }) => {
              // An outgoing officer still helping does not fill the position
              const open = !holders.some((h) => !h.outgoing_until)
              return (
                <li
                  key={position.id}
                  className={`rounded-2xl border p-4 ${
                    open && holders.length === 0
                      ? 'border-dashed border-border bg-transparent'
                      : 'border-border bg-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-xs font-semibold text-muted-foreground">
                      {position.title}
                    </h3>
                    {open && <span className={TAG}>Open</span>}
                  </div>
                  {holders.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">
                      Nobody holds this position right now.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {holders.map((h) => (
                        <li key={h.person_id} className="flex items-center gap-3 min-w-0">
                          <MemberAvatar src={h.profile_photo} fullName={h.full_name} size="lg" />
                          <div className="min-w-0 flex-1">
                            {memberBase ? (
                              <Link
                                href={`${memberBase}/${h.person_id}`}
                                className="block truncate text-[15px] font-semibold text-foreground hover:text-brand transition-colors"
                              >
                                {h.full_name}
                              </Link>
                            ) : (
                              <p className="truncate text-[15px] font-semibold text-foreground">
                                {h.full_name}
                              </p>
                            )}
                            {h.email && (
                              <a
                                href={`mailto:${h.email}`}
                                className="flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
                              >
                                <Mail size={12} className="shrink-0" aria-hidden="true" />
                                <span className="truncate">{h.email}</span>
                              </a>
                            )}
                            {h.is_acting && !h.outgoing_until && (
                              <span className={`${TAG} mt-1.5 inline-block`}>Acting</span>
                            )}
                            {h.outgoing_until && (
                              <span className={`${TAG} mt-1.5 inline-block`}>
                                Outgoing · helping until {formatDay(addDays(h.outgoing_until, -1))}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
