# Stabilization checklist

Written 2026-12-30, when the owner chose to pause new features after the
chores branch is merged. Work down the list in order; tick a box when it
is done and say in `docs/PLAN.md` what was checked.

Why this order: almost nothing built in the recent sessions has been run
signed in against a real database. Pages were checked with sample data,
and the access rules with an offline copy. Finding real faults comes
before tidying code.

## 1. Make it safe to test

- [ ] **A staging database.** A second hosted project with made-up data.
      Every migration is pushed there first. Today a push goes straight
      to the database holding the real roster.
- [ ] **Backups confirmed.** Check the hosted database is backed up, and
      restore one backup into staging once to prove it works.
- [ ] **All waiting migrations pushed,** staging first, then production
      on the owner's yes. Then `npm run types:db`.
- [ ] **`npm install`** on the deployed app (for `web-push`).

## 2. Signed-in walkthrough

In the test chapter only. Never trigger email to roster addresses.
One pass per area, as each branch merges. Note every fault before fixing.

- [ ] Sign in, sign out, recovery link, invitation, join request
- [ ] Profile, emails, devices, time zone, light and dark
- [ ] Members: add, edit, role and standing, bring back (two in 90 days)
- [ ] Events, calendar, calendar sync link
- [ ] Requirements, excuses, programs, attendance, readiness, review
      committee
- [ ] Meetings: agenda, roll call, motions, minutes, approval, PDF
- [ ] Polls, including secret ballots
- [ ] Documents
- [ ] Budget and reimbursements, including splits
- [ ] Issues, including the emergency number after submitting
- [ ] Housing and oversight (as the housing corporation)
- [ ] Chores: rotation, live photo on a real phone, up for grabs, swaps,
      notices
- [ ] Offices, history, awards, transition notes, standing, semester
      report
- [ ] To-do list, phone install, notifications
- [ ] Feedback panel
- [ ] Subscriptions: plans, a group's Subscription tab, overdue stages,
      people limit and its prompt, features by plan (each switch on,
      then off again)
- [ ] Platform admin: every page, the Address codes page, an old
      address redirecting
- [ ] The same paths on a phone

## 3. Code review: duplicates and efficiency

- [ ] **Delete the "untyped" helpers.** Many DAL files cast the database
      client because the types file was stale. After `npm run types:db`
      most can go.
- [ ] **Repeated permission checks in actions.** Look for the same
      admin or module check written out many times; one helper each.
- [ ] **Near-identical components.** Lists, cards, pills, empty states,
      form rows: the admin, platform admin and feature screens each have
      their own.
- [ ] **Repeated date, money and name formatting** outside `lib/utils`.
- [ ] **Dead code.** Old routes, unused exports, `membership_type_id`
      leftovers, the deprecated `get_my_org_ids()`.
- [ ] **Slow pages.** Measure first, with real data. Start with the
      group layout and the home page, which make many database calls on
      every visit.
- [ ] **Migrations.** There are about 153. Consider one fresh baseline
      so a new environment sets up quickly. Only after production and
      staging agree.
- [ ] **`supabase/schema-reference.sql`** regenerated.

## 4. Security pass

- [ ] Access rules, table by table: who can read, who can write, and an
      explicit check on every update rule.
- [ ] Every database function open to signed-in users: should it be?
      Every internal one closed to `anon` and `authenticated` by name.
- [ ] Private file buckets: who can read, size and type limits, and a
      working way to view each kind of file.
- [ ] Every action checks who is asking, and that the row belongs to
      the current group.
- [ ] Anything that uses the service role: why, and what it is limited
      to.
- [ ] Secrets: none in the repository, none sent to the browser.

## 5. Before a second chapter uses it

- [ ] Email switched on, keys set, one real message received.
- [ ] Phone notifications switched on, keys set, one received.
- [ ] Timers scheduled: daily reminders, and the chore timer if the
      hosting plan allows it.
- [ ] Error reporting, so a failure in production is seen without a
      user having to say so.
- [ ] Terms of service and a privacy policy.
- [ ] End-to-end tests for the main paths: sign in, accept an
      invitation, complete a requirement, report an issue.
- [ ] A support route beyond the feedback panel.

## 6. Documents

- [ ] `docs/PLAN.md`: move finished phases to an archive file; keep the
      session rules and what is open.
- [ ] `docs/DEV.md`: add staging, and how to restore a backup.
- [ ] `docs/FUTURE.md` and `docs/BUSINESS.md`: mark what is now built.

## Waiting on the owner, not part of this list

Charging and Stripe; final tier names and prices; whether "away" members
count; seeding chapters from each national's roll; building the platform
admin screens in `docs/mockups/platform-admin/` (on
`claude/platform-admin-tools`).
