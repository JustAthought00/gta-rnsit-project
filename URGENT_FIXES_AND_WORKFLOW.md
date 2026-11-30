# Urgent fixes and development workflow

This document is the working checklist for securing and improving GTA together. It reflects the repository review and the read-only inspection of the live Supabase project on 15 November 2026. The live database may change, so recheck its current policies and settings before implementing a fix.

**Status:** `[ ]` not done; `[~]` in progress; `[x]` implemented and verified.

## Urgent: security and privacy

### 1. Prevent users from granting themselves faculty privileges — critical

- [x] Protect role assignment in the live database: `protect_profile_authorization` rejects ordinary-user role and profile ownership changes, including direct inserts and upserts.
- [x] Preserve normal profile saves and trusted administrator/service-role assignments. Existing moderation policies continue reading the now-protected role.
- [x] Remove the frontend role selector and role field from profile saves; update the faculty dashboard guidance (local code completed, not deployed).
- [x] Run database regression tests before and after applying the migration; all test data rolled back.
- [~] Frontend deployed to the original project. Verify the signed-in browser flows.
- [x] Replace the old accounts through the user-authorized fresh start. Provision 54 CSE directory faculty accounts and grant only the CSE HoD authority to approve future faculty in that department. See `docs/FACULTY_ONBOARDING.md`.

**Applied 15 November 2026:** `supabase/migrations/20261115124000_protect_profile_roles.sql` is recorded in live migration history. Regression checks are in `supabase/tests/profile_role_security.sql`. Details and administrator guidance: `docs/PROFILE_ROLE_SECURITY.md`.

**Validation updated 17 November 2026:** production build and TypeScript checking pass; lint has 0 errors and 17 existing warnings. Fixed the undefined `userName` references in `Home.tsx`. Database role/registry regression suites pass with all test data rolled back. Ordinary faculty API sign-in and HoD endpoint denial pass. Local browser HoD sign-in, department controls, and profile settings pass. Frontend deployment, invitation delivery, and actual password-change submission remain outstanding. The other security issues below remain open.

**Clean database verified 17 November 2026:** 54 approved and linked faculty accounts, one CSE HoD, no student accounts, no uploaded files, and no user-generated content. Old records were deleted with the user's explicit authorization to proceed without a backup. The initial shared password is stored only in `faculty-credentials.local`; change the HoD password before distributing it.

### 2. Enforce activity approval in the database — critical

- [x] Prevent an activity owner from changing their own approval status, including faculty approving their own pending events.
- [x] Preserve creation and editing; an approved event edited by its owner returns to pending. Faculty-created events can initially be published immediately, as requested.
- [x] Test student creation, attempted self-approval, faculty approval/rejection, faculty self-approval and edits after approval using rollback fixtures.
- [~] Updated event messages and review queue deployed. Verify signed-in browser flows.
- [x] Permit an organizer to request a specific faculty reviewer and enforce that selection at the database. Unassigned requests remain available to faculty generally. Local selector and queue changes still need deployment and browser verification; see `docs/EVENT_APPROVAL_PLAN.md`.

**Implemented 21 November 2026:** a live database trigger protects approval and ownership on inserts and updates. Local frontend changes hide the reviewer's own pending events and detect stale decisions. Details, verification, and rollback notes: `docs/EVENT_APPROVAL_PLAN.md`. The migration was applied without a manual backup; no existing event rows were present.

### 3. Protect profile email addresses and unapproved events — high

- [x] Hide profile emails from anonymous visitors while allowing signed-in student and faculty profiles to view them; keep faculty directory emails public. Frontend and database migration deployed to the original project on 30 November 2026. The database privacy regression passed; signed-in browser verification remains outstanding.
- [x] Restrict unapproved activities and their participant rows to the owner and faculty; approved events remain public.
- [x] Review existing frontend event queries for compatibility. Owners can see rejected events on their profile; faculty can access the review queue. Browser verification remains outstanding.
- [x] Test access using database roles and synthetic identities for anonymous visitors, the owner, another student, and faculty. Tests rolled back all fixtures.
- [x] Restrict reviews and registrations of unapproved events and verify the review policy with rollback fixtures.
- [x] Event photos use a private bucket and short-lived links. Event visibility controls access. The organizer can preview an uploaded photo before saving the event.

**Status 30 November 2026:** event and participant row visibility is protected by live RLS policies. Anonymous profile email access is blocked in the original database and the privacy regression passed. Event photos are stored privately. A scheduled worker removes photos after their event is deleted or their photo is replaced. Signed-in browser verification remains outstanding. No manual backup was taken for the production migrations. The original project had no event rows or activity photo objects at inspection time.

### 4. Enforce messaging consent and message integrity — high

- [x] Require an accepted connection before either participant can send a direct message. Only the recipient can accept or decline a pending request.
- [x] Allow recipients to mark messages as read and restrict edits to message content and identity.
- [x] Verify requests, decline and resend, acceptance, two-way messages and read receipts with temporary accounts in a rolled-back database test.
- [~] Frontend deployed. Verify the profile, skill and message-search entry points in two browser sessions.

Database migration `20261121095845_enforce_direct_message_consent.sql` is live. The updated messaging interface is local. Browser checks confirmed requests from profiles, skill pages and message search and two-way messaging after acceptance. The sender’s open chat now refreshes after acceptance through a connection status subscription. Verified with two browser sessions.

### 5. Restrict community membership lookups and review privileged functions — high

- [x] Restrict both membership lookup functions to the signed-in user's own status. Verified anonymous execute grants were removed.
- [x] Verify community listing, join requests, owner approval, and accepted members reading and posting group messages using database roles in a rolled-back transaction.
- [x] Revoked unnecessary API execution grants from security-definer trigger functions and fixed the mutable peer-matching search path. Reviewed the remaining callable functions. Community counts expose accepted-member totals, and the department approval, external-registration, and membership functions check the caller.

### 6. Check authentication configuration — high

- [x] Enabled the Before User Created hook in QA and the main project. Direct invalid-domain signup was rejected in both, and the function accepts campus-domain input. A real valid-inbox signup still needs end-to-end verification.
- [ ] Enable email confirmation and test a valid signup after configuring custom SMTP. Confirmation is currently disabled, so the signup domain check alone does not prove ownership of an RNSIT address.
- [ ] Leaked-password protection is unavailable on the current Free plan. Revisit it if the project is upgraded.

**Verified 29 November 2026:** The campus-domain hook is enabled and rejects invalid domains. Email confirmation and custom SMTP are disabled. Supabase lists leaked-password protection as a Pro feature.

## After the urgent fixes

- [x] Official clubs have one main chat under Communities. Appointed heads and authorized club faculty can create it and remove messages. Members can read and post while their appointment is active. The six-account QA check runs via `python scripts/clubs/verify.py`.
- [x] Organizers can request one named subgroup under an official club chat. Professor approval and confirmation by club leadership are required. An authorized club faculty reviewer can give both approvals together.
- [x] Registered participants can read and post from the event page. Leaving removes participant access. Editing a reviewed event pauses its subgroup until approval and club confirmation are renewed. Run `python scripts/clubs/verify_subgroups.py` against QA.
- [x] Independent event chats are implemented and verified in QA. The organizer and selected professor manage them. Migration `20261129130618_standalone_activity_chats.sql` was applied to the original project on 30 November 2026. Production browser verification remains outstanding.
- [x] Allow the relevant club head or authorized faculty to close, reopen, or permanently delete an approved activity subgroup. Closing makes it read-only. Deletion requires a reason and records the actor and time. Check the workflow using `python scripts/clubs/verify_subgroups.py`.
- [x] The organizer and selected professor can close, reopen, or delete an independent event chat. The event cleanup job deletes its chat after the event end time. These changes are tested in QA and need the standalone-chat migration on the main project.
- [x] Show the verified Faculty tag in the directory and on profiles for linked faculty registry accounts. The directory also lists their official club appointments.
- [x] Let verified faculty edit their own block, floor, room and directions. Preserve existing cabin text and show locations on the directory and profile. Run `python scripts/faculty/verify_cabins.py` against QA.
- [x] Department HoDs register official clubs and assign or remove club faculty from their department. A department HoD or that club's faculty can appoint and remove student heads.
- [x] Show club, department and role on account and profile badges. Removing the appointment removes its tag.
- [x] Club faculty and heads assign or remove member tags by confirmed student email. Run `python scripts/clubs/verify.py` from the repository root to check the retained QA accounts. Launch the QA frontend with `npm run dev -- --mode qa --port 4181`. The local account file is `club-qa-credentials.local`.
- [x] Organizers can request a review by a designated head of the event’s club. Heads cannot review their own events, another club’s events, or another reviewer’s requests. Events requesting a subgroup still go to a professor. Tested in QA and migration `20261129130916_club_head_event_review.sql` applied to the original project on 30 November 2026. Production browser verification remains outstanding.
- [x] New events require an end time. A scheduled job deletes ended events and database-linked registrations, reviews, and activity chats. Existing events without an end time remain until one is set. Registration deadlines only close registration. A scheduled worker removes associated event photo objects through the Storage API. Unused uploads that were never attached to an event may require separate cleanup.
- [ ] Verify in the browser that a connection created through message search can be opened before the first message. The local conversation list now includes connections with no messages.
- [x] Refresh skill requests through Realtime and show incoming requests and decisions in notifications, with a 30-second refresh fallback. Read state is stored per browser.
- [x] Show saved skills on the skills page and allow removing them. Verified with QA browser sessions.
- [~] The older audit is marked historical. Some of its items have since been fixed and others still need verification against this checklist.
- [ ] Improve error handling where needed, so failed or zero-row updates are not reported as successful. Verify each affected flow before changing it.

## How we will work together

### 1. Choose and describe one task

You choose the problem or feature to work on. I will inspect the relevant code and live configuration when needed, then explain the proposed behavior and any decisions that affect users. We will write acceptance criteria: specific conditions that must be true for the task to be complete.

For security-sensitive fixes, we should start with the critical items above rather than waiting for a full visual redesign.

### 2. Prepare a safe development environment

- [ ] Make sure the project has a working Node.js/npm environment and its dependencies installed.
- [ ] Establish an isolated development or test Supabase database and separate environment variables. Do not use real user data as test data unnecessarily.
- [ ] Compare the live database schema, policies, functions, and migration history with `supabase/migrations`; resolve drift before relying on migrations as the source of truth.
- [ ] Check the backup and recovery options before applying production database changes.
- [ ] Never run `scripts/seed/seed.py` against a database containing data we need to keep: its documentation says it rebuilds demo tables and can delete seeded accounts.

I will set up or inspect what is available and tell you if access, credentials, a paid service, or a product decision is actually needed. The earlier review could not run Node.js/npm checks in its environment.

### 3. Plan and write test cases

For each task, we will record the normal path, invalid input, permission failures, empty/loading/error states, and any affected existing behavior. Security tests must call the database/API as relevant roles—not just hide or click frontend buttons.

Example for activity approval:

| Test | Expected result |
| --- | --- |
| Student creates an event | Event is pending and visible to its owner and authorized moderators |
| Student attempts to approve it through the API | The database denies the status change |
| Authorized faculty approves it | The event becomes visible under the agreed publication rules |
| Anonymous visitor requests pending events | Pending event details are not returned |
| Existing approved event is edited | Behavior matches the agreed reapproval rules |

Use unit, component/integration, database authorization, and end-to-end tests where they provide meaningful coverage. Start with the critical paths instead of attempting to test everything at once. The existing `scripts/seed/verify.py` contains useful checks, but it does not replace permission and feature tests.

### 4. Implement and review

I will make the code and any required database migration in a small, reviewable change. We will keep authorization in trusted database/server controls, provide clear loading and error states, and document any impact on existing users or data. Schema changes should be reproducible from versioned migrations and tested in the isolated environment first.

### 5. Verify before release

- [ ] Run the relevant automated tests, including role-based database/API tests for security changes.
- [ ] Run lint, TypeScript checking, and a production build.
- [ ] Test the important user journey, including error states and mobile layout when relevant.
- [ ] Review the change, migration, data compatibility, and rollback or recovery plan.
- [ ] For database changes, inspect Supabase security advisors and verify the resulting policies and grants.

I will report what passed, what could not be checked, and any remaining risk. A task is complete only when its acceptance criteria and appropriate checks pass.

### 6. Release and check the result

Once the change is ready, we will coordinate the database migration and frontend deployment so the versions remain compatible. After release, we will verify the live user journey and inspect relevant errors. Production changes should follow the permissions and approvals applicable at the time.

## Restructuring direction

The website is a React/Vite application whose browser calls Supabase Auth, PostgreSQL, Storage, and Realtime directly. The current components often combine screens, authentication checks, database queries, and business logic. After the urgent security fixes and test setup, restructure **one feature at a time**:

1. Choose a bounded feature, such as bookmarks or skills.
2. Add tests around its current and desired behavior.
3. Separate presentation, feature logic, and Supabase data access where useful.
4. Keep security-sensitive rules in database policies or trusted server-side code.
5. Verify the feature before moving to activities, profiles, messaging, and communities.

This is a working plan, not a promise of a full rewrite or a final folder layout. We can adjust it as we learn more.
