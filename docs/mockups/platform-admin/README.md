# Platform admin: proposed screens (mockups)

Pictures only, made 2026-12-30 with sample data. Nothing here is built.
The owner asked for clean settings, a way to see pages as a kind of
user, and tools that make support easier.

| File | Shows |
|---|---|
| `1-settings-before.png` | Settings today: one long page |
| `1-settings-after.png` | Settings in sections, opening on a list of every platform switch and what it is waiting for, plus what is set up outside the app |
| `2-find-a-person.png` | Search every chapter by name, email or phone |
| `3-person-and-why.png` | One person: groups and roles, sign-in, what was sent to them, and "Why can't they see it?" |
| `4-view-as-after.png` | View a chapter as a kind of user (role, standing, offices, plan), with a bar on every page while viewing |
| `5-chapter-before.png` | Chapters today: a list, rows do nothing |
| `5-chapter-after.png` | One chapter for support: members and sign-ins, plans and payment state, setup gaps, features, recent activity |
| `6-records.png` | What platform admins did, what was sent to people, errors |

Decided by the owner: "view as" goes as far as a kind of user, not a
named person, for now.

To know before building:

- Plans, payment state and the limit switches live on
  `claude/group-subscriptions-build`, not yet merged.
- "Recently sent to them", "Recent activity" and Records need new
  record-keeping; nothing from before it is switched on would appear.
- "View as" changes the menu and what may be done; lists still show the
  chapter's real content, and one person's own items cannot be shown.

`mockup-page.tsx.txt` is the source of the mockup screens. To see them
again, copy it to `app/(auth)/login/ui-preview/pa2/[screen]/page.tsx`
(do not commit it there) and open `/login/ui-preview/pa2/settings`,
`people`, `person`, `viewas`, `chapter` or `records`.
