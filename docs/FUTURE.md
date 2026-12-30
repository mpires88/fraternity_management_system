# Future projects

A list of ideas, not a plan and not a build order. `docs/PLAN.md` is the
active plan and wins where they differ; `docs/SPEC.md` is the long-term
vision. Nothing here is to be built until it is moved into PLAN.md or
asked for.

Started 2026-12-23. Grouped by what the ideas have in common. The groups
run from easiest to hardest overall, and so do the ideas inside each
group.

**Size** is a rough guess, not an estimate from the code:

- **Small** — a few screens on tables that mostly exist; days.
- **Medium** — new tables, rules and screens; a week or two.
- **Large** — a new area of the product, or one that depends on an
  outside service (email, payments, app stores).

Ideas marked *(SPEC)* are parked in SPEC.md; a few may be partly built
already.

## 1. Sign-in and invites

Built in Phase 25 (see PLAN.md): changing the password while signed in,
the list of signed-in devices, signing old devices out after a recovery,
invites by email and the note for a declined request (both behind the
platform email switches). One idea is left:

- **Join link for alumni groups.** *Small.* Matching only looks at one
  group's roster. Waiting until an alumni group uses the link (user:
  "wait").

## 2. Member records and recognition

Mostly new lists attached to a person; little risk to what exists.

- **Campus leadership positions.** *Built (Phase 26.1): the "On campus"
  card on the profile; what follows is the original note.* *Small.* Track the positions members
  hold outside the chapter, such as club president or class secretary:
  the organization, the title and the terms held. Open questions:
  whether members enter their own or an officer does, whether an entry
  needs confirming, and where it shows (profile, semester report,
  national).
- **Awards.** *Built (Phase 26.2): Members → Awards; what follows is the
  original note.* *Small.* Track awards given by the chapter or by national:
  the award, who gave it, who received it (a member or the chapter
  itself) and the year. Open questions: who records them, whether each
  chapter keeps its own list of award names, and where they show
  (profile, chapter history, semester report).
- **Officer transition notes.** *Built (Phase 26.3): Officers →
  Transition notes.* *Small.* A handover document each
  officer leaves for their successor.
- **Member standing page.** *Built (Phase 26.4): My profile → My
  standing.* *Medium.* A member's own history of
  requirements, excuses and review decisions across semesters.
- **Chapter history.** *Built (Phase 26.6) without composites: Officers →
  Past officers.* *Medium.* Composites, family trees by line, past
  officers.
- **Semester report.** *Built (Phase 26.5): Officers → Semester
  report.* *Medium.* One page per term with attendance,
  requirements, budget and service hours, for national or the housing
  corporation. Gets better as the lists above exist.
- **Scholarship tracking.** *Excluded for now (owner, 2026-12-24).*
  *Medium.* GPA requirements and study hours. The work is mostly in the
  privacy rules: grades are the most sensitive data the site would hold.
  Until then a chapter can use a requirement run by the scholarship
  chair ("Meet the 3.0 minimum"), which records met or not met and
  never the number.
- **Alumni directory and outreach.** *Medium.* Searchable alumni; settle
  the phone-number privacy decision first (chapter members do not see
  alumni phone numbers for now).

## 3. Communication and staying informed

- **Feedback replies and screenshots.** *Small to medium.* Both were
  left out of the first version; screenshots need private storage.
- **Announcements.** *On hold (owner, 2026-12-25): risk of abuse, and of
  so much being posted that things get overlooked.* *(SPEC)* *Medium.* Posts to a group or an audience,
  with read tracking.
- **Unified task list.** *Built (Phase 27.1): Home → To do.* *(SPEC)*
  *Medium.* One "what do I owe" view
  across requirements, chores, reimbursements and votes.
- **Two-way calendar.** *Large.* Only if the one-way subscription link
  proves too limited; needs Google and Apple sign-in.
- **Phone app or home-screen install.** *Home-screen install built
  (Phase 27.2) and push notifications behind a switch (27.3). A store
  app is not planned.* *Large.* Push notifications
  instead of in-app only. A home-screen install is the cheaper first
  step.

## 4. House and events

- **Shift sign-up for service events.** *(SPEC)* *Small to medium.*
- **Event cleanup plans.** *(SPEC)* *Small to medium.* Who cleans up
  after an event, and sign-off.
- **Chores.** *(SPEC)* *Medium.* **Being built: Phase 29 in
  `docs/PLAN.md`, branch `claude/chores`.** Rules were designed on
  2026-12-12; mockups in `docs/mockups/chores/`.
- **Risk management forms.** *Medium.* Event registration, guest lists
  and incident reports.
- **Summer housing applications.** *Large.* In the summer the house
  rents its spots to college students living in the area. A public
  application form for people who are not members, and a way to process
  each one: review, accept or decline, assign a room, and track the
  agreement and payment. Open questions: who runs it (chapter or housing
  corporation), whether summer residents get a login, deposits and rent
  collection, and how it ties to the existing housing and room pages.
  Without rent collection this is medium.

- **Outside repair contacts.** *Small to medium.* An outside
  organisation (for this chapter, FCI) has a person who handles
  emergency repairs, so they should be told when a house issue needs a
  repair. Each chapter lists its outside contacts and which urgencies
  reach them; the notice goes by email with the issue's details. Open
  questions: whether the contact only receives notices or can also
  update the issue, and whether a vendor serving many chapters should
  later get its own sign-in with access each chapter grants area by
  area. Not an add-on group and not a subscriber
  (`docs/SUBSCRIPTIONS.md` §12).

## 5. Governance and administration

- **Audit log for admins.** *Medium.* Who changed what in settings,
  roles and statuses.
- **Graduation workflow.** *(SPEC)* *Medium.* Moving a class to alumni
  at the end of a term.
- **Elections and governance.** *(SPEC)* *Large.* Nominations, ballots,
  results, and the semester rollover of officers. Elections are usually
  voted on during a meeting, so this should tie to the meeting agenda
  and its votes.
- **National-level screens.** *(SPEC)* *Large.* Letting national set or
  lock chapter settings.

## 6. Money

The hardest group: everything past the first two items needs a payment
provider, and with it refunds, receipts, failed payments and
bookkeeping. Choosing the provider once would serve all of them.

- **Budget ratification and overspend escalation.** *(SPEC)* *Medium.*
  The approval workflow around the existing budget pages. No money
  moves.
- **Financial contracts.** *(SPEC)* *Medium.* Member housing and dues
  agreements. No money moves if it only records what is owed.
- **Dues and payments.** *Large.* Billing members each term, tracking
  who has paid, payment plans.
- **Alumni donations and fundraising campaigns.** *Large.* Take
  donations from alumni, and set up campaigns that raise money for a
  named project (a goal, a deadline, progress toward it). Open
  questions: who receives the money (chapter, housing corporation or a
  foundation), which payment provider, tax receipts, and whether donors
  are shown.
- **Pricing tiers and monetization.** *Large.* **Planned in
  `docs/SUBSCRIPTIONS.md` (2026-12-26); not built.** A way for Chapter Portal
  itself to earn money: plans a chapter subscribes to, with features
  switched on or off by plan, billing, and a platform admin view of who
  is on what. Other possible sources: a small fee on money that moves
  through the site (dues, donations, summer rent), or national paying
  for all of its chapters. Open questions: who pays (chapter, housing
  corporation or national), pricing per chapter or per member, what
  stays free, trial periods, which payment provider, and what happens to
  a chapter's data when a plan lapses.
