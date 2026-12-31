/**
 * House chores (Phase 29.1). Pure helpers: what a turn looks like right
 * now, the wording, and the tally arithmetic. Money is integer cents and
 * points are integer tenths, so half a point is 5.
 */

export const CONSEQUENCES = ['none', 'fines', 'points'] as const
export type Consequence = (typeof CONSEQUENCES)[number]
export const SWAP_MODES = ['off', 'ask', 'free'] as const
export type SwapMode = (typeof SWAP_MODES)[number]

export type ChoreSettings = {
  consequence: Consequence
  open_missed: boolean
  claim_minutes: number
  swap_mode: SwapMode
  /** days the trash is collected, 0 = Sunday … 6 = Saturday */
  pickup_days: number[]
}

export const DEFAULT_CHORE_SETTINGS: ChoreSettings = {
  consequence: 'none',
  open_missed: false,
  claim_minutes: 60,
  swap_mode: 'off',
  pickup_days: [],
}

export type Amounts = {
  penalty_cents: number
  reward_cents: number
  penalty_tenths: number
  reward_tenths: number
}

export type Chore = Amounts & {
  id: string
  name: string
  checklist: string[]
  requires_photo: boolean
  needs_check: boolean
  is_active: boolean
} & ChoreSchedule

/** When a chore repeats and who it goes round. All empty: given out by hand. */
export type ChoreSchedule = {
  repeat_days: number[]
  /** falls on the day before each of the house's trash pickup days */
  follows_pickup: boolean
  /** "21:00", chapter time */
  due_time: string
  /** with a window: when it opens */
  window_start: string | null
  /** closes for good this many hours after it is due; null for the usual rule */
  close_hours: number | null
  people_per_turn: number
  /** false: everyone on the list, every time */
  rotate: boolean
  rotation: string[]
}

export const NO_SCHEDULE: ChoreSchedule = {
  repeat_days: [],
  follows_pickup: false,
  due_time: '21:00',
  window_start: null,
  close_hours: null,
  people_per_turn: 1,
  rotate: true,
  rotation: [],
}

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** The days a chore falls on: its own, or the day before each pickup day. */
export function choreDays(
  schedule: Pick<ChoreSchedule, 'repeat_days' | 'follows_pickup'>,
  pickupDays: number[]
): number[] {
  const days = schedule.follows_pickup ? pickupDays.map((d) => (d + 6) % 7) : schedule.repeat_days
  return [...new Set(days)].sort((a, b) => a - b)
}

/** "9:00 PM" from "21:00" or "21:00:00". */
export function timeText(time: string): string {
  const [h, m] = time.split(':').map(Number)
  if (h === 0 && m === 0) return 'midnight'
  if (h === 12 && m === 0) return 'noon'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** "Mon, Thu", "Every day", "Mon to Fri". */
export function daysText(days: number[]): string {
  const d = [...new Set(days)].sort((a, b) => a - b)
  if (d.length === 7) return 'Every day'
  if (d.length >= 3 && d.every((x, i) => i === 0 || x === d[i - 1] + 1))
    return `${DAY_SHORT[d[0]]} to ${DAY_SHORT[d[d.length - 1]]}`
  return d.map((x) => DAY_SHORT[x]).join(', ')
}

/**
 * One line saying when a chore repeats and who does it, or null when it is
 * given out by hand.
 */
export function scheduleLine(schedule: ChoreSchedule, pickupDays: number[]): string | null {
  if (!schedule.follows_pickup && schedule.repeat_days.length === 0) return null
  const days = choreDays(schedule, pickupDays)
  const when =
    days.length === 0
      ? 'No pickup days set yet'
      : `${daysText(days)}${schedule.follows_pickup ? ' (night before pickup)' : ''}`
  const time = schedule.window_start
    ? `${timeText(schedule.window_start)} to ${timeText(schedule.due_time)}`
    : `by ${timeText(schedule.due_time)}`
  const n = schedule.rotation.length
  const who = !schedule.rotate
    ? `the same ${n === 1 ? 'person' : `${n} people`} each time`
    : `${schedule.people_per_turn === 1 ? '1 person' : `${schedule.people_per_turn} people`} in turn from ${n}`
  return `${when} · ${time} · ${who}`
}

/** Starting points for a new chore. The house manager can change everything. */
export type ChorePreset = {
  key: string
  label: string
  name: string
  checklist: string[]
  schedule?: Partial<ChoreSchedule>
  needs_check?: boolean
}

export const CHORE_PRESETS: ChorePreset[] = [
  { key: 'blank', label: 'Blank', name: '', checklist: [] },
  {
    key: 'trash',
    label: 'Trash and recycling',
    name: 'Trash and recycling',
    checklist: [
      'Kitchen, bathroom and common room bins emptied',
      'New bags in every bin',
      'Bins at the curb',
    ],
    // the night before pickup, 6 pm to midnight, closing for good at 7 am
    schedule: { follows_pickup: true, window_start: '18:00', due_time: '00:00', close_hours: 7 },
    needs_check: false,
  },
  {
    key: 'kitchen',
    label: 'Kitchen',
    name: 'Kitchen cleanup',
    checklist: [
      'Counters and stove wiped down',
      'Dishes put away, sink empty',
      'Floor swept',
      'Trash and recycling taken out',
    ],
  },
  {
    key: 'bathroom',
    label: 'Bathroom',
    name: 'Bathroom',
    checklist: [
      'Toilets, sinks and showers cleaned',
      'Mirrors wiped',
      'Floor mopped',
      'Bin emptied',
    ],
  },
  {
    key: 'common',
    label: 'Common room',
    name: 'Common room',
    checklist: ['Cups, plates and rubbish cleared', 'Surfaces wiped', 'Floor vacuumed or swept'],
  },
  {
    key: 'snow',
    label: 'Snow and ice',
    name: 'Snow and ice',
    checklist: ['Front steps and walk shovelled', 'Salt put down', 'Fire exits clear'],
  },
]

export type TurnStatus = 'todo' | 'waiting' | 'done' | 'sent_back' | 'missed'

export type ChoreTurn = Amounts & {
  id: string
  chore_id: string
  chore_name: string
  checklist: string[]
  slot_id: string
  person_id: string
  person_name: string
  /** the others sharing this turn */
  partners: string[]
  term_id: string | null
  opens_at: string | null
  due_at: string
  closes_at: string
  requires_photo: boolean
  needs_check: boolean
  status: TurnStatus
  done_at: string | null
  done_note: string | null
  checked_by_name: string | null
  checked_at: string | null
  sent_back_by_name: string | null
  sent_back_reason: string | null
  fix_by: string | null
  missed_at: string | null
  /** true when a house manager marked the miss, false when the app did */
  missed_by_hand: boolean
  excused_at: string | null
  excuse_reason: string | null
  /** the photo taken when it was marked done, for a chore that requires one */
  photo_path: string | null
  /** whoever has taken, or finished, this missed chore; house managers only */
  pickup: TurnPickup | null
}

/** A missed chore taken by someone in the group. */
export type TurnPickup = {
  id: string
  person_id: string
  person_name: string
  status: 'claimed' | 'waiting' | 'done'
  expires_at: string
  done_at: string | null
  done_note: string | null
  photo_path: string | null
}

/** What a missed chore on offer looks like to the person reading. */
export type GrabState = 'open' | 'mine' | 'taken' | 'barred' | 'waiting' | 'done'

export type Grab = {
  turn_id: string
  pickup_id: string | null
  chore_name: string
  checklist: string[]
  missed_at: string | null
  closes_at: string
  needs_check: boolean
  requires_photo: boolean
  reward_cents: number
  reward_tenths: number
  /** when the current claim runs out */
  expires_at: string | null
  state: GrabState
}

export const CLAIM_MINUTE_CHOICES = [30, 60, 120, 180] as const

/** "1 hour", "30 minutes", "2 hours". */
export function claimTimeText(minutes: number): string {
  if (minutes % 60 !== 0) return `${minutes} minutes`
  return minutes === 60 ? '1 hour' : `${minutes / 60} hours`
}

/** What picking the chore up earns, in the house's unit: "$5", "0.5 point", or null. */
export function rewardLine(
  amounts: Pick<Amounts, 'reward_cents' | 'reward_tenths'>,
  consequence: Consequence
): string | null {
  if (consequence === 'fines' && amounts.reward_cents > 0)
    return formatDollars(amounts.reward_cents)
  if (consequence === 'points' && amounts.reward_tenths > 0)
    return formatPoints(amounts.reward_tenths)
  return null
}

/**
 * Where a missed turn stands with the group, for the house manager's list.
 * null when the house does not open missed chores and nobody holds it.
 */
export type OfferView = 'open' | 'taken' | 'waiting' | 'picked_up' | 'closed'

export function offerView(
  turn: Pick<ChoreTurn, 'status' | 'closes_at' | 'pickup'>,
  settings: Pick<ChoreSettings, 'open_missed'>,
  now: Date = new Date()
): OfferView | null {
  if (turn.status !== 'missed') return null
  const t = now.getTime()
  const k = turn.pickup
  if (k?.status === 'done') return 'picked_up'
  if (k?.status === 'waiting') return 'waiting'
  if (k?.status === 'claimed' && t < new Date(k.expires_at).getTime()) return 'taken'
  if (!settings.open_missed) return null
  return t < new Date(turn.closes_at).getTime() ? 'open' : 'closed'
}

export type TallyRow = {
  person_id: string
  full_name: string
  done: number
  missed: number
  excused: number
  picked_up: number
  cents: number
  tenths: number
}

/**
 * What to show for a turn. The stored status says what has happened; this
 * adds what the clock says: not open yet, or past its deadline.
 */
export type TurnView =
  | 'locked'
  | 'todo'
  | 'overdue'
  | 'waiting'
  | 'sent_back'
  | 'done'
  | 'missed'
  | 'excused'

export function turnView(
  turn: Pick<ChoreTurn, 'status' | 'opens_at' | 'due_at' | 'excused_at'>,
  now: Date = new Date()
): TurnView {
  if (turn.status === 'missed') return turn.excused_at ? 'excused' : 'missed'
  if (turn.status !== 'todo') return turn.status
  const t = now.getTime()
  if (turn.opens_at && t < new Date(turn.opens_at).getTime()) return 'locked'
  if (t >= new Date(turn.due_at).getTime()) return 'overdue'
  return 'todo'
}

export const VIEW_LABEL: Record<TurnView, string> = {
  locked: 'Not open yet',
  todo: 'To do',
  overdue: 'Overdue',
  waiting: 'Waiting for a check',
  sent_back: 'Sent back',
  done: 'Done',
  missed: 'Missed',
  excused: 'Excused',
}

/** Colour family for the status pill. */
export function viewTone(view: TurnView): 'neutral' | 'good' | 'warn' | 'bad' {
  if (view === 'done') return 'good'
  if (view === 'missed') return 'bad'
  if (view === 'overdue' || view === 'sent_back' || view === 'waiting') return 'warn'
  return 'neutral'
}

/** True while the person whose turn it is may mark it done. */
export function canMarkDone(
  turn: Pick<ChoreTurn, 'status' | 'opens_at' | 'due_at' | 'excused_at'>,
  now: Date = new Date()
): boolean {
  const view = turnView(turn, now)
  return view === 'todo' || view === 'overdue' || view === 'sent_back'
}

/** True while the person may take back "done". */
export function canUndo(
  turn: Pick<ChoreTurn, 'status' | 'checked_at' | 'closes_at'>,
  now: Date = new Date()
): boolean {
  if (turn.status === 'waiting') return true
  return (
    turn.status === 'done' && !turn.checked_at && now.getTime() < new Date(turn.closes_at).getTime()
  )
}

// ── Money and points ─────────────────────────────────────────────────────

export function formatDollars(cents: number): string {
  const abs = Math.abs(cents)
  const text = abs % 100 === 0 ? `$${abs / 100}` : `$${(abs / 100).toFixed(2)}`
  return cents < 0 ? `−${text}` : text
}

/** Tenths as points: 10 → "1 point", 5 → "0.5 point", 25 → "2.5 points". */
export function formatPoints(tenths: number): string {
  const abs = Math.abs(tenths)
  const number = abs % 10 === 0 ? String(abs / 10) : (abs / 10).toFixed(1)
  const text = `${number} ${abs <= 10 ? 'point' : 'points'}`
  return tenths < 0 ? `−${text}` : text
}

/** "A $10 fine", "You lose 1 point", or null when the house uses neither or the chore has none. */
export function missLine(amounts: Amounts, consequence: Consequence): string | null {
  if (consequence === 'fines' && amounts.penalty_cents > 0)
    return `A ${formatDollars(amounts.penalty_cents)} fine`
  if (consequence === 'points' && amounts.penalty_tenths > 0)
    return `You lose ${formatPoints(amounts.penalty_tenths)}`
  return null
}

/** A person's running total in the house's unit: "−$20", "−1.5 points", "Even". */
export function tallyLine(
  row: Pick<TallyRow, 'cents' | 'tenths'>,
  consequence: Consequence
): string | null {
  if (consequence === 'none') return null
  const value = consequence === 'fines' ? row.cents : row.tenths
  if (value === 0) return 'Even'
  const text =
    consequence === 'fines' ? formatDollars(Math.abs(value)) : formatPoints(Math.abs(value))
  return `${value < 0 ? '−' : '+'}${text}`
}

/** Where the total goes when the term ends. */
export function tallyFootnote(consequence: Consequence): string | null {
  if (consequence === 'fines') return 'Added up over the term and put on your bill at the end.'
  if (consequence === 'points')
    return 'Added up over the term and applied to your room lottery points at the end.'
  return null
}

/** "10" or "10.50" dollars → cents; null when it is not an amount. */
export function dollarsToCents(text: string): number | null {
  const t = text.trim().replace(/^\$/, '')
  if (t === '') return 0
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(t)) return null
  return Math.round(Number(t) * 100)
}

/** "1" or "0.5" points → tenths; null when it is not a number to one decimal. */
export function pointsToTenths(text: string): number | null {
  const t = text.trim()
  if (t === '') return 0
  if (!/^\d{1,3}(\.\d)?$/.test(t)) return null
  return Math.round(Number(t) * 10)
}

/** The reward must be smaller than the penalty, or missing a chore would pay. */
export function rewardAllowed(penalty: number, reward: number): boolean {
  return reward === 0 || reward < penalty
}

/** Checklist lines from a text box: one per line, blanks dropped. */
export function checklistFromText(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 12)
}

/** Turns to check first, then by deadline. For the house manager's list. */
export function sortForManager(turns: ChoreTurn[], now: Date = new Date()): ChoreTurn[] {
  const rank = (t: ChoreTurn) => {
    const v = turnView(t, now)
    if (v === 'waiting' || t.pickup?.status === 'waiting') return 0
    return v === 'overdue' ? 1 : 2
  }
  return [...turns].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      a.due_at.localeCompare(b.due_at) ||
      a.person_name.localeCompare(b.person_name)
  )
}

/** The storage folder a turn's or a claim's photo goes in. */
export function photoFolder(groupId: string, kind: 'turn' | 'pickup', id: string): string {
  return `${groupId}/${kind}/${id}`
}

// ── Swaps ────────────────────────────────────────────────────────────────

/** A swap still waiting on someone. */
export type ChoreSwap = {
  id: string
  /** asked: waiting for the other brother. accepted: waiting for a house manager. */
  status: 'asked' | 'accepted'
  note: string | null
  chore_name: string
  from_turn_id: string
  to_turn_id: string
  from_name: string
  to_name: string
  from_due: string
  to_due: string
  /** from: I asked. to: I was asked. manager: it is waiting for my yes. */
  role: 'from' | 'to' | 'manager'
  can_decide: boolean
}

export type SwapOption = {
  turn_id: string
  full_name: string
  opens_at: string | null
  due_at: string
}

/** True while a turn can still be traded: untouched and not yet open. */
export function canSwap(
  turn: Pick<ChoreTurn, 'status' | 'opens_at' | 'due_at'>,
  settings: Pick<ChoreSettings, 'swap_mode'>,
  now: Date = new Date()
): boolean {
  return (
    settings.swap_mode !== 'off' &&
    turn.status === 'todo' &&
    now.getTime() < new Date(turn.opens_at ?? turn.due_at).getTime()
  )
}

/** What happens after the other brother says yes, in the house's words. */
export function swapRuleText(mode: SwapMode): string {
  if (mode === 'ask') return 'The other brother has to accept, then a house manager OKs it.'
  if (mode === 'free') return 'It switches as soon as he accepts.'
  return 'Swapping is turned off in this house.'
}
