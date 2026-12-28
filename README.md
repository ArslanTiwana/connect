# TiwanaConnect

Private-access family management software. The source repository is public by owner choice; the application and member data are not public. The web application serves administrator sign-in and the family registry at /admin. The member app includes a privacy-filtered tree, profiles, account settings, elections, welfare, fundraising, family events, family updates, professional networking, private member requests and notifications. The mobile Vercel project proxies /api/v1/member to the backend for same-origin cookie sessions. Keep the stable domains in frontend/vercel.json, the member API and the mobile client in sync. See IMPLEMENTATION_PLAN.md for coverage.

## First super administrator

Choose Request device approval at /admin. The displayed reference is the digest of a random, HTTP-only browser cookie. Verify the request through the family owner, then use the authorized database console on the correct branch to set the single-use reference. Never accept an unverified reference or share a password. Substitute the 64-character lowercase hex digest for REFERENCE.

```sql
UPDATE biradaris SET "setupHash"='REFERENCE', "setupUntil"=now()+interval '1 hour'
WHERE slug='tiwana' AND NOT EXISTS (SELECT 1 FROM administrators WHERE tenant=biradaris.id AND owner);
```

The owner completes setup in the same browser. The first account consumes the grant. Grant Registry access only to trusted record keepers. It includes private source names, photographs and contact information. Use synthetic records for owner acceptance. The signed-in admin session expires in eight hours. Configure MFA from My security.

## Add or connect family members

In **Family registry**, select **Add relative** in a member’s row. In **Registry tree**, select a person’s card and choose the same action. The member record offers it too. Choose **Create new** to enter a name and gender, or **Connect existing** to search the registry. Pick the relationship from the selected person’s perspective.

- Child and parent links default to biological. The relationship type also supports adoptive and step links. A second parent is optional and must be chosen explicitly. Siblings connect through one or more recorded biological parents.
- Spouses can be added with unknown dates. Expand marriage details to record dates and historical status.
- **Manage connections** lets staff edit or remove a single link, move to a relative’s connections or add another relative. Removing a connection leaves both records in the registry.
- Staff with **Member accounts** permission can enable **Create a sign-in account**. The suggested username and generated password are editable. After a successful save, **Copy username and password** copies both lines for private sharing. Closing the dialog discards the displayed password. A password reset is available through Member accounts.

Overview shows the share of members with at least one connection, plus filtered lists of unconnected records, people with one recorded biological parent and members without accounts. Open **Activity log** separately to review administrative changes.

## Accounts and privacy

- **Member accounts → Manage** lets authorized staff change a username, reset a password or switch sign-in off and on. Review and confirm the changes. A reset generates an editable password. Copy the new credentials privately before closing the dialog. Suspension, renaming and password changes end prior sessions. The family record stays intact. Administration decides about access after a death.
- **Settings → Account** lets a member change a password or request deactivation through administration. Members can sign in on multiple devices. Changing a password keeps the device making the change signed in. For a forgotten password, contact a family administrator. There is no public signup.
- **Settings → Privacy** has separate controls for phone, email and address. Select an audience and save. For selected members, choose the recipients before saving. Use **Preview profile** to check the result as a particular relative.
- In **Family settings**, the super admin chooses the relationship types that qualify as close relatives. This affects female identity defaults and contacts set to approved close relatives. Only biological ties and current marriages qualify automatically. A member can add exceptions for her name and photo. This does not automatically grant access to close-relative contacts. A hidden family identity also hides personal profile details.
- Administrators can enable authenticator codes in **My security**. Keep the setup key private. Disabling Registry or Member accounts in **Family settings** pauses member access across the family.

## Local setup with Codex in VS Code

1. Install Node.js 24 LTS, Git and Visual Studio Code. Install the official OpenAI Codex IDE extension using https://learn.chatgpt.com/docs/ide and sign in with your intended account/workspace.
2. Clone your repository locally and extract the contents of the starter ZIP into the repository root (the folder containing .git). Do not extract into an additional nested folder. Open that root in VS Code. Keep Codex in the local workspace. Review all diffs and push manually unless explicitly authorizing Codex to push.
3. In the VS Code terminal at the root, run `npm ci`. The single lockfile and npm workspaces install both apps. Run the project checks listed below.
4. Create `backend/.env` from `backend/.env.example` on your laptop. In the Neon Console choose the existing **Connect project**, **development** branch and **neondb** database, and copy the pooled URL as DATABASE_URL and direct URL as DIRECT_URL. Never place the actual values in a prompt or Git. Do not use production credentials.
5. The existing Neon development branch has a migration ledger. Check Prisma migration status before changes. On a fresh isolated database use `npm run db:migrate:deploy`. Never reset a database to clear drift.
6. Set `frontend/.env` using its .env.example. For Android/iOS on a physical phone, use your laptop's LAN address (for example http://192.168.1.100:3000) and a trusted network; for web preview, use http://localhost:3000.
7. Start separate VS Code terminal tabs:
   ```sh
   npm run dev:backend
   ```
   ```sh
   npm run dev:mobile
   ```
   Open http://localhost:3000 for web dashboards. Expo can open a web preview or a compatible mobile development environment. Use the matching Expo SDK when setting up a physical-device development build. The connection button checks /api/v1/health; it reports unavailable until the database is reachable.

## Checks

```sh
npm run db:validate
npm run typecheck
npm run lint
npm test
npm run build
npm run build:mobile:web
```


## Project references

- AGENTS.md — standing Codex instructions
- PRODUCT_REQUIREMENTS.md — implementation baseline
- IMPLEMENTATION_PLAN.md — living development plan
- SCREEN_INVENTORY.md — screen coverage and status
- design-tokens.json — single design token source

Keep full private Figma links and original design references separately, outside the public repository; provide them to Codex in a trusted local context when needed.

## Commit and push (with owner authorization)

Inspect git status and diff. Ensure `git check-ignore backend/.env frontend/.env` confirms both are ignored, and no real data or credentials are staged. You can then use the VS Code Source Control panel to commit and push manually.

## Vercel development previews

Link this repository to two separate Vercel projects from the owner-approved account:
- Admin/API: Root Directory `backend`, Next.js framework, Node.js 24, include files outside root directory (shared tokens and workspace lock). The backend build generates the Prisma client, but never runs database migrations.
- Mobile browser preview: Root Directory `frontend`, Other framework, Node.js 24, include files outside root directory. Static Expo web output in `dist`.

The checked-in Vercel config sets install and build commands; keep one repo and lockfile. Configure `DATABASE_URL` as a Vercel Secret on the backend *development preview project only* using the pooled Neon development-branch URL. Prisma's direct URL is only needed for separately authorized migration operations, not this deployment. Set `EXPO_PUBLIC_API_URL` on the mobile preview to the deployed backend HTTPS base URL. Never put credentials in frontend environment variables. Redeploy after changing environment variables. Configure the projects to use the development branch database even if Vercel labels an automatic deployment from main “production”; these are only development preview projects, not a release to family members.

The Expo app includes secure native session storage, preferences and the shared family tree. Test the native binaries on Android and iOS before distribution.

## Elections

Open /admin#elections with Registry and Elections access. Set the required supporters under No confidence. No threshold is assumed. Create an election, set Pakistan times, save and approve the voter list, then verify self-nominations. Administrators decide adulthood. Members use Presidential elections from Home or More. Refresh to see the latest stage. Only turnout is available during voting. Certification publishes aggregate results. Exporting requires Exports access.

The current president uses an active member account at /president, with an isolated session. Access ends when the term does. A vacancy during a scheduled contest preserves its voter list and confirmed ballots.

Ballot choices are never persisted alongside member identities. The app stores participation flags and aggregate candidate counts, which are updated together. This provides application-level confidentiality. A privileged infrastructure operator observing writes could infer choices. Review that risk before a binding vote. Keep HTTP bodies, database statement parameters and personal data out of logs.

## Whole rupees

Use whole Pakistani rupees throughout the application. Enter 1500 for PKR 1,500. Enter at least PKR 1 for a donation, payment, assistance case or campaign target. The approval limit and unused amount may be zero. Both apps and the server reject fractional input.

The database stores one integer per PKR unit. The API serializes amounts as digit strings to preserve exact totals. Migration 20261229000000_whole_rupees converts existing values only if every monetary field is exactly divisible by 100. A fractional record stops the entire migration for reconciliation. Deploy the migration and matching applications together and retire older writers before recording payments.

## Welfare, Zakat and Sadaqah

Open /admin#welfare. Give trusted staff Welfare permission and, for statements, Exports. Welfare grants access to confidential requests and supporting files. Registry access controls whether an administrator can read unmasked registry names. The super admin sets one PKR limit and optional payment instructions in Fund settings. Until a limit is set, every case needs presidential approval.

The family pays outside the app. Members select a fund and payment method, submit their reference, then check My contributions. Only verified money affects balances. Administrators can also record received funds from external donors or people without sign-in. Cash requires handover details. Other verified transfers must have a unique reference for that method in the family.

Members request assistance for themselves, optionally attaching one PDF, JPEG or PNG up to 2 MB. Administrators review requests or initiate direct assistance. If the full case exceeds the limit, the serving president approves or declines it at /president. One approval covers every installment. The limit check applies before disbursement, including later payments on cases without a presidential approval if settings change. At the exact limit, administration can pay directly. Approval does not reserve funds. Record each payment only after actual disbursement. The application checks the case remainder and fund balance when posting.

Changes to posted amounts, methods or references require a correction reason. Inspect previous values under Activity log. The Excel and print/PDF statement omits donor and recipient identities, payment references, reasons and attachments. Only open supporting documents from trusted senders. File size and signature checks do not constitute malware scanning.

## Member-led fundraising

In the member app, open Fundraising and choose Start a campaign. Pick a recipient (organizer or administration), specify any external payment instructions and select the audience. Everyone in that audience can read those instructions after approval. Both the target and deadline are optional. The organizer decides when to close, including after either milestone.

Review submissions at /admin#fundraising with Fundraising permission. Registry permission governs access to restricted registry names. Administrators can approve or reject submissions. An organizer can revise a rejected submission and send it back for review. Changes to a published campaign take effect immediately. Branches include the selected ancestor and descendants. A contributor who later loses access retains a private contribution and refund history without the campaign details.

Pay outside the app, then submit the amount and anonymity choice. Anonymity hides the donor from other viewers. The organizer and authorized staff see donor labels subject to identity restrictions. Administrators can submit entries for external donors and members without accounts. The organizer checks receipt with the recipient and accepts or declines each entry. Only accepted amounts count. These campaigns have separate records from the welfare funds.

Before closing or cancelling, resolve all pending contributions. Enter the unused amount, review the proposed refunds and confirm. Shares are calculated in whole rupees across accepted gifts, grouped by registered member. External entries use one share per receipt. Leftover rupees go to the largest fractional remainders, with ties in receipt order. After returning each amount outside the app, the organizer or authorized administrator records its reference or cash details. Check existing records before making an external payment. The app cannot verify external transfers.

## Events and invitations

Open Family events from Home or More. Active members can publish a personal gathering, wedding, Janazah or other event directly. Add one or more functions with dates, times in Pakistan, venues and optional Google or Apple Maps directions. An optional JPEG or PNG invitation up to 2 MB is stored privately and shown on request. Use only content you are comfortable showing every invitee. Privacy labels do not redact text or photographs within the uploaded card.

Choose the entire biradari or a combination of branches and individuals. The server resolves active guests at publication and again after an edit. A guest selected twice gets one invitation. Organizers manage non-app guests separately. The current design takes one response per guest for the entire event. Guests can change it while any function is still upcoming. Removed guests lose access. Guests who remain invited keep their responses. Only the organizer and authorized administrators can see the guest list. Personal events can be changed or cancelled by their organizer. Administrators with Events permission publish and manage official invitations at /admin#events. Attendance downloads require Exports as well. Use Excel or the printable PDF view.

Event alerts include new invitations, changes, cancellations and optional reminders before each remaining function. Choose one day, one hour or off. Event updates and priority Janazah alerts have separate switches. Turning off a category clears its pending reminders. The in-app inbox displays the last 30 days. Device notifications carry a generic prompt. Opening one loads the invitation after sign-in and access checks.

The member web app serves /event-worker.js over HTTPS. Enable device alerts in Event alerts on a supported browser and grant permission. The server generates the web push keys on first subscription. Keep these private. The production backend schedules deliveries with the family-event-alerts Vercel Queue. Check trigger health and delivery logs after deployment. In-app alerts are driven by database timestamps even if push is unavailable. Native push requires an Expo project ID, Android FCM and iOS APNs credentials in the build service, a signed application and permission on a physical device. Never put provider secrets in the app or repository.

## Newsfeed and announcements

Open **Family updates** from Home or More. Choose **Create post**, select a category and add a message, photos or a poll. A post can include up to four JPEG or PNG images totalling 2 MB per upload. Choose your audience and identity under **Post settings**. Entire biradari covers active members. For a narrower audience, select branches, individuals or both. Membership for a selected audience is calculated upon publication and on each edit.

A member's first submission requires moderation. Use **My posts** to edit a pending post, revise and resubmit a rejected post, or remove a post. Once approved, edits go live immediately, including changes to the audience. Check names and private details in the text and images yourself. The app applies profile privacy to labels, and cannot redact what you type or photograph. Anonymous posts and the author's replies on them use an anonymous label. Authorized moderators have access to the member record label, subject to Registry permissions. Choosing **Reveal name for this post** requires explicit consent and leaves profile settings unchanged.

The author controls new comments. Members can react with Like, MashaAllah, Mubarak Ho or Ameen, edit or remove their own comments and report individual posts and comments privately. Each poll accepts one choice per member. Members may change their choice until the author closes the poll. Options lock after the first vote. Results show totals, and the viewer can see their own selection. A family poll is separate from a presidential election.

Administrators with Newsfeed permission can open **/admin#newsfeed** to approve or reject posts, review reports, remove content, manage categories, publish announcements and polls, and change official pins. The serving president can use **/president** to publish and manage their own announcements. An optional invitation link is shown only to members who already have access to that event. Changes to family records never create automatic posts.

**Announcement alerts** shows the last 30 days of official updates. Members can mark all read, delete individual alerts or opt out. Comments and reactions do not trigger alerts. Events and announcements share the device registration and delivery queue. Device prompts omit post content. Delivery opens the app and checks access again. The same browser and native push setup requirements as Events apply.

## Professional and business network

Open Professional network from Home or More in the member app. My professional profile starts private. Add occupations, professional links, education, skills and one business. Use Directory settings to choose Private, Profile only or Join directory. Save the profile after editing occupations or the business. Search works across members, skills, occupations and businesses. Business photos are private, with up to four JPEG or PNG images and a combined 2 MB limit per upload.

The family identity policy applies by default. Wider identity consent applies to the professional network and its listings. It leaves restricted family profiles and the tree unchanged. Phone, WhatsApp and email are optional. An explicitly entered work contact that matches a protected personal contact follows the personal privacy setting. Review any names, addresses and contact information in free text, photographs and linked websites before sharing.

Opportunities supports jobs and internships. Professional help supports requests for advice and specialists. These listings publish immediately and require a contact method. Members can edit, close or delete their own listings. An administrator can remove a listing. Contact actions show the destination before opening the external app.

At /admin#network, grant Professional network to maintain categories and review shared records and listings. Add Registry to edit records for people without accounts. Administrators may publish these professional profiles and work contacts directly, without a separate permission step. The family’s identity and matching contact restrictions still apply. Once an account exists, the member manages the professional profile. Add Exports for Excel or the print view with Save as PDF. The export uses the audience shared with the entire biradari, even if the administrator can edit restricted records. The family module switch controls member access.

Apply the versioned migration 20261229030000_professional_network before deploying the code to a new environment. It seeds profession and business categories for existing families. Each new family can set up its own categories.

## Member requests and complaints

Members can open My requests from Home or More. New request supports adding a relative, correcting a record, reporting a birth, marriage or death, and requesting deactivation of the signed-in account. Account settings also link to deactivation. Choose Private complaint to contact administration or the serving president. A vacancy disables the president choice. A complaint stays with its original recipient. If a new president takes office, the sender can edit and explicitly redirect a pending complaint or withdraw it.

The app stores only pending requests. Members can edit or withdraw them until a reviewer decides. Approval, rejection and withdrawal delete the submission from the application database. The app keeps no request or complaint history, outcome list, attachments or public discussion. A general activity log records which reviewer handled a queue action or checked an identity. It omits the submission reference, sender, message, request details and outcome. Database-provider recovery copies have a separate lifecycle.

At /admin#requests, grant Member requests to review complaints addressed to administration. Registry is also required for family changes. Open a record alongside the submission before deciding if you need to consult the original details. Approval opens an editor, and the administrator makes and saves changes manually. Deactivation also requires Member accounts. Approval suspends access, revokes sessions and removes registered notification devices while leaving family records intact.

The president's private inbox is at /president. The server checks the active term on every visit and decision. Only the super admin with registry access can check the sender of a pending anonymous complaint. Use Check identity in the review dialog or enter the full complaint reference from the intended reviewer under Complaint identity. A lookup does not grant access to the president's message. Anonymous authors should omit identifying details from the message itself.

The versioned migration 20261229040000_member_requests creates the pending queue. Older election clients submit through the same server-side workflow. The earlier presidential inbox was empty on the designated branch at migration time.

## Notifications

Open **Notifications** from Home or More. An unread count and a priority invitation appear on Home when applicable. **Manage** removes a notice after confirmation. Opening a notice marks it read and checks access to its destination. Events and announcements share the same read and delete state across their own screens and the notification center.

In **Settings → Notification preferences**, choose in-app and push delivery, then enable push on each device and grant the system permission. **Other alerts** includes the Janazah switch. Disabling an event category cancels its pending reminders. The two delivery channels operate independently. Device registration is shared with event and announcement alerts.

Grant **Notifications** to a trusted administrator. At /admin#notifications, choose the audience, review the message and confirm. Counts refer to eligible accounts before opt-outs. Selected branches include eligible ancestors and descendants. If the audience changes, refresh and review again. The audit log retains the actor, send reference, audience mode and count. Keep confidential information out of custom messages.

The server writes notices in the same transaction as their source. The unified inbox excludes future reminders and entries aged 30 days or more. Production queue callbacks process delivery and schedule daily expiry sweeps while rows remain. The shared queue carries identifiers and housekeeping signals. The push preview contains no message text or request outcome. An approved or rejected request yields only “A request was processed” for the active submitter. Opening it leads to My requests. The original submission stays erased.

For device acceptance use an authorized test account, opt in on a supported browser or signed native build, and send only to that test account. Check foreground, background, signed-out tap-through, mute and device removal. Expo Android and iOS delivery requires a configured EAS project and platform push credentials.

## Administration and reporting

From **Overview → All modules**, open the tools available to your role. The **Super admin** page groups independent administrators, family branding, module switches, the default identity policy and manual backups. Removing a staff member ends their sessions and clears their grants. Their disabled account and prior activity stay on record. Reassign the appropriate permissions before reactivating access.

**Reports and exports** at `/admin#reports` previews each report before download. Use **Download Excel** for an XLSX workbook or **Print / Save PDF** and select Save as PDF in the browser. The server checks permissions again when preparing a file. A family-wide pause takes precedence over individual grants.

| Report | Required permissions | Scope |
| --- | --- | --- |
| Family registry | Registry and Exports | Filter by branch and archive status. Excludes contacts and documents. Restricted records are masked. |
| Financial statements | Welfare and Exports | Fund balances and verified transactions in whole PKR without donor or recipient names. |
| Event attendance | Events and Exports | Select an event. Restricted guests and organizers stay masked even for registry staff. |
| Election results | Registry, Elections and Exports | Select a certified election. Only turnout and candidate totals are included. |
| Professional directory | Professional network and Exports | Directory listings with contact fields shared across the family. |

**Activity log** at `/admin#activity` supports paginated search by actor, action or record. Times use Pakistan time. Open **View** for the recorded changes, including prior values for welfare corrections. Staff without the Activity log grant see their own actions within their permissions. The family switch can pause that screen.

## Manual backup and recovery

Use **Super admin → Manual backup** on a trusted device. Enter the current admin password and a separate recovery passphrase of at least 16 characters. Verify the browser saved the `.tcb` file. Keep the file private, store the passphrase separately, and note the Git revision used. Loss of the passphrase prevents recovery. There is no app-managed schedule.

The encrypted snapshot contains a single family's source records, attachments, account password hashes, enrolled authenticator secrets, confidential pending cases, messages, elections, financial history and audit trail. It excludes active sessions, temporary setup grants, rate-limit counters, device registrations and push signing keys. It is sensitive even after encryption. A snapshot preserves data as it existed when created. Limit retention and retire obsolete copies, particularly when requests have since been erased.

Run the recovery tool locally from the repository root with Node.js 24, the matching source revision and dependencies installed by `npm ci`. It processes the archive in memory. Use Bash on a trusted machine. The passphrase is read from standard input. Do not put it in a command-line argument, repository or support message.

```bash
read -r -s -p "Recovery passphrase " recovery_phrase
printf '\n'
printf '%s' "$recovery_phrase" | node backend/scripts/recover.mjs --verify /private/family.tcb
unset recovery_phrase
```

To rehearse recovery, provision a **new empty PostgreSQL database** with an empty public schema and a direct connection. Keep the application disconnected from this target. The recovery tool refuses occupied targets and checks migration versions. It applies the checked-in schema, replaces only the initial seed records it just created and loads the snapshot in dependency order. A failed attempt may leave the newly provisioned schema in place. Use another empty target for a retry.

```bash
read -r -s -p "Empty destination database URL " RESTORE_DATABASE_URL
printf '\n'
export RESTORE_DATABASE_URL
read -r -s -p "Recovery passphrase " recovery_phrase
printf '\n'
printf '%s' "$recovery_phrase" | node backend/scripts/recover.mjs --restore-empty /private/family.tcb
unset recovery_phrase RESTORE_DATABASE_URL
```

Check the restored member and relationship counts, documents, fund totals, administrative sign-in and privacy before any separately authorized cutover. Review newer account suspensions, password changes, erasures and pending alerts against the snapshot. Old sessions and device subscriptions do not transfer. Sign in again and re-register devices after recovery. This tool never switches an application to the restored database.
