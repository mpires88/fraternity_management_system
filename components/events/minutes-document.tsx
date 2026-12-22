import type { EventWithCategory } from '@/dal/events'
import { formatInZone, zoneShortLabel } from '@/lib/utils/dates'
import { type MeetingMinutes, quorum, sectionHasContent, timedNames } from '@/lib/utils/minutes'
import {
  approvalTag,
  approvedHereLine,
  type MinutesRef,
  notPublishedLine,
} from '@/lib/utils/minutes-approval'
import { type MeetingMotions, motionRecorded, motionSentence } from '@/lib/utils/motions'

/**
 * The minutes of one meeting as a document for print and PDF (Phase 21.7).
 * Headed with the organization's public name; marked on every page until
 * approved. Closed sessions are named but their notes are left out: a
 * document travels further than the app does. Only what the body released
 * is printed. Plain markup with its own colours, so it prints the same in
 * light and dark mode.
 */
export function MinutesDocument({
  event,
  minutes,
  motions,
  notPublished,
  orgName,
  tz,
  quorumShare,
}: {
  event: EventWithCategory
  minutes: MeetingMinutes
  motions: MeetingMotions | null
  notPublished: MinutesRef[]
  /** the organization's public (legal) name */
  orgName: string
  tz: string
  quorumShare: number
}) {
  const time = (iso: string) => formatInZone(iso, tz, { hour: 'numeric', minute: '2-digit' })
  const date = (iso: string) => formatInZone(iso, tz, { month: 'long', day: 'numeric' })
  const fullDate = (iso: string) =>
    formatInZone(iso, tz, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const sections = minutes.sections ?? []
  const a = minutes.attendance ?? { members: 0, present: [], excused: [] }
  const q = quorum(a.present.length, a.members, quorumShare)
  const late = minutes.arrivals?.late ?? []
  const left = minutes.arrivals?.left ?? []
  const approved = approvalTag(minutes.approval)
  const approvedHere = minutes.approval?.approved_here ?? []
  const corrections = minutes.approval?.corrections ?? []
  const held = minutes.called_to_order_at ?? event.starts_at

  return (
    <article className="minutes-doc">
      {!approved.approved && (
        <div className="minutes-watermark" aria-hidden="true">
          Not yet approved
        </div>
      )}
      <header>
        <p className="org">{orgName}</p>
        <h1>Minutes of the {event.title}</h1>
        <p className="when">
          {fullDate(held)}
          {event.location ? ` · ${event.location}` : ''}
        </p>
        <p className={approved.approved ? 'status' : 'status pending'}>
          {approved.approved && minutes.approval?.approved_at
            ? `${approved.label} ${
                minutes.approval.approved_at_event
                  ? `at the meeting of ${date(minutes.approval.approved_at_event.starts_at)}`
                  : `on ${date(minutes.approval.approved_at)}`
              }`
            : 'Not yet approved. These minutes may still be corrected at the next meeting.'}
        </p>
      </header>

      {sections.map((s, index) => {
        const lines = s.items.filter(
          (i) => i.outcome?.trim() || motionRecorded(motions?.motions[i.id])
        )
        const closed = s.is_closed
        return (
          <section key={s.id}>
            <h2>
              {index + 1}. {s.title}
              {closed && <span className="closed"> (closed session)</span>}
            </h2>
            {s.kind === 'roll_call' && (
              <>
                <p>
                  {minutes.called_to_order_at &&
                    `The meeting was called to order at ${time(minutes.called_to_order_at)} ${zoneShortLabel(tz, new Date(minutes.called_to_order_at))}. `}
                  {a.present.length} of {a.members} members were present, {a.excused.length} excused
                  and {Math.max(0, a.members - a.present.length - a.excused.length)} absent.{' '}
                  {q.met ? 'A quorum was present' : 'A quorum was not present'} ({q.needed} needed).
                </p>
                {a.present.length > 0 && (
                  <p>
                    <strong>Present:</strong> {a.present.join(', ')}.
                  </p>
                )}
                {a.excused.length > 0 && (
                  <p>
                    <strong>Excused:</strong> {a.excused.join(', ')}.
                  </p>
                )}
                {late.length > 0 && (
                  <p>
                    <strong>Arrived late:</strong> {timedNames(late, time)}.
                  </p>
                )}
                {left.length > 0 && (
                  <p>
                    <strong>Left before adjournment:</strong> {timedNames(left, time)}.
                  </p>
                )}
              </>
            )}
            {closed ? (
              <>
                <p className="quiet">
                  The meeting went into closed session. Its notes are kept apart from this document.
                </p>
                {s.released_note?.trim() && (
                  <p className="pre">
                    <strong>Released.</strong> {s.released_note}
                  </p>
                )}
              </>
            ) : (
              <>
                {lines.map((i) => {
                  const motion = motions?.motions[i.id]
                  return (
                    <p key={i.id} className="pre">
                      <strong>{i.title}.</strong>{' '}
                      {motionRecorded(motion) && (
                        <>
                          {motion.wording?.trim() && <>&ldquo;{motion.wording.trim()}&rdquo; </>}
                          {motionSentence(motion)}{' '}
                        </>
                      )}
                      {i.outcome}
                    </p>
                  )
                })}
                {s.kind === 'approval' &&
                  approvedHere.map((m) => (
                    <p key={m.event_id} className="pre">
                      {approvedHereLine(m, date)}
                    </p>
                  ))}
                {s.kind === 'approval' &&
                  notPublished.map((m) => (
                    <p key={m.event_id}>{notPublishedLine(m, date, true)}</p>
                  ))}
                {s.notes?.trim() && <p className="pre">{s.notes}</p>}
                {s.kind !== 'roll_call' &&
                  !(s.kind === 'approval' && approvedHere.length + notPublished.length > 0) &&
                  !sectionHasContent(s) &&
                  lines.length === 0 && <p className="quiet">Nothing recorded.</p>}
              </>
            )}
          </section>
        )
      })}

      {minutes.adjourned_at && (
        <p className="adjourned">The meeting was adjourned at {time(minutes.adjourned_at)}.</p>
      )}

      {corrections.length > 0 && (
        <section>
          <h2>Corrections</h2>
          {corrections.map((c) => (
            <p key={c.id} className="pre">
              {c.body}{' '}
              <span className="quiet">
                ({c.at_approval ? 'corrected at approval' : 'corrected after approval'},{' '}
                {date(c.created_at)}
                {c.by_name ? `, recorded by ${c.by_name}` : ''})
              </span>
            </p>
          ))}
        </section>
      )}

      {minutes.published_by_name && (
        <footer>
          <p>Respectfully submitted,</p>
          <p className="signature">{minutes.published_by_name}</p>
          {minutes.minutes_by && <p className="quiet">{minutes.minutes_by}</p>}
        </footer>
      )}
    </article>
  )
}

/** The page rules and type for the document, on screen and on paper. */
export const MINUTES_DOCUMENT_CSS = `
@page { size: letter; margin: 0.9in 1in 1in;
  @bottom-center { content: "Page " counter(page) " of " counter(pages); font: 9pt Georgia, 'Times New Roman', serif; color: #666; } }
html, body { background: #e9e9e6 !important; }
.minutes-sheet { background: #fff; color: #111; max-width: 8.5in; margin: 24px auto; padding: 0.9in 1in; box-shadow: 0 1px 8px rgba(0,0,0,.12); position: relative; overflow: hidden; }
.minutes-doc { font: 11pt/1.5 Georgia, 'Times New Roman', serif; color: #111; }
.minutes-doc header { text-align: center; border-bottom: 1.5px solid #111; padding-bottom: 14pt; margin-bottom: 18pt; }
.minutes-doc .org { font-size: 10pt; letter-spacing: .14em; text-transform: uppercase; margin: 0 0 6pt; }
.minutes-doc h1 { font-size: 19pt; font-weight: 700; margin: 0 0 4pt; line-height: 1.2; }
.minutes-doc .when { margin: 0; color: #333; }
.minutes-doc .status { margin: 8pt 0 0; font-size: 10pt; font-style: italic; color: #333; }
.minutes-doc .status.pending { font-style: normal; font-weight: 700; color: #8a4b00; }
.minutes-doc section { margin: 0 0 14pt; }
.minutes-doc h2 { font-size: 12pt; font-weight: 700; margin: 0 0 4pt; break-after: avoid; }
.minutes-doc h2 .closed { font-weight: 400; font-style: italic; }
.minutes-doc p { margin: 0 0 5pt; orphans: 2; widows: 2; }
.minutes-doc .pre { white-space: pre-line; }
.minutes-doc .quiet { color: #555; font-style: italic; }
.minutes-doc .adjourned { border-top: .75px solid #999; padding-top: 10pt; margin: 16pt 0 14pt; }
.minutes-doc footer { margin-top: 28pt; break-inside: avoid; }
.minutes-doc footer p { margin: 0; }
.minutes-doc .signature { margin-top: 22pt; font-weight: 700; }
.minutes-watermark { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 0;
  font: 700 46pt Georgia, serif; text-transform: uppercase; letter-spacing: .06em; color: rgba(138, 75, 0, .09); transform: rotate(-32deg); white-space: nowrap; }
.minutes-toolbar { max-width: 8.5in; margin: 20px auto 0; display: flex; justify-content: space-between; align-items: center; gap: 12px; font: 14px system-ui, sans-serif; color: #333; }
.minutes-toolbar a { color: #333; }
.minutes-toolbar button { font: 600 14px system-ui, sans-serif; background: #3a47a8; color: #fff; border: 0; border-radius: 999px; padding: 10px 18px; cursor: pointer; }
@media print {
  html, body { background: #fff !important; }
  .minutes-toolbar { display: none !important; }
  .minutes-sheet { margin: 0; padding: 0; box-shadow: none; max-width: none; overflow: visible; }
}
`
