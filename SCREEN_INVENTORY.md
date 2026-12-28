# Master screen implementation tracker

Design reference: owner-held Figma. IDs match the agreed 345 destination inventory (203 member, 127 admin, 15 president). This public-safe index omits private Figma URLs and sample record values. See individual implementation states. Owner acceptance is pending. Update route, status and test evidence for each feature.

All financial screens use whole PKR, including the approval limit, refund preview and statement exports. All amounts shown on the member, admin and president screens share this rule.

| ID | Screen / state | Status | Route / tests |
|---|---|---|---|
| M001 | Sign in | Implemented | Member app → Sign in (web verified, device review pending) |
| M002 | Reset your password | Implemented | Member app → Sign in (web verified, device review pending) |
| M003 | Sign-in failed | Implemented | Member app → Sign in (web verified, device review pending) |
| M004 | Account suspended | Implemented | Member app → Sign in (web verified, device review pending) |
| M005 | Member home | Implemented | Home → enabled modules, notifications and family shortcuts |
| M006 | More | Implemented | More → enabled modules, family profiles, privacy and settings |
| M007 | Shajra-e-Nasab | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M008 | Shajra-e-Nasab | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M009 | Shajra-e-Nasab | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M010 | Paternal lineage | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M011 | Arrange layout | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M012 | Arrange layout | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M013 | Dialog • Reset arrangement? | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M014 | Dialog • Tree options | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M015 | Export tree | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M016 | Print preview | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M017 | Find a member | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M018 | No relatives found | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M019 | Family branches | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M020 | Dialog • Khalid Tiwana | Implemented | Tree → member card → quick profile, center, expand, view full profile or find relationships |
| M021 | Khalid Tiwana | Implemented | Member app → Tree → View profile (web verified, device review pending) |
| M022 | Life timeline | Implemented | Member app → Tree → View profile (web verified, device review pending) |
| M023 | Nadia Begum | Implemented | Member app → Tree → View profile (web verified, device review pending) |
| M024 | Hassan Tiwana | Implemented | Member app → Tree → View profile (web verified, device review pending) |
| M025 | Daughter of Rashid Tiwana | Implemented | Tree → restricted profile → View family connections · privacy mask preserved |
| M026 | Find a relationship | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M027 | Dialog • Choose a member | Implemented | Find relationship → First or Second member → search or filter ancestors |
| M028 | First cousins | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M029 | Another connection | Implemented | Explore family tree (web tested, native bundles exported, device check pending) |
| M030 | Presidential election | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M031 | Self-nomination | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M032 | Nomination submitted | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M033 | Candidates | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M034 | Ahmed Tiwana | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M035 | Khalid Tiwana | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M036 | Secret ballot | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M037 | Dialog • Vote for Ahmed Tiwana? | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M038 | Dialog • Vote for Khalid Tiwana? | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M039 | Vote recorded | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M040 | Election turnout | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M041 | Voting unavailable | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M042 | Voting has closed | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M043 | Certified results | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M044 | Elected unopposed | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M045 | No confidence | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M046 | Dialog • Support this motion? | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M047 | Early election initiated | Implemented | Member → Presidential elections (English and Roman Urdu) |
| M048 | Welfare funds | Implemented | Member → Welfare funds · English and Roman Urdu |
| M049 | Zakat fund | Implemented | Member → Welfare funds · English and Roman Urdu |
| M050 | Sadaqah fund | Implemented | Member → Welfare funds · English and Roman Urdu |
| M051 | General welfare | Implemented | Member → Welfare funds · English and Roman Urdu |
| M052 | Contributors | Implemented | Member → Welfare funds · English and Roman Urdu |
| M053 | Payment method | Implemented | Member → Welfare funds · English and Roman Urdu |
| M054 | Bank transfer | Implemented | Member → Welfare funds · English and Roman Urdu |
| M055 | JazzCash | Implemented | Member → Welfare funds · English and Roman Urdu |
| M056 | Easypaisa | Implemented | Member → Welfare funds · English and Roman Urdu |
| M057 | Cash contribution | Implemented | Member → Welfare funds · English and Roman Urdu |
| M058 | Record contribution | Implemented | Member → Welfare funds · English and Roman Urdu · whole PKR |
| M059 | Anonymous contribution | Implemented | Member → Welfare funds · English and Roman Urdu · whole PKR |
| M060 | Awaiting verification | Implemented | Member → Welfare funds · English and Roman Urdu |
| M061 | My contributions | Implemented | Member → Welfare funds · English and Roman Urdu |
| M062 | Request assistance | Implemented | Member → Welfare funds · English and Roman Urdu |
| M063 | Dialog • Supporting document | Implemented | Member → Welfare funds · English and Roman Urdu |
| M064 | Dialog • Submit private request? | Implemented | Member → Welfare funds · English and Roman Urdu · whole PKR |
| M065 | My assistance requests | Implemented | Member → Welfare funds · English and Roman Urdu |
| M066 | Assistance payments | Implemented | Member → Welfare funds · English and Roman Urdu |
| M067 | Fundraising | Implemented | Member → Fundraising · English and Roman Urdu |
| M068 | Education support | Implemented | Member → Fundraising · English and Roman Urdu |
| M069 | New campaign | Implemented | Member → Fundraising · English and Roman Urdu · whole PKR |
| M070 | Dialog • Contribution recipient | Implemented | Member → Fundraising · English and Roman Urdu |
| M071 | Campaign audience | Implemented | Member → Fundraising · English and Roman Urdu |
| M072 | Choose branches | Implemented | Member → Fundraising · English and Roman Urdu |
| M073 | Choose members | Implemented | Member → Fundraising · English and Roman Urdu |
| M074 | Review campaign | Implemented | Member → Fundraising · English and Roman Urdu |
| M075 | Awaiting approval | Implemented | Member → Fundraising · English and Roman Urdu |
| M076 | Record contribution | Implemented | Member → Fundraising · English and Roman Urdu · whole PKR |
| M077 | Pending acceptance | Implemented | Member → Fundraising · English and Roman Urdu |
| M078 | Contributors | Implemented | Member → Fundraising · English and Roman Urdu |
| M079 | Comments | Implemented | Member → Fundraising · English and Roman Urdu |
| M080 | Comments | Implemented | Member → Fundraising · English and Roman Urdu |
| M081 | My campaigns | Implemented | Member → Fundraising · English and Roman Urdu |
| M082 | Education support | Implemented | Member → Fundraising · English and Roman Urdu |
| M083 | Dialog • Confirm contribution? | Implemented | Member → Fundraising · English and Roman Urdu |
| M084 | Contribution recorded | Implemented | Member → Fundraising · English and Roman Urdu |
| M085 | Edit campaign | Implemented | Member → Fundraising · English and Roman Urdu |
| M086 | Dialog • Change audience | Implemented | Member → Fundraising · English and Roman Urdu |
| M087 | Dialog • Close campaign? | Implemented | Member → Fundraising · English and Roman Urdu · whole PKR |
| M088 | Dialog • Cancel campaign? | Implemented | Member → Fundraising · English and Roman Urdu |
| M089 | Proportional refunds | Implemented | Member → Fundraising · English and Roman Urdu · whole PKR |
| M090 | Campaign closed | Implemented | Member → Fundraising · English and Roman Urdu |
| M091 | Family events | Implemented | Member → Family events · English and Roman Urdu |
| M092 | Family gathering | Implemented | Member → Family events · English and Roman Urdu |
| M093 | Wedding invitation | Implemented | Member → Family events · English and Roman Urdu |
| M094 | Invitation card | Implemented | Member → Family events · English and Roman Urdu |
| M095 | Directions | Implemented | Member → Family events · English and Roman Urdu |
| M096 | Dialog • Will you attend? | Implemented | Member → Family events · English and Roman Urdu |
| M097 | Attending | Implemented | Member → Family events · English and Roman Urdu |
| M098 | Maybe attending | Implemented | Member → Family events · English and Roman Urdu |
| M099 | Unable to attend | Implemented | Member → Family events · English and Roman Urdu |
| M100 | Dialog • Event reminder | Implemented | Member → Family events · English and Roman Urdu |
| M101 | Past events | Implemented | Member → Family events · English and Roman Urdu |
| M102 | Create event | Implemented | Member → Family events · English and Roman Urdu |
| M103 | Add function | Implemented | Member → Family events · English and Roman Urdu |
| M104 | Event functions | Implemented | Member → Family events · English and Roman Urdu |
| M105 | Dialog • Invitation image | Implemented | Member → Family events · English and Roman Urdu |
| M106 | Invite guests | Implemented | Member → Family events · English and Roman Urdu |
| M107 | Branch invitations | Implemented | Member → Family events · English and Roman Urdu |
| M108 | Individual invitations | Implemented | Member → Family events · English and Roman Urdu |
| M109 | Publish invitation | Implemented | Member → Family events · English and Roman Urdu |
| M110 | My events | Implemented | Member → Family events · English and Roman Urdu |
| M111 | Guest responses | Implemented | Member → Family events · English and Roman Urdu |
| M112 | Edit event | Implemented | Member → Family events · English and Roman Urdu |
| M113 | Dialog • Cancel event? | Implemented | Member → Family events · English and Roman Urdu |
| M114 | Event cancelled | Implemented | Member → Family events · English and Roman Urdu |
| M115 | Janazah notification | Implemented | Member → Family events · English and Roman Urdu · physical push pending |
| M116 | Family updates | Implemented | Member → Family updates · English and Roman Urdu |
| M117 | Family announcement | Implemented | Member → Family updates · English and Roman Urdu |
| M118 | Graduation news | Implemented | Member → Family updates · English and Roman Urdu |
| M119 | Dialog • React to this post | Implemented | Member → Family updates · English and Roman Urdu |
| M120 | Reaction added | Implemented | Member → Family updates · English and Roman Urdu |
| M121 | Comments | Implemented | Member → Family updates · English and Roman Urdu |
| M122 | Comments | Implemented | Member → Family updates · English and Roman Urdu |
| M123 | Edit comment | Implemented | Member → Family updates · English and Roman Urdu |
| M124 | Dialog • Delete comment? | Implemented | Member → Family updates · English and Roman Urdu |
| M125 | Dialog • Report content? | Implemented | Member → Family updates · English and Roman Urdu |
| M126 | Report received | Implemented | Member → Family updates · English and Roman Urdu |
| M127 | Family poll | Implemented | Member → Family updates · English and Roman Urdu |
| M128 | Poll results | Implemented | Member → Family updates · English and Roman Urdu |
| M129 | Create a post | Implemented | Member → Family updates · English and Roman Urdu |
| M130 | Dialog • Add images | Implemented | Member → Family updates · English and Roman Urdu |
| M131 | Create poll | Implemented | Member → Family updates · English and Roman Urdu |
| M132 | Post settings | Implemented | Member → Family updates · English and Roman Urdu |
| M133 | Comments disabled | Implemented | Member → Family updates · English and Roman Urdu |
| M134 | Dialog • Author identity | Implemented | Member → Family updates · English and Roman Urdu |
| M135 | Dialog • Reveal your name? | Implemented | Member → Family updates · English and Roman Urdu |
| M136 | Dialog • Who can see this? | Implemented | Member → Family updates · English and Roman Urdu |
| M137 | Select branches | Implemented | Member → Family updates · English and Roman Urdu |
| M138 | Select people | Implemented | Member → Family updates · English and Roman Urdu |
| M139 | Pending approval | Implemented | Member → Family updates · English and Roman Urdu |
| M140 | My posts | Implemented | Member → Family updates · English and Roman Urdu |
| M141 | Edit post | Implemented | Member → Family updates · English and Roman Urdu |
| M142 | Dialog • Delete post? | Implemented | Member → Family updates · English and Roman Urdu |
| M143 | Professional network | Implemented | Member → Professional network · English and Roman Urdu |
| M144 | Find professionals | Implemented | Member → Professional network · English and Roman Urdu |
| M145 | Khalid Tiwana | Implemented | Member → Professional network · English and Roman Urdu |
| M146 | Dialog • Shared contact details | Implemented | Member → Professional network · English and Roman Urdu |
| M147 | External contact | Implemented | Member → Professional network · English and Roman Urdu |
| M148 | Family academy | Implemented | Member → Professional network · English and Roman Urdu |
| M149 | Professional details | Implemented | Member → Professional network · English and Roman Urdu |
| M150 | Add occupation | Implemented | Member → Professional network · English and Roman Urdu |
| M151 | Dialog • Directory participation | Implemented | Member → Professional network · English and Roman Urdu |
| M152 | Edit business | Implemented | Member → Professional network · English and Roman Urdu |
| M153 | Business details | Implemented | Member → Professional network · English and Roman Urdu |
| M154 | Opportunities | Implemented | Member → Professional network · English and Roman Urdu |
| M155 | Teaching position | Implemented | Member → Professional network · English and Roman Urdu |
| M156 | Internship | Implemented | Member → Professional network · English and Roman Urdu |
| M157 | New opportunity | Implemented | Member → Professional network · English and Roman Urdu |
| M158 | Professional help | Implemented | Member → Professional network · English and Roman Urdu |
| M159 | Ask for help | Implemented | Member → Professional network · English and Roman Urdu |
| M160 | My requests | Implemented | Member → My requests · English and Roman Urdu |
| M161 | Request category | Implemented | Member → My requests · English and Roman Urdu |
| M162 | Add a relative | Implemented | Member → My requests · English and Roman Urdu |
| M163 | Correct a record | Implemented | Member → My requests · English and Roman Urdu |
| M164 | Report a life event | Implemented | Member → My requests · English and Roman Urdu |
| M165 | Dialog • Request deactivation? | Implemented | Member → My requests · English and Roman Urdu |
| M166 | Pending requests | Implemented | Member → My requests · English and Roman Urdu |
| M167 | Edit request | Implemented | Member → My requests · English and Roman Urdu |
| M168 | Dialog • Withdraw request? | Implemented | Member → My requests · English and Roman Urdu |
| M169 | Request history | Removed | Owner decision · resolved and withdrawn submissions are erased |
| M170 | Request approved | Removed | Owner decision · resolved and withdrawn submissions are erased |
| M171 | Private complaint | Implemented | Member → My requests · English and Roman Urdu |
| M172 | Dialog • Complaint identity | Implemented | Member → My requests · English and Roman Urdu |
| M173 | Complaint submitted | Implemented | Member → My requests · English and Roman Urdu |
| M174 | Notifications | Implemented | Member → Notifications · English and Roman Urdu · physical push pending |
| M175 | All caught up | Implemented | Member → Notifications · English and Roman Urdu · physical push pending |
| M176 | Manage notifications | Implemented | Member → Notifications · English and Roman Urdu · physical push pending |
| M177 | Dialog • Delete notification? | Implemented | Member → Notifications · English and Roman Urdu · physical push pending |
| M178 | Notification preferences | Implemented | Member → Notifications → Preferences · English and Roman Urdu · physical push pending |
| M179 | Other alerts | Implemented | Member → Notifications → Preferences · English and Roman Urdu · physical push pending |
| M180 | Priority alerts off | Implemented | Member → Notifications → Preferences · English and Roman Urdu · physical push pending |
| M181 | My profile | Implemented | Member app → Profile → My professional profile |
| M182 | Edit profile | Implemented | Member app → Profile (web verified, device review pending) |
| M183 | Settings | Implemented | Settings → Notification preferences, account, language and appearance |
| M184 | Account | Implemented | Settings → Account → username, status, change password and request deactivation |
| M185 | Change password | Implemented | Settings → Account → Change password · other sessions end on save |
| M186 | Privacy | Implemented | Settings → Privacy · separate contact audiences and preview |
| M187 | Name and photo | Implemented | Member app → Settings (web verified, device review pending) |
| M188 | Additional relatives | Implemented | Member app → Settings (web verified, device review pending) |
| M189 | Dialog • Show name and photo? | Implemented | Member app → Settings (web verified, device review pending) |
| M190 | Dialog • Who can see this? | Implemented | Settings → Privacy → phone, email or address · Save, Cancel or choose members |
| M191 | Preview profile | Implemented | Settings → Privacy → Preview profile → choose relative |
| M192 | Preview profile | Implemented | Preview profile → filtered identity, contacts and professional information |
| M193 | Language | Implemented | Member app → Settings (web verified, device review pending) |
| M194 | Assalam-o-Alaikum, Ali | Implemented | Member app → Settings (web verified, device review pending) |
| M195 | Appearance | Implemented | Member app → Settings (web verified, device review pending) |
| M196 | Assalam-o-Alaikum, Ali | Implemented | Member app → Settings (web verified, device review pending) |
| M197 | Dialog • Sign out? | Implemented | Member app → Settings (web verified, device review pending) |
| M198 | Loading your family | Implemented | Startup → family loading state during session restore |
| M199 | Connection lost | Implemented | Startup → connection lost → retry read-only restore or return to sign-in |
| M200 | No invitations yet | Implemented | Member → Family events · English and Roman Urdu |
| M201 | Access restricted | Implemented | Member access paused → contact administration and return to sign-in |
| M202 | Module unavailable | Implemented | Unavailable section → back to Home · disabled modules hidden on refresh |
| M203 | Session expired | Implemented | Expired or revoked session → clear member view and return to sign-in |
| A001 | Administration | Implemented | /admin#overview (owner review pending) |
| A002 | Verification code | Implemented | /admin#overview (owner review pending) |
| A003 | Overview | Implemented | Overview → connection coverage and filtered registry shortcuts. Full audit history remains under Activity log. |
| A004 | Administration modules | Implemented | Overview → All modules · authorized destinations |
| A005 | Family registry | Implemented | Family registry → Add relative or Manage connections on a member row |
| A006 | Khalid Tiwana | Implemented | Member record → Add relative and Manage connections |
| A007 | New family member | Implemented | New family member or Add relative → Create new |
| A008 | Date precision | Implemented | /admin#registry (owner review pending) |
| A009 | Exact date | Implemented | /admin#registry (owner review pending) |
| A010 | Approximate year | Implemented | /admin#registry (owner review pending) |
| A011 | Relationships | Implemented | Manage connections → Edit connection, follow a linked relative or unlink with confirmation |
| A012 | Choose parents | Implemented | Add relative → Parent or Child, optional second parent and siblings through shared parents |
| A013 | Search registry | Implemented | Add relative → Connect existing → Search relatives |
| A014 | Marriage history | Implemented | /admin#registry (owner review pending) |
| A015 | Additional marriage | Implemented | /admin#registry (owner review pending) |
| A016 | Child relationship | Implemented | /admin#registry (owner review pending) |
| A017 | Relationship type | Implemented | /admin#registry (owner review pending) |
| A018 | Account optional | Implemented | Member access → optional sign-in with editable credentials and copy after save |
| A019 | Edit member | Implemented | /admin#registry (owner review pending) |
| A020 | Dialog • Name and photograph | Implemented | /admin#registry (owner review pending) |
| A021 | Life events | Implemented | Family registry → member → Life events · birth, marriage, divorce and death |
| A022 | Record death | Implemented | /admin#registry (owner review pending) |
| A023 | Restricted documents | Implemented | /admin#registry (owner review pending) |
| A024 | Add document | Implemented | /admin#registry (owner review pending) |
| A025 | Document preview | Implemented | /admin#registry (owner review pending) |
| A026 | Dialog • Archive this person? | Implemented | /admin#registry (owner review pending) |
| A027 | Archived records | Implemented | /admin#registry (owner review pending) |
| A028 | Registry tree | Implemented | Registry tree → quick profile → Add relative or Manage connections |
| A029 | Founding ancestors | Implemented | /admin#registry (owner review pending) |
| A030 | Dialog • Export family records | Implemented | /admin#registry (owner review pending) |
| A031 | Member accounts | Implemented | /admin#accounts · search, filter and manage access |
| A032 | Create account | Implemented | Member accounts → Create account → copy sign-in details |
| A033 | Member access | Implemented | Member accounts → Manage → review and confirm changes |
| A034 | Dialog • Reset password? | Implemented | Manage → Reset password → review → confirm → copy new credentials |
| A035 | Edit username | Implemented | Manage → Username → review and confirm |
| A036 | Dialog • Suspend access? | Implemented | Manage → Allow sign-in off → confirm suspension |
| A037 | Dialog • Reactivate account? | Implemented | Manage → Allow sign-in on → confirm reactivation |
| A038 | Administrator security | Implemented | /admin#security · change password and optional two-factor setup |
| A039 | Verification setup | Implemented | My security → Set up authenticator → verify six-digit code |
| A040 | Presidential elections | Implemented | /admin#elections · schedule, voting, certification or history |
| A041 | Schedule election | Implemented | /admin#elections · schedule, voting, certification or history |
| A042 | Early election | Implemented | /admin#elections · schedule, voting, certification or history |
| A043 | Voter eligibility | Implemented | /admin#elections · schedule, voting, certification or history |
| A044 | Select eligible voters | Implemented | /admin#elections · schedule, voting, certification or history |
| A045 | Dialog • Approve voter list? | Implemented | /admin#elections · schedule, voting, certification or history |
| A046 | Self-nominations | Implemented | /admin#elections · schedule, voting, certification or history |
| A047 | Candidate eligibility | Implemented | /admin#elections · schedule, voting, certification or history |
| A048 | Turnout | Implemented | /admin#elections · schedule, voting, certification or history |
| A049 | Certify results | Implemented | /admin#elections · schedule, voting, certification or history |
| A050 | Dialog • Unopposed candidate | Implemented | /admin#elections · schedule, voting, certification or history |
| A051 | Elders’ decision | Implemented | /admin#elections · schedule, voting, certification or history |
| A052 | Outcome pending | Implemented | /admin#elections · schedule, voting, certification or history |
| A053 | Certified election | Implemented | /admin#elections · schedule, voting, certification or history |
| A054 | Dialog • Aggregate results only | Implemented | /admin#elections · schedule, voting, certification or history |
| A055 | Confidential support | Implemented | /admin#elections · schedule, voting, certification or history |
| A056 | Early election started | Implemented | /admin#elections · schedule, voting, certification or history |
| A057 | Welfare ledger | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements · whole PKR |
| A058 | Fund categories | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A059 | Fund category | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A060 | Contributions | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A061 | Payment review | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A062 | Record contribution | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements · whole PKR |
| A063 | Member donation | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A064 | External donation | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A065 | Correct transaction | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements · whole PKR |
| A066 | Confidential requests | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A067 | Assistance review | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A068 | Installments | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A069 | Direct assistance | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A070 | Record disbursement | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements · whole PKR |
| A071 | Payment recorded | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A072 | Awaiting president | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A073 | Insufficient funds | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements |
| A074 | Approval limit | Implemented | /admin#welfare · ledger, contributions, assistance, settings and statements · whole PKR |
| A075 | Campaign approvals | Implemented | /admin#fundraising · Fundraising permission |
| A076 | Campaign review | Implemented | /admin#fundraising · Fundraising permission |
| A077 | Published campaign | Implemented | /admin#fundraising · Fundraising permission |
| A078 | Manual contribution | Implemented | /admin#fundraising · Fundraising permission · whole PKR |
| A079 | Events | Implemented | /admin#events · Events permission |
| A080 | Official invitation | Implemented | /admin#events · Events permission |
| A081 | Additional function | Implemented | /admin#events · Events permission |
| A082 | Event audience | Implemented | /admin#events · Events permission |
| A083 | Official event | Implemented | /admin#events · Events permission |
| A084 | Dialog • Cancel invitation? | Implemented | /admin#events · Events permission |
| A085 | Priority invitation | Implemented | /admin#events · Events permission |
| A086 | Guest responses | Implemented | /admin#events · Events permission · Exports for Excel and PDF |
| A087 | Newsfeed moderation | Implemented | /admin#newsfeed · Newsfeed permission |
| A088 | Review post | Implemented | /admin#newsfeed · Newsfeed permission |
| A089 | Review poll | Implemented | /admin#newsfeed · Newsfeed permission |
| A090 | Member reports | Implemented | /admin#newsfeed · Newsfeed permission |
| A091 | Dialog • Remove content? | Implemented | /admin#newsfeed · Newsfeed permission |
| A092 | Official announcement | Implemented | /admin#newsfeed · Newsfeed permission |
| A093 | Create poll | Implemented | /admin#newsfeed · Newsfeed permission |
| A094 | Categories | Implemented | /admin#newsfeed · Newsfeed permission · newsfeed categories. /admin#network · profession and business categories |
| A095 | Edit category | Implemented | /admin#newsfeed · Newsfeed permission |
| A096 | Professional records | Implemented | /admin#network · Professional network · Registry for offline edits |
| A097 | Professional profile | Implemented | /admin#network · Professional network · Registry for offline edits |
| A098 | Add profession | Implemented | /admin#network · Professional network · Registry for offline edits |
| A099 | Business record | Implemented | /admin#network · Professional network · Registry for offline edits |
| A100 | Dialog • Directory export | Implemented | /admin#network · Professional network + Exports |
| A101 | Shared requests | Implemented | /admin#requests · shared queue, manual registry edits and private complaints |
| A102 | Registry correction | Implemented | /admin#requests · shared queue, manual registry edits and private complaints |
| A103 | Confidential complaint | Implemented | /admin#requests · shared queue, manual registry edits and private complaints |
| A104 | Custom notification | Implemented | Admin → Notifications · /admin#notifications |
| A105 | Choose branches | Implemented | Admin → Notifications · /admin#notifications |
| A106 | Choose recipients | Implemented | Admin → Notifications · /admin#notifications |
| A107 | Dialog • Send notification? | Implemented | Admin → Notifications · /admin#notifications |
| A108 | Reports and exports | Implemented | /admin#reports · permission-filtered list of five report types |
| A109 | Financial statements | Implemented | Reports → Financial statements or Welfare → Statements · whole PKR |
| A110 | Export preview | Implemented | Reports → Preview report → Download Excel or Print / Save PDF |
| A111 | Activity log | Implemented | /admin#activity · searchable and paginated by permitted actions |
| A112 | Change details | Implemented | Activity log → View · actor, record, PKT timestamp and available prior values |
| A113 | Super admin | Implemented | /admin#super · staff, branding, availability, identity policy and recovery |
| A114 | Administrators | Implemented | /admin#admins · independent administrators and disabled accounts |
| A115 | New administrator | Implemented | Administrators → New administrator |
| A116 | Module permissions | Implemented | Administrators → Edit → Module permissions |
| A117 | Other permissions | Implemented | Administrators → Edit → Other permissions · accounts, documents, exports and activity |
| A118 | Dialog • Remove administrator? | Implemented | Administrators → Remove → Remove access · immediate session revocation with history retained |
| A119 | Family branding | Implemented | Super admin → Family branding · name and logo in admin and authenticated member app |
| A120 | Module availability | Implemented | Super admin → Module availability · pause and resume per family |
| A121 | Dialog • Disable selected module? | Implemented | Family settings → Save settings → confirm newly disabled modules |
| A122 | Default identity policy | Implemented | Family settings → Default identity policy · super admin only |
| A123 | Manual backup | Implemented | /admin#backup · current owner password and separate recovery passphrase |
| A124 | Backup created | Implemented | Backup created → encrypted file, size and Download again · isolated restore tested |
| A125 | Restricted actions | Implemented | /admin#archives and /admin#requests · restricted actions |
| A126 | Dialog • Permanently delete? | Implemented | /admin#archives (owner review pending) |
| A127 | Complaint identity | Implemented | /admin#requests · super admin identity lookup for pending complaints |
| P001 | President sign-in | Implemented | /president · restricted sign-in, term and private inbox |
| P002 | President dashboard | Implemented | /president · restricted sign-in, term, private inbox, welfare approvals and official announcements |
| P003 | Disbursement approvals | Implemented | /president · Welfare approvals and confidential cases |
| P004 | Review payment | Implemented | /president · Welfare approvals and confidential cases · whole PKR |
| P005 | Supporting document | Implemented | /president · Welfare approvals and confidential cases |
| P006 | Dialog • Approve payment? | Implemented | /president · Welfare approvals and confidential cases |
| P007 | Dialog • Decline payment? | Implemented | /president · Welfare approvals and confidential cases |
| P008 | Decision recorded | Implemented | /president · Welfare and private complaint decisions |
| P009 | Confidential assistance | Implemented | /president · Welfare approvals and confidential cases |
| P010 | Private complaints | Implemented | /president · private complaints and decisions during the active term |
| P011 | Complaint to president | Implemented | /president · private complaints and decisions during the active term |
| P012 | Official announcements | Implemented | /president · official announcements during an active term |
| P013 | New announcement | Implemented | /president · official announcements during an active term |
| P014 | Pinned announcement | Implemented | /president · official announcements during an active term |
| P015 | Announcement published | Implemented | /president · official announcements during an active term |
