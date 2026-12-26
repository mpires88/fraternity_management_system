# Chapter Portal — business plan notes

Working notes from the owner's discussion of 2026-12-25/26. This is a
draft to build on, not a finished plan. Figures marked *estimate* were
not confirmed by a source; figures marked *found* came from a web search
on those dates and should be rechecked before being quoted to anyone.

Product ideas live in `docs/FUTURE.md`; the build order is `docs/PLAN.md`.

## Decisions so far (owner)

| Topic | Decision |
|---|---|
| Trial | Free trial, not a permanent free tier |
| Pricing unit | Per member, per year |
| Tiers | Three: basic, enhanced, enhanced plus finance |
| Top tier price | $50 per member per year |
| Finance | A separate tier, not included in the enhanced tier |
| Housing corporation | Sold separately from the chapter |
| Payment fee | 0.75% of each payment |
| Processor fees | The chapter absorbs them (not added to the member's bill) |

Still open: the names and prices of the two lower tiers (suggestions
below), the housing corporation price, national pricing, and the choice
of payment provider (Stripe recommended, not yet confirmed by the owner).

## The market

| Figure | Value | Status |
|---|---|---|
| Fraternity chapters (NIC) | 4,000 to 6,000; 5,500 most cited | found, sources conflict |
| Fraternity undergraduates | 250,000 to 350,000 | found, sources conflict |
| Sorority chapters (NPC) | 3,281 (2022-23 survey) | found |
| Sorority undergraduates | 342,851 (2022-23); an undated NPC page says 375,592 | found |
| Total chapters, these two groups | about 8,800 to 9,300 | derived |
| Sigma Nu active chapters | 150 to 172 | found |

- Use **about 9,000 chapters** as the market. Historically Black,
  multicultural and local organisations are not counted: no reliable
  national figure was found.
- Sorority chapters average about 104 members, fraternities about 45 to
  65. Per-member pricing earns roughly twice as much from a sorority.
- Colleges have 1.5 million fewer students than five years ago and men
  are 71% of the drop (an NIC page). No national fraternity trend figure
  was found, but the fraternity side is probably shrinking.
- Related buyers inside each chapter: the housing corporation, the
  alumni chapter and the advisory board. Chapter Portal already models
  these as groups.
- Two kinds of buyer: the chapter (officers change every year) and the
  national headquarters (one contract can cover 100 to 200 chapters, and
  it often mandates the billing vendor).

Not found: how many chapters are housed.

## Competitors

None publishes a price list. Prices come from headquarters documents,
university cost sheets and review sites.

| Company | What it does | Price (found) |
|---|---|---|
| OmegaFi | The largest. Billing, accounting, member database, communication, recruitment, housing corporation services | About $37 per member per semester, $80 base fee per semester, 3.05% to 3.15% on payments |
| GreekBill | Dues billing, payment plans, late fees, roster sync with the national | $18 per member per semester; 3.5% on cards; bank payments free (2022) |
| Billhighway | Dues collection and chapter banking; sold mainly to nationals | Quote only; reviewers complain about processing fees |
| ChapterBuilder | Recruitment only | Usually paid by the national or campus and free to chapters |
| GreekTrack | General chapter management | Not found |
| Greek Capital Management | Budgeting for presidents and treasurers | Not found |
| PayDues | Dues collection | No monthly or per-member fee advertised |

What this says:

- Everyone leads with billing. Requirements, attendance, minutes,
  officer handover, house issues and standing are thin or missing. No
  evidence was found that a competitor covers them, which is weak proof.
- The going rate is about **$36 to $75 per member per year plus about
  3% on card payments**: $2,200 to $4,500 a year for a 60-member chapter.
- Complaints are about fees and support, not missing features.
- Do not try to replace billing first. Chapter Portal can run alongside
  the billing vendor as the operations tool and add payments later.

## Pricing

Per active member, per year. Alumni are free. Bill once a year or once a
semester. One semester free on the top tier as the trial.

| Tier | Price | Includes |
|---|---|---|
| **Essentials** (basic) | $15 *suggested* | Roster and profiles, events and calendar sync, polls, documents, officers and history, to-do list, phone install and notifications |
| **Operations** (enhanced) | $30 *suggested* | Essentials, plus requirements and excuses, attendance, meetings and minutes, programs, review committee, standing, awards, transition notes, semester report, recruitment, house issues |
| **Complete** (enhanced plus finance) | **$50** (owner) | Operations, plus budgets, reimbursements, and dues billing with online payment once built |

A 60-member chapter pays $900, $1,800 or $3,000 a year.

Also discussed, not decided:

- **Housing corporation:** a flat yearly price ($600 was suggested) for
  its own group, contracts, rooms, oversight and escalated issues.
- **National:** a custom contract, roughly $10 to $14 per member per
  year across all chapters, with national settings and cross-chapter
  reports. About $105,000 a year for 160 chapters of 55 members at $12.

## Payments

Not built. Dues billing and online payment are a future phase.

- **Fee:** 0.75% of each payment goes to Chapter Portal. The chapter
  absorbs the processor's fee and ours.
- **How it works:** each chapter connects its own account with the
  payment provider. Money goes from the member straight to the chapter's
  bank. Chapter Portal never holds chapter money; its 0.75% is split off
  automatically on each payment.
- **Make bank payment the default.** On a $2,000 bill the chapter loses
  about $20 by bank and about $73 by card.

| On a $2,000 bill | Processor | Chapter Portal | Chapter receives |
|---|---|---|---|
| By bank | $5 | $15 | $1,980 |
| By card | $58.30 | $15 | $1,926.70 |

Why 0.75% and not 1%: competitors charge 3.05% to 3.5% on cards all in.
Processor plus 1% is 3.9% + 30¢, the dearest in the market; 0.75% is
still slightly above them. GreekBill charges nothing on bank payments.

### Provider: Stripe recommended over Square

| | Square | Stripe |
|---|---|---|
| Card, online | 2.9% + 30¢ (found) | 2.9% + 30¢ (found) |
| Bank transfer | 1%, $1 minimum, $5 maximum (found) | 0.8%, $5 maximum (*estimate*) |
| Cost to the platform | None found | None if the chapter pays Stripe's standard rates directly; $2 per active account per month plus 0.25% + 25¢ per payout if the platform sets pricing |
| Platform fee on each payment | Supported | Supported |
| Chapter setup | Open a Square account, then connect it | Stripe-hosted signup from inside the site |
| Payment plans and repeat bills | Less developed for platforms | Well supported |
| Built for | In-person retail first | Online platforms first |

Square only wins if chapters take payments in person.

To check before building: Stripe's bank transfer rate; whether the
provider accepts an unincorporated chapter as an account holder; who
covers a disputed payment.

## What revenue could look like

Subscription only, on a market of about 9,000 chapters:

| Share | Chapters | At $1,200 a year | At $3,000 a year |
|---|---|---|---|
| 1% | 90 | $108,000 | $270,000 |
| 5% | 450 | $540,000 | $1.35 million |
| 10% | 900 | $1.08 million | $2.7 million |

Payment fees come on top. A housed chapter moving $300,000 a year pays
$2,250 at 0.75%, which nearly doubles the income from a 60-member
chapter on Complete ($3,000). University cost sheets show live-in
members paying roughly $4,500 to $7,800 a semester.

Watch the total: $3,000 subscription plus $2,250 in fees is $5,250,
against roughly $4,400 before card fees for OmegaFi. Complete with
payments is not the cheap option; it has to win on what it does.

Rough stages (*estimate*):

| Stage | Chapters | How |
|---|---|---|
| Proof | 5 to 20 | The owner's chapter, others at MIT, other Sigma Nu chapters |
| Early | 100 to 150 | One national, or word of mouth across campuses |
| Established | 500 to 700 | Two or three nationals plus direct sales |
| Strong | 1,200+ | Many years |

## Risks and edges

- **Small market.** A solid small business; larger only if it reaches
  other membership organisations.
- **Officer turnover** causes churn. The housing corporation and alumni
  advisers stay for years and are the steadier customer.
- **Nationals mandate vendors**, mostly for billing.
- **Edge:** day-to-day operations, the chapter plus housing corporation
  structure, and a clearer price.

## Route to the first 20 chapters

Recommendation, not researched fact. The first 20 come from two
networks the owner already belongs to (MIT and Sigma Nu) plus housing
corporations, mostly free or discounted in exchange for proof.

| Stage | When | Who | Offer |
|---|---|---|---|
| 1. Own chapter | Spring term | The owner's chapter | — |
| 2. Chapters 2 to 6 | Next fall | Other MIT chapters; the housing corporation's contacts | Free for a year as founding chapters, for feedback and a reference |
| 3. Chapters 7 to 20 | The year after | Other Sigma Nu chapters; nearby Boston campuses | One free semester, then half price for the first year |

How to sell:

- Lead with one pain, not the feature list: requirements and attendance,
  or minutes, whichever the owner's officers say saved them the most.
- Sell to the person who stays. The adviser or housing corporation
  president holds the account; officers use it.
- Time it to officer handover: April to May, and August.
- Do the setup for them (roster, offices, requirements) for the first 20.
- Do not ask them to leave their billing vendor.
- Put the end date of any free period in writing at the start.

Must be ready before chapter two:

- Onboarding without the owner: roster import, an office template per
  national, a setup checklist.
- A second national's vocabulary, before any non-Sigma Nu chapter.
- Terms of service and a privacy policy.
- A business entity and a way to invoice.
- A support route beyond the feedback panel.

Sigma Nu headquarters: approach with numbers once 8 to 10 Sigma Nu
chapters use it. Before that, a courtesy note, and check whether the
national has rules or a vendor contract covering chapter software.

Risks: the owner's time (hands-on setup for 20 chapters is a second
job); a champion graduating; free users who never pay.

## The proof semester (stage 1)

Goal: by May the chapter runs its real work on Chapter Portal, and there
are numbers and quotes to show another chapter.

Before the term (January):

- Merge and deploy the pending branches, push the waiting migrations,
  and do the signed-in walkthrough in the test chapter.
- Turn on email, and phone notifications if wanted.
- Record a baseline from the fall: how requirements were tracked, days
  to publish minutes, how reimbursements were handled, house issues
  reported and days to fix.
- The Commander and executive team commit to the term; one officer
  besides the owner learns the system.
- Tell members what is collected and who sees it.

Rollout in three waves, not all at once:

| When | What goes live | Who uses it |
|---|---|---|
| Weeks 1 to 2 | Sign-in, profiles, roster, events and calendar, to-do list, phone install | Everyone |
| Weeks 3 to 5 | Requirements and excuses, attendance, meetings and minutes | Officers run it; members see their own |
| Weeks 6 to 9 | Reimbursements and budget, house issues, housing corporation oversight | Treasurer, house managers, alumni board |
| Weeks 10 to 15 | Steady use, no new features; awards, semester report and transition notes at handover | Everyone |

Whether the housing corporation joins in the third wave is not yet
decided by the owner (recommended: yes).

What to measure:

| Measure | Why it sells |
|---|---|
| Share of members who signed in, and who return weekly | Members really use it |
| Requirement completion against last term | What officers and nationals care about |
| Days from meeting to published minutes | Visible and easy to explain |
| Days from reimbursement request to payment | The treasurer's pain |
| House issues reported, and days to fix | The housing corporation's pain |
| Officer hours per week on admin, before and after | The headline number (short survey at start and end) |

During the term:

- Fix bugs fast; hold new features for the summer.
- A fifteen-minute weekly check-in with the officers.
- Watch what nobody opens.
- Keep a paper fallback for the first month of each wave.

To have by May:

- A one-page summary with five or six numbers.
- Two or three quotes: Commander, treasurer, a housing corporation
  officer.
- A written setup checklist, which becomes the onboarding guide.
- A ranked list of what to fix before another chapter sees it.
- A second officer who can demo it.

## Next

- Ask the chapter's treasurer what it pays today, and to whom.
- Settle the two lower tier prices and the housing corporation price.
- Decide whether the housing corporation joins the proof semester.
- Plan the pitch to other MIT chapters.
- Confirm the payment provider and the three open checks above.

## Sources

Market:
- https://en.wikipedia.org/wiki/North_American_Interfraternity_Conference
- https://www.library.illinois.edu/slc/national-fraternity-collections/nic/
- https://npcwomen.org/wp-content/uploads/2023/12/2022-2023-NPC-Fast-Facts.pdf
- https://npcwomen.org/news/npc-fast-facts/
- https://www.sigmanu.org/about-us/chapter-listing
- https://fsl.unl.edu/costs/
- https://www.yahoo.com/news/greek-life-colleges-comes-cost-140000845.html

Competitors:
- https://pikapp.org/wp-content/uploads/2025/06/OmegaFi-Billing-Collections-Reference-Guide.pdf
- https://lambdachi.org/?p=13000
- https://sigephelp.greekbill.com/hc/en-us/articles/9996188656279-FAQ-How-much-does-greekbill-cost
- https://www.g2.com/products/billhighway/reviews
- https://pikes.org/?p=1091
- https://www.capterra.com/p/161167/GreekTrack/
- https://doublethedonation.com/tips/top-fraternity-management-software/

Payments:
- https://developer.squareup.com/docs/payments-pricing
- https://developer.squareup.com/docs/payments-api/take-payments-and-collect-fees
- https://support.stripe.com/questions/monetizing-payments-with-stripe-connect
- https://docs.stripe.com/connect/saas-platforms-and-marketplaces
