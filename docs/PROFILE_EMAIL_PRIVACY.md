# Profile email visibility

Status: deployed to the original project on 30 November 2026. Database privacy regression passed, and the public people directory loaded. Signed-in browser verification remains outstanding.

## Agreed behavior

- Visitors can see public profile fields but cannot retrieve profile email addresses.
- A signed-in user with a protected `student` or `teacher` profile can view another profile's email.
- Faculty directory emails remain public in `public.teachers`, as requested.
- An authenticated account without a student or teacher profile cannot use the email lookup.

The database migration revokes direct SELECT on `profiles.email` from anonymous and authenticated roles, grants access to explicitly listed public columns, and adds `get_profile_email(uuid)`. That function is intentionally callable by authenticated users and runs as a definer, but checks the caller's current protected profile role using `auth.uid()` before returning the requested email. Anonymous execution is revoked. Faculty directory access and profile update permissions remain unchanged. The function deliberately permits authorized students and faculty to request any profile email; it does not prove the authenticity of an institution email address.

The local frontend now selects public profile fields explicitly instead of selecting `*`, and calls the controlled lookup to show profile email for authorized users. Existing public directory, profile, skills, projects, and messaging queries must be browser-tested after rollout. Faculty emails on the faculty directory remain available publicly.

## Release order

1. Confirm recoverable backup options and prepare a rollback. A database backup does not include uploaded files.
2. Deploy the compatible frontend first. Until the migration runs, profile email display through the new lookup may be unavailable, while the live database still exposes emails.
3. Apply `supabase/migrations/20261121094900_restrict_anonymous_profile_email.sql` to the intended project and reconcile the local filename with the hosted migration version if necessary.
4. Run `supabase/tests/profile_email_visibility.sql` using a privileged database connection and confirm rollback. Repeat the role, event-approval and reviewer regression suites.
5. Verify anonymous, student and faculty access through the deployed browser and API. Check profiles, directory, messaging, project and skill pages, sign-in and profile editing. Check Supabase Security Advisor; the authenticated SECURITY DEFINER warning for the intentional lookup requires reviewing its internal caller check.

Do not apply this migration before updating the deployed frontend: the existing app uses `select('*')` against profiles, and revoking email SELECT would cause those queries to fail. To undo the database restriction, an administrator can grant table-level SELECT on `public.profiles` back to `anon` and `authenticated` and drop the lookup function, but doing so re-exposes profile email. Rollback should be coordinated with the frontend.

## Evidence and limitations

The migration was tested in a transaction that rolled back: anonymous public-field access worked, direct and RPC email access was denied to anonymous callers, students and faculty could use the lookup, and users without qualifying profiles were denied. Existing profile role, event approval, and assigned reviewer database suites passed in separate rollback trials with this migration. Local production build and TypeScript checks passed. The migration is installed in production. The database regression passed after rollout. Full signed-in browser verification remains outstanding.
