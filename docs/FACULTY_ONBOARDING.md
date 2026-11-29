# CSE faculty onboarding

Updated 17 November 2026. Supabase project: `ylliuejawkswxnzfyiym`.

## Current state

- The user-approved fresh start removed the previous accounts, their dependent content, and uploaded files. The user chose to proceed without a backup after learning that the Free plan had no project backup available.
- Created 54 Auth accounts from the published addresses in the [RNSIT CSE staff directory](https://www.rnsit.ac.in/cse/cse-staff/), captured on 15 November 2026 in `config/cse-faculty-directory.json`. People without a published email were not assigned guessed addresses. The source list includes two teaching assistants.
- All 54 accounts have a linked registry entry, a `teacher` profile, and a faculty directory entry. Department authority is `CSE`.
- Only `hod.cse@rnsit.ac.in` has HoD authority. Associate heads have ordinary faculty access.
- Verified 54 Auth users, 54 faculty profiles, 54 teacher directory entries, 54 linked registry rows, one HoD, zero students, zero uploaded objects, zero user-content rows, and zero account-link mismatches.
- Database migration and `faculty-admin` Edge Function are live. The updated frontend is implemented and locally browser-tested; it has **not been deployed**.

## Initial sign-in

Faculty sign in with their exact directory email and the initial shared password stored in the local, ignored `faculty-credentials.local` file. The password is not included in this document or the frontend. Accounts were created through Supabase's supported Auth Admin API with email confirmation set administratively; this did not send invitation messages or prove mailbox possession.

The user explicitly selected one shared initial password. Anyone who knows it can sign in as another faculty member, including the HoD, until that account's password is changed. Change the HoD password before distributing the shared password. After deploying the frontend, faculty can use **Manage Profile → Change password** to choose a personal password of at least 12 characters. First-login password changes are encouraged but not enforced.

## How a HoD adds future faculty

1. Sign in as the registered HoD and open `/manage`.
2. Verify the teacher's identity and enter their full name and institutional email.
3. Select **Approve faculty**. The database derives the department from the HoD's protected registry record. The caller cannot supply another department or grant HoD authority.
4. Select **Send setup invitation**. The authenticated Edge Function rechecks the HoD, target department, and approval before calling the Admin API and linking the account.
5. The teacher follows the invitation and sets a personal password in profile settings.

Approval and invitation are separate so a failed email send does not erase approval. If an account already exists or activation fails after invitation, a project administrator must review and repair the linkage; do not create duplicate accounts. HoD assignments and department transfers remain project-administrator operations.

**Before relying on invitations:** confirm Supabase's Site URL/allowed redirect URLs and SMTP configuration for the deployed frontend, then test delivery to an authorized recipient. Real invitation delivery was not tested and no faculty email was sent during this work.

## Security and implementation

- `faculty_registry` is the authority for approved identities, departments, and HoD status. Editable profile fields and `user_metadata` are not authorization inputs.
- Authenticated users can read only their own registry row. They cannot insert, update, or delete registry rows directly.
- `approve_department_faculty` is intentionally callable by authenticated users but checks HoD authority internally. It creates ordinary faculty approvals only. Its Security Advisor warning about authenticated SECURITY DEFINER execution is expected and must be considered alongside that check.
- `activate_faculty` is executable only by `service_role`; it verifies the Auth email before linking and setting the teacher role.
- `faculty-admin` validates the access token, the HoD registry/email, department, and approving user. Platform JWT verification remains enabled.
- Existing profile role protections stop students from promoting themselves through direct updates, inserts, upserts, or editable signup metadata.
- `scripts/faculty/.env.local` contains the existing server credential with owner-only permissions. It is ignored and never uses a `VITE_` prefix. The incorrectly named user-supplied key file was left intact and restricted to owner-only access.
- `scripts/faculty/provision.py` preflights the reviewed email set and existing identities, uses the supported Admin API, and preserves existing passwords on rerun. Rerunning also reapplies registry profile/directory values, so it is an initial provisioning/repair tool, not a routine synchronization job.

## Verification performed

- Both SQL regression suites passed on the live project and rolled back all synthetic records: `supabase/tests/profile_role_security.sql` and `supabase/tests/faculty_registry_security.sql`.
- Ordinary faculty password sign-in succeeded; profile and registry reads returned the expected role/department and only that faculty's registry row. Calling the HoD invitation endpoint as ordinary faculty returned HTTP 403. The test session was signed out.
- Browser sign-in as HoD succeeded against the local frontend and live backend. `/manage` displayed CSE faculty administration and an empty event queue. Profile settings displayed the faculty role, CSE department, and password-change controls without console errors. Signed out afterward.
- Production build and TypeScript checking passed. Lint: zero errors, 17 existing warnings. Build still warns about bundle size and stale browser compatibility data.
- No real account password was changed during verification. Password change submission and invitation email delivery remain untested end to end.
- Existing Security Advisor findings remain: mutable search path on `match_peers`, eight anonymous-executable SECURITY DEFINER functions, and disabled leaked-password protection. See the [function permissions guidance](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) and [password protection guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Next work

1. Deploy the updated frontend, verify the deployed login/profile flows, and validate invitation configuration and delivery.
2. Replace the HoD shared password before wider distribution.
3. Continue the urgent checklist with database enforcement of activity approval, then profile/event privacy and messaging permissions.
4. Normalize department display names and department codes throughout student signup, profiles, directory filtering, and the protected registry during restructuring. The profile dropdown now correctly renders existing `CSE` values.

Students can register afresh through the existing signup flow and begin creating their own content. No student or demo seed data was reintroduced.
