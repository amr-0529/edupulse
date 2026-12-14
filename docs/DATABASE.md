# EduPulse Database

EduPulse uses Supabase Auth, PostgreSQL, Storage and Realtime.

This guide describes the database structure and migration files
included in the repository.

## 1. Database services

| Service | Purpose |
|---|---|
| Supabase Auth | User authentication and account identity |
| PostgreSQL | Profiles, connections, messages, sessions and administration |
| Supabase Storage | Profile avatar images |
| Supabase Realtime | Live updates for subscribed database changes |

Supabase Auth stores authentication accounts in `auth.users`.
Application profile records are stored in `public.profiles`.

## 2. Migration files

Apply the nonempty migrations in this order when preparing a new
database.

| Order | File | Purpose |
|---|---|---|
| 1 | `001_initial_schema.sql` | Initial tables, constraints, triggers and mentor directory |
| 2 | `002_rls_policies.sql` | Access policies, database functions and messages Realtime setup |
| 3 | `003_seed_data.sql` | Initial mentoring categories |
| 4 | `004_sessions_feedback_reports.sql` | Sessions, feedback, reports, related functions and avatar storage |
| 5 | `005_linkedin_and_custom_categories.sql` | LinkedIn URL, custom category and custom study field |
| 6 | `006_fix_column_permissions.sql` | Update permissions for the added profile fields |
| 7 | `007_review_fixes.sql` | Revised permissions, profile saving, discovery, messaging, sessions and reporting |

Migration files are inside `supabase/migrations/`.

Later migrations update definitions created by earlier migrations.
The final behaviour must be understood from the complete sequence.

### Empty migration placeholder

`004_more_categories.sql` was an empty placeholder. It does not add
categories or execute any SQL.

It shares the `004` prefix with the actual sessions migration.
Before removing the placeholder from an existing project, check
whether the database migration history records that version.

Keep `004_sessions_feedback_reports.sql`.

### Existing databases

Do not rerun the complete migration sequence against an existing
deployment.

First identify which migrations and manual changes have already
been applied. Some files create objects without checking whether
they already exist.

Do not reset the deployed database as part of file cleanup.

### New databases

Use a separate Supabase project for a fresh setup.

Run the nonempty files in the order listed above using the SQL
Editor, checking the result after each file.

If using the Supabase CLI, first reconcile local migration versions
with the database migration history. Resolve the duplicate `004`
filename prefix before relying on CLI migration tracking.

Changes made directly through the Supabase dashboard must also be
recorded in version-controlled migrations for a reproducible setup.

## 3. Application tables

| Table | Purpose |
|---|---|
| `categories` | Available mentoring fields and their active status |
| `profiles` | Shared user name, role, avatar path and account status |
| `student_profiles` | Institution, study details, interests and biography |
| `mentor_profiles` | Professional details, skills, category, availability for students and approval status |
| `connections` | Student–mentor requests and connection status |
| `messages` | Conversation messages and read timestamps |
| `availability_slots` | Mentor time slots and booking status |
| `sessions` | Session requests, participants, times, topics and meeting links |
| `feedback` | Session ratings and student comments |
| `reports` | User complaints, moderation status and resolution notes |

Supabase-managed schemas such as `auth` and `storage` are separate
from these ten application tables.

## 4. Main relationships

- `profiles.id` references `auth.users.id`.
- Student and mentor profile IDs reference `profiles.id`.
- Mentor categories reference `categories.id`.
- Connections reference the student and mentor profiles.
- Messages reference a connection and the sender profile.
- Availability slots reference the mentor profile.
- Sessions reference their connection and participant profiles.
- A session can reference an availability slot.
- Feedback references a session and its student and mentor.
- Reports reference the reporter and the reported user.
- Administrative review and resolution fields reference the
  administrator profile.

Foreign keys preserve relationships between records.

## 5. Database views

### `mentor_directory`

Provides mentor details for discovery, including professional
information, category, avatar path and rating summary.

The final migration uses `mentor_is_listed()` to check eligibility.

A listed mentor must have an active mentor account, approved status,
accept new students, and provide a nonempty headline and skills.

The mentor must have either an active predefined category or a
nonempty custom category with no predefined category selected.

The requesting user must also satisfy the database access checks.

### `mentor_rating_summary`

Provides mentor rating averages and review counts.

The final definition works with the rating aggregation function
introduced in migration `007_review_fixes.sql`.

## 6. Roles and access control

The application supports three roles.

| Role | Main responsibilities |
|---|---|
| Student | Discover mentors, request connections, message, book sessions and submit feedback |
| Mentor | Maintain a professional profile, respond to requests, publish availability and manage sessions |
| Admin | Review mentors, manage accounts and categories, and resolve reports |

Row Level Security is enabled on the application tables.

Access is controlled through a combination of policies, column
permissions and database functions.

Users do not receive unrestricted access simply because they are
logged in.

Important access rules include the following.

- Profile changes are restricted to the appropriate account owner.
- Mentor approval fields are protected from ordinary profile edits.
- Connection and session operations check the caller and record.
- Messaging access depends on the connection and participant rules.
- Administrative operations check administrator access.
- Public registration supports student and mentor roles. The
  account-creation trigger prevents self-registration as an admin.

Several operations use `SECURITY DEFINER` functions. These functions
must enforce the relevant caller, role and ownership checks because
they execute with their owner's privileges.

Browser code uses the public Supabase configuration. Service-role
credentials must not be exposed in browser code.

## 7. Main database operations

The application calls PostgreSQL functions through Supabase RPC.

| Feature | Main functions |
|---|---|
| Profile saving | `save_student_profile`, `save_mentor_profile` |
| Mentor eligibility | `mentor_is_listed` |
| Connection requests | `send_connection_request`, `respond_connection` |
| Connection removal | `remove_connection` |
| Conversation state | `conversation_summaries`, `mark_conversation_read`, `chat_enabled` |
| Session booking | `request_session`, `respond_session`, `cancel_session` |
| Session management | `set_meeting_link`, `complete_session` |
| Feedback | `submit_feedback`, `mentor_reviews`, `mentor_rating_totals` |
| User reporting | `report_user` |
| Mentor review | `admin_review_mentor` |
| Account management | `admin_set_active`, `admin_list_users` |
| Category management | `admin_save_category` |
| Report resolution | `admin_resolve_report` |
| Reporting totals | `admin_reporting_totals` |

Use the latest function definitions when reviewing behaviour.
Several functions are replaced by later migrations.

## 8. Important constraints

The database applies constraints in addition to form validation.

- Roles are restricted to student, mentor and admin.
- Text fields have length limits.
- Status fields accept defined values.
- A partial unique index prevents multiple pending or accepted
  connections for the same student–mentor pair.
- Availability slots have an exclusion constraint to prevent
  overlapping active slots for a mentor.
- A partial unique index prevents multiple pending or accepted
  sessions for the same slot.
- Feedback is limited to one record per session.
- Ratings must be between 1 and 5.
- A partial unique index prevents duplicate open reports from the
  same reporter about the same user.
- Meeting links and LinkedIn URLs have HTTPS format checks.

Database functions also validate workflow rules, including who can
act on a request and when a session can be completed.

An HTTPS format check does not verify the identity or trustworthiness
of the linked website.

## 9. Avatar storage

The `avatars` bucket is created by
`004_sessions_feedback_reports.sql`.

Its configured properties are as follows.

| Property | Value |
|---|---|
| Bucket name | `avatars` |
| Public image delivery | Enabled |
| Maximum file size | 2 MiB |
| Allowed types | JPEG and PNG |

Storage policies restrict authenticated upload, update and deletion
operations to the user's own folder.

The first folder segment must match the authenticated user's ID.

Because the bucket is public, avatar images can be served through
public URLs. These images should not contain private documents.

## 10. Realtime

`002_rls_policies.sql` includes publication setup for the `messages`
table.

Live updates also require the application's subscription code,
appropriate access policies and the relevant table to be included
in the Realtime publication.

The team previously reported enabling Realtime for `connections`
directly in the deployed Supabase project. That change is not
represented by an equivalent publication statement in the reviewed
migration files.

For a reproducible new deployment, confirm the required publication
members and capture missing setup in a new migration.

Do not assume that every table is enabled for Realtime merely
because it exists in the database.

## 11. Reference and demo data

`003_seed_data.sql` adds these initial categories.

- Software Engineering
- UI/UX Design
- Data Science
- Business

The seed statement avoids inserting a category name that already
exists.

Demo authentication accounts are handled separately by
`scripts/seed-demo-users.mjs`.

The project exposes this command.

```sh
npm run seed:demo
```

Review the script's configuration and target project before running
it. It creates demo data and is not required for normal website use.

## 12. Database maintenance

When changing the database, follow this process.

1. Review the current schema and migration history.
2. Add a new migration for the intended change.
3. Test it against a separate database.
4. Check affected user workflows and access rules.
5. Apply the reviewed migration to the intended environment.
6. Update this guide when the structure or setup changes.

Keep previously applied migrations as project history.

Database changes made outside GitHub must be documented and brought
into the migration sequence. The repository alone does not prove
that the live deployment has exactly the same configuration.