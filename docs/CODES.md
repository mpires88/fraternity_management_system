# Chapter address codes

Decided by the owner on 2026-12-30. Built in
`20261229000001_national_and_school_codes.sql`; set under Platform admin,
Address codes.

## The convention

A chapter's web address starts with its code, as in
`/snu-mit/chapter/events`.

| Part | Rule | Example |
|---|---|---|
| National | Exactly three letters | `snu` |
| Hyphen | Always | `-` |
| School | Two to six letters or digits, starting with a letter: the short name people already use | `mit`, `ucla`, `purdue` |

- Both parts are assigned by a platform admin and are unique. Neither is
  worked out by rule, because initials collide (Pi Kappa Phi and Phi
  Kappa Psi) and so do school short names (USC, OSU, UM).
- A second chapter of one national at one school gets a number:
  `snu-mit-2`.
- A chapter whose national or school has no code yet keeps the older
  form (national initials, school abbreviation) until both are set.
- Changing a national's or a school's code does not move chapters. A
  platform admin changes each chapter on the Address codes page.
- When a chapter's code changes, the old one keeps working and sends
  people to the new address. Another chapter cannot take it.

## Proposed national codes (draft, not in the database)

A starting list for the owner to check. Only nationals that exist in the
app have a row to put a code on; this list is what to type when one is
added. Rule of thumb used: the three initials; for a two-word name, the
first letter and the next two; changed by hand where two collide.

| National | Code |
|---|---|
| Acacia | `aca` |
| Alpha Chi Rho | `axp` |
| Alpha Delta Phi | `adp` |
| Alpha Epsilon Pi | `aep` |
| Alpha Gamma Rho | `agr` |
| Alpha Kappa Lambda | `akl` |
| Alpha Phi Alpha | `apa` |
| Alpha Sigma Phi | `asp` |
| Alpha Tau Omega | `ato` |
| Beta Theta Pi | `btp` |
| Chi Phi | `chp` |
| Chi Psi | `cps` |
| Delta Chi | `dch` |
| Delta Kappa Epsilon | `dke` |
| Delta Sigma Phi | `dsp` |
| Delta Tau Delta | `dtd` |
| Delta Upsilon | `dup` |
| FarmHouse | `far` |
| Kappa Alpha Order | `kao` |
| Kappa Alpha Psi | `kap` |
| Kappa Delta Rho | `kdr` |
| Kappa Sigma | `ksg` |
| Lambda Chi Alpha | `lca` |
| Omega Psi Phi | `opp` |
| Phi Beta Sigma | `pbs` |
| Phi Delta Theta | `pdt` |
| Phi Gamma Delta | `pgd` |
| Phi Kappa Psi | `pks` |
| Phi Kappa Sigma | `pkg` |
| Phi Kappa Tau | `pkt` |
| Phi Kappa Theta | `pkh` |
| Phi Sigma Kappa | `psk` |
| Pi Kappa Alpha | `pka` |
| Pi Kappa Phi | `pkp` |
| Pi Lambda Phi | `plp` |
| Psi Upsilon | `psu` |
| Sigma Alpha Epsilon | `sae` |
| Sigma Alpha Mu | `sam` |
| Sigma Chi | `sch` |
| Sigma Nu | `snu` |
| Sigma Phi Epsilon | `spe` |
| Sigma Pi | `spi` |
| Sigma Tau Gamma | `stg` |
| Tau Kappa Epsilon | `tke` |
| Theta Chi | `thc` |
| Theta Delta Chi | `tdc` |
| Theta Xi | `thx` |
| Triangle | `tri` |
| Zeta Beta Tau | `zbt` |
| Zeta Psi | `zps` |

Collisions settled by hand in this list: Phi Kappa Psi `pks`, Phi Kappa
Sigma `pkg`, Phi Kappa Tau `pkt`, Phi Kappa Theta `pkh`, Pi Kappa Phi
`pkp`, Pi Kappa Alpha `pka`, Kappa Alpha Order `kao`, Kappa Alpha Psi
`kap`. Note `psu` (Psi Upsilon) is also what people call Penn State;
national and school codes are separate lists, so both can have it.

Sororities and other councils are not listed yet.

## Not done

- **Seeding every known chapter.** The rolls have to come from each
  national. Sigma Nu first, from a file the owner supplies.
- **School codes in bulk.** Each school gets its code when it is added.
  Known clashes to settle then: USC (Southern California, South
  Carolina), OSU (Ohio State, Oklahoma State, Oregon State), UM
  (Michigan, Miami, Maryland, Minnesota).
