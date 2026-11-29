# Profile role security

Implemented 15 November 2026. Database protection is live on project `ylliuejawkswxnzfyiym`; frontend changes are local, not deployed.

## Behavior

Ordinary API callers may create a student profile and edit their normal profile fields, but cannot assign a privileged role, change their existing role, or transfer profile ownership. The trigger uses the actual PostgreSQL execution role, not editable user metadata or a frontend flag. It is SECURITY INVOKER with a fixed empty search path and no public execution grant.

Only trusted database operations running as `postgres`, `service_role`, or `supabase_auth_admin` bypass the guard. The existing signup trigger runs as its trusted owner and creates students, including when signup metadata contains `role: teacher`. Do not add API-accessible SECURITY DEFINER functions that write profile roles: they could reintroduce a bypass.

The initial role-guard migration preserved existing assignments. Subsequently, the user authorized removal of all old accounts and content. On 17 November 2026, 54 CSE directory faculty accounts were provisioned, with one department-scoped HoD. See `FACULTY_ONBOARDING.md`. A faculty profile is not itself an administrator: faculty users cannot change their own roles.

## Administrator workflow

Use the protected registry and supported Admin API workflow in `FACULTY_ONBOARDING.md`. HoDs approve teachers only for their registered department; a service-role-only activation function checks the Auth email and links the account before assigning the teacher role. Project administrators manage HoD assignments. Never put a service-role key in the browser or expose role assignment without separate trusted authorization.

The role guard deliberately permits saves carrying an unchanged role so older deployed frontend versions continue saving normal profile edits. An old role-switch button will receive a permission error if used to change roles. The updated frontend displays the assigned role and no longer submits it in profile edits.

## Regression checks

Run `supabase/tests/profile_role_security.sql` as a database administrator using a SQL client with stop-on-error enabled, for example `psql -v ON_ERROR_STOP=1 -f supabase/tests/profile_role_security.sql` with an appropriately configured connection. Prefer an isolated test database. The file creates random synthetic identities inside a transaction and ends with ROLLBACK; do not remove that rollback. If a check fails, roll back/close the aborted transaction. No Auth API signup emails are sent.

The suite verifies signup metadata cannot assign faculty, direct faculty insertion and update/upsert promotion are rejected, ownership cannot be reassigned, normal student and faculty saves work, trusted service-role assignment works, faculty cannot self-demote, and authorized faculty directory/event inserts still work. A failed assertion raises an error rather than silently passing on a zero-row update.

The migration and these checks were first rehearsed together in a transaction that rolled back, then the migration was applied through Supabase MCP. Tests passed again against the installed guard. No real account roles or profile contents were changed. The local migration filename matches the recorded hosted migration version.

## Verification and remaining work

- Production Vite build: passed (existing bundle-size and browser-data warnings).
- ESLint: 0 errors, 17 warnings.
- TypeScript: passed after fixing undefined `userName` references in `Home.tsx`.
- Supabase Security Advisor: no finding for the new function; existing unrelated findings remain.
- Local browser faculty/HoD login and profile controls verified on 17 November 2026; frontend deployment remains outstanding. Full invitation and password-change flows still require end-to-end testing.
- Event self-approval, private-data exposure, and messaging permissions are separate open issues. This change does not fix them.

If production profile saves fail, inspect the attempted fields and caller role before changing the guard. Keep the database protection in place when rolling back frontend code; dropping it restores the original privilege-escalation vulnerability.
