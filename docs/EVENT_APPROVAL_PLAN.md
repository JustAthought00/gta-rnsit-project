# Event approval: implementation and test plan

Status: database protection live as of 21 November 2026; frontend changes are local and await deployment.

Previously, the live database let an event owner change `approval_status` directly. The new trigger prevents owners from changing their own approval status, blocks ownership transfers, and permits another faculty member to approve or reject a pending event. Faculty may still create an already approved event, per the agreed decision. When an owner edits a reviewed event it returns to pending; no-op saves preserve its status. Event and participant row visibility is now restricted to approved events, their owner, and faculty. Public event photo URLs and related review/joining policies still require separate privacy review.

## Agreed decisions

- Editing an approved event requires another review.
- Faculty-created events can be published immediately. A faculty member may not approve their own event after it returns to pending.
- An organizer may optionally request one specific faculty member. Only that faculty member may approve or reject the assigned request. An unassigned request remains available to any eligible faculty reviewer; faculty-created unassigned events still publish immediately. If a faculty member chooses a reviewer for a new event, it starts pending.

## Required permission tests

Exercise database/API access as separate student, event owner, unrelated student, faculty reviewer, and event-owning faculty identities. Use disposable fixtures and roll back or clean them up.

- A student can create a pending event and edit its ordinary details.
- A student cannot insert or change an event to an approved or rejected status, including through direct API calls or upsert.
- A different faculty member can approve or reject a pending event.
- A non-owner student cannot edit or moderate another person's event.
- Ownership cannot be transferred to bypass moderation.
- Faculty self-approval, faculty-created events, and edits after approval follow the agreed decisions.
- Invalid statuses and updates that change event details along with a moderation decision are handled safely.
- Test repeated updates and no-op updates, zero-row responses, and the user-facing success/error messages.
- Verify no temporary accounts or content remain after tests.

## Recovery and rollout

Migration `20261121085348_protect_event_approval.sql` was rehearsed with synthetic identities inside a transaction and rolled back, then applied to the live project; the authorization tests passed again afterward with all fixtures rolled back. There were no existing event records at the time of the change. Build and TypeScript checks passed. No manual backup was made for this additive, reversible trigger change; the project previously lacked automatic backups. A rollback removes the `protect_activity_approval` trigger and its function, but would restore the original security vulnerability. Database backups do not include uploaded Storage objects.

The local dashboard hides a faculty member's own pending events from their review queue and handles concurrent reviews. The updated edit message and dashboard are not deployed. The current deployed frontend may continue showing stale success text and review buttons until deployment, though the database rejects unauthorized status changes. End-to-end browser testing remains outstanding.

Event visibility migration `20261121085756_restrict_event_visibility.sql` was tested with synthetic visitor, student, owner and faculty roles in a rolled-back transaction before and after deployment. The approval regression suite passed after the change. No manual backup was taken for this reversible policy change; no event rows existed at inspection. Restoring the original public SELECT policies would reintroduce the privacy issue.

Specific reviewer migration `20261121091438_assign_event_reviewer.sql` is live. The local form loads faculty dynamically from the teacher directory and protected profile roles, and the local review queue shows unassigned requests plus requests assigned to the signed-in faculty member. Selecting a reviewer excludes the organizer. Existing unassigned requests continue working. Owners can change the reviewer by editing, which sends a reviewed event back to pending. A selected reviewer must have a teacher profile and directory entry when assigned; deletion of an Auth account referenced by a request is restricted until reassignment. If a selected professor later loses faculty access, the owner must choose another reviewer. No email or in-app notification is sent specifically to the selected professor; they must check their queue. Existing broad faculty read/delete permissions are unchanged.

Specific-reviewer security tests passed in a rolled-back trial and after deployment (`supabase/tests/activity_reviewer_security.sql`); existing approval and visibility tests passed in the trial. Production build and TypeScript checks passed; lint has existing hook warnings. No manual backup was taken for this additive migration; no event rows existed at inspection. The selector and filtered dashboard are local only, not deployed. A full browser submission and review have not yet been verified.
