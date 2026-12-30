# Subscriptions and billing — plan

A plan. Steps 1 to 3 of section 13 are built; charging is not. Written from the owner's discussion
of 2026-12-26; items marked **(owner)** are decisions, the rest are
proposals to confirm before building. Build order still belongs to
`docs/PLAN.md`; this document is what a future phase would be cut from.

## 1. What it is for

Chapter Portal earns money in two ways:

1. **A subscription per group**, paid by the group to Chapter Portal.
2. **A 0.75% fee on money members pay to their chapter** through the
   site (dues, rent), once that is built. **(owner)**

These are two separate flows with different payers. They share a
payment provider and nothing else.

## 2. Who pays for what

- **The chapter is the core subscription.** One per chapter (the primary
  group), on a tier, priced per member per month with a minimum.
  **(owner)**
- **Every other group is an add-on at a flat price** (refined in
  section 2a: by plan, with a limit on people): housing
  corporation, alumni chapter, advisory board, or whatever the national
  has. Each add-on has its own subscription and its own billing contact,
  so it can be billed separately from the chapter. **(owner)**
- **Alumni are not counted.** A per-member plan counts people with a
  current membership who are not alumni and not expelled. Whether "away"
  members count is open (the same open question as the semester report).

## 2a. Add-on pricing: by what the group does, with a limit on people

Decided 2026-12-26. Built as Phase 28.4 (`docs/PLAN.md`), with the limit
behind a platform switch that starts off. The admin is prompted where
the role is given (Phase 28.5) and can also approve under Settings,
Subscription. Extras are sold in blocks of 10 at placeholder prices.

- **The price follows what the group can do and see, not its name.
  (owner)** "An oversight group is more than an advisory group." Two
  add-on plans to start, a third later, each an ordinary plan a platform admin can
  edit, and each kind of group (section 5) points at one:

  | Plan | For | What it gets |
  |---|---|---|
  | Advisory | Advisory boards | Its own events, documents, polls and minutes; a limited view of the chapter |
  | Oversight | Housing corporations | All of that, plus housing, issues, budget, and a view of the chapter's finances and members |
  | Alumni | Alumni chapters | Not offered yet: see "Alumni chapters" below |

- **Each plan includes a number of people; more cost extra. (owner)**
- **Who counts: people who can sign in and act. (owner)** That means
  holding an office or an admin role in the group. Everyone else on
  the group's list is free, however long the list.
- **Extra people are sold in blocks** (say 15 included, then a fixed
  amount per further 10), so a bill does not move with every person.
  A suggestion, not yet confirmed by the owner.
- **Going over the limit needs the group admin's yes. (owner)** When an
  admin gives someone a role that would pass the limit, they are told
  the extra cost and must approve it before the role is given. The
  cost appears on the next bill. Nothing is charged in the moment.
- **An extra added mid-period is charged for the part of the period
  that is left, not the whole of it. (owner, 2026-12-26)** Worked out
  by the day: an extra block approved 10 days into a 30-day month
  costs 20/30 of its monthly price. That part-charge goes on the next
  bill, which also carries the full price from then on. The prompt the
  admin approves shows both figures. On a yearly plan the same rule
  applies over the days left in the year.
- **Dropping back under the limit mid-period gives no money back for
  the period under way; the lower price starts with the next period.
  (owner, 2026-12-26)**
- Consequences to build with it: only a group admin (or platform admin)
  can make the approval; the approval is recorded (who, when, what
  price).
- **Alumni chapters: no plan of their own until donations exist.
  (owner, 2026-12-26)** "We'll have to think through what an alumni
  account would be for without a donation section."
  - Today an alumni chapter could use events, meetings and minutes,
    polls, documents, officers and history: the same as an advisory
    board, and of use mainly to its officers.
  - What would draw ordinary alumni is all parked: donations and
    campaigns, the alumni directory, announcements (`docs/FUTURE.md`).
  - So for now an alumni chapter goes on the Advisory plan and only
    its officers count toward the limit.
  - The alumni list stays free. Alumni keeping their contact details
    current is what donations will run on later.
  - Create the Alumni plan when donations are built; its price can then
    follow what it earns (a flat fee plus the 0.75% on gifts).

## 3. Tiers

- A tier is **a name, a price and a list of features**.
- **Platform admins create, rename, reprice and retire tiers over time**
  as features are added or feature sets change. **(owner)**
- Features are picked from the app's feature list. A new feature belongs
  to no tier until a platform admin adds it.
- **A group keeps the terms it was given.** Editing a tier affects new
  subscriptions and renewals; an existing subscriber changes only when a
  platform admin moves it. Each subscription therefore stores its own
  copy of the price and features.
- A tier is retired, never deleted, so history keeps its name.

Each tier stores: price per member per month, minimum monthly charge,
flat monthly price (add-on tiers), and how many months a year paid up
front costs.

Starting tiers (prices are placeholders):

| Tier | For | Price per month | Adds |
|---|---|---|---|
| Essentials | Chapter | $1.50 per member | Roster, events, polls, documents, to-do list, install and notifications |
| Operations | Chapter | $3.00 per member | Requirements, attendance, minutes, standing, awards, recruitment, house issues |
| Complete | Chapter | **$5.00 per member (owner, 2026-12-29)**: $50 a member for a year paid up front | Budget, reimbursements, dues billing when built |
| Oversight | Housing corporation or similar | **$100 flat (owner, 2026-12-29)**: $1,000 for a year paid up front | See section 2a |
| Advisory | Advisory board or similar | $25 flat (placeholder) | See section 2a |
| House issues | A chapter or any other group | $30 flat, 10 people, $10 per further 10 (placeholders) | Members and issues only |

A minimum of about 25 members' worth applies to chapter tiers.

## 4. Monthly or yearly

**Both are offered. (owner)** Monthly is the default; yearly is paid up
front at a discount (for example ten months' price for twelve).

- Monthly follows the member count, which moves with recruitment, and is
  easy to start and easy to reprice.
- Yearly brings cash in sooner and has one chance a year to fail instead
  of twelve.
- The member count is recorded on each billing date, so every bill can
  be explained later.

**No summer pause. Billing runs all twelve months. (owner, 2026-12-29)**
Three rules keep it that way:

- There is no pause. The only way to stop paying is to cancel, and a
  cancelled group is locked at the end of the period it paid for
  (section 8).
- **A group that comes back within a year pays for the months it
  skipped. (owner)** Not built: it belongs with charging.
- **A group's admins may bring back two people in any 90 days. (owner,
  2026-12-29; replaces "alumni are permanent", decided earlier the same
  day.)** This stops a chapter shrinking its member count for the
  summer, while a mistake can be put right without a platform admin.
  Built as Phase 28.10. A "return" is a person going from not billed to
  billed: from alumni or expelled to another standing, an ended
  membership opened again, or a person with an earlier record in the
  group added afresh. A platform admin is not limited and not counted.
  Each return is recorded (who, when, by whom).

## 5. Kinds of add-on group

Add-on groups are **not a fixed list**. Each national has its own list
of the kinds of group that can sit beside a chapter. **(owner)**

Each kind says:

- its **name** in that national's words;
- its **relationship to the chapter** (oversees, advises, supports,
  affiliated);
- **what it can see of the chapter**: nothing to start, then areas
  turned on one by one;
- **which features** it starts with;
- its **starting offices**;
- its **add-on price**.

Adding a group to a chapter becomes "pick a kind". Sigma Nu's list
starts with housing corporation, alumni advisory board and alumni
chapter.

The code is already close: a group's type is free text, and
provisioning already takes any type and any relationship. First step of
the build is to check every feature that assumes a fixed counterpart
(housing oversight, issue escalation).

A chapter stays special in one way only: it is the primary group and
carries the per-member subscription.

## 6. Who can do what

| | Platform admin | The group's own admins | Members | Admins of a related group |
|---|---|---|---|---|
| Create and edit tiers and kinds | Yes | No | No | No |
| Add an add-on group | Yes | No (for now) | No | No |
| Put a group on a tier, change status or dates | Yes | No | No | No |
| See the group's subscription and payment history | Yes | Yes | No | No |
| Edit billing contact and payment method | Yes | Yes | No | No |

- **Platform admins set up add-on groups to begin with. (owner)** A
  group's admins asking for one from their settings is a later step.
- A chapter's admins do not see the housing corporation's subscription,
  and the reverse.

## 7. Screens

**Group settings → Subscription** (the group's admins):

- current tier, what it includes, where it stands, next bill and amount;
- billing contact (name and email);
- payment method on file, shown only as card type and last four digits;
- payment history with receipts.

**Platform admin → Subscriptions**:

- every group with its tier, status and renewal date;
- the tiers list and editor;
- the kinds list per national;
- "Add a group" for an existing chapter;
- lapse settings (section 8).

Until charging begins these are **stubbed (owner)**: every group shows
as complimentary, payment history is empty, and a note says billing is
not active.

## 8. When a payment lapses

A lapse **reduces what the group can do until an admin fixes billing**,
for the chapter and for each add-on group alike. **(owner)** Proposed
stages:

| Stage | What happens |
|---|---|
| Payment fails | Admins see a banner and are notified. Nothing else changes. |
| After a grace period (about 14 days) | The group is read-only: everything visible, nothing added or changed. |
| After a longer period (about 45 days) | Locked: members see a "subscription lapsed" page; admins reach only the Subscription section. |
| Paid | Everything returns at once. |

- **An overdue payment keeps the 14 and 45 days; it does not wait for
  the end of the billing period. (owner, 2026-12-26)**
- **A cancelled subscription locks the group at the end of the period
  it paid for. (owner)** Until then it works as usual and its admins
  see the date. With no period on record it locks at once.
- Each group lapses on its own. A housing corporation falling behind
  does not lock the chapter.
- Data is never deleted because of a lapse.
- The periods are platform settings.
- **The whole mechanism sits behind a platform switch, off by default**,
  like email and phone notifications.
- **Emergency house issues can still be reported while locked.**

**Read-only first, then locked. (owner)**

## 9. Card details and security

The owner's concern: stored card information for groups must be
protected. **The plan is to never store card numbers at all.**

- **The payment provider stores the card.** Card details are typed into
  the provider's own form and go straight to the provider. Chapter
  Portal's servers and database never see or hold a card number, expiry
  date or security code.
- **Chapter Portal stores only a reference** to the customer and payment
  method at the provider, plus card type and last four digits for
  display. A stolen copy of the database contains nothing that can be
  charged.
- This keeps Chapter Portal in the lightest category of the card
  industry's security rules. Storing card numbers ourselves, even
  encrypted, would bring the heaviest category: audits, key handling and
  breach liability. Our own encryption is therefore not the right tool
  here.
- **Groups' cards are kept on file** (at the provider) because they are
  charged every month or year.
- **Members' cards are not kept. (owner)** Members pay a few times a
  year, so each payment is a one-off on the provider's page and nothing
  is saved. A member could be offered "remember this card" later; not
  planned.
- The same applies to bank account details.
- What Chapter Portal does protect itself: the references above
  (readable only by the group's admins and platform admins), the
  provider's secret keys (server only, never in the browser or the
  repository), and the signed messages the provider sends back.

## 10. Members paying their chapter

Not built; recorded here because it shares the provider.

- Each chapter connects its own account with the provider. Money goes
  from the member straight to the chapter. Chapter Portal never holds
  chapter money.
- Chapter Portal's 0.75% is split off each payment automatically. The
  chapter absorbs the provider's fee and ours. **(owner)**
- **Refunds are the chapter's responsibility. (owner)** The chapter's
  treasurer issues a refund from the chapter's own account; the money
  comes back out of the chapter's balance, not Chapter Portal's.
- Disputed payments are likewise between the chapter and the provider.

- **Chapter Portal keeps its 0.75% when a chapter refunds a member.
  (owner)** The fee paid for the payment being processed, which
  happened. The provider generally keeps its own fee on a refund too; to
  be confirmed. The refund screen must tell the treasurer this before
  they confirm.

## 11. Payment provider

Stripe is recommended over Square (same card price, built for platforms
that take a cut, hosted signup for each chapter, good support for repeat
bills). Not yet confirmed by the owner. To check before building:

- the bank transfer rate;
- whether a chapter that is an unincorporated association can hold an
  account;
- refund and dispute behaviour for the platform's fee.

## 12. Outside vendors

Organisations such as FCI serve many chapters across nationals and are
not part of any chapter's organisation. They are **not add-on groups and
not subscribers**. The first need is narrow: FCI's repair contact is
notified when a house needs a repair. See `docs/FUTURE.md`.

## 12a. Also to settle before charging

Raised 2026-12-26; none decided.

- **The card outlives the officer.** A treasurer's personal card stops
  working when they graduate. Prefer the chapter's bank account or its
  own card, allow more than one billing contact, and remind admins to
  check billing at each officer handover.
- **Bank payment for groups**, not only cards: cheaper for the group and
  it does not expire.
- **Failed payments.** How many retries, over how long, and who is told,
  before the lapse stages in section 8 begin.
- **Changes mid-period.** Moving tier, or a jump in members after
  recruitment: charge the difference at once, or from the next bill.
- **Price changes.** How much notice an existing subscriber gets, in
  writing in the terms.
- **Refunds of the subscription itself** (as distinct from a chapter
  refunding a member): the policy when a group cancels mid-year after
  paying yearly.
- **Cancelling.** How long data is kept, and a way for the group to
  take a copy of its records.
- **Sales tax.** Some states tax software subscriptions, and many
  chapters and housing corporations are tax-exempt. Needs an
  accountant; the provider can calculate and collect it.
- **Receipts and invoices** a treasurer can hand to an auditor or the
  national, with the group's legal name.
- **Who may commit the group to paying.** Any admin, or only named
  people such as the treasurer or the adviser.
- **A record of every billing change**: who changed the tier, contact
  or payment method, and when.
- **Terms of service, a privacy policy and a business entity** before
  the first charge.
- **A national paying for its chapters**: one bill covering many
  groups.

## 13. Suggested build order

1. **Tiers and one subscription per group** — records, platform admin
   screens, the Subscription section in group settings. Stubbed.
2. **Kinds of add-on group per national**, and "Add a group" picking a
   kind.
3. **Lapse stages** behind the off switch.
4. **Charging groups** through the provider: payment method on file,
   bills, receipts, failed-payment handling.
5. **Turning features on and off by tier.**
6. **Members paying their chapter**, with the 0.75% fee.

Steps 1 to 3 need no provider and charge nothing. Steps 1 to 3 are built on
the branch `claude/group-subscriptions-build` (Phases 28.1 to 28.3 in
`docs/PLAN.md`). The lapse stages are enforced in the app, not the
database. Starting offices per kind were left out of step 2.

## 14. Open questions

1. Do "away" members count toward a per-member bill?
2. Can a chapter pause over the summer?
3. (Settled: read-only first, then locked.)
4. (Settled: Chapter Portal keeps its 0.75% on a refund.)
5. Can a chapter pay for its add-on groups, or always the group's own
   contact?
6. Stripe confirmed as the provider?
7. Final tier names and prices; add-on price per plan, people
   included, and the price of a block of extra people.
8. (Settled: an office or admin role counts; see section 2a.)
9. (Deferred until donations are built: the Alumni plan.)
10. (Settled: see section 2a. No money back mid-period; the lower
    price starts with the next period.)

## Flexible plans and the House issues product (Phase 28.6, 2026-12-29)

Decided by the owner:

- There is a product for house issue reporting only, at a flat price per
  house a month.
- The chapter can buy it, and so can another group such as a housing
  corporation. Each buys its own; one subscription never covers two groups.
  Sending an issue up to the housing corporation therefore needs the housing
  corporation to have a plan that includes issues.
- It covers 10 people, with more sold 10 at a time.
- Who counts toward that number is a setting on each plan: only people who
  hold an office or an admin role, or every current member as well (alumni
  are never counted).
- Products stay flexible: a platform admin sets, for every plan, who can buy
  it (chapters, other groups, either), how it is priced (per member with an
  optional minimum, or flat), the people included, the size and price of
  each extra lot, who counts, and the features.

The numbers on the seeded "House issues" plan ($30, 10 people, $10 per extra
10) are placeholders.

Hiding features a plan does not include was built next (Phase 28.7): behind
a platform switch, Features by plan, off to start. It hides screens and
keeps the group's own on and off choices.
