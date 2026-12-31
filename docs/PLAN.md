# Implementation Plan — Chapter Requirements MVP

**Status:** Active plan as of 2026-07-06. This is the working plan; `docs/SPEC.md` is the
long-term product vision and is intentionally NOT the build order. Where they conflict,
this document wins.

## Progress

- **2026-12-30 — Phase 29.7: a house manager and their own chores —
  MIGRATION NOT YET IN PRODUCTION** (owner: "A house manager can not
  assign a chore to themselves"; chosen rule: cannot give to self,
  another manager can, and another manager checks it).
  - `20261230000001_chore_manager_own_turns.sql`: four triggers, so the
    rule holds whichever function makes the change. Refused for the
    signed-in person: giving themselves a turn by hand (alone or in a
    shared turn); adding themselves to a chore's rotation (someone
    another manager already added stays); checking off, sending back,
    marking missed, excusing or un-excusing their own turn; checking or
    turning down their own pick-up; deciding a swap they are part of.
    Not limited: marking their own turn done, swapping, picking up a
    missed chore. The timer and the schedule's filled-in turns pass.
  - Screens: on "The house" a manager's own turn or pick-up shows
    "Yours. Another house manager has to check it." in place of the
    buttons; their own name is greyed in "Give out a turn" and in a
    chore's list ("Everyone" leaves them out); a swap they are part of
    is not in "Swaps waiting on you".
  - Tests: new `zz_chores_zown.test.sql` (13); the schedule and swap
    tests set the rule aside where the test manager gives himself work.
  - Seen on screen (local, made-up data): the admin's own name greyed,
    gave the President a turn; the President marked it done and saw the
    "Yours" line with no buttons; his name greyed on a new chore's list
    and still ticked on the list another manager had put him on. The
    app server was then stopped by the machine (low memory), so the
    last step was run in the local database as each person: the
    President's check-off refused with the message, the admin's went
    through.
  - FOR THE OWNER: (1) a manager can still Remove their own not-yet-done
    turn; (2) in a group with one manager, nobody can check that
    manager's chores; (3) the 15-minute timer is still not scheduled:
    Vercel refuses the deploy on the Hobby plan, so it waits on the
    plan (or an outside scheduler) and `CRON_SECRET`.
  - Checks: `npm run check` 775 tests; offline suite 1625 passed, 0
    failed, both modes; types unchanged; build 0. Not pushed.

- **2026-12-30 — Phase 29 chore screens walked through signed in on the
  LOCAL database; no faults that needed a code change** (user "yes").
  Made-up people and data only. No code changed in this entry.
  - Seen working, setting up: New chore from the Kitchen preset; an
    empty form is refused; a reward above the fine is refused; Rules
    saved (a fine, open missed chores, free swapping, Thursday pickup).
  - Seen working, turns by hand: Give out a turn (a past deadline is
    refused; times are chapter time); a shared turn for two people.
  - Seen working, doing and checking: the member sees only their own
    chore with its checklist and rules; Mark done → Waiting for a
    check; Send back needs a reason and shows it to the member with the
    new time; Mark done again; Check off; the term tally counts it.
  - Seen working, swapping (free): "Swap this turn" lists the other
    holder of that chore; the other person's Accept switches the two
    turns; notices went to both and to the house managers.
  - Seen working, misses: Overdue filter; Mark missed (−$10 on the
    tally); Excuse with a reason (no penalty; "Take back" offered); a
    time window that ran out was recorded as missed by the app on the
    next page view, stamped with the time it ran out.
  - Seen working, up for grabs: the member saw the missed chores
    without whose they were; "I will do it" gave one hour; Mark done →
    the manager's Check off → "+$4.50" and "Picked up 1"; "Give it
    back" → "Not for you", no second try.
  - Seen working, schedule: the Trash and recycling preset followed the
    Thursday pickup (Wednesday 6 pm to midnight, closes 7 hours later),
    filled two weeks of turns rotating through the three people ticked;
    saving with nobody ticked is refused; a turn not yet open says so.
  - Seen working, timer: `run_chore_timer` run by hand in the local
    database returned the missed and up-for-grabs notices once, and
    nothing on the second run. Members cannot call it.
  - FOR THE OWNER, not changed:
    1. A house manager can check off their own chore (the President,
       an admin, marked his turn done and checked it off himself).
       Nothing in the 2026-12-12 rules covers it.
    2. "Mark missed" acts on one click with no confirmation. It can be
       excused afterwards but not undone.
    3. One person can hold several picked-up chores at once.
    4. Chores are not on Home or the to-do list (Phase 27.1).
    5. The wording says "he", "brother" and "Brothers" in the swap
       screens and Rules, not the group's own words.
  - Not checked: the camera and photo (the browser would ask for the
    camera), so no photo-required chore was finished; "ask" swapping
    with the house manager's yes or no; points in place of fines;
    "Not done" on a pick-up; a claim running out; Remove and Retire;
    `/api/cron/chores` and the reminders route themselves; the notices
    under the bell on screen; phone width.
  - Local database afterwards: two chores, eight turns, two pick-ups
    and one swap from this run, all made up.
  - Checks (unchanged code since the entry below): `npm run check` 775
    tests; offline suite 1612 passed, 0 failed, both modes. Not in
    production; not pushed.

- **2026-12-30 — Phase 29 branch pulled down; `main` merged in (Phases
  26, 27 and 28 with their walkthrough fixes); its seven migrations
  (`20261228000001`–`07`) applied to the LOCAL database only; types
  regenerated.** No renumbering needed: production ends at
  `20261227000009`. Two merge conflicts, both kept in full: this ledger,
  and `docs/DEV.md` (the "Timers" section from this branch and "Phone
  notifications" from `main`).
  - `lib/supabase/types.ts` had not been regenerated on this branch; it
    now matches the local database.
  - Public key: none of the 41 functions the seven migrations create or
    replace is executable by `anon`. The `chore-photos` bucket is
    private, 4 MB, JPEG only (confirmed locally).
  - Where it meets what `main` gained: chores sit under Housing, so a
    plan without Housing hides them (Phase 28.7). Chores are not on the
    to-do list (Phase 27.1). Both branches changed
    `/api/cron/reminders`; it merged without conflict and typechecks.
  - Checks: `npm run check` 775 tests; `npm run test:rls` 45; offline
    suite 1612 passed, 0 failed, both modes. Not in production. Not
    looked at signed in.

- **2026-12-29 — Phase 29.6: chore reminders and notices — MIGRATION
  NOT YET PUSHED.** Branch `claude/chores`. Last step of chores.
  - `20261228000007_chore_notices.sql`: four "told" time stamps on
    `chore_turns`; `settle_chore_turns` / `fill_chore_turns` split into
    internal cores plus the member-facing wrappers (same behaviour);
    `run_chore_timer(p_daily)` for the server only; `chore_swap_brief`.
  - The timer: `/api/cron/reminders` (daily, already scheduled) now
    also records misses and fills in turns for every group, so neither
    depends on someone opening the Chores page any more, and sends: a
    heads-up for a turn that opens or is due within a day; "open now"
    (or "due by" within three hours of a plain deadline); "you missed
    it" for misses the app recorded; and "up for grabs" to the other
    current members (never says whose it was; several at once roll into
    one notice). Each is sent once. `/api/cron/chores` does the same
    without the day-ahead heads-up and is NOT scheduled: see
    docs/DEV.md, Timers. With the daily run only, the last three can
    be up to a day late.
  - Notices sent at the moment (in the app; they ride whatever
    delivery notifications get later): a turn given by hand, checked
    off, sent back (with the reason), marked missed, miss excused,
    pick-up checked or not accepted -> the person; a chore or pick-up
    waiting for a check -> house managers and group admins; swap asked
    -> the other brother; his answer -> the asker (and, once he
    accepts, the house managers); the house manager's answer -> both.
    All link to the group's Chores page. Sent with the actor's own
    client: everyone told is in the same group.
  - NOT built: a manager's "Remind" button; notices for turns the
    schedule fills in (the day-ahead heads-up covers them); email.
  - Checks: offline RLS suite 1410/1410 (17 new); `npm run check`
    green. NOT checked: the notices themselves arriving (needs a
    signed-in run and the timer called against a real database).

- **2026-12-29 — Phase 29.5: swapping turns — MIGRATION NOT YET
  PUSHED.** Branch `claude/chores`.
  - `20261228000006_chore_swaps.sql`: table `chore_swaps`; functions
    `chore_swap_options`, `request_chore_swap`, `answer_chore_swap`,
    `cancel_chore_swap`, `decide_chore_swap`, `chore_swaps_open`, and
    internal `chore_swap_carry_out`, `void_stale_chore_swaps`,
    `chore_turn_swappable`.
  - Rules as built: house setting Swapping (ask / free / off, off by
    default). A swap trades two turns of the SAME chore. A turn can be
    traded while it is untouched and has not opened. "Ask": the other
    brother accepts first (owner's answer, 2026-12-28); only then does
    a house manager see it and say yes or no. "Free": it switches on
    his yes. Until then each turn stays with its person. The asker can
    take it back; one open swap per turn; a swap is dropped if either
    turn is started, comes due or changes hands first.
  - To offer a trade a brother is shown who has the other coming turns
    of that one chore, and when. That is the one place a brother sees
    another's turn.
  - Screens: "Swap this turn" on a turn, a Swaps list under Your
    chores (Accept / Decline / Take back), "Swaps waiting on you" for
    house managers, and the Swapping setting in Rules.
  - NOT built from the mockup: the house manager's own "Swap two
    turns" and "Excuse someone" from the rotation (a manager can remove
    a turn and give one out by hand).
  - Checks: offline RLS suite 1393/1393 (27 new); `npm run check`
    green; lists and buttons in a browser with sample data. NOT
    checked: the "Trade with" window's list (it loads from the
    database), anything signed in.

- **2026-12-29 — Phase 29.4: repeating chores, the rotation, presets
  and trash pickup days — MIGRATION NOT YET PUSHED.** Branch
  `claude/chores`.
  - `20261228000005_chore_schedule.sql`: schedule columns on `chores`
    (`repeat_days`, `follows_pickup`, `due_time`, `window_start`,
    `close_hours`, `people_per_turn`, `rotate`, `rotation`,
    `rotation_next`, `planned_through`); `chore_settings.pickup_days`;
    `chore_turns.planned_for`. `save_chore_settings` gains the pickup
    days (old version dropped). New `save_chore_schedule`,
    `fill_chore_turns`, internal `chore_replan`, `chore_zone`.
  - How it works: `fill_chore_turns` makes turns 14 days ahead in
    chapter time, taking the next N people on the chore's list each
    time (a counter, so nobody repeats before everyone has had it), or
    everyone on the list when the chore does not rotate. People who
    have left the group are passed over. It runs when anyone in the
    group opens the Chores page, like miss recording; it is safe to
    call any number of times. A window whose closing time is at or
    before its opening time runs past midnight.
  - Changing a schedule (or the pickup days, for chores that follow
    them) removes the app-made turns that are still ahead and
    untouched, puts those people back in the queue and fills in again.
    Turns given by hand, and any turn started, open or due, stay.
  - Screens: the chore form has "Start from" presets (Blank, Trash and
    recycling, Kitchen, Bathroom, Common room, Snow and ice: name,
    checklist, and for trash the pickup-following 6 pm to midnight
    window closing 7 hours later), How often, days, times, Closes for
    good, Who does it, and how many each time. Rules has Trash pickup
    days. The chore list shows each chore's schedule in a line.
  - NOT built from the mockup: "everyone living in the house" and "one
    floor" as lists that follow room assignments (the manager ticks
    names; Everyone ticks all current members); separate recycling
    days; a "who is up next" grid (the turn list shows the next two
    weeks); "twice a week / every day" shortcuts (pick the days).
  - Checks: offline RLS suite 1366/1366 (22 new); `npm run check`
    green; form run in a browser with sample data. NOT checked:
    anything signed in.

- **2026-12-29 — Phase 29.3: chore photos taken live in the app —
  MIGRATIONS NOT YET PUSHED.** Branch `claude/chores`.
  - `20261228000003_chore_photos.sql`: `photo_path` / `photo_taken_at`
    on `chore_turns` and `chore_pickups`; `mark_chore_done` and
    `mark_pickup_done` take a photo path (old two-argument versions
    dropped) and refuse a photo-required chore without a photo in that
    turn's or claim's own folder; undo lets go of the photo; a chore
    sent back needs a new one. `chore_photo_can_add` /
    `chore_photo_can_see` decide who may add or see a photo.
  - `20261228000004_chore_photos_bucket.sql`: private bucket
    `chore-photos` (4 MB, JPEG only), insert and select rules calling
    those two functions, no update or delete rule, and the real
    `chore_photo_is_fresh` (the file exists and was added in the last
    15 minutes). The offline suite has no storage schema, so
    `test/rls-local/run.sh` now skips migrations that touch it; this
    file was run once by hand against a stand-in storage table (7
    checks passed) and still needs proving on a real Supabase stack.
  - App: `components/chores/chore-camera.tsx` opens the camera
    (`getUserMedia`, back camera preferred), draws the chore name and
    chapter time into the picture, shows Retake / Send and mark done,
    uploads to `<group>/turn|pickup/<id>/<uuid>.jpg`. There is no file
    input anywhere. "View photo" (`chore-photo.tsx`,
    `getChorePhotoUrl`, five-minute signed link) for the person and the
    house managers. The chore form has "Photo required".
  - `next.config.ts`: Permissions-Policy `camera=()` → `camera=(self)`,
    or the browser would refuse the camera on the live site.
  - LIMITS: "live" is enforced by the app offering only the camera and
    by the 15-minute freshness rule; someone technical could still send
    a different JPEG through the API within that window. The time stamp
    in the picture is drawn by the device. A laptop with a webcam works;
    the app does not insist on a phone. Photos are never deleted (an
    undone or re-taken photo stays in the bucket, unseen).
  - Checks: offline RLS suite 1344/1344 (21 new); `npm run check`
    green; camera flow run in a browser with a fake camera (take,
    retake/send, upload request, refused-camera message). NOT checked:
    a real phone, the real bucket, anything signed in.

- **2026-12-29 — Phase 29.2: missed chores open to the group — MIGRATION
  NOT YET PUSHED.** Branch `claude/chores`.
  - `20261228000002_chore_pickups.sql`: table `chore_pickups` (one row
    per person per missed turn, which is what stops a second claim; a
    partial unique index allows one live claim per turn). Functions
    `chores_up_for_grabs`, `claim_chore`, `give_back_chore`,
    `mark_pickup_done`, `check_pickup`, `refuse_pickup`;
    `settle_chore_turns` now also lapses claims that ran out;
    `chore_tally` adds `picked_up` and the rewards.
  - Rules as built: house setting "Open a missed chore to anyone in the
    group" (off by default) with the time to finish (30 min / 1 / 2 / 3
    hours, default 1 hour). Only a recorded miss is offered, never a
    chore waiting for a check or sent back. Open until the turn closes
    for good. The person who missed it may take it; the miss still
    counts and the reward is added. A claim never runs past the closing
    time. Lapsed, given back or turned down: nothing lost, no second
    try at that chore. The offer never says whose chore it was or who
    has taken it; house managers see both.
  - MY CHOICES, not asked: giving a chore back uses up the one try
    (otherwise give back + retake resets the hour); a pick-up of a
    chore that needs a check waits for the house manager, who can
    "Check off" or say "Not done" with a reason (no reward, back to the
    group, no second try); an excused miss is still offered; a chore
    with a time window is only offered if its turn was given a
    "closes for good" time later than the window.
  - Screens: "Up for grabs" list under Your chores; the manager's list
    shows Open to the group / Taken by / picked up, waiting / Picked up
    by / Closed for good; Rules card has the setting; the chore form
    has the pick-up reward (must be below the penalty); the turn form
    always shows "Closes for good".
  - Checks: offline RLS suite 1322/1322 (40 new); `npm run check`
    green; browser with sample data. NOT checked: anything signed in.

- **2026-12-29 — Phase 29.1: house chores, first step — MIGRATION NOT
  YET PUSHED.** Branch `claude/chores`. Builds the rules designed on
  2026-12-12 (ledger entries "Chore rules decided…", mockups in
  `docs/mockups/chores/` and `docs/mockups/desktop/`).
  - **The four open questions, settled by the owner 2026-12-28:**
    (1) someone who claims an opened chore and lets the hour lapse loses
    nothing but cannot claim that chore again; (2) a house manager CAN
    mark a chore with no time window missed by hand; (3) house managers
    and group admins can excuse a miss, with a recorded reason; (4) an
    "ask" swap needs the other brother's yes before a house manager
    sees it.
  - `20261228000001_chores.sql`: `chore_settings` (fines / points /
    nothing; the open-missed, claim-minutes and swap columns exist but
    nothing uses them yet), `chores`, `chore_turns`. A shared chore is
    one turn row per person in a slot. A turn copies the chore's rules
    when made. All changes go through functions; no direct writes. A
    turn is readable by its person and by house managers
    (`get_my_module_admin_group_ids('house_manager')`).
  - Statuses: to do → waiting (when a check is needed) → done; sent
    back with a reason and a new deadline (not a miss); missed; a miss
    can be excused and the excuse taken back.
  - Misses: nothing runs on a clock, so `settle_chore_turns` records
    them when anyone in the group opens the page, stamped with the time
    the turn actually ran out. A window that closes is a miss at once.
    A plain deadline shows as overdue and can be done late until a
    manager marks it missed or it closes for good (a week after the
    deadline unless set).
  - Tally: `chore_tally` per person per term, in cents and in tenths of
    a point; excused misses do not count. Managers see everyone, a
    member their own line.
  - Screens: Housing gets a Rooms / Chores switch; `housing/chores`
    shows "Your chores" to everyone and "The house" to managers (turns
    with To check / Overdue filters, chore list, rules, term tally, new
    chore, give out a turn, send back, excuse).
  - NOT in this step, still to build in order: missed chores opening to
    anyone with the one-hour claim (29.2); live photos (29.3) — until
    then no chore can require a photo; repeating chores, rotation,
    presets and trash pickup days (29.4); swaps (29.5); reminders and
    notices (29.6). Turns are given out one at a time by hand for now.
    Nothing is applied to a bill or to lottery points at term end.
  - Checks: offline RLS suite 1282/1282 (53 new); `npm run check`
    green; both sides in a browser with sample data, desktop and phone
    width. NOT checked: anything signed in.

- **2026-12-30 — Phase 28 screens walked through signed in on the LOCAL
  database; three faults fixed** (user "yes"). Made-up people and data
  only. Nothing is charged anywhere.
  - **Fixed: the to-do list offered work on pages the group cannot
    open.** With a plan that leaves out Budget, an admin still saw
    "Pay" and "Receipt" rows leading to "not part of this group's
    plan". `reachableItems` (`lib/utils/todo.ts`, +test) drops the
    lines whose feature is switched off or left out by the plan; Home
    and `/todo` use it. (The to-do list came into `main` after this
    branch was cut.)
  - **Fixed: the cost offer said "Ordinary members are never counted"**
    on a plan that counts every current member. The sentence is gone.
  - **Fixed: the part-charge could be more than a whole period.** With
    the renewal date more than a period away the offer read "$10.65 for
    the rest of this period" on a $10 block. `extra_people_quote` now
    stops at one period. Edited in
    `20261227000004_addon_people_limit.sql`, which is in no production
    database; re-applied locally; one offline test added.
  - Seen working, platform admin: Subscriptions lists groups and plans;
    "Active" without a plan is refused; the chapter moved onto House
    issues ("8 of 10 people"); the three switches save.
  - Seen working, features by plan: the menu lost Events, Recruitment,
    Subgroups, Housing, Budget and Reimbursements; those pages opened
    by address say they are not part of the plan; Members, Issues,
    Requirements, To do, Semester report and History stay.
  - Seen working, group Settings > Subscription: plan, price, people
    count, billing contact saved, empty payment history.
  - Seen working, limit on people, the whole loop: with the plan full,
    Invite a member is refused before anything is written (no person
    record left behind); the offer shows the cost; Cancel shows the
    plain refusal; Approve adds the member and records the approval.
  - Seen working, overdue payments: warning banner for admins only;
    read-only refuses an ordinary issue report with a plain sentence
    and accepts an emergency; locked shows members the locked page with
    "Report an emergency" and lets admins reach Settings only.
  - Seen working, returns: as the chapter admin, two people came back
    from alumni and the third was refused with the sentence naming a
    platform admin (in the database, in a transaction rolled back).
  - Smaller notes: "Overdue payments" needs its Save button while the
    other two switches save as they change; group Settings still lists
    Events and Minutes when the plan leaves Events out; a member's own
    profile is locked along with the group.
  - Not checked: plan editor and New plan; group kinds and "add a
    group"; a cancelled subscription; yearly billing; giving room back;
    the offer on edit-member, officer handover, role-change approval and
    Recruitment; the edit-member wording on returns; phone width.
  - Local database afterwards: the three switches are off and the test
    chapter is complimentary again; it keeps made-up members (Nine
    Filler, Ten Filler, Eleven Extra), one approval record and one
    emergency issue from this run.
  - Checks: `npm run check` 750 tests; offline suite 1434 passed, 0
    failed, both modes. Not in production; not pushed.

- **2026-12-30 — Phase 28 branch pulled down; `main` merged in (Phases
  26 and 27 with their walkthrough fixes); its nine migrations
  (`20261227000001`–`09`) applied to the LOCAL database only; types
  regenerated.** No renumbering needed: production ends at
  `20261226000002`. The only merge conflict was this ledger; both sets
  of entries are kept.
  - `lib/supabase/types.ts` had not been regenerated on this branch; it
    now matches the local database.
  - Public key: none of the 25 functions the nine migrations create or
    replace is executable by `anon` (confirmed locally).
  - To look at when the screens are walked through: the pages `main`
    gained since this branch was cut (`todo`, `reports`, `history`) are
    not in the plan's page list, so a plan never hides them, and a to-do
    row can point at a page the plan does hide.
  - Checks: `npm run check` 748 tests; `npm run test:rls` 45; offline
    suite 1433 passed, 0 failed, both modes. Not in production. Not
    looked at signed in.

- **2026-12-29 — Phase 28.10: two returns per group in 90 days —
  MIGRATION NOT YET PUSHED.** Branch `claude/group-subscriptions-build`.
  - Owner, 2026-12-29: replaces 28.9's "alumni are permanent". A
    group's admins may bring back two people in any 90 days; past that
    a platform admin does it. Also closes 28.9's gap (remove a current
    member, add them again).
  - `20261227000009_member_return_limit.sql`: drops `alumni_is_final`;
    table `membership_returns` (read by the group's admins and platform
    admins, written only by the trigger); trigger `member_return_limit`
    on insert and on a change of standing or end date. A return is: from
    alumni or expelled to another standing; an ended membership opened
    again; a person with an earlier record added afresh. Not a return:
    someone new, or a second role for someone still billed. Platform
    admins are not limited or counted; work with no signed-in person
    passes.
  - App: the edit-member screen's wording follows the new rule. It does
    not show how many returns are left.
  - Checks: offline RLS suite 1324/1324; `npm run check` green. NOT
    checked: anything signed in.

- **2026-12-29 — Phase 28.9: two prices, and alumni stay alumni —
  MIGRATION NOT YET PUSHED.** Branch `claude/group-subscriptions-build`.
  - Owner, 2026-12-29: Complete is $5 a member a month ($50 a year paid
    up front); Oversight is $100 a month ($1,000 a year paid up front);
    no summer pause; a group that returns within a year pays the months
    it skipped (recorded, not built); making someone an alumnus is
    permanent and only a platform admin can undo it (chosen in place of
    billing on the highest count of the last 90 days).
  - `20261227000008_prices_and_alumni_final.sql`: the two prices;
    trigger `alumni_is_final` on `group_memberships` (refuses a change
    from alumni to any billed standing, and adding the person afresh as
    a current member, unless a platform admin does it; expelling an
    alumnus is still allowed; work with no signed-in person passes);
    `platform_set_member_status` because the table's rules let only a
    group's own admins change a membership.
  - App: editing a member warns before the change to alumni and
    explains it on an alumnus; a platform admin's status change goes
    through the new function.
  - Not covered: a current member removed outright and added again
    later; "alumni" is recognised by the built-in standings only
    (`alumni`, `alumni_brother`), the same test the member count uses.
  - Checks: offline RLS suite 1318/1318 (12 new); `npm run check`
    green. NOT checked: anything signed in.

- **2026-12-29 — Phase 28.8: adding a member when the plan is full
  — MIGRATION NOT YET PUSHED.** Branch
  `claude/group-subscriptions-build`.
  - Correction to the 28.6 entry's "known gap": nobody joins by
    accepting an invitation. The membership is made when an admin adds
    the member (Members > Add member), and that screen already offered
    the cost of more room. The real faults were two:
    1. Both ways of adding a member (Add member, and Recruitment >
       add a prospect as a member) made the person record first and the
       membership second, so a refusal left a person record behind; a
       prospect with no email got a new one on every try.
    2. Recruitment had no offer at all, only "Try again".
  - `20261227000007_people_limit_precheck.sql`:
    `people_limit_refusal(group, person, role, status)` gives the same
    PEOPLE_LIMIT sentence as the trigger, or NULL. `inviteMemberDal`
    and `convertProspectDal` call it (`assertPeopleRoomDal`) before
    anything is written. The trigger remains the real guard.
  - Recruitment's "add as member" now runs through the same offer as
    the other screens; someone who cannot approve (a rush chair who is
    not an admin) sees the plain refusal.
  - Checks: offline RLS suite 1306/1306 (9 new); `npm run check`
    green; the offer window in a browser with sample data. NOT
    checked: either screen actually hitting a full plan (needs a
    signed-in run with the limit switched on).

- **2026-12-29 — Phase 28.7: a plan hides the features it leaves out
  — MIGRATION NOT YET PUSHED.** Branch
  `claude/group-subscriptions-build`.
  - `20261227000006_plan_features.sql`:
    `platform_settings.plan_features_enabled` (off) and
    `group_plan_features(group)`: the plan's feature keys, or NULL when
    the switch is off, the group is complimentary or has no plan, or
    the caller is not in the group.
  - `getGroupContext` treats what the plan leaves out as switched off
    (`lib/utils/plan-features.ts`), so the menu, Home and everything
    else that reads the context follow. `groups.features` itself is
    never changed: moving to a bigger plan brings the group's own
    choices back. The group layout shows "… is not part of this
    group's plan" in place of a left-out feature's pages opened by
    address. Settings > Features greys out what the plan leaves out.
    Platform admin > Subscriptions has the switch, Features by plan.
  - Limits: this hides screens; table access rules are unchanged, as
    with a feature the group switches off itself. Home, Requirements,
    Polls, Documents and Settings are in every plan. The "Report an
    emergency" link on a locked group still points at Issues.
  - Checks: offline RLS suite 1297/1297 (8 new); `npm run check`
    green; Features tab, the left-out page and the switch in a browser
    with sample data. NOT checked: anything signed in, so the menu
    itself was not seen losing its entries.

- **2026-12-29 — Phase 28.6: plans a platform admin can shape freely,
  and a House issues plan — MIGRATION NOT YET PUSHED.** Branch
  `claude/group-subscriptions-build`.
  - Owner, 2026-12-29: a tier for house issue reporting only; a flat
    price per house a month; the chapter or another group can buy it,
    each for itself (no shared subscription); 10 people, more in tens;
    who counts toward the 10 is a setting on each plan; leave the
    products flexible so the owner can change them.
  - `20261227000005_flexible_plans.sql`: `subscription_plans.applies_to`
    gains `any`; any plan is priced per member OR flat (never both); a
    people limit needs a flat price; new `people_counted` (`officers` |
    `everyone`) on plans, copied onto `group_subscriptions`. `everyone`
    = every current member who is not an alumnus or expelled, plus
    office and admin-role holders. Count, limit trigger, refusal
    wording and `set_group_subscription` follow it. Seeds a "House
    issues" plan (either kind of group, $30 a month, 10 people, +10 for
    $10, everyone counted, features Members + Issues): placeholders.
  - Plan form: Who can buy it, How it is priced, Who counts as a
    person. Plans list has a third section, Plans for either.
  - Fixed on the way: the plan list did not read the people terms back
    from the database, so editing a plan would have shown them blank.
  - Still true: a plan's features are a record only. Nothing is hidden
    from a group by its plan yet, so a chapter on House issues still
    sees every feature it has switched on. And the people limit stays
    behind its platform switch (off).
  - Known gap: when everyone counts and the limit is on, a person who
    joins by accepting an invitation is refused at that moment, with a
    message meant for an admin. The in-place "approve more" offer
    (28.5) exists only where offices and roles are given.
  - Checks: offline RLS suite 1289/1289 (22 new); `npm run check`
    green; plan form and the chapter's Subscription tab in a browser
    with sample data. NOT checked: anything signed in.

- **2026-12-27 — Phase 28.5: the cost of more people is offered where
  the role is given.** Closes the "NOT as planned" note in 28.4. User:
  "Yes". No migration.
  - `components/subscriptions/people-limit-prompt.tsx`:
    `usePeopleLimitPrompt()` gives a `guard` to wrap an action and a
    `prompt` to render. When the action comes back with the people-limit
    refusal, the admin sees what room for more costs (the same quote as
    Settings → Subscription); on yes the cost is approved and the action
    runs again; on no the original refusal is shown.
  - Wired into the four screens that give a role or office: edit a
    member, add a member, officer handover, and approving a requested
    role change.
  - `getOneMorePersonQuote` action: the fewest blocks that make room for
    one more. A handover bringing in several people can ask more than
    once (at most three times).
  - Someone who is not a group admin cannot approve, so they see the
    plain refusal.
  - Fixed on the way: approving a requested role change did not check
    whether the change was applied. A refusal now puts the request back
    to waiting instead of reading as done (`dal/change-requests.ts`).
  - Checks: `npm run check` green; the window and its two buttons in a
    browser, desktop and phone width. NOT checked: the whole loop
    (refusal, prompt, approval, retry) on a real action, signed in.

- **2026-12-26 — Phase 28.4: add-on plans by function, and a limit on
  people behind a switch that starts off — MIGRATION NOT YET PUSHED.**
  `docs/SUBSCRIPTIONS.md` section 2a. User: "Build".
  - `20261227000004_addon_people_limit.sql`. Plans gain
    `included_people`, `extra_block_size`, `extra_block_cents` (add-on
    plans only, all three or none). "Add-on group" is renamed
    **Oversight** ($50, 15 people, +10 for $20); new **Advisory** ($25,
    10 people, +10 for $10). Placeholder prices. Kinds that oversee
    point at Oversight, the rest (alumni chapters included) at Advisory.
  - Who counts: a person holding an admin role (`access_level = 'full'`)
    or a current office in the group, counted once
    (`subscription_people_count`). Ordinary members never count.
  - `extra_people_quote` / `approve_extra_people`: a group admin (or
    platform admin) approves more blocks; the price, and the part-charge
    for the days left in a period being charged, are recorded in
    `subscription_people_approvals` (kept for good). Nothing is charged.
    Giving a block back is refused while its people are still there, and
    records no refund.
  - `platform_settings.people_limit_enabled` (default false). When on,
    triggers on `group_memberships` and `position_assignments` refuse a
    change that adds one more counted person than the group covers.
    Someone who already counts can be changed freely; a group already
    over keeps its people. The refusal is marked `PEOPLE_LIMIT:` and the
    action engine passes that one sentence on to the person.
  - Screens: People card under Settings → Subscription (count, cover,
    approve, history); three fields on add-on plans; "Limit on people"
    switch on Platform admin → Subscriptions.
  - NOT as planned: the admin is not prompted at the moment they give
    the role. The role is refused with a sentence sending them to
    Settings → Subscription, where they approve the cost, then they give
    the role again. An in-place prompt would have to be added to every
    screen that gives a role or office.
  - Known gap: an outgoing officer inside the handover period still
    counts, so a term change can briefly need more room.
  - Checks: offline RLS suite 1268/1268 (34 new); `npm run check`
    green; People card and switch in a browser with sample data. NOT
    checked: anything signed in — the refusal reaching a real screen,
    and the approve button end to end.

- **2026-12-26 — Phase 28.3b: a cancelled subscription locks at the end
  of its paid period.** User: "Cancelled should lock the group too",
  then "Lock happens at the end of the billing period". Edited
  `20261227000001` and `20261227000003` in place (neither is pushed).
  - `set_group_subscription` keeps `renews_on` for a cancelled
    subscription: it is the end of the period paid for ("Paid through"
    in platform admin).
  - `group_lapse`: cancelled reads as a warning (admins only, with the
    date) until that day, then locked. With no date on record it locks
    at once. Still nothing unless the switch is on. The answer carries a
    `reason` (overdue or cancelled) so the wording does not tell a
    cancelled group to "update billing".
  - Read this as about cancelling. An overdue payment still goes
    warning, read-only after 14 days, locked after 45.
  - Checks: offline RLS suite and `npm run check` green (counts in the
    commit). NOT checked signed in.

- **2026-12-26 — Phase 28.3: what an overdue payment does, behind a
  switch that starts off — MIGRATION NOT YET PUSHED.** Step 3 of
  `docs/SUBSCRIPTIONS.md`. User: "Read-only first and then locked".
  - `20261227000003_subscription_lapse.sql`: `platform_settings`
    `lapse_enabled` (default false), `lapse_read_only_days` (14),
    `lapse_lock_days` (45); `group_lapse(group)` returns the stage
    (ok / warning / read_only / locked) with its dates, counted from
    `past_due_since`. 'ok' whenever the switch is off, the group is not
    past due, or the caller is not in the group.
  - Each group stands on its own. Nothing is deleted. Only "Payment
    overdue" triggers it; "Cancelled" limits nothing yet.
  - Read-only and locked: the action engine refuses group mutations
    made through the three group mutation helpers
    (`whenLapsed: 'block'`, `actions/utils/action-core.ts`). Two stay
    open with `allowWhenLapsed`: the billing contact, and reporting an
    issue when its priority is emergency.
  - Locked: `[group]/layout.tsx` shows a locked page in place of every
    page except Issues (everyone) and Settings (admins). A banner shows
    from the warning on; members do not see the warning stage.
  - A fault in the check (function missing, network) reads as no lapse,
    so billing can never be the reason a group cannot work.
  - Screen: "Overdue payments" card on Platform admin → Subscriptions.
  - LIMITS, stated plainly: this is enforced in the app, not in the
    database. Mutations that do not go through the group helpers
    (actions built with the plain helpers that take a group id as
    input, and anything calling the API directly) are not blocked.
    It is a billing nudge, not a security boundary.
  - Checks: offline RLS suite 1228/1228 (15 new); engine tests for
    block, allow, warning and a failing check; `npm run check` green;
    banner, locked page and settings card in a browser. NOT checked:
    anything signed in, so the banner and lock in the real layout, and
    the read-only refusal on a real action, are untested end to end.

- **2026-12-26 — Phase 28.2: kinds of add-on group, per national —
  MIGRATION NOT YET PUSHED.** Step 2 of `docs/SUBSCRIPTIONS.md`. User:
  "generalize the add-on groups so they can be anything depending on
  the national and their structure".
  - `20261227000002_group_kinds.sql`: `group_kinds` per national (name,
    short name that becomes `groups.group_type`, relationship to the
    chapter, add-on plan, starting features; retired, never deleted; a
    kind keeps its national and short name). Every national, existing
    and new, starts with the three the setup step used to offer.
  - What a kind may see of the chapter is its relationship type's
    existing permissions; nothing new was added there.
  - `provision_group_of_kind` replaces the fixed three in "add a group":
    the browser sends a kind, and the group's type and relationship come
    from the kind on the server. A new group of a kind starts with the
    kind's features (BEFORE INSERT trigger on `groups`) and on the
    kind's plan, recorded as a free trial with no end date.
  - Screens: "Group kinds" tab on a national's page; the "add a group"
    form now has one "Kind of group" list loaded for the chosen
    chapter's national.
  - Not built: starting offices per kind (in the plan, left out here);
    existing groups are not tied to a kind beyond sharing its short
    name.
  - Checks: offline RLS suite 1213/1213 (21 new); `npm run check` green;
    the kinds editor with sample data in a browser. NOT checked: the
    "add a group" form with kinds loaded (it reads them from the
    database), anything signed in, and the hosted database.

- **2026-12-26 — Phase 28.1: subscription plans and one subscription
  per group (a record only) — MIGRATION NOT YET PUSHED.** Step 1 of
  `docs/SUBSCRIPTIONS.md`. User: "Keep the code on a separate branch and
  continue coding" (branch `claude/group-subscriptions-build`; the plan
  itself is on `claude/group-subscriptions`).
  - `20261227000001_group_subscriptions.sql`: `subscription_plans`
    (per member a month with a minimum for the chapter; one flat price
    for any other group; months charged for a year; feature keys;
    retired, never deleted), `group_subscriptions` (one row per group,
    made by trigger and backfilled as complimentary; carries its own
    copy of the plan's price and features so a later plan edit does not
    change an existing subscriber), `subscription_payments` (empty; no
    writes from the app). Four starting plans with placeholder prices.
  - Who: platform admins read and write plans and move groups
    (`set_group_subscription`); a group's own admins read their
    subscription and payments and change only the billing contact
    (`set_billing_contact`); members and the admins of a related group
    see nothing.
  - The count for a per-member plan (`subscription_member_count`) is
    people with a current membership who are not alumni and not
    expelled. "Away" is still the open question.
  - Screens: Platform admin → Subscriptions (groups list with a change
    form, plans list and editor); group Settings → Subscription (plan,
    standing, price at today's count, billing contact, payment history).
  - NOTHING is charged, no card is asked for, and no status limits what
    a group can do. A plan's feature list is a record; it switches
    nothing off.
  - Not built: kinds of add-on group, lapse stages, charging, features
    by plan (steps 2 to 6 of the plan).
  - Checks: offline RLS suite 1192/1192 (38 new); `npm run check` green;
    both screens with sample data in a browser. NOT checked: anything
    signed in, and the migration against the hosted database.
- **2026-12-29 — Phase 27 screens walked through signed in on the LOCAL
  database; one fault fixed** (user "yes"). Made-up people and data only.
  - **Fixed: the handover-note line on the to-do list was due a day
    early.** `get_my_waiting_items` turned the term's last day into
    midnight UTC, which is the evening before in chapter time ("Due Thu,
    Jan 14" for a term ending Jan 15). It now uses midday UTC. Edited in
    `20261226000001_my_todo.sql`, which is in no production database;
    re-applied locally; one offline test added.
  - Seen working, to-do list: Home section and `/todo` agree with
    `get_my_waiting_items` for the President (submission to verify,
    emergency issue, receipt to pay, join request, low issue — overdue
    and emergency first), a chapter admin (verify, pay, receipt to
    approve, join request), and a member who is Secretary (handover note
    only, and their own submission under "Waiting for an officer"). Each
    row leads to the page that does the work. An outsider gets "not
    found"; a platform admin who is not a member gets "all caught up".
  - Seen working, install: the manifest, worker, offline page and icons
    are served signed out; the worker registers in a production build;
    "On your phone" card in My settings; no hint on Home on a computer.
  - Seen working, phone notifications: with no keys set the platform
    card says "Not ready to send", its switch saves and reads back, and
    My settings keeps the personal switch disabled with the reason
    either way. A member cannot open platform settings.
  - Smaller notes: the Home summary card clips its last words on a wide
    screen ("2 issues, 1 to verify and 2 …"); an open poll whose closing
    date has passed still shows under "Coming up" as "closes Sunday"
    (older Home behaviour, seen with the seed's September poll).
  - Not checked: turning notifications on in a browser, "Send a test",
    a notification arriving, sign-out turning a device off (all need the
    push keys and an https address); the browser's own install prompt
    and a real install; the install hint on a phone; phone width (the
    test browser would not narrow); excuse, minutes, agenda, review and
    change-proposal lines.
  - Checks: `npm run check` 699 tests; offline suite 1261 passed, 0
    failed, both modes. Not in production; not pushed.

- **2026-12-29 — Phase 27 branch pulled down; `main` merged in (Phases
  25 and 26 with their walkthrough fixes); its two migrations
  (`20261226000001`–`02`) applied to the LOCAL database only; types
  regenerated.** No renumbering needed: production ends at
  `20261225000005`. The only merge conflict was this ledger; both sets
  of entries are kept.
  - `lib/supabase/types.ts` had not been regenerated on this branch; it
    now matches the local database. `npm install` was needed locally for
    the new `web-push` package.
  - Public key: none of the three functions the two migrations create
    (`get_my_waiting_items`, `save_push_subscription`,
    `delete_push_subscription`) is executable by `anon` (confirmed
    locally).
  - Checks: `npm run check` 699 tests; `npm run test:rls` 45. Offline
    suite not re-run here. Not in production. Not looked at signed in.

- **2026-12-25 — Phase 27.3: phone notifications behind a switch —
  MIGRATION NOT YET PUSHED.** User: "Both steps with the toggle for
  when things get setup".
  - `20261226000002_push_notifications.sql`:
    `platform_settings.push_enabled` (default false) and
    `push_subscriptions` (one row per browser per device). A person
    reads only their own rows; admins see none. Written only through
    `save_push_subscription` / `delete_push_subscription`: a device
    belongs to whoever turned it on last, ten devices at most.
  - Nothing is sent, and nobody is offered the option, unless the site
    switch is on AND `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`
    and an https `NEXT_PUBLIC_APP_URL` are set (`lib/utils/push.ts`,
    same idea as the email switches). Setup steps are in `docs/DEV.md`.
  - Sending: `deliverPushDal` (`dal/push.ts`, `web-push` package) is
    called from the one place notifications are inserted
    (`insertNotifications`) and from the reminders cron, so every
    notification under the bell also goes to the person's devices.
    Service role, best-effort, never throws; a device the push service
    reports gone is forgotten.
  - The server only sends to known push services (Google, Apple,
    Mozilla, Windows): the address comes from the browser, and without
    the list a made-up one would have the server call anywhere.
  - Screens: "Notifications on this device" in My settings (switch,
    "Send a test", and a plain reason when it cannot be used: site not
    set up, iPhone not yet on the home screen, blocked in the browser);
    "Phone notifications" card in platform admin settings. Signing out
    turns it off for that device.
  - Not built: choosing which kinds of notification reach the phone
    (all of them do), and quiet hours.
  - Checks: offline RLS suite 1259/1259 (16 new); `npm run check` green;
    the sending library loads on the server, encrypts, and reached
    Google's push service (a made-up device was refused as expected);
    screens in a desktop and iPhone-sized browser. NOT checked: a real
    notification arriving on a real phone, subscribing in a browser
    (needs a production build), and anything signed in.

- **2026-12-25 — Phase 27.2: home-screen install.** No migration. User:
  both steps (install now, push next behind a switch); "Chapter Portal"
  with "Portal" under the icon; indigo icon with the white doorway; the
  hint also shows on Home for phone users.
  - `app/manifest.ts` (served at `/manifest.webmanifest`), icons in
    `public/icons/` rendered from the doorway mark (192, 512, Apple 180,
    a badge for notifications), Apple web-app tags in `app/layout.tsx`.
  - `public/sw.js`, registered in production only
    (`components/pwa/service-worker.tsx`). It keeps NO copies of pages
    (live, private data): offline shows `public/offline.html`. It
    already holds the push and notification-click handlers for 27.3.
  - `middleware.ts` lets the manifest, `/sw.js`, `/offline.html` and
    `/icons/` through before sign-in.
  - Install hint: `components/pwa/install-hint.tsx` on Home ("Mine"
    view), phones only, gone once installed, away for 60 days after "Not
    now" (kept on the device). `components/my-settings/install-card.tsx`
    ("On your phone") always has the steps. iPhone gets the Share steps;
    Android gets the browser's own prompt when it offers one.
    `lib/utils/install-hint.ts` (+test).
  - Checks: `npm run check` green; in a phone-sized browser the hint
    shows for iPhone and Android, hides on a computer, when installed,
    and after "Not now"; the manifest, worker, offline page and icons
    are served. NOT checked: an actual install on a real phone, and the
    service worker itself (it does not register in development).

- **2026-12-25 — Phase 27.1: the to-do list — MIGRATION NOT YET PUSHED.**
  New branch `claude/staying-informed` (FUTURE.md group 3), cut from
  `claude/member-records`. User: Home section with a full page behind
  it; two lists ("What I owe", "Waiting on me as an officer"); no
  personal or assigned one-off tasks; issues assigned to me included.
  Announcements are ON HOLD (user: worried they get abused, or so much
  is posted that things get overlooked).
  - A read-only view, nothing stored. `20261226000001_my_todo.sql`:
    `get_my_waiting_items(group)` returns what waits on the caller,
    each kind with the same test as the page that does the work:
    submissions to verify, excuse requests, receipts to approve,
    approved receipts to pay, join requests, minutes of an adjourned
    meeting still in draft, agenda requests, review-committee cases,
    requirement changes to decide, issues assigned to me, and a
    transition note not yet written (from 30 days before term end).
    `[]` for anyone outside the group.
  - `lib/utils/todo.ts` (+test) turns them into rows: overdue first,
    then due date, then longest waiting; an emergency issue counts as
    overdue. `dal/todo.ts`.
  - Screens: `/todo` ("Waiting on you", then "What I owe" reusing the
    Home sections); Home shows the first five waiting items with "See
    all", the "Waiting on you" card now counts every kind and shows for
    any officer (it was admins only: submissions and receipts), and a
    "To do" link sits in the Home header.
  - "What I owe" is unchanged in content: requirements, open polls,
    signatures. Not included: a receipt sent back to its officer is
    listed for them as a receipt to approve, not marked "sent back".
  - Checks: offline RLS suite 1243/1243 (12 new); `npm run check`
    green; sample-data screenshots desktop and phone. NOT checked:
    signed in. Excuse, minutes, agenda, review and change-proposal
    lines have no offline test of their own (only verify, receipt,
    payment, join request, issue and transition note do).
- **2026-12-25 — Phase 26 screens walked through signed in on the LOCAL
  database; one fault fixed, one gap found and left for the owner** (user
  "yes"). Made-up people and data only.
  - **Fixed: the semester report counted events still ahead as "held".**
    `get_term_report` now counts only events that have started. Edited in
    `20261225000004_term_report.sql`, which is in no production database;
    re-applied locally; one offline test added.
  - **GAP, not fixed: a platform admin who is not a member of the group
    gets empty screens.** The report says "No term to report on yet",
    History says "No history recorded yet", and the Add past officers
    window has no terms, offices or people to pick. The database
    functions allow a platform admin; the pages read terms, offices,
    roster and awards through the member-only rules, which return
    nothing. The same is true of Members and Officers on `main`, so this
    is how the app treats non-member platform admins everywhere, not a
    Phase 26 regression. A platform admin who is also a member is fine.
    Needs a decision on how platform admins should read a group.
  - Seen working: On campus card (add, end-before-start refused, edit,
    remove offered); My standing, and a member's standing for an admin;
    award names (duplicate refused, national marked), giving to a member
    and to the group, duplicate refused, recipient notified, Awards panel
    on the profile; "Who can give awards": the Secretary ticked, and a
    member holding that office then sees Give an award and Award names
    but not the setting; transition notes: the President writes and
    saves, the Secretary sees only their own office, an admin reads all
    and cannot edit; semester report for the running and an earlier
    term, checked against the database; History with Add past officers
    (running term refused, duplicate refused, future year blocked) and
    remove on ended terms only.
  - Access: a plain member gets "not found" for the report and for
    another member's standing, and sees History and Awards without the
    admin buttons. An outsider gets "not found" everywhere.
  - Smaller notes: removing a past officer asks with the browser's own
    confirm box, unlike the app's other confirmations; a past term
    created by "An earlier semester…" stays in the term pickers after
    its last entry is removed; someone entered as a past officer can
    read that office's transition notes (as designed: "has held the
    office"); a Fall report lists awards of both calendar years it spans.
  - Not checked: Print, retiring an award name, removing an award, the
    two-holders-share-a-note case, a note locking after the handover
    period, phone width.
  - Checks: `npm run check` 684 tests; offline suite 1232 passed, 0
    failed, both modes. Not in production; not pushed.

- **2026-12-25 — Phase 26 branch pulled down; `main` merged in (Phase 25
  walkthrough fixes); its five migrations (`20261225000001`–`05`) applied
  to the LOCAL database only; types regenerated.** No renumbering
  needed: production ends at `20261224000004`. The only merge conflict
  was this ledger; both sets of entries are kept.
  - `lib/supabase/types.ts` had not been regenerated on this branch; it
    now matches the local database.
  - Public key: none of the fifteen functions the five migrations create
    is executable by `anon` (confirmed locally); the five trigger
    functions are closed to signed-in callers too.
  - Checks: `npm run check` 684 tests; `npm run test:rls` 45. Offline
    suite not re-run here. Not in production. Not looked at signed in.

- **2026-12-24 — Phase 26.6b: admins add officers of earlier semesters —
  MIGRATION NOT YET PUSHED.** User: "Chapter and platform admin should be
  able to add officers from previous semesters. Everyone can see the
  history."
  - `20261225000005_past_officers.sql`: `can_edit_group_history(group)`
    (group admin or platform admin), `add_past_term(group, definition,
    year)` (finds or creates a completed term from the group's term
    definition), `add_past_officer(...)`, `remove_past_officer(id)`.
    Functions rather than table policies because a platform admin is not
    a member of the group.
  - Safety: these only write to a term that has ended, and set
    `term_end` to the day after it ended, so a past entry never gives
    officer access today (tested against `get_my_position_ids()`). A
    sitting officer cannot be removed this way; that stays in Settings.
  - The person must be on the group's roster (any membership, alumni
    included). Someone with no profile cannot be entered yet.
  - Screen: "Add past officers" on `/history` for admins (pick a past
    term or "An earlier semester…" with term + year; the window stays
    open to enter several), and a small remove beside entries of terms
    that are over. Members see neither.
  - Checks: offline RLS suite 1231/1231 (15 new); `npm run check` green;
    preview walkthrough. NOT checked: signed in; whether a platform
    admin who is not a member can open the group's page and read its
    terms, offices and roster for the window.

- **2026-12-24 — Phase 26.6: chapter history.** No migration: a new view
  of the officer assignments and awards already recorded.
  - Screen: `/history` (`components/history/chapter-history.tsx`),
    reached from Officers → "Past officers" and from the Awards page.
    One card per year, newest first: the officers of each term that
    began that year (acting holders marked), then the year's awards,
    with links to Family lines and Awards.
  - Open to every member of the group, like the Officers and Awards
    pages it is built from. Names link to profiles only for someone who
    may open the roster.
  - Not built: composites (photos need storage and a viewing path), and
    entering officers for terms from before the group used the site.
  - This closes FUTURE.md group 2 except the two items on hold
    (scholarship tracking, alumni directory).
  - Checks: `npm run check` green (4 new unit tests); sample-data
    screenshots, desktop and phone. NOT checked: signed in, so the
    officer query has not run against real rows.

- **2026-12-24 — Phase 26.5c: the semester report shows the members of
  that term — MIGRATION NOT YET PUSHED.** User: "If you change the year
  it should show the active members at that time and so awards at that
  time should be shown even if the brother is now an alumnus."
  - `group_memberships` keeps only today's status, so a past term's
    roster could not be known. Added `membership_status_history` and a
    trigger on `group_memberships` (same migration,
    `20261225000004_term_report.sql`, not pushed before): every change
    of status or end of a membership is kept from the day the migration
    runs. Readable by the group's admins; written only by the trigger.
  - The report reads the roster on the term's last day (today while the
    term runs). Alumni and expelled members are not counted, but someone
    who became an alumnus later still counts in a term when he was a
    member. Awards were already listed whatever the recipient's status
    is now.
  - Nothing is known from before the migration runs. A term that ended
    earlier says the roster was not recorded and gives the number of
    people who had requirements that term.
  - OPEN (user will come back to it): whether "Away" counts as a current
    member. Statuses come from the national, and some may not have Away.
    For now every status except alumni and expelled is counted and shown
    on its own line.
  - Checks: offline RLS suite 1216/1216 (6 new); `npm run check` green;
    sample-data screenshots. NOT checked: signed in; the backfill on the
    real roster.

- **2026-12-24 — Phase 26.5b: the semester report counts current
  members only.** User: "The semester report should only talk about
  active members in the chapter not alumni". The members section of
  `get_term_report` now leaves out the `alumni`, `alumni_brother` and
  `expelled` statuses, and the screen says "Current members". Edited in
  `20261225000004_term_report.sql`, which has not been pushed. Awards
  still list an alumnus who received one. Checks: offline RLS suite 1210/1210
  (1 new); `npm run check` green. NOT checked: signed in.

- **2026-12-24 — Phase 26.5: semester report — MIGRATION NOT YET
  PUSHED.** `supabase/migrations/20261225000004_term_report.sql`
  (`can_view_term_report`, `get_term_report`).
  - Who sees it (user: "Reports viewable by platform admin, chapter
    admin, and chapter president"): the group's admins, its presiding
    officer and platform admins. The president and platform admins
    cannot read every underlying row themselves, so the report is built
    in one database function that returns totals and titles only, never
    one member's record. Anyone else gets "not found".
  - Screen: Officers → Semester report (`/reports?term=…`,
    `components/reports/term-report-view.tsx`), with a term picker and a
    Print button. Sections: requirements (assigned, finished, excused,
    not finished, share settled; what was logged per unit, such as
    service hours; review cases), events by category with average
    attendance, money (approved budget, spent, left, waiting), members
    by status, the term's officers, and the awards of those years.
  - Known limits: "Members today" is the roster now, not as it was in
    the term; events with no term set are placed by their date; awards
    are matched by calendar year; no PDF file, the browser's Print is
    the export.
  - Checks: offline RLS suite 1207/1207 (13 new); `npm run check` green
    (7 new unit tests); sample-data screenshots. NOT checked: signed in,
    including whether a platform admin who is not a member of the group
    can open the group's address and list its terms.

- **2026-12-24 — Phase 26.4: member standing page.** No migration: a
  new view of what requirements and the review committee already record.
  - Who sees it (user: "Member and chapter admins"): the member at
    My profile → My standing (`/profile/standing`); a group admin at a
    member's profile → Standing (`/members/[id]/standing`). Anyone else
    gets "not found". The existing RLS on assignments and review cases
    gives the same answer.
  - What it shows, per term, newest first: each requirement as finished,
    excused (with the recorded reason), waiting for an officer, in
    progress, or not finished; a count line; and any review case with
    its decisions (`lib/utils/standing.ts`,
    `components/standing/standing-view.tsx`, `dal/standing.ts`).
    Something still owed is "in progress" until its due date, or the end
    of its term when it has none, has passed.
  - Not shown: voided assignments (someone who left mid-term), and
    requests for an excuse that were declined or withdrawn.
  - Checks: `npm run check` green (5 new unit tests); sample-data
    screenshots. NOT checked: signed in, so the two queries have not
    run against real rows.

- **2026-12-24 — Phase 26.3: officer transition notes — MIGRATION NOT
  YET PUSHED.**
  `supabase/migrations/20261225000003_office_transition_notes.sql`
  (`office_transition_notes`, one per office per term;
  `can_write_transition_note`, `can_read_transition_notes`,
  `get_my_transition_offices`).
  - Write: whoever holds the office for that term; two holders share the
    one note. It locks when their access ends, which is the end of the
    handover period (user: "Only up to the end of the transition grace
    period"). `position_assignments.term_end` already carries that date.
  - Read: everyone who holds or has held the office, and the group's
    admins. Admins do not edit a note, and nobody deletes one.
  - Screen: Officers → Transition notes (`/officers/notes`,
    `components/officers/transition-notes.tsx`). Each office shows the
    note being written, with a line saying later holders and admins will
    read it and when it locks, then the notes from earlier terms.
  - Checks: offline RLS suite 1194/1194 (14 new); `npm run check` green
    (3 new unit tests); sample-data screenshots. NOT checked: signed in.

- **2026-12-24 — Phase 26.2b: the recipient is told about an award.**
  User: "Yes". `giveAward` now sends the member a notification ("You
  were given an award: … (year)") that opens Members → Awards
  (`notifyAwardGiven`, service-role client, addressed to the recipient's
  group). None when the award goes to the group itself or the giver
  records their own. No migration. Checks: `npm run check` green. NOT
  checked: signed in.

- **2026-12-24 — Phase 26.2: awards — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261225000002_awards.sql`: `award_types` (the
  group's own list of names, each from the group or from national; a
  name can be retired), `awards` (name, year, optional note, a member or
  the group itself), `positions.can_give_awards`,
  `get_my_award_group_ids()`.
  - Who gives awards: admins and the presiding officer always; plus the
    holders of the offices an admin ticks under "Who can give awards"
    (user: "Offices"). The same people keep the list of award names.
    Everyone in the group reads awards.
  - Screens: Members → Awards (`/members/awards`), by year, with "Give
    an award", "Award names" and, for admins, "Who can give awards"
    (`components/awards/awards-page.tsx`); an "Awards" panel on My
    profile and on a member's profile, hidden when empty.
  - Rules in the database: one of each award per recipient per year; the
    award name and the recipient must belong to the same group (any
    membership counts, so alumni can receive one); rows cannot move
    between groups.
  - Not built: editing an award after it is given (remove and give
    again), and a notification to the recipient.
  - Checks: offline RLS suite 1180/1180 (16 new); `npm run check` green
    (5 new unit tests); sample-data screenshots, desktop and phone. NOT
    checked: signed in.

- **2026-12-24 — Phase 26.1: campus involvement on the profile —
  MIGRATION NOT YET PUSHED.** First step of FUTURE.md group 2 (member
  records and recognition), on branch `claude/member-records` (cut from
  `claude/sign-in-and-email`, which is not merged yet).
  `supabase/migrations/20261225000001_person_activities.sql`
  (`person_activities`: organization, optional position, start month, end
  month or still involved).
  - User's decisions for group 2: campus entries have date ranges and
    also cover organizations a member is only part of ("chess club fall
    2024 to spring 2026"); members enter their own, no confirmation, the
    whole chapter can see them. Awards: chapter admins and the president
    assign them, with a setting to let others; each chapter keeps its own
    list of award names; national awards are entered by the chapter for
    now; the chapter itself can receive one. Transition notes: a new
    note each term, kept as a history that later holders and admins can
    read, with a line telling the writer so. Reports: viewable by
    platform admins, chapter admins and the chapter president.
    Scholarship tracking and the alumni directory: hold.
  - Built: "On campus" card on My profile (add, edit, remove) and, read
    only, on a member's profile (`components/profile/campus-card.tsx`).
    Dates are a month and a year, shown as "Sep 2024 – May 2026" or
    "– now"; not tied to chapter terms, because a person's entries can
    predate the chapter's terms and belong to the person, not a group.
  - Rules: anyone who can see the person reads the list; the person
    writes their own. The database also lets an admin who may edit the
    profile correct an entry, but there is no screen for that yet.
  - Checks: offline RLS suite 1164/1164 (12 new); `npm run check` green
    (6 new unit tests); sample-data screenshots. NOT checked: signed in.
  - Next in this group: 26.2 awards, 26.3 officer transition notes, 26.4
    member standing page, then the semester report and chapter history.

- **2026-12-25 — Phase 25 screens walked through signed in on the LOCAL
  database; three faults found and fixed** (user "yes"). Made-up people
  only; no email service is connected locally, so nothing was sent.
  - **Every device showed as "Unknown device".** Sign-in and session
    refresh happen on the server, so the auth server recorded the
    server's own name ("node"). `lib/supabase/server.ts` and
    `middleware.ts` now pass the browser's User-Agent on. Sessions made
    before this keep "Unknown device" until they next refresh.
  - **Changing the password signed this device out too**, though the
    screen said it stays. The auth server ends every session when a
    password is set through the admin API. The action now signs this
    browser straight back in. The "Sign out my other devices" tick box
    is gone: other devices are always signed out, and the form says so.
  - **An invite link accepted an email marked "no longer used".** An
    invite made without another email is addressed to the school email,
    and that address was accepted whatever its mark; the invite window on
    a member's profile also listed it. `acceptedInviteEmails` now drops
    marked emails (unit test added), the profile passes the marks to the
    window, and when no email is in use the window asks for the one they
    use now.
  - Seen working after the fixes: devices named ("Chrome on Windows",
    "Safari on iPhone"), one signed out; password change refuses a wrong
    current password, a mismatch and the same password, then signs the
    other devices out and keeps this one; primary / no longer used / in
    use again on My profile and in the officer's Edit window; platform
    Email settings say "Not ready to send", switch saves, wording editor
    refuses a message without `{link}`, saves, and goes back to the
    original; a chapter admin cannot open platform settings.
  - Not checked: sending a real email (invite, declined note, digest),
    the "Email the invite" buttons (hidden without a service), phone
    width. Open question for the owner: both of a person's emails can be
    marked "no longer used", leaving the site nowhere to write.
  - Checks: `npm run check` 654 tests. Offline suite not re-run (no SQL
    changed). Not in production; not pushed.

- **2026-12-25 — Phase 25 branch pulled down; its four migrations
  (`20261224000001`–`04`) applied to the LOCAL database only; types
  regenerated.** No renumbering needed: production ends at
  `20261222000008`, and the branch already starts from current `main`.
  - `lib/supabase/types.ts` had not been regenerated on this branch (the
    new columns and the four session functions were missing); the code
    gets by with casts in `dal/site-email.ts`, `dal/platform-settings.ts`
    and `dal/account.ts`. Types now match the local database; the casts
    are still there.
  - Checks: `npm run check` 653 tests; `npm run test:rls` 45. Offline
    suite not re-run here. Not in production. Not looked at signed in.

- **2026-12-24 — Phase 25.4: primary email, and emails no longer used —
  MIGRATION NOT YET PUSHED.** User: "The user should be able to designate
  their primary email or if an email is old and no longer used. Not sure
  they should be able to delete an email."
  `supabase/migrations/20261224000004_person_email_preferences.sql`:
  `persons.primary_email` ('school' | 'personal' | null),
  `school_email_inactive`, `personal_email_inactive`; a check stops the
  primary being one marked as no longer used.
  - My profile → "Which email should we use?": each email with "Make
    primary" and "No longer used" / "In use again"
    (`components/profile/email-choices.tsx`). Nothing is deleted here: a
    marked email stays on the profile, struck through. The same controls
    are in the officer's Edit member window, for someone who cannot sign
    in to do it themselves. A member's profile shows "· Primary" or
    "· No longer used" beside each email.
  - What the choices change (`lib/utils/person-emails.ts`): invite emails
    go to the emails in use, primary first, never to one marked as no
    longer used; an invite link no longer accepts a marked email (it
    would become the sign-in email); the reminder digest goes to the
    primary email, else as before (personal, then school).
  - Not changed: the personal email can still be cleared or replaced by
    its owner as before (that field was already editable); the school
    email still needs an officer. Housing contracts still read the
    personal email.
  - Checks: offline RLS suite 1152/1152 (9 new); `npm run check` green
    (7 new unit tests); sample-data screenshots, desktop and phone. NOT
    checked: signed in.

- **2026-12-24 — Phase 25.3: the platform admin can edit what the emails
  say — MIGRATION NOT YET PUSHED.** User: "Where emails can be toggled
  off. Can there be a way to edit what the email says?"
  `supabase/migrations/20261224000003_email_templates.sql`
  (`platform_settings.email_templates`; a kind that is absent uses the
  wording built into the app).
  - Under each switch in Platform admin → Settings → Email: "Edit what it
    says" opens the subject, the message, the words in braces it can fill
    in (`{first_name}`, `{name}`, `{group}`, `{product}`, `{link}`,
    `{days}` for the invite; `{group}`, `{product}` for the declined
    note), and a preview with made-up names. "Use the original wording"
    puts the built-in text back.
  - Checked before saving, in the editor and again in the action
    (`emailTemplateProblem`): a subject and a message, the invite must
    contain `{link}`, no unknown word in braces, length limits.
  - Messages are plain text; the sent page version has a paragraph per
    blank line and the link made clickable (`renderEmail`).
  - Also settled: an invite goes to both emails on a profile (user:
    "Send to both").
  - Checks: offline RLS suite green (2 new); `npm run check` green
    (6 new unit tests); sample-data screenshot. NOT checked: a real send.

- **2026-12-24 — Phase 25.2: platform email settings, invites by email,
  a note for declined requests — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261224000002_platform_email_settings.sql`.
  User decisions: a platform email setting with a switch per kind
  ("Email hasn't been setup yet and so I don't want to get errors"); the
  declined note is part of the same settings; bulk invites: "Admin should
  pick who … with an option for everyone"; the declined note is a "fixed
  neutral message"; the alumni-group join link waits.
  - Platform admin → Settings → "Email": two switches, both off to start
    (`platform_settings.email_options`): invite emails, declined request
    emails. The card says whether the site is ready to send.
  - Nothing is sent, and no send button appears, unless the switch is on
    AND `RESEND_API_KEY` and `NEXT_PUBLIC_APP_URL` are both set
    (`canSendEmail` in `lib/utils/site-email.ts`,
    `getSendableEmailsDal`). Actions check again; a failed send is
    reported as "not sent", never thrown.
  - Members page: "Email invites" opens a list of everyone who has not
    signed in; nobody is ticked to start, "Everyone who has not signed
    in" ticks all. Each picked person gets a fresh link at the emails on
    their profile (both, when there are two). The single invite window
    gains "Email the invite" beside copying a link.
    `actions/members/email-member-invites.action.ts`,
    `actions/utils/send-invite-email.ts`,
    `components/members/email-invites-dialog.tsx`. 100 people a time.
  - `claim_tokens.emailed_at` records a link that was emailed;
    `get_member_login_states` returns it and the bulk list shows it.
  - Requests to join: with invite emails on, linking a request emails
    the link to the address the person gave; with declined emails on,
    declining sends the fixed note, which gives no reason and never says
    whether a profile matched.
  - Checks: offline RLS suite 1141/1141 (9 new); `npm run check` green
    (unit tests for the switches and both messages); sample-data
    screenshots. NOT checked: a real send (no key here, and the dev
    database holds the real roster: never test sends outside the test
    chapter); the sender address is still the placeholder in
    `lib/constants/notifications.ts`.

- **2026-12-24 — Phase 25.1: password change and signed-in devices —
  MIGRATION NOT YET PUSHED.** First step of `docs/FUTURE.md` group 1, on
  branch `claude/sign-in-and-email`.
  `supabase/migrations/20261224000001_my_devices.sql`.
  - My settings → "Password": current password, new one twice, and
    "Sign out my other devices" (ticked by default; user: "it should
    also offer sign out my other devices"). The current password is
    checked server-side with the throwaway client; the new one is set
    through the auth admin API. `changePassword` in
    `actions/account.action.ts`, `components/my-settings/password-card.tsx`.
  - My settings → "Devices" (user: "Is there a list of connected devices
    … let's add that"): each sign-in on the account as "Chrome on
    Windows", when it was last used and when it signed in, "This device"
    marked, a "Sign out" per device and "Sign out all others".
    `get_my_sessions()`, `end_my_session(id)` (never this device),
    `end_my_other_sessions()` read and delete only the caller's own rows
    in `auth.sessions`, which the API does not expose.
    `lib/utils/devices.ts` (+ tests), `components/my-settings/devices-card.tsx`.
    No IP address or location is shown.
  - Recovery links now put the old sign-in out: `acceptInvite` calls
    `end_all_sessions(user)` (service role only) after a recovery.
  - Checks: offline RLS suite 1132/1132 (15 new,
    `zz_my_devices.test.sql`; `auth.sessions` added to the test
    bootstrap); `npm run check` green; sample-data screenshots, desktop
    and phone. NOT checked: anything against real Supabase auth — that a
    function owned by `postgres` may delete from `auth.sessions` on the
    hosted project, and how soon a signed-out device is actually put out
    (it should be on its next request). Try both on the local database
    first.

- **2026-12-23 — Phase 24 screens walked through signed in on the LOCAL
  database; three faults found and fixed** (user "yes"). Made-up people
  only ("Pat Roster", "Alex Alum"); nothing emailed, by design.
  - **Invite links did not open** ("This invitation didn't work" for a
    good link). `claim_tokens` has two links to `persons` (`person_id`,
    `created_by`), so the lookup's `persons(...)` embed was ambiguous and
    failed. Named the relationship in `getClaimTokenDal`. **`main` has the
    same lookup and the same two links, so invite links on the live site
    are very likely broken until this reaches `main`.**
  - **Changing the sign-in email signed the person out on every device.**
    The password probe in `isPasswordCorrectDal` ended with a global
    sign-out; now `scope: 'local'`.
  - **The invite page signed in from the browser**, which the page's
    content policy blocks on the local stack; it now signs in through
    `POST /api/auth/login` like the sign-in page.
  - Seen working after the fixes: invite link from the Members page →
    wrong email refused → account made → lands signed in; link used twice
    says "already used"; join link on → request sent signed out (trap
    field hidden) → admins notified → suggested profile → linked, invite
    link shown; recovery button only for a platform admin, blocked until
    the box is ticked, old email stops working, member and other admins
    notified; sign-in email change refuses a wrong password and keeps the
    session.
  - Not checked: "I already have an account", declining a request, making
    a new join address, phone width.
  - Checks: `npm run check` 624 tests. Not in production; not pushed.
- **2026-12-23 — main merged in (meetings fixes, feedback, calendar sync,
  seed); the five Phase 24 migrations renumbered to `20261222000004`–`08`;
  applied to the LOCAL database only; types regenerated** (user "yes").
  `…03` was taken by the calendar feed already in production; the five
  files were in no database. Old → new: 03 member_invites → 04, 04
  join_requests → 05, 05 join_request_notice → 06, 06 account_recovery →
  07, 07 recovery_platform_admin_only → 08.
  - Public key: none of the eight Phase 24 functions is executable by
    `anon` (confirmed locally). `person_login_state`, `get_join_link_info`
    and `submit_join_request` are closed to signed-in callers too (the
    server calls them).
  - Checks: `npm run check` 624 tests; `npm run test:rls` 45; offline suite
    1117 passed, 0 failed, both modes. Not in production. Not looked at in
    the app.

- **2026-12-23 — `docs/FUTURE.md` added** (user request): a list of
  possible future projects. Ideas only; nothing in it is to be built
  until it moves into this plan or the user asks. Docs only, no checks
  run.

- **2026-12-23 — Phase 24.4b: recovery links are for platform admins
  only — MIGRATION NOT YET PUSHED.** User decision ("let's keep it to
  platform admins for now").
  `supabase/migrations/20261222000008_recovery_platform_admin_only.sql`:
  `issue_recovery_link` requires `is_platform_admin()`;
  `get_member_login_states` and `issue_member_invite` also answer a
  platform admin (who browses groups without being an admin of them).
  The action asserts platform admin; the "Sign-in recovery" button on a
  member's profile shows only to platform admins. Chapter admins keep
  the invite link for members who have never signed in. The member and
  the group's admins are still told when a link is made. Checks: offline
  RLS suite 1088/1088 (4 new); `npm run check` green. NOT checked:
  signed in.

- **2026-12-23 — Phase 24.4: members who lost the email on their
  account — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261222000007_account_recovery.sql`.
  - Still signed in: My settings → "Sign-in email" shows the email they
    sign in with and lets them change it (new email twice + their
    password, checked server-side with a throwaway client; set through
    the auth admin API, no confirmation email). `actions/account.action.ts`,
    `dal/account.ts`, `components/my-settings/sign-in-email-card.tsx`.
  - Locked out: a group admin makes a recovery link from the member's
    profile ("Sign-in recovery"; `components/members/sign-in-help.tsx`,
    which shows "Invite link" instead for someone who never signed in).
    `claim_tokens.kind` (`invite` | `recovery`),
    `issue_recovery_link(group, person, email)`: admins only, not for
    yourself, only for a current member who has signed in, new email
    required, 3 days, single use, replaces earlier open links. Accepting
    it (`acceptInvite`) sets that email and a new password on the
    member's existing account; only the email the admin typed is
    accepted. `claimRecord` refuses recovery links.
  - Safeguards, since whoever uses the link takes over the sign-in: the
    admin must tick "I have checked this is <name>"; the member and the
    group's other admins get a notification (`account_recovery`, service
    role) each time a link is made; the token row records who made it.
  - Defaults the user can overrule: chapter admins (not only platform
    admins) may make recovery links.
  - Checks: offline RLS suite 1084/1084 (10 new,
    `zz_member_recovery.test.sql`); `npm run check` green; sample-data
    screenshots. NOT checked: anything that calls Supabase auth (the
    password check, changing an email, accepting a recovery link) — try
    in the test tenant first. Not done: signing the old sessions out
    when a recovery link is used.

- **2026-12-23 — Phase 24.3: admins are notified of a request to join —
  MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261222000006_join_request_notice.sql`
  (`get_join_link_info` also returns the group id; `submit_join_request`
  answers `again` for an email that already has a request waiting).
  `notifyJoinRequest` (service role, addressed to the group, to its
  full-access members; type `join_request`; links to
  `/members/requests`; the title names nobody, since the text comes from
  a public form). Repeat requests from one email do not notify again;
  several requests collapse into one line in the bell. Checks: offline
  RLS suite 1074/1074; `npm run check` green. NOT checked: the
  notification actually arriving (needs the hosted database).

- **2026-12-22 — Phase 24.2: the group's open join link and requests to
  join — MIGRATION NOT YET PUSHED.** Branch `claude/member-invites`.
  `supabase/migrations/20261222000005_join_requests.sql`.
  - For members and alumni who cannot be reached by an email on file.
    Admins turn on one shared link (`/join/<token>`, public). The visitor
    fills in a form (name, current email, and whatever they remember) and
    is told only "an officer will review this" — never whether a profile
    matched. No account is made at this point.
  - Admins review at `/members/requests` (linked from the Members page,
    with a count): each request shows up to three roster profiles nobody
    has signed in to, scored and with reasons, plus a roster search; they
    link it to a profile or decline. Linking issues a 24.1 invite link
    addressed to the email the person gave, which the admin sends.
  - **User decisions:** only chapter admins decide; a request can only be
    linked to an existing profile or declined (never makes a profile);
    every request waits for an admin, however strong the match.
  - `group_join_links`, `join_requests` (select: group admins; no direct
    writes); `set_join_link`, `decide_join_request` (admins),
    `get_join_link_info`, `submit_join_request` (service role; 30 requests
    a day per link, one waiting request per email, hidden robot field).
    Scoring is pure TypeScript: `lib/utils/join-requests.ts` (+ tests).
    `dal/join-requests.ts`, `actions/members/join-requests.action.ts`,
    `components/join/join-request-form.tsx`,
    `components/members/join-requests-manager.tsx`; `/join/` added to the
    public paths in `middleware.ts`.
  - Changed from the design discussed: the visitor does not create an
    account before asking (fewer stray accounts; the email is proven when
    they use the link sent to it). **Confirmed by the user 2026-12-22.**
  - Checks: offline RLS suite 1073/1073 (21 new,
    `zz_member_join_requests.test.sql`); `npm run check` green;
    sample-data screenshots. NOT checked: signed in; the public form
    against the hosted database.
  - Not built: telling the person they were declined; an email sent by
    the site (admins still copy links by hand).

- **2026-12-22 — Phase 24.1: invite members whose profile already
  exists — MIGRATION NOT YET PUSHED.** Branch `claude/member-invites`
  (from `claude/calendar-sync`).
  `supabase/migrations/20261222000004_member_invites.sql`.
  - Problem: a roster profile nobody can sign in to (no login, or a
    login the roster import made whose password was never given out) had
    no way in: admins could not see which profiles those were, could not
    re-issue a link ("already a member"), and the link took one email only.
  - `get_member_login_states(group)` (admins only: none / never /
    signed_in + open invite), `issue_member_invite(group, person, email?)`
    (admins; refuses someone who has signed in; earlier unused links for
    the person expire), `person_login_state` (service role).
  - Accepting: new `acceptInvite` action. The link plus one of the
    invite's email / the profile's school email / personal email makes
    the account server-side (no confirmation email), or hands over a
    never-used import login (email + password set). A login that has
    been used is never touched. The existing-account path
    (`claimRecord`) accepts the same three emails.
  - UI: Members page, admins only: "Has not signed in" under the name, a
    filter with a count, and an "Invite link" button per row
    (`components/members/send-invite-dialog.tsx`). Nothing is emailed.
  - Checks: offline RLS suite 1052/1052 (15 new,
    `zz_member_invites.test.sql`; `auth.users.last_sign_in_at` added to
    the test bootstrap); `npm run check` green; sample-data screenshots.
    NOT checked: `acceptInvite` end to end (it calls Supabase's auth
    admin API: create user, update user, delete user) — test with a
    test-tenant profile before using on a real member.
  - **User decisions for 24.2 (the chapter's open link for alumni):**
    only chapter admins approve; every alumnus is assumed to be in the
    roster already, so no "create a new profile" from a request; build
    after 24.1. Open: whether an exact stored-email match links without
    approval (the user's "no" was ambiguous — ask).
- **2026-12-23 — Phase 23.1 "Sync to my calendar" dialog looked at signed
  in (user: "chrome is back, do the screen check"); nothing changed in
  code.** Production build on :3101, local database, as Test Officer, at
  desktop width.
  - Worked: the button on the Events page; "You do not have a calendar
    link yet" → Make my link; the three ways to add it (Google opens
    `calendar.google.com/calendar/render?cid=webcal://…` in a new tab,
    Apple is a `webcal://` link, Copy link shows "Copied"); the token is
    never shown as text; the link answered 200 with events; "Make a new
    link" asks first ("A new link stops the old one working"), then the old
    link answered 404 and the new one 200.
  - Noticed, small: in a short window (about 700px high) the confirmation's
    two buttons sit below the dialog's footer until you scroll inside it.
  - Not tried: the Google and Apple buttons were not followed (they would
    hand a local link to an outside service); a real calendar subscribing;
    **the Events toolbar on phones (23.1b)** — the test browser window
    would not go narrow and the app refuses to load in a frame.

- **2026-12-23 — Phase 23.1 personal calendar link checked over HTTP on
  the local database (user "yes"); the SCREENS were not looked at** (the
  Chrome extension was not connected). Nothing changed in code. Production
  build on :3101; tokens set by SQL for local test people.
  - Worked: a member's link answers 200 `text/calendar`, with and without
    `.ics`; an unknown token and a malformed one answer 404; the feed has
    the group's events inside the window (one 10 days ago, one in 2 days;
    the July seed events are older than 60 days and left out) plus the
    requirement deadlines; an event carries title, time, place, category,
    description and a link back to the app; a member's feed leaves out
    another group's event, which the feed of someone in that group has; a
    person in no group gets an empty calendar; after the token is replaced
    the old link answers 404.
  - Not tried: the "Sync to my calendar" dialog (making a link, copy,
    Google / Apple buttons, new link with confirmation), the Events toolbar
    on phones, a real calendar app subscribing.
  - Local hand changes: tokens for Test Member, Test Admin and Test
    Outsider; two seeded events moved in time; one made-up housing corp
    event (`npm run db:local:reset` clears them).

- **2026-12-23 — main merged in; the calendar feed migration renumbered to
  `20261222000003`; applied to the LOCAL database only; types
  regenerated** (user "yes"). `20261222000002` was taken by the feedback
  follow-up already in production; the calendar file was in no database.
  `get_calendar_feed` is callable by the service role only (confirmed
  locally). Checks: `npm run check` 611 tests; `npm run test:rls` 45;
  offline suite 1066 passed, 0 failed, both modes. Not in production. Not
  looked at in the app.

- **2026-12-22 — Phase 23.1b: Events toolbar on phones** (user request).
  "Sync" is a button beside the Events title; New event sits left of
  the Upcoming / Week / Month switch (a plus sign alone under 390px
  wide); the category filter is not shown on phones. Desktop unchanged.
  **User decision:** the one-way subscription link is enough; no Google
  sign-in that writes to calendars. Checks: `npm run check` green;
  sample-data screenshot.

- **2026-12-22 — Phase 23.1: events in Google / Apple Calendar —
  MIGRATION NOT YET PUSHED.** Branch `claude/calendar-sync` (from
  `claude/feedback`). `supabase/migrations/20261222000003_calendar_feed_events.sql`.
  User request: calendar events sync to Google or Apple Calendar,
  "some details of the meeting without the functionality".
  - How: a subscription link, not a Google/Apple sign-in. Each person's
    existing private link (`notification_preferences.calendar_feed_token`,
    `/api/calendar/[token]`, until now requirement deadlines only) also
    carries the events of every group they are in now. One-way; the
    calendar app re-reads it on its own schedule.
  - Each entry: title, start and end (1 hour when no end), place,
    category and group, the description, and a link to the event in the
    app. Nothing else: no agenda, minutes, attendance or votes.
  - `get_calendar_feed(token)` (service role only; events from 60 days
    back to 2 years ahead, groups the person is in now).
    `lib/utils/calendar-feed.ts` (+ tests), `lib/utils/ics.ts` gained
    timed entries, LOCATION, DTSTAMP and line folding,
    `dal/calendar-feed.ts`.
  - UI: "Sync to my calendar" on the Events page
    (`components/events/calendar-sync.tsx`): Add to Google, Add to Apple,
    copy link, make a new link.
  - Checks: offline RLS suite 1037/1037 (10 new,
    `zz_personal_calendar_feed.test.sql`); `npm run check` green;
    sample-data screenshots. NOT checked: signed in; a real Google or
    Apple Calendar subscribing to the link (needs the deployed site and
    `NEXT_PUBLIC_APP_URL` set there).
  - Not built: writing to a calendar through a Google sign-in; a choice
    of which groups or categories to include; RSVP from the calendar.
- **2026-12-23 — The seed gives people offices (user: "make the seed give
  people offices").** `scripts/seed-dev.ts`: a persona's membership can name
  a standard office (`office: 'presiding_officer'`), held for the group's
  active term. Test Officer is President of the chapter and of the alumni
  chapter; Test Admin is President of the housing corp and, on purpose,
  holds no office in the chapter (the "admin who is not an officer"
  persona); Test Member stays a plain member. Local data only, no schema
  change, production untouched. Checked: local database rebuilt and
  reseeded, three assignments for Fall 2026, a second run adds none;
  `npm run check` and `npm run test:rls` pass. Not looked at in the app.

- **2026-12-23 — Phase 22.1 feedback walked through signed in (user
  "yes"); nothing changed in code.** Production build on :3101, local
  database, as a plain member and as the platform admin.
  - Worked: the Feedback button and panel on a group page; sending a bug
    (thank-you screen, "Send another"); the row recorded the sender, their
    role, the group, the page and the browser; a member opening
    `/platform-admin/feedback` is sent back to their dashboard; the
    platform admin's menu shows the count of new feedback; the list, the
    detail dialog, setting a status and a note; counts and badge follow;
    sending from a page outside any group ("Outside a chapter"); the status
    tabs and the kind filter.
  - Noticed, not a defect: after Save the list takes a couple of seconds
    to show the new status, with nothing on screen in between.
  - Not tried: the 20-a-day limit, phone width (floating button), the
    chapter filter, the national page, a person in several groups.
  - Two made-up feedback rows are left in the local database.

- **2026-12-23 — The feedback functions are no longer callable with the
  public key** (user "yes"). Migration
  `20261222000002_feedback_functions_no_public_key.sql`: `submit_feedback`,
  `update_feedback`, `get_platform_feedback` revoked from `PUBLIC, anon`,
  granted to `authenticated`. Each already refused a caller who was not
  signed in (or not a platform admin), so nothing was exposed; this closes
  the finding in the entry below. LOCAL database only, not in production.
  Checks: locally `anon` cannot execute any of the three and
  `authenticated` can; offline suite 1056 passed, 0 failed, both modes (2
  new in `zz_platform_feedback.test.sql`); `npm run test:rls` 45;
  `npm run check` passes; types unchanged.

- **2026-12-23 — main merged in again (the seed fix, PR #11); migration
  `20261222000001` applied to the LOCAL database only; types regenerated**
  (user "yes"). `lib/supabase/types.ts` now has `platform_feedback` and
  its three functions (`dal/feedback.ts` still goes through `untyped`).
  Checks: `npm run check` 604 tests; `npm run test:rls` 45; offline suite
  1054 passed, 0 failed, both modes.
  - **Found, NOT fixed:** `submit_feedback`, `update_feedback` and
    `get_platform_feedback` are revoked from PUBLIC only, so all three are
    executable by `anon` (confirmed locally with
    `has_function_privilege`). CLAUDE.md recurring finding 7.
  - Not in production. Not looked at in the app.

- **2026-12-23 — Branch brought up to date with main** (user request), by
  merging the current `claude/meeting-minutes`, which holds main and the
  renumbered meeting migrations (19–30). Conflicts: this ledger and the
  two layouts (feedback rail kept, `relative` on `<main>` kept). Also
  fixed `zz_meeting_votes.test.sql`, which called the now-internal
  `motion_passes` while signed in as a member and failed on the meetings
  branch too. Offline RLS suite and `npm run check` green.

- **2026-12-22 — Phase 22.1c: feedback outside a group.** The form no
  longer needs a group (`groupId` prop, null outside one). A floating
  "Feedback" button on the chapter chooser (`/home`), the group chooser
  (`/[code]`) and the national page; the rail on platform admin pages
  (the floating button there on phones). Such notes are listed as
  "Outside a chapter". No schema change. Checks: `npm run check` green;
  sample-data screenshot of the platform admin rail only. NOT checked:
  signed in; the chooser pages were not rendered here.

- **2026-12-22 — Phase 22.1b: count of new feedback in the platform admin
  menu.** `countNewFeedbackDal` (RLS-scoped count of status `new`), shown
  beside "Feedback" in `PlatformNav` / `PlatformNavBar`; it drops as
  items are given another status. No schema change. Checks: `npm run
  check` green; sample-data screenshot. NOT checked: signed in.

- **2026-12-22 — Phase 22.1: feedback to the platform admin — MIGRATION
  NOT YET PUSHED.** Branch `claude/feedback` (from `claude/meeting-minutes`).
  `supabase/migrations/20261222000001_platform_feedback.sql`.
  - Decisions (user): one-way (the sender sees no status and gets no
    reply); only platform admins read it, not chapter admins; no
    screenshots in the first version.
  - `platform_feedback` (kind idea / friction / bug, message, page, the
    sender's group and roles there, status new / planned / in_progress /
    done / wont_do, admin notes). RLS: select for platform admins only;
    no direct writes. `submit_feedback` (any member; group and roles
    taken from the database; 20 a day per person), `update_feedback` and
    `get_platform_feedback` (platform admins).
  - App: a Feedback rail on the right edge of every group page that
    opens into a panel (`components/layout/feedback-panel.tsx`); on
    phones an icon in the top bar. `/platform-admin/feedback`: list with
    status tabs and kind / chapter filters, detail window with status and
    notes (`components/platform-admin/feedback-manager.tsx`).
    `lib/utils/feedback.ts` (+ tests), `dal/feedback.ts`,
    `actions/feedback.action.ts`.
  - Checks: offline RLS suite 1027/1027 (21 new,
    `zz_platform_feedback.test.sql`); `npm run check` green; sample-data
    screenshots. NOT checked: signed in, hosted DB. Not built: the panel
    on pages outside a group (/home, platform admin), a count of new
    feedback in the platform admin nav.
- **2026-12-22 — Seed no longer makes duplicate positions (user: "remove
  the seed's duplicate positions").** `scripts/seed-dev.ts` created
  President / Rush Chair / House Manager in the chapter under hyphenated
  slugs, next to the standard offices every new group gets from
  `20261221000011` (underscore slugs): two Presidents, both presiding, two
  House Managers, and a Rush Chair beside Recruitment Chair. The seed's
  block is removed; nothing referenced those rows. Local data only, no
  schema change, production untouched. Checked: local database rebuilt and
  reseeded, the chapter has the 8 standard offices and no title twice;
  `npm run check` passes. Still open: the seed gives nobody an office.

- **2026-12-22 — Closed sections: no exception for the people who take the
  minutes (user: "they need to be marked present to read those
  sections").** Migration `20261221000030_closed_sections_only_for_the_room.sql`
  re-creates `can_read_closed_sections`: from the call to order on, a
  closed section is read by its closed audience only (marked present, or
  the chosen statuses / subgroup where a kind of meeting is set up that
  way). The presiding officer, the minutes office and the person handed
  the minutes get no pass; they are marked present at roll call and write
  the closed section from then on. This replaces the interpretation noted
  in the entry below. Before the call to order nothing changed. Tests
  updated (`zz_meeting_minutes`, `zz_minutes_closed_admin`): offline suite
  1033 passed, 0 failed, both modes; `npm run check` passes. Not looked at
  in the app.

- **2026-12-22 — Phase 21 walkthrough findings 1–5 fixed; closed sections
  are no longer open to an admin who was not in the room (user: "Yes fix 1
  2 4 and 5. No, a chapter admin cannot read the closed section if they
  weren't in the room.").** Local database only; migration
  `20261221000029` is NOT in production (nor are 19–28).
  - **Closed sections (finding 3, the owner's rule).** Migration
    `20261221000029_closed_sections_not_for_absent_admins.sql`. From the
    call to order on, a closed section is read by its closed audience
    (present / statuses / subgroup) and by the people whose job the minutes
    are: the presiding officer, the holder of the office that takes them,
    and the person handed this meeting. An admin outside those still writes
    the open sections, ends the meeting and publishes, but: `save_minutes`
    leaves closed sections alone, `motion_for_writing` refuses a closed
    motion, `save_meeting_agenda` keeps a closed section closed with its
    items (no opening, emptying, removing, or moving an item out), and
    `set_minutes_taker` refuses to hand on the minutes of a started meeting
    with a closed section (being handed them opens it). Before the call to
    order nothing changed: the agenda's writers build closed items.
    **Interpretation to confirm with the owner:** the presiding officer and
    the note-taker keep reading closed sections even if not marked present.
    Both editors show such a section as locked instead of empty fields.
  - **1.** The page's scrolling area is now `relative` (group layout and
    platform-admin layout), so hidden radio inputs no longer sit against
    the whole document and a click cannot scroll the window to blank. This
    covers every `sr-only` input in the app, not only the motion buttons.
  - **2.** A member gets the check-in box on the meeting's own page (agenda
    and minutes views), not only in the calendar pop-up.
  - **4.** The publish dialog counts a decided motion or an approval as
    something written, and skips closed sections the publisher cannot read.
  - **5.** The hand-count result line is always there (no jumping Save
    button); an abstain count of 0 comes back as 0; a member sees who was
    handed the minutes (`get_meeting_minutes` now sends `note_taker` to the
    whole group); the agenda says "What was on the table" / "on the agenda"
    once the meeting is called to order; "End meeting" asks first.
  - Checks: `npm run check` (598 tests); offline suite 1031 passed, 0
    failed, both modes (19 new in `zz_minutes_closed_admin.test.sql`);
    `npm run test:rls` 45; types unchanged. In the app (local, :3101): an
    absent admin saw the closed section locked in both editors with no
    closed text; a real click on "Counted by hand" stayed in place; the
    publish dialog no longer listed the section with a decided motion; a
    member saw the check-in box and "Test Officer (this meeting)".
  - Not tried in the app: an absent admin actually saving/publishing (the
    database tests cover it); phone width. Still open from the walkthrough:
    the seed's duplicate positions and no seeded office holder.
  - Local database was rebuilt and reseeded; one seeded meeting was changed
    by hand for the check (`npm run db:local:reset` clears it).

- **2026-12-22 — Phase 21 walked through signed in (user "yes"); nothing
  changed in code.** Production build on :3101, local database, as admin,
  presiding officer, a plain member handed the minutes, and a plain member
  who was absent.
  - Worked: Settings → Minutes (per-category card, deadline, request
    window, late rule, template list); the agenda made with the meeting;
    editing it (items, a closed section, planned votes); a member's request
    for time and the officer adding it; handing the minutes to a member for
    one meeting (they were notified); roll call, quorum, "roll call taken",
    a late arrival with its time; a hand-counted motion; an in-app vote
    limited to those present (the absent admin could not vote, could once
    marked present; closed and counted 2–1); end meeting; publish refused
    before adjournment; publish; the absent member saw "closed session
    held" plus the released result and never the closed notes, on screen
    and in the PDF; approval "as corrected" at the next meeting, which
    locks the minutes; a later dated correction; the PDF before approval
    (watermark) and after. No server errors.
  - **Found, NOT fixed:**
    1. Choosing "Counted by hand" or "Vote in the app" on a motion scrolls
       the whole window to a blank screen. The hidden radio inputs
       (`sr-only`, `meeting-motions.tsx`) are positioned against the page,
       not their label, so focusing one scrolls the page past the app.
    2. A member cannot check in from a meeting's page. The officer's
       screen says "Members open this event and type it in", but an event
       with an agenda shows the agenda, not the code box added on main
       today (only the calendar pop-up has it).
    3. An admin who was absent can read the closed-section notes in the
       draft editor (every admin can write minutes). Decision 4 says
       closed notes go to the closed audience only: needs the owner's call.
    4. The publish dialog lists "New business" under "nothing is written"
       when it holds two decided motions and no free notes.
    5. Small: the Save button moves when the result line appears under a
       hand count; an abstain count of 0 comes back empty; a member's view
       still says "minutes taken by the presiding officer" after a
       hand-over, and "it may still change before the meeting" after the
       meeting has ended; "End meeting" acts at once with no confirmation.
  - Seed, local only: since Phase 20 the test chapter has two Presidents
    and two House Managers (the seed's own and the core offices), both
    Presidents marked presiding, and nobody holds an office.
  - Not tried: executive board meetings and the other audiences (statuses,
    subgroup), secret ballots, voice votes, polls and requirement changes
    as agenda votes, custom templates, taking published minutes back to a
    draft, undoing an approval, the deadline hand-over and reminders, a
    presiding officer who is not an admin, the housing corporation, phone
    width.
  - Local database changed by hand for this: Test Officer made President,
    Test Outsider added to the chapter, the first test meeting's scheduled
    time moved two hours earlier. `npm run db:local:reset` clears it.

- **2026-12-22 — Phase 21's functions closed to the public key (user
  "yes") — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000028_meeting_functions_no_public_key.sql`.
  - 69 functions defined by `…000019`–`…000027` were callable by someone
    not signed in. Now none is.
  - 20 are closed to signed-in people as well: 10 internal helpers
    (among them `run_minutes_reminders`, service role only) and 10
    trigger functions. No policy, view or caller-rights function refers
    to them.
  - 49 stay open to signed-in people: the 46 the migrations granted on
    purpose, `can_run_event` and `get_event_roster` (from `…000014`,
    redefined here), and `motion_passes` (plain arithmetic, and the
    offline tests call it directly).
  - Checked: local database rebuilt from scratch with all 28 migrations
    and seeded; offline suite 1012 passed, 0 failed, both modes (3 new
    assertions; the reminder test that failed now passes);
    `npm run check` (597); `npm run test:rls` (45); types unchanged.
  - Not looked at: the functions of earlier phases that the app calls.
    `…000017` closed Phase 20's internal ones only, so user-facing ones
    from before Phase 21 can still be called with the public key and rely
    on their own checks of who is calling.
  - Still not done: `dal/meetings.ts` goes through `untyped`; nothing
    tried in the running app.

- **2026-12-22 — Main merged into the Phase 21 branch; its nine
  migrations renumbered `…000019`–`…000027` (user "yes") — NOT PUSHED TO
  PRODUCTION.**
  - Why renumbered: the branch's `…000017` and `…000018` had the same
    numbers as two migrations that went to production from main today.
    Production would have skipped them as already applied. The files were
    already on GitHub, but in no database but the local one, so this
    one-time rename breaks no history. Contents unchanged; references in
    this ledger and in code comments follow the new numbers.
  - Merge: two conflicts (this ledger; the event page, which keeps both
    the agenda/minutes views and the member check-in box). One call in
    `dal/events.ts` used the `untyped` helper main had removed.
  - Types regenerated from the local schema through `…000027`.
  - Checked: migrations apply locally on top of main's 18;
    `npm run check` (597 tests).
  - **Found, NOT fixed:** offline suite 1008 passed, 1 failed, both modes:
    "a signed-in member cannot run the reminders". Phase 21's migrations
    use `REVOKE … FROM PUBLIC` alone (CLAUDE.md finding 7), so all 59 of
    its functions are callable with the public key by someone not signed
    in, and its internal ones (`run_minutes_reminders`, trigger functions,
    helpers) by any signed-in person too. Needs a migration `…000028`.
  - Not done: `dal/meetings.ts` still goes through `untyped`; nothing was
    tried in the running app.

- **2026-12-22 — Decision: no "vote opened" notification.** Members voting
  at a meeting are in the room and see the vote on their agenda screen
  within seconds; a notification is not wanted (user decision). Do not
  build it. With this, Phase 21 is complete.

- **2026-12-22 — Phase 21.7: minutes as a PDF.** No schema change.
  - `/[code]/[group]/events/[id]/minutes` (route group `(print)`, outside
    the app frame): the published minutes as a letter-size document,
    headed with the organization's public (legal) name, with page
    numbers and "Respectfully submitted". "Export PDF" on the published
    minutes opens it; the browser's print dialog saves the PDF (no PDF
    library added).
  - Until approved: a line under the title and a "Not yet approved"
    watermark on every page. Once approved: which meeting approved them,
    and the dated corrections.
  - Closed sessions are named but their notes are left out of the
    document, whoever exports it; only what was released is printed.
  - Only published minutes can be exported, by the people who can read
    them. `components/events/minutes-document.tsx`, `print-button.tsx`.
  - Checks: `npm run check` green; PDFs made from sample data with
    headless Chromium and read (unapproved and approved). NOT checked:
    signed in, Safari/Firefox print output.

- **2026-12-22 — Phase 21.5b: the approval item shows what waits —
  MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000027_minutes_waiting.sql`.
  - `get_minutes_waiting(event)`, for everyone who sees the agenda: the
    published, unapproved minutes of earlier meetings of the same kind
    (with a link for those who may read them), and earlier meetings held
    but not published in time. Not limited to the term: the last minutes
    of one term wait for the first meeting of the next. A backlog is
    approved set by set at any later meeting.
  - Shown on the agenda's approval item, on the note-taker's approval
    section, and in the published minutes ("The minutes of … were not
    published in time to be approved"), fixed as of adjournment.
  - Checks: offline RLS suite 1006/1006 (7 new,
    `zz_minutes_waiting.test.sql`); `npm run check` green; sample-data
    screenshots. NOT checked: signed in, hosted DB.

- **2026-12-22 — Phase 21.6: publishing deadline and reminders — MIGRATION
  NOT YET PUSHED.**
  `supabase/migrations/20261221000026_minutes_deadline_reminders.sql`.
  - `run_minutes_reminders()` (service role; called by the daily cron
    `/api/cron/reminders`): a day before the deadline the note-taker is
    reminded once; when it passes the draft goes to the presiding officer
    (told once, the note-taker told too); then both are reminded every
    three days until it is published. Nothing publishes itself. A deadline
    of 0 days chases nobody. Marks on `meeting_minutes`
    (`due_reminded_at`, `passed_on_at`, `overdue_reminded_at`), cleared
    when the adjournment time changes.
  - Note-taker = the member handed the meeting, else the holders of the
    office its kind names, else the presiding officer
    (`minutes_note_taker_ids`).
  - `get_minutes_deadline` drives the notice at the foot of the
    note-taker's screen (due date; once late, who has it now).
  - `minutes_reader_ids`: on publishing, everyone who can read the
    minutes gets a notification (in the app only).
  - Notifications are in the app only: no email (types `minutes_due`,
    `minutes_published`).
  - App: `lib/utils/minutes-deadline.ts` (+ tests),
    `runMinutesRemindersDal`, `notifyMinutesReminders`,
    `notifyMinutesPublished`.
  - Checks: offline RLS suite 999/999 (19 new,
    `zz_minutes_deadline.test.sql`); `npm run check` green; one
    sample-data screenshot. NOT checked: the cron route itself, real
    notification inserts, signed in, hosted DB. Not built: "vote opened"
    notification, 21.7 PDF export.

- **2026-12-22 — Phase 21.5: approval of the last minutes — MIGRATION NOT
  YET PUSHED.** `supabase/migrations/20261221000025_minutes_approval.sql`.
  - `meeting_minutes.approved_at / approved_by / approved_at_event_id /
    approval` ('approved' | 'corrected'). `meeting_corrections` (dated
    notes on a set of minutes; `at_approval` marks those made when it was
    approved). No direct access.
  - `approve_minutes(at_event, event, corrections)`: whoever writes the
    draft of a started meeting records that the published minutes of an
    earlier meeting of the same kind were approved, as read or as
    corrected (decision 10: no counted vote; a disputed correction can be
    put as a motion item in the section). `unapprove_minutes` undoes it
    while the approving meeting is still a draft. Several waiting sets can
    be approved at one meeting.
  - Approved minutes are locked (trigger `meeting_minutes_lock_approved`:
    no return to draft, no change of times). `add_minutes_correction`
    adds a dated note afterwards (the meeting's minute writers).
  - `get_minutes_approval`: approval state and corrections for readers;
    `approved_here` for the approving meeting's own record; `to_approve`
    for its note-taker.
  - App: `lib/utils/minutes-approval.ts` (+ tests),
    `components/events/minutes-approval.tsx`; the approval section of the
    note-taker's screen; published minutes show "Approved" / "Approved as
    corrected" in place of "not yet approved", the meeting that approved
    them, and a Corrections list; "Add a correction" replaces "Take back
    to a draft" once approved.
  - Checks: offline RLS suite 980/980 (24 new,
    `test/rls-local/applied/zz_minutes_approval.test.sql`); `npm run check`
    green; sample-data screenshots only. NOT checked: signed in, hosted DB.

- **2026-12-22 — Phase 21.4: motions and votes — MIGRATION NOT YET
  PUSHED.** `supabase/migrations/20261221000024_meeting_motions.sql`.
  - `meeting_motions` (one per agenda item of kind `motion`): wording,
    moved_by, seconded_by, how (voice / counted / app), passing (majority /
    two_thirds), votes_for / against / abstain, result (adopted / failed /
    tabled / withdrawn), poll_id. No direct access.
  - `save_motion` (whoever writes the minutes, draft, meeting started):
    mover and seconder must be marked present (decision 13) and differ; a
    hand count works out the result (`motion_passes`: abstentions count
    neither way; majority = more for than against; two thirds = at least
    twice as many for as against).
  - App votes reuse Polls (decision 6). `open_motion_vote` makes a
    published, open Yes / No poll (plurality, or supermajority for two
    thirds; `private` when secret) with the members in the room as
    participants; `cast_motion_vote` (yes / no / abstain, once);
    `close_motion_vote` counts it onto the motion; `cancel_motion_vote`
    discards an open vote. Trigger `votes_meeting_guard` holds a meeting's
    poll to members marked present who have not left, with no proxies,
    also when voting from the Polls page. A closed section's poll is titled
    "Vote in closed session" and is archived when it closes, because polls
    are listed to the whole group. A meeting cannot end or be published
    with a vote open; a motion removed from the agenda takes its open vote
    with it.
  - `get_meeting_motions`: writers get everything plus the members
    present; readers of published minutes get the record; other members
    only a vote open right now; a closed section's motions only for its
    readers.
  - App: `lib/utils/motions.ts` (+ tests),
    `components/events/meeting-motions.tsx` (the note-taker's motion card,
    Yes / No / Abstain, "Vote now" card on the agenda while the meeting is
    going on; the page re-reads itself every 10 seconds), motions in the
    published minutes.
  - Not built: linking a motion's result to anything else (a requirement
    change or an existing poll on the agenda is still decided where it
    was); notifying members that a vote opened; a revote in the app.
    Known: after a public (not secret) app vote, who voted which way is
    readable on the Polls page, as for any public poll; counts of a closed
    section's archived poll are readable by a group member who has its
    link (no wording).
  - Checks: offline RLS suite 956/956 (42 new,
    `test/rls-local/applied/zz_meeting_votes.test.sql`); `npm run check`
    green; sample-data screenshots only. NOT checked: signed in, hosted DB,
    two people voting at once.

- **2026-12-22 — Phase 21.3c: requests for agenda time — MIGRATION NOT
  YET PUSHED.** `supabase/migrations/20261221000023_agenda_requests.sql`.
  - `meeting_requests` (event, person, kind report / topic / motion, title,
    note, pending / accepted / declined, decline_reason, item_id). No direct
    access. `meeting_items.requested_by` marks an item that came from one.
  - Any member of the group can ask (`request_agenda_time`, 5 waiting per
    member per meeting) and withdraw a waiting request. The presiding
    officer or an admin (`can_assign_minutes`) answers with
    `decide_agenda_request`: accept into a section of that meeting (added at
    its end; a motion becomes a motion item, the rest discussion items) or
    decline with a reason. `get_agenda_requests`: a member gets their own
    requests, deciders also the waiting list, everyone the "Requested by"
    names of accepted items they can see.
  - Requests close `general.agenda_request_hours` before the scheduled start
    (default 24, 0 = until the meeting starts; `agenda_request_hours(group)`),
    and in any case once the meeting is called to order.
  - App: `lib/utils/agenda-requests.ts` (+ tests),
    `components/events/agenda-requests.tsx` (card on the agenda, ask /
    accept / decline dialogs), "Requests for agenda time" card in Settings >
    Minutes. The member is notified in the app of the answer
    (`agenda_request_answered`). The presiding officer is NOT notified of a
    new request; they see it on the agenda.
  - Checks: offline RLS suite 914/914 (30 new,
    `test/rls-local/applied/zz_meeting_requests.test.sql`); `npm run check`
    green; sample-data screenshots only. NOT checked: signed in, hosted DB,
    the notification insert.

- **2026-12-22 — Phase 21.3b: late arrivals, leaving, agenda rights —
  MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000022_meeting_arrivals_and_agenda_rights.sql`.
  User decisions (2026-12-22): arriving late and leaving are both
  recorded; whether late counts as present is a chapter setting; the
  presiding officer determines the agenda and admins keep the right to
  edit it; members can ask for agenda time, requests close a
  chapter-set time before the meeting (requests are the next task, 21.3c).
  - `meeting_minutes.roll_call_at` ("Roll call taken",
    `set_roll_call_taken`). `event_attendance.arrived_late_at` / `.left_at`.
    A trigger stamps `arrived_late_at` on anyone marked present (by an
    officer or with the code) after the roll call was taken and before
    adjournment; `set_attendance_time` sets or clears either mark by hand
    until the minutes are published. `get_meeting_arrivals` gives readers
    of the minutes the names and times; `get_event_roster` carries them.
  - Setting `general.late_counts_as_present` (default true), read in the
    database by `late_counts_as_present(group)`. When false,
    `attendance_rate_events` counts a late arrival as absent; changing the
    setting recounts the group's attendance-rate requirements. Leaving
    early always counts as attending.
  - Quorum on the note-taker's screen counts who is in the room (present
    minus left).
  - `can_edit_agenda`: presiding officer and admins; whoever writes the
    minutes only once the meeting has started. (Officers who merely run
    the category no longer edit the agenda.)
  - App: Late / Left buttons on the attendance list once the meeting has
    started, "Roll call taken" on the minutes, late and left lines in the
    published minutes, "Arriving late" card in Settings > Minutes.
  - Checks: offline RLS suite 884/884 (18 new); `npm run check` green;
    sample-data screenshots only. NOT checked: signed in, hosted DB.

- **2026-12-22 — Phase 21.3: minutes — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000021_meeting_minutes.sql`.
  - `meeting_minutes` (one row per event: draft / published,
    called_to_order_at, adjourned_at, note_taker_id for a one-meeting
    hand-over, published_at/by). The text lives on the agenda rows:
    `meeting_sections.notes`, `.released_note` (what a closed section lets
    every reader know) and `meeting_items.outcome`. No direct access.
  - `can_write_minutes`: the office the kind of meeting names, the
    presiding officer, the person handed this meeting, admins.
    `can_read_minutes`: writers always; others only once published, if
    their role (`can_view_minutes`) and status
    (`override_can_view_minutes`) allow minutes at all, and if they are in
    the kind's audience. A closed section's notes and items go only to
    `can_read_closed_sections`; everyone else gets "closed session held"
    and the released note.
  - `start_meeting` / `end_meeting` record call to order and adjournment;
    `set_meeting_times` corrects them until publication (decision 16).
    `save_minutes` saves text only; `publish_minutes` needs the
    adjournment; `unpublish_minutes` takes them back to a draft (21.5 will
    lock approved minutes). `set_minutes_taker` is the hand-over
    (presiding officer or admin). `get_meeting_minutes` reads.
  - Changed from earlier phases: `can_run_event` now also covers whoever
    writes the minutes (roll call is theirs to take); `can_edit_agenda`
    includes them and is false once minutes are published;
    `attendance_rate_events` counts a meeting as over at its recorded
    adjournment (trigger `meeting_minutes_recount_rates`).
  - Quorum is worked out in the app from the roll call and the existing
    `governance.quorum` share: members x share, rounded up
    (`lib/utils/minutes.ts`). "Members" = current, non-expelled members.
  - App: `lib/utils/minutes.ts` (+ tests), minutes parts of
    `lib/validations/meetings.ts`, `dal/meetings.ts`,
    `actions/meetings.action.ts`; `components/events/meeting-minutes.tsx`
    (note-taker's screen with autosave, published view, times and
    hand-over dialogs). `/events/[id]` shows the minutes once the meeting
    has started (`?view=agenda` for the agenda).
  - Not built here: structured motions and counts (21.4; for now the
    result is typed under the item), approval of the last minutes (21.5; a
    plain notes box, published minutes always say "not yet approved"), the
    deadline hand-over and any notification (21.6), PDF (21.7).
  - Checks: offline RLS suite 866/866 (56 new,
    `test/rls-local/applied/zz_meeting_minutes.test.sql`); `npm run check`
    green; sample-data screenshots only. NOT checked: signed in, hosted DB.

- **2026-12-22 — Phase 21.2: the agenda — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000020_meeting_agenda.sql`.
  - `meeting_sections` (event, position, title, kind, is_closed) and
    `meeting_items` (section, position, title, note, kind topic / motion /
    poll / proposal, poll_id, proposal_id). No direct access for anyone:
    a closed section's items are withheld from people who may not read
    closed sections, so everything goes through functions. 21.3 writes the
    minutes into these same sections.
  - A new event of a kind that keeps minutes gets the sections of its
    kind's template (trigger `events_agenda`; future meetings already on
    the calendar were given theirs). `start_meeting_agenda` does it later
    for an older event.
  - `can_edit_agenda`: the people who run the event's category, the
    presiding officer, admins. `can_read_closed_sections`: those, plus the
    category's closed audience (statuses / subgroup / marked present).
  - `save_meeting_agenda(event, sections jsonb)` replaces the whole agenda:
    kept rows carry their id, new sections are general, roll call cannot be
    removed, moved or given items, the three fixed kinds cannot be closed,
    a poll or pending requirement change must be the group's own (checked
    when linked, not on every save). `get_meeting_agenda`,
    `get_agenda_vote_options`, `get_agenda_event_ids` read.
  - App: `lib/utils/agenda.ts` (+ tests), agenda parts of
    `lib/validations/meetings.ts`, `dal/meetings.ts`,
    `actions/meetings.action.ts`; `components/events/meeting-agenda.tsx`.
    `/events/[id]` now opens on the agenda when there is one;
    `?view=attendance` is the attendance screen. The calendar's event
    pop-up links "View agenda".
  - Not built here (later sub-phases): Start/End meeting, quorum, recording
    a motion's result, opening an in-app vote from the agenda. Putting a
    requirement change on the agenda only lists it: it is still decided the
    way Phase 20.6 set. Nobody is notified when an agenda changes.
  - Checks: offline RLS suite 810/810 (38 new,
    `test/rls-local/applied/zz_meeting_agenda.test.sql`); `npm run check`
    green; sample-data screenshots only. NOT checked: signed in, hosted DB.

- **2026-12-22 — Phase 21.1: meeting settings and templates — MIGRATION
  NOT YET PUSHED.**
  `supabase/migrations/20261221000019_meeting_settings_and_templates.sql`.
  21.0 (screen designs) was reviewed by the user the same day; the mock-ups
  are untracked preview pages.
  - Templates: `meeting_templates` (group_id NULL = the one built-in
    template, id `…00a1`, readable by everyone) and
    `meeting_template_sections` (position, title, kind roll_call /
    approval / reports / general, is_closed; only a general section can be
    closed; roll call first; one roll call and one approval at most).
    Select-only RLS; written through `save_meeting_template` and
    `archive_meeting_template` (admins; never the built-in one; a template
    a kind of meeting still starts from cannot be archived).
  - `event_categories` gains keeps_minutes, minutes_position_id (NULL = the
    presiding officer), minutes_template_id (NULL = built in),
    minutes_audience (group / statuses / subgroup / present) and
    closed_audience (statuses / subgroup / present) with their status ids
    and subgroup id. Trigger `guard_event_category_minutes`: minutes need
    attendance (turning attendance off turns minutes off); the position,
    template, statuses and subgroup must be the group's own. The two
    built-in meetings keep minutes from the start; board minutes start
    readable by those present.
  - Setting `general.minutes_publish_days` (default 3, 0 = no deadline,
    max 30); SQL twin `minutes_publish_days(group)`.
  - App: `lib/utils/meetings.ts` (+ tests), `lib/validations/meetings.ts`,
    `dal/meetings.ts`, `actions/meetings.action.ts`, and a new Settings tab
    "Minutes" (Calendar) with three cards: Minutes, Publishing deadline,
    Templates (`components/admin/tabs/minutes-settings-cards.tsx`).
  - Nothing reads these settings yet: agenda (21.2) and minutes (21.3) do.
    `status_definitions.override_can_view_minutes` already exists and must
    be honoured by 21.3's read rules.
  - Checks: offline RLS suite 772/772 (54 new,
    `test/rls-local/applied/zz_meeting_settings.test.sql`); `npm run check`
    green; sample-data screenshots only. NOT checked: signed in, hosted DB.

- **2026-12-22 — Phase 21 (meetings: agenda, minutes, votes) designed, not
  built.** Branch `claude/meeting-minutes` (from `6bd74dd`). The user's
  decisions and a proposed build order are in §14 "Phase 21". Next task:
  21.0 screen designs. No code or schema changed.

- **2026-12-22 — Local seed works in every form (walkthrough finding 6;
  user "yes").** `scripts/seed-features.ts` only; no schema or app change.
  - Its fixed ids (`00000000-5eed-000N-…`) were not well-formed UUIDs, so
    the app's forms refused seeded rows ("Invalid UUID"). They are now
    `00000000-5eed-400N-800M-…`.
  - Found on rebuilding: the seed failed outright since Phase 20, because
    every new group now gets starter event categories and the seed's own
    "Chapter Meeting" clashed by name. Seeded events use the starter
    categories instead.
  - Checked: `npm run db:local:reset` from scratch, seed run twice;
    `npm run check` (531), `npm run test:rls` (45). In the app on the
    local database: a member logged hours on a seeded requirement and an
    admin saved an edit to a seeded event.
  - The local database was rebuilt, so the walkthrough data is gone.

- **2026-12-22 — Migrations `20261221000001`–`…18` applied to PRODUCTION
  (user "yes"); PR #8 open, not merged.**
  - Dry run listed exactly those 18; all applied without error.
  - After: migration list matches; persons 401, memberships 400, positions
    31, assignments 244 (all unchanged); Commander is still the one
    presiding position; an internal function called with the public key
    is refused (42501).
  - Not checked: the live site signed in. Until PR #8 is merged, the live
    code is main's, running on the new schema.
  - Found in production (read-only): every officer assignment ended by
    2025-05-15 and the Chapter has no term after Spring 2026, so nobody
    holds an office. Approvals by the presiding officer need a current
    term and a Commander entered. Vercel preview database: still unknown
    (previews are behind Vercel sign-in).

- **2026-12-22 — Walkthrough findings 1–5 fixed (user "yes") — MIGRATION
  NOT YET PUSHED.**
  `supabase/migrations/20261221000018_presiding_follows_role_and_proposal_previous.sql`.
  1. *Presiding office:* a trigger makes `is_presiding_officer` follow the
     presiding core role, and positions already linked are backfilled. The
     "nobody holds the presiding office" message now says where to set the
     office up and where to enter who holds it.
  2. *Decided changes:* a proposal stores the rules as they were when it
     was made (`previous`); the card reads "from" there once it is decided
     (`proposalBefore`). Proposals made earlier have none and read as before.
  3. *Check-in:* the code box is its own component (`EventCheckIn`), used
     in the calendar pop-up and now on the event's own page for members.
  4. *Officers page* opens Settings on Positions (`/admin?tab=positions`;
     any section can be opened this way).
  5. *"Waiting for you"* also counts members with an entry to approve or a
     request to be excused.
  - Checked: `npm run check` (531 tests), offline suite 721 passed in both
    modes (3 new assertions), types regenerated. In the running app on
    the local database: a member checked in from the event page; the
    Officers link opened Positions; "Waiting for you" read 1 with an
    entry waiting; a change approved by board vote read "$120 → $130";
    the presiding flag stayed on when switched off by hand. Not seen on
    screen: the last tweak, which hides "from" on a change decided
    before `previous` existed (local test rows only; none in production).

- **2026-12-22 — Phase 20 walked through signed in, on the local Docker
  database (production build, port 3101).** First signed-in check of Phase
  20. As officer, member and admin test logins, with real actions:
  - **Worked:** draft → publish (members told once); excuse with a reason;
    mark done; member logs hours → officer approves; member asks to be
    excused → officer declines with a note; fix-window, approver and
    review-committee settings save; review committee refers overdue items,
    a decision (follow-up fine) is recorded and shown to the member; core
    office "Add it"; executive board seats by office and members by hand;
    event with attendance, marking present, check-in code (wrong code
    refused, right one accepted); late publish and a harder change both go
    for approval — by the presiding officer, and by a board vote (2 of 2
    yes applied the change); programs; attendance-rate requirement as a
    draft. Every step sent the expected notification. No server errors.
  - **Found, NOT fixed:**
    1. A position linked to the presiding core office can have
       `is_presiding_officer = false` (the local seed makes one). Then
       "nobody holds the presiding office" and no screen can set it — the
       message says "Settings, Positions", which has no such control.
       Check the real chapter's positions before pushing 20261221000011.
    2. A decided change shows the new value twice ("$120 → $120"): it
       compares with the requirement as it is now, not as it was.
    3. A member who opens an event's own page gets no check-in box (it is
       only in the calendar pop-up), though the officer screen says
       "Members open this event and type it in."
    4. Officers page: "Change officers in Settings" opens General, not
       Positions.
    5. Officer view of a requirement: "Waiting for you 0" while one entry
       and one excuse request were waiting.
    6. Local only: the seed's made-up ids (`00000000-5eed-0…`) fail the
       forms' uuid check ("Choose a category", "Invalid UUID"). Rows the
       app creates are fine.
  - **Not tried:** rollover, status audiences, voiding on status change,
    confirmed (named-member) entries, readiness list, attendance-rate
    counting after publishing, "change of status" decisions, phone width,
    anything on the hosted database. The President assignment and the
    presiding flag were set by hand in the local database for the test.

- **2026-12-21 — Types regenerated from the local database; untyped
  workarounds removed.** `lib/supabase/types.ts` now comes from the local
  Docker schema (through `20261221000016`), so the Phase 20 tables and
  functions are type-checked. The `untyped(supabase)` view is gone from the
  nine DAL files (one deliberate use stays in `replaceManagers`, which
  serves two tables). Optional function arguments now pass `undefined`
  where they passed `null` (every such argument defaults to NULL).
  - **Bug the types exposed, fixed:** `getSubgroupBySlug` embedded
    `positions(title)`; since `subgroup_positions` (20261221000010) there
    are two links between subgroups and positions, the API refused the
    query and a subgroup's page came back not found. The head-position
    link is now named.
  - Offline suite: file order depended on the shell's locale
    (`run.sh` now sets `LC_ALL=C`). With that, 715 passed, 3 failed —
    a real gap: `REVOKE ALL … FROM PUBLIC` does not remove the execute
    right Supabase grants `anon` and `authenticated` by default, so 17
    functions meant to be internal (among them `apply_requirement_change`,
    `sync_requirement_assignments`, `requirement_effective_managers`)
    could be called by anyone, signed in or not. Confirmed on the local
    stack with the public key alone.
  - **Fixed (user "yes"), MIGRATION NOT YET PUSHED:**
    `supabase/migrations/20261221000017_internal_functions_no_api_access.sql`
    revokes those 17 from `anon` and `authenticated` (service role keeps
    them). Nothing a signed-in person runs directly calls them (no policy,
    view, invoker function or app code). Applied locally only: offline
    suite 718 passed, both modes; persona suite 45/45; seed runs; the
    no-login calls are now refused. `generate_organization_code` is one
    of the 17 and is ALREADY in production with the gap, so production
    stays exposed on that one until this migration is pushed.


- **2026-12-21 — Phase 20.10: review committee — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000016_requirement_review_committee.sql`
  (decision 8). This finishes Phase 20 except minutes (parked).
  - Settings (group's own): `general.review_committee_subgroup_id` (absent
    = off) and `general.review_grace_days` (default 7, 0–60). Card "Review
    committee" in Settings → Requirements. SQL twins
    `review_committee_subgroup`, `review_grace`.
  - Tables `requirement_review_cases` (one per member per term; open /
    waiting / closed), `requirement_review_items` (an assignment is referred
    once, ever), `requirement_review_decisions` (every decision kept);
    `requirements.review_case_id` marks a follow-up. Read: the member, the
    admins, the committee. No direct writes.
  - `refer_overdue_requirements(group)`: refers published, active, non-void
    assignments still unfinished past due date + grace (attendance rates
    with no due date: the day after the term ends; other undated
    requirements are never referred); reopens a parked case whose date ran
    out with something still owed; closes a case with nothing left owed.
    Idempotent. Called by the cron route (all groups, service role) and by
    the Requirements and Review pages (one group).
  - `decide_review_case(...)`: committee members only, never their own
    case, only an open case, note required. no_action closes; new_deadline
    parks until the date; follow_up creates a published payment or task for
    that member only, run by the committee, in the same case, and parks
    until its due date (the decision is the approval: it uses the
    `app.approved_change` door of 20.5b); status_change updates the
    member's active memberships directly and closes.
  - Readers `get_review_cases(group)` (committee and admins; never the
    caller's own case; `can_decide` only for committee members) and
    `get_my_review_cases(group)`.
  - App: `lib/utils/review.ts` (+ tests), `dal/requirement-review.ts`,
    `actions/requirements/review.action.ts`, page
    `/requirements/review` (segment "Review" with the open count on the
    Requirements header), decision dialog, and a card on the member's own
    Requirements page. In-app notifications: member referred, committee has
    cases waiting, member told of a decision.
  - Checks: offline RLS suite 718/718 (46 new,
    `test/rls-local/applied/zz_review_committee.test.sql`); `npm run check`
    green; sample-data screenshots only. NOT checked: signed in, hosted DB,
    the notifications, the cron call.
  - Defaults to confirm: admins can read cases but only committee members
    decide; a case closes by itself when everything on it is finished; a
    pending excuse request does not hold back a referral (the committee
    sees it); the committee's note is shown to the member; a follow-up
    belongs to the case's term, so one created after that term ended shows
    on the case card but not in the member's current-term list; turning the
    committee on refers everything already overdue in every term.

- **2026-12-21 — Phase 20.9: readiness list and promotion warning — no
  schema change.** (decision 7)
  - Readiness list per program at
    `/[code]/[group]/requirements/programs/[id]`, reached from a
    "Readiness" button on each program header of the manage screen. For
    each person: finished / excused and why / missing (with how far along
    and an Overdue tag), people with the most missing first. Admins see the
    whole program; someone who runs only some of its requirements sees those
    (and is told so); anyone else gets "not found". Only published, active
    requirements; void items are skipped.
  - Warning in the Edit member dialog: when an admin changes the role or
    status, it lists what the member has not finished this term ("Alex has
    2 unfinished items") and the button reads "Save anyway". It never
    blocks. Action `getUnfinishedItems` (admin only).
  - Code: `lib/utils/readiness.ts` (+ tests), `getProgramReadinessDal`,
    `getUnfinishedItemsDal`, `getTermNameDal` in `dal/requirements.ts`,
    `components/requirements/program-readiness.tsx`.
  - Checks: `npm run check` green; sample-data screenshots only. The two
    new reads rely on the existing row rules (admins and runners read
    assignments) and were NOT run against a database, signed in or offline.
  - Defaults to confirm: the warning covers the active term only and every
    unfinished requirement, not just candidate programs; requirements
    outside any program have no readiness list; the recruitment "prospect"
    flow has no warning (it is not a status change of a member).

- **2026-12-21 — Phase 20.8b: attendance-rate requirements — MIGRATION NOT
  YET PUSHED.**
  `supabase/migrations/20261221000015_attendance_rate_requirements.sql`
  (decision 10).
  - New requirement kind `attendance_rate`. The share (1–100) is stored in
    `quota_target`, so the existing publish/lock/proposal rules cover it
    ("a higher target" needs approval). New column
    `requirements.rate_category_id` (null = every event that takes
    attendance); it must be the group's own category and freezes at
    publishing (after the fix window).
  - Counting is in the database: `attendance_rate_events` /
    `attendance_rate_counts` (events of the requirement's group and term
    that take attendance and are over — past their end, or three hours
    after the start with no end; from the member's first `started_at` in the
    group; excused absences left out; rate rounded down; nothing counted =
    100%). `recount_attendance_rate` writes the rate to
    `requirement_assignments.progress` and marks it complete only once the
    requirement has closed (due date, else the day after the term ends) with
    the rate met; a completed one is never reopened. Triggers recount on
    attendance marks, on event add/move/remove, and on a new assignment;
    `refresh_attendance_rates(group)` is called by the two requirements
    pages because time passing changes a rate with no write. **The Home
    page does not call it**, so its line can lag until a requirements page
    is opened.
  - Readers: `get_attendance_rate_detail(assignment)` (own, admin, runner)
    and `get_attendance_rate_summary(requirement)` (admin, runner).
  - App: `lib/utils/attendance-rate.ts` (+ tests); form option "Attendance
    rate" with share and "Which events count"; member page lists the events
    counted and how many more are needed; officer page shows each member's
    count and "At the mark" / "Below N%", with no "Mark done" (Excuse stays).
  - Checks: offline RLS suite 672/672 (33 new,
    `test/rls-local/applied/zz_event_attendance_rate.test.sql`);
    `npm run check` green; sample-data screenshots only. Not checked signed
    in or against the hosted DB.
  - Left open: a member who ends the term below the mark simply stays open
    (what follows is 20.10, the review committee); the term-end completion
    happens when someone next opens a requirements page, not on a schedule.

- **2026-12-21 — Phase 20.8a: event categories and attendance — MIGRATION
  NOT YET PUSHED.**
  `supabase/migrations/20261221000014_event_categories_and_attendance.sql`
  (decisions 10 and 11, without the attendance-rate requirement: that is
  20.8b).
  - `event_categories` gains `slug`, `is_preset`, `takes_attendance`,
    `run_by_position_id`, `archived_at`, `display_order`. Nine presets per
    group (list in `event_category_presets`; made for existing groups and by
    trigger for new ones; a category already there under the same name is
    adopted). Presets can be renamed, not archived or deleted; names are
    unique per group, archived ones included; admins write, nothing is
    deleted.
  - Who runs a category: holders of its position
    (`get_my_run_event_category_ids`); a chapter meeting with no position
    chosen is run by the presiding officer. They, and admins, create/edit/
    delete events in it (`events_*` policies, explicit WITH CHECK;
    `guard_event_write` freezes `group_id` and checks the category).
    `events.takes_attendance` starts from the category.
  - Attendance: `event_attendance` (present | excused; no row = not there)
    and `event_checkin_codes`, both written only through
    `set_event_attendance`, `start_event_checkin`, `stop_event_checkin`,
    `check_in_to_event`; reader `get_event_roster`; `get_my_event_access`.
    The code works from 15 minutes before the start to the end (3 hours
    when no end is set). An excused absence needs a reason; at a chapter
    meeting only the presiding officer (or an admin) excuses.
  - App: `lib/utils/events.ts` (+tests), `lib/validations/events.ts`,
    `actions/events.action.ts`, `dal/events.ts`; Events page gets "New
    event", edit/remove, the member's own mark and code check-in; new page
    `/events/[id]` for taking attendance; Settings → Calendar → Events
    (categories card). This is the first general way to create events: until
    now only recruitment events could be made.
  - My defaults, user may veto: an admin can also excuse at a chapter
    meeting; the three meeting presets take attendance by default, the rest
    do not; a new event's term is the term its date falls in, else the
    active one; attendance changes are not written to the audit log;
    recruitment events made from the Recruitment page keep having no
    category.
  - Checked: offline RLS suite 639/639 (62 new in
    `zz_event_attendance.test.sql`), `npm run check`, sample-data
    screenshots at 1440 and 390. Not checked: signed in, real actions, the
    hosted database (existing rows in `event_categories` there are adopted
    by name or left as added categories).

- **2026-12-21 — Phase 20.7: confirmed entries — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000013_confirmed_entries.sql` (decision 9).
  A requirement counted in entries (kind `quota`) now says who confirms
  each entry: the people who run it (default, as before), the other member
  named on the entry, or nobody.
  - Columns `requirements.entry_confirmation` (`none` | `runners` |
    `named_member`) and `count_each_person_once`; both freeze when the
    requirement is published (after the fix window). Column
    `requirement_progress_entries.with_person_id`.
  - Guards: a named entry needs another current member of the group, never
    the owner, and only once where the rule says so; only the named member
    (RPC `confirm_progress_entry`) or an admin can make it count; runners
    can only remove it. With `none` the entry counts at once.
  - Progress is now counted in the database (trigger
    `requirement_progress_entries_recount`); the app-side
    `recomputeAssignmentProgress` is gone. It completes an open item at the
    target and never un-completes one.
  - Readers `get_entries_awaiting_my_confirmation(group)` and
    `get_entry_partner_options(assignment)`.
  - App: `lib/utils/requirement-entries.ts` (+tests); form choice "Who
    confirms each entry" + "Each person counts once" (quota only; the old
    officer-confirm checkbox is hidden for quota, where it never did
    anything); "With whom" picker when logging; entry tags on the member's
    page; "Waiting for you to confirm" card on Requirements (works on
    phones); "Waiting for the other member" list on the officer page
    (Remove; admin: Confirm for them). Notifications `entry_to_confirm`,
    `entry_answered`.
  - My defaults, user may veto: an admin can confirm on the named member's
    behalf; "That did not happen" removes the entry (the person can be
    named again); the confirmation rule cannot be changed by proposal.
  - Checked: offline RLS suite 577/577 (38 new in
    `requirement_named_entries.test.sql`), `npm run check`, sample-data
    screenshots. Not checked: signed in, real actions or notifications,
    the hosted database.

- **2026-12-21 — Phase 20.5b: change proposals — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000012_requirement_change_proposals.sql`
  (decision 6). Once a requirement is published and past its fix window,
  making it harder (earlier or new date, higher amount or target, officer
  confirmation on) or adding a requirement to a term that is already
  published is a proposal with a reason.
  - **Behaviour change:** an admin can no longer publish a late addition
    with just a reason (20.5a); `guard_requirement_publish` now refuses it
    without an approved proposal. The manage screen's Publish step sends
    the drafts for approval instead (`proposeLateAdditions`).
  - Tables `requirement_change_proposals` (one open per requirement; the
    approver, vote rule and tie rule are copied in when proposed, so a
    later settings change does not affect an open one) and
    `requirement_change_votes`. No write policies: everything goes through
    `propose_/withdraw_/decide_/vote_requirement_change`. An approved
    change is applied inside the database (`apply_requirement_change`,
    flag `app.approved_change` read by the two guards).
  - Who: an admin proposes anything; the chair proposes changes to what
    they run, not additions. The presiding officer (holder of a position
    with `is_presiding_officer`) decides, or the board's voting members
    vote (`subgroup_current_members`); a vote can be changed until decided
    and is decided the moment the outcome is certain
    (`board_vote_outcome`). A tie fails, or goes to the presiding officer.
    Visible to admins, the people who run the requirement, the proposer,
    the presiding officer and voting board members; not to other members.
  - Four new chapter settings, the group's own, in `settings.general`:
    `requirement_change_approver` (presiding officer, default | board
    vote), `requirement_change_notice_days` (0–30, default 7),
    `board_vote_rule` (majority of the whole board, default | more yes
    than no | two thirds | unanimous), `board_tie_rule` (fails, default |
    presiding officer decides). Settings → Rules → Requirements ("Changes
    after publishing") and → Voting ("Executive board votes").
  - App: `actions/requirements/change-proposal.action.ts`,
    `dal/requirement-proposals.ts`, `lib/utils/requirement-proposals.ts`
    (+tests); card "Changes waiting for approval" on the Requirements page
    in both views (works on phones: deciding is not set-up work); the edit
    form turns a harder save into "Send for approval" with a reason; row
    tags "Change waiting" / "Waiting for approval". Notices: deciders when
    proposed (and the presiding officer on a tie), the proposer on the
    outcome, and the members who hold the requirement when approved, with
    the reason.
  - **Decided without asking (veto if unwanted):** notice period default 7
    days, checked when proposed and again when approved; "two thirds" and
    "unanimous" count those who vote, "majority" defaults to the whole
    board; a strict program takes no proposals at all; who a requirement
    is for still never changes after publishing (not proposable); the
    presiding officer may approve their own proposal; no deadline on a
    vote (withdraw it if it stalls); proposals are hidden from ordinary
    members until approved.
  - Checked: offline RLS suite 539/539 (84 new, mostly
    `requirement_stage_proposals.test.sql`), `npm run check`, sample-data
    screenshots at 1440 and 390. NOT checked: signed in, real actions,
    notices, the hosted database.

- **2026-12-21 — Chapter setup is desktop only (user decision).** On a phone
  the Settings page shows a short note and only "Profile changes" (my call:
  answering those is day-to-day work, not setup); every setup section is
  hidden below `md`. Display only, like requirement creation: the actions
  are still guarded by admin checks, not by screen size. Checked with
  sample data at 390 and 1440; not checked signed in.

- **2026-12-21 — Phase 20.6b: core offices and office committees —
  MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000011_core_offices_and_committees.sql`:
  - Core list on `system_position_roles` (`is_core`, `requires_feature`,
    `display_order`): president, vice president, secretary, treasurer for
    every group; new member educator and recruitment chair with the
    `recruitment` feature; social chair with `events`; house manager with
    `house`. Two roles added (`new_member_educator`, `social_chair`);
    "Rush Chair" default name is now "Recruitment Chair".
  - A core office can be renamed, never deleted or unlinked
    (`guard_position_write`; `positions_update` has WITH CHECK; a position
    cannot change group). A NEW group gets its core offices by trigger.
    **Existing groups are not auto-filled** (my default, so nothing appears
    next to offices a chapter already has under its own names): an admin
    sets each one up in Settings → Positions with "Use an existing
    position" or "Add it" (`set_core_office` RPC).
  - `positions.has_committee`: on creates "<title> Committee" under
    Subgroups, led by the office (holder manages members, as in 20.6a); off
    archives it; on again brings the same one back with its members. The
    committee cannot be archived or re-led by hand
    (`subgroups.office_position_id`). Deleting an ordinary office keeps its
    committee, archived.
  - App: `upsertPosition`/`deletePosition` now assert group admin, check the
    row is in the group and that a row changed (they did neither before);
    slug is made server-side and no longer collides on a repeated title.
    Positions tab: "Core offices" card, core/committee tags, locked
    positions are now editable, "Has a committee" tick box.
  - Checked: offline RLS suite 455/455 (36 new in `core_offices.test.sql`),
    `npm run check`, sample-data screenshots at 1440 and 390. NOT checked:
    signed in, real actions, the hosted database.
  - Known gap: the subgroup page still shows Archive for an office
    committee; the database refuses it with a message. Turning a feature on
    later does not add its core office by itself; it shows as "Not set up
    yet".

- **2026-12-21 — Phase 20.6a: permanent subgroups and the executive board —
  MIGRATION NOT YET PUSHED.** `supabase/migrations/20261221000010_permanent_subgroups.sql`:
  - Subgroups are archived, never deleted (`archived_at`/`archived_by`, no
    delete policy); a name is unique per group, archived ones included
    (`subgroups_group_name_key`; duplicates that exist at deploy get " (2)").
    Creating a name that matches an archived one offers "Bring it back".
  - Every group has one locked `exec_board` subgroup: backfilled for existing
    groups (a subgroup already called "Executive Board" is adopted), made by
    trigger for new groups, renamable, cannot be archived or change kind.
  - Members = current holders of ticked positions (`subgroup_positions`) +
    hand-added people with `subgroup_members.is_voting`.
    `subgroup_current_members(subgroup)` is the one definition (used for the
    board vote in 20.5b). **My default for the open point: someone there by
    position always votes** (confirm with the user).
  - SECURITY FIX found on the way: any member of a group could create,
    rename and delete subgroups and add/remove anyone (RLS was "is in the
    group"; the actions had no check). Now: subgroup rows admin only; member
    lists by admins, the holder of the subgroup's head position (not the
    executive board), or the rush chair for a new member class
    (`get_my_managed_subgroup_ids()`); only people in the group can be added;
    actions authorize and validate (`lib/validations/subgroup.ts`).
  - `get_my_subgroup_ids()` now counts by-position members and skips archived
    subgroups, so "run by a subgroup" works for them. NOT YET: a requirement
    "for a subgroup" (`requirement_audience_person_ids`) still counts
    hand-added members only, and still counts an archived subgroup's members.
  - Screens: subgroup list (Permanent tag, Archived section for admins),
    detail (Rename, Archive, Bring back, "Members by office" checklist,
    Voting / Non-voting switch on boards). Rename/archive/offices are desktop
    only. Someone who left and is re-added comes back on the same row.
  Checked: offline RLS suite 419/419 (39 new), `npm run check`, sample-data
  screenshots at 1440 and 390 px. Not checked signed in or on the hosted DB.
  NEXT (20.6b): core offices + the per-office "has a committee" switch.

- **2026-12-21 — Settings page tidy-up** (user said yes to four points). No
  schema change. (1) One saving rule: pill/radio choices save on click; typed
  fields and dropdowns get one Save per card (Wording and Voting no longer have
  a Save on every row). (2) Voting rules are picked in plain words (Half,
  60%, Two thirds, Three quarters, 80%, 90%, Everyone) instead of typed as
  0–1 decimals; the stored value is unchanged (two thirds = 0.667) and a value
  not on the list still shows. (3) The settings column is capped at
  `md:max-w-3xl`. (4) `SettingsSelect` (`components/admin/settings-card.tsx`):
  dropdown with the app's field look, used for time zone and voting.
  NOTICED, not fixed: `governance.quorum` is stored and editable but no code
  reads it (polls take their own quorum). Checked: sample-data screenshots at
  1440 and 390 px, `npm run check`; saving not tried signed in.

- **2026-12-21 — Settings page reorganised** (user: "work on the chapter admin
  page and make sure that's organized and everything we want is there"). No
  schema change. The left menu is grouped: **Chapter** (General = names + time
  zone; Wording; Features, platform admins only), **People** (Roles, Statuses,
  Positions, Profile changes), **Calendar** (Terms + rush period; New term
  rollover + officer handover, moved from General), **Rules** (Requirements =
  candidates count as active + time to correct a published requirement, moved
  from General; Voting = bid threshold + quorum, split out of "Wording and
  voting rules"). `TerminologyTab` takes a `section` prop. A new setting goes
  in the section it is about, not on General.
  **Chapter settings the user has decided on that are NOT on the page yet,
  because the feature behind each is not built** (add each with its sub-phase,
  in the section named):
  - Rules → Requirements: ~~who approves a harder change~~ (built, 20.5b);
    review committee (which subgroup, may be
    off) and grace period in days — 20.10.
  - ~~Rules → Voting: what passes an executive board vote; what a tie means~~ (built, 20.5b).
  - People → Positions: core offices that can be renamed but not deleted;
    per-office "has a committee" switch; which positions sit on the executive
    board, plus hand-added members marked voting or non-voting — 20.6.
  - ~~Calendar (new "Events" section): event categories (preset + added ones),
    who runs each, "attendance is taken"~~ (built, 20.8a).
  - Minute-taker — parked with minutes.
  - Still open from 2026-12-12: fixed owning level for four keys (national:
    new-member label, bid threshold; chapter: room-draw label, quorum). Today
    every one of them can still be set at any level with a lock.
  Checked: sample-data screenshots at 1440 and 390 px, `npm run check`.

- **2026-12-21 — Phase 20.5a: the fix window is a chapter setting** (user
  decision; they first said "keep it fixed", then corrected that). Setting
  `general.requirement_fix_hours` (whole hours, 0–168, default 48, 0 = locked the
  moment it is published), the group's own: not set or locked from above. Card
  "Correcting published requirements" in Settings → organization tab (choices:
  none, 24 hours, 48 hours, 3 days, 1 week). Database reads it in
  `requirement_fix_window(group_id)` (migration
  `20261221000009_requirement_fix_window_setting.sql`, replaces the no-argument
  version of 000008); app reads it via `fixWindowHours` / `groupOwnFixWindowHours`
  (`lib/utils/settings.ts`). Changing the setting also applies to requirements
  already published. **MIGRATION NOT YET PUSHED** (covers 20261221000001–9).
  Checked: offline RLS suite, `npm run check`; not checked signed in.

- **2026-12-21 — Phase 20.5a: 48-hour fix window after publishing** (user decision).
  For 48 hours after a requirement is published an admin can still correct it:
  dates, amount, target, officer confirmation, archive, program, strict programs
  included. Never after publishing: kind, term, who it is for, going back to a
  draft. A chair gets no extra rights. "Late addition needs a reason" and "strict
  program is closed" now start when something in the term/program was published
  more than 48 hours ago (was: an earlier day). This replaces the "no correction
  window" behaviour of the 20.5a entry below. Migration
  `20261221000008_requirement_fix_window.sql` (`requirement_fix_window()`, mirrored
  by `FIX_WINDOW_HOURS` in `lib/utils/requirement-stage.ts`). Members are not told
  about a correction. **MIGRATION NOT YET PUSHED** (run `supabase db push`, then
  `npm run types:db`; covers 20261221000001–8). Checked: offline RLS suite 374/374,
  `npm run check`; not checked signed in or against the hosted database.

- **Phase 20.5a "Draft → published → locked" built (2026-12-21) — MIGRATION
  NOT YET PUSHED.** First half of 20.5; change proposals + the approver
  settings are 20.5b (the executive-board vote needs 20.6).
  `supabase/migrations/20261221000007_requirement_stage.sql`:
  `requirements.stage` (draft|published; existing rows = published),
  `published_at`, `published_by`, `late_reason`; members and overseers do
  not see drafts (RLS; admins and the people who run it do); drafts are
  never handed out (`sync_requirement_assignments`); `guard_requirement_publish`
  (admin only; never back to draft; a late addition — the term already has
  requirements published on an earlier UTC day — needs a reason; a strict
  program published on an earlier day takes no new requirement);
  `guard_requirement_write` now locks a published requirement FOR EVERYONE,
  admins included: easier is allowed (later/removed date, lower
  amount/target, confirmation off, archive), harder is refused (earlier or
  newly set date, higher amount/target, confirmation on, any change to who
  it is for, kind, term, un-archive); in a strict program only title and
  details change (no archive, no move in or out); a strict program cannot
  be made flexible once published. Excuses unaffected. **Proven offline
  only** (`test/rls-local/applied/requirement_stage.test.sql`, 42
  assertions; suite 364/364). App: new requirements and copies are drafts
  (no assignments, no notices); `publishRequirements` action (admin) hands
  them out and sends ONE notice per person (reason included when late);
  manage screen shows Draft pills, a "n drafts not published yet" banner
  with a Publish step and confirmation; who-it-is-for is editable while a
  draft; a locked edit is explained before saving
  (`lib/utils/requirement-stage.ts`, the TS twin of the guard). A
  requirement the system makes itself (housing payments) and a "chosen
  people" one are published at once, as before. **Decided without asking
  (veto if unwanted):** publishing locks immediately — "published" and
  "locked" are one state, there is no correction window; strict blocks
  easier changes and archiving too; until 20.5b a harder change has no
  path at all. NOT verified: signed in, hosted DB, real actions,
  notifications.
- **Phase 20.4c "All active members leaves out Away and Alumni" built
  (2026-12-21) — MIGRATION NOT YET PUSHED.** User decision 2026-12-21.
  `supabase/migrations/20261221000006_requirement_active_excludes_away_alumni.sql`
  re-creates `requirement_audience_person_ids`: `all_active` skips status
  slugs `expelled`, `away`, `alumni`, `alumni_brother` (TS twin:
  `NOT_ACTIVE_STATUS_SLUGS`); a chapter's own extra statuses still count.
  A one-off statement voids the unfinished all-member items those people
  already hold in active terms (adds and deletes nothing). "Chosen roles"
  is unchanged (skips only expelled). Offline suite 322/322. **Watch:** a
  group whose members ALL carry an alumni status (an alumni chapter) gets
  nobody from "All active members" — use "Chosen statuses" there; raise
  with the user if such a group starts using requirements.
- **Phase 20.4b "Void on leaving + candidates count as active" built
  (2026-12-21) — MIGRATION NOT YET PUSHED.** User decisions 2026-12-21:
  (1) a chapter setting decides whether a candidate/pledge is considered
  active and has the same requirements as an active brother; (2) someone who
  drops out mid-term keeps their items as they are, but they are void and
  have no future repercussions.
  `supabase/migrations/20261221000005_requirement_void_and_candidate_setting.sql`:
  `requirement_assignments.voided_at`; `requirement_audience_person_ids`
  reads `groups.settings.general.candidates_count_as_active` (missing = yes,
  the behaviour before; only "All active members" is affected, status slug
  `candidate`); `sync_requirement_assignments` now also voids UNFINISHED
  items of people no longer in the audience (active term only; finished
  items untouched; progress and status kept; a waiting excuse request is
  closed) and un-voids them when the person is back in; new triggers on
  `position_assignments` DELETE and on the setting changing; the assignment
  guard lets only the sync (or an admin) change `voided_at`. **Proven
  offline only** (`test/rls-local/applied/requirement_void.test.sql`, 23
  assertions; suite 316/316). App: setting card "Candidates and
  requirements" in Settings (`general.candidates_count_as_active`, group's
  own, not lockable); `expandAudience` honours it; void items are left out
  of every count, hidden from the member's own list, listed under "No longer
  counts" on the officer view, exported as `void`. **Later phases must skip
  void items** (20.9 readiness, 20.10 review committee referral). Not
  built: a "left the chapter" action — today someone leaves an audience by
  a status change, being expelled, or leaving an office/committee
  (`ended_at` is honoured but no screen sets it). NOT verified: signed in, hosted DB.
- **Phase 20.4 "Status audience + automatic assignment" built (2026-12-21) —
  MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000004_requirement_audience_auto_assign.sql`:
  `audience_status_ids` + `'statuses'` in the `assign_to` check on
  `requirements` and `requirement_programs`; internal
  `requirement_audience_person_ids(requirement)` (the SQL twin of
  `expandAudience` — keep the two in step) and
  `sync_requirement_assignments(group, person?)`, both service-role only;
  triggers on `group_memberships` (insert, status/role/ended change),
  `position_assignments` (insert), `subgroup_members` (insert, left_at) and
  `terms` (becoming active). Rules: only the group's ACTIVE term is touched
  (earlier terms are history); add-only, nobody loses a requirement or its
  progress automatically; a requirement whose date has passed is not given
  to late arrivals; archived and "chosen people" requirements are skipped; a
  failure is logged and never blocks the membership change. No notification
  is sent for an automatic assignment (added without being asked: the
  past-date skip — veto if unwanted). **Proven offline only**
  (`test/rls-local/applied/requirement_audience.test.sql`, 31 assertions;
  whole suite 293/293; the three earlier requirement test setups now clear
  the auto-made assignments before making their own). App: "Chosen statuses"
  in the requirement and program forms (page loads `getStatusOptionsDal`),
  `describeAudience` names the choice in lists ("Status: Candidate"),
  `expandAudience` handles statuses, copy between terms carries them.
  `dal/requirements.ts` has an `untyped()` shim for the new column (drop
  after `npm run types:db`). NOT verified: signed in, hosted DB, real
  actions. **User step:** `supabase db push`, then `npm run types:db`.
  **User note (2026-12-21):** programs can change from one term or year to
  the next and that must never affect earlier requirements; a brother here
  for 8 terms has 8 separate chapter-meeting requirements. This is how it
  works: programs, requirements and assignments belong to ONE term; copying
  makes new rows; nothing automatic touches a term that is not active.
  **Still open:** what happens to OPEN items when someone leaves an
  audience mid-term (today: nothing, they keep them).
- **Phase 20.3 "Programs" built (2026-12-21) — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000003_requirement_programs.sql`: tables
  `requirement_programs` (per group + term; name unique among active ones;
  firmness flexible|strict; earns label; default "who it is for"; archived,
  never deleted) and `requirement_program_managers`; `requirements.program_id`
  (same group and term, trigger-checked; only admins move a requirement
  between programs); internal `requirement_effective_managers()` — a
  requirement that names nobody to run it is run by its program's offices
  and committees, naming someone on the requirement replaces them — and the
  four 20.1/20.2 helpers now read it. Admin-only writes on programs.
  **Proven offline only** (`test/rls-local/applied/requirement_programs.test.sql`,
  38 assertions, suite 262/262). The user still has to run
  `supabase db push` then `npm run types:db` (covers 20.1–20.3); then drop
  `untyped()` in `dal/requirement-programs.ts` too.
  App: `lib/utils/requirement-programs.ts` (+ tests),
  `dal/requirement-programs.ts`, `actions/requirements/program.action.ts`
  (create / update / archive — archiving a program archives its
  requirements); requirement create/update take `program_id`; copy from
  another term now copies programs (reusing one of the same name), keeps
  each requirement in its program, copies who runs it, and can copy one
  program only. Screens: manage list grouped into program cards (name,
  Flexible/Strict, For / Run by / Earns, icon actions) plus "Not in a
  program"; New program / Edit program window; Program picker in the
  requirement form (prefills who it is for); "Your programs" with "n of m
  done" on the member's list; "Part of X" on requirement pages. Program
  create/edit is desktop only (decision 15).
  **NOT built, belongs to later steps:** Strict does not lock anything yet
  (20.5 draft → published → locked); per-class version pinning (needs 20.4
  status/class audiences); the chair editing a program (admins only for
  now). Checked with sample data only; nothing was run signed in.

- **Phase 20.2 "Excuses" built (2026-12-21) — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000002_requirement_excuse_requests.sql`:
  table `requirement_excuse_requests` (one waiting request per assignment;
  pending / granted / declined / withdrawn; kept, never deleted), helpers
  `get_my_excusable_assignment_ids`, `get_requirement_chair_person_ids`;
  guard trigger (member can only ask on their own open requirement and take
  it back; only an admin or the chair answers; the decider is always the
  person acting; a chair cannot answer their own); granting excuses the
  assignment in the same transaction with the member's reason; finishing an
  assignment another way closes its waiting request; the assignment guard
  now refuses an excuse without a reason, admins included. The stored
  status stays `waived`; every screen and the spreadsheet say "Excused".
  **Proven offline only** (`test/rls-local/applied/requirement_excuses.test.sql`,
  38 assertions, suite 224/224). The user still has to run
  `supabase db push` then `npm run types:db` (covers 20.1 and 20.2); then
  drop `untyped()` in `dal/requirement-excuses.ts` too.
  App: `lib/utils/requirement-excuses.ts` (+ tests),
  `dal/requirement-excuses.ts`, `actions/requirements/excuse.action.ts`
  (`excuseAssignment` replaces `waiveAssignment`; `requestExcuse`,
  `withdrawExcuseRequest`, `grantExcuseRequest`, `declineExcuseRequest`),
  two notification types (asked → admins + chair; answered → the member).
  Screens: officer view has "Asked to be excused" with Excuse / Decline
  (optional note) and a required reason on Excuse; rows show "Excused by X:
  reason"; the member's requirement page has "Cannot do this one?" (ask,
  waiting, take it back, declined + ask again) and the member's list shows
  where a request stands. `?view=mine` on a requirement page shows your own
  part even if you run it. Committee members who are not the chair do not
  see requests or reasons. NOT built: undoing an excuse; the review
  committee's view of requests (20.10). Checked with sample data only.

- **Requirements manage list: icon-only row actions (2026-12-21, user
  request).** Open / Edit / Update members / Archive on each row are now
  small round icon buttons with `aria-label` and a hover `title`
  (`components/requirements/manage-requirements.tsx`). Checked with sample
  data at desktop and 390px.

- **Phase 20.1 "Run by" built (2026-12-21) — MIGRATION NOT YET PUSHED.**
  `supabase/migrations/20261221000001_requirement_managers.sql`: table
  `requirement_managers` (position or subgroup per requirement, same-group
  trigger), helpers `get_my_subgroup_ids`, `get_my_run_requirement_ids`,
  `get_my_chaired_requirement_ids`, `get_my_run_assignment_ids`,
  `get_requirement_runner_person_ids`; assignments/progress-entry policies
  widened to the people who run it (explicit WITH CHECK); `requirements`
  UPDATE opened to the chair with a new guard trigger (group/creator frozen
  for everyone; chair cannot archive or change kind/term); assignment guard
  lets only the chair/admin excuse. **Proven offline only**
  (`test/rls-local/applied/requirement_managers.test.sql`, 35 assertions,
  suite 186/186) — the user still has to run `supabase db push` then
  `npm run types:db`; until then the new screens fail against the hosted
  DB. After types are regenerated, drop `untyped()` in
  `dal/requirement-managers.ts`.
  App: `lib/utils/requirement-access.ts` (+ tests), `dal/requirement-managers.ts`,
  `actions/utils/assert-requirement-access.ts`; every officer action now
  asserts admin-or-runs-it and that the target is in the current group;
  closing an assignment and approving/declining an entry are
  compare-and-set ("Already handled by X"); `verified_by` now records who
  marked complete, marked attendance or excused; submissions notify admins
  plus everyone who runs it. Screens: "Who runs it" in the requirement form
  (admins), "Run by …" on rows and the detail header, a second tab "I run"
  for non-admins who run something, officer view opened to them (no Waive
  unless chair, own row read-only). Creating/editing is hidden on phones
  (decision 15). Checked with sample data only; nothing was run signed in.

- **Phase 20 written (2026-12-21, docs only).** The requirements design
  agreed with the user (who runs a requirement, programs, draft → published
  → locked, excuses, review committee, attendance rate, permanent groups,
  core offices) is recorded as "Phase 20" below, with ordered sub-phases.
  Nothing is built. Schema sketches there are proposals; each sub-phase
  still needs its migration confirmed. Minutes are parked. Creating
  requirements is desktop only for now.

- **Requirements manage screen restyled (2026-12-21, UI only).**
  `components/requirements/manage-requirements.tsx`: the table became a card
  list (kind icon, title link, "Kind · who it is for · due", finished bar,
  worded Edit / Update members / Archive). Create/edit moved to `FormDialog`
  with visible labels; kind is four choice cards with a one-line explanation
  each; roles/positions/subgroups are chips, and Create stays disabled until
  one is chosen. Archive now asks first. Archive, Update members and Copy
  show their errors (they were ignored before) and a success note. Wording:
  "Clone from term" → "Copy from another term", "Export CSV" → "Download
  spreadsheet", "chapter time" → the zone name (group-generic). No
  action/DAL change. Checked with sample data only (desktop, phone, dark
  pop-up); no real action was run.

- **Officer view of one requirement restyled (2026-12-21, UI only).**
  `components/requirements/requirement-detail.tsx` rewritten in the shared
  design language: 28px header with a plain sub-line, a summary card (bar +
  Done / Waiting for you / Still open / Waived counts), "Waiting for your
  approval" entries with Approve/Decline, and an "Everyone" list with
  avatars, status pills and worded actions (Confirm done, Record payment,
  Mark done/present, Waive) instead of icon-only buttons. The two hand-rolled
  overlays became `FormDialog`s. Every action now shows its error
  (`role="alert"`) instead of silently refreshing. No action/DAL change.
  Checked with sample data only (all four kinds, phone width, payment
  pop-up); no real action was run.

- **Dark mode pass (2026-12-21, UI only).** All 29 restyled screens plus
  sign-in, reset password and the landing page were shot in dark mode with
  sample data, with a script measuring text contrast against its real
  background. Fixed: (1) filled brand buttons were white on a light indigo
  (3.6:1) — dark `--brand` is now 0.68 lightness with dark text (default in
  `app/globals.css`, per-palette in `lib/utils/color.ts`); (2) a very dark
  organization colour (black, navy) stayed near-black in dark mode, so links
  and buttons vanished — dark brand lightness now has a floor of 0.68 and a
  ceiling of 0.85, and `brandForegroundDark` is computed for it (unit-tested);
  (3) red buttons and pills were white on light red (2.9:1) — new
  `--destructive-foreground` token, dark text in dark mode; (4) sidebar
  section labels, the "Not started" pill and the national colour preview name
  (drawn in the brand colour, invisible when black). Re-run: no text under
  3.6:1 on any screen. Light mode is unchanged. Not checked: pop-up forms in
  dark mode beyond the shared frame, and the other three colour palettes.

- **Phone-width pass: dialogs and Issues (2026-12-21, UI only).** Opened
  every pop-up form at 390px with sample data (subgroup, issue, reimbursement,
  budget, invite, prospect, add as member, poll, document, resident) plus the
  Issues manage panel and the emergency "Report sent. Now call." screen.
  Fixed in the shared frame (`components/ui/form-dialog.tsx`): the button bar
  stays in view while a long form scrolls, content can no longer push the
  window wider than the screen (the emergency screen was cut off on the
  right, hiding the phone number and Done), height uses `dvh`, and the close
  button is a 40px target on phones. `app/globals.css`: form fields are 16px
  on phone-sized screens so iPhone Safari does not zoom on tap. Issues: the
  tap-to-call button is larger and the manager's name wraps. This closes the
  "not done" part of the Issues phone note below (urgency cards stack, dialog
  height, tap targets were all looked at). Not checked: the multi-step poll
  wizard past step 1, ballot and results windows, a real phone.

- **Phone-width pass (2026-12-21, UI only).** Every restyled page was shot
  at 390px with sample data. Fixed: recruitment prospect rows and poll rows
  (action buttons overlapped the name; they now sit on their own line),
  reimbursement cards (amount, status and button move under the text), budget
  and to-sign document rows (titles wrap), members table (phone shows name and
  role only, no sideways scroll), Settings time zone picker (ran off the
  card), housing stat tiles, platform admin chapters table and two-column
  forms, plus a back-to-the-app link in the platform admin phone nav. All
  changes are gated below the `md`/`sm` breakpoints; desktop is unchanged.
  Not done: the Issues changes noted earlier for mobile, dialogs, dark mode.

- **Development moved to a local Docker database (2026-12-20, USER DECISION —
  replaces "dev and prod are one database", 2026-12-12).** The user: "move
  all development accounts to dockers and keep them off of production. The
  data on docker should be different [from] the data on the site."
  - Local Supabase stack (`npm run db:local:start`, default 543xx ports)
    built by replaying all 95 migrations from empty. Its public schema is
    line-for-line identical to `supabase/schema-reference.sql`.
  - **Three already-pushed migrations edited, on the user's explicit yes**
    (they did not replay from empty; none is ever re-run in production):
    `20260405000001_architecture_v3_groups.sql` — the two inserts naming a
    person id that exists only in production are now conditional on that
    person existing; `20260727000002_…` and `20260727000003_…` — leading
    byte-order mark removed, SQL unchanged.
  - `.env.local` now holds the local keys; the production keys moved to
    `.env.prod` (gitignored, not loaded by the app).
  - `scripts/seed-dev.ts` / `seed-features.ts` refuse any non-local address;
    `seed-dev` adds `platform@test.com`, a platform admin with no membership
    (local only — lets `/platform-admin/*` be checked without the owner).
    New npm scripts `db:local:start|stop|seed|reset`; `types:db` now reads
    the local database. `[db.seed]` off in `supabase/config.toml` (it named
    a `seed.sql` that never existed). DEV.md rewritten local-first, CLAUDE.md
    environment lines updated.
  - Checked locally: seeds run twice cleanly; the persona RLS suite
    (`npm run test:rls`) passes 45/45 against Docker; `npm run check` green;
    on a production build against Docker, officer / member / outsider /
    platform admin each sign in and land where they should (the platform
    admin reaches `/platform-admin` and Relationships; the others are
    turned away from it; the outsider gets 404 on the chapter).
  - **Production, 2026-12-20 (user: "yes delete the test accounts in
    production"):** read-only inventory first. Sign-in is now DISABLED
    (auth ban, reversible, nothing deleted) for `officer@`, `member@` and
    `outsider@test.com` — the three with the public password; checked:
    sign-in refused. `admin@test.com` (private password, the owner's own)
    left as is. **Found more than expected:**
    - **Test National tenant DELETED from production (2026-12-21, user:
      "yes delete the Test National [tenant] … and everything in them").**
      Rehearsed first on the local Docker copy, then a dry run on
      production, then the delete: 156 rows across 25 tables (the national,
      the Test Chapter organization `tn-tc`, its 3 groups, and their
      budgets, events, issues, polls, prospects, reimbursements, rooms,
      terms, roles, positions, notifications and 88 change-log rows), plus
      the one receipt file. Safety checks before deleting: no row belonged
      to another group or organization, no member was a real person.
      Afterwards: nothing left under those ids; production holds one
      organization (Epsilon Theta, `sn-et`) with its three groups; 404
      people and 405 memberships untouched. No person was deleted — the
      four test people remain, with no open membership anywhere.
    - The four test people also had memberships in the REAL chapter, its
      alumni group and SNHC (all ended 2026-12-15, so no access now), and
      from July 2026 they left sample data INSIDE the real chapter: 20
      budgets (19 "E2E…", plus "Spring 2026 Chapter Budget"), 8 events,
      4 polls, 7 prospects, 3 reimbursements, 5 requirements, 1 document.
      A person row cannot be deleted while those rows point at it, and
      some may be real work done through `admin@test.com`.
    - **That sample data DELETED from the real chapter (2026-12-21, user
      "yes" to all 48 items with everything attached).** A read-only check
      first showed real people attached to one item only: the fake poll
      "Bid Vote: Billie Joel" had 399 real brothers on its voter list and
      had left each an in-app "Results ready" notification (no real votes).
      Rehearsed on the local Docker copy, dry run on production, then the
      delete: 938 rows (the 48 items; 16 proposals, 30 budget lines, 9 poll
      options, 411 voter-list rows, 2 votes, 7 requirement assignments, 8
      attendance rows, 6 feedback rows, 401 notifications). No stored files
      were involved. Afterwards: nothing left; people (404), memberships
      (405), groups, terms, subgroups and the relationship row unchanged.
      **Still pointing at the four test people in production:** their 5
      ended memberships, 2 room assignments, 1 subgroup membership, 3
      notifications, and the real SNHC-oversees-Chapter relationship, which
      names `admin@test.com` as its creator (keep the row, change the
      creator).
    - **Those rows DELETED too (2026-12-21, user "yes"):** the 5 ended
      memberships, 2 room assignments, 1 subgroup membership and 3
      notifications of the test people, rehearsed locally first. The
      relationship row was kept and its creator changed to the owner's
      signed-in person record. Afterwards nothing in production points at
      the four test people; memberships 400, people 404, groups and terms
      unchanged.
    - **Three test people DELETED from production (2026-12-21, user
      "yes", an owner-approved exception to "persons are never
      deleted"):** the person rows and logins of `officer@test.com`,
      `member@test.com` and `outsider@test.com`, rehearsed locally first.
      People 404 → 401. `admin@test.com` (the owner's own) is the only
      test login left. The change log keeps 338 entries naming the deleted
      people as the actor (no foreign key; left as history), and the
      `platform_settings` row still names one of them in `updated_by`.
      **Noticed:** the owner has TWO person records in production (one
      SNHC member + platform admin, signed in with; one Chapter member,
      never signed in). Not merged — needs the owner's decision.
  - **Not checked:** which database the Vercel preview deployments use.

- **Schema reference regenerated (2026-12-20).** `supabase/schema-reference.sql`
  is a fresh dump of the live public schema, through
  `20261220000004_organization_code`; `REF_UPTO` in `test/rls-local/run.sh`
  bumped to match, so the offline suite no longer replays migrations on top.
  Offline suite in a postgres:16 container: 151 passed, both modes. User
  decision the same day: the real chapter's address code stays `sn-et`.

- **Sign-up password minimum is 8 (2026-12-21, USER DECISION).** The
  invitation page now asks for at least 8 characters, matching the reset
  page; `supabase/config.toml` `minimum_password_length` is 8 too. The hosted
  project's own minimum is set in the Supabase dashboard (Authentication →
  Sign In / Providers → Email) and is NOT changed by this commit.

- **This branch's two migrations are LIVE (2026-12-20, user: "yes").**
  `20261220000003_reimbursement_line_split` and
  `20261220000004_organization_code` pushed to the hosted database (dry run
  first: exactly these two). `lib/supabase/types.ts` regenerated; the
  `untypedClient` / `untyped` workarounds are removed (dal/admin,
  group-context, home, orgs, platform-admin, reimbursements, types) — the
  notes below that say "not pushed" / "app does not load" are superseded.
  Read back from the database: codes are `sn-et` (Epsilon Theta — no school
  abbreviation is set, so it fell back to the chapter's initials, not
  `sn-mit`) and `tn-tc` (Test Chapter); 5 reimbursements, none had a budget
  line, so the split table starts empty. Check green, 400 tests.
  Signed in as `officer@test.com` on a production build: every chapter page
  answers on `/tn-tc/chapter/…`, the old `/test-national/test-chapter/…`
  address redirects to the code, `/home` lands on the picker, the
  Reimbursements page renders, and the real chapter's `/sn-et/…` is a 404
  for the test persona. NOT done: `supabase/schema-reference.sql` (Docker
  Desktop is off); changing a code was not exercised. Seen, unchanged: an
  unknown page under a group (`/tn-tc/chapter/nonsense`) answers 200, not 404.
  **Split exercised against the live database (2026-12-20, user: "yes"),
  Test Chapter only, as the test personas with the anon key — 25 of 25:**
  member and outsider cannot file or see a split they should not; nobody
  writes the split table directly; a split that does not add up, repeats a
  line, names a line outside the budget area or is not a list is refused and
  writes nothing; the treasurer files 6 + 4 on a 10.00 request, refiling
  replaces it; the requester sees it; the Budget spending read returns it;
  treasurer send-back keeps the split and sets the note, re-approval clears
  it; the amount stays frozen; the treasurer can refile after payment; a
  paid request cannot be sent back. One temporary budget line and one
  temporary request were created and removed. NOT covered: the area
  officer's path (no test persona holds a position, and the one test
  proposal has no position), and the screens themselves (direct database
  calls, not clicks).

- **`main` merged into this branch (2026-12-20, user: "bring it up to date
  with main").** Brings in PRs #3 and #4: office needs an eligible status,
  relationships and group create/delete are platform-admin only, officer
  access ends at the group's own midnight, the advisory-group "who does this
  email match" step, the Relationships screen. Nine conflicts resolved:
  - `updateOrgDetailsDal`: this branch's name / legal name / address code
    write, plus main's rule that module switches are written only when
    changed and verified (`sameFlags`) and an empty name is refused.
    `dal/admin.test.ts` rewritten for the merged behaviour (8 tests).
  - Org details tab: this branch's version (it already made the names
    platform-admin only, which is what main's change did).
  - Overseer settings form: this branch's look, without the time zone
    select (decision: time zone is the chapter's own setting).
  - Advisory group form: main's check-then-confirm step, in this branch's
    look. Platform admin layout: this branch's; "Relationships" added to
    `platform-nav.tsx` and the page moved onto `pa-ui` parts.
  - `dal/reimbursements.ts`: both imports. PLAN ledger: both sides kept.
  **Migrations renumbered — two numbers were already taken and LIVE:**
  `20261220000001_reimbursement_line_split.sql` → `20261220000003_…`,
  `20261220000002_organization_code.sql` → `20261220000004_…` (neither had
  been pushed: checked read-only, the live database has no
  `reimbursement_line_allocations`, `reimbursements.return_note` or
  `organizations.code`). Both still NOT PUSHED; everything this branch says
  about the app not loading until they are still holds. The reimbursement
  function authorizes through `get_my_module_admin_group_ids` /
  `get_my_position_ids`, so it inherits the eligible-status and midnight
  rules. Check green, 400 tests. Nothing was run signed in.

- **Platform admin restyle (2026-12-20, UI only).** The platform admin area
  now matches the app: side panel with icons, sections and a current-page
  highlight (`components/platform-admin/platform-nav.tsx`, link row on narrow
  screens), shared page parts in `components/platform-admin/pa-ui.tsx`, cards
  from `components/admin/settings-card`. Plain labels (Nationals, Houses,
  Administrators, "Set up a chapter", Connected / Not connected). The set-up
  form has visible labels on every field. Fix: the national branding form now
  shows an error when a save fails (it used to say "Saved" regardless). No
  schema, action or DAL changes. Checked with sample data only — nothing
  signed in, no real save.

- **Short address codes: `/sn-mit/chapter/…` (2026-12-20, USER DECISION —
  overrides the frozen `/[parent]/[org]/[group]` URL shape).** Migration
  `20261220000004_organization_code.sql` (renumbered, see the merge entry) adds `organizations.code` (unique,
  format-checked), generated once from the national's initials + the school's
  abbreviation (fallback: the organization's initials), with a BEFORE INSERT
  trigger so provisioning needs no change. Tested on a scratch Postgres 16
  (backfill, clashes, trigger, constraints) — NOT pushed to the hosted DB.
  Routes moved: `app/(app)/[code]/[group]/…`, picker at `/[code]`, the old
  national page to `/national/[parent]`; `[parent]/layout.tsx` removed.
  `getGroupContext` takes `{ orgCode, groupSlug }`; `allGroups` carry
  `orgCode`; `lib/utils/hrefs.ts` builds every group link (`groupBasePath`,
  `buildGroupHref`, `orgCodeProblem`). Old addresses: middleware passes
  `x-pathname`, the group layout redirects `/parent/org/group/…` to the
  code via `getOrgCodeByLegacySlugsDal`, with a `[...legacy]` catch-all to
  give them a route. Settings > General shows the code; platform admins can
  change it (validated, unique). `untypedClient` (dal/types.ts) is used for
  the new column until types are regenerated. e2e `BASE` now
  `/${E2E_ORG_CODE ?? 'tn-tc'}/chapter`.
  **The app does not load until the migration is pushed.** User steps:
  `supabase db push`, `npm run types:db`, regenerate schema-reference.sql,
  then drop the `untypedClient` uses. Nothing here was run signed in.

- **Legal name field in Settings > General (2026-12-20, user asked).**
  The "Names" card now has "Chapter designation" (`organizations.name`) and
  "Legal name" (`organizations.legal_name`, empty = not set). No schema
  change. FOUND: `organizations` has no UPDATE policy for group admins —
  only platform admins can write it — so the old name field silently did
  nothing for a chapter admin (recurring finding #1). Now: the fields are
  editable only when `isSuperUser`, read-only with a note otherwise;
  `updateOrgDetailsDal` writes the organization only when a name changed
  and verifies a row changed; the action validates lengths. Letting chapter
  admins edit these needs an RLS change — NOT done, needs the user's
  approval. Checked in the preview only; the save was not run.

- **Two names per chapter: designation inside, legal name outside
  (2026-12-20, user correction).** To national and inside the app the
  chapter is "Epsilon Theta Chapter of Sigma Nu"; to the world it is "MIT
  Chapter of Sigma Nu", which the user confirmed is
  `organizations.legal_name`. `publicGroupName` / `publicGroupNameFromContext`
  in `lib/utils/group-names.ts` (tested) return the legal name for the
  primary group (fallback: the full designation); `groupRowName` now prefers
  it too. Public name used on: the invitation page, the Documents and Polls
  header sentences, and wherever one group is named to another (Oversight,
  passed-up issue notification and card, Budget approver). Sidebar, pickers,
  Home, Settings and Events keep the designation (user's choice).
  Recruitment has no prospect-facing text that names the chapter. There is
  no screen to edit `legal_name` yet. Selects not run against the DB.

- **Group naming carried into notifications and cross-group labels
  (2026-12-20, user asked).** New `groupRowName` in
  `lib/utils/group-names.ts` (tested) names a group row read as
  `name, is_primary, organizations(name)`. Used for: the "issue passed up
  from ..." notification (`getGroupNameDal`), "Passed up to ..." on issue
  cards, the approver group names on Budget (`getParentGroupsDal`), and
  Oversight (replaces its local copy). Findings, nothing changed: the app
  sends no emails of its own (password-reset emails are Supabase templates,
  edited in the Supabase dashboard); housing contracts fill
  `{{chapter_legal_name}}` from `organizations.legal_name` (falls back to
  the org name) and that stays the legal name. The changed selects were not
  run against the DB.

- **Group naming: "Epsilon Theta Chapter of Sigma Nu" (2026-12-20, user
  asked).** New pure helper `lib/utils/group-names.ts` (unit-tested) builds
  the on-screen name from the three stored names: the organization's
  primary group reads "{org} {primary group name}" with the national
  underneath; any other group keeps its own name with "{chapter} of
  {national}" underneath. The national's everyday name is the stored name
  with legal endings trimmed ("Fraternity, Inc." etc. — user chose trimming
  over a new column). Keys on `is_primary`, never group type. Applied to:
  sidebar + group switcher (also fixed the switcher listing the current
  group), phone top bar, both pickers, Home card, invitation page, Oversight,
  and the header sentences on Settings / Events / Polls / Documents.
  `dal/claims.ts`, `dal/orgs.ts`, `dal/oversight.ts` select the extra name
  fields. A person outside the primary group cannot read its row, so its
  name falls back to "Chapter". NOT changed: emails, notifications,
  contracts, platform-admin, the national home page. Checked with sample
  data in the preview only — the new selects were not run against the DB.

- **Invitation page restyled (2026-12-20, user asked; UI only).**
  `/claim/[token]` now uses `AuthShell` and the shared `AUTH_*` styles:
  "You're invited" with a card naming the person and group, then "Create my
  account" / "I already have an account" (one shared form, show/hide
  password). Expired / already used / invalid links get their own screen
  with a "Go to sign in" button. Same actions and Supabase calls; sign-up
  still requires 6 characters (password reset requires 8 — not aligned).
  Checked in the preview with a faked invitation only — no account made.

- **Password pages restyled (2026-12-20, user asked; UI only).**
  `/reset-password` and `/update-password` now use `AuthShell` like sign-in
  (shared `AUTH_*` styles exported from `components/shared/auth-shell.tsx`;
  login imports the input style from there). Reset: "Forgot your password?"
  then a "Check your email" screen. Update: show/hide toggle, live
  "At least 8 characters" hint, friendly expired-link message with a link
  back to reset. Same Supabase calls as before. Checked in the preview
  with faked replies only — no real email sent, no real password changed.

- **Oversight page restyled (2026-12-20, user asked; UI only).**
  `oversight/page.tsx` keeps its data loading and permission checks; the
  read-only pieces moved to `components/oversight/oversight-views.tsx`
  (header, pill tabs, roster table, contract list with "N of M signed by
  everyone", empty states). `audience-control.tsx` and
  `overseer-settings-form.tsx` restyled (brand colors, "Lock"/"Locked"
  toggle). "vacant" is now "open". Checked with sample data in the preview
  only — not signed in, no action run.

- **Officers page restyled (2026-12-20, user asked; UI only).**
  `components/members/officer-list.tsx` (also used read-only on Oversight)
  is now a grid of position cards: title, holder with photo and email,
  "Acting" / "Outgoing · helping until" tags, and a dashed "Open" card for
  an empty position ("Vacant" is now "Open"). Header moved into the page,
  PageHeader removed; admins get a "Change officers in Settings" link.
  Checked with sample data in the preview only — not signed in, not at
  phone width, not in dark mode.
- **e2e specs brought in line with the restyled labels (2026-12-20).**
  `signing.spec.ts` (Housing contracts panel; the house and term pickers are
  labelled "Contract house" / "Contract term") and `rollover.spec.ts`
  (missed in the Settings restyle: the counter now reads "N of 7 done", the
  button is "Choose the new officers"). Neither spec was run here — they
  need the dev database.
- **Housing page restyled (2026-12-20, user asked; UI only).**
  `occupancy-view` (also used read-only on Oversight) and `contracts-panel`;
  header moved into the page, PageHeader removed. New: three figures at the
  top (residents, rooms, open beds — rooms with no capacity add no open
  beds). Room cards show "2 of 3" / "Full"; "End" is now "Move out", "Swap
  here" is "Swap with", "+ Assign" is "Add a resident" and opens a
  `FormDialog` (its error shows in the window). Contracts panel is no longer
  collapsible, shows a
  progress bar and plain status words (Signed / Opened, not signed / Not
  opened yet / Declined / Expired / Cancelled; Manager signed / not signed
  yet). The contract form is still inline, in four numbered parts; all
  action calls and confirmations are unchanged apart from wording. Checked
  with sample data in the preview only — not signed in, not at phone width,
  not in dark mode.
- **Light/dark and color theme removed from the side menu (2026-12-20,
  user asked: "if light/dark mode is in settings it doesn't need to be in
  the side panel").** `theme-toggle.tsx` and `theme-selector.tsx` deleted;
  the side menu footer and the phone "More" sheet no longer show them. The
  colour-theme picker (same palettes, same `brand-palette` local storage)
  moved into the Appearance card on My settings as radio cards. Checked in
  the preview only.
- **Time zone moved to a new "My settings" page (2026-12-20, user asked:
  "time zone should be in the users settings not their profile").** New
  route `[group]/my-settings` (no data loading; the group layout already
  checks sign-in) with the time zone card (moved to
  `components/my-settings/`, unchanged behaviour) and a new Appearance card
  (light/dark, the same next-themes switch as the side menu). Linked from
  the side menu footer under My Profile and from the phone "More" sheet.
  The card is gone from My Profile. Checked in the preview only.
- **My Profile restyled (2026-12-20, user asked; UI only).** `profile-page`,
  `address-card` (also shown on a member's profile), `change-request-dialog`
  (now `FormDialog`), `personal-time-zone-card`, `profile-photo-upload`.
  Sections renamed: About you / Addresses / Time zone / Records your
  officers keep. Behaviour changes: "Change", "Add" and "Ask to change" are
  always visible (they only appeared on hover, so never on a touch screen);
  a failed save or photo upload now shows an error (both failed silently);
  the duplicate read-only "About" card is gone; dates use `formatDay`;
  the page refreshes after a change request so "Waiting for an officer"
  shows at once. Address buttons reworded: Fix a mistake / I moved here /
  Remove. Checked with sample data in the preview only — not signed in,
  not at phone width, not in dark mode; photo upload not exercised.
- **Members pages restyled (2026-12-20, user asked; UI only).** Roster,
  member profile and family lines. New `components/members/member-styles.tsx`
  (Panel, RolePill, StatusPill, NoRosterAccess) and
  `member-profile-view.tsx` (the profile page is now data loading only).
  Roster gained role filter pills beside the search. Invite and edit windows
  are on `FormDialog`; the invite window says no email is sent and shows the
  link to copy. Behaviour changes: the profile Edit button is now admins-only
  (the action already refused everyone else) and a member looking at
  themselves gets a link to My Profile; timeline dates use `formatDay`
  (bare dates were parsed with `new Date` and could show a day early);
  email and phone are mailto/tel links. Not done: `AddressCard` still has
  the old card style (belongs to the My Profile restyle); `OfficerList`
  untouched. Checked with sample data in the preview only — not signed in,
  not at phone width, not in dark mode.
- **Settings page restyled (2026-12-20, user asked; UI only).** New
  `components/admin/settings-card.tsx` (Card parts with the same names as
  `ui/card`, plus shared input/button styles); every tab imports from it.
  Header moved into the page, PageHeader removed. Side menu renamed in plain
  words: General, Features, Wording, Roles, Statuses, Positions, Terms, New
  term rollover, Profile changes. Wording changes throughout (access levels,
  status overrides "Same as their role / Never allowed / Always allowed",
  terms "Make current", rollover "Finish the handover"). Rollover is now a
  card with a progress bar. Behaviour changes, all small: deleting a role,
  status, position or term type now asks for confirmation; Features and
  Profile changes now show an error when a save fails (they failed
  silently); the General Save button is disabled until the name changes;
  term dates read "Aug 20, 2026". No action, DAL or schema change. Edit
  forms still open inline under each list (not converted to dialogs).
  Sample data only; `npm run check` passes. Not looked at on a phone width.

- **Subgroups pages restyled (2026-12-20, user asked; UI only).** The list
  and detail markup moved out of the two pages into
  `components/subgroups/subgroup-list.tsx` and `subgroup-detail.tsx` (server
  components; the pages only load data). List: header inside, sections by
  type, cards with icon, member count and "Led by". Detail: back link,
  members card, "Who leads it" and "About" cards in plain words. Create and
  add-member windows now use `FormDialog`; membership type is four cards with
  a one-line explanation. Removing a member now asks for confirmation and
  shows an error if it fails (it used to fail silently). The "Locked" badge
  is no longer shown (it only blocks deletion, which has no UI). No action,
  DAL or schema change. Sample data only; `npm run check` passes.

- **NOTE FOR THE PHONE VERSION — Issues (2026-12-20, user asked to record
  this).** There is no phone mockup of Issues yet (`docs/mockups/` has none).
  When one is designed or the page is tuned for phones, it must carry these
  decisions, all made by the user on the desktop page today:
  1. **Urgency has a fix-by timeframe**: Emergency = right away (same day),
     High = within 3 days, Medium = within 2 weeks, Low = within 2 months
     (`lib/utils/issue-urgency.ts` is the single source). The report form
     shows the timeframe next to each choice; open issues show "Fix by
     <date>" or "N days overdue".
  2. **No building choice.** Members report problems in their own house. One
     "Which room?" list of the house's rooms ending in "Other / not listed";
     Other reveals a free-text "Where is it?".
  3. **Emergency: who to call appears only AFTER the report is sent.** The
     house manager(s)' names and tap-to-call numbers are shown on the "Report
     sent. Now call." screen. Never show the numbers in the form before
     sending — the user's reason: if the number is visible first, people call
     and the issue never gets filed and tracked. Before sending, the form says
     only "Send this report first. You will then see who to call."
  4. Wording: statuses are New / Seen / Being worked on / Fixed / Won't be
     fixed; "escalate" reads "Pass it up".
  The components are shared with the phone width already (same
  `components/issues/*`), so the behaviour is in place; what is NOT done is
  looking at these screens at phone width (urgency cards stack to one column,
  dialog height, tap targets).

- **Issues: who to call in an emergency (2026-12-20, user asked).** The
  issues page loads the house manager(s)' name and phone
  (`getHouseManagerPersonIdsDal` → new `getPersonContactsDal` in
  `dal/issues.ts`; falls back to full-access admins when nobody holds the
  position) with the member's own client — `persons` is already readable by
  fellow group members, no RLS change. The report form shows them when
  Emergency is picked, and after an emergency report is sent the dialog
  stays open on a "Report sent. Now call." screen with tap-to-call numbers.
  Follow-up (user asked): the numbers are NOT shown in the form before
  sending, only a line saying they appear after, so the report still gets
  filed and tracked.
  Sample data only; the contact query has not been run against the database.

- **Issues: fix-by timeframes and a room picker (2026-12-20, user asked).**
  New pure helper `lib/utils/issue-urgency.ts` (+ tests): emergency = same
  day, high = 3 days, medium = 14, low = 60, counted in local calendar days
  from `created_at`. The report form shows urgency as four cards with the
  timeframe; open issue cards show "Fix by <date>" or "N days overdue".
  The Building dropdown is gone: the page loads every room of the org's
  facilities (`getRoomsForFacilityDal` per facility) and the form has one
  "Which room?" list (grouped by building only when there is more than one)
  ending in "Other / not listed", which reveals a free-text "Where is it?".
  `facility_id` is taken from the chosen room, or the only facility. The room
  list now shows for every issue type. No schema or action change; the
  `getFacilityRooms` action is no longer used by the form. Sample data only.

- **Issues page restyled (2026-12-20, user asked; UI only).** Header moved
  into `IssueList` (PageHeader removed), Open/Closed pill switch, issue cards
  with a kind icon, plain-language status pills (New / Seen / Being worked on /
  Fixed / Won't be fixed), priority pill (medium is not shown), red outline
  for open emergencies, resolution note box. Manage panel is now sections
  (Where it stands / Who is handling it / Pass it up / Close it). Report form
  is a `FormDialog` with its own error banner (`onError` prop removed).
  No action, DAL or schema change. Checked with sample data only (not signed
  in); `npm run check` passes.

- **Reimbursements split across budget lines, with treasurer send-back
  (2026-12-20, user asked; schema change approved).** Supersedes the two
  entries below about `line_item_id` (and deletes the never-pushed migration
  `…_reimbursement_line_item_after_payout.sql`). New migration
  `20261220000003_reimbursement_line_split.sql` (renumbered, see the merge entry): table
  `reimbursement_line_allocations` (SELECT policy mirrors the request's RLS; no
  write policies), SECURITY DEFINER `set_reimbursement_allocations()` (atomic
  replace; checks treasurer / area officer, lines belong to the area, amounts
  add up exactly, treasurer-only once paid), `reimbursements.return_note`, and
  an approved → submitted step (treasurer only) in
  `enforce_reimbursement_transition`. `reimbursements.line_item_id` is now dead
  (values copied into the new table). App: `validateSplit` + reworked
  `rollupSpending` (lib, tested), allocations in the list/detail queries,
  `setReimbursementAllocations` + `sendBackReimbursement` actions, split editor
  in Approve and on the card, "Send back to the officer" in the treasurer panel.
  Paying out = the treasurer accepting the split.
  **NOT PUSHED / NOT RUN.** Until `supabase db push` runs, the Reimbursements
  page and the budget spending figures load EMPTY (their queries embed the new
  table). After the push run `npm run types:db`, regenerate
  `schema-reference.sql`, then remove the `untyped()` cast in
  `dal/reimbursements.ts`. Seen with sample data only.
- **Budget line changeable after payout (2026-12-20, user approved the schema
  change).** New migration `20261220000001_reimbursement_line_item_after_payout.sql`
  adds one allowed same-status edit to `enforce_reimbursement_transition`:
  `line_item_id` on reimbursed/credited rows when no other column moves
  (rejected rows stay frozen). App side: `setReimbursementLineItemDal` and the
  action now accept approved/reimbursed/credited; the card shows the link on
  paid requests too. **NOT PUSHED: `supabase db push` still has to be run** —
  until then, changing the line on a paid request fails with the trigger's
  "resolved and read-only" error. `schema-reference.sql` was hand-patched with
  the same function body instead of regenerated; `types.ts` is unaffected.
- **Spent against budget + change budget line (2026-12-20, user asked).** Budget
  detail now shows, per line, what has been spent (approved / paid out /
  credited reimbursements assigned to it) next to the budgeted amount, amber
  when over; proposal header shows "$X spent of $Y"; unassigned spending gets
  its own row; treasurer also gets a grand total. Shown only to the treasurer
  (all proposals) and an area's own officer (their proposal), matching
  `reimbursements_select`. New `rollupSpending` (lib, unit-tested, integer
  cents), `getSpendingForProposalsDal`, and `setReimbursementLineItem` action +
  DAL so the officer/treasurer can assign or change the line while a request is
  approved and unpaid. NO schema change: `enforce_reimbursement_transition`
  freezes paid/credited/rejected rows, so the line cannot be changed after
  payout (would need a trigger migration). Seen with sample data only — the new
  query and action have NOT been run against the database.
- **Reimbursements restyled (2026-12-20, user).** Header + "Request reimbursement"
  in a `FormDialog` (errors shown inside it), three totals tiles (needs approval /
  approved, not paid yet / paid out or credited — summed in integer cents),
  Open/Closed pill switch, request cards with amount + status, and the action
  panel split into Approve / Pay out or credit / Reject sections. An owner with
  no other rights gets a direct Withdraw button. Labels only, no logic change:
  Pending → "Needs approval", Approved → "Approved, not paid yet",
  Active/Resolved → Open/Closed, Pay Out → "Mark as paid out".
  Seen with sample data only — no signed-in run, no action or upload executed.
- **Budget list and budget detail restyled (2026-12-20, user).** List: rows with
  status pills, "New budget" in a `FormDialog` with the three approval modes
  explained. Detail: back link + title + workflow buttons, a steps strip with one
  sentence on what happens next (replaces the info tooltip), total + by-category
  bars, proposal cards, add-proposal dialog. Wording only, no logic change:
  Ratified → "Final", Compile → "Send for review", Approve → "Sign off",
  Ratify → "Make final", Return → "Send back", ratification vote → "member vote".
  `e2e/budget.spec.ts` selectors updated to the new labels but NOT run (needs the DB).
  Seen with sample data only — no signed-in run, no action executed.
- **Recruitment Events tab and prospect profile restyled (2026-12-20, user).**
  Events tab: date-block list with check-in, pill Day/Week/Month calendar, add-event
  form moved into `FormDialog` (rejects end before start), check-in errors shown.
  Calendar now opens on today's week (was the 1st of the month) and the week label
  is fixed ("Dec 20 – 26, 2026"). Prospect profile: header with photo/status/actions,
  feedback, details, events attended; breadcrumb replaced by a back link. Seen with
  sample data only — no signed-in run, no action executed.
- **Recruitment main screen restyled (2026-12-20, user).** `/recruitment`
  has the shared header, a Prospects / Events pill switch, status filter
  chips, and the prospect table as a row list (avatar, school year, event
  and feedback counts, status pill, expand for detail). Add prospect and
  the convert window ("Add as member") use `FormDialog`. Failed actions
  now show a message. Button names changed: Create vote → Start bid vote,
  View ballot → See bid vote, Convert → Add as member, Decline → Mark
  declined. No action, DAL or RLS change. **Not restyled yet:** the Events
  tab (`components/recruitment/events/*`) and the prospect profile page.
  Seen with sample data only.

- **Signing panel and comments restyled (2026-12-20, user).**
  `SigningPanel` (status pill, deadline in chapter time, signer rows,
  pill-button dialogs) and the shared `CommentsSection` (also used on the
  budget page) now match the new look. Handlers and the consent wording
  are unchanged; comment actions now show a message when they fail.
  Seen with sample data only — nothing was signed, declined or posted
  against the database.

- **Documents pages restyled (2026-12-20, user).** `/documents` groups
  documents into In review / Drafts / Approved with archived ones folded
  away, and adds a "Waiting for your signature" section from the existing
  `getMyPendingSignaturesDal`. The document page has a back link, status
  pill and pill actions; failed actions show a message. In review, the old
  "Edit & Return to Draft" button opened an editor with no Save; it is now
  "Edit" with Save/Cancel (the status is not changed — there is no
  return-to-draft action). `PollDialog` moved to
  `components/ui/form-dialog.tsx` (`FormDialog`) so documents can share
  it. `SigningPanel` and `CommentsSection` are untouched. No action, DAL
  or RLS change. Seen with sample data only.

- **Closed-poll results are tallied with the service role (2026-12-19,
  user).** Found by reading RLS, not by running it: `votes_select` shows a
  member only their own vote on a secret ballot, and
  `poll_participants_select` only their own row, so a member's results
  window (and the budget page's ratification summary — budget and bid
  votes are always secret) tallied one vote of one eligible. `getPollDetail`
  and the budget page now gate on the caller's own read of a closed poll,
  then tally through `getBallotsForPoll` (vote data only, no voter ids)
  with the service-role client. No RLS change. **Not verified against the
  database** — needs a signed-in member looking at a closed secret ballot.

- **New poll is a five-step wizard (2026-12-19, user).** Question → How
  people vote → Choices → Rules → Review
  (`components/polls/create-poll-wizard.tsx`), each option with a short
  explanation written from what the calculator and RLS actually do (a
  motion's first choice is the Yes side; quorum counts abstentions). A
  motion pre-fills Yes / No; the wizard also sets `allow_abstain`, which
  the old form never exposed. No action, DAL or schema change. Seen with
  sample data; Save draft was not pressed against the database.

- **Polls page restyled (2026-12-19, user).** `/polls` now groups polls
  into Open for voting / Drafts / Closed in the shared list style, with
  plain-word voting methods and the closing time. The vote, results and
  new-poll windows use the shared `Dialog` (Esc and focus handling) through
  `components/polls/poll-dialog.tsx`; `BallotForm` and `ResultsBody` are
  split from their loaders. A failed load, vote, create, open or close now
  shows a message instead of closing silently. No action, DAL or RLS
  change. Seen with sample data only; no button was pressed against the
  database. Not addressed: poll actions rely on RLS alone (recurring
  finding 5), and "Close voting" has no confirmation step.

- **Week view density is the viewer's choice (2026-12-19, user).** A
  Roomy / Medium / Compact picker (60 / 44 / 32 px per hour) shows in the
  Events week view; the choice is kept in `localStorage`
  (`events-week-density`), so it is per browser, not per account. Default
  is Medium. Seen with sample data: default, switching, and the choice
  surviving a reload. The picker has a small "Density" label above it, and the
  category filter a matching "Filter" label.

- **Event times also show chapter time (2026-12-19, user).** In the
  Upcoming list and the event dialog, a viewer off the chapter's clock sees
  "11:00 AM – 1:00 PM your time (2:00 PM – 4:00 PM ET)"; on the chapter's
  clock nothing changes. New pure helper `chapterTimeRangeSuffix`
  (`lib/utils/dates.ts`, unit-tested). "Your time" here is the DEVICE's
  zone, because the calendar grids are laid out in it; a profile
  `time_zone` that differs from the device is not applied on this page
  (it is for requirement deadlines). Week/Month grids are unchanged. Seen
  with sample data in a browser set to Pacific and to Eastern.

- **Events page restyled (2026-12-19, user: continue the redesign).**
  `components/events/events-calendar.tsx`: opens on an "Upcoming" list
  (Next 7 days / Later, past events folded away) instead of a mostly empty
  week grid; Week and Month remain. Fixed along the way: Month view's
  arrows moved a week at a time (now a month); the week grid opened at 7 AM
  with evening events out of sight (now scrolls to the week's first event);
  the date arrows showed but did nothing in list view (hidden there); the
  empty state said "Create one to get started" though this page has no
  create button; the calendar rendered on the server in the server's time
  zone and re-rendered in the browser (hydration error) — it now draws
  after mount. Read-only page, no DAL or action changes. Seen at 1440px
  with sample data only.
  (Chapter time was added in the entry above.)

- **Members can open a requirement's page (2026-12-19, user: "admins are
  the only ones that can create requirements but members should be able to
  see their requirements").** `requirements/[id]` used to answer every
  non-admin with "You don't have permission", yet the home page links
  members there. Non-admins now get `MyRequirementDetail`: the title, kind,
  due date and description, their own standing with the same one action as
  the list, and (quota) their own logged entries. They do NOT see other
  members' assignments. Admins keep the existing everyone-at-once view;
  creating/editing stays admin-only (Manage view). The page now also
  answers "not found" when the requirement belongs to a different group
  than the URL. New DAL read `getMyAssignmentForRequirement`. NO RLS or
  action changes: the existing policies already let a member read their
  group's requirements, their own assignment and its entries
  (`requirements_select`, `requirement_assignments_select`,
  `requirement_progress_entries_select` in schema-reference.sql). Rows in
  the Mine list now link to this page. Seen with sample data only; the
  member path has NOT been run against the database.

- **Requirements page restyled to match the new home (2026-12-19, user).**
  One "Requirements" header; admins get a Mine / Manage switch
  (`?view=manage`) instead of both stacked on one long page, and only the
  shown view's data is loaded. Mine: progress card, then Overdue / To do /
  Waiting for an officer / Done as grouped lists (sorted with
  `bucketChecklist`, chapter time), same two actions as before (mark
  done/submit, log quota progress) which now show the action's error
  instead of failing silently. Manage: unchanged apart from its heading.
  New `components/ui/segmented-links.tsx` (the home switch uses it too).
  Presentation only: no DAL or action changes. Seen at 1440px with sample
  data only; NOT seen signed in, buttons not exercised (no database), not
  looked at on a phone width or in dark mode.
  (The admin-only `requirements/[id]` dead end found here is fixed in the
  entry above.)

- **Notification bell stays visible in the collapsed sidebar (2026-12-19,
  user).** `components/layout/app-sidebar.tsx`: the bell used to render only
  when the sidebar was expanded; it now sits under the avatar when
  collapsed. Seen with sample data only: the bell shows and its panel opens
  over the page; unread counts were not seen (no database here).

- **Default in-app accent is now the logo's indigo (2026-12-19, user).** The
  `default` entry in `STATIC_PALETTES` (`lib/utils/color.ts`) changed from
  purple `#7C3AED` to indigo `#3848A6` and is named "Indigo"; the id is
  unchanged so stored choices carry over. A national organization with its
  own `primary_color` still opens in that colour, as before. Seen on the
  home page with sample data only (light mode).

- **Home (group dashboard) redesigned (2026-12-19, user picked layout "B").**
  Title bar ("Home", name · role · term) with the Mine/Chapter switch and
  "Add receipt"; the Mine view opens with summary cards (progress ring, next
  deadline with its one action, and for admins the review queue count), then
  "Needs attention" (overdue + signatures), a dated "Coming up" timeline
  that now also holds open polls (the separate "Votes open" list is gone),
  and "Waiting for an officer". Right column: one card for the group
  (member counts + up to 5 officers) and recent documents. Chapter view
  keeps its content, restyled to match. New pure helpers `comingUp` /
  `nextDeadline` in `lib/utils/home.ts` (unit-tested); components in
  `components/home/home-sections.tsx` (`ProgressCard`, `WaitingBanner`,
  `MyChecklist` removed). Presentation only: same DAL calls, same hrefs, no
  action changes. Seen in a browser at 1440px with sample data only; NOT
  seen signed in, and NOT looked at on a phone width or in dark mode.

- **Renamed to "Chapter Portal"; landing page and the two pickers restyled
  (2026-12-19, user).** `PRODUCT_NAME` is now `Chapter Portal` (README,
  CLAUDE.md and the legal drafts follow). STILL TO DO BY HAND: the
  `platform_settings.product_name` row still says the old name — change it at
  `/platform-admin/settings`. The landing page no longer lists features (not
  all ship at launch): one headline, a sign-in button and three general
  points. The organization picker (`/home`) and the group picker
  (`/[parent]/[org]`) are now card grids from
  `components/home/group-picker.tsx` inside a shared `PickerShell` (top bar
  with the product name and a Sign out button — these screens had no way to
  sign out). Presentation only: no DAL, redirect or href changes.
  `/[parent]/home` was left as it was. Seen in a browser with sample data
  only (temporary preview pages, not committed) — this session had no
  database keys, so NOT seen signed in, and Sign out was not exercised.
  Temporary logo chosen (user, same day): the doorway mark, option A of six
  drawn in a design canvas. It is `components/shared/brand-logo.tsx`
  (`BrandMark`, `BrandLogo`), shown on the landing page, the sign-in card
  and the picker top bar; `app/favicon.ico` is rendered from the same
  drawing. Not yet in the app sidebar or in emails.
  Sign-in page restyled (user, same day): form on the left, brand panel on
  the right on wide screens, via `components/shared/auth-shell.tsx`. The
  submit logic is unchanged; inputs gained ids, labels and autocomplete.
  Reset-password, update-password and claim still have the old card. Seen in
  a browser without a database, so an actual sign-in was NOT exercised.
  Home screen bug fixed (same day): the pill button classes (`PILL`, …)
  lived in the `'use client'` file `quick-status-button.tsx`, and the server
  component `home-sections.tsx` imported them — a server component gets a
  reference, not the string, so Receipt, Sign, Details, Log, Review and
  Verify rendered unstyled. They are now in `components/home/pill-styles.ts`.
  Seen in the dev server with sample data; not checked in a production build.
  Launch is invitation-only (user, same day): chapters cannot add
  themselves; once a chapter is in the system its members are invited by
  email. The landing page says so and offers no sign-up.
- **Officer cutoff and group rules PUSHED (2026-12-19 evening, user:
  "yes").** `20261220000001_officer_cutoff_group_time.sql` and
  `20261220000002_groups_platform_admin_only.sql` are live (dry run listed
  only those two; the 20261220 prefix is the UTC date). Live RLS suite 45/45.
  Probes as the test personas, nothing changed: `group_today` for the test
  chapter and alumni group → 2026-12-19 while the UTC date was 2026-12-20
  (the Eastern default at work); group admin adding a group → refused by
  RLS; deleting its own group → 0 rows; same-value edit of its own group →
  1 row; plain member edit → 0 rows; officer still rush-admin in 2 groups
  through the role. Types regenerated (adds `group_today`). NOT probed live:
  a platform admin's add/edit, and the cutoff with a real open assignment
  (none exists) — offline tests only. `schema-reference.sql` still not
  regenerated (Docker off); the harness loads 20261219000002 onward on top
  of the snapshot.
  FOUND, not fixed: `group_today()` is callable by a signed-out (anon)
  request — `REVOKE … FROM PUBLIC` does not remove Supabase's default grant
  to `anon`. It only returns a group's local date for a known id, so the
  exposure is negligible; a one-line `REVOKE … FROM anon` migration would
  close it (same for `get_my_office_eligible_group_ids`, which returns
  nothing without a session).

- **Platform-admin Relationships screen BUILT (2026-12-19).**
  `/platform-admin/relationships` (nav entry "Relationships") lists every
  relationship on the platform — organization, "A oversees B", status
  (Active / Dormant = `pending` / Ended = `rejected`) — with Activate or
  Reactivate, End, and Remove. Each change is confirmed in place with a
  sentence saying what it does (no browser dialog). `changeGroupRelationship`
  asserts platform admin; `setRelationshipStatusDal` /
  `deleteRelationshipDal` check a row changed; the reads and writes use the
  admin's own client under the policies of 20261219000003. Pure logic in
  `lib/utils/relationship-admin.ts`, 6 tests. No database change. Creating a
  relationship stays with the advisory-group setup form. Check green, 349
  tests. Verified: the list query against the live database (read-only,
  service role) returns the 3 real rows with names. NOT verified: the page
  and its three buttons — they need a platform-admin session.
  Also: the first CI run of the two proposals passed all 23 new assertions
  and failed one OLD one ("assignment ended today", which set
  `term_end = CURRENT_DATE` — the UTC assumption being removed). That
  applied test now uses yesterday, true in either mode.

- **Six more decisions ANSWERED (2026-12-19, evening) and the first two
  WRITTEN — database halves NOT applied.** PR #3 merged (`a9e217c`).
  Answers: (1) `admin@test.com`'s password was changed by the user on
  purpose — DEV.md updated; overseer-screen checks now need the user or a
  new persona. (2) Renaming an organization stays platform-admin only.
  (3) Adding/removing groups: platform admins only. (4) Build a simple
  platform-admin screen to start, end or remove relationships. (5) Officer
  access ends at the chapter's own midnight. (6) Order: 5, 3, then 4.
  *Officer cutoff:* `supabase/proposed/officer_cutoff_group_time.sql` —
  `group_today(group_id)` (the date in the group's `general.time_zone`,
  default America/New_York) replaces `CURRENT_DATE` in
  `get_my_module_admin_group_ids`, `get_my_position_ids`,
  `get_my_officer_group_ids`, `get_my_overseen_person_ids`. App (no database
  dependency): `groupTodayDal` + `groupOwnTimeZone`; every
  `currentHolderFilter` call in `dal/positions.ts` and `dal/reimbursements.ts`
  now passes the group's date — they used the Eastern default regardless of
  the group's zone. Not changed: the Oversight page lists the overseen
  group's officers using the OVERSEEING group's date.
  *Groups:* `supabase/proposed/groups_platform_admin_only.sql` —
  `groups_insert`/`groups_delete` = platform admins; `groups_update` = the
  group's own admins or platform admins; none reads `organization_admins`.
  Offline tests in `test/rls-local/proposed/` (officer_cutoff 11 checks,
  groups 12) — first run is CI on the pull request. Check green, 343 tests.

- **Alumni oversight fix PUSHED (2026-12-19, user: "apply").**
  `20261219000004_alumni_oversight_status.sql` is live (dry run listed only
  that file). Live RLS suite 45/45; regenerated types identical. NOT probed
  live: no test persona is in an alumni-only overseeing group without also
  being in the chapter, so the changed branch is proven by the offline tests
  only (same SQL file, CI green). `schema-reference.sql` still not
  regenerated (Docker off); `REF_UPTO` unchanged, so the harness loads
  20261219000002–04 on top of the snapshot.

- **Two found bugs FIXED (2026-12-19, user: "fix them"); the database half
  of the first is NOT PUSHED.**
  (1) *Alumni-only oversight showed nobody.*
  `20261219000004_alumni_oversight_status.sql` (written, in `migrations/`,
  NOT pushed — awaiting the user's go-ahead) makes
  `get_my_overseen_person_ids` and `group_memberships_oversight_select` match
  `alumni_brother`, the real status slug (no status is called `alumni`).
  `alumni_suspended` deliberately stays out. It sits in `migrations/` rather
  than `proposed/` because the offline fixture now uses `alumni_brother` too,
  and the baseline run must load the fix with it. EFFECT WHEN PUSHED: the
  admins (and, by default, officers) of a group whose relationship grants
  `can_view_alumni` start seeing the alumni-status members of the group
  below — for the real chapter that is about 303 people's names and contact
  rows becoming visible to the alumni group, as Phase 18 intended.
  (2) *Renaming an organization silently did nothing.* `updateOrgDetailsDal`
  now writes the modules and the name only when they changed and checks each
  write changed a row: "Modules not saved — admin access required" / "Only a
  platform admin can rename the organization". DECISION MADE HERE, easy to
  reverse: the name stays platform-admin only (the existing database rule;
  the organization is shared by all its groups) — Org Details shows it
  read-only, with no Save button, to everyone else. `dal/admin.test.ts`, 6
  tests. Check green, 340 tests. Not seen in a browser.

- **Decisions 2 and 1 PUSHED (2026-12-19, user: "1. every status 2. push,
  pr 3. yes").** `20261219000002_office_needs_eligible_status.sql` and
  `20261219000003_relationships_platform_admin_only.sql` are live; PR #3 is
  open. The user confirmed the officer rule covers EVERY status that cannot
  hold office, not alumni alone. The offline tests first ran in CI on the
  pull request (as proposals) and caught a real gap: a platform admin who is
  in neither group could create a relationship but not end or remove one,
  because UPDATE/DELETE only reach rows a SELECT policy shows — added
  `group_relationships_platform_admin_select`. Then 127/127 in proposed mode.
  Live probes as `officer@test.com` (admin of the chapter and of the alumni
  group; nothing changed): same-value settings write on the relationship it
  parents → 1 row; ending it → "Only platform admins can start or end a
  relationship between groups"; deleting it → 0 rows; creating one → "Only
  platform admins can relate one group to another"; ending/deleting the
  housing corp's oversight from the chapter side → 0 rows; status unchanged
  afterwards. Helper calls: member 1 eligible group / 0 officer groups;
  outsider 0 / 0; officer 2 eligible, treasurer-admin in 2 through the role;
  anonymous → empty. Live RLS suite 45/45. Types regenerated (adds
  `get_my_office_eligible_group_ids` only). NOT done: `schema-reference.sql`
  not regenerated (Docker Desktop off) — `REF_UPTO` stays at 20261219000001,
  so the offline harness loads the two new migrations on top of the snapshot.
  NOT verified: a platform admin's writes against the live database (no such
  persona); the position branch of the helpers with a real open assignment
  (none exists live — covered offline only).
  ENVIRONMENT: `admin@test.com` can no longer sign in with the DEV.md
  password — its auth record was updated 2026-12-19 19:16 UTC, not by this
  session. Left alone; DEV.md still lists the old password.

- **Decision 7 BUILT (2026-12-19): the advisory-group form shows who an
  email matches before creating anything.** The form is now two steps:
  "Check and continue" looks the first admin's email up
  (`previewAdvisoryGroupAdmin` → `findPersonsByEmailDal`, service role after
  `assertPlatformAdmin`, exact match with LIKE wildcards escaped) and shows
  one of: a new person will be created; the email belongs to NAME (their
  current groups, account or not) and the group will be added to them; or
  several people share it and the setup would refuse. "Confirm and create"
  then calls the unchanged `provision_advisory_group`. Pure logic in
  `lib/utils/advisory-admin.ts`, 6 tests. No database change. Check green,
  334 tests. NOT verified: the form itself and the lookup against the live
  database — both need a platform-admin session (none of the test personas
  is one). The confirmation is not binding in the database: the function
  matches again at create time, so a person added or changed between the two
  clicks could differ from the one shown.

- **Decision 1 WRITTEN, NOT applied (2026-12-19): who is related to whom is
  decided by platform admins only.**
  National and school needed nothing: they are `organizations` columns
  (`parent_organization_id`, `university_id`) and that table's only write
  policy already admits platform admins alone; no chapter or overseer screen
  writes them. Relationships:
  `supabase/proposed/relationships_platform_admin_only.sql` — creating,
  deleting and any `status` change of a `group_relationships` row need a
  platform admin (or the service role); the overseeing group's admins keep
  editing `settings` (permissions, audience, settings tier); the
  organization-admin branch of `is_relationship_superuser` is dropped. This
  ENDS the propose / accept flow of 20261212000004 — no app screen used it;
  `provision_advisory_group` runs as a platform admin and is unaffected.
  Tests: `test/rls-local/proposed/relationships.test.sql` (16 checks) — NOT
  RUN (Docker off). The six assertions of the old flow were removed from
  `applied/oversight.test.sql`, because the proposed run loads both.
  Consequence to know: a dormant (pending) relationship can now be switched
  on only by a platform admin, and there is no screen for that yet.
  FOUND, not fixed: `updateAdminSettingsDal` (`dal/admin.ts`) updates
  `organizations.name` with the group admin's client; the same policy makes
  that a silent no-op for anyone but a platform admin, and the DAL does not
  check that a row changed (recurring finding #1).

- **Decision 2 WRITTEN, database half NOT applied (2026-12-19): a position
  counts only while the holder's status allows office.** Rule, in both
  halves: the holder needs a current membership in the group whose status
  does not set `override_can_hold_office = false` (flag, not a status name or
  group type; one eligible membership among several is enough).
  WIDER THAN THE QUESTION ASKED — the flag is false today for alumni brother,
  candidate, away, probated, suspended, alumni suspended and expelled, so all
  of those lose position access, not alumni alone. Awaiting the user's OK.
  Live check (read-only): every member of both housing corps and the alumni
  group has status `active`, so nobody there is locked out; no position
  assignment is open anywhere today, so nobody loses access on push.
  App (live once merged): `mayHoldOffice` in `lib/utils/officers.ts`, applied
  in `getActiveSystemRolesForPersonDal` and `holdsCurrentPositionDal`.
  Database: `supabase/proposed/office_needs_eligible_status.sql` (new helper
  `get_my_office_eligible_group_ids()`, used by `get_my_module_admin_group_ids`,
  `get_my_position_ids`, `get_my_officer_group_ids`) with
  `test/rls-local/proposed/office_status.test.sql` — NOT RUN: Docker Desktop
  was off; CI's `rls-local` job will run it on the pull request. Until the SQL
  is pushed the app hides the screens but the database would still accept
  such a holder's writes. Not changed: notification audiences
  (`getTreasurerPersonIdsDal`, `getHouseManagerPersonIdsDal`) and the
  officers list still include every recorded holder.
  FOUND, not fixed: the "alumni only" oversight rules
  (`get_my_overseen_person_ids`, `group_memberships_oversight_select`) match
  `slug = 'alumni'`, but the live status is `alumni_brother` — so a
  `can_view_alumni`-only relationship (the alumni group `supports` the
  chapter) sees no members at all. The offline fixture uses `alumni`, which
  is why the tests pass.

- **Decision 6 BUILT (2026-12-19): the time zone is the chapter's own
  setting.** `general.time_zone` is now `lockable: false` like the handover
  period, so it drops out of `OVERSEER_SETTINGS`; `overseerTierFromJson`
  discards any value or lock stored for a non-lockable key (so it is neither
  forced nor inherited as a default); the overseer schema, form and section
  type lose `general`, and a save clears a stored `general` section. Live
  check (read-only): none of the 3 relationships stores one, so nothing
  changes for anyone today. No database change. Check green, 328 tests. Not
  seen in a browser (extension not connected): the overseer settings form
  without its time-zone row.

- **Seven open decisions ANSWERED by the user (2026-12-19). PR #1 merged
  into `main` the same day (`356ddf4`). Nothing below is built yet.**
  1. *Structural locks* — REPLACES the lockable-by-overseer part of Phase 18
     decision 2 for these three: a group's national, its school, and its
     advisory relationships (`group_relationships`) may be changed by
     **platform admins only** — not by the chapter's admins and not by the
     overseeing group. No lock toggle. TO BUILD: database guard + remove or
     disable any chapter/overseer UI that writes them. (Terminology and
     voting thresholds stay overseer-lockable.)
  2. *Alumni status and officer access* — a member whose status in the group
     is alumni gets **no officer access** from a position there, even if the
     assignment is still open. TO BUILD: status check in the officer helpers.
     CHECK FIRST: what status the members of the housing corp / alumni /
     advisory groups actually carry — if they are alumni-status in those
     groups this rule would lock their officers out, and the rule must be
     expressed through the status's own flags, never the group type.
  3. *Admins editing members' personal details* — **keep as is** (allowed).
  4. *Default oversight audience* — **"Admins and officers"** stays.
  5. *Handover days* — apply to **every group**, default 14; stays.
  6. *Time zone* — **the chapter's own setting only**: the overseeing group
     may no longer set or lock it (same as the national). TO BUILD: registry
     flag for the overseer tier (like `national: false`), drop it from the
     overseer settings form and schema; check for stored overseer values.
  7. *`provision_advisory_group` email match* — keep reusing an existing
     person on an exact single match, but **show the matches (name + email)
     and ask for confirmation before creating anything**. TO BUILD: lookup
     function (platform-admin only) + preview step in the advisory-group form.

- **Prospect photo privacy PUSHED (2026-12-19, user: "yes").** The 10-Dec
  proposal is now `20261219000001_prospect_photo_privacy.sql` and live (one
  edit on adoption: the object name is qualified as `objects.name` so a
  future `prospects.name` column cannot shadow it). Reads of the
  `prospect-photos` bucket are limited to the uploader and to members of the
  prospect's group; the bucket takes images only, 5 MB. Probes with a
  temporary prospect and two temporary objects in the test chapter (all
  removed): photo attached to a prospect → uploader yes, chapter member yes,
  outsider no; upload not attached to a prospect → uploader yes, another
  chapter member no, outsider no; a text file upload → refused; outsider
  listing the folder → nothing. Live RLS suite 45/45. Storage is outside the
  public-schema dump, so types and `schema-reference.sql` are unchanged;
  harness `REF_UPTO` bumped so the offline run does not try to load it.
  This closes the "STILL OPEN" note in the entry below. Not checked: the
  recruitment board in a browser after the change (it reads through the same
  signed-URL call the probe used).

- **PR #1 opened into main; offline RLS harness fixed (2026-12-19).** The
  branch's first CI run failed `rls-local` 5 of 87. Cause: a stale test
  fixture, not an access bug — the Phase 18 migration's DATA changes
  (`can_view_requirements` / `can_view_alumni` on the relationship types,
  `proposed_by` on relationships) used to be applied on top of the fixture;
  once `schema-reference.sql` was regenerated through that migration (schema
  only, no rows) they no longer were. `test/rls-local/fixture.sql` now
  carries them. Added 10 offline assertions for the oversight audience
  (officer sees roster/officers, cannot write or change settings; admins-only
  hides it from officers but not admins; ended today → nothing; inside the
  handover period → still visible). 106/106, run in a throwaway
  `postgres:16` container (`docker run … postgres:16`, then `run.sh` inside
  it) — this machine has no `psql`, but that works.
  Second CI failure, same job: `run.sh proposed` loads every file in
  `supabase/proposed/`, and `prospect_photo_privacy.sql` touches the storage
  schema the harness does not have. `run.sh` now skips proposals that touch
  storage (and says so). STILL OPEN, and not a test matter: that proposal has
  never been applied, so prospect headshots remain readable by any signed-in
  user platform-wide (recurring finding #4).

- **18.7 migration PUSHED (2026-12-19, user: "yes").**
  `20261218000005_provision_advisory_group.sql` is live. Probes: anonymous
  call → permission denied; a group admin who is not a platform admin →
  "Only platform admins can provision groups", nothing created. Live RLS
  suite 45/45. Regenerated types are identical to the hand-added entry;
  `schema-reference.sql` regenerated; harness `REF_UPTO` bumped. NOT
  verified: the SUCCESS path and the onboarding form — both need a platform
  admin session, and no test persona is (or should be made) one. First real
  use should be against the test organization.

- **Time zone is not a national setting (2026-12-19, user: a national's
  chapters span every US time zone, so a national default makes no sense).**
  `SETTINGS_REGISTRY` entries gain `national: false` (time zone, handover
  days): `nationalTierFromJson` drops any value or lock stored for those
  keys, and `nationalSettingsSchema` no longer accepts a `general` section.
  The chapter sets its own zone; the overseeing group (local, like the
  chapter) may still set or lock it; unset falls back to the built-in
  default. This closes the "national `general` section is dropped on save"
  note in the 18.6 entry — it is now by design. No schema change, no stored
  data affected (no national had one).

- **Browser pass on the 2026-12-18 work (production build on :3101, test
  tenant only).** Seen working: (1) 18.6 — as the test housing corp's admin,
  Oversight → "Settings and locks": set House label "Lodge" + Lock → Saved;
  the test chapter's Settings → Terminology row then read "Locked by Test
  Housing Corp / Lodge" with no input; clearing the value and saving removed
  it (relationship settings back to `{"proposed_by":"parent"}`). (2) 18.4 as
  a NON-ADMIN OFFICER (outsider persona with a temporary member role +
  position in the test housing corp): Oversight in the nav, roster and
  officers visible, no audience control, no settings tab, `?view=settings`
  falls back to the roster. (3) "Outgoing · helping until Dec 27" tag on the
  chapter's Officers page and in the oversight officers view (temporary
  assignment ending 12-28 in a temporary earlier term). (4) The handover
  card ("Default (14 days)."). (5) The no-access page for a signed-in
  person opening a group they are not in (two different pages). All
  temporary rows deleted; the tenant re-inspected and unchanged. NOT seen:
  the handover note inside the rollover form (needs an upcoming term plus
  current holders), the contract table with real packets (the test tenant
  has none), more than one overseen group, and `/platform-admin/onboarding`
  with the 18.7 form (no test persona is a platform admin, and none should
  be made one).

- **No-access page for a group you do not belong to (2026-12-18).** The 23
  group pages sent a signed-in person with no context to `/login`
  (`if (!ctx) redirect('/login')`), racing the group layout's `notFound()` —
  a signed-in outsider landed on the sign-in form, or bounced. They now call
  `notFound()`, and a new `app/not-found.tsx` says the page does not exist or
  the account has no access (deliberately the same message for both), with a
  link to `/home`. `if (!user) redirect('/login')` is unchanged.

- **17.9 auth-check consolidation DONE (2026-12-18, user go-ahead: "let's do
  2 and 3").** No schema change. `isPlatformAdmin` and `assertPlatformAdmin`
  are now one implementation, the database's `is_platform_admin()`
  (`getGroupContext` uses it too instead of its own table read).
  `getCurrentOrgId` asks `get_my_group_ids()` instead of hand-rolling the
  membership test. BEHAVIOUR CHANGE, intended: the old check ignored
  `ended_at` and judged a person by one arbitrary membership row, so an
  ENDED membership passed the app check (RLS then refused the write
  silently) and a person with one expelled row among several could be
  wrongly refused. Now the action layer and RLS agree exactly. Platform
  admins who are not members of a group still cannot run that group's
  actions — unchanged. 5 unit tests (`lib/auth/org-context.test.ts`).

- **18.7 advisory-group setup step BUILT — migration NOT PUSHED
  (2026-12-18).** `/platform-admin/onboarding` gains "Add an advisory group
  to an existing chapter", and the wizard's success panel offers the same
  form as step 5 for the chapter just created (`AdvisoryGroupForm` →
  `provisionAdvisoryGroup` → `provisionAdvisoryGroupDal`). One new database
  function, `provision_advisory_group`
  (`20261218000005_provision_advisory_group.sql`, written, awaiting the
  user's go-ahead to push): platform admins only, one transaction — the
  group (non-primary, same default features a chapter gets), Admin/Member
  roles, a first term copied from the chapter's active term, the first
  admin's membership, and the relationship with the new group as the parent
  side (`active`, or `pending` for a dormant group). The first admin is
  matched by email to an existing person when exactly one has it (an alumnus
  already on a roster) instead of creating a duplicate; a claim link comes
  back only when that person has no account. Nothing sends email.
  `lib/supabase/types.ts` carries a HAND-ADDED entry for the function until
  types are regenerated after the push. Until the push the form fails with
  "function not found". Not exercised at all yet.

- **18.6 overseer lock UI BUILT (2026-12-18, user: "let's do 2 and 3").** No
  schema change. `getOverseerTierDal` (dal/platform-settings) reads the
  oldest ACTIVE `oversees`/`governs` relationship with the group as child;
  the tier now feeds every resolution path (group context,
  `resolveGroupSettingsDal`, the bid-threshold lookup), so an overseer's
  value is the group's default and an overseer's lock beats the group's own
  value — including at the group's write action, which already refused
  locked keys. Write surface: Oversight page → "Settings and locks" (admins
  of the overseeing group, `oversees`/`governs` only) →
  `updateOverseerSettingsAction` → `group_relationships.settings`
  (`terminology` / `governance` / `general` / `locked`, beside
  `permissions` / `audience` / `proposed_by`, which are kept). Full-form
  save; a lock needs a value; only `lockable` registry keys are offered, so
  the group-only handover period is not. The chapter's Terminology tab names
  the overseeing group as the source. 6 unit tests. NOT done: the STRUCTURAL
  locks the user asked for on 2026-12-10 (national, school, the advisory
  relationships) — those are columns and rows, not settings, and need a
  database guard (schema change — ask first). Noticed, not fixed:
  `mergeNationalSettingsSections` drops the national `general` section, so a
  national time zone cannot be saved (no UI sends one today). Not yet seen
  in a browser at commit time.

- **Oversight audience migration PUSHED (2026-12-18, user: "yes").**
  `20261218000004_oversight_audience.sql` is live. Probes as
  `outsider@test.com` with a temporary non-admin membership, position and
  assignment in the test housing corp (all deleted; relationship settings
  restored): plain member → sees nothing of the chapter; officer, default
  audience → roster 3 / positions 4; officer write to the chapter's positions
  → 0 rows; officer changing the relationship's settings → 0 rows; audience
  `admins` → nothing; assignment ended today → nothing; outgoing with 5 days
  left → roster and positions again. Live RLS suite 45/45. Types regenerated
  (adds `get_my_officer_group_ids`), `schema-reference.sql` regenerated,
  harness `REF_UPTO` bumped. Still not verified: the page in a browser AS a
  non-admin officer, the contract table with real packets, more than one
  overseen group.

- **18.4 Oversight page BUILT (2026-12-18).** `/[group]/oversight` under the
  overseeing group: pick an overseen group, then Roster / Officers / Rooms and
  contracts — each section offered only if the relationship's permissions
  open it (`lib/utils/oversight-views.ts`). Read-only: reuses `OfficerList`
  and `OccupancyView` (`canManage={false}`), plus a plain roster table (name,
  role, status, school email — no sensitive details) and a signed / not-signed
  contract table. No separate "oversight context" loader was needed: the page
  runs in the overseeing group's own context and loads the child by id
  (`dal/oversight.ts`). Nav entry "Oversight" appears only when
  `canSeeOversight` (new on the group context).
  **AUDIENCE — user decision 2026-12-18, REPLACES Phase 18 decision 3
  ("admins only"):** "house corp officers can see that information not just
  the admins. Maybe this should be a setting to decide." Built as a
  per-relationship setting `group_relationships.settings.audience`: default =
  the overseeing group's admins AND its current officers (anyone holding a
  position there now, incl. the handover period); `'admins'` = admins only.
  The overseeing group's admins choose it on the Oversight page
  (`setOversightAudienceAction`; the existing relationship guard already
  limits settings changes to them). The default (officers included) is MY
  reading of the user's sentence — confirm.
  **NOT YET LIVE in the database:** migration
  `20261218000004_oversight_audience.sql` (new `get_my_officer_group_ids()`,
  and `get_my_overseen_group_ids()` admits officers unless narrowed) is
  written and dry-run clean but NOT pushed. Until then officers get the nav
  entry and page but the database returns them nothing; admins are unaffected.
  Neither real nor test overseeing group has any positions today, so no one
  gains access the moment it is pushed.
  Verified: check green, 311 tests. Browser (admin@test.com, test housing
  corp, prod build :3101): nav entry, roster (3 members), officers, rooms
  (2 residents) and "no contracts" all render; changing the audience to
  "Admins only" saved and survived a reload. NOT verified: an officer who is
  not an admin (needs the migration), the contract table with real packets,
  more than one overseen group, the RLS suite's overseer personas.
  Found, not fixed: a signed-in person opening a group they do not belong to
  appears to hang the tab (redirect to /login and back) — predates this work.

- **Handover days is a GROUP-LEVEL setting (2026-12-18, user: "The handover
  days should be a chapter level item").** `general.handover_days` is no
  longer lockable or inherited: `handoverDays()` counts only a value whose
  source is the group itself (else the built-in 14), and
  `nationalSettingsSchema` rejects the key (group settings use the new
  `groupGeneralSettingsSchema`). The admin card dropped its "inherited /
  locked" states. So the earlier "no national screen for the value" gap is
  closed by design — there is deliberately none. No schema change. Check
  green, 302 tests. Card still not exercised in a browser.

- **Officer handover migration PUSHED (2026-12-18, user: "yes").**
  `20261218000003_officer_handover_period.sql` is live. Probes with temporary
  treasurer assignments in the test chapter (all deleted): member with an
  assignment ending in 10 days / tomorrow / open → module admin and position
  holder; ending today or 10 days ago → neither; non-member ending in 10 days
  → neither. Live RLS suite 45/45. Types unchanged; `schema-reference.sql`
  regenerated, harness `REF_UPTO` bumped. Still open from the entry below:
  browser run of the card / rollover form / Officers tag, no national screen
  for the value, UTC-vs-chapter-time cutoff on the last day.

- **Officer handover period BUILT (2026-12-18; user approved: window in
  rollover, 14-day default, full access for the outgoing officer).**
  Setting `general.handover_days` (0–60, default 14, lockable; card on
  Admin → Organization next to the time zone). Rollover
  (`turnoverPositionsDal`) now ends outgoing assignments on today + N in
  chapter time instead of today; `term_end` = first day WITHOUT access.
  "Holds it now" = `term_end IS NULL OR term_end > today`, in one place
  app-side (`currentHolderFilter`, `dal/positions.ts`; used by the four
  position helpers and the proposal-holders query). Officers page lists the
  outgoing officer as "Outgoing · helping until <date>"; a position held only
  by an outgoing officer still counts as vacant. Check green, 301 tests; the
  filter probed live on temporary test-chapter rows (deleted).
  **NOT YET LIVE in the database:** migration
  `20261218000003_officer_handover_period.sql` (same rule in
  `get_my_module_admin_group_ids`, `get_my_position_ids`,
  `get_my_overseen_person_ids`) is written and dry-run clean but NOT pushed —
  until it is, an outgoing officer sees the module screens but the database
  refuses their writes. No assignment has a future end date today, so nothing
  is broken meanwhile. Not done: no national-level screen to set or lock the
  value (same as the time zone — the resolver honours it, nothing writes it);
  rollover and the Officers page not exercised in a browser; the database
  compares against the UTC date, the app against chapter time.

- **Past-officer access CLOSED (2026-12-18; user: "1. drop 2. set each
  assignment end date to its term's end date 3. add the check").** Migration
  `20261218000002_close_past_officer_access.sql`, pushed to the live database:
  (1) `DROP VIEW current_system_role_holders` — an unauthenticated read now
  fails; (2) every assignment in a `completed` term gets `term_end` = the
  term's `ends_on` — 244 of 244, none open; (3)
  `get_my_module_admin_group_ids()` and `get_my_position_ids()` also require
  `group_id IN (SELECT get_my_group_ids())`. Live probes with temporary
  treasurer assignments in the test chapter (deleted): a member with one →
  module admin and position holder; `outsider@test.com` with one → neither.
  Live RLS suite 45/45 before and after. Types and `schema-reference.sql`
  regenerated (view gone), harness `REF_UPTO` bumped. Consequences: nobody in
  the real chapter holds a module role (treasurer / house manager / rush
  chair) until officers are entered for the active term — full-access admins
  are unaffected; the Officers page still shows Spring 2025 with its notice.
  Note: the membership check admits any non-expelled, non-ended membership,
  so an ALUMNI-status member with an open assignment still passes.
  **OPEN DESIGN QUESTION (user, 2026-12-18): handover overlap** — an outgoing
  officer should be able to help the incoming one for a short period.
  Today rollover (`applyPositionTurnover`) ends every outgoing assignment the
  day it runs. Not built; recommendation given to the user.

- **Past-officer exposure TRACED (2026-12-18, read-only; nothing changed).**
  The design is sound — "current" = `term_end IS NULL`, and rollover closes
  old assignments — but the 244 imported assignments (Spring 2011 – Spring
  2025) were never closed. Live counts, real chapter: 86 people hold an open
  assignment (70 now alumni); open treasurer 7 (6 alumni), house manager 10
  (all alumni), rush chair 12 (11 alumni); 39 on a `has_budget` position.
  What trusts it: `get_my_module_admin_group_ids()` (24 policies + 5 trigger
  checks + 7 action gates: budgets, reimbursements, events, prospects,
  housing lotteries/points, facilities, issues, documents, signing packages —
  and it does not check membership status at all), `get_my_position_ids()`
  (budget proposals + line items), `get_my_overseen_person_ids()` (overseers
  see every past officer's person row), `getActiveSystemRolesForPersonDal`
  (module UI), treasurer / house-manager notification audiences, the
  reimbursement approver fallback, and the "holders" shown on budget and
  reimbursement pages. **Latent today:** all 404 persons have a confirmed auth
  account, but only 4 have ever signed in and none of the 86. It goes live the
  moment one of them signs in (password reset works).
  **Live today, separate issue:** the view `current_system_role_holders`
  (2026-04 phase-1 migration; no app code uses it) is granted to `anon` and
  bypasses RLS — 77 rows of full name + position title are readable with the
  public anon key, no login. Verified with an unauthenticated count.
  Fixes NOT made (data + RLS — user's call): close the imported assignments
  (`term_end` = their term's end date), drop or lock the view, and consider a
  membership check inside `get_my_module_admin_group_ids()`.

- **Task 18.5 COMPLETE (2026-12-18): current-officers page.**
  `/[parent]/[org]/[group]/officers`, open to every member of the group, in the
  sidebar under Members ("Officers", gated on the `members` feature like the
  roster). Positions grouped by type (exec, board, house, committee, other),
  each with its holders (photo, name → profile when the viewer may open the
  roster, email, "Acting"), vacancies shown. `lib/utils/officers.ts` (pure,
  3 tests) + `dal/officers.ts` `getOfficerRosterDal(supabase, groupId)` +
  `components/members/officer-list.tsx` — all keyed on a group id and with an
  optional `memberBase`, so **18.4 reuses them for the overseer view** (the
  `*_oversight_select` policies already admit `can_view_leadership`).
  **Which term:** the ACTIVE term's assignments, else the most recent term
  that has any, with a notice saying so. Live data (read-only probe): the real
  chapter resolves to Spring 2025 (29 holders, 31 positions, 6 vacant) because
  nothing is entered since — and its active term is still "Spring 2026".
  Home's "All N officers →" link now goes here (it went to the roster).
  Browser-verified in the test chapter as officer and as plain member with two
  temporary assignments (since deleted). `npm run check` green, 294 tests.
  **Finding, NOT fixed (authorization — ask first):** assignments are per
  term, but `getActivePositionHoldersDal`, `getTreasurerPersonIdsDal`,
  `getHouseManagerPersonIdsDal` and `getActiveSystemRolesForPersonDal`
  (`dal/positions.ts`) treat `term_end IS NULL` as "current". All 244 imported
  assignments in the real chapter have `term_end` NULL, so every past
  treasurer / house manager since 2011 may count as a current one wherever
  those helpers gate something. Home's own officers card duplicates the term
  logic in `dal/dashboard.ts` (left as is).

- **`npm run check` green again (2026-12-18).** Added `.gitattributes`
  (`* text=auto eol=lf`) and converted the 139 CRLF working files to LF — no
  content change in git. That unmasked three real formatting slips from 19.5
  (dashboard page, home sections, requirement detail), now formatted. Biome 0
  errors, typecheck clean, 291 tests pass.

- **`supabase/schema-reference.sql` regenerated (2026-12-18)** from the live
  database, through `20261218000001`. Docker Desktop IS available on this
  machine (the "needs Docker" notes were stale). The first `supabase db dump`
  pulled the Postgres image and then failed at the pooler (`EAUTHQUERY
  unsupported or invalid secret format`); an immediate retry succeeded.
  `test/rls-local/run.sh` `REF_UPTO` bumped to `20261218000001` so migrations
  are not loaded twice. **The offline harness was NOT run afterwards** (no
  `psql` here): its fixture now loads AFTER the hardening triggers instead of
  before them, so it may need adjusting the first time it runs.

- **Group-settings write fix APPLIED (2026-12-18; user: "yes" to deleting the
  row and pushing).** The stale `organization_admins` row (`admin@test.com` on
  `epsilon-theta`) was deleted with the service role — the table is now empty
  — then `20261218000001_group_settings_write.sql` was pushed (dry run: only
  pending migration): `organization_admins_select` via
  `get_my_organization_ids()`; `groups_update` = full-access admins of the
  group OR organization admins, with WITH CHECK; `groups_guard` trigger freezes
  `id`, `organization_id`, `group_type`, `is_primary`, `slug` for end users
  (platform admins and the service role exempt). Live probes as the personas,
  same-value writes: officer and admin@test update the test chapter (1 row);
  member, outsider → 0 rows; officer and admin@test on the REAL chapter → 0
  rows; slug / organization_id change → 42501; both groups unchanged after.
  Live RLS suite 45/45 before and after; types unchanged. Browser: the chapter
  time-zone card now saves (Central → "Set here. It is now 2:53 PM chapter
  time.") and "Use default" restores it; the test chapter is back on the
  default. Fixed in the card: the dropdown kept showing the cleared zone.
  No offline harness test (no local Postgres). `groups` INSERT/DELETE policies
  still read `organization_admins` (now empty) — unchanged, so only the
  service role / platform admin can create or delete groups.

- **Group-settings write fix: PROPOSED, not applied (2026-12-18).** The user
  approved fixing `organization_admins_select` and pushing; before pushing, a
  data check showed that is not enough and not safe on its own:
  `organization_admins` holds exactly one row — `admin@test.com` (public
  password) on the REAL organization `epsilon-theta`, granted 2026-04-06 — and
  none for any real person or the test org. So (a) with the recursion gone,
  real officers would still be refused (policy = organization admins; app gate
  = full-access group admin), and (b) the test persona could rewrite the real
  chapter's group rows over REST; the recursion is what blocks that today.
  It is ALREADY a "relationship superuser" for the real chapter's groups via
  `is_relationship_superuser()` (SECURITY DEFINER, reads that table).
  `supabase/proposed/group_settings_write.sql` holds the full fix: delete the
  stale row, break the recursion, let full-access group admins update their
  group, freeze identity columns in a `groups_guard` trigger. Live RLS suite
  45/45 before (nothing changed). **Waiting on the user** for: deleting the
  row, and the wider `groups_update` boundary.

- **Phase 19 browser pass (2026-12-18), as `officer@test.com` in the test
  tenant, production build on :3101.** PASS: My Profile time-zone card (save
  Pacific → "It is now 12:12 PM for you"; back to device); requirement dialog
  (hint, create, edit prefill = chapter dates; stored `due_at`
  2026-12-23T04:59:59.999Z, `occurs_at` 05:00Z); my requirements, manage list
  and requirement detail ("Due Dec 22, 8:59 PM your time (11:59 PM ET)" as a
  Pacific viewer, "Due Dec 22" on the chapter clock, event day "Dec 21"); home
  ("Due Tue, Dec 22"); recruitment add-event (7:00 PM typed → stored 00:00Z →
  "Mon, Dec 21, 4:00 PM your time (7:00 PM ET)" in list and calendar detail);
  no console errors. Test rows deleted afterwards.
  **FAIL — 19.2 chapter time-zone card cannot save: `infinite recursion detected
  in policy for relation "groups"`.** Not a Phase 19 bug: `groups_update` reads
  `organization_admins`, and `organization_admins_select` reads `groups`, so
  EVERY end-user UPDATE on `groups` is rejected (settings, terminology,
  features, rush period — anything via `updateGroupSettingsDal` /
  `updateOrgDetailsDal`). Both policies date from the v3 migration and are in
  `schema-reference.sql`. Fix is an RLS change (e.g. `organization_admins_select`
  via the SECURITY DEFINER `get_my_organization_ids()`) — **§0 stop-and-ask;
  waiting on the user.** Until then every chapter runs on the platform default
  zone (America/New_York), which is correct for the real chapter.
  Also seen: with a personal zone that differs from the device, calendar grid
  pills still show device time ("7:00 PM") while the detail shows the personal
  zone — the grid is device-zone by the Phase 19 adopted default.
  NOT covered: housing-contract payment date (creating a packet sends signature
  requests and uses `confirm()`), reminder cron text.

- **Task 19.6 COMPLETE (2026-12-18): server text in the recipient's zone —
  PHASE 19 CODE COMPLETE.** The reminder cron (`app/api/cron/reminders`) is the
  only server code that writes a date into text; its due-soon/overdue titles
  (which the reminder email reuses) were `YYYY-MM-DD` in `DEFAULT_TIME_ZONE`.
  Now `dueReminderTitle` / `recipientTimeZone` (`lib/utils/reminders.ts`):
  personal zone ?? the group's chapter zone — "is due Dec 17" on the chapter
  clock, "is due Dec 17, 8:59 PM your time (11:59 PM ET)" off it. Notifications
  already written keep their old text. 3 new tests (291 total); lint, typecheck
  pass. One earlier full run reported a worker error on a slow machine and
  passed clean on rerun. **Still owed for Phase 19:** a browser pass over
  19.2–19.5 (chapter card, profile card, entry forms, dual display), the CRLF
  fix for `npm run check`, and `supabase/schema-reference.sql`.

- **Task 19.3 COMPLETE (2026-12-18): personal time zone.** User approved the
  push ("yes", 2026-12-18): `20261217000001_person_time_zone.sql` applied to the
  live database with the installed CLI 2.84.2 (dry run showed it as the only
  pending migration; **`npx supabase` now resolves to 3.7.0, which rejects
  `[inbucket]` in `supabase/config.toml` — use the installed `supabase`**).
  Types regenerated (3 lines, `persons.time_zone`). `Person.time_zone`,
  `updateProfileSchema.time_zone` (IANA-validated, null = device),
  `updateMyProfile` self-editable field, My Profile → "Time zone" card
  (`components/profile/personal-time-zone-card.tsx`: "This device's time zone"
  first, then the same zone list as the chapter card). `useViewerTimeZone()` =
  personal setting ?? device. 2 new schema tests (288 total); lint, typecheck
  pass. `supabase/schema-reference.sql` NOT regenerated (needs Docker).
  NOT browser-verified.

- **Task 19.5 COMPLETE (2026-12-18): dual display.** (Also ahead of 19.3 — see
  19.4.) New pure formatters `dualTimeText` / `dualDeadlineText` in
  `lib/utils/dates.ts`, a `useViewerTimeZone()` hook in `org-context.tsx`
  (device zone today; **19.3 plugs `persons.time_zone` in here**; server render
  and hydration use the chapter zone, so no hydration mismatch) and three client
  components in `components/ui/zoned-time.tsx`: `DeadlineText`, `EventTimeText`,
  `ChapterDayText`. On the chapter's clock a reader sees what they saw before
  ("Due Dec 17", "Thu, Dec 17, 7:00 PM"); off it, "Dec 17, 8:59 PM your time
  (11:59 PM ET)" / "Thu, Dec 17, 4:00 PM your time (7:00 PM ET)" — the chapter
  date is repeated only when the day differs. Used in: my requirements,
  requirement detail, manage list, recruitment event list + calendar detail.
  A requirement's event day (`occurs_at`) shows as the chapter's calendar day,
  no dual. **Home is server-rendered, so it shows chapter dates only** ("Due
  Thu, Dec 17" — adopted default, user may veto): the page now buckets and
  labels with the group's zone instead of `DEFAULT_TIME_ZONE`. Also fixed:
  progress-entry `occurred_on` (a bare date) showed the day before in US zones
  on requirement detail. 4 new tests (286 total); lint, typecheck pass;
  `npm run check` still red on CRLF only (see 19.4). NOT browser-verified.

- **Task 19.4 COMPLETE (2026-12-18): entry in chapter time.** (Done ahead of 19.3,
  whose migration `20261217000001_person_time_zone.sql` is written but NOT pushed
  — waiting on the user's go-ahead.) The recruitment add-event form and the
  requirement create/edit dialog read `useOrg().chapterTimeZone` and convert with
  `zonedDateTimeToIso` / `zonedDayEndIso` / `zonedDayStartIso` / `isoToZonedDate`;
  `createContractPacket` resolves the group's zone server-side and stores the
  payment due date as the END of that chapter day (it was UTC midnight — the
  evening before in Eastern). Each form says "chapter time (Eastern Time)". The
  2026-12-16 browser-zone shims (`local*`) and their 5 tests are deleted — no
  call sites left. Lint (0 errors), typecheck, 282 tests pass. **`npm run check`
  itself fails at `biome check`** on 97 files this task did not touch: they are
  checked out with CRLF (`core.autocrlf=true`, no `.gitattributes`) and Biome
  wants LF — an environment issue, fix pending the user's choice. Browser check
  still owed for 19.2 + 19.4.

- **Task 19.2 COMPLETE (2026-12-17): chapter time-zone setting.** Registry key
  `general.time_zone` (lockable; stored at `groups.settings.general.time_zone`,
  national may set/lock it later — no national UI yet), `general` section added to
  the flattener and to the group + national Zod schemas (IANA name validated via
  `isValidTimeZone`), write action validates it, `chapterTimeZone(effective)`
  falls back to `DEFAULT_TIME_ZONE` (America/New_York). `useOrg().chapterTimeZone`
  on every page. Admin → Org Details → "Time zone" card (US zones first, all IANA
  zones after; shows source/lock; "Use default" clears). Terminology tab now lists
  only terminology/governance keys. No schema change. 4 new settings tests (287
  total) + typecheck pass. Browser check deferred to after 19.4.

- **Phase 19 APPROVED (2026-12-16); task 19.1 COMPLETE: zone-aware helpers.**
  `lib/utils/dates.ts`: `zonedDateTimeToIso`, `isoToZonedDateTime`,
  `zonedDayStartIso`/`zonedDayEndIso`, `isoToZonedDate`, `formatInZone`,
  `zoneShortLabel`/`zoneLongLabel`, `sameWallClock`, `formatDual`,
  `isValidTimeZone`, `deviceTimeZone` — pure Intl, DST rule = JS Date
  "compatible" (skipped time moves forward, repeated time takes the first). The
  2026-12-16 browser-zone helpers are now thin shims over these until 19.4 moves
  their call sites to chapter time. 15 date tests pass locally and with TZ=UTC
  (the user's example: 7 PM ET → 4 PM PT; both 2026 DST changes; Sydney).

- **Timezone fix for event times and requirement dates (2026-12-16, user: "fix
  the timezone bug next").** Forms sent zone-less strings that Postgres stored
  as UTC: a 7:00 PM recruitment event showed as 2:00 PM (EST), and a requirement
  "due Dec 17" showed as Dec 16 and counted as overdue at 7 PM the night before.
  New browser-side helpers in `lib/utils/dates.ts` (`localDateTimeToIso`,
  `isoToLocalDateTime`, `localDayStartIso`, `localDayEndIso`,
  `isoToLocalDate`) parse by parts; the recruitment add-event form and the
  requirement create/edit dialog use them. **Adopted default (user may veto):**
  a requirement's due date = END of that local day (23:59:59.999); its event
  date = start of the day. Server schemas (`createRecruitmentEventSchema`,
  `updateEventSchema`, `create/updateRequirementSchema`) now require an ISO
  date-time WITH a zone, so a naive string is rejected instead of silently
  stored as UTC. No data migration needed: probe found no real rows affected
  (only the 17.8 test event). Tests: 5 helper tests (pass in UTC and Eastern) +
  3 schema tests; 275 unit tests, typecheck pass. **NOT browser-verified:** the
  Chrome extension's navigations to app pages failed ("error page") while an
  in-page fetch of the same URL returned 200 — browser-side problem, left for
  the next session. The 17.8 week-title quirk is still open.

- **Task 17.8 COMPLETE (2026-12-16): the four largest client components split.**
  No behavior change intended; JSX moved verbatim, then seams wired.
  `events-panel` 1,065 → 162 lines + `components/recruitment/events/`
  (add-event-form, event-check-in, event-list, event-calendar,
  calendar-hours-settings, month-grid, time-grid); the calendar math moved to
  `lib/utils/calendar-layout.ts` (+12 unit tests: hour window, lane layout,
  month cells, navigation). `budget-detail` 934 → ~170 + `components/budget/detail/`
  (status bar, summary, add-proposal form, proposal card, line-items table,
  add-line-item form); status maps shared with `budget-list` via
  `components/budget/budget-status.ts` (they were duplicated). `issue-list` 758
  → 127 + report form, card, photos, manage panel, labels. `reimbursement-list`
  740 → 107 + submit form, card, receipt links, actions panel, status.
  `FilterButton` (identical copies in issues + reimbursements) →
  `components/shared/filter-button.tsx`. One deliberate nuance: the manage /
  actions panels now remount when reopened, so a half-typed note is cleared on
  reopen (previously kept). Verified in a production build (`next start`) as
  officer@test.com in the test chapter, driving the UI with DOM events (the
  Chrome extension's synthetic clicks did not reach React handlers on this
  machine): events — create, list expand + check-in body, month/week/day,
  navigation, hours settings incl. invalid range; budget — create, add
  proposal, add/edit/delete line items, totals + by-category, submit, return
  with note, resubmit, compile, review buttons, return to draft; issues —
  report with facility→room lookup and a photo, signed-URL photo view,
  acknowledge, in progress, assign, resolve with note; reimbursements — two
  requests (one with receipt), signed-URL receipt, approve, pay out with note,
  reject with reason. NOT exercised (they raise `confirm()` dialogs that block
  the browser session): budget approve/ratify/start vote/delete, issue
  escalate/delete, reimbursement withdraw/apply credit. Typecheck + 267 unit
  tests pass. Test rows left in the test chapter (named "Split check: …").
  **Found, NOT fixed (pre-existing, need the user):**
  (a) recruitment event times are saved as UTC — the form sends a naive
  `datetime-local` string, so 7:00 PM shows as 2:00 PM in EST (same likely in
  other datetime-local forms); (b) the calendar week title within one month
  renders "Dec 13 – 2026 (day: 19)" (Intl format with day+year only);
  (c) **`seed-features.ts` sample data from an earlier run sits in the REAL
  epsilon-theta chapter** under fixed `00000000-5eed-…` ids (8 events, 5 fake
  prospects, 3 polls, 1 budget, 3 reimbursements, 4 requirements, a fake
  facility + 6 rooms) — do NOT run seed-features against the test chapter until
  that is cleaned up, or its upserts will rewrite those rows.

- **Task 17.7 COMPLETE (2026-12-15): synthetic test personas in their own tenant.**
  `scripts/seed-dev.ts` idempotently builds **Test National → Test Chapter** with
  groups `chapter` (primary), `housing-corp` (oversees) and `alumni` (supports),
  role types, Fall/Spring term definitions + the current term, four officer
  positions, every module on, and a Test House (Rooms 101/102). Personas:
  officer (chapter + alumni full; Room 101), member (chapter limited; Room 102),
  admin (chapter + housing-corp full), outsider (nothing). `seed-features.ts` and
  the e2e specs now target `/test-national/test-chapter/chapter`. **Production
  cleanup (user-approved 2026-12-15):** the personas' 5 still-active memberships
  in the real `epsilon-theta` groups (chapter, alumni, snhc) were ENDED
  (`ended_at` = today, not deleted); the owner's account was added to
  `platform_admins` and then `admin@test.com` removed (it had been the only
  platform admin, with a public password). Verified: anon-key logins as each
  persona see only test-chapter groups and 0 real-chapter memberships, none is
  platform admin; `npm run test:rls` 45/45; seed re-run inserts nothing;
  typecheck + 255 unit tests pass. Biome passes on the changed files; on this
  Windows worktree `biome check .` flags every untouched file as CRLF
  (`core.autocrlf=true` checkout, blobs are LF) — environment, not code.
  DEV.md test-user section rewritten. NOT clicked through in the browser.

- **Person addresses BUILT and applied (2026-12-14, user: "the hold is lifted, go
  ahead with the address table").** Migration `20261214000001_person_addresses`:
  table `person_addresses` (kind `current` | `mailing`, street + line 2, city,
  state, ZIP, country, `starts_on`/`ended_on`), one open address per person and
  kind (partial unique index), history kept as ended rows. RLS = self +
  `can_admin_view_person` (same as `person_sensitive_details`; oversight not
  widened); delete is admin-only; guard trigger freezes `person_id`/`kind`.
  `save_person_address(...)` (SECURITY INVOKER, one transaction): correct in place,
  or `p_moved` = end the old row and open a new one; all-blank = end it.
  Backfill: 137 existing addresses became the open MAILING address (none matched a
  house). App: `lib/utils/addresses.ts` (7 tests), `dal/person-addresses.ts`,
  action `saveAddress` (self, or group admin + target in the group),
  `components/profile/address-card.tsx` on My Profile and on a member's page
  (self or full admin only). A house resident's CURRENT address is shown from the
  active room assignment (not stored). Housing contracts' tenant address = mailing,
  else current. The old address fields were removed from the profile/member forms
  and validations; the `person_sensitive_details` address columns are marked
  DEPRECATED but NOT dropped (scripts `import-v3`/`export-v3` still name them) —
  drop in a later migration. Verified: RLS probes as the personas (own save /
  correct / move, officer reads, outsider 0, cross-person write 403, kind change
  403, member delete 0); in the running app (production build) as
  member@test.com — residence shown from Room 102, mailing address added, then
  "Save as a move" put the old one under Past addresses. Test rows deleted. NOT
  clicked as an officer on another member's page. Decisions taken without asking
  (user may veto): kinds limited to two; keep history; contract uses mailing first.
  Dev server note: `npm run dev` (Turbopack) panicked "Input image not found" and
  the page never hydrated; `next build` + `next start` worked.

- **Security fixes + Phase 18.1–18.3 APPLIED to the live database (2026-12-13,
  user: "apply security fixes").** Backup first: JSON export of all 57 public
  tables (3,669 rows) + 404 auth users, kept OUTSIDE the repo (real data) at
  `C:\Users\pires\Documents\rho-call-db-backups\2026-12-12-before-security-fixes\`
  (Docker Desktop is broken on this machine — `docker.exe` missing — so no
  `supabase db dump`). Pushed one at a time, each probed as the `@test.com`
  personas with same-value writes (no real data changed):
  `20261212000001_membership_write_hardening` (member self-update 0 rows, officer
  1), `…02_requirement_write_hardening` (member setting `verified_by` → 403 "Only
  an officer can verify…", officer 1), `…03_person_admin_edit` (officer edits a
  member 1, member edits self 1, member edits officer 0),
  `…04_phase18_oversight` (member update of a relationship 0). Live suite
  `npm run test:rls` 45/45 before and after. `npm run types:db` regenerated with
  CLI 2.84.2, whose output types NOT NULL jsonb as `NonNullable<Json>`; six
  `as Json` casts in `dal/{platform-admin,platform-settings,polls}.ts` updated.
  Typecheck, 248 unit tests and the production build pass. **The overseeing
  group's admins can now read the chapter's roster, officers, documents and
  contract status** (requirement progress stays off until switched on).
  **NOT done:** `schema-reference.sql` not regenerated (needs Docker); the
  offline harness instead loads migrations newer than `REF_UPTO` on top of the
  snapshot, and the three applied test files moved to `test/rls-local/applied/`
  — this runner change is NOT run locally (no psql here) and the CI job has
  still never been seen green. Not clicked through in the running app.

- **Database decision (2026-12-12, user): "we have a database. it's just the dev and
  prod all in one. Let's keep it that way for now."** The existing hosted project
  (`grojox…`) is the ONLY database, holding the real roster; no fresh dev project.
  Consequences: 17.7 is re-scoped (below) — add synthetic personas in their own
  organization beside the real roster, never replace it; every migration is a
  production change, so the DEV.md rules (no email to roster addresses, roster rows
  are read-only fixtures) apply to every push. The project was auto-paused on
  2026-12-12 (DNS gone); the user resumed it.

- **Requirement noted: members need more than one address (2026-12-12, user).** A
  member may have a current address (e.g. the chapter house) AND a secondary mailing
  address (e.g. a parent's house). Today `person_sensitive_details` holds one
  unlabelled address per person; there is no address table (chapter addresses are
  `facilities` rows with acquired/vacated dates). Direction suggested, NOT approved,
  nothing written: a per-person addresses table with a kind (current / mailing), with
  "current" derived from `room_assignments` for house residents; same visibility as
  today (self + `can_admin_view_person`). OPEN: more than two kinds; keep history.
  Needs a schema change -> on hold with the rest.

- **Who owns which setting, decided (2026-12-12, user); admin mockup updated.**
  NATIONAL settings, inherited by the chapter (chapter cannot change): what a new
  member is called; what a bid passes with. CHAPTER settings: what choosing rooms is
  called; quorum. This differs from today's three-tier "group ?? national ?? platform"
  model, where every key can be set at any level with a lock - when built, these four
  keys need a fixed owning level. **Chapters can have several addresses over time**
  (the user's chapter has had 4): the mockup adds an address history to Chapter
  details and to the platform Houses list; facilities already carry acquired/vacated
  dates. Ownership of "a chapter is called" / "the house is called" not yet stated.

- **Admin mockup: platform admin and chapter admin (2026-12-12). Design only.**
  `docs/mockups/admin/` (artifact "Rho Call admin mockup"). Laptop frame with a
  two-way switch. Platform admin: Overview, Chapters, one chapter, National
  organizations (+ detail), Onboard a chapter, Houses, Platform admins, Integrations,
  Settings, Activity log. Chapter admin: Settings with 12 tabs. Items that do not
  exist in the app are tagged New: needs-attention list, per-chapter page (groups,
  admins, new claim link, pause), richer chapter list, add-a-national button,
  waiting-to-be-claimed list, activity logs, People and access (invite / import /
  admins), "can manage" per office, Who we work with. The internal Progress page is
  left out of the sidebar. OPEN (user): may a chapter admin toggle modules (today
  platform-admin only); should pausing a chapter exist; should "look in" stay a
  preview or become a recorded support sign-in. Phase 16 review faults (PLAN L601-606)
  are still unfixed and are listed on the mockup page.

- **Desktop Chores tab brought up to the current chore rules (2026-12-12). Design
  only.** Now matches the phone mockup: time windows, house-level fines-or-points
  with an end-of-term tally (new Term tally card), missed chores opening to anyone
  (reward < penalty, 1 hour to finish once taken, closes-for-good time), no opening
  while waiting for a check, extra time when sent back, miss recorded by the app with
  Excuse for the house manager.

- **Chore rules, part 6 (2026-12-12, user); phone mockup updated.** Whoever picks up
  an opened chore has a set time to complete and mark it done (default 1 hour,
  configurable); otherwise it returns to the group, until it is completed or time
  runs out. EVERY chore, opened to the group or not, has a drop-dead time after which
  it is no longer available and is marked missed. This answers the saved question
  "nobody picks it up": it closes at the drop-dead time and stays missed (original
  penalty stands). OPEN: does a claimant who lets the hour lapse lose anything
  (mockup: no); manual "mark missed" for chores with no window.

- **Chore rules, part 5 (2026-12-12, user); phone mockup updated.** A chore the house
  manager sends back gets ADDITIONAL TIME to fix (house manager picks the new
  deadline when sending back); it is not a miss and is not offered to the group
  meanwhile. **SAVED QUESTION, work through later (user): what happens to a missed
  chore that nobody picks up?**

- **Chore rules decided, part 4 (2026-12-12, user); phone mockup updated (desktop
  Chores tab NOT yet updated). Design only.** (a) A chore may have a time window
  (e.g. 6 pm to midnight); Mark done and the camera are locked until it opens.
  (b) A house uses fines OR points; amounts tally over the term and are applied once
  at the end (fines to the bill, points to the lottery total). (c) House setting: a
  chore not done by the end of its window opens to anyone, including the person who
  missed it, to claim for a reward (e.g. miss = -1 pt / -$10, pick-up = +0.5 pt /
  +$5). The reward MUST be less than the penalty; reject otherwise. Points therefore
  need decimals. (d) A chore marked done but not yet checked by the house manager is
  never offered to the group. Mockup assumes a miss is recorded automatically when
  the window closes and the house manager can excuse it. OPEN: manual "mark missed"
  for chores with no window; how long a missed chore stays open; nobody picks it up;
  a chore sent back after its window closed.

- **Phone mockup: chores (2026-12-12). Design only.** `docs/mockups/chores/` (artifact
  "Rho Call chores mockup"). Brother: Chores under the House tab, one chore and its
  rules, the in-app live camera with a time stamp, sent back, a no-photo chore that
  counts when marked, swap a turn. House manager: the week, check a photo (check off
  or send back with a reason), an overdue chore (remind / reassign / mark missed ->
  fine on the bill), new chore from a preset, chore rules (swapping, trash pickup
  days, night-before deadline, reminder time), the rotation and swaps to OK. Same
  rules as the desktop Chores tab. STILL OPEN: who can excuse a turn; late-but-done
  vs missed; whether an "ask" swap needs the other brother's yes first (assumed yes).

- **Chore rules decided, part 3 (2026-12-12, user); mockup updated. Design only.**
  A chore fine goes on the member's bill (ties chores to dues/billing when built).
  Photos are either required or not asked for (no "optional"). The system ships
  preset chores; the Trash and recycling preset reads the house's pickup days (a house
  setting, entered by hand: pickup is by a private vendor, so there is no lookup) and
  is due the night before each pickup, by a house-set time.

- **Chore rules decided, part 2 (2026-12-12, user); mockup updated. Design only.**
  (4) Swapping is a house-level setting owned by the house manager: brothers ask and a
  house manager OKs it / brothers trade freely / no swapping. (5) On a shared chore
  each person marks his own part done. STILL OPEN: where a fine lands.

- **Chore rules decided (2026-12-12, user); mockup updated. Design only.** (1) Each
  chore is set, when created, to count either as soon as the brother marks it or only
  after a house manager checks it. (2) When a photo is required it must be taken live
  in the app on a phone and time-stamped: no upload, no picking from the photo
  library, so a photo-required chore cannot be completed from a laptop. (3) Not every
  house uses points: the consequence for a miss is per chore and is lottery points OR
  a money fine (or nothing). OPEN: where a fine lands (the member's bill via the
  treasurer?), swaps, and per-person marking on shared chores are still assumptions.

- **Desktop mockup: Chores tab on the House page (2026-12-12). Design only, nothing
  built, no schema.** House manager: this week's turns (who, due, status; Check off /
  Send back / Remind / Mark missed), the chore list with a New chore form (how often,
  due day, people per turn, who takes turns, photo, checked-before-it-counts switch,
  what happens on a miss), and a "who is up next" rotation with Swap and Excuse.
  Brother: sees only his own chore with a "what done looks like" list; Mark done ->
  optional photo and note -> Send to the house manager -> waiting -> Checked or Sent
  back with a reason. Consistent with the §11 chores note (requirements engine +
  recurring template; that table still needs approval). ASSUMPTIONS TO CONFIRM: a
  house manager checks most chores before they count; photo optional by default; a
  miss costs 2 lottery points; swaps go through the house manager; each person in a
  two-person chore marks done separately.

- **Desktop mockup: two more profile views (2026-12-11). Design only.** (1) A brother
  looking at another active brother: contact, about, timeline, family, membership and
  room; no edit buttons; a card lists what he does not see (checklist, contract,
  lottery points, badge number, street address, emergency contact, date of birth).
  (2) The Housing Corporation opening a member from its roster: read-only; contact,
  chapter record, room, contract and invoice; individual checklist not shown while
  that sharing switch is off. ASSUMPTION TO CONFIRM: the Housing Corporation does not
  see an active member's street address, emergency contact or date of birth.

- **Desktop mockup: member profile page (2026-12-11). Design only.** Reached from
  "Open" on the Members table. Header (photo, name, nickname, standing, office, room),
  then two columns: Contact, Chapter record, About, Timeline | This term (checklist
  summary), Family (mini tree + link to the whole line), Membership, House, and an
  officers-only card (street address, emergency contact, date of birth). Same edit
  rules as the app and the phone profile mockup: a member edits personal fields
  directly, requests a change to school email / class / major, and sees officer-set
  fields read-only; an officer edits all and approves change requests on the page.

- **Prospect carry-over rule DECIDED (user, 2026-12-11: "yes, that rule for prospects
  works").** A prospect stays on the list until he is given a bid, declines, or the
  rush chair removes him, whichever term he was added in. Consequences for the rush
  schema batch (not written, DB hold stands): `prospects.term_id` can no longer mean
  "the rush he belongs to" (make it "term added" or nullable and key rush membership
  on status); the after-rush close-out must leave still-open prospects alone; lists
  need a "this rush / for a later rush" filter. Roadmap updated.

- **Roadmap updated with the desktop and family lines work (2026-12-11).**
  `docs/roadmap/index.html` and the roadmap artifact: Family lines row, "Recruitment
  all year" row, a Laptop layout module group, stage 7d, two weak-spot cards and three
  decisions. Docs only.

- **Family tree: single-little connector fixed (2026-12-11).** With one little the
  stem and the drop were two segments a pixel apart. `.ftree` now hides the drop for
  an only child and runs the stem straight down (`ul:has(> li:only-child)::before`).
  Viewed at 3x zoom in the mockup, which uses the same CSS; `npm run check` passes.

- **Family lines drawn as collapsible top-down trees (user, 2026-12-11).** The chapter
  has 4 or 5 lines and brothers often have several littles. Each line is now a native
  `<details>` (first one open) holding a top-down tree: big brother above, littles
  branching side by side, wide lines scroll sideways. Tree connectors are plain CSS
  (`.ftree` in `app/globals.css`). **Line names are deferred** (user: decide when real
  data is imported) — a line is labelled "Starts with <nickname>" for now; the
  `family_line` subgroup name is the likely source later. Verified: `npm run check`
  (248 tests); the same `.ftree` CSS was viewed in the desktop mockup with a
  three-level, multi-branch line. Not seen in the running app.

- **Family lines show nicknames (user, 2026-12-11).** "When a candidate becomes a
  brother they get a nickname and a big brother"; the tree usually shows the nickname,
  with the name and graduating year on hover. `components/members/family-lines.tsx`
  now shows `persons.nickname` first (full name when there is none), a CSS hover/focus
  label "Full name · Class of YYYY" (also the link's aria-label), names a line after
  its top person's nickname, and marks people without `initiation_date` as "Not a
  brother yet" in the officers' gap list instead of treating them as missing a big
  brother. Verified: `npm run check` (248 tests) + one-off server render. Not seen in
  the running app. Mockup tree updated to match (candidates are not in a line).

- **Roster row link fixed (2026-12-11, user: "yes fix the member link").**
  `members-table.tsx` built `/${parent}/${org}/members/${id}` (no group segment, so
  no such route); it now uses `buildGroupHref` with the group slug passed from the
  page. Verified by `npm run check` only, not clicked in the running app.

- **Family lines page built; founder flag proposed (user, 2026-12-11: "Let's mark
  founders and add a tree view").** New `lib/utils/family-lines.ts`
  (`buildFamilyLines`, pure, 8 tests: nesting, loops, repeats, off-roster bigs) →
  `components/members/family-lines.tsx` → page `/[group]/members/family-lines`,
  linked from the roster header. Reads the roster through `getMembersByOrg` and
  `persons.big_id`; no schema change. Admins (`access_level === 'full'`) also see why
  a line starts where it does and a "Not in a family line" list. **Founders cannot be
  marked yet:** `supabase/proposed/founder_flag.sql` adds
  `group_memberships.is_founder` — NOT applied (DB hold); until then a founder shows
  to officers as "No big brother on record". Verified: `npm run check` (248 tests)
  and a one-off server render of the component. NOT verified in the running app (no
  database in this session). (The per-profile Family Tree card already existed.)
  **Found, not fixed:** `components/members/members-table.tsx` links rows to
  `/${parent}/${org}/members/${id}` — the group segment is missing; needs a look in
  the running app.
- **More user decisions (2026-12-11), mockup only.** Alumni email is hidden from
  chapter members along with phone and address; the Housing Corporation sees all
  alumni contact details. Calendar events belong to the officer who plans them
  (Commander: chapter meetings, composite photo; Lt. Commander: exec team meetings;
  community service chair: service events; and so on) and each officer edits only his
  own. Shift sign-up for service events is deferred.

- **User decisions (2026-12-11), reflected in the desktop mockup only; nothing built.**
  (1) On a laptop a prospect shows the phone number with Copy; "Add a note" is the
  main button; no Call/Text buttons there (phone keeps them). (2) **Chapter members
  must not see alumni phone numbers or addresses "for now"**; how members use the
  alumni list is a later decision. Today's state: addresses are already limited
  (`person_sensitive_details` = self + `can_admin_view_person`), but `persons.phone`
  and `personal_email` are readable by anyone sharing a group (`persons_select`), so
  an alumnus kept on the chapter roster exposes his phone to every member. A real fix
  is a schema/RLS change (column move or a view) — needs approval, DB hold stands.
  (3) **Family lines:** every brother has a big brother unless marked a founder.
  `persons.big_id` and the `family_line` subgroup type exist; there is no founder
  flag, no "missing big brother" check and no lineage view. Mockup: Members gets a
  Big brother column, a Family lines tab (tree per line) and a "Needs a big brother"
  list for officers. (4) Calendar shows service and philanthropy events with spots
  and the service hours they count for (event sign-up is not built).

- **Desktop mockup now covers every page (2026-12-11). Design only, not built.**
  `docs/mockups/desktop/`: each sidebar link opens its page inside the one laptop
  window. Chapter: Checklist (mine + officer "Everyone" grid), Recruitment (list +
  prospect detail, year-round), Members, Calendar (month, proposed events dashed),
  Votes, Documents, House (problems / who lives where / contracts, visits, door
  codes), Budget (whole budget + my proposal), Reimbursements, Settings (modules,
  terms, roles, budget rules, house, recruitment dates). Housing Corp: Roster, Rooms
  and contracts, House problems, Documents, Our members, Who we work with
  (relationship switches incl. FCI), Settings. Content follows the phone mockups; no
  new product decisions were made here. Not approved to build.

- **Recruitment is year-round; rush is a period (user, 2026-12-11).** "Rush is a
  certain period but recruitment is year round" — brothers must be able to add an
  incoming freshman they meet in April (campus preview weekend). Desktop mockup
  updated: the sidebar item is "Recruitment" all year and gains a "Rush" marker only
  inside the rush dates; a "+ New" menu on every page offers Receipt / House problem /
  Prospect. The built app already keeps Recruitment in the nav year-round (the Rush
  tab only joins the phone bottom bar during the period). **Gap, not designed yet:**
  `prospects.term_id` is required, so a prospect met in April is filed under the
  spring term although he is rushed in a later one, and the "after rush" close-out in
  the rush mockup must not clear people added for a future rush. Needs a decision
  (carry-forward vs. a target rush) before the rush schema batch; no change made.

- **Desktop frame + home mockup (2026-12-11). Design only, not built.**
  `docs/mockups/desktop/` (`python build.py`). One laptop window, switchable between
  member, officer and Housing Corp: sidebar cut from 13 links in 5 groups to 10 in 3
  using the phone's words (Checklist, House, Votes; "Reimbursements" kept, user 2026-12-11); group switcher at the
  top; two-column home (checklist left, "Coming up" + recent right); officers get the
  Mine / Chapter switch in the top bar; "+ Receipt" and "Report a problem" on every
  page; a read-only Housing Corp home. Awaiting the user's reaction before any app
  change. Renaming nav items and the Housing Corp home are NOT approved to build.

- **Roadmap + design mockups saved to the repo (2026-12-11). Docs only, no code or
  database change.** `docs/roadmap/index.html` is the current roadmap page (open it in
  a browser). `docs/mockups/{home,rush,profile,lottery,budget,house}/` each hold the
  phone mockup (`index.html`) and the script that generates it (`python build.py`, run
  from inside that folder; each script borrows its CSS from a sibling folder's
  `index.html`). These are static designs, not app code. What they cover and what is
  already built vs. only designed is in the roadmap's module table. New since the last
  entry: housing lottery (groups with averaged points, contract before entry, set
  rooms, confirm rooms, treasurer invoice list), budget (events in proposals, per-person
  split, chapter meeting with attendance/quorum/notes, vote by members present,
  payback on a phone), house (report a problem with quick picks, FCI contractor,
  vendor visits, door codes). **Nothing here is approved to build that needs a schema
  change: the user's hold on database changes stands, and FCI is a fourth group type
  that touches the frozen tenancy model and needs explicit sign-off (stop-and-ask
  rule, §0).** User-decided definition to apply when built: an active member is a
  brother or candidate who is a current student (in the house or elsewhere on campus);
  alumni are not, so `get_my_group_ids()` is too wide for door codes. Agreed build
  order for spring: lottery (January), then budget and meetings, then house. Open
  decisions are listed at the bottom of the roadmap page.

- **Rush privacy finding + proposed fix (2026-12-10).** User rule: "only brothers in
  this chapter should be able to see prospects." Checked the schema dump: `prospects`
  and `prospect_feedback` SELECT are already limited to `get_my_group_ids()`, and the
  Phase 18 oversight policies do not expose prospects. Gap: `prospect_photos_select`
  is bucket-wide for every authenticated user, with no size/MIME limits (recurring
  finding #4). Fix written as `supabase/proposed/prospect_photo_privacy.sql`,
  mirroring the issue-photos hardening. NOT applied (user's hold on DB changes) and
  NOT covered by the offline harness (no storage schema). Open question for the
  user: `get_my_group_ids()` includes any open, non-expelled membership, so an
  alumnus whose chapter membership was never ended still sees prospects.
- **UI task B COMPLETE (2026-12-10): checklist-first home with an officer
  "Chapter" view.** `/dashboard` now opens to the person's own checklist:
  progress bar; "Needs your signature" (pending document signatures);
  Overdue / This week / Later / Waiting for an officer, each row with one
  action (Mark done / Submit in one tap for tasks; Log / Details link for
  quotas and payments — mirrors what the proposed requirement guard lets a
  member do). Group admins get a Mine | Chapter switch (`?view=chapter`):
  % complete, submissions to verify, receipts to review (when budget is
  on), and "Who's behind" per requirement with counts. Logic in
  `lib/utils/home.ts` (13 tests, local-date bucketing, whole-cent sums);
  data in `dal/home-screen.ts`; presentational `components/home/*`. The
  desktop rail (membership, officers, documents) is kept. From the mockup
  NOT built (need schema/approval): chores, meeting check-in, Remind
  button, activity feed, per-member grid, contract counts on the Chapter
  tab. Chapter view is full-admin only — treasurers/house managers who are
  not full admins do not get it yet. Verified by render at 390px and
  1180px with made-up data, production build passes; NOT run against a
  database, so the three new queries in `dal/home-screen.ts` are untested
  against PostgREST.
- **UI task A COMPLETE (2026-12-10): phone navigation + rush tab.**
  `lib/utils/navigation.ts` (13 tests) is the single source for both the
  desktop sidebar and the new phone bars: switched-off modules are HIDDEN
  (no more locked rows); phone bottom bar = Home, Checklist, House, More;
  during the group's rush period the recruitment tab (group's own label)
  joins it. `components/layout/mobile-nav.tsx`: top bar (group + bell),
  bottom bar, More sheet (other modules, group switch, profile, sign out);
  sidebar is `md+` only; group layout stacks on phones (`h-dvh`). Rush
  period is stored WITHOUT a schema change in
  `groups.settings.recruitment.{rush_starts_on,rush_ends_on}` (inclusive
  local dates) — set in Settings › Terms (`RushPeriodCard`, action
  `updateRushPeriod`, admin-gated). Everyone with the recruitment module
  sees the tab (user did not narrow it). Caveats: `groups_update` RLS
  admits organization admins only, so a group admin who is not one gets
  "Settings not saved"; other pages still use desktop padding (`p-8`) and
  have not had a phone pass. Verified by rendering the components with
  made-up data at 390px in light and dark; NOT run against a database.
- **UI decision (2026-12-10, user): Rush joins the bottom bar automatically
  during the rush period** and leaves afterwards (mockup updated; laptop
  sidebar gets the same entry; label follows the group's recruitment
  terminology). NOT built. Design consequence: `terms.has_rush` is only a
  flag — there is no rush start/end date. Needs two date columns on the
  term (or equivalent), set by an officer; comes back for schema approval
  with the home-screen work. Open: who sees the tab — every member, or only
  those the recruitment module already admits.
- **UI direction + chore visibility decided (2026-12-10, user).** Mockup
  (artifact "Rho Call home screens mockup", not code): everyone opens to
  their OWN checklist; officers get a second "Chapter" tab (waiting on me +
  who's behind); phone-first with a four-item bottom bar; switched-off
  modules hidden, not shown locked; feel borrowed from Venmo/Signal.
  Officers use both laptop and phone. NOT built — no task approved yet.
  **Chores sit under the house manager:** a member sees only their own;
  who has/hasn't done a chore is visible ONLY to house managers, and
  several people may hold that role (all see the same). Design consequence
  for recurring requirements: a requirement needs an owning module (e.g.
  `house_manager`) and assignment visibility must use
  `get_my_module_admin_group_ids(<module>)` — today
  `requirement_assignments_select` admits only the assignee and full
  admins, so a house manager who is not a full admin sees nothing. Schema +
  RLS change; comes back for approval with the recurring-requirements task.
- **Findings #2 and #3 fixed (user, 2026-12-10: "fix it" / "yes admins can
  edit").** Proposed SQL, locally proven, NOT applied to any database:
  `requirement_write_hardening.sql` — guard triggers so the assignee may
  only submit a verified requirement, complete a no-verification `task`,
  and log UNAPPROVED non-payment progress; verify/waive/note/progress/
  payments are officer-only; assignment identity frozen. Also closed while
  there: a member could insert a pre-approved progress entry or record
  their own payment. `person_admin_edit.sql` — `persons_update` now admits
  admins of a group the person belongs to (`can_admin_view_person`), and a
  trigger freezes `id`/`auth_user_id` for end users.
  `test/rls-local/proposed/requirements.test.sql`: 21 checks; whole
  proposed suite 84 pass. App side (live now): every org-scoped mutation in
  `actions/requirements/manage-requirement.action.ts` asserts group admin
  (waive, verify, bulk attendance, record payment, approve/reject entry had
  no gate); the assignment and person updates in the DAL verify a row
  changed. Until the SQL is applied, a member calling the database directly
  can still do these things in the current dev project. NOT verified in the
  running app (no database in this session).
- **Membership fix APPROVED by the user (2026-12-10); app side done.**
  `supabase/proposed/membership_write_hardening.sql` is approved and becomes
  a migration with the first dev-database push (still NOT applied anywhere —
  the hole stays open in the current dev project until then). App side:
  shared `actions/utils/assert-group-admin.ts` (3 tests) now gates
  `updateMember` and `inviteMember` (both had no admin check) and replaces
  the local copy in term-rollover; `updateMemberDal` verifies the membership
  row actually changed. Still open from the findings entry below: #2
  self-completed verified requirements, #3 admin edits to `persons`.
- **SECURITY FINDINGS (2026-12-10) — confirmed on local Postgres against the
  schema dump; NOT FIXED in any database. Fixes need user approval (RLS).**
  1. **Any group member can rewrite memberships.** `org_memberships_insert`
     / `_update` admit every member: a plain member promoted themselves to
     the full-access role, expelled the officer, and could add people. Also
     reachable through the app: `actions/members/update-member.action.ts`
     has no admin gate. Fix drafted and proven (9 checks):
     `supabase/proposed/membership_write_hardening.sql` — admin-only
     policies + guard trigger (frozen group/person, role and status must
     belong to the group). AWAITING APPROVAL. The action still needs an
     admin assertion (recurring finding #5).
  2. **A member can mark their own verified requirement complete.**
     `requirement_assignments_update` lets the assignee update their row,
     any column. No fix drafted — member-side progress recompute writes the
     same row, so the fix needs a design (move self-updates behind a
     SECURITY DEFINER function, or a guard trigger on status/verified_by).
  3. **Officer edits to another member's profile silently do nothing.**
     `persons_update` is own-row only; `updateMemberDal` does not check rows
     changed (recurring finding #1), so the form reports success. Needs a
     decision: may admins edit members' person fields at all (persons are
     platform-level)?
  4. Relationship writes by any member — fixed in the proposed Phase 18 SQL.
  5. `persons_select` queries `group_memberships` directly and does not
     exclude expelled members — low severity, unconfirmed impact.
- **Task 18.6 (logic only) COMPLETE (2026-12-10): overseer settings tier.**
  `lib/utils/settings.ts` resolves platform → national → overseer → group;
  an overseer lock beats the group, a national lock beats the overseer.
  `overseerTierFromJson` reads the tier from `group_relationships.settings`
  (same sectioned shape as the national tier); `describeSettingsTier` names
  the locking tier in the write error and the settings tab. 6 new tests.
  NOT wired: `dal/platform-settings.ts` does not load the tier (the column
  exists only in the proposed SQL), there is no UI for an overseer to set
  or lock values, and the structural locks the user asked for (national,
  school, advisory relationships) are not registry keys yet — they are
  columns/rows, not settings, so they need a guard design (next session).
- **Phase 18 approved in principle; 18.1–18.3 written and locally proven
  (2026-12-10).** User answers recorded in the Phase 18 section.
  `supabase/proposed/phase18_oversight.sql`: `group_relationships.settings`
  jsonb; flags `can_view_requirements` (opt-in) and `can_view_alumni`;
  helpers `get_my_overseen_group_ids(p_permission)` and
  `get_my_overseen_person_ids()` (admin-keyed, SECURITY DEFINER);
  relationship write hardening (admin-only policies + guard trigger: frozen
  identity, two-sided consent, parent-only settings and dissolution);
  read-only `*_oversight_select` policies on groups, role_types,
  status_definitions, terms, group_memberships, persons, positions,
  position_assignments, documents, document_packages, document_signatures,
  requirements, requirement_assignments. `lib/utils/oversight.ts` mirrors
  the permission rule for the UI (11 unit tests).
  `test/rls-local/proposed/oversight.test.sql`: 44 checks as overseer admin,
  overseer non-admin, supporter, pending adviser, chapter member/officer,
  unrelated org and outsider — all pass on local Postgres 16. NOT applied to
  any Supabase project; `lib/supabase/types.ts` unchanged. A bug the tests
  caught: the first guard trigger passed on NULL (`NOT (… OR NULL)`); it now
  uses `IS NOT TRUE` and legacy rows are backfilled `proposed_by = parent`.
- **Offline RLS harness added (2026-12-10) — `test/rls-local/`.** Loads
  `supabase/schema-reference.sql` plus Supabase stand-ins (`auth.uid()`,
  roles) and a synthetic tenant (chapter, housing corp, alumni chapter,
  advisory group, an unrelated org; nine personas) into any local Postgres
  and runs SQL assertions as signed-in personas. `npm run test:rls:local`
  (needs PGHOST/PGPORT/PGUSER; drops and recreates database `rls_local`);
  CI job `rls-local` runs it against a postgres:16 service (job written but
  NOT yet seen green on GitHub). `baseline.test.sql` = today's schema, 13
  checks pass. `proposed` mode also loads `supabase/proposed/*.sql` — SQL
  that is written and locally proven but NOT a migration (see that folder's
  README; adopt by moving into `supabase/migrations/` once a dev database
  exists). Limits: it is plain Postgres, so storage policies, PostgREST
  behaviour and auth flows are not covered — `npm run test:rls` against the
  hosted project remains the final proof.
- **Working title chosen (2026-12-10, user): "Rho Call".** One constant,
  `lib/constants/product.ts`, now feeds the page title, landing and login
  pages, the email sender display name and the platform-settings fallback;
  README, CLAUDE.md and the legal drafts use it too. The pushed migration's
  default and the dev `platform_settings` row still say "Chapter Management
  Platform" — change the row in /platform-admin/settings once a database is
  available (never edit the pushed migration). Shortlist kept in case the
  title changes: Good Standing, House in Order. Rollcall was dropped — at
  least five attendance apps use it. Domain and trademark NOT checked.
  Sending domain still undecided.
- **Name and domain decided (2026-12-19, user): "Chapter Portal",
  chapterportal.app.** Supersedes the "Rho Call" working title above.
  `PRODUCT_NAME`, README, CLAUDE.md and the legal drafts now say Chapter
  Portal; the mockups and the roadmap page keep the old title (historical).
  A DNS lookup showed the domain unregistered on the day — registration is
  the user's to do and was NOT confirmed; trademark NOT checked. Still to
  do once it is registered: Supabase auth redirect URLs, the email sending
  domain (`EMAIL_FROM` in `lib/constants/notifications.ts` still uses a
  placeholder address), and the `platform_settings` row, which the user
  edits at /platform-admin/settings.
- **Roadmap decisions recorded (2026-12-10, user).** Target: MVP for ONE
  chapter, designed to extend to other MIT chapters and beyond. Launch:
  officers AND the housing corporation go live mid-January 2027; members are
  invited before classes start in February. Staged module set — mid-January:
  members, requirements, notifications, dashboard, settings, subgroups,
  housing, housing contracts, alumni oversight view; 1 February:
  reimbursements, documents; during the pilot: budget approval, recurring
  requirements (chores, weekly meetings), review-and-approval on tasks
  (user's generalization: any task can name a reviewer/approver incl. the
  other group — covers rush budget → report → feedback → approval),
  attendance check-in. Housing contracts are issued by whichever group the
  organization chooses (pilot: the chapter's house manager). Dev database:
  will be a fresh project with synthetic people — ON HOLD by user ("nothing
  is production yet"); 17.7 waits on it. Product name: see the working-title entry above. Phase 18
  (group oversight, §14) was approved in principle the same day.
- **Task 17.6 COMPLETE (2026-12-10): offline action + DAL tests.**
  `test/fake-db.ts` is a scripted stand-in for the Supabase client (replies
  per table + operation, records payloads and filters). New suites: the
  action engine (auth, person/group requirements, Zod validation, null →
  error, error mapping incl. no-leak of unexpected errors, revalidation —
  15 tests) and the compare-and-set paths that have bitten before:
  reimbursement approval, budget approve/ratify, document signing (signer
  identity, sealed-hash match, 0-row no-op, package completion), invite
  claim linking (19 tests). Unit suite 153 → 194, still offline and in CI.
  Limits, by design: the fake checks the code's own logic (which filters it
  sends, how it reads replies), not RLS or SQL — `npm run test:rls` remains
  the only proof of those. Next up in Phase 17: 17.7 (needs the user).
- **Task 17.5 COMPLETE (2026-12-10): revalidation targets real routes.**
  Actions keep declaring feature paths (`/budget`); the action core now
  resolves them through `lib/utils/revalidate-targets` (unit-tested): group
  features revalidate the group layout route
  `/(app)/[parent]/[org]/[group]` (type `layout`, so detail pages and the
  dashboard are covered), platform-admin paths pass through as the real
  routes they are. No call site changed. Cannot be observed today — every
  page is dynamic — so this is verified by unit test + build only; it
  matters the day a page is cached.
- **Task 17.4 COMPLETE (2026-12-10): best-effort notifications log.** The 17
  silent `try {} catch {}` blocks around notification sends (budgets,
  reimbursements, issues, signing, polls, housing contracts) are now
  `bestEffort('notify:<action>', …)` (`lib/utils/best-effort`, unit-tested):
  same never-fail behaviour, but the error reaches the logs/Sentry. The two
  remaining try/catch blocks in actions are real control flow (credit
  rollback; per-resident failure collection) and stay. Housing-contract
  per-resident failures now report the database message for non-Error
  throws instead of "unknown error".
- **Task 17.3 COMPLETE (2026-12-10): actions and lib stop querying Supabase.**
  Inline queries moved to the DAL with the same selects/filters:
  `dal/claims.ts` (invite-claim token read, link, mark), `getOrgSwitcherDataDal`
  (platform-admin), `getSignatureSignerDal` (signing), group/facility/term
  lookups in dal/housing-contracts (the contract document insert now reuses
  `createDocumentDal`), `findMemberGroupAmongDal`/`getGroupNameDal` (issues).
  `lib/notifications/triggers.ts` → `dal/notification-triggers.ts` and the
  DB half of `lib/templates/contract.ts` → `dal/contract-variables.ts` (the
  pure render functions stay in lib). ONE deliberate behaviour change, flagged
  because it is in the invite-claim flow: `linkPersonToAuthUserDal` now
  verifies a row changed (recurring finding #1) — a lost race used to report
  success. Notification inserts now go through one `insertNotifications`
  that logs a failed insert (previously 20 unchecked inserts). Remaining
  `.from(` outside dal/: the action core and lib/auth/org-context (auth
  plumbing, see 17.9), app/api routes, and four client components that call
  `supabase.storage.from(...)` for browser uploads (storage, not tables —
  accepted). Typecheck + unit suite green; not clicked through.
- **Task 17.2 COMPLETE (2026-12-10): pages stop querying Supabase.** The
  seven page/layout files with inline reads now call the DAL: new
  `dal/lookups.ts` (role-type, status, subgroup, other-term and parent-group
  option lists), `getParentOrgBySlugDal`/`isStandaloneOrgSlugDal` in
  dal/orgs, `getGroupPersonNamesDal` in dal/members; the requirements page
  reuses `getActiveTermDal` and `getPositionsForGroupDal`. Queries are
  byte-for-byte the same selects/filters — no behaviour change intended.
  Accept met: no `.from(` under `app/` outside `app/api`. Typecheck + unit
  suite green; NOT clicked through (no DB access in that session).
- **Task 17.1 COMPLETE (2026-12-10): CI + housekeeping.** Pilot (4.3) is ON
  HOLD by user decision; Phase 17 (§14, cleanup + testing) is the active
  phase. `.github/workflows/ci.yml` runs `npm run check` + a production build
  on every PR and push to main (offline; RLS/e2e stay manual). Lint: unused
  imports and two auto-fixables cleared, `noNonNullAssertion` off for
  tests/e2e only — 103 warnings → 23, all in app plumbing. The five private
  `todayLocal`/`todayIso` copies now import `lib/utils/dates`. The cron and
  calendar-feed routes use `createServiceRoleClient` (the last two inline
  service-role constructions). Reminder emails HTML-escape titles and names
  (`lib/utils/escape-html`, unit-tested). README rewritten (was
  create-next-app boilerplate). No schema change.
- **Project-review fix pass (2026-12-10, user-directed).** Four findings from a
  whole-repo review. (1) Open redirect: `/api/auth/callback` appended the
  unvalidated `next` param to the origin (`?next=@evil.com` resolved to
  evil.com) — now goes through `safeRedirectPath` (`lib/utils/safe-redirect`,
  unit-tested). (2) `/api/cron/reminders` accepted `Bearer undefined` when
  `CRON_SECRET` was unset — now fails closed with 503. (3) Recurring finding
  #6: the remaining UTC-date sites use `lib/utils/dates` (`todayLocal` in the
  two requirements components; `dateInTimeZone` in dal/members, recruitment,
  subgroups — `DEFAULT_TIME_ZONE`, env `APP_TIME_ZONE`, default
  America/New_York, because there is no per-group time zone yet); the cron
  compares `due_at` as instants (it string-compared a timestamptz against a
  UTC date) and prints the due date in that zone. (4) CSP: script-src dropped
  `'unsafe-inline'`/`'unsafe-eval'` for a per-request nonce +
  `'strict-dynamic'`, minted in middleware (`lib/utils/csp`, unit-tested) and
  passed to next-themes via the root layout; adds frame-ancestors,
  form-action, worker-src. Dev still sends no CSP. Verified on a production
  build of /login in Chromium: page hydrates, zero CSP violations, injected
  inline handlers blocked. NOT verified: authenticated pages under the new
  CSP (no DB access in that session) — click through after deploy. Also
  corrected the stale x-org-id comment in `lib/supabase/server.ts`. No schema
  change.
- **Task 16.7 COMPLETE (2026-08-17) — PHASE 16 DONE.** `/platform-admin/settings`
  (new nav entry) edits the `platform_settings` singleton: product identity
  (name, logo + preview, support email, primary domain), the default-on
  feature set for new groups (explicit toggle per `FEATURE_CATALOG` key), and
  platform-tier terminology/governance defaults (registry-driven; non-registry
  jsonb entries survive a save untouched). Billing = a read-only card over
  `plan_defaults` with the §12 guardrail stated; nothing writes it —
  `updatePlatformSettingsDal` deliberately excludes the column. Write path:
  `updatePlatformSettings` (Zod `platformSettingsSchema`, tightening #5) →
  assertPlatformAdmin → singleton UPDATE stamping `updated_by`/`updated_at`
  (no trigger exists) with a row-changed check (finding #1). The edit page
  loads via a new STRICT read (`getPlatformSettingsForEditDal`, throws on
  error) — prefilling from the cached fallback-serving loader could have let
  a save wipe the real row after a transient read failure. Accept verified
  live: the RLS provisioning probe now also stamps a platform-tier probe
  feature and asserts it reaches the newly provisioned group (suite 45/45);
  `npm run check` + production build green. No schema change. In-app
  click-through of the page still pending (same debt as 16.5/16.6 surfaces).
- **Task 16.5 COMPLETE (2026-08-17): national settings surface + group
  inheritance affordances.** `/platform-admin/national-orgs/[id]` gains
  Branding/Settings tabs: terminology + governance defaults with per-key lock
  toggles (a lock without a value is inert and is dropped with it), a
  tri-state default-features overlay for new chapters (inherit/on/off over the
  platform set), and a read-only chapter-templates card. Writes go
  `updateParentOrgSettings` → `updateParentOrgSettingsDal`, which replaces
  ONLY the managed sections and preserves unmanaged top-level keys (rush's
  legacy national `bid_vote_threshold` lives there). Group `/admin` gains a
  Terminology tab reading `ctx.effectiveSettings`: per-key effective value +
  source badge (overridden here / inherited from [national] / platform
  default); locked rows render value-only. `updateGroupSettings` re-resolves
  at write time and REJECTS locked keys server-side (tightening #4 —
  `applyGroupSettingsWrite`, unit-tested), validates the managed sections
  with `groupSettingsSchema` (tightening #5), strips shadowing
  `groups.terminology` entries on write, and row-checks the update (recurring
  finding #1). Consumers wired so the surface isn't phantom: migration
  20260817000001 (pushed; types.ts unchanged) makes `provision_chapter`
  overlay national `settings->features_default` onto platform
  `default_features` per-key (jsonb_typeof-guarded `||`) — verified live by a
  new RLS-suite probe (novel key arrives, flipped key beats the platform
  default; suite 45/45) — and `getBidVoteThresholdDal` now resolves
  `governance.bid_vote_threshold` through the three-tier resolver, with
  `nationalTierFromJson` back-compat-mapping the pre-16.5 top-level national
  key. `FEATURE_CATALOG` extracted to `lib/constants/features` so the group
  Features tab and the national surface can't drift. Verified: unit matrix +
  live RLS suite + production build; in-app click-through of the two surfaces
  still pending. Remaining in phase 16: 16.7.
- **Phase 16 review fix pass (2026-08-12, user-approved).** SQL fixes in
  migration 20260812000001 (pushed; RLS suite 45/45 incl. two new regression
  tests — a platform admin CAN update platform_settings, and granting an
  admin writes an INSERT audit row): dedicated sentinel-uuid audit logger for
  the boolean-PK singleton (the shared log_data_change cast the boolean id to
  record_id uuid and aborted every UPDATE); advisory-xact-lock added to the
  last-admin guard (unlocked count(*) raced); provision_chapter now matches
  the base status on slug='active' not display name; data_change_log's action
  CHECK admits 'INSERT' and platform_admins gains a grant logger (group-NULL
  rows, changed_by = acting person). types.ts unchanged by these (no shape
  changes); schema-reference re-dumped. App-side fixes (three commits):
  (a) platform-admin surface — invite matches email with wildcard-escaped
  ilike (`lib/utils/like-pattern.ts`, unit-tested) + rejects ambiguous
  matches; the onboarding wizard keeps a created national in state so a
  failed provision retries WITHOUT re-creating it (no more orphan+wedge);
  the org-slug 23505 message states platform-wide uniqueness; both action
  files + the onboarding page now go through dal/platform-admin
  (findAccountsByEmail/insert/delete admin, createParentOrg,
  provisionChapter, listUniversities) and share `assertPlatformAdmin` in
  lib/auth/org-context. (b) settings path — getPlatformSettingsDal logs
  read errors instead of silently serving FALLBACK;
  buildEffectiveSettingsDal takes the parent-org settings it already had
  in hand (no re-query) and group-context resolves it in parallel with the
  module-role lookup. (c) the nine copy-pasted service-role factories
  consolidated into `lib/supabase/service-role.ts` (throws on missing env;
  call sites keep their local rationale comments). Not fixed, logged only:
  the six superseded provisioning migrations (BOM/mojibake + grants only in
  early versions — squashing would need care), national features_default
  scaffolding (16.5 will consume it), minor UI polish items.
- **Verification debt cleared after DB unpause (2026-08-12):** RLS suite 43/43
  green live (incl. the rewritten prospects update/delete probe and the 16.x
  second-tenant fixture); the 20260720000002 open-insert policy positively
  confirmed by a behavioral probe (member insert succeeded, row cleaned up);
  `schema-reference.sql` regenerated from the live DB (was a stale pre-phase-9
  snapshot: +4.6k lines incl. platform_settings, provision_chapter,
  universities) with the REFERENCE-ONLY header restored per DEV.md — dump went
  to a temp file first so a failure can't truncate the tracked file again.
  **Phase 16 review (624b002..8ec46ff) COMPLETE — 8 confirmed correctness
  findings, fixes pending user direction.** Highest severity: platform_settings
  audit trigger inserts boolean id into data_change_log.record_id uuid, so
  EVERY singleton UPDATE fails (blocks 16.7); admin-invite email matched via
  unescaped ilike + limit(1) (underscore wildcard can grant admin to the wrong
  account); onboarding wizard's "+ new national" path orphans the national and
  wedges retry when provisioning fails; provision_chapter finds the base
  status by display name not slug (rename forks per-tenant duplicates);
  last-admin BEFORE DELETE guard is an unlocked count(*) (two concurrent
  revokes can empty the table); getPlatformSettingsDal swallows read errors
  into the empty fallback; platform_admins grants (INSERT) are unaudited;
  cross-national org-slug 23505 mapped to a wrong-scope message. Plus layering
  debt (actions/pages hitting Supabase directly, 9th serviceRoleClient copy)
  and a redundant serial parent-org re-read in buildEffectiveSettingsDal. (2026-08-12, built out of order while the dev DB was
  paused — it is the one plan task with no DB dependency):**
  `/platform-admin/integrations` renders read-only status for Resend / S3 /
  Sentry / QuickBooks from `lib/utils/integrations.ts`, a pure resolver whose
  security invariant is structural: only vars named in a spec's `display` list
  (bucket, region, realm) or `derived` rows (sender constant, DSN ingest host)
  ever have their value copied out — secrets contribute presence booleans
  only, and non-secret values are withheld until the integration is fully
  configured. 8-test unit matrix covers the accepts incl. a
  serialize-and-scan no-secret-leak probe. Deviation flagged: implemented as
  a server component + pure lib rather than the plan's "server action" — no
  client fetch exists, so no action endpoint needs exposing; the page gates
  itself with `isPlatformAdmin` (env status has no RLS floor). Resend sender
  lifted to `EMAIL_FROM` in `lib/constants/notifications` (cron route now
  imports it) so the mailer and the status page cannot drift. In-app accept
  walkthrough pending DB unpause (login requires Supabase).
- **Phase 16 tasks 16.1–16.4 COMPLETE (committed 2026-07-26/27; ledger entry added
  retroactively 2026-08-10):** platform_settings singleton + three-tier resolver wired
  into `getGroupContext` (16.1+16.2), platform-admin invite/revoke with DB-guarded
  last admin (16.3), atomic tenant onboarding national → chapter → provision → invite
  (16.4). Detail lives in the commit messages (eac504a, e4ab99a, 8ec46ff). Remaining:
  16.5 (national settings surface), 16.6 (integrations status), 16.7 (product/branding
  + billing groundwork).
- **Working-tree triage batch (committed 2026-08-10; work done ~07-20..08-10,
  user-directed):** six commits landing what had accumulated uncommitted:
  (1) this docs commit — the binding Phase 16 review tightenings + the §15
  future-considerations roadmap; (2) migration 20260720000002 — prospects INSERT
  opened to any group member (pipeline moves stay rush-gated); it predates the pushed
  16.x migrations so it is already live on dev, and the 8.8 suite's "member cannot
  create a prospect" test was rewritten to probe the still-gated update/delete
  (0-row-changed assertions per recurring-finding #1); (3) events page: real calendar
  (week/month/list views, category filter/colors) replacing the ModulePreview;
  (4) /platform-admin gains Facilities (all-org facility + room directory) and
  Progress (phase-status board) pages, plus nav links incl. the 16.4 onboarding
  wizard; (5) UI refresh: Inter replaces Geist, sidebar redesigned (sectioned nav
  incl. Housing/Issues/Documents/Polls, collapsible with localStorage persistence);
  (6) `scripts/seed-features.ts` — idempotent feature-data seed (categories, events,
  requirements, rush, polls, housing, budgets, reimbursements) and seed-dev now sets
  `persons.auth_user_id` (the 16.3 invite email lookup needs it). **NOTE:** the dev
  Supabase project hostname no longer resolves (likely auto-paused after ~2 weeks
  idle) — the RLS suite and schema-reference regeneration are pending unpause;
  `schema-reference.sql` was found truncated-to-empty in the tree (the known
  dump-without-Docker failure) and was restored from git, NOT regenerated.
- **Phases 9 + 10 COMPLETE (2026-07-20), reviewed before commit.** Task 9.2:
  `ctx.moduleRoles` + `canManageModule` (client `canManage`, server
  `canManageFromContext`) — module gates reach the UI. Tasks 10.2–10.5:
  recruitment module live (prospect pipeline board, events tab + check-in,
  feedback, secret bid votes via the polls engine incl. per-group/national
  threshold config + legacy override (migration 20260720000001:
  parent_organizations.settings, prospects.is_legacy), one-click conversion →
  member + candidate-class subgroup + claim invite), dashboard redesigned
  (attention feed, requirements ring, member segments), export/import scripts
  extended for 4.3. An 8-angle code review (all findings verified) caught and
  fixed pre-commit: a privilege escalation (convertProspect had no
  recruitment gate over its service-role writes), single bid votes created
  unpublished/un-votable, non-atomic conversion with swallowed errors +
  duplicate-person/duplicate-membership risks, dashboard regressions (role
  badge + officers list restored), 4 inline-Supabase page queries + missing
  info text, an ~180-query batch bid-vote path, and a double-click double-poll
  race. Deliberate: legacy threshold falls back to standard when unconfigured;
  literal revalidatePaths kept (pre-existing app-wide convention +
  router.refresh). In-app walkthrough of the full rush cycle still pending
  (accepts exercised at RLS/test level).
- **Login flow + platform-admin controls (user-directed 2026-07-19):** root
  `/` is now the post-login lander — single org goes straight in (dashboard
  or group picker), multiple orgs render an organization picker
  (`getMyOrganizationsDal`); membership-less platform admins land on
  /platform-admin. Platform admins get a sidebar control strip
  (`AdminSwitcher`): jump to any organization, any group, and a **view-as**
  selector (yourself / officer / member). Mechanics: migration
  20260719000007 adds `is_platform_admin()` + additive select policies on
  organizations/groups (verified live: admin persona sees all 3 groups,
  member still sees 1; RLS suite 24 green); `getGroupContext` synthesizes a
  virtual role — "Platform Admin" (full) for groups the admin doesn't belong
  to, or an officer/member preview role from the `viewAs` cookie (context
  memo keys on it). View-as is a UI/permission PREVIEW — RLS still governs
  all data underneath. Note: cross-org page DATA may render empty until
  feature-table policies grow admin branches; layout/nav is the goal here.
- **Sidebar layout preview (user-directed 2026-07-19):** navigation now shows
  the full module layout ahead of feature wiring, honoring the no-404 rule via
  `ModulePreview` placeholder pages (each states its phase and what will live
  there). New group-flag-gated entries: Events, Recruitment (label from group
  terminology — chapter shows "Rush"), Housing, Issues top-level; new Money
  section (Budget, Reimbursements) gated on the `budget` flag. `OrgFeatures`
  gains `recruitment`/`issues` keys (legacy `rush` marked deprecated). Dev
  flags set: chapter all modules ("Rush" terminology), SNHC +issues, alumni
  +events/budget. Note: `useOrg().org` is the GROUP (legacy naming) — module
  flags read from group features. When a phase's real page lands, it replaces
  the preview in place.
- **Schema-first batch (user-directed 2026-07-19):** the schema+RLS portions
  of Phases 9–13 are DONE ahead of feature code, implementing the layout-pass
  decisions (full rationale in §14).
  Migrations 20260719000001–06: module permission helpers
  (`get_my_module_admin_group_ids` activating is_rush_chair/is_treasurer/
  is_house_manager, `get_my_position_ids`); generic `events` (kind +
  event_categories link) + `prospects`/`event_prospect_attendance`/
  `prospect_feedback` (neutral recruitment naming; feedback has NO audit
  trigger by design); `budgets`/`budget_proposals`/`budget_line_items`
  (multi-budget per term, cross-group `approver_group_id`, general proposal)
  + `reimbursements` (officer-area routing, credit-via-payments-engine,
  `receipts` bucket); housing re-scope (facilities.managed_by_group_id,
  org-wide reads, house-manager writes, audit triggers);
  `housing_point_adjustments` + `housing_lotteries`/`_entrants`/`_picks`
  (DB-enforced turns via `current_lottery_turn` + SECURITY DEFINER triggers
  bridging picks → room_assignments); generalized `issues` (kind,
  reported_by, assigned_to, escalation) + `issue-photos` bucket; comments
  CHECK + `can_read_comments` extended with 'budget' (two-group) and 'issue'
  (two-group). RLS persona suite extended to 24 tests, all green live.
  Feature code (DAL/actions/UI) still lands with its phases.
- **Next task:** Phase 8 COMPLETE (incl. follow-ups 8.13, 8.14). Next: 4.3
  (production launch — urgent for fall rush; import scripts updated for the
  person_sensitive_details split AND the pledge_classes drop), then Phases
  9–15 per §14.
  **4.3 prep DONE (2026-07-19):** export-v3/import-v3 now cover all 21 tables
  including system_position_roles, positions, facilities, rooms, subgroups,
  position_assignments, subgroup_members. Verified: export pulls correct row
  counts, idempotent re-import succeeds with 0 errors.
  Task 8.14 (script cleanup, user-approved): deleted the eight dead pre-v3
  scripts (backfill-names, backfill-address-emergency, import-airtable-housing,
  import-positions, import-roster, migrate-emergency-contacts,
  migrate-to-affiliation-model, migrate-to-subgroups) — every one referenced
  tables or columns that no longer exist (orgs, org_memberships,
  membership_types, house, person_contacts, pledge_classes, dropped persons
  columns) and could never run again; history stays in git. Remaining scripts:
  export-v3, import-v3, seed-dev, setup-alumni-group.
  Task 8.13 (schema layout cleanup, migration 20260718000005, user-approved):
  one-table decision for member classes — dropped `pledge_classes` (0 rows,
  no readers) + `persons.pledge_class_id` + `subgroups.pledge_class_id`;
  renamed subgroup_type value `pledge_class` → `new_member_class` (neutral;
  0 rows used it); labels go through new `getSubgroupTypeLabel(type,
  terminology)` — epsilon-theta groups' terminology jsonb now maps
  `new_member_class` → "Candidate Class" (Sigma Nu vocabulary as data, not
  schema). `event_categories` is KEPT, reserved for the future events module
  (owner decision). Rush task 10.4 should create `subgroup_type:
  'new_member_class'` subgroups. Legacy scripts (migrate-to-subgroups,
  backfill-names) left as pre-v3 history. Deferred small items: browser walkthrough of the
  claimed-user flows (8.1/8.2 accepts verified at RLS level, not yet in-app),
  a live invite→claim round trip (8.0), first live cron digest run (8.4).
  Known issue: `supabase/schema-reference.sql` is stale (July 6 snapshot;
  regeneration needs Docker Desktop running — `supabase db dump` truncates the
  file and fails without it).
- **Completed:** 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.1, 4.2, Phase 5, Phase 6, 7.1, 7.2, 7.3, 7.4, 7.5, 8.0, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12
  Task 8.12 (PII minimization, migration 20260718000004): `date_of_birth`,
  `street_address`/`city`/`state`/`country`, `emergency_contact_person_id` +
  `_relationship` moved from `persons` (visible to every group-mate) to new
  `person_sensitive_details` — RLS: self OR shared-group admin via SECURITY
  DEFINER `can_admin_view_person()`; backfilled, then columns dropped. No
  audit trigger on purpose (would copy PII into the group-readable change
  log). `getPersonProfile` merges the sensitive row (plain members see null
  fields); `updateMyProfile` and `updateMemberDal` route address fields via
  `upsertSensitiveDetails`; `Person` type slimmed; export-v3/import-v3
  scripts handle both old dumps (strip + route) and new dumps (own table) so
  task 4.3 still works. RLS suite extended to 17 tests, all green live.
  Task 8.6: Alumni Chapter group created in dev via idempotent
  `scripts/setup-alumni-group.ts` (group `alumni` / `alumni_chapter` under
  epsilon-theta, Alumni Officer (full) + Alumni Member (limited) role types,
  Fall term definition + active Fall 2026 term, full-access alumni membership
  for officer@test.com). Verified via RLS as the officer persona: both
  chapter and alumni groups visible. URL: /sigma-nu/epsilon-theta/alumni/….
  Task 8.9 (RLS hardening, migration 20260718000003): config-table writes
  (role_types, status_definitions, positions, terms, term_definitions —
  insert/update/delete) recreated at `get_my_admin_group_ids()` level (were
  writable by ANY member); `notifications_insert` now requires the recipient
  to belong to the target group via new SECURITY DEFINER
  `is_person_in_group()` (cross-tenant notification injection closed);
  profile-photos storage select is authenticated-only (bucket itself stays
  public for avatar URLs — full privatization via signed URLs deferred);
  `parent_organizations_update` policy added for platform admins;
  `get_my_organization_ids()` rebuilt for v3 (previously read the dropped
  org_memberships table — Phase 12 housing selects depend on it). Requirements
  CSV export route gains an explicit admin-of-group gate.
  Task 8.8: RLS persona suite — `npm run test:rls` (vitest.config.rls.ts,
  test/rls/isolation.test.ts) logs in as officer/member/outsider @test.com +
  anon against the LIVE dev DB: 15 assertions covering claim-token lockdown,
  outsider isolation, member config-write denial, cross-group notification
  denial, foreign-assignment denial, and admin/org helper positives. All 15
  green. Excluded from `npm run check` (needs the live DB). Extend with each
  new phase's tables.
  Task 8.10: performance indexes (migration 20260718000002) — FK/hot-path
  indexes on group_memberships(group_id), requirement_assignments(person_id),
  requirements(group_id,term_id), position_assignments(group_id,term_id) +
  (person_id), votes(person_id), poll_participants(person_id),
  subgroup_members(person_id) + (subgroup_id), data_change_log(changed_at).
  Applied to dev. (EXPLAIN check skipped: at current row counts the planner
  may seq-scan regardless; these matter as tenants grow.)
  Task 8.0 (CRITICAL security): dropped `claim_tokens_select_by_token
  USING(true)` (migration 20260718000001) — anon REST select on claim_tokens
  verified to return zero rows against the live dev DB. Token lookup for
  /claim/[token] moved server-side (`getClaimTokenInfo`, service role,
  display-safe fields only). `claimRecord` now requires the signed-in email to
  match `claim_tokens.email` (case-insensitive) — closes the account-takeover
  chain. Full invite→claim round-trip re-verification pending next invite test.
  Task 8.11 (app performance): `createClient` + new `getAuthUser` are React
  cache()d (layout + page share one client and one Auth call per navigation —
  all group pages converted); `getGroupContext` is per-request memoized (was
  fetched twice per navigation) and its 7 sequential queries now run in ~4
  rounds via Promise.all; middleware uses `getClaims()` (local JWT verify)
  instead of a network `getUser()` per request; `loading.tsx` added at the
  [group] segment (streaming skeleton); dashboard counts+term parallelized;
  TOKEN_REFRESHED no longer full-refreshes the route every hour;
  `inviteMemberDal` creates one admin client instead of two. Deliberately
  skipped: narrowing `getMembersByOrg`'s `persons(*)` — the edit-member dialog
  is fed from those rows and needs the wide columns. Production build verified.
  Task 8.7: polls and documents finally ring the bell — new notification types
  `poll_published` (to participants on publish), `poll_closed` (results ready),
  `document_in_review` (to active group members on submit-for-review), with
  trigger fns in lib/notifications/triggers.ts and group-prefixed hrefs via 8.3.
  New DAL: `getParticipantPersonIdsDal` (polls), `getActiveMemberPersonIdsDal`
  (members). Actor is always excluded from their own notifications.
  In-app verification deferred: dev DB paused.
  Task 8.5: no more inline Supabase in actions/ (`grep supabase.from( actions/`
  is clean). New DAL fns: `getAssignmentSubmissionContextDal`,
  `getTermStartDatesDal`, `getProgressEntryMetaDal` (dal/requirements.ts),
  `getFullAccessPersonIdsDal` (dal/members.ts — now also filters
  `ended_at IS NULL`, which the old inline officer query didn't). New
  `dal/positions.ts` (`getPositionsForGroupDal`, `getBudgetedPositionsDal`,
  `getActivePositionHoldersDal`) ready for the budgets phase.
  Task 8.4: reminders cron selected nonexistent `persons.email` (digest silently
  never sent) — now `personal_email ?? school_email`; removed dead `'in_progress'`
  from status filters in the cron and calendar-feed routes (real status set is
  pending/submitted/complete/waived). Live cron run deferred: dev DB paused.
  Task 8.3: notification hrefs are now group-prefixed. Pure `buildGroupHref`
  (`lib/utils/hrefs.ts`, unit-tested) + `getGroupSlugPathDal` (dal/orgs.ts);
  trigger functions resolve the full `/[parent]/[org]/[group]/<feature>` link
  internally (call sites still pass '/requirements' as the feature path); cron
  resolves slug paths once per distinct group; digest email links to the app
  root (a digest can span groups). Previously every bell click 404'd.
  Task 8.2: group picker page (`[org]/page.tsx`) now calls `getGroupPickerDataDal`
  (dal/orgs.ts) which resolves the person via `auth_user_id` — the page previously
  queried memberships by the auth uid and showed claimed users zero groups; page
  has no inline Supabase queries left. `getCurrentOrgId` cookie validation joins
  `persons!inner(auth_user_id)` instead of comparing person_id to the auth uid
  (was failing closed for claimed users, breaking all org-scoped actions).
  In-app verification with a claimed persona deferred: dev DB paused.
  Task 8.1: authenticated action helpers now pass `actor: { user, personId }` and
  require a linked persons row (`requirePerson` in action-core); every persons-FK
  call site (created_by, verified_by, logged_by/approved_by, notification
  self-exclusion, notifications/prefs/calendar-token person keys, subgroup
  added_by, poll cast/hasVoted) uses `actor.personId` instead of the auth uid —
  fixes mis-attribution for claim-flow users where persons.id ≠ auth.uid().
  claimRecord moved to createOptionalAuthAction (runs pre-link by design).
  In-app verification with a claimed persona deferred: dev DB paused.
  Phase 7 complete: auth identity decoupled from person identity via `persons.auth_user_id`.
  `get_my_person_id()` SECURITY DEFINER resolves auth.uid() → person.id; all 24 RLS
  policies updated. Claim token system replaces dummy auth user creation on invite.
  `/claim/[token]` page for signup/login + auto-link. My Profile page with inline
  editing (personal fields) and photo upload (Supabase Storage). Change request
  system: members request admin-field changes, admins approve/reject from Settings
  tab; approval auto-applies via service_role.
  Task 4.3 export/import scripts: `scripts/export-v3.ts` dumps all org structure,
  roster, memberships, terms, and auth users to JSON; `scripts/import-v3.ts` reads
  the dump and inserts into a target Supabase project with FK-safe ordering and
  idempotent upserts. Export verified: 404 persons, 404 memberships, full org tree.
  Phase 6 complete: documents table (draft→in_review→approved→archived, kind, versioning,
  file upload fields, poll link), polymorphic comments (threaded, resolvable, anchored,
  with read/write gate functions), comment-requirement links, document-poll approval wiring.
  DAL + actions for both. Document list + detail page with inline comments. Sidebar nav link.
  Phase 5 complete: voting migration, pure calculators (plurality/approval/supermajority/RCV)
  with 16 unit tests, DAL, actions, polls page, ballot + results UI, sidebar nav link.
  Phase 3 complete.
  Phase 2 complete.
  Phase 1 complete.
  Heads-up: the dev DB holds the real roster — see `docs/DEV.md` "Test users &
  real data" before touching auth/email flows.
  Note: task 0.1 also fixed `getAdminSettings` to query by `groups.id`
  (matching v3 cookie) instead of `organizations.id`.
  Task 0.7 added term definition CRUD and term create/activate flow to the admin
  tab. DAL: `upsertTermDefinitionDal`, `deleteTermDefinitionDal`, `createTermDal`,
  `activateTermDal`. Activation marks the previous active term as completed.

Update this block as the final step of every task, inside the task's commit. This
block is the ONLY part of PLAN.md the implementing model may edit; scope, task text,
and decisions change only when the user says so.

---

## 0. How to use this document (instructions for the implementing model)

- Read `docs/DEV.md` first — it documents the environment (hosted dev database, test
  users, schema-change recipe, how to verify in the running app).
- Work **one task at a time**, in order, unless the user says otherwise. Tasks are sized
  to fit in a single session.
- Every task lists a **pattern file** — an existing file that already does the same kind
  of thing correctly. Read it and match its style exactly. Do not invent new patterns.
- After every task: `npm run check` must pass (Biome + tsgo + Vitest). After any schema
  change: `supabase db push`, then `npm run types:db`, then confirm the app still builds.
- **Git protocol:** never start a task on a dirty tree. One commit per task, message
  `task 1.2: <what it did>`, with the Progress ledger update included in that commit.
  Never amend or force-push, never `--no-verify`, never edit an already-pushed
  migration.
- **Stop and ask the user** (do not improvise) when any of these happen:
  - the task seems to need a schema change that §4 doesn't describe;
  - `npm run check` still fails after three fix attempts;
  - the pattern file contradicts this plan or CLAUDE.md;
  - the fix requires touching files clearly outside the task's area;
  - anything tempts you to alter the tenancy model, auth flow, or RLS helpers.
- **Ground truth for the schema is `lib/supabase/types.ts`** (generated). Do not trust
  `supabase/schema-reference.sql` until task 0.3 regenerates it.
- Do not start SPEC.md features that are not in this plan (rush, budgets, meetings,
  house/chores, announcements). They are parked — see §11.
- Do not redesign the tenancy architecture. It has been rewritten three times (v1→v2→v3)
  and is now frozen: `parent_organizations → organizations → groups → group_memberships`.

**Reference repo:** `C:\Users\pires\Projects\Git Clones\business-data-platform` is a
mature production app on the SAME stack (Next.js App Router + Supabase RLS + server
actions — our `actions/utils/` framework matches its `src/actions/utils/`, where it is
used everywhere). Several tasks below say "model on <file>" — read that file first,
then adapt: their `organization_id` ≈ our `group_id`, their `profiles` ≈ our `persons`,
and everything must use our `term_id`/`role_type_id` conventions. Borrow schemas and
pure functions, never whole modules (it has ~150 deps and heavy AWS/committee layers
we don't want).

## 1. Product goal

A volunteer housing-corp leader wants to step back from day-to-day chapter oversight.
The app must let a fraternity chapter run its own semester: officers define what every
brother is **required to do each term**, brothers log in and see their personal
checklist, officers see who is falling behind, and the system nags so a human doesn't
have to.

Real-world shape this must support (and why the schema looks the way it does):
- One **organization** (the chapter entity, e.g. Epsilon Theta) contains multiple
  **groups**: the undergraduate chapter, the housing corporation, possibly an advisory
  board. Each group has its own officers, members, meetings, and business.
- People span groups: an alumnus can be a former chapter member AND a housing-corp
  officer (two `group_memberships` rows). Contacts range from active brothers to
  alumni, prospects, former members, staff, friends/family — modeled as `role_types` +
  `status_definitions` per group, never hardcoded.
- Groups interact: the chapter drafts a budget, the housing corp approves it because it
  pays. (`group_relationships` models "SNHC oversees Chapter". The budget workflow
  itself is post-v1 — §10, Phase 6.)

**V1 is the requirements engine for the chapter group, built group-generic** so the
housing corp can use the identical feature for its own responsibilities with zero
extra work.

## 2. Current state (verified 2026-07-06)

Working end-to-end: login (`/api/auth/login` → cookie session → middleware guard),
group context + permission engine (`lib/context/org-context.tsx`, unit-tested), member
roster/profile/invite/edit, subgroups (view + create), admin tabs (org details, feature
flags, role types, status definitions, positions). Dashboard shows member counts,
current term, officers.

Not built: everything the sidebar links to besides members/subgroups/dashboard/admin —
those links 404. No tables exist for requirements, tasks, events, dues, notifications.

Known debt this plan fixes in Phase 0:
- Hand-rolled server actions ignore the complete action framework in `actions/utils/`.
- `lib/validations/` is stale (references dropped columns) and unused.
- Password reset emails link to a page that doesn't exist; invited users have no way to
  set a password.
- Some tables lack write RLS policies; `supabase/schema-reference.sql` is two
  architecture rewrites out of date.
- The `x-org-id` header / `currentOrgId` cookie plumbing exists but **no RLS policy
  reads it** — security is `auth.uid()` + `get_my_group_ids()` only. That is acceptable
  and is the model going forward; the cookie is app-level UX state, not security.

## 3. Decisions already made (do not relitigate)

| Decision | Choice |
|---|---|
| V1 focus | Chapter requirements engine, group-generic |
| Requirement kinds | `task` (forms/deadlines), `payment` (dues), `attendance` (required events), `quota` (hours: service, study, etc.) |
| Reminders | In-app notifications table + bell; per-person email opt-in delivered via Resend; daily digest via Vercel cron |
| Payments | Tracking only (treasurer records payments). No Stripe/processing in v1 |
| Server actions | The `actions/utils/action-helpers.ts` framework is THE pattern; hand-rolled actions get migrated (task 0.2) |
| Management gate | `access_level === 'full'` manages requirements (same gate the admin page uses). Finer-grained officer perms are future work |
| Audience targeting | `all_active`, `role_types`, `positions`, `subgroups`, `custom`. Position-targeted requirements ("Treasurer: file 990-N") follow the position, not the person — they transfer automatically on officer turnover. Subgroup targeting covers pledge classes / member-development cohorts |
| Architecture | v3 frozen. New feature tables hang off `group_id` and use `term_id` |
| Deployment | Nothing is live. Production Supabase + Vercel go live in Phase 4 with real roster data |
| Audit trail | Generic `log_data_change()` trigger (modeled on reference repo `00058_audit_infrastructure.sql`) attached to requirement tables from day one — "who waived this and when" is a core product question |
| Notifications shape | Per-person rows (audience expanded in code, like assignments), `group_key` for UI collapsing, notification types as TS constants — borrowed from reference repo `00053_notifications.sql`, simplified |
| Voting & doc review | Post-v1 Phases 5–6, ported from the reference repo (§10). Together they later enable the chapter-budget → housing-corp-approval workflow |

## 4. Target data model (new tables)

One migration per phase, named `YYYYMMDD_NNNNNN_description.sql`. RLS on every table,
policy names `table_name_select` / `_insert` / `_update` / `_delete`, membership checks
via `get_my_group_ids()` — never query `group_memberships` directly in a policy.

### `requirements` (Phase 1)
What a group demands of its members for a term.
- `id uuid pk`, `group_id → groups`, `term_id → terms`, `created_by → persons`
- `title text`, `description text null`
- `kind text check in ('task','payment','attendance','quota')`
- `due_at timestamptz null` — deadline for task/payment/quota
- `occurs_at timestamptz null` — event time (attendance only)
- `amount_cents int null` — payment only
- `quota_target numeric null`, `quota_unit text null` — quota only (e.g. 10 / 'hours')
- `requires_verification boolean default false` — task only: member completion needs
  officer sign-off
- `assign_to text check in ('all_active','role_types','positions','subgroups','custom') default 'all_active'`
- `audience_role_type_ids uuid[] null` — when `assign_to = 'role_types'`
- `audience_position_ids uuid[] null` — when `assign_to = 'positions'`: assigned to
  whoever holds the position (via `position_assignments`), so officer-compliance
  deadlines (990-N, insurance renewal, roster submission, national reporting) survive
  officer turnover
- `audience_subgroup_ids uuid[] null` — when `assign_to = 'subgroups'`: targets
  subgroup members (pledge classes, member-development cohorts)
- `is_active boolean default true`, timestamps

### `requirement_assignments` (Phase 1)
One row per person per requirement. Created by the server action when the requirement
is created (expand audience in code — **no triggers**), plus a "sync assignments"
action to pick up members who joined mid-term — and, for position-targeted
requirements, to re-point open assignments when the position holder changes.
- `id uuid pk`, `requirement_id → requirements (cascade)`, `person_id → persons`
- `status text check in ('pending','submitted','complete','waived') default 'pending'`
  — `submitted` only occurs when `requires_verification`; "overdue"/"missed" are
  computed in UI from `due_at`/`occurs_at`, never stored
- `progress numeric default 0` — cents paid (payment) or units logged (quota),
  denormalized from entries
- `completed_at timestamptz null`, `verified_by → persons null`, `note text null`
- unique `(requirement_id, person_id)`

### `requirement_progress_entries` (Phase 2)
Audit trail of partial fulfillment: a dues payment, a logged batch of hours.
- `id uuid pk`, `assignment_id → requirement_assignments (cascade)`
- `amount numeric` (cents or quota units), `occurred_on date`, `note text null`
- `logged_by → persons`, `approved_by → persons null` — quota entries logged by the
  member need officer approval before counting; payments recorded by an officer are
  auto-approved

### `notifications` (Phase 3)
Modeled on reference repo `supabase/migrations/00053_notifications.sql`, simplified:
one row per recipient (chapter scale makes fan-out rows cheaper than their shared-row +
per-user-state design; it also makes RLS trivial — you see your own rows).
- `id uuid pk`, `person_id → persons`, `group_id → groups`
- `type text` (e.g. 'requirement_assigned', 'due_soon', 'submission_to_verify',
  'progress_approved') — types are TS constants in `lib/constants/notifications.ts`,
  not a DB table (their pattern)
- `group_key text null` — collapse related rows in the bell UI (e.g. one entry for
  "3 requirements due this week"); borrow their key format `<type>:<entity_id>`
- `title text`, `body text null`, `href text null` — href is the in-app link
- `read_at timestamptz null`, `emailed_at timestamptz null`, `created_at`
- Role-targeted sends ("notify all officers / all pledges") are a `lib` helper that
  expands `role_type_ids → person rows` in code, same approach as requirement audience
  expansion — no triggers. Mirror their trigger organization: one small typed function
  per notification type (see reference `src/lib/services/notifications/triggers/`).

### `notification_preferences` (Phase 3)
- `person_id uuid pk → persons`, `email_enabled boolean default false`,
  `email_digest boolean default true`
- If per-type/per-channel granularity is ever needed, evolve to their composite-PK
  `(person_id, type)` per-channel model from `00053` — don't invent a new shape

### `data_change_log` (Phase 1)
Generic audit table + `log_data_change()` SECURITY DEFINER trigger function capturing
old/new row JSONB with actor and timestamp on UPDATE/DELETE. Model on reference repo
`00058_audit_infrastructure.sql` (drop their org-resolution introspection; store
`group_id` explicitly where available). Attach via `CREATE TRIGGER` to `requirements`,
`requirement_assignments`, and (Phase 2) `requirement_progress_entries`. Read-only to
full-access members of the group; no UI in v1 — it exists to answer disputes.

RLS sketch (all four tables): members SELECT rows for groups in `get_my_group_ids()`
(assignments/notifications: own rows always; officers of the group see all). Writes:
requirement CRUD and verification require a full-access membership in that group —
add a `SECURITY DEFINER` helper `get_my_admin_group_ids()` (groups where my active
role_type has `access_level = 'full'`) in the Phase 1 migration and use it in write
policies. Members may INSERT their own progress entries and UPDATE their own
task-assignment status pending→submitted/complete.

## 5. Phase 0 — Ground truth & one pattern (do first)

- **0.1 Migrate hand-rolled actions to the framework.** Rewrite
  `actions/members/invite-member.action.ts`, `actions/members/update-member.action.ts`,
  `actions/subgroups/manage-subgroup.action.ts`, `actions/admin/update-settings.action.ts`
  to use `createOrgAuthenticatedAction` / `createValidatedOrgAction` from
  `actions/utils/action-helpers.ts`, moving their inline Supabase calls into `dal/`
  functions. Rewrite `lib/validations/` schemas to match current columns
  (`role_type_id`, `status_id` — NOT `membership_type_id`) and wire them in. Pattern:
  the helper JSDoc in `actions/utils/action-helpers.ts` + existing DAL style in
  `dal/members.ts`. Accept: all four action files use helpers, no direct Supabase in
  actions, invite/edit/create flows still work, `npm run check` green.
- **0.2 Delete dead code.** Remove `app/(app)/dashboard/page.tsx` (orphan stub),
  `actions/auth/login.action.ts` and `actions/auth/resolve-redirect.ts` (login uses the
  API route), and unused helpers in `lib/utils/positions.ts` / `lib/utils/terms.ts` if
  still unreferenced after 0.1. Accept: `npm run check` green, login still works.
- **0.3 Regenerate schema reference.** Replace `supabase/schema-reference.sql` with a
  dump of the real schema (`supabase db dump --schema public`), keeping the header
  comment explaining it's a reference, not a migration. Accept: file matches
  `lib/supabase/types.ts` table names.
- **0.4 Finish the password loop.** Add `app/(auth)/update-password/page.tsx` (+ the
  code-exchange callback route Supabase redirects to) so both password-reset emails and
  newly invited members can set a password. Point `resetPasswordForEmail` and the
  invite flow at it. Middleware already whitelists `/reset-password`; add the new
  route. Pattern: `app/(auth)/reset-password/page.tsx`. Accept: full reset round-trip
  works locally (use Supabase local inbucket to read the email).
- **0.5 RLS audit.** Verify every public table has RLS enabled; add the missing write
  policies noted in review (`groups` delete, `group_relationships` update/delete,
  `organization_admins` update) restricted to org admins / platform admins. One
  migration. Accept: `supabase db push` clean; a non-admin test user cannot mutate
  those tables.
- **0.6 Sidebar honesty.** In `components/layout/app-sidebar.tsx`, render only links
  with real pages (dashboard, members, subgroups, admin — and requirements once Phase 1
  lands). Keep the feature-flag mechanism; just stop rendering flagged features that
  have no route. Accept: no sidebar link 404s.
- **0.7 Term management.** The term-definitions admin tab is a "coming soon" stub, but
  Phase 1 (requirements), 1.5 (clone-from-term), and the dashboard all assume a current
  term exists — today creating one means writing SQL. Build create/edit term (name,
  start/end dates) and a "start next term" flow in the admin tab, via a DAL + validated
  org action like the rest of admin. Pattern: the role-types tab in
  `components/admin/admin-panel.tsx` + post-0.1
  `actions/admin/update-settings.action.ts`. Accept: an
  officer can create the Fall term entirely in the UI and the dashboard shows it as
  current.
- **0.8 (optional) Subgroup member management UI.** Wire the existing
  `addSubgroupMember`/`removeSubgroupMember` actions into
  `app/(app)/[parent]/[org]/[group]/subgroups/[slug]/page.tsx`. Pattern:
  `components/members/invite-member-dialog.tsx`. Accept: can add/remove members from a
  subgroup in the UI.
- **0.9 Rewrite the dev seed script for v3.** `scripts/seed-dev.ts` predates the v3
  schema — it writes to dropped tables (`fraternities`, `orgs`, `membership_types`,
  `org_memberships`) and fails. Rewrite it idempotently (upserts) against the current
  schema. The live dev DB already contains the real org, groups, and roster
  (`docs/DEV.md`), so the script must be additive and idempotent: upsert only the
  three `@test.com` verification personas from DEV.md (full-access officer, plain
  member, outsider with no chapter membership) into the existing
  sigma-nu/epsilon-theta org, creating a current term only if none exists. It must
  never duplicate the org/groups or modify roster rows. Run with
  `npx tsx --env-file=.env.local scripts/seed-dev.ts`. Pattern: the old script's
  upsert structure + `lib/supabase/types.ts` for column truth. Accept: runs clean
  twice in a row against the live dev DB; all three personas can log in and see
  exactly what DEV.md says they should; roster row counts unchanged.

## 6. Phase 1 — Requirements engine core

- **1.1 Migration + types.** Create `requirements`, `requirement_assignments`, the
  `get_my_admin_group_ids()` helper, RLS per §4, plus `data_change_log` +
  `log_data_change()` attached to both tables (§4). Then `supabase db push` +
  `npm run types:db`. Pattern: `supabase/migrations/20260405000001_architecture_v3_groups.sql`
  (for style), base statuses migration (for seeding style), reference repo
  `00058_audit_infrastructure.sql` (for the audit trigger). Accept: types file contains
  the tables; updating a requirement writes a `data_change_log` row.
- **1.2 DAL + actions.** `dal/requirements.ts`: `getRequirementsForGroup` (with
  per-requirement completion counts), `getMyAssignments(termId)`,
  `getRequirementDetail` (assignment rows + person names). Actions in
  `actions/requirements/manage-requirement.action.ts`: `createRequirement` (expands
  audience into assignments in code), `updateRequirement`, `archiveRequirement`,
  `syncRequirementAssignments`. Zod schemas in `lib/validations/requirement.ts`.
  Pattern: post-0.1 `actions/admin/update-settings.action.ts`. Accept: unit test for
  the audience-expansion function (pure logic in `lib/utils/requirements.ts`) covering
  all five `assign_to` modes — position expansion resolves current holders via
  `position_assignments`, subgroup expansion via `subgroup_members`.
- **1.3 Requirements page.** `app/(app)/[parent]/[org]/[group]/requirements/page.tsx`:
  members see "My requirements" for the current term grouped by status with due dates
  and progress bars; full-access users also see a manage table (all requirements,
  completion ratio) with a create/edit dialog (fields switch on `kind`). Add sidebar
  link. Pattern: `members/page.tsx` + `members-table.tsx` + `edit-member-dialog.tsx`.
  Accept: officer creates one requirement of each kind; a member sees exactly the ones
  targeting their role.
- **1.4 Dashboard card.** "My requirements: N of M complete, next due X" linking to the
  page. Pattern: existing stat cards in `[group]/dashboard/page.tsx`. Accept: card
  reflects a mixed pending/complete state correctly.
- **1.5 Clone from previous term.** `cloneRequirementsFromTerm` action + button in the
  manage view: copies a term's requirements (not assignments, not progress) into the
  current term, shifting `due_at`/`occurs_at` by the delta between term start dates,
  then expands assignments as in 1.2. This is the v1 answer to "officers shouldn't
  re-type Fall's requirements every Spring" — if it ever feels limiting, the upgrade
  path is the template→definition→instance pattern in reference repo `00051_tasks.sql`.
  Accept: cloning Fall→Spring produces active requirements with shifted dates and
  fresh pending assignments.

## 7. Phase 2 — Fulfillment flows

- **2.1 Requirement detail page (officer).**
  `requirements/[id]/page.tsx`: table of every assignee with status/progress; actions
  per row — mark complete, waive (with note), verify submitted tasks. Bulk attendance
  check-in for `attendance` kind (checkbox list → one action call). Accept: officer
  can run attendance for a meeting in under a minute.
- **2.2 Member self-service.** On the requirements page: mark a `task` done (→
  `complete`, or `submitted` when `requires_verification`); log hours against a
  `quota` (creates an unapproved progress entry). Accept: statuses transition
  correctly; member cannot touch other people's assignments (verify RLS blocks it, not
  just UI).
- **2.3 Progress entries + approval.** Migration for `requirement_progress_entries`
  (§4) with `progress` recomputed in the DAL mutation (sum of approved entries;
  auto-complete payment/quota assignments when target reached). Treasurer records
  payments from the detail page; officer approves/rejects hour logs (approval queue on
  the detail page). Accept: partial dues payments accumulate; unapproved hours don't
  count; hitting the target flips status to `complete`.
- **2.4 Term completion export.** CSV export from the manage view: one file per term
  with requirement × member completion (status, dates, progress, attendance,
  approved hours). This is what feeds national annual reporting / awards submissions
  (e.g. Sigma Nu Pursuit of Excellence) and university/IFC service-and-standing
  reports — but keep it group-generic: it's just "export this term's completion
  evidence". Plain route handler streaming CSV built in `lib/`; no new tables. Accept:
  export of a mixed term opens in Excel and matches the detail pages.

## 8. Phase 3 — Notifications & email

- **3.1 Notifications core.** Migration for `notifications` +
  `notification_preferences` (§4). Type constants + one small typed trigger function
  per notification type in `lib/` (model on reference repo
  `src/lib/services/notifications/triggers/`), called from the server actions that
  cause them: assigned, submission-to-verify (role-targeted to full-access members),
  progress-approved. Bell in the sidebar with unread count, dropdown grouped by
  `group_key`, mark-read. Accept: creating a requirement notifies every assignee
  in-app; three same-type notifications collapse to one bell entry.
- **3.2 Due-soon reminders + email.** `app/api/cron/reminders/route.ts` guarded by
  `CRON_SECRET`, scheduled daily via `vercel.json`; creates `due_soon` notifications
  (due within 3 days, or missed) and sends one digest email per opted-in person via
  Resend (set `emailed_at`; never double-send). Email preference toggle on the member's
  own profile/edit dialog. Pattern for threshold logic: reference repo's
  `document-expiration` cron. Accept: cron run is idempotent (running twice sends
  nothing the second time); email renders with links back to the app.
- **3.3 ICS calendar feed.** Per-person iCalendar feed of requirement due dates and
  attendance events so obligations land in the phone calendar members already check.
  Route like `app/api/calendar/[token]/route.ts` — calendar clients can't
  authenticate, so use a per-person random feed token (column on
  `notification_preferences`, regenerable) and query with the service-role client
  scoped by that token. Generate the `.ics` in `lib/` (pure string building, unit
  test the escaping — no heavy dependency). Surface the subscribe URL next to the
  email toggle. Accept: subscribing in Google Calendar / Apple Calendar shows the
  term's due dates; regenerating the token kills the old URL.

## 9. Phase 4 — Production deployment

- **4.1 Production Supabase.** Create the production project, link, `supabase db push`
  all migrations, apply auth settings (site URL, redirect URLs for the Phase-0.4
  password routes, SMTP or default mailer). Accept: fresh project has full schema +
  Sigma Nu seed.
- **4.2 Vercel.** Deploy; set env vars (`NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SENTRY_DSN` + auth
  token, `RESEND_API_KEY`, `CRON_SECRET`). Review `next.config.ts` CSP (already
  allows `*.supabase.co`) and remove/parameterize the hardcoded `allowedDevOrigins`
  LAN IP. Confirm Vercel cron fires. Accept: login on the production URL works;
  Sentry receives a test event.
- **4.3 Real data + pilot.** Run the `scripts/` importers against production (roster,
  positions, housing), create the Fall term, invite 2–3 officers first, then the
  chapter. Accept: an officer creates the semester's real requirements; a brother logs
  in on their phone and sees their checklist.
- **4.4 File storage → direct AWS S3 (user decision 2026-07-21).** The app stores
  files in Supabase Storage today (member avatars → `profile-photos`, receipts,
  issue photos, prospect photos → `prospect-photos`). Production target is a direct
  AWS S3 bucket. Two paths: (a) point Supabase Storage's backend at the S3 bucket
  (infra config, zero app code — keeps the one storage API); or (b) integrate the
  AWS SDK with presigned PUT (upload) / GET (display) URLs. Each file store keeps an
  opaque path/key column, so path (b) is localized per feature — e.g. prospect
  photos: only `components/recruitment/prospect-photo-upload.tsx` + the resolvers in
  `dal/prospect-photos.ts` change (column/action/UI stay). Prereqs for (b): bucket
  name + region + `AWS_*` credentials as env vars, and `@aws-sdk/client-s3` +
  presigner deps. Decide (a) vs (b) at deploy; (a) is simpler and app-wide.

## 10. Phases 5–6 — post-v1, ported from the reference repo

Start these only after Phase 4 ships. Both are user-approved borrows from
`business-data-platform`; each task's first step is reading the referenced files.
Together they unlock the end-state workflow the user cares about personally: the
chapter drafts a budget document, housing-corp members comment on it, then formally
vote to approve it.

### Phase 5 — Voting (motions, elections, secret ballots)

Port the reference voting system, minus its committee/funding layers.
- **Schema** (model on `supabase/migrations/00047_voting.sql`): `polls` (`group_id`,
  `term_id null`, two-axis state: `lifecycle` draft/published/archived × `status`
  open/closed + `opens_at`/`closes_at`, `voting_method`, `method_settings jsonb`,
  `vote_privacy`), `poll_options` (immutable after creation), `poll_participants`
  (with `invitation_token` — lets community members on the housing corp vote without
  full accounts), `votes` (**immutable**: `vote_data jsonb` ballot, no UPDATE/DELETE
  policies, unique per person per poll; keep their `enforce_vote_profile_id` trigger).
  Skip: anonymous/fingerprint voting, rubric criteria, committees. Chapter secret
  ballots = their `private` privacy level (attribution stored, only officers see who
  voted; results shown in aggregate).
- **Governance mechanics the reference schema lacks** (chapter meetings run on
  Robert's Rules — model these from the start, don't retrofit):
  - **Quorum**: `quorum` field on `polls` (min voters or fraction of eligible
    participants; the reference repo kept this in its committee layer, which we skip).
    A poll that closes without quorum reports "no quorum", not a result.
  - **Abstentions**: first-class abstain option on every ballot — counts toward
    quorum but NOT toward the threshold denominator (this changes 2/3-vote outcomes;
    the calculators in `lib/utils/voting/` must take it as an explicit input).
  - **Proxy voting**: `votes.cast_by_person_id null` distinct from the ballot's
    `person_id`, allowed only when the poll enables proxies — housing-corp and
    alumni meetings use proxies routinely even though undergrad chapters rarely do.
- **Counting**: never tally in the DB. Port the pure calculators from
  `src/lib/engines/voting/methods/{rcv,plurality,approval,supermajority}.ts` +
  `calculator.ts` into `lib/utils/voting/` with their unit tests adapted. This is the
  single highest-value copy in the whole repo.
- **UI**: poll list + create dialog (method-specific settings), ballot page per
  method, results view (reference `src/components/tools/voting/`, esp.
  `voting-interface.tsx`; simplify aggressively).
- Accept: an RCV officer election and a 2/3-supermajority motion both run end-to-end;
  a closed poll rejects new ballots at the RLS layer, not just the UI.

### Phase 6 — Documents, review & commenting (minutes, bylaws, budgets)

- **Comments first — they're the reusable core.** One polymorphic `comments` table
  (model on `00055_comments.sql`): `resource_type` + `resource_id` (no FK; access
  validated by two SECURITY DEFINER functions — read gate and write gate),
  `parent_comment_id` threads, `resolved_at`/`resolved_by` (CHECK both-or-neither),
  `visibility`, and text anchoring via `anchor_text` + `anchor_context_before/after` +
  `anchor_metadata jsonb` (context snippets re-attach when text shifts — do not use
  bare offsets). Adding a commentable surface later = one `WHEN` case per gate
  function.
- **Documents v1 = simple**: `documents` table (group_id, term_id null, title, kind:
  minutes/bylaws/budget/other, `status` draft→in_review→approved→archived with
  stamped `submitted_at`/`approved_at`/`approved_by`, `version` + `parent_document_id`
  for new-version-clones) + file upload to **Supabase Storage** (NOT their S3/Lambda
  pipeline) and/or a plain rich-text body. Explicitly skip TipTap collaborative
  editing and the Hocuspocus/Yjs server — comments and lifecycle don't depend on them
  (their own code proves it: comments work on non-editor surfaces).
- **Comment → requirement link** (their `comment_task_links` + auto-resolve triggers,
  ours pointing at `requirement_assignments`): a blocking review comment can spawn a
  requirement task; completing it posts a system reply and resolves the comment.
- **The payoff wiring**: `polls.document_id uuid null` — a first-class "vote to
  approve this document" link the reference repo lacks (it routes through its funding
  layer instead). A housing-corp poll on a chapter budget document, gated on the
  document being `in_review`, closes the loop.
- Accept: chapter uploads draft minutes → members comment inline → author resolves →
  officer moves to approved; a budget document gets a linked supermajority poll whose
  passage flips it to approved.

## 11. Parked (explicitly out of scope until the user reopens them)

Housing-corp meetings module (Phase 6 documents cover minutes review; scheduling/
agendas are not built) · budgets as structured data (Phase 6 treats a budget as a
document; line-items/expenses per SPEC.md Part 8 are parked) · announcements · full
events calendar (attendance requirements stand alone for now) · full SPEC.md
elections module (nominations, eligibility rules — Phase 5 polls cover the votes
themselves) · rush · house/rooms UI · chores (direction decided — see the
chores note below) · dues invoicing/payment processing ·
white-label onboarding, subdomains, billing · QuickBooks. All specced in
`docs/SPEC.md`; none block v1.

**Parked — chores (direction decided 2026-07-20; build later).** Chores are
NOT a new subsystem and NOT part of `issues`. A chore is an obligation pushed
DOWN onto residents — assigned, due-dated, checked off, optionally
house-manager-verified — i.e. exactly a `requirements` row with `kind='task'`.
So chores live in the requirements engine, reusing its completion tracking,
verification, notifications, due-soon cron, and ICS feed (SPEC's parked
`chores`/`chore_assignments` pair is duplicate completion-tracking — do not
build it). Supporting pieces already approved: the assignment pool is the
`house_residents` subgroup (auto-synced from `room_assignments` via
`membership_type='automatic'`), and missing a chore closes the loop through a
negative `housing_point_adjustments` entry (worse next room-draw position).
**The one genuinely missing capability is recurrence + rotation** — and it is
NOT chore-specific (weekly meeting attendance, weekly study hours, monthly
inspections want the same thing), so build it into the requirements engine:
a recurring template that stamps out task instances on a cadence, with an
assignment strategy of "everyone in the audience" or "rotate through the
audience". That generator likely needs ONE small definition/rotation-config
table — which comes back to the user for explicit approval (columns + RLS) per
the no-new-tables rule when chores are unparked; instances themselves are
requirement assignments, not new rows. Caveat to handle then: house-duty
volume (residents × weeks × chores) lands in the same table that feeds the
national-reporting CSV — separate "house duties" from "national requirements"
by filtering on the recurring template, not a schema split.

**Meeting / committee action items (direction decided 2026-07-20; belongs to
the parked meetings module).** Scenario: a social chair asks a committee member
to do something before the next meeting. This is a `requirements` row with
`kind='task'` assigned to that one person (via `assign_to='custom'` /
`custom_person_ids`, or `assign_to='subgroups'` targeting the committee — a
committee IS a subgroup), due by the next meeting. It matches the task profile
on every axis (pushed down, assigned→done, creator ≠ owner); N=1 is a
legitimate use of the engine, not an abuse. **This is the same
source→requirement composition as `comment → requirement` (shipped) and
`issue → requirement` (planned): the requirements engine is the universal
"someone owes something, tracked to done" substrate, and meetings/issues/
comments/chores are SOURCES that feed it. That is the SPEC "unified task
engine" — realized as composition, not a mega-table.** Long-term home is the
meetings module (action items are born from minutes: owner + due date), where
each action item is a task requirement linked to the meeting that spawned it.
- **Two gaps this exposes (both fixable WITHOUT a new table; discuss before
  building):** (1) *Creation rights* — creating a requirement needs full admin
  today, but a committee head shouldn't. Anchor: `subgroups.head_position_id`
  already names the committee head — let a subgroup head assign requirements
  within their own committee (an RLS/permission extension, generalizes to any
  head). (2) *Coordination vs. compliance* — an informal action item must NOT
  land in the Pursuit-of-Excellence export next to "pay dues," and probably
  wants its own lane in "My Requirements." That is a category flag/column on
  `requirements` (a column, not a table) that touches the reporting export, so
  it needs explicit sign-off. Same distinction the chores note raises.

**Parked — activities / interaction log.** A unified activity log tracking
member interactions, officer notes, advisor check-ins, and housing-corp
communications. Modeled on the `activities` system in `business-data-platform`
(migration `00054_activities.sql`): polymorphic domain routing via `context`
JSONB, participant tracking, follow-up dates, cross-entity linking via
`activity_subjects`. Relevant when the housing corp or advisory board needs
to track interactions with the chapter, or for officer-handoff continuity.
Reference tables: `activities`, `activity_participants`, `activity_subjects`,
`activity_access`.

**Parked Phase 7 — national starter template pack.** Once Phases 1–2 prove out,
seed `national_org_templates` with a Sigma Nu pack: LEAD-phase requirement sets
targeted at pledge-class subgroups, the standard officer compliance calendar as
position-targeted requirements (990-N, insurance, roster/IFC filings, national
reporting), standard position slugs (Commander, Lt. Commander, Recorder, Treasurer),
and terminology defaults (Sigma Nu says *candidate*, never *pledge* — respect the
`terminology` jsonb in all seeded copy). Makes onboarding a new chapter one click.
Keep the mechanism national-org-generic; only the seed data is Sigma Nu-specific.

## 12. Conventions & guardrails (recap for every task)

- Layers: `actions/` (helpers from `actions/utils/action-helpers.ts`, return
  `ActionResult<T>`) → `lib/` (pure logic) → `dal/` (only place that touches Supabase,
  first param `supabase: DbClient`). Pages call actions/DAL, never Supabase directly.
- IDs: always `term_id`, `role_type_id`, `status_id`, `group_id`. The words
  "semester", "membership_type", and hardcoded role names must not appear in new code.
- Keep every feature group-generic: no behavior keyed on `group_type === 'chapter'`.
- New UI: shadcn components from `components/ui/`, permission-gate with
  `useOrg()`/`getGroupContext` like `members/page.tsx` does.
- Finish line for every task: `npm run check` green AND the task's accept criterion
  exercised in the running app (see `docs/DEV.md` — a green typecheck is not "done");
  schema tasks also need `supabase db push` + `npm run types:db` + updated
  `supabase/schema-reference.sql`. Then commit (one commit per task, ledger included)
  and update the Progress block at the top of this file.

### Do NOT store (liability guardrails — apply to every feature, present and future)

- **Judicial/honor-board detail.** A status change ("suspended") with a neutral note
  is fine; allegations, hearing records, and deliberations stay off-platform —
  conduct records in a database are discoverable in litigation.
- **Grades.** Store the determination ("met scholarship standard: yes/no, verified
  by X"), never GPAs or transcripts. Study hours are already a quota requirement.
- **Event risk detail.** When events are eventually built: compliance is a checklist
  ("pre-event form completed: yes"); guest lists and alcohol-related records are not
  retained.
- **Payment processing.** Track whether the obligation is satisfied; the money moves
  on the chapter's billing platform. Don't drift toward invoicing/processing.
- **Ritual content.** Nothing from any fraternity's ritual, ever, anywhere in the
  app — including seed data, test fixtures, and example copy.

---

## 13. Phase 8 — Hardening (user-approved 2026-07-17)

Fixes from a full code review + multi-tenant isolation audit + performance audit.
Phases 9–15 (officer permissions, recruitment, budgets, housing lottery, issues,
housing extras, term rollover) are §14 of this document — canonical as of
2026-07-19.

- **8.0 Claim-token security fix (CRITICAL — first).** Drop the
  `claim_tokens_select_by_token USING(true)` policy; look tokens up server-side via
  service role on `/claim/[token]`; `claimRecord` must require the caller's email to
  match `claim_tokens.email`. Accept: anon REST select on `claim_tokens` returns
  zero rows; mismatched-email claim rejected; legit claim round-trip works.
- **8.1 personId through action helpers.** Authenticated helpers pass
  `actor: { user, personId }`; all persons-FK call sites (`created_by`,
  `verified_by`, `logged_by`, notification filters, notification/prefs keys) use
  `actor.personId`. Claim flow moves to `createOptionalAuthAction`. Accept: claimed
  test user's writes attribute to their `persons.id`.
- **8.2 Group picker fix.** `[org]/page.tsx` resolves person via `auth_user_id`
  through a new `dal/orgs.ts` function; no raw Supabase in the page. Also fix
  `getCurrentOrgId` (`lib/auth/org-context.ts`) comparing `person_id` to auth uid.
- **8.3 Group-prefixed notification hrefs.** `getGroupSlugPathDal` + pure
  `buildGroupHref` (unit-tested); triggers + cron build full
  `/[parent]/[org]/[group]/…` links.
- **8.4 Cron/calendar fixes.** Digest uses
  `COALESCE(personal_email, school_email)`; remove dead `'in_progress'` status
  filters.
- **8.5 DAL cleanup + `dal/positions.ts`.** No inline Supabase in actions; new
  positions DAL consolidating scattered queries.
- **8.6 Alumni chapter group (data).** New `groups` row + role types/statuses/
  positions/term for the alumni chapter.
- **8.7 Poll/document notification triggers.** `POLL_PUBLISHED`, `POLL_CLOSED`,
  `DOCUMENT_IN_REVIEW` types + trigger fns called from the corresponding actions.
- **8.8 RLS persona tests.** `npm run test:rls` Vitest suite (officer/member/
  outsider personas against the dev DB; not part of `npm run check`).
- **8.9 RLS hardening migration.** Config-table writes to admin level;
  `notifications_insert` binds person→group via SECURITY DEFINER helper;
  profile-photos select authenticated-only; `parent_organizations` write policy;
  recreate broken `get_my_organization_ids()`.
- **8.10 Index migration.** `group_memberships(group_id)`,
  `requirement_assignments(person_id)`, `requirements(group_id, term_id)`,
  `position_assignments(group_id, term_id)` + `(person_id)`, `votes(person_id)`,
  `poll_participants(person_id)`, `subgroup_members` FKs,
  `data_change_log(changed_at)`.
- **8.11 App performance pass.** React `cache()` for `getGroupContext`/`getUser`;
  parallelize context + dashboard queries; middleware local JWT check;
  `loading.tsx` streaming; narrow roster selects; drop TOKEN_REFRESHED full
  refresh; reuse admin client in `inviteMemberDal`.
- **8.12 Person PII minimization.** Move DOB/address/emergency-contact columns to
  `person_sensitive_details` (RLS: self + shared-group admins); update profile/
  roster DALs + UI.

---

## 14. Phases 9–16 — approved feature roadmap (ported 2026-07-19; canonical here)

Planned 2026-07-17/19 with the user through a full schema layout pass — every
table below was individually challenged for necessity, redundancy, and naming
before approval. **The schema+RLS portions of Phases 9–13 are ALREADY LIVE**
(migrations 20260719000001–07, applied to dev; RLS persona suite green).
Implementers: do NOT create those tables again — write only the
DAL/actions/lib/UI portions against the live schema (ground truth:
`lib/supabase/types.ts`), and extend `npm run test:rls` with every new
surface. HARD RULE (user, 2026-07-19): no NEW tables or storage buckets beyond
the ones specified here without explicit user discussion and approval first.
⚠ The Phase 14.2 signing tables (`document_packages`,
`document_signatures`) are specified below but NOT yet created and NOT yet
user-reviewed — they require that discussion before migrating.

**User decisions locked in (Q&A):**
- Rush: prospect roster + bid pipeline, rush events with per-prospect check-in,
  brother feedback; **on bid acceptance feedback is wiped and the prospect converts
  to the roster** (auto-create person + candidate membership + claim invite; also
  auto-add to a candidate-class subgroup). Bid decisions = secret ballot via the
  existing polls engine. No public interest form.
- Budgets: each `has_budget` position holder submits a line-item proposal; compiled
  into one group budget; approval = designated-approver pass then *optionally* a
  formal vote — configurable per budget (`approver` / `vote` / `approver_then_vote`).
- Lottery points: composite — app activity + seniority + manual adjustments (with
  reasons). Seniority = time since `group_memberships.started_at`. Computed **fresh
  per lottery** with a configurable lookback; no career ledger.
- Lottery flow: live draft in points order; skip rule configurable — skipped brothers
  may pick any time after their slot; optional per-turn timer (X hours) auto-skips.
- Service requests: chapter house manager triages; escalation to SNHC via the seeded
  `group_relationships` "SNHC oversees Chapter".
- Alumni chapter: create as a third group in Phase 8 (data-only; `groups.group_type`
  is unconstrained text).
- Fold-ins (all approved): poll/document notification triggers + automated RLS
  persona tests (Phase 8); position-based module permissions (Phase 9); term
  rollover wizard (Phase 15); housing extras = **both** room swaps/moves UI and
  housing contracts (Phase 14).

### Phase 9 — Position-based module permissions

Today every management surface gates on `access_level === 'full'`; the rush chair,
treasurer, and house manager would each need full admin. The schema already carries
`system_position_roles.is_rush_chair / is_treasurer / is_house_manager` — unused.
Minimal design: module rights = full-access role **OR** active holder of a position
whose system role has the module flag. Existing features stay admin-gated (unchanged).

**9.1 Migration `module_permissions.sql`.**
One SECURITY DEFINER helper (pattern: `get_my_admin_group_ids` in `20260708000001`):
```sql
get_my_module_admin_group_ids(p_module text) RETURNS SETOF uuid
-- groups from get_my_admin_group_ids()
-- UNION groups where I hold an active position_assignment (term_end IS NULL)
--   whose positions.system_role_id → system_position_roles has the flag
--   matching p_module ('rush'|'treasurer'|'house_manager')
```
Later phases' write policies call it with their module name.
*Accept:* SQL role-play — persona holding a rush-chair position (non-admin role) is
returned for `'rush'`, not `'treasurer'`.

**9.2 App-layer surface.**
Extend `lib/utils/permissions.ts` (unit-tested — extend, don't reimplement) +
`getGroupContext`/`useOrg` to expose `moduleRoles: { rush, treasurer, houseManager }`
resolved from active position assignments; a `canManage(module)` helper =
`access_level === 'full' || moduleRoles[module]`. UI in later phases gates on it.
*Accept:* unit tests for flag resolution; rush-chair persona sees (future) manage UI
without full admin — verified concretely in Phase 10.

---

### Phase 10 — Recruitment ("rush": prospects, events, feedback, bid votes, conversion)

Adapts SPEC Part 14 to v3. Group-generic; sidebar gated by the `recruitment`
feature flag (pattern: Members/Subgroups gating in
`components/layout/app-sidebar.tsx`), display name via group terminology
("Rush" for Sigma Nu, "Recruitment" for NPC, "Intake" for NPHC).

**NAMING DECISION (user-approved 2026-07-18): tradition-neutral identifiers.**
Tables are `prospects`, `prospect_feedback`, `events`,
`event_prospect_attendance`; the pipeline column is `status` (not bid_status);
the feature flag is `recruitment`; route is `/recruitment`. "Rush"/"bid" appear
only in per-group terminology and UI copy. Exception: the module-permission key
stays `'rush'` because it maps to the existing
`system_position_roles.is_rush_chair` column.

**DESIGN DECISION (user-approved 2026-07-18): `events` is GENERIC, not
rush-scoped.** One events table for the whole platform — recruitment is its
first consumer; the future events/calendar module and meetings reuse it.
Durable calendar facts (title/time/place) persist; everything
prospect-sensitive hangs off `prospects` and cascades away on purge.
Prospect attendance and (future) member attendance are sibling tables on the
same event — different subjects, different retention — never one polymorphic
table.

**Why prospects are NOT persons-with-a-status (challenged and settled
2026-07-18):** persons are permanent platform identities; prospects are
purgeable pipeline records (~100 PNMs/term, most never join — PII retention
liability). Persons-based prospects would also be invisible under
`persons_select` RLS (no shared membership) or would contaminate every
member-facing feature with "…except prospects" filters. Acceptance is the
promotion ritual into persons.

**Privacy stance (drives the schema):** feedback lives only in recruitment
context, is **hard-deleted on bid acceptance** and purgeable per term.
`prospect_feedback` therefore gets **NO `log_data_change()` audit trigger** —
an audit copy would defeat the purge. Prospect/pipeline tables do get audit
triggers. Consistent with PLAN.md §12.

**10.1 Migration `recruitment.sql`** (pattern: `20260706000002` RLS/audit style,
`20260707000004` poll-link):
- `events` (GENERIC): `group_id`, `term_id null`, `title`, `description`,
  `starts_at`, `ends_at null`, `location null`,
  `kind` (`'recruitment'` now; `'meeting'`/`'social'`/`'service'` when the events
  module lands), `category_id → event_categories null` (the kept table finally
  gets its consumer), `created_by`, timestamps.
- `prospects`: `group_id`, `term_id`, `full_name`, `email null`, `phone null`,
  `school_year null`, `status` (`prospect/offered/accepted/declined/withdrawn`),
  `poll_id → polls null` (mirrors `documents.poll_id`), `converted_person_id null`,
  `added_by`, timestamps; unique `(group_id, term_id, lower(email))` where not null.
- `event_prospect_attendance`: `event_id (cascade)`, `prospect_id (cascade)`,
  `checked_in_by`, `created_at`; unique `(event_id, prospect_id)`. Cascades away
  with the prospect — the purge story stays airtight.
- `prospect_feedback`: `prospect_id (cascade)`, `author_person_id`, `body`,
  `rating int null CHECK 1..5`, `created_at`. Flat, append-only; NOT the polymorphic
  comments table (purge isolation); **no audit trigger**.
- RLS: selects = group members. Prospect/event writes =
  `get_my_module_admin_group_ids('rush')`; attendance insert also open to members
  (any member checks a prospect in); feedback insert own
  (`author_person_id = get_my_person_id()`), delete own or recruitment-admin; no
  update.
- Audit triggers on prospects/events/attendance only.
*Accept:* member can add feedback + check in but not change prospect `status`;
rush-chair persona (non-admin) can; feedback delete leaves no trace in
`data_change_log`.

**10.2 DAL + validations.** `dal/recruitment.ts`: `getProspectsForTermDal`
(attendance + feedback counts), `getProspectDetailDal`, prospect CRUD,
`checkInProspectDal`, `addFeedbackDal`, `deleteFeedbackDal`,
`purgeProspectFeedbackDal`, `linkPollToProspectDal`, `setProspectStatusDal`;
`dal/events.ts` (generic): event CRUD scoped by kind. Zod in
`lib/validations/recruitment.ts`.

**10.3 Bid votes via polls engine.**
`createBidVote` (rush-manage gate): one poll per prospect — `vote_privacy: 'private'`,
supermajority default (`method_settings` threshold), `allow_abstain`, participants =
active members — via `createPollDal`, then `linkPollToProspectDal`. Batch "open votes
for all undecided" for bid night. On close (mirror document-poll close in
`actions/polls.action.ts`): calculator `passed` → prospect `status='offered'`;
failed stays `prospect` (terminal status is a human call).
*Accept:* 3-prospect bid night: secret ballots, closing marks passed ones `offered`;
individual ballots invisible to members.

**10.4 Bid acceptance → conversion + wipe + candidate class.**
`convertProspect` (rush-manage gate; prospect must be `offered`): compose Phase 7
machinery — create/match person by email, create `group_memberships` with
dialog-chosen candidate `role_type_id`/`status_id` (never hardcoded), issue claim
token + invite (pattern: `actions/members/invite-member.action.ts` post-8.5), **add
to a candidate-class subgroup** (pick-or-create in the dialog, `subgroup_type:
'new_member_class'` — the type value was renamed from pledge_class in task 8.13,
and the label comes from `getSubgroupTypeLabel(type, terminology)` — epsilon-theta
groups render "Candidate Class") so requirement targeting works day
one. Same action: `purgeProspectFeedbackDal`, prospect `status='accepted'`,
`converted_person_id`. Prospect row survives as pipeline record. Also
`purgeTermRecruitmentData` (end-of-term feedback wipe for all the term's
prospects).
*Accept:* converting creates a claimable candidate membership (claim link works in
incognito), member appears in the candidate-class subgroup, feedback rows gone;
declined prospects keep feedback until term purge.

**10.5 Recruitment UI.**
`/[parent]/[org]/[group]/recruitment`: pipeline board/table by `status` (attendance +
feedback counts, add/edit dialog); prospect detail (info, attendance, feedback
stream + add box, bid-vote status, convert button); events tab with roster-style
check-in checkboxes (pattern: attendance UI from task 2.1 in
`components/requirements/`). Manage controls gated `canManage('rush')`.
*Accept (phase exit):* full cycle in the running app — add prospects, phone check-in,
feedback, secret bid vote, convert, candidate claims account; converted member's
profile shows no rush artifacts; a rush-chair persona without full admin ran it all.

---

### Phase 11 — Budgets (group-generic structured data)

**DESIGN DECISIONS (layout pass with user, 2026-07-18):**
- **Budgets are NOT documents.** Challenged and settled: `documents` (kind
  'budget') stays for uploaded narratives/spreadsheets ONLY; the structured
  workflow (proposals, line items, computed totals, ratification) lives in
  these tables. Don't branch documents RLS on kind.
- **Multiple budgets per group per term.** Real world: each semester has at
  least an operating/officer-expenses budget AND a house bill. Uniqueness is
  `(group_id, term_id, title)` — title is load-bearing ("Operating Budget",
  "Officer Expenses", "House Bill").
- **Cross-group approval.** The approving body can be a DIFFERENT group (SNHC
  approves the house bill AND the rush/recruitment budget; exec approves
  officer expenses). New
  `approver_group_id null → groups` (null = own group). Mirrors the
  facility_issues two-group pattern: select RLS = owning OR approver group;
  approve/ratify actions gate on the APPROVER group's treasurer/admins; a
  vote-mode ratification poll is created IN the approver group (their members
  ballot). UI suggests the approver from `group_relationships`.
- **General proposal.** A budget may have no per-position proposals (SNHC
  house bill): proposals CHECK is AT MOST one of position_id/subgroup_id —
  both null = the budget's general proposal, owned by `submitted_by`.
- **`category` stays plain text** — no lookup table until a second consumer
  needs shared categories (the event_categories lesson in reverse).
- **Poll-link direction rule:** domain tables point AT polls
  (`budgets.poll_id`, `prospects.poll_id`); never add more per-feature FK
  columns onto `polls` (polls.document_id is historical, not a pattern).
- Names already tradition-neutral; the permission key `'treasurer'` maps to
  the existing `system_position_roles.is_treasurer` column.

**11.1 Migration `budgets.sql`** (pattern: `20260707000004` lifecycle+poll-link+
comment-gate; `20260706000002` RLS/audit):
- `budgets`: `group_id`, `term_id`, `title`, `status`
  (`drafting→in_review→approved→ratified`, + `archived`), `approval_mode`
  (`approver`/`vote`/`approver_then_vote`), `approver_group_id null → groups`
  (null = own group; SNHC for the house bill), `approver_position_id null`
  (null = any approver-group admin), `submitted_at/approved_at/approved_by`,
  `poll_id`, `ratified_at`, `created_by`, timestamps,
  `UNIQUE (group_id, term_id, title)`.
- `budget_proposals`: `budget_id`, `position_id null`, `subgroup_id null` (CHECK
  AT MOST one set — both null = general proposal; UNIQUE per budget on each),
  `submitted_by`, `status` (`draft`/`submitted`/`returned`), `submitted_at`,
  `notes`.
- `budget_line_items`: `proposal_id`, `description`, `amount NUMERIC(10,2) ≥ 0`,
  `category`, `notes`, `display_order`. No stored totals — computed in lib.
- Helper `get_my_position_ids()` (SECURITY DEFINER, active holders). RLS: selects
  = owning group OR approver group; budget management writes
  `get_my_module_admin_group_ids('treasurer')` on the owning group;
  approve/ratify on the approver group (own group when approver_group_id is
  null); proposal/line-item writes treasurer-or-holder, gated on lifecycle
  (`budgets.status='drafting'` / proposal `status='draft'` for holders).
- Audit triggers all three; add `'budget'` to comments CHECK +
  `can_read_comments` (read gate grants BOTH owning and approver groups).
*Accept:* RLS blocks a holder editing someone else's proposal; own draft succeeds;
treasurer persona (non-admin) can compile; an SNHC admin can see + approve a
chapter house-bill budget whose approver_group_id is SNHC, and a plain chapter
member cannot approve it.

**11.2 Pure lib + validations.** `lib/utils/budgets.ts`: `rollupBudget` (per-proposal/
per-category/grand totals), `nextBudgetStatus` state machine for all three approval
modes — unit-tested matrix (pattern: `lib/utils/voting/calculator.test.ts`). Zod in
`lib/validations/budget.ts`.

**11.3 DAL + actions.** `dal/budgets.ts` (pattern `dal/documents.ts` incl.
`linkPollToDocumentDal` wiring): get/create, proposal upsert/submit/return, line-item
CRUD, `compileBudgetDal` (→ `in_review`; amalgamation computed, no snapshot),
`approveBudgetDal`, `linkPollToBudgetDal`, `ratifyBudgetDal`.
`actions/budgets.action.ts` (validated org helpers + `personId`). `createBudgetPoll`
creates a supermajority poll IN the approver group (participants = that group's
active members — SNHC ballots on the house bill, the chapter on its own
operating budget) + links via `budgets.poll_id`; budget-linked poll close runs
`supermajority` → ratify on `passed`. Notifications:
`BUDGET_PROPOSAL_SUBMITTED` (treasurer/admins), `BUDGET_RETURNED` (holder),
`BUDGET_RATIFIED` (group).
*Accept:* full happy path drafting→in_review→approved→poll→ratified via actions;
returned proposal editable again.

**11.4 Budget UI.** `/[parent]/[org]/[group]/budget`: proposal cards with totals +
status chips; "My proposal" line-item editor for holders; manage controls
(`canManage('treasurer')`): compile, return, approve, create ratification poll;
linked-poll result; comments thread (`resource_type: 'budget'`, reuse documents
comment components). Sidebar link. Patterns: `components/requirements/`,
`components/documents/`, `components/polls/`.
*Accept (phase exit):* two holders submit; treasurer compiles + approves; linked
supermajority poll passes; budget Ratified, proposals read-only; comment round-trips.

**11.5 Reimbursements (UNPARKED — user-approved 2026-07-18).**
Real-world flow: a non-officer brother buys food/tickets for an event, submits
a reimbursement with receipts + which officer's budget it belongs to; that
officer approves; the treasurer then pays it out OR applies it as a credit
against the brother's other obligations (eventually synced to QuickBooks).

- Migration `reimbursements.sql`: `reimbursements` — `group_id`, `term_id null`,
  `submitted_by → persons`, `amount NUMERIC(10,2) > 0`, `description`,
  `occurred_on date`, `receipt_paths text[]` (new `receipts` storage bucket,
  authenticated-only, policies cloned from profile-photos but private),
  `proposal_id null → budget_proposals` (the officer's budget area — submitter
  picks the area, app resolves the responsible officer = current holder of the
  proposal's position), `line_item_id null → budget_line_items` (pinned by the
  officer at approval — enables spent-vs-budgeted per line, computed never
  stored), `status`
  (`submitted → approved → reimbursed | credited`, `rejected` at either stage),
  `approved_by/approved_at` (officer), `resolved_by/resolved_at/resolution_note`
  (treasurer), `applied_progress_entry_id null → requirement_progress_entries`
  (set when credited), `external_ref text null` (future QuickBooks txn/credit
  memo id — `persons.quickbooks_customer_id`/`vendor_id` already exist as the
  account link), timestamps. **Audit trigger YES** — financial dispute records
  are exactly what data_change_log is for (opposite call from prospect_feedback).
- RLS: insert = any group member with `submitted_by = get_my_person_id()`;
  select = own rows OR treasurer-gate OR holder of the linked proposal's
  position; approve = proposal position holder or treasurer; resolve =
  `get_my_module_admin_group_ids('treasurer')`.
- **Credit application reuses the payments engine:** "apply as credit" creates
  a `requirement_progress_entry` on a chosen payment assignment (e.g. dues),
  note links back to the reimbursement, and the existing
  `recomputeAssignmentProgress` auto-completes the obligation when covered. No
  separate ledger/balance table — an approved-but-unresolved reimbursement IS
  the outstanding credit, visible in the treasurer queue. §12 guardrail: the
  app records state; money moves in QuickBooks/the bank.
- Notifications: `REIMBURSEMENT_SUBMITTED` (to the area officer),
  `REIMBURSEMENT_TO_TREASURER` (on officer approval), `REIMBURSEMENT_RESOLVED`
  (to submitter, says reimbursed vs credited).
- UI: submit form (amount, receipts, officer-area picker) on the budget page or
  profile; officer queue on their proposal view; treasurer queue with
  pay/credit actions (credit flow picks the target payment assignment).
*Accept:* non-officer submits with receipt photo; area officer approves and pins
a line item; treasurer applies as credit → the brother's dues assignment
progress rises with a linked entry; a second request is marked reimbursed;
RLS blocks a random member from reading someone else's reimbursement.

---

### Phase 12 — Housing: v3 re-scope, points, live lottery

**DESIGN DECISIONS (layout pass with user, 2026-07-18/19):**
- **The lottery is OPTIONAL — one producer of room assignments, never the only
  path.** `room_assignments` is the canonical, method-agnostic table. Real
  world: summer boarders are assigned rooms directly by the house manager —
  paperwork collected first, room given based on the price paid, points
  irrelevant. Other organizations may never run a draft at all and decide
  rooms their own way. Direct assignment (task 14.1 UI + 12.1 write policies)
  is first-class; a term with no `housing_lotteries` row is perfectly normal.
  Nothing in the schema may assume assignments came from a draft.
- **Summer boarding flow = composition, no new tables:** paperwork gating is a
  requirements packet (task + payment requirements, same pattern as 14.2
  housing contracts); once complete, the house manager direct-assigns via
  14.1; the rate lives with the contract/payment requirement, and
  `room_assignments.notes` can carry the price tier.
- **All four lottery tables challenged and kept (2026-07-19), zero merges:**
  adjustments ledger kept as the *accountable* escape hatch (formula can't see
  house tradition; first lottery has no history; required reason + audit
  trigger beats invisible fudging) and NOT merged into
  requirement_progress_entries (different semantics); lotteries not polls
  (sequential public ordered picks ≠ simultaneous secret equal ballots) and
  not events (process, not calendar entry); entrants materialized because the
  activation-time snapshot/order freeze IS the feature; picks not merged into
  room_assignments (immutable draft history vs mutable roster — one table
  can't be append-only and editable; opposite RLS write rules). Names are
  already tradition-neutral; "Room Draw" etc. is a terminology label if a
  tenant wants it.

**12.1 Migration `housing_v3.sql` — re-scope facilities/rooms/room_assignments.**
Standalone prereq (Phases 13–14 also depend on it). `rooms` holds real Airtable
data — additive changes + policy swap only; snapshot row counts before/after.
- `ALTER TABLE facilities ADD COLUMN managed_by_group_id → groups`; backfill to the
  org's `housing_corp` group. Keep legacy columns for now.
- Drop the three old select policies; recreate: selects org-scoped via
  `get_my_organization_ids()` — **the rebuilt version from 8.9** (the original
  still reads the dropped `org_memberships` table) — so chapter AND SNHC see house
  + occupancy; writes
  (`facilities_update`, `rooms_*`, `room_assignments_*`) gated on
  `managed_by_group_id IN (get_my_module_admin_group_ids('house_manager'))` (join
  through `facility_id`). Room self-picks flow through the lottery trigger (12.3).
- Audit triggers on rooms + room_assignments.
*Accept:* chapter member reads rooms, cannot insert `room_assignments`; SNHC admin
and house-manager persona can; `rooms` row count unchanged.

**12.2 Points: adjustments ledger + pure calculator.**
Only manual adjustments materialized; activity points computed on read.
- `housing_point_adjustments`: `group_id`, `person_id`, `term_id null`,
  `amount NUMERIC` (signed), `reason TEXT NOT NULL`, `logged_by`, `created_at`.
  Select group members / writes house-manager gate / audit trigger.
  (Pattern: `20260707000001_progress_entries.sql`.)
- `lib/utils/housing/points.ts` (pure, unit-tested): `computePoints(inputs, config)`
  → `{ total, breakdown }`; weights for quota hours, attendance, completions,
  seniority-per-year; lookback terms. Defaults in `lib/constants/`; per-lottery
  override in `housing_lotteries.points_config`.
- `dal/housing.ts`: `getPointsInputsDal` (approved progress entries, attendance,
  completions, `started_at` seniority, adjustments), adjustment CRUD. Actions:
  `addPointAdjustment`, `getStandings`.
*Accept:* unit tests cover weight combos + negative adjustments; standings sorted
with breakdown for dev roster.

**12.3 Migration `housing_lottery.sql` — draft tables + DB-enforced turns.**
(Pattern: `20260707000003_voting.sql`.)
- `housing_lotteries`: `group_id`, `facility_id`, `term_id`, `status`
  (`draft/published/active/completed/cancelled`), `opens_at/closes_at`,
  `points_config jsonb` (incl. `pick_window_hours null` turn timer), `created_by`,
  `UNIQUE (group_id, facility_id, term_id)`.
- `housing_lottery_entrants`: `lottery_id`, `person_id`, `points_snapshot`,
  `points_breakdown jsonb` (frozen at activation), `draft_order`,
  `turn_started_at`, `status` (`eligible/skipped/picked/withdrawn`); unique person
  and order.
- `housing_lottery_picks`: `lottery_id`, `entrant_id`, `room_id`, `pick_number`,
  `picked_at`; unique entrant and pick_number. No UPDATE/DELETE (immutable).
- `current_lottery_turn(lottery_id)` SECURITY DEFINER: first unpicked by order,
  lazily treating expired `turn_started_at + pick_window_hours` as skipped (no cron).
  Picks INSERT policy: lottery `active` AND own entrant row AND (current turn OR turn
  already passed — skipped pick any time after) — OR house-manager gate (on-behalf).
- BEFORE INSERT trigger: capacity check (`COALESCE(ideal_capacity, capacity)` —
  verify against real data), assigns `pick_number`. AFTER INSERT SECURITY DEFINER
  trigger: entrant → `picked`, stamps next `turn_started_at`, inserts
  `room_assignments`. Single write path.
- Entrants/lottery RLS: select group members; writes house-manager gate. Audit
  triggers.
*Accept:* seeded 3-entrant lottery: out-of-turn pick rejected by RLS; in-turn creates
`room_assignments`; second pick violates unique.

**12.4 Lottery DAL/actions + officer UI.**
`dal/housing.ts`: `createLotteryDal`, `setEntrantsDal`, `activateLotteryDal`
(snapshot standings + order in one pass), `skipEntrantDal`, `completeLotteryDal`,
`getLotteryBoardDal` (one payload: lottery + entrants + picks + remaining rooms).
Officer UI `/[group]/housing/lottery` (gate `canManage('houseManager')`): create
(facility, term, window, weights, timer), standings preview with breakdown + inline
adjustments, publish, activate, skip / pick-on-behalf, complete.
*Accept:* create→preview→publish→activate on real rooms data; order stable.

**12.5 Member draft-day UI + notifications.**
**Polling, not Realtime**: `getLotteryBoard` polled every 3–5 s via
`useLotteryBoard(lotteryId)` hook (pause on `document.hidden`; hook isolates fetch so
Realtime can swap in later). Board: order with picked/current/upcoming, room grid
(number, sqft, beds, capacity), timer countdown, "you're up" banner, pick confirm →
`makePick` (RLS is the enforcement; action translates failures). Notifications
`LOTTERY_YOUR_TURN` (post-pick + on activate), `LOTTERY_COMPLETED`.
*Accept (phase exit):* two browsers, consecutive users: A picks, B updates within one
interval; B cannot take a full room; results view shows final assignments.

---

### Phase 13 — Issues (generalized service requests + cross-group escalation)

Depends only on 12.1 (can leapfrog 12.2–12.5 if priorities shift).

**DESIGN DECISION (layout pass with user, 2026-07-19): the table is `issues`,
not `facility_issues`.** Same playbook as events/subgroups: one generic table,
`kind` carries the variation (`maintenance` is just the first kind), links
that only apply to some kinds are nullable (`facility_id`, `room_id`).
Members can raise maintenance problems, safety concerns, equipment/tech
problems, or general operational issues through one pipeline: reported by a
member, assigned to a person, optionally escalated to another group.

**DECISION (2026-07-20): issues do NOT merge with requirements ("tasks"), and
`issues` is NOT renamed.** Challenged and settled. Requirements are
obligations pushed DOWN onto members (audience-expanded, term-scoped,
completion feeds national reporting/CSV export); issues travel UP (a member
reports a problem, it arrives unassigned, gets triaged to one owner, floats
free of terms, carries priority/kind/photos/room + cross-group escalation).
Opposite direction, opposite lifecycle, and merging would force an escalation
branch into requirements' most sensitive RLS. The `issues` name is already
correct — chores are NOT a kind of issue (see the chores note in §11), so
there is nothing broader to rename it to.
- **Sanctioned integration seam (build later, not a merge):** "issue → spawn
  requirement" — an officer turns an issue into a real task requirement
  targeted at a subgroup (due date, verification), linked back to the issue,
  which auto-resolves on completion. Exactly the shipped comment→requirement
  pattern; works BECAUSE the tables stay separate. A future "my work"
  dashboard section can UNION assigned issues + pending requirements for
  display only. (One instance of the source→requirement pattern — see the
  meeting/committee action-items note in §11 for the full set and the
  "requirements engine as universal task substrate" framing.)
- **Cleanup owed:** the legacy `tasks: true` feature flag in `OrgFeatures`
  (and the dev groups' data) is dead and invites exactly this confusion —
  delete it in the next cleanup pass.

**13.1 Migration `issues.sql`** (generalizes SPEC Part 11 house_issues):
- `issues`: `group_id` (reporting group),
  `kind` (`maintenance/safety/equipment/operations/other` — CHECK with `other`
  catch-all, house style like documents.kind), `facility_id null`,
  `room_id null` (facility/room only meaningful for facility-ish kinds),
  `location_note`, `title`, `description`, `photo_paths text[]`, `priority`
  (`low/medium/high/emergency`), `status`
  (`open/acknowledged/in_progress/resolved/wont_fix`),
  `reported_by → persons` (who submitted), `assigned_to → persons null`
  (who owns it), `escalated_to_group_id null` + `escalated_at/escalated_by`,
  `resolution_note`, `resolved_at`, timestamps.
- RLS: select = reporting OR escalated group; insert = reporting-group member with
  `reported_by = get_my_person_id()`; update = group admins of either group OR
  `get_my_module_admin_group_ids('house_manager')` (house managers triage
  without full admin; non-facility kinds triaged by admins); delete =
  reporting-group admins. Audit trigger.
- Storage bucket `issue-photos` (clone `20260708000003_profile_photos_storage.sql`
  policies; authenticated-only reads).
- Comments: add `'issue'` to CHECK + gate case granting both groups.
*Accept:* SNHC admin sees an escalated maintenance issue and can comment;
non-escalated invisible; an `operations` issue with no facility/room round-trips.

**13.2 DAL + actions + notifications.** `dal/issues.ts`: lists (ours +
escalated-to-us, filter by kind), detail, create, status update (Zod requires
`resolution_note` for resolved/wont_fix), assign, `escalateIssueDal` via
`getOverseeingGroupDal` (`group_relationships` child = groupId, active, slug
`'oversees'`) — first behavioral use of the oversight edge. Actions:
`reportIssue` (client Storage upload like profile photos), `updateIssueStatus`,
`assignIssue`, `escalateIssue`. Notifications: `ISSUE_REPORTED` (managers;
immediate for emergency), `ISSUE_STATUS_CHANGED` (reporter), `ISSUE_ASSIGNED`
(assignee), `ISSUE_ESCALATED` (escalated group's managers).
*Accept:* report→acknowledge→assign→escalate→resolve round trip with correct
notifications, including the assignee's.

**13.3 UI.** `/[parent]/[org]/[group]/issues`: member view (my issues + report
form: kind picker; facility/room picker appears for facility kinds; photos,
priority) and manage queue (admins + `canManage('houseManager')`: filters by
kind/status/priority, assign, transitions, escalate). Same page in SNHC context
shows their escalated queue — group-generic, no `group_type` branching.
Comments on detail. Sidebar link.
*Accept (phase exit):* phone-viewport maintenance report with photo; house
manager acknowledges, assigns + escalates; SNHC resolves with note; reporter's
bell link navigates correctly; a non-facility issue flows through the same
queue without facility fields.

---

### Phase 14 — Housing extras: room management + housing contracts + signing

**14.1 Room assignment management (direct assignment — first-class, NOT just
post-lottery).**
Depends only on 12.1 (write policies) — can ship before or without the lottery
tasks. This is the primary path for summer boarders (assign by price once
paperwork is in) and for any organization that decides rooms without a draft.
SNHC/house-manager UI on `/[group]/housing`: occupancy view per facility/term
(rooms × assignments), actions — assign a vacancy directly, end an assignment
(`ends_on`), swap two residents (one action, both rows). DAL on existing
`room_assignments` (writes already gated by 12.1). Audit trail comes free from
12.1's trigger.
*Accept:* house manager direct-assigns a summer boarder to a room with a note;
swap two residents; occupancy view and both member profiles reflect it;
a mid-term move-out frees the room in the next lottery's room grid.

**14.2 Migration `document_signing.sql` — signing schema.**
Adapted from the business-data-platform's `document_packages` / `document_signatures`
schema, simplified for chapter-level use (no PKI/certificates, no external e-sign
providers). Supports multi-signer sequential or parallel workflows on any document.
- `document_packages`: `id`, `document_id → documents`, `group_id → groups`,
  `signing_status` (`draft/sealed/pending_signatures/fully_signed/declined/expired/
  canceled`), `signing_order` (`parallel/sequential`), `signing_deadline date null`,
  `sealed_at/sealed_by` (frozen for signing), `completed_at`, `version int DEFAULT 1`,
  `superseded_by uuid null → document_packages`, `created_by → persons`, timestamps.
  UNIQUE `(document_id, version)`.
- `document_signatures`: `id`, `package_id → document_packages ON DELETE CASCADE`,
  `signer_person_id → persons`, `signer_email`, `signer_name`, `signer_role text null`
  (e.g. 'resident', 'house_manager'), `sign_order int` (for sequential),
  `status` (`requested/viewed/signed/declined/expired/revoked`),
  `document_hash_at_request text` (SHA-256 of the sealed document),
  `document_hash_at_signing text null` (SHA-256 at sign time — tamper detection),
  `consent_text text` (the "I agree to..." statement shown at signing),
  `ip_address inet null`, `user_agent text null`,
  `signed_at timestamptz null`, `viewed_at timestamptz null`, timestamps.
  UNIQUE `(package_id, signer_person_id)`.
- Immutability triggers (pattern: business-data-platform):
  - `prevent_package_reparenting()` — cannot change `document_id` after creation.
  - `guard_signature_columns()` — signers cannot modify `document_hash_*`,
    `ip_address`, `user_agent` after signing; only service_role or admin can.
  - `lock_signed_document()` — BEFORE UPDATE on `documents`: reject body/file
    changes if any linked `document_packages` has `signing_status` in
    (`sealed`, `pending_signatures`, `fully_signed`).
- RLS: selects = group members; package create/seal = house-manager gate
  (`get_my_module_admin_group_ids('house_manager')`); signature status updates
  (viewed/signed/declined) = own row only
  (`signer_person_id = get_my_person_id()` AND package `pending_signatures`).
  Audit triggers on both tables.
*Accept:* member cannot seal a package; signer can sign own row; signed document
body cannot be edited; hash mismatch detectable; RLS suite extended.

**14.3 Signing DAL + actions + notifications.**
`dal/document-signing.ts`: `createPackageDal`, `sealPackageDal` (compute SHA-256 of
document body/file, stamp `sealed_at`, set `document_hash_at_request` on all
signature rows, transition `draft→sealed→pending_signatures`),
`viewSignatureDal` (status→viewed, stamp `viewed_at`),
`signDal` (status→signed, stamp `signed_at`, capture IP/user-agent/consent text,
compute `document_hash_at_signing`, verify matches `_at_request` — reject on
mismatch; if all signatures signed → package `fully_signed` + `completed_at`),
`declineSignatureDal` (status→declined, package→declined),
`getPackageStatusDal` (one payload: package + all signature rows + document title).
Actions: `createSigningPackage`, `sealForSigning`, `recordSignatureView`,
`signDocument`, `declineDocument`. Zod validations.
Notifications: `SIGNATURE_REQUESTED` (each signer, sequential = only current;
parallel = all at seal), `DOCUMENT_SIGNED` (package creator when each signer
completes), `DOCUMENT_FULLY_SIGNED` (all signers + creator),
`SIGNATURE_DECLINED` (creator).
*Accept:* seal→view→sign round trip; IP + user agent captured; hash verified;
sequential signing sends notification only to current signer; decline notifies
creator.

**14.4 Housing contracts (composition using signing).**
"Create housing contract packet" guided action for a facility/term: uploads the
license agreement as a `documents` row, creates a `document_packages` with
`signing_order: 'parallel'`, adds `document_signatures` rows for each current
resident (resolved from `room_assignments` for the term) with
`signer_role: 'resident'` + a manager counter-signature row. Also creates a
`payment` requirement for room & board targeted at the house-residents subgroup
(tracking only, per §12 guardrail). A contracts panel shows per-resident
signing + payment status.
*Accept:* packet creation targets exactly the current residents; each resident
sees a "Sign housing agreement" action; house manager counter-signs; statuses
roll up on the panel; a resident sees the payment obligation on their
requirements page.

**14.5 Signing UI.**
Signing happens inline on the document detail page (`/[group]/documents/[id]`):
- Signer view: document content (read-only when sealed), consent statement,
  "I agree — Sign" button (confirmation dialog with consent text, captures
  IP/user-agent on submit). Status badge (requested/viewed/signed).
- Manager view: seal button, signing progress (who signed, who hasn't, timestamps),
  resend notification, cancel package.
- Signature audit trail: expandable log showing each signer's name, role, status,
  signed_at, IP (visible to admins only).
Patterns: document detail components in `components/documents/`.
*Accept (phase exit):* full cycle — upload contract, seal, residents sign from their
document view, manager counter-signs, fully_signed status; audit trail shows
all timestamps and IPs; resident who declines triggers notification to creator.

---

### Phase 15 — Term rollover wizard

A guided, **stateless** checklist page (state computed from data, nothing stored) for
group admins at `/[group]/admin` (new tab): the end-of-term transition in order —
1. Officer elections held (links to polls; manual check-off is fine for v1).
2. Position turnover — the one new mutation: bulk action ending current
   `position_assignments` (`term_end`) and creating next-term holders (pattern:
   `components/admin/admin-panel.tsx`).
3. Create + activate next term (exists — task 0.7 flow).
4. Clone requirements from previous term (exists — `cloneRequirementsFromTerm`, 1.5).
5. Archive recruitment: term purge of feedback (Phase 10's
   `purgeTermRecruitmentData`).
6. Open next budget cycle (create the new term's `budgets` row, Phase 11).
Each step shows computed done/not-done and deep-links to the feature.
*Accept:* running the wizard end-to-end in dev transitions Fall→Spring: new term
active, officers turned over, requirements cloned, rush feedback purged, new budget
in `drafting`.

---

### Phase 16 — Platform settings & multi-tenant control panel (user-approved 2026-07-22)

Turns `/platform-admin` from a read-only directory into the operator's control panel,
and introduces a **three-tier settings hierarchy** that resolves top-down:

```
effective = group override ?? national override ?? platform default
```

with a per-key `locked` marker at whichever tier sets it — a higher tier can *force* a
value (e.g. national forces "candidate", chapter can't override) while leaving other
keys freely overridable. Same mental model as status-overrides-role in
`lib/utils/permissions.ts` ("can only restrict").

**Tiers & storage (no data redesign beyond one approved table):**
- **Platform** → NEW single-row `platform_settings` table (the one approved new table).
- **National** → reuse `parent_organizations.settings` jsonb.
- **Group** → reuse `groups.settings` / `groups.features` (already wired).

**Locked-in decisions (2026-07-22):**
- Platform defaults live in a **single-row `platform_settings` table** (editable in-app,
  no redeploy). Approved despite the no-new-tables rule.
- **Integration secrets live in env vars only, never the DB.** The integrations UI shows
  configured/not + non-secret config (bucket, region, sender) — never a secret value.
- **Billing is groundwork only** — a `plan_defaults` jsonb placeholder; no billing tables,
  no payment surface until the user reopens it (§12 liability guardrail: no payment
  processing).

**Review tightenings (2026-07-26, binding — from the phase 11–15 review findings; each
maps to a CLAUDE.md "Recurring review findings" class that shipped broken at least twice):**
1. **16.4 provisioning must not be a loose multi-step composition.** Decide the atomicity
   strategy BEFORE coding: either one SECURITY DEFINER RPC that provisions
   national → org → group → role_types/statuses/positions/term → claim token in a single
   transaction, or explicitly idempotent step-wise creation where every step is safely
   re-runnable and a retry resumes (the budgets/issues/contracts reviews all caught
   orphaned partial state from this exact shape).
2. **Add a SQL-level `is_platform_admin()` helper (SECURITY DEFINER, search_path pinned)
   and use it in RLS policies wherever feasible.** Platform admins are not members of the
   tenants they provision, so 16.4 will need service-role writes — scope those to the
   provisioning action only, always behind the app-side platform-admin assertion. Do not
   let "service role + app gate" become the default posture for the whole phase.
3. **The 16.3 "cannot remove the last platform admin" guard is a BEFORE DELETE trigger on
   `platform_admins`, not an app-layer check.** App-only guards on destructive paths are
   recurring class #5.
4. **`locked` (16.5) is enforced server-side:** the group-settings write action must
   REJECT an override of a key locked at a higher tier (re-resolve and compare at write
   time). The "inherited-and-locked" UI affordance is presentation, not the boundary —
   hidden buttons prove nothing (DEV.md).
5. **Every jsonb settings write surface gets a Zod schema** (`default_features`,
   `default_terminology`, `default_governance`, `plan_defaults`,
   `parent_organizations.settings`, `groups.settings`): three tiers of free-form jsonb
   flow into `getGroupContext` on every page load — validate at the edges. Also note:
   `platform_settings` has no `group_id`, so its audit rows land group-unattributed in
   `data_change_log` — acceptable, but say so in the migration header.
6. **Tenant isolation (16.4 accept) requires extending `test/rls/isolation.test.ts` with a
   second-tenant fixture** (new national + chapter + a persona in it) and cross-tenant
   probes both directions. The suite is single-tenant today and structurally cannot verify
   the isolation claim; extending it is part of 16.4, not a follow-up.
7. **16.4 onboarding should capture the university affiliation** — `universities` /
   `organizations.university_id` already exist (14.4 prep) and university linkage is core
   to the go-to-market model (site-license per school). Add the university picker/create
   to the chapter-onboarding wizard.

**16.1 Migration `platform_settings.sql`.**
Single-row table (enforce one row via a `id boolean PRIMARY KEY DEFAULT true CHECK (id)`
singleton, pattern-checked): `product_name`, `logo_url null`, `support_email null`,
`primary_domain null`, `default_features jsonb` (default-on module set for new groups),
`default_terminology jsonb`, `default_governance jsonb` (default bid threshold, quorum),
`plan_defaults jsonb null` (billing groundwork), `updated_by`, `updated_at`. Seed the row.
RLS: select = `authenticated` (defaults are non-secret and flow down); write =
`is_platform_admin()`. Audit trigger.
*Accept:* a second insert fails (one-row guard); platform admin updates it; a non-admin
cannot write; any authenticated user can read.

**16.2 Inheritance resolver (pure lib, unit-tested).**
`lib/utils/settings.ts`: a settings-key registry (each key's owning-default tier +
whether lockable) and `resolveSetting(key, { platform, national, group })` +
`resolveSettings(keys, tiers)` honoring higher-tier `locked`. `dal/platform-settings.ts`:
`getPlatformSettingsDal` (React `cache()`) and `resolveGroupSettingsDal(supabase, groupId)`
(loads group + parent org + platform row → effective settings). Wire into `getGroupContext`
so pages/`useOrg()` read effective settings. Pattern: `lib/utils/permissions.ts` — extend
the mental model, don't reimplement.
*Accept:* unit matrix — group override wins; national beats platform; national `locked`
beats a group override; a missing key falls through to the platform default.

**16.3 Platform-admin management (fills today's SQL-only gap).**
Actions on the existing `platform_admins` table (invite by email → row matched to the auth
user on first login, mirroring the claim pattern; revoke = delete). Guards: cannot remove
the last admin, cannot remove self while sole admin. Add `platform_admins` write RLS
(`is_platform_admin()`) if absent. UI: `/platform-admin/admins` gains invite + revoke.
*Accept:* an admin invites a second admin (appears in list); cannot revoke the last
remaining admin; a revoked admin loses platform access.

**16.4 Tenant onboarding (create national → chapter → provision → invite).**
`is_platform_admin()`-gated actions: `createNationalOrg` (parent_organizations row +
branding) and `createChapter` (organizations row under a parent + provision its primary
`group` with starter role_types/statuses/positions/term, then invite the first admin via
a claim token). Reuse organizations/groups/group_memberships + the seed machinery — **no
new tables**. UI: national-orgs create form; chapters onboarding wizard (national →
chapter details → first-admin email → provision + send invite).
*Accept:* onboard a new national + chapter end-to-end in dev; the first admin claims the
invite and lands on the new group's dashboard; the 8.8 persona suite confirms the new
tenant is isolated from existing ones.

**16.5 National settings surface.**
Edit surface for `parent_organizations.settings`: terminology defaults, governance policy
(bid threshold, quorum), default feature set for chapters, branding (existing color/logo
columns), and per-key lock toggles. Reuse `national_org_templates` (already exists) for
default requirement/position packs. UI: `/platform-admin/national-orgs/[id]` gains a
Settings tab; the group `/admin` tab gains "inherited from [national] / overridden here"
affordances reading 16.2's resolved settings.
*Accept:* a locked terminology default at the national tier shows in group `/admin` as
inherited-and-locked (not editable); an unlocked default is overridable per group.

**16.6 Integrations status page.**
`/platform-admin/integrations`: read-only status for Resend (email), S3 (storage), Sentry
(errors), QuickBooks — each derived from presence of the relevant env vars via a server
action returning booleans + non-secret config (bucket/region/sender) + a "set X env var"
hint when missing. No secret ever enters the client or DB.
*Accept:* with S3 env set and QuickBooks unset, the page shows S3 ✓ (bucket+region) and
QuickBooks ✗ with the env hint; no secret value appears in any response.

**16.7 Product/branding settings + billing groundwork.**
`/platform-admin/settings`: edit `platform_settings` product identity (name, logo, support
email), the default feature catalog + default-on set, and default terminology/governance
that flow down. Billing = a read-only placeholder panel over `plan_defaults` (no charging,
no plan tables) — explicitly groundwork.
*Accept:* changing the default-on feature set changes what new groups receive at creation
(16.4); the billing panel renders as groundwork with no payment surface.

---

### Adopted defaults (flag in PRs; user may veto)

- 8.4 digest email: `COALESCE(personal_email, school_email)`.
- 8.8 RLS suite runs against dev DB via `npm run test:rls`, excluded from
  `npm run check`.
- 9: module flags limited to the three existing `system_position_roles` booleans; no
  new permission tables. Existing features stay admin-gated.
- 10: rush feedback visible to all group members; append-only. Bid votes default
  supermajority secret ballot. Prospect row survives conversion; only feedback
  purged; term purge is manual, not cron.
- 11: `approver_position_id NULL` = any group admin; `approval_mode` default
  `'approver'`. Proposals support `subgroup_id` in schema; positions-only UI in v1.
- 12.1: org-wide select scope for housing (skip `can_view_housing` jsonb in RLS);
  keep legacy `facilities.managed_by_org_id` for now.
- 14.2–14.5: platform-native signing (simplified from business-data-platform — no PKI,
  no external providers); identity = session auth + IP/user-agent capture; no photo-ID
  verification in v1. Housing contracts compose signing + requirements (payment tracking
  only, per §12 guardrail).
- 16: platform defaults in a single-row `platform_settings` table (the one approved new
  table); integration secrets in env vars only (UI shows status + non-secret config, never
  the secret); billing deferred to a `plan_defaults` jsonb placeholder — no billing tables,
  no payment surface. Settings resolve group override ?? national ?? platform default, with
  a higher tier's `locked` value winning.

### Execution protocol & verification

- First implementation step: append Phases 8–15 to `docs/PLAN.md` (user approval of
  this plan authorizes the scope edit); continue ledger discipline — one task per
  commit, `npm run check` green, schema tasks: `supabase db push` →
  `npm run types:db` → regenerate `schema-reference.sql`.
- Every accept criterion exercised in the running app per `docs/DEV.md` (test
  personas; **never email real roster addresses from dev** — rush invite testing on
  test/owner inboxes only; RLS verified as the restricted user, plus the 8.8 suite).
- Phase-exit E2E checks: 10.5, 11.4, 12.5, 13.3, 14.5 accepts, 15 wizard run, 16.4
  onboarding round-trip (new tenant isolated + first-admin claim).

### Critical files

- `actions/utils/action-helpers.ts`, `actions/utils/action-core.ts` — 8.1 refactor
- `supabase/migrations/20260708000001_auth_user_id_decoupling.sql` — RLS helper
  patterns (9.1 models on it)
- `supabase/migrations/20260707000004_documents_comments.sql` — lifecycle +
  poll-link + comment-gate pattern (budgets, issues)
- `dal/polls.ts`, `actions/polls.action.ts` — poll wiring reused for bid votes and
  budget ratification
- `actions/members/invite-member.action.ts` + claim flow — conversion machinery (10.4)
- `lib/utils/permissions.ts` — extended, not reimplemented, in 9.2
- `supabase/migrations/20260404000006_architecture_v2.sql` — pre-v3 housing RLS that
  12.1 replaces
- `dal/documents.ts`, `dal/requirements.ts`, `dal/group-context.ts` — DAL patterns
- Business-data-platform signing schema reference:
  `C:\Users\pires\Projects\Git Clones\business-data-platform\supabase\migrations\00050_documents_extensions.sql`
  (lines 223–411: `document_packages`, `document_signatures`, immutability triggers)
  and `src\dal\documents\document-signatures.ts` (DAL pattern for 14.3)

### Phase 17 — Cleanup & testing (user-directed 2026-12-10; pilot 4.3 on hold)

Goal: pay down the drift from CLAUDE.md that accumulated across phases 9–16
and make regressions catchable offline, BEFORE real users arrive. No new
features, no schema changes, no behaviour changes unless a task says so.

- **17.1 CI + housekeeping.** GitHub Action (`check` + build), lint triage,
  shared date helper, README. DONE.
- **17.2 Pages stop querying Supabase.** The seven page/layout files with
  inline `.from(...)` reads call DAL functions instead. Accept: no
  `supabase.from` under `app/` outside `app/api`. DONE.
- **17.3 Actions and lib stop querying Supabase.** Inline queries in
  `actions/{platform-admin,auth/claim-record,document-signing,
  housing-contracts,issues}.action.ts` move to the DAL;
  `lib/notifications/triggers.ts` and `lib/templates/contract.ts` (DB access
  living under `lib/`) move to `dal/`. Accept: `.from(` appears only in
  `dal/`, `app/api`, and the action core. DONE.
- **17.4 Best-effort notifications log instead of swallowing.** The 19
  `try {} catch {}` blocks around notification sends become one
  `bestEffort()` helper that logs the failure (recurring finding #3 was
  hidden by exactly these catches); notification inserts check `error`. DONE.
- **17.5 Revalidation paths.** 57 `revalidatePaths` entries name
  `/budget`, `/members`, … — paths that do not exist (real routes are
  `/[parent]/[org]/[group]/…`). It works today only because every page is
  dynamic. Resolve group-relative paths in the action core. DONE.
- **17.6 Offline action/DAL tests.** A fake `DbClient` harness so the action
  engine (auth, validation, null→error, error mapping) and the
  highest-risk DAL compare-and-set paths (reimbursements, budgets, signing)
  are unit-tested without a database. DONE.
- **17.7 Synthetic test personas.** Re-scoped 2026-12-12: dev and prod are
  one database (user decision), so the real roster STAYS. Seed idempotent
  `@test.com` personas in their own test organization so RLS/e2e runs never
  touch real people. DONE (2026-12-15).
- **17.8 Split the largest client components** (`events-panel`,
  `budget-detail`, `issue-list`, `reimbursement-list`; 700–1,000 lines each).
  Do AFTER 17.6/17.7 — these need in-browser verification. DONE (2026-12-16).
- **17.9 Auth-check consolidation.** DONE (2026-12-18).
  `isPlatformAdmin` vs `assertPlatformAdmin` are two implementations;
  `getCurrentOrgId` rejects only expelled members while `get_my_group_ids()`
  also requires active status.

### Phase 18 — Group oversight (APPROVED IN PRINCIPLE by the user 2026-12-10)

**Status (2026-12-18).** 18.1–18.6 are built and live (18.6 without the
structural locks — see the Progress ledger). 18.7 is built and its migration
is live; its success path is not yet exercised.

**User decisions (2026-12-10):**
1. Approved in principle; build what does not need a database.
2. Lockable by the overseer: the national and school designations, the
   advisory relationships themselves, and the existing terminology and
   voting-threshold settings.
3. The oversight view goes to the overseeing group's admins AND its current
   officers; each relationship can be narrowed to admins only (revised by
   the user 2026-12-18 — originally admins only). Never every member.
4. The Alumni Chapter (`supports`) DOES get the alumni contact list — new
   flag `can_view_alumni`: alumni-status members only.
5. Requirement progress (`can_view_requirements`) is off by default and
   switched on per relationship by the overseeing group's admins.

**Rules the SQL encodes (keep `lib/utils/oversight.ts` in step):**
- effective permission = the relationship TYPE allows it AND (opt-in key ?
  the relationship switched it on : the relationship has not switched it
  off). An override can never exceed the type.
- A relationship is active only once both sides agreed: a one-sided insert
  is forced to `pending`; only the side that did not propose can accept.
  Only the parent side can end an active `oversees`/`governs` link or change
  its settings. Parent, child and type are frozen.
- Read-only: only SELECT policies were added, each as a separate
  `<table>_oversight_select` policy. `person_sensitive_details` is not
  widened. `persons` rows (name, emails, phone) are visible for people on a
  visible roster — RLS cannot hide individual columns.
- Not covered yet: storage objects (viewing the signed contract FILE),
  budgets/reimbursements/events for overseers, rooms for an overseer in a
  DIFFERENT organization (same-organization overseers already see rooms).

**Why.** The app has two purposes, not one: (1) the chapter runs its own
semester; (2) the alumni bodies get transparency into membership and housing
without asking. Purpose 2 is not built. The schema anticipated it —
`org_relationship_types` carries per-type visibility flags
(`can_view_members/leadership/financials/events/documents/housing/roster_count`)
for `oversees / governs / advises / supports` — but no policy or app code
reads the flags. Today a person sees only groups they are a member of; the
relationship is used only by budgets (`approver_group_id`) and issue
escalation.

**The user's model (2026-12-10), which this phase must fit:**
- The chapter is the primary group of every organization. Members carry
  statuses (active, alumni, …).
- The chapter has relationships outward: a national fraternity
  (`parent_organizations`), a school (`universities`; some fraternities span
  several schools — one `university_id` per organization today), and advisory
  groups, each with a DIFFERENT relationship.
- The pilot chapter's three advisory groups:
  | Group | What it does | Relationship |
  |---|---|---|
  | SNHC, Inc. (formal state entity) | Manages the house, long-term financial planning, formal minutes, approves budgets | `oversees` — may also LOCK chapter settings |
  | Alumni Chapter (informal) | Plans alumni events | `supports` |
  | Alumni Advisory Group (dormant) | Guidance to chapter officers | `advises`, relationship row kept `pending` until revived |
- Whoever sets up a chapter designates its national, its school and its
  advisory group; the overseeing group controls those designations long-term
  by locking them (user: "they can lock certain settings").
- Housing contracts: which group issues them is the ORGANIZATION's choice
  (pilot: the chapter's house manager). Already works — the creating group
  owns the packet.

**Security finding to fix first (exists today, becomes serious once a
relationship grants access).** `group_relationships` insert/update/delete
policies admit ANY member of either group, with no WITH CHECK. A chapter
member could create an `oversees` edge to a group they belong to, or delete
the housing corp's edge. Tighten: writes only by full-access admins; an
`oversees`/`governs` edge can be created or removed only from the parent
side (or platform admin); freeze `parent_group_id`/`child_group_id`/type on
update (recurring finding #2).

**Tasks (each schema/RLS item needs explicit approval — this touches the
frozen RLS helpers, PLAN §0):**
- **18.1 Relationship write-policy hardening** (the finding above) + RLS
  tests.
- **18.2 `get_my_overseen_group_ids(p_permission text)`** — SECURITY DEFINER
  helper returning child groups reachable from my groups through an ACTIVE
  relationship whose type grants `p_permission`. Same shape as
  `get_my_module_admin_group_ids`. No policy queries `group_memberships`
  directly.
- **18.3 Read-only SELECT widening**, one flag per surface, never a write
  path: roster (`group_memberships`, `persons` display fields — NOT
  `person_sensitive_details`) ← `can_view_members`; `positions` /
  `position_assignments` ← `can_view_leadership`; contract packets,
  signature status and contract documents ← `can_view_housing`; `documents`
  ← `can_view_documents`; budgets already covered. RLS suite gains three
  personas (overseer, adviser, supporter — none a chapter member) proving
  each sees exactly its flags and none can write.
- **18.4 Oversight pages** under the overseeing group
  (`/[parent]/[org]/[group]/oversight/...`): chapter roster, current
  officers, rooms, contract status (signed / unsigned). Read-only, reusing
  existing components against the child group id. Needs an "oversight
  context" loader — `getGroupContext` requires membership.
- **18.5 Current-officers list** visible to the group's own members and to
  overseers (today officers appear only in admin settings). Officers change
  every semester; this is a named user need.
- **18.6 Overseer lock tier.** Settings resolution becomes
  platform → national → overseer → group; a lock set by the overseeing group
  wins over the chapter. Needs ONE schema addition (a jsonb `settings`
  column on `group_relationships`, values + locked, same shape as the
  national tier) and new lockable registry keys for the structural
  designations (national, school, advisory relationships). Which keys are
  lockable is a user decision.
- **18.7 Setup step** for advisory groups and relationships in the
  onboarding flow.

**Sequencing against the mid-January launch:** 18.1–18.5 before officers and
the housing corp go live; 18.6 in February; 18.7 before a second chapter.
All of it needs a dev database to apply and prove — required by ~20 Dec.

**Deferred, not in this phase:** multi-school fraternities (link table);
requirements pushed down from national/school; per-group legal name and a
"keeps formal minutes" setting for formal entities.

**Open questions:** none — all five answered above.

### Phase 19 — Time zones: chapter time + personal time (APPROVED by the user 2026-12-16)

**Why.** Brothers work over breaks from all over the country. User, 2026-12-16:
"We should have a timezone setting per chapter and each user can have a setting
for their own timezone. That way if a deadline is 7pm it's 7pm on the chapter's
time which for us is EST. If a brother has to sign a housing contract while at
home in California the deadline would be 4pm for them."

**Decisions (user, 2026-12-16):**
- Chapter zone = a group setting `general.time_zone` (IANA name) in the Phase 16
  settings registry — platform default `America/New_York`, national may set or lock
  it, a group may override. No schema change.
- Personal zone = a setting on My Profile, **blank = use the device's zone** in the
  app; server-side output (emails, reminders) uses personal ?? chapter zone. Needs
  `persons.time_zone text` (migration — confirm before pushing).
- Display = **viewer's time plus chapter time when they differ**:
  "Due 4:00 PM your time (7:00 PM Eastern)".
- Order: time zones before the officers page (user: "Time zones first").

**Rules every surface follows.**
- Officers ENTER wall-clock times in chapter time, labelled as such, even when
  travelling. A date-only deadline = 23:59:59.999 chapter time; a date-only event
  day = 00:00 chapter time.
- Stored values are absolute instants (timestamptz); the server rejects zone-less
  strings (done 2026-12-16).
- Calendar grids (day/week/month) place events in the DEVICE zone (adopted default,
  user may veto: zone-aware grid math is a large change for little gain).

**Tasks.**
- **19.1 Zone-aware pure helpers** in `lib/utils/dates.ts`: wall time in zone ↔
  instant (DST-correct via Intl), day start/end in zone, format in zone, short zone
  label, dual-zone formatter. Replace the browser-zone helpers of 2026-12-16.
  Unit tests incl. DST transitions and a non-US zone.
- **19.2 Chapter setting.** Registry key + IANA validation, admin control (General
  tab), exposed via `getGroupContext` → `useOrg()`; server code resolves it for a
  group (`DEFAULT_TIME_ZONE` stays the final fallback).
- **19.3 Personal setting.** Migration `persons.time_zone` (nullable; app-validated
  IANA), types regen, My Profile control, `useOrg()` exposes the viewer zone
  (setting ?? device).
- **19.4 Entry in chapter time.** Recruitment event form, requirement dialog, and the
  housing-contract payment due date (today converted server-side as UTC midnight —
  same bug) use the chapter zone; forms say "chapter time (Eastern)".
- **19.5 Dual display** where deadlines/times are read: my requirements, requirement
  detail + manage list, recruitment event list/card, home/dashboard deadlines,
  housing contract + payment surfaces.
- **19.6 Server output in the recipient's zone**: reminder cron and notification/
  email text use personal ?? chapter zone.

### Phase 20 — Requirements: who runs them, programs, life cycle, review (APPROVED IN PRINCIPLE by the user 2026-12-21)

Captured from a design discussion with the user on 2026-12-21. The decisions
below are the user's and are not to be relitigated. **The table/column
sketches are proposals**: each sub-phase that changes schema or RLS still
needs the §0 "stop and ask" confirmation of its migration before it is
written. Build one sub-phase per task, in order; each must leave today's
requirements working unchanged (a requirement with nobody named to run it
behaves exactly as now: admins only).

**The general form.** A program answers: *who must do what, by when, to earn
or keep what.* Examples the design must cover without special-casing any
group type:

| Program | For | Firm? | Earns |
|---|---|---|---|
| New Member Program | status Candidate | Strict | Eligible for initiation |
| Chapter obligations (dues, service, attendance) | Brothers | Flexible | Good standing |
| Move-in checklist (housing corp) | Residents | Strict | Cleared to move in |
| Officer handover | Outgoing officers | Flexible | Nothing, just tracked |

#### Decisions (user, 2026-12-21)

1. **Run by.** A requirement or a program is run by one or more positions
   and/or subgroups (committees). Anyone who currently holds one of those
   positions, or is a member of one of those subgroups, can see everyone's
   progress and act on it (approve, mark complete, record payments). Access
   follows the office/committee at turnover. Two holders of one position
   (e.g. two house managers) are equals. All committee members are equal for
   acting. Every action records who did it; a second person acting on the
   same item gets "already handled by X" (compare-and-set, recurring finding
   1) and no second notification.
2. **Editing.** Only admins and the chair can edit a requirement (title, due
   date, target, who it is for). Chair = holder(s) of a position it is run
   by, or the holder of the `head_position_id` of a subgroup it is run by (no
   head position set → admins only). **Only admins create and archive**
   requirements and programs; the chair cannot add new ones.
3. **Excuses.** An admin or the chair (not other committee members) can
   excuse a person from one item, in strict programs too, and must record a
   reason. It shows as "Excused" (distinct from Done) with who and why,
   everywhere progress is shown. (Today's "Waive" becomes this.)
4. **Who it is for.** Add status as an audience alongside all
   active/roles/positions/subgroups. Support both status and a new member
   class subgroup; default to status. Status/role audiences are kept current
   automatically (no "Update members" press needed).
5. **Programs.** A named set of requirements with defaults for who it is for
   and who runs it (a single requirement may differ), a firmness setting
   (*Flexible*: the people who run it act freely; *Strict*: nothing changes
   once started, and each candidate class keeps the version it started
   with), and an optional "what finishing earns" label. Progress is shown
   across the set ("7 of 12"). Copy from another term works per program;
   the copy is freely editable while it is a draft.
6. **Life cycle: draft → published → locked.** Requirements for a term are
   built as drafts (members see nothing), published in one deliberate step
   (members are told once), then locked. After locking, *easier* changes
   (later due date, lower target, excuse) are free; *harder* changes (add a
   requirement, raise a target, earlier due date, wider audience) are
   proposals with a reason that need approval, and affected members are
   notified with the reason and a minimum notice period.
   - Group setting **who approves**: the presiding officer, or a vote of the
     executive board.
   - Group setting **what passes** an executive board vote (majority of the
     whole board / majority of those voting / two-thirds / unanimous) and
     **what a tie means** (fails / presiding officer decides). Default: tie
     fails.
7. **Candidates.** Candidate requirements are non-negotiable and inform the
   membership vote. The app does **not** block promoting an unfinished
   candidate: it shows a readiness list (finished / excused and why /
   missing) for the head of candidate education, and warns on the status
   change ("Alex has 2 unfinished items") and lets it proceed. "If the
   brothers approve someone without complete obligations then that's their
   choice."
8. **Unfinished obligations go to a review committee.** Group settings:
   which subgroup reviews (for the pilot: the Honor Board, chaired by the
   Sentinel position; may be off) and a **grace period** in days after the
   due date before someone is referred. The committee sees member, what is
   unfinished, how overdue, any excuses; records a decision with a note: no
   action / new deadline / a follow-up obligation for that person only (a
   fine = payment, or a task, with its own due date, run by the committee) /
   change of status. The committee's decision is itself the approval for the
   follow-up (no president/exec step). A committee member on the list cannot
   see or decide their own case. The member is told they were referred and
   why. Cases are visible to the committee, admins and that member only. An
   unfinished follow-up returns to the same case, not a new one. The
   recorded decision applies a status change directly.
9. **How progress is recorded.** Four ways: an officer marks it; the member
   says it is done; the member logs entries toward a number; automatic (from
   attendance or payments). Per requirement: what an entry records (amount,
   date, note, optionally another member) and who confirms each entry
   (nobody / the people who run it / the other member named). **A claim that
   names another person must be confirmed by that person**; unconfirmed
   entries do not count; each named person counts once where the requirement
   says so (e.g. "interview 10 brothers").
10. **Attendance.** Events record which members attended: an officer marks
    it, and members can check themselves in with a code that is valid only
    during the event; the officer can override. New requirement kind
    *attendance rate*: "attend at least N% of events in [a category | all]
    this term", filled automatically. Only events that have happened count;
    a member is measured from their join date; an excused absence is removed
    from the count. For chapter meetings the presiding officer grants
    excused absences.
11. **Event categories.** A preset is created at setup (Chapter meeting,
    Executive board meeting, Committee meeting, Community service,
    Philanthropy, Social, Recruitment, Ritual, Other); presets can be
    renamed, not removed. Admins can add, rename and archive others. Per
    category: who runs it (position; for chapter meetings the pilot uses the
    presiding officer) and an "attendance is taken" switch.
12. **Permanent groups.** Every group gets an executive board (or
    equivalent, renamable, may be empty) at setup; it cannot be removed. Its
    members are the holders of positions an admin ticks, plus hand-added
    people each marked voting or non-voting; votes count voting members.
    Subgroups are never deleted and never duplicated: they are archived, and
    names are unique within a group including archived ones (creating a name
    that matches an archived subgroup offers to bring it back with its
    history).
13. **Core offices.** President, Vice President, Secretary, Treasurer, New
    Member Educator, Social Chair, Recruitment Chair, and House Manager only
    if the group has a house: cannot be deleted, can be renamed to the
    organization's title (Commander, Recorder, …). This extends the existing
    `system_position_roles` list (which lacks New Member Educator and Social
    Chair) — verify every core office is created and locked at setup.
14. **Office committees.** A per-position switch set when creating or
    editing an office, off by default: "has a committee". When on, the
    office has exactly one committee, which stays with the office through
    turnover; the holder adds members and runs it.
15. **Creating and editing requirements and programs is desktop only** for
    now. On phones the manage list is read-only for those actions (acting on
    members' progress still works on phones).

#### Explicitly parked (revisit with minutes)

Writing/approving minutes; the minute-taker setting (default Secretary; the
presiding officer can reassign for one meeting); roll call as the first
section of the minutes; the simple "draft, then approved at the next
meeting" flow (user chose this over the fuller SPEC workflow). Until then,
attendance at a meeting is marked on the event by whoever runs the category;
roll call later becomes the place that same record is filled in.

#### Sub-phases (build order)

- **20.0 — Desktop screen designs (no schema).** Sample-data mock-ups of the
  manage screen with programs, the requirement/program form, the readiness
  list and the review committee, for the user to approve before 20.1.
- **20.1 — Run by.** `requirement_managers` (requirement_id, position_id |
  subgroup_id). SECURITY DEFINER helper `get_my_managed_requirement_ids()`;
  RLS on assignments/progress entries widened to it with explicit WITH CHECK;
  actions assert admin-or-runs-it (finding 5); edit asserts admin-or-chair;
  "who did it" shown on rows; notifications to everyone who runs it via the
  service role (finding 3). Unit tests for the permission resolution.
- **20.2 — Excuses.** Rename waive → excuse, reason required, admin/chair
  only, shown everywhere. **Members can ask for an excuse** (user,
  2026-12-21): the member writes a reason, the request shows to the chair
  and admins (and on the review committee's case), who grant or decline.
- **20.3 — Programs.** `requirement_programs` (group_id, term_id, name,
  firmness, earns_label, default audience, managers); `requirements.program_id`;
  manage screen grouped by program; per-program copy; strict-program version
  pinning per class.
- **20.4 — Status audience + automatic assignment.** `audience_status_ids`;
  assignment sync on membership/status/position/subgroup change; what
  happens when someone leaves the audience mid-program (keep finished, drop
  open — proposed, confirm with the user).
- **20.5 — Draft → published → locked + change proposals.** Group settings
  for approver, vote rule and tie rule; proposals; notices.
- **20.6 — Permanent groups and core offices.** Executive board at setup,
  members by position + hand-added with voting flag; archive-not-delete and
  unique names for subgroups; core office list; office committees.
- **20.7 — Entries that name another member, confirmed by them.**
- **20.8 — Event categories + attendance + attendance-rate requirements.**
- **20.9 — Readiness list and promotion warning.**
- **20.10 — Review committee.** Settings, referral after grace period,
  cases, decisions, follow-up obligations.

#### Added while building 20.1 (not a user decision — veto if unwanted)

Someone who runs a requirement cannot do the officer's part on **their own**
assignment (approve their own hours, record their own dues, confirm
themselves): another officer or an admin does it. Admins keep the
unrestricted access they already had. Enforced in RLS/triggers and shown on
the screen ("Yours: another officer confirms it").

#### Open points (proposed defaults — confirm with the user when the sub-phase starts)

- ~~Audience change mid-program~~ — settled by the user 2026-12-21: nothing
  is dropped; unfinished items stay as they are but are void.
- ~~A program that runs past one term carries open items~~ — settled by
  the user 2026-12-21: programs and requirements belong to one term; each
  term has its own, and earlier terms are never changed.
- Finishing a program only shows "finished"; it never changes status by
  itself.
- Whether position-based executive board members are always voting.

### Phase 21 — Meetings: agenda, minutes, votes (DESIGN AGREED with the user 2026-12-22; nothing built)

Captured from a design discussion on 2026-12-21/22. The decisions are the
user's and are not to be relitigated. **Tables and names are proposals**:
each sub-phase that changes schema or RLS still needs the §0 confirmation
of its migration. One sub-phase per task, in order. Everything stays
group-generic (a housing corporation's board meeting works the same way).
This replaces the "Explicitly parked (revisit with minutes)" note of
Phase 20 and the parked "Meetings module" line; elections stay parked.

**The general form.** A meeting is an event. Its *agenda* is an ordered list
of sections made before the meeting; its *minutes* are the same sections
filled in during and after it. Roll call (the attendance of 20.8) is the
first section, not a separate record.

#### Decisions (user, 2026-12-21/22)

1. **Minutes live on the event.** Only events whose category takes
   attendance get them. Attendance is part of the minutes.
2. **Who takes minutes** is a setting per event category ("minutes taken
   by": an office; for the pilot the Recorder). The presiding officer can
   always write them and can hand the job to someone else for one meeting.
3. **Who can read them is a chapter setting, per event category**:
   everyone in the group, people with chosen statuses/roles, or only those
   who were present. "Less is more": one audience for a set of minutes.
   The note-taker always sees a line at the top naming who will be able to
   read what they write ("These minutes will be readable by …").
4. **Two levels only.** Each section is open or closed. Open sections go
   to the meeting's audience. Closed sections go to one narrower audience
   chosen for that meeting (chosen statuses, those present, or a named
   subgroup); everyone else sees only "Closed session held" and any
   results the body releases. No audience per section.
5. **Minutes record what was done, not what was said** (Robert's Rules):
   motions, who moved and seconded, results. The screen says so.
6. **Votes are structured.** A motion has wording, mover, seconder, the
   counts (for / against / abstain) and a result. Each vote is either
   counted by hand (the note-taker enters totals) or opened for members to
   vote in the app, limited to those marked present. Both are available.
   App votes reuse Polls (methods, quorum, secret ballots), not a second
   voting engine.
7. **Agenda.** Built on the event before the meeting so members know what
   will be discussed and which votes are planned. An existing poll, a
   hand-written motion, or an automatic vote (for example a requirement
   change waiting for the executive board, 20.5b) can be put on the agenda
   of a coming meeting. Elections, when built, go on an agenda the same way.
8. **Templates.** A built-in template (roll call, approval of the last
   minutes, officer reports, old business, new business, announcements),
   plus templates the group creates; a category has a default template.
   During a meeting sections can be added, removed and reordered.
9. **Quorum** is established from the roll call, using the existing
   `governance.quorum` setting.
10. **Approving the last minutes: the Robert's Rules default.** A standing
    item after roll call. Anyone present may correct or approve, whether or
    not they were at the last meeting. Normally no counted vote: the
    note-taker records "approved" or "approved as corrected" with the
    corrections; a counted vote is available when a correction is disputed
    (majority). No separate passing-rule setting. Approved minutes are
    locked; later corrections are dated notes.
11. **Publishing deadline** is a chapter setting: a number of days after
    the meeting ends. Until then the note-taker may keep a draft. After it,
    the draft passes to the presiding officer (if different) to finish and
    publish. If that is missed too, **it stays a draft** and reminders
    continue (assistant's recommendation, not objected to); members see
    "Minutes not published yet" on the event, and any admin can publish.
    Nothing publishes itself.

12. **Roll call, approval of the last minutes and officer reports are
    always open** sections (user, 2026-12-22): they cannot be closed.
    So a template section has a kind (roll call / approval / reports /
    general); only general sections can be closed.
13. **Mover and seconder are picked from the members marked present**
    (a search-as-you-type list), not typed freely.
14. **Export to PDF** (user, 2026-12-22): a clean, formal document. While
    the minutes are not yet approved the PDF says so plainly (a banner, a
    watermark and the footer of every page). Proposed: the PDF contains
    what the person exporting is allowed to read, so closed notes appear
    only in a copy made by someone who can read them, and that copy is
    marked as containing closed-session notes.

15. **The PDF is headed with the public / legal name** (the
    organization's legal name, e.g. "MIT Chapter of Sigma Nu"), not the
    in-app designation (user, 2026-12-22).
16. **Meeting times** (user agreed 2026-12-22): "Start meeting" records the
    actual call to order and "End meeting" the adjournment, pressed by the
    note-taker or presiding officer; both stay editable by the note-taker
    until publication; minutes cannot be published without an adjournment
    time; the publishing deadline counts from adjournment. They show in
    roll call, at the foot of the minutes and in the PDF. The check-in
    window stays on the scheduled times; an attendance-rate meeting counts
    as over at the recorded adjournment when there is one.

#### Sub-phases (proposed build order)

- **21.0 — Screen designs (no schema).** Sample-data mock-ups of the
  agenda on an event, the note-taker's screen during a meeting, a motion,
  published minutes as a member sees them (with a closed section), and the
  settings card, for the user to approve first.
- **21.1 — Settings and templates.** Per category: minutes taken by,
  audience, default template; group: publishing deadline. Template tables.
- **21.2 — Agenda.** Sections on an event from a template; items; planned
  votes linked from Polls and change proposals; members read it.
- **21.3 — Minutes.** Draft / published / approved; the audience and
  closed-section rules in RLS (finding 2: explicit WITH CHECK); the
  note-taker's banner; roll call section backed by `event_attendance`.
- **21.4 — Motions and votes.** Hand-counted results and in-app votes for
  those present (Polls).
- **21.5 — Approval of the last minutes** and dated corrections.
- **21.6 — Publishing deadline**: hand-over to the presiding officer and
  reminders (in-app; cron).
- **21.7 — Export to PDF**, with the not-yet-approved marking.

#### Open points (proposed defaults — confirm when the sub-phase starts)

- Who may add agenda items: whoever runs the category, the presiding
  officer and admins; members cannot (they ask an officer).
- Whether a published-but-not-yet-approved set of minutes is marked
  "Not yet approved" to readers (proposed: yes).
- Action items born from minutes (owner + due date) stay parked.

## 15. Future considerations (beyond the approved 9–16 roadmap; captured 2026-07-23)

Candidate features surfaced by a "how is a chapter actually run" review. **Priority-
ordered by centrality, NOT a build sequence.** Status tags: `[planned]` = already in
§14, `[parked]` = specced in §11 / SPEC.md, `[gap]` = not yet anywhere. Most compose
on the existing requirements engine + a small number of new engines; any new table is
approval-gated per the no-new-tables rule. Liability guardrails (§12) constrain the
sensitive ones — noted inline.

**Design thread:** the requirements engine is the universal "someone owes something,
tracked to done" substrate. Meetings, chores, service, action items are *sources* that
feed it — not new mega-modules. The genuinely new engines are the three below.

### The three foundational engines (build these first — the rest compose on them)

1. **Points / standards ledger `[gap]`** — chapter-wide accountability: earn points for
   attendance/service, lose them for misses, roll into standing, trigger fines.
   **Generalize `housing_point_adjustments`** (already built for the lottery) into a
   group-generic merit/standards ledger; housing points become one consumer. Needs a
   points-ledger table + a pure calculator (pattern: `lib/utils/housing/points.ts`) —
   table columns/RLS come back for approval.
2. **Attendance capture `[partly parked]`** — first-class check-in/RSVP for meetings and
   all event types (recruitment check-in exists; generalize it). Raw input to points,
   dues fines, and eligibility. Likely reuses `event_prospect_attendance` shape,
   generalized off `events`.
3. **Member dues & accounts receivable `[parked]`** — dues schedules, payment plans,
   per-member balances, reminders, fines posted from standards. **Guardrail: track
   whether the obligation is satisfied; never process payments** (money moves on the
   chapter's billing platform / QuickBooks). The money-*in* counterpart to budgets
   (Phase 11) and reimbursements. Treasurers' #1 real-world pain.

### Governance & operating rhythm

- **Meetings module `[parked]`** — agendas, attendance, minutes → action items (each a
  task requirement linked to the meeting). The operational center of gravity; §11
  already decided action-item composition and the committee-head creation-rights gap.
- **Elections `[parked, SPEC Part 9]`** — nominations, eligibility rules, slates on top
  of the Phase 5 polls engine (which already runs the votes).
- **Standards / judicial case tracking `[gap — most sensitive]`** — the *process* only:
  a case exists, a hearing is scheduled, outcome = a status change. **Guardrail: NO
  allegations, deliberations, or hearing records** — those stay off-platform (§12).

### Membership lifecycle depth

- **New-member education / pledge program `[gap]`** — curriculum modules, educator
  sign-offs, tests, progression to initiation. Composes on requirements + the
  `new_member_class` subgroup; the guided *program* experience is what's missing.
- **Big / Little (family lines) `[gap]`** — pairing/matching tool + lineage view over
  the existing `family_line` subgroup type.
- **Alumni engagement `[gap]`** — mentorship, directory, event invites, giving history
  (determination-only). Alumni chapter is already a group; engagement tooling is future.
- **Awards / recognition & chapter history `[gap]`** — member-of-the-week, service
  awards, composite archive.

### Events, engagement & service

- **Unified calendar + general event management + RSVP `[parked, SPEC Part 10]`** —
  generalize the recruitment calendar across social/philanthropy/brotherhood events.
- **Philanthropy & community-service tracking + reporting `[gap]`** — hours *and*
  dollars raised, aggregated for award/national submissions. Requirements log hours;
  the roll-up/reporting layer is missing.
- **Risk management / event registration `[gap, guardrail]`** — pre-event form
  completion required by many nationals. **Store the checklist determination only
  ("pre-event form completed: yes") — never guest lists or alcohol records** (§12).
- **Academic support `[gap, guardrail]`** — study-table sign-in / study hours (already a
  quota requirement per §12). **Store study-hour determinations, never grades/GPAs.**

### Communications

- **Announcements / broadcast to segments `[parked, SPEC Part 13]`** — in-app + email
  (+ future SMS/push), targeted by subgroup/role/status audience.
- **Member directory `[parked]`** — searchable roster with roles, committees, contact,
  honoring the Phase 8.12 PII-minimization boundaries.

### Compliance & reporting (a national-tenancy differentiator)

- **National & university compliance dashboard `[gap]`** — roster submissions, dues
  remittance status, insurance/990-N, hazing-prevention & risk-education certifications
  (completion tracking, determination-only), aggregate GPA thresholds (**never
  individual grades**). Leverages `parent_organizations` tenancy + the parked national
  template pack; where a national HQ sees cross-chapter value.
- **National starter template pack `[parked, Phase 7]`** — one-click chapter onboarding
  (already specced in §11).

### Insight & continuity

- **Analytics / at-risk dashboards `[gap]`** — engagement, attendance trends, financial
  health, recruitment funnel; flag members drifting on dues/attendance early.
- **Officer transition / knowledge base `[partly planned]`** — Phase 15 handles the
  mechanical rollover; SOPs + institutional memory for handoffs is the broader need.
- **Activity / interaction log `[parked]`** — advisor check-ins, officer notes,
  housing-corp communications, continuity (§11 reference: business-data-platform
  `activities`).

### House operations (beyond Phases 13–14)

- **Chores with recurrence + rotation `[parked, direction decided §11]`** — needs the
  recurring-requirement generator (recurrence is not chore-specific — meetings, study
  hours, inspections want it too). One small definition/rotation-config table, approval-
  gated when unparked.
- **House inventory / keys / meal plan / parking `[gap]`** — operational house records
  on top of the Phase 12–14 facilities/rooms model.
