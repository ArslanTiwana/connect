# TiwanaConnect — Living implementation plan

**Revision:** 1.9 · 29 December 2026  
**Stage:** Module 12 administration and reporting implemented. Owner acceptance, physical device and family pilot checks remain.
**Source of truth:** This tracker lives at `IMPLEMENTATION_PLAN.md` in the single Git repository. Update it with each reviewed implementation checkpoint. Product rules remain in the agreed requirements; this document does not silently change them.

## 1. Baseline and current progress

| Deliverable | Status | Evidence / next action |
|---|---|---|
| Product requirements | Agreed | TiwanaConnect_Product_Requirements_v1.0; 11 active modules, heritage deferred |
| UI direction | Agreed | Coral Bloom, light default, dark optional, charcoal / coral, soft rounded, General Sans |
| Screen inventory | Draft complete | TiwanaConnect-Master-Inventory.md: 203 member, 127 admin, 15 president destinations, including states |
| Figma | Updated by owner | Owner-held Figma design (private link omitted); check each screen against implementation |
| GitHub | Foundation pushed | `ArslanTiwana/connect`, `main`, foundation commit `248156860a7acbf38584286ef3f34728343118b4`; public by owner choice |
| Neon PostgreSQL | Development connected | Initial tenant table verified, live API database health passed; migration ledger recorded on Neon via connector; production unchanged |
| Application code, tests and deployment | Administration and reporting | See section 23 for scope and checks. |

### Live applications

- Member web app: https://tiwanaconnect-mobile.vercel.app
- Admin: https://connect-two-chi.vercel.app/admin
- President: https://connect-two-chi.vercel.app/president
- API/database health: https://connect-two-chi.vercel.app/api/v1/health — verified `{"status":"ok"}`; mobile connection check passed.
- Vercel projects `tiwanaconnect-mobile` (`frontend/`) and `connect` (`backend/`) use the same repository and stable Vercel Production domains. The backend uses a secret `DATABASE_URL` for Neon development only. The mobile build has only the public API endpoint. Node 24 is saved for subsequent builds of both projects.
- Administrator access is gated by first-owner device approval and sign-in. Use fictional data during acceptance. The member app supports sign-in, privacy controls, family exploration, elections, welfare, fundraising, events, newsfeed, professional networking and private requests. The elected president has a separate portal.

## 2. Architecture decisions

**Confirmed requirements:** one repository, React Native mobile application, PostgreSQL on Neon, Prisma ORM; family-only launch and tenant-ready design; no public registration, no chat, no matrimonial module, no generic community/village scope. Mobile English/Roman Urdu; administration English only.

**Technical choices and proposals:** Next.js App Router + TypeScript (interpreting “noxt js” as Next.js); Expo + Expo Router, React Native + TypeScript; npm workspaces with one lockfile; versioned REST API; Zod input validation; TanStack Query for remote state; native gestures/animation and custom tree layout with a vector rendering layer, evaluated on target devices. Next.js serves admin and restricted president web dashboards and all server APIs. No third application or microservices. Pin mutually compatible stable versions after repository inspection. Vercel hosts the Next.js backend/dashboard and Expo web development previews with stable domains, as owner approved. Native Expo EAS development builds and mobile releases remain for a later phase.

```mermaid
flowchart TD
    M[React Native member app] -->|HTTPS JSON / authenticated API| N[Next.js application]
    A[Administrator web browser] --> N
    P[President web browser] --> N
    N --> G[Permission, privacy and tenant guards]
    G --> S[Domain services and transactions]
    S --> O[Prisma ORM]
    O --> D[(Neon PostgreSQL)]
    S -. private file storage / authorized access .-> F[Object storage - provider pending]
    S -. delivery queue .-> Q[Mobile push - provider pending]
```

### Repository layout (two application folders)

```text
tiwanaconnect/
  frontend/                     # Expo React Native member app
    app/                        # Expo Router screens
    src/
      components/               # UI primitives / reusable layouts
      features/                 # Module-owned UI, queries and flows
      theme/                    # Native adapter for root tokens
      i18n/                     # English and Roman Urdu resources
      lib/                      # API client, secure session access
    assets/
    tests/
    package.json
    .env.example                # Public API base URL only
  backend/                      # Next.js web dashboards and API
    src/
      app/
        (admin)/admin/           # Admin pages
        (president)/president/   # Restricted president pages
        api/v1/                 # Versioned route handlers
      components/               # Web UI primitives / layouts
      modules/                  # Auth, registry, elections, etc.
      lib/                      # Prisma, validation, auth, audit, policy
      theme/                    # Web adapter for root tokens
    prisma/
      schema.prisma
      migrations/
      seed.ts                   # Fictional development data only
    prisma.config.ts
    tests/
    package.json
    .env.example                # Keys only; never actual secrets
  design-tokens.json             # Canonical semantic color/spacing/type/etc.
  package.json                   # Workspace scripts
  package-lock.json              # One dependency lockfile
  README.md                      # Setup and operating instructions
  IMPLEMENTATION_PLAN.md         # Living milestone tracker
  SCREEN_INVENTORY.md            # Figma IDs and actual implementation/test status
  PRODUCT_REQUIREMENTS.md        # Reviewed text baseline (no private member data)
  .gitignore
  .github/workflows/             # CI configuration, not an app
```

One shared semantic design-token source must generate or feed both platform theme adapters. Use light as first-launch appearance; preserve dark as an optional mode. Avoid hardcoded color literals in feature components; chart and tree connector colors also use tokens. Derive exact values, typography, corner radii and component variants from the updated Figma file during Phase 0. Honor system text size and reduced motion. General Sans font distribution/licensing to be verified; choose a documented fallback only when needed. No real family records or photos in Git or seed data.

### API and data design

- Version `/api/v1` for the mobile client. Keep domain logic in services, not route handlers or React components. Web dashboards call the same guarded domain services; never duplicate authorization logic. Validate inputs, paginate searches, define stable error codes, and serialize role-specific responses rather than returning raw Prisma records.
- `Biradari` is a tenant boundary from day one; one tenant `Tiwana` initially. Scope access to tenant IDs resolved by authenticated identity, not arbitrary client claims. Test two synthetic tenant boundaries even though launch is single-family. Provide tenant-specific branding/config and module availability. No cross-family discovery.
- Separate `Person` (genealogy record), optional `MemberAccount`, independent `AdminAccount`, role assignments, permission grants and sessions. Deactivation/suspension must not delete or break genealogy. Hash passwords and rate-limit login/reset attempts; secrets only on server. Secure mobile session storage and HttpOnly web cookies; optional admin MFA per requirement, implementation details reviewed. Manual initial super-admin setup, never fixed production seed credentials.
- Registry: parent-child links with relationship type and provenance; marriage links including historical periods; date precision (exact, year/approximate, unknown); maternal/paternal view; graph-focused queries; validate no ancestry cycles, self-relationships or invalid duplicate edges, while allowing multiple valid kinship paths. Branch membership derived from descendants of selected ancestors. No relationship label on ordinary tree cards. Privacy policy and per-person exceptions evaluated server-side on every viewer response, including nodes, search, posts, images, exports and relationship paths. Resolve masked labels without leaking related identities. Optional canvas arrangement is presentation metadata, not genealogy.
- Elections: separate approved voter list and eligibility, nominations, cycle and certified results. Separate identifiable participation control from ballot choice; atomic one-vote enforcement, no candidate tally before close, no linkage in admin tools, exports, audit or request logs. Review design for practical ballot confidentiality across application, operations and database access; role restrictions, minimized metadata and explicit threat model are required, not merely hiding columns in UI. Store confidential no-confidence support separately. Test ties, uncontested and early elections, term transitions.
- Welfare: whole PKR using integer arithmetic; contributions, requests, approvals, disbursements/installments and audit history with prior values. Configurable global approval threshold. Use transactions and concurrency tests against overspending; no negative balance. Externally transferred/cash contributions only, recorded after verification. Campaign balances/contributions separate from central funds; organizer acceptance, selected visibility, proportional refund workflow after closure when applicable.
- Events, feed, directory, member requests and notifications: explicit audience authorization, approval rules, actor identity/privacy rules, optional anonymous authors/donors, priority opt-out notification routing, 30-day notification history, no public suggestions. Outbox / delivery mechanism for reliable notifications; private documents and images use authorization-gated storage, never public URLs for restricted media.
- Admin: module permissions; super admin only branding, permissions, feature availability and exceptional permanent deletions; restricted president actions; audit important changes without copying secrets or ballot content. Excel/PDF exports enforce authorization. Manual backups and a tested restore procedure, with no application-managed automatic backups.

## 3. Implementation milestones

Use vertical slices: schema + migration -> guarded API/services -> admin action -> member/president experience -> tests -> review. Do not mark a module complete solely because UI exists. Each phase ends with a demonstrable result and commits. Effort in calendar days is not promised before setup.

| Phase | Scope | Demonstration / exit gate | Status |
|---|---|---|---|
| 0 | Connect repo and Neon; establish workspace, tokens, UI kit, API contract, baseline migrations/config, local run scripts, CI | Run mobile and web dev apps; API health returns success; test database migration on dedicated dev branch; no secrets committed | Live previews and API health verified; migration ledger recorded on Neon via connector |
| 1 | Accounts, roles, tenant membership, member records, basic admin; manual account issuance and member home | Admin adds person with no account, links parents, later creates login; member signs in; suspended member denied, record retained | Implemented, owner acceptance pending |
| 2 | Family registry/shajra/relationship finder (priority) | Admin adds and edits people and linked relationships; member explores both tree modes, expands/collapses immediate connections, zooms/pans, centers, quick profile, primary and alternate paths; female masking verified; arrangement toggle starts off | Web verified, native device tests pending |
| 3 | Governance and presidential elections | Prepare eligible list, approve candidate eligibility, confidential single vote, turnout, close/certify result, restricted president dashboard and confidential early election workflow | Implemented, owner review pending |
| 4 | Welfare, Zakat, Sadaqah | Submit and verify donation, view fund totals, request assistance, approve/disburse under threshold logic, installment, audit edit, balance safe; recipient privacy | Implemented, owner review pending |
| 5 | Member-led fundraising | Campaign create/approve/publish to allowed audience, contribution submission/organizer acceptance, anonymity, closure and refunds workflow | Implemented, owner review pending |
| 6 | Events and invitations | Multi-function weddings, admin vs personal events, audience selection, invited active accounts, RSVP, change/cancel, reminders and Janazah alerts | Implemented, owner and device checks pending |
| 7 | Newsfeed and announcements | Moderation/publishing, image posts, anonymity, audience, reactions, comments, polls, reports and pinned announcements | Implemented, owner and device checks pending |
| 8 | Professional network and member requests | Optional profile directory and business, jobs/help posts, private minimal request flow, corrections and complaints | Implemented, owner review pending |
| 9 | Notifications, complete administration, reporting | Category preferences, push deep links, 30-day history, exports, logs, module switches and manual backup/restore; notification capability integrated earlier for modules as needed | Implemented, owner acceptance and physical push checks pending |
| 10 | Integration and family pilot | Complete inventory coverage, both themes and member languages, responsive admin, Android/iOS device testing, security & privacy gates, private staging; launch only after approval | Not started |

Feature dependencies: foundational auth, authorization, tokens, member records, audit and shared notification hooks are built before dependent features. Heritage stays deferred. All design inventory IDs remain tracked; implementation-specific error/empty/loading/permission states may add more.

## 4. How we will keep development living

For each inventory row track screen ID, Figma ID (private link retained separately), route, permitted role/audience, UI state, API contract, implementation status, test status, review notes, commit/PR. Use statuses: `planned`, `in progress`, `implemented`, `tested`, `owner approved`. A working screen must include navigation and real persistence where specified. Static mockups and dummy counters are not complete. Every checkpoint updates this plan and the inventory in the same PR. Preserve Figma design unless owner approves a deliberate change. Each PR has a summary, test results, screenshots where useful, and explicit unresolved items. Use small reviewable commits and a feature branch; avoid force pushes; protect main if enabled. No production migration or deployment without owner approval.

Quality gates for every slice: lint/typecheck/build; unit + database integration tests for critical domain rules; mobile and browser flow checks; no PII in logs; no authorization based solely on client UI; validate contrast, screen reader labels, system scaling, long Roman Urdu labels, keyboard use and reduced motion. Tests use fictional tenant data. Production launch gate includes security review, ballot confidentiality threat-model review, privacy/export checks, financial concurrency tests, backup restore rehearsal and owner sign-off.

## 5. First setup checklist

- [x] Next.js + Expo, owner explicitly chose public visibility. Keep all private data and secrets outside Git. ChatGPT-first; owner authorized initial commit and Vercel previews; local Codex handoff optional.
- [x] Dedicated branch verified. Baseline checked against SQL. Registry DDL and migration history applied transactionally to that branch.
- [x] Create repo root files, frontend/ and backend/ workspace, stable version lock, lint/typecheck, local run scripts, CI. Commit only example environment variable names.
- [ ] Set pooled `DATABASE_URL` for backend application traffic and direct `DIRECT_URL` for migration CLI in server-only environment; validate target and connection without printing secrets. Configure Prisma for pinned version. Separate production runtime/migration roles where practical.
- [ ] Confirm object-storage and push provider later; use local/test implementations for initial slice without public data. Use only public API base URL in mobile env. No DB password, service keys or signing secret shipped to mobile.
- [ ] Extract canonical tokens and establish UI primitives from updated Figma; verify light and dark appearance on both apps; establish mobile language dictionaries.
- [x] Two matching migration checksums recorded. No live accounts or family records seeded.
- [ ] First acceptance demo: admin creates real development records and issues login, mobile signs in and loads linked family data. Review, then proceed to full tree.

## 6. Deferred policy choices (do not invent silently)

Resolve before implementing the corresponding workflow; configurable values need explicit owner-approved production defaults:

- Exact permitted female identity relationship categories, close-relative/contact rules, media policy and permission matrix.
- Configure the support threshold per family. Review the ballot privacy boundary in section 12 before conducting a binding election.
- Admin configures the family-wide welfare approval limit. Fundraising uses separate campaign records and external refunds as detailed in section 14.
- Confirm exact notifications by category.
- Manual recovery/backup/restore procedures, operational access, password policy and MVP release devices. Object storage, push delivery and native app distribution provider accounts.

## 7. Technical references

- Next.js App Router: https://nextjs.org/docs/app
- Expo Router: https://docs.expo.dev/router/introduction/
- Expo workspaces: https://docs.expo.dev/guides/monorepos/
- Prisma PostgreSQL connection configuration: https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql

## 8. Change log

| Revision | Date | Change |
|---|---|---|
| 0.1 | 2026-12-28 | Initial implementation roadmap after owner-reported Figma light-mode update; repository and Neon access not established. |

| 0.2 | 2026-12-28 | Phase 00 starter created, Neon development table verified; owner requested optional local VS Code Codex workflow. At that checkpoint: no GitHub writes or deployment. Prisma migrate resolve and live API test pending on laptop. |

| 0.3 | 2026-12-28 | Owner chose ChatGPT-first, authorized initial push and Vercel development previews. Added deployment config; deployment confirmation and migration ledger pending. |

| 0.4 | 2026-12-28 | Owner approved stable Vercel domains with Neon development only. Both projects deployed successfully; admin, president and mobile pages rendered, database health and mobile API connection passed. Production Neon unchanged. Migration ledger reconciliation still pending. |

## 9. Admin and registry checkpoint (0.5)

- Next.js dashboard, one-time first owner pairing, session cookies, optional authenticator, administrator permissions, module controls, branding, default identity settings and activity log.
- A005 registry redesigned as a searchable paginated table with branch and status filters, dedicated creation and editing forms, dates, family links, historical marriages, restricted documents, archive and restore, account management, privacy-filtered Excel and print-to-PDF. Admin tree includes center, local expand, zoom and optional horizontal arrangement.
- Registry permission grants access to source records. Documents and exports require additional permission. Default permitted female identity relationships are empty until configured. Restricted identities are masked in exports. Member login only returns the member's own basic profile. No general member directory access yet.
- Passed local Prisma validation, lint, typecheck, seven tests, Next.js build, Expo export and local PostgreSQL browser/API checks for owner pairing, sign-in, links, permission denials, files, MFA, accounts, export and archive. Recheck after deployment.
- Remaining: full member tree and relationship paths, member-side privacy previews, broader module controls, backup and recovery UI, president access and remaining feature modules. Owner review required for identity policy. Review uploads, sessions, authorization and recovery before using sensitive family information.

## 10. Shajra-e-Nasab checkpoint (0.6)

- Admin Registry tree and signed-in Expo web members use the same interactive canvas. Open a member's immediate connections, switch between complete and paternal lineage, compare descendants, search, inspect relationships, center, pan, zoom, rearrange within a generation, undo, reset and print the open branch. The arrangement is saved locally per account and contains IDs only.
- The member sign-in response now includes a server-filtered snapshot for that family. Sign in again to refresh it. Default relationship rules apply to biological relatives and current spouses. Explicit additional approvals and wider visibility are honored. Only approved names and dates or masked labels reach the member explorer. Contact details, files, and other members' biographies and photographs are excluded. Print masks identities without general visibility even when the viewer can see the name. Admin record access still requires Registry and printing additionally requires Exports.
- The relationship finder shows a shortest path and distinct alternatives obtained by omitting each primary connection in turn. It does not enumerate every route through a complex family. Parent rank takes priority if marriage links conflict with ancestry. Paternal view follows biological father links.
- Verified Prisma schema, workspace typecheck and lint, 12 automated tests, Next.js build and Expo web export. Isolated PostgreSQL and Chromium checks covered member redaction, admin controls, switching views, arrangement, undo, relationships and single-page masked prints. Mobile web checks used the locally generated member response. No schema change.
- Native mobile has a basic list explorer and paths. Interactive canvas and print are web features. Full member profiles, timelines, authorized photos, persistent sign-in, privacy preview and native device testing remain open. Owner review should include a branch with two parents, a restricted profile, and alternate paths. Keep using the designated Neon branch.


## 11. Member foundation checkpoint (0.7)

- Signed-in home, immediate relatives, search, tree navigation, More, account settings, profile editing, privacy and a read-only timeline. Members can edit biography, education, occupation, phone, address and email. Genealogy, names, account status, username and approved photo uploads stay with administration.
- A preview returns only the caller's own profile as seen by a selected family member. The profile endpoint applies the same policy before returning an approved photo, contact fields or other information. A restricted identity also hides the contact fields. The existing family relationship policy defines the close-relative audience for this release. A name exception alone does not grant close-relative contact access. Review this interpretation with the owner.
- Eight-hour sessions use separately prefixed, hashed credentials in existing expiring login storage, with no new migration. Browser sign-in uses a same-origin Vercel rewrite and an HTTP-only cookie on the stable mobile domain. Native sessions use in-memory bearer credentials. Archive, suspension, username or password changes invalidate access. Web preferences persist locally.
- Verified local Prisma validation, workspace type checking and lint, 15 tests, Next build, Expo export, Chromium browser and PostgreSQL checks with synthetic identities. Covered denied cross-family selection, tampered profile changes, account suspension, profile edits, actual viewer versus preview, stale changes, password rotation, sign-out and existing tree controls.
- Remaining work includes real-device testing, native secure persistence, notification controls and adding later modules to navigation. Full mobile canvas remains web-only. Live acceptance requires an activated owner and issued member credentials. Next feature area is governance and elections.

## 12. Presidential governance checkpoint (0.8, 28 December 2026)

- Admin workflow covers Pakistan-time schedules, voter rolls, eligibility review, aggregate turnout, deferred publication, elders’ tie decisions, unopposed winners, certification, history, Excel and print/PDF. The president has an isolated sign-in and private inbox. Welfare approvals and announcements belong to later phases.
- No qualified candidate reopens nominations with a new schedule. Zero turnout repeats voting with the same candidates. Every active member may endorse once per term, including members outside the voter roll. Reaching the configured count triggers an early election. Temporary administration takes over on vacancy. A scheduled contest already in progress continues without discarding votes.
- Voting keeps participation flags separate from candidate totals. The app exposes no individual choice or list of endorsers. Privileged database observers could correlate writes. Independent review remains pending. No numeric threshold has been assumed.
- Native app now uses secure session storage, persisted theme and language, outline icons, and the shared interactive tree with masked printing. Real-device verification remains open.
- Checks passed for Prisma validation, type checking, lint, 19 tests, Next build and Expo web/Android/iOS exports. Synthetic local PostgreSQL and Chromium exercises covered duplicate simultaneous votes, eligibility, no turnout, no candidates, a tied ballot, delayed publication, non-voter endorsement, confidential inbox, unopposed handover, vacancy during a contest and portal revocation. Migration 20261228020000_governance applied to the authorized Neon branch only.
- Owner acceptance starts with browser approval and activation of the first administrator. Configure the supporter count before opening motions. Next milestone is welfare, including the single presidential approval limit and safeguards for installments. Push notifications are tracked separately.

## 13. Welfare checkpoint (0.9, 28 December 2026)

- The member app supports English and Roman Urdu for funds, payment instructions, opt-in donor visibility, contribution history and private self-service requests with optional supporting documents. No real payment instructions or starting balances were invented.
- The admin dashboard includes balances, category management, verification, manual donations, direct assistance, installments, financial corrections with old values, Excel and print/PDF statements. Welfare permissions and disabled-module checks apply on the server. Family-wide settings are restricted to the super admin.
- The president approves a case once before any installment if its full amount exceeds the limit. The admin records each payment separately. Until the limit is configured, all cases need presidential approval. Only the designated Neon branch received migration 20261228030000_welfare. Transactional updates and nonnegative fund checks apply to whole PKR as of revision 1.1.
- Verified Prisma validation, type checking, lint, 22 tests, Next.js build, Expo web and native Android/iOS exports. Isolated PostgreSQL and Chromium checks included submissions, anonymity, false recipient IDs, private uploads, live term checks, admin permissions, duplicate transfers, concurrent requests, balance and installment limits, approvals and declines, corrections, audit visibility and statement exports. Real phones and signed-in live acceptance remain pending.
- First owner activation is still required. Configure the limit and payment instructions, then verify with authorized members. No transfers are initiated by the application.

## 14. Member-led fundraising checkpoint (1.0, 28 December 2026)

- Member destinations M067–M090 are implemented in English and Roman Urdu. The organizer chooses the audience, optional target, deadline, payment instructions and recipient. Review is required before first publication. Published edits take effect immediately. The deadline is informational and contributions can continue above target until the organizer closes or cancels.
- Administration destinations A075–A078 use /admin#fundraising. Fundraising permission covers review, manual entries, comments and refund records. Approval and rejection are separate from an organizer's decision to accept a contribution. Anonymity applies to the audience. Registry privacy still applies to the organizer and fundraising staff.
- A contribution requires only an amount and anonymity choice. Manual entries follow the same acceptance process. Pending amounts block closure and cancellation. Exact shares of unused money use accepted contributions and largest-remainder rounding in whole rupees as of revision 1.1. Organizers and authorized administrators record external payments, with duplicate refund protection. There are no campaign expenses, event links, automatic transfers or welfare balance changes.
- Migration 20261228040000_campaigns applied only to the designated Neon branch. Verified its checksum and empty tables. Checked Prisma, types, lint, 28 automated tests, Next.js build, Expo web and native bundle exports. Isolated PostgreSQL and Chromium checks covered permissions, private withdrawals, branch access, editing, anonymous contributions, stale submissions, manual donors, pending decisions, cancellation, closure, refund totals and duplicate protection.
- Owner activation, live signed-in acceptance and real phone checks remain. Next module is Events and Invitations.

## 15. Whole PKR checkpoint (1.1, 29 December 2026)

- All money is in whole Pakistani rupees. Donations, assistance, installments, corrections and targets require positive amounts. The presidential approval limit and unused funds may be zero. Inputs reject decimal values in both apps and on the server. Excel exports use numeric cells and print statements use whole rupees.
- Migration 20261229000000_whole_rupees covers ten monetary columns. Tested fractional-value rejection, integer conversion, nulls, zeroes and repeated application on isolated PostgreSQL. Verified the migration checksum and the three existing zero balances on the designated Neon branch. No historical amounts required rounding.
- Refunds use the largest remainder method in whole PKR. Total refunds equal the declared unused amount. Equal remainders are settled in receipt order. The application still records external payments only.
- Verified Prisma, type checking, lint, 30 tests, Next.js build, Expo web and Android/iOS bundle exports. Chromium tests on isolated databases covered fractional input rejection, administrator totals, presidential approval, installments, corrections, contributions, refunds, Excel and print statements. Owner activation, live signed-in acceptance and physical phone checks remain pending. Events and Invitations is next.

## 16. Events and invitations (1.2, 29 December 2026)

- Implemented M091–M115, M200 and A079–A086. English and Roman Urdu member flows include personal publication, function schedules in PKT, directions, private cards, branch and individual selection, guest responses, edits and cancellation. The English administration dashboard includes official and priority invitations and permission-gated Excel and print-to-PDF attendance.
- The current default is one response per guest across the event, with optional reminders for each upcoming function. Confirm this choice during owner review. The invitation moves to Past at the final start time. Notifications respect separate regular and priority settings. In-app alerts work independently of push.
- Migration 20261229010000_events was applied only on the designated Neon branch. Checksum matched. No live invitations or test accounts were created. Whole PKR remains unchanged.
- Verified Prisma validation, type checking, lint, 36 passing tests, Next.js build, Expo web export and Android and iOS JavaScript bundles. Isolated PostgreSQL and Chromium tests covered personal and official publication, restricted identities, editing and revoking access, private images, response changes, reminder removal, Janazah opt-out, cancellations, exports, permissions and module disable. Local worker tests with simulated delivery covered concurrent claims, scheduled retry limits, private payloads and de-duplication.
- The owner must activate the first super admin in their own browser. Then verify with an invited test member and a separate organizer. Test web push subscription, background delivery and tap-through. Native notification delivery awaits signed builds and provider credentials. Next module is Newsfeed and Announcements.

## 17. Newsfeed and announcements (1.3, 29 December 2026)

- M116–M142 support member publication requests, photo viewing, comments, four reactions, polls, moderation status, reports, profile privacy and private audience selection in English and Roman Urdu. Approved edits publish immediately. The author closes voting. Until closure, each member can change one vote. Only totals and the viewer's own choice are returned.
- A087–A095 cover moderation, reports, categories, announcement composition, pinning and polls. P002 and P012–P015 support the serving president's own official announcements. The server verifies the term and limits both dashboards by role. Announcement alerts have their own opt-out and 30-day inbox. The shared queue also handles event alerts.
- Applied 20261229020000_newsfeed on the designated Neon branch. Verified the migration checksum and the three initial categories. No live posts, alerts or test accounts were created.
- Verified Prisma validation, type checks, lint, 43 automated tests, Next.js build, Expo web export, Android and iOS JavaScript bundles. Chromium tests against isolated PostgreSQL covered role restrictions, branch and individual selection, anonymous posts and replies, explicit name disclosure, private image access after audience changes, immediate edits, poll changes and closure, comment and post removal, report review, categories, official pins, read status and opt-out. Repeated the Events and Invitations tests. Local worker tests used simulated delivery.
- Owner activation is still required for signed-in live acceptance. Test real device delivery and opening a private announcement after login. Native delivery requires the signed app and provider configuration. The next module is Professional and Business Network.

## 18. Professional and business network (1.4, 29 December 2026)

- M143–M159 and M181 support an optional professional profile, several occupations, a single business with private photos, directory search and contact confirmation in English and Roman Urdu. Members can create, edit, close or remove job, internship and professional help listings. Restricted tree identities remain masked when a member broadens professional visibility.
- A096–A100 provide searchable tables, business and occupation editing for members without accounts, category management, listing removal and audience-filtered Excel and printable PDF exports. Professional network permission controls the module. Registry permits offline editing and Exports permits directory downloads. Administrative events are audited.
- The owner confirmed immediate publication with administrator removal for job, internship and professional help listings. Administrators may publish professional profiles and contacts for people without accounts directly, without a separate permission step. Family identity and matching contact restrictions continue to apply. Private is the initial profile setting. Free text and photo content need manual review by the person publishing them.
- Applied 20261229030000_professional_network to the designated Neon branch only. The checksum matched. The migration added six professional and six business categories. No member profiles, listings or sample accounts were created on the shared database.
- Prisma validation, type checks, lint, all 50 automated tests, the Next.js build, Expo web export and Android and iOS JavaScript exports passed. Isolated PostgreSQL and Chromium checks covered uploads, account and role boundaries, restricted identity, network visibility and withdrawal, direct publication of offline records and work contacts, profile-only sharing, search, stale edits, multiple occupations, listing lifecycle, category changes, the module switch and both export formats.
- Live acceptance needs owner activation in the owner's browser. Check the directory with two family accounts and confirm handoff to phone, WhatsApp and email on a real device. Native distribution and device push checks remain separate. Next is Module 09, private member requests and complaints. Heritage remains deferred.

## 19. Member requests and complaints (1.5, 29 December 2026)

- M160–M168, M171–M173 and M184 cover relative additions, corrections, life events, account deactivation, private complaints and pending edits and withdrawals in both member languages. The owner removed M169 and M170. Approval, rejection and withdrawal delete the submission. No status history, request details, sender reference or decision remain in the queue or an archive. The generic review and identity access log excludes the submitted information.
- A101–A103, A125 and A127 provide the shared queue, manual registry workflow, sign-out and suspension on deactivation approval, and a restricted anonymous identity check. The member requests permission gates the queue. Registry and account permissions apply to their respective tasks. Approval of registry changes opens the manual editor. Administrators can open the relevant record alongside a request before deciding.
- P008 and P010–P011 allow the serving president to review and decide complaints addressed to them. The president option is disabled during a vacancy. Pending complaints are never automatically transferred to a successor. The sender may redirect or withdraw them. Older election clients use the same pending queue. The server checks permissions, term and request version at decision time. Open screens refresh periodically.
- Applied 20261229040000_member_requests on the designated Neon branch only and verified its checksum. Both the prior inbox and the new queue were empty. No live test accounts, complaints or requests were created.
- Prisma validation, type checking, lint, 58 automated tests, the Next.js build, Expo web export and Android and iOS JavaScript exports passed. Isolated PostgreSQL and Chromium checks covered both member languages, all categories, edits, stale decisions, direct row deletion, anonymous identity access, reviewer permissions, private routing, term expiry, session revocation and the module switch.
- Live signed-in acceptance requires first owner activation. Check with issued test member credentials and review on physical devices. Module 10 is the unified notification center, preferences, custom alerts, retention and remaining delivery work. Signed native builds and real-device push checks remain pending.

## 20. Notifications · 29 December 2026

- M174–M180 and M183 connect Home, More and Settings to a 30-day notification center in English and Roman Urdu. Members can mark all read, delete individual notices, set channels and categories separately, and register or disconnect a device. Event and announcement actions share the existing source records.
- A104–A107 include a permission-controlled notification composer, active member and branch selection, deduplication, a final preview and audience revalidation. Audit entries omit the content and recipient identities.
- Election windows trigger nomination, eligible-voter and certified result notices. Welfare and fundraising updates are private to participants. The request module erases submissions on completion. Only a generic “A request was processed” notice remains for an active submitter on approval or rejection. Withdrawal remains silent.
- Prisma migration 20261229050000_notifications adds member preferences, channel flags and tenant-scoped notifications. Existing preferences remain in effect. Queue callbacks recheck access, suppress repeats and schedule expiry. No new public maintenance route.
- Verified schema validation, type checks, lint, 62 passing tests, Next.js and Expo web builds, and Android and iOS JavaScript exports. Isolated PostgreSQL and browser checks covered admin review, audience changes, branch targeting, read and delete synchronization, a Janazah deep link, priority mute, request erasure, financial privacy, election eligibility, opt-outs, registration and module disablement. Simulated Expo delivery checked lock-screen privacy, priority and replay suppression.
- Next checks are live signed-in acceptance using one approved test recipient, background push and cold-start navigation on supported devices, and signed native builds with platform credentials. No test messages were sent to family accounts. Continue with a Module 11 accounts and privacy review against the remaining screen inventory, then administration and reporting.

## 21. Admin family entry and overview · 29 December 2026

- A003 now shows connection coverage, unlinked members and records with one biological parent. Account administrators can open a filtered list of members without accounts. Administrative history remains available on its dedicated page.
- A005–A007, A011–A013 and A028 support adding relatives and linking existing people from a registry row, record or tree card. Staff can follow connections, change one relationship, remove only a link and record shared biological parents for siblings. The server checks tenant, permissions, active records, stale updates and the resulting family graph.
- A018 and A032 suggest available usernames and generate editable passwords on demand. The copy action appears only after a successful save. Existing account access and password reset remain separate. No schema change was required.
- Verified Prisma validation, type checks, lint, 66 passing tests and both web builds. Isolated browser and database tests covered the registry, tree, account creation during and after entry, copied credentials and sign-in, optional second parents, sibling visibility, link edits and removals, permission checks, rejected stale changes and cycles, and a 390-pixel viewport.
- Owner review can start at /admin#registry and /admin#tree. The next planned module remains the accounts, privacy and security review.

## 22. Accounts, privacy and security · 29 December 2026

- Module 11 keeps account creation and username management with administration. Staff review changes and can copy newly reset credentials once. Suspension, renaming and resets invalidate prior access. The application keeps family records separate from sign-in, including after a death. The shared queue still handles deactivation.
- Settings includes account status, password change, per-field contact audiences with explicit Save and Cancel, family identity exceptions and relative previews. The relationship check excludes shared parents outside the active tree. A selected identity exception alone does not grant access to close-relative contacts.
- Home and More respect family switches. Loading, lost connection, restricted access, unavailable sections and expired sessions have separate English and Roman Urdu states. On returning to the app, the client rechecks access. Browser tabs bind requests to their original cookie session so an older tab cannot write as another signed-in member.
- Verification passed for Prisma validation, type checks, lint, 71 tests, Next.js and Expo web builds, and Android and iOS JavaScript exports. Isolated PostgreSQL and Chromium tests covered preview parity, field and name grants, Roman Urdu, disabled modules, reconnect, session rotation, browser account changes, sign-out, admin reset and copy, suspension, reactivation, username changes, stale edits, restricted staff and optional two-factor enrollment and challenge. No hosted migration or real account edits were needed.
- Owner acceptance can start at /admin#accounts and Settings → Privacy. Physical device and push checks remain. Next is Module 12, Administration and Reporting, including central exports and manual backups. Heritage stays deferred.

## 23. Administration and reporting · 29 December 2026

- Module 12 adds All modules, the Super admin menu, permission groups, immediate staff removal with retained history, family switches with confirmation, and the family logo on member home. Activity now supports paginated search and a detail dialog. Pausing a module retains its records.
- Reports and exports includes the family registry, financial statements, attendance, certified results and the professional directory. Reports use the existing source projections with fresh checks for each preview, workbook and print operation. Attendance exports mask restricted identities even for registry staff. PDF uses the browser print dialog.
- Implementation defaults pending owner review are Exports plus the source module, Registry also required for election reports, and owner-only encrypted manual downloads. Recovery is an offline operation into a different empty database. The README documents the procedure and private material included in each archive. No migration or hosted restore was necessary.
- Completed the life events menu, member picker for either end of a relationship, restricted connection navigation and full profile access from quick profiles. The two erased request-history states remain intentionally removed.
- Passed Prisma validation, type checks, lint, 76 tests, both web builds and Android and iOS JavaScript exports. Chromium and isolated PostgreSQL checks exercised all five previews, actual workbook download, printed PDFs, masking, report permissions, staff session revocation, module switches, audit search, life events and the member tree. A browser-downloaded encrypted archive larger than 6 MB restored into a separate empty database. File bytes, attachments, election children, family isolation, session exclusion, incorrect passphrase and occupied-destination rejection were checked.
- Next is owner acceptance of the live administration and member interfaces, recovery rehearsal with a private owner-held file, physical Android and iOS checks, push delivery and a small invited family pilot. No real family messages were sent. Heritage remains deferred.
