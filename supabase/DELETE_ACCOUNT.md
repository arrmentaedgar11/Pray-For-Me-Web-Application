
# Permanent account deletion

The Profile Settings form requires the current password and `DELETE`. The browser reauthenticates with Supabase Auth and sends the resulting bearer token and confirmation to `delete-account`.

The Edge Function independently verifies the bearer token and requires an `amr` password timestamp within five minutes. The database checks that the verified session still belongs to that account at preflight and before hard deletion.

Gateway JWT verification is disabled for this Edge Function because authentication and authorization are explicitly enforced within the function itself. Requests without valid authentication are rejected.

## What deletion removes

| Data | Result |
| --- | --- |
| Auth user, sessions, and profile | Hard deleted. Only a verified HTTP 200 `deleted` response clears the matching browser session and replaces the protected page with Login. A deleted-account marker filters late auth writes and cached sessions. |
| Public, private, and archived requests | Deleted. Other users' comments, prayers, bookmarks, and notifications attached to those requests also cascade. |
| Activity on surviving requests | The account's comments, prayers, and saves are removed. Other users' activity survives. Counts are recalculated on affected requests while holding the rows updated by the existing prayer-insert trigger. |
| Notifications | Received and request-linked notifications cascade. Exact comment or prayer source notifications are removed when their source belongs to the deleting account. Already dangling notifications attributable to that actor are also removed. Unrelated historical orphans are outside this cleanup. |
| Shared site content | Cards and site content remain. Their author and editor references become null. |
| Storage | Self-service never removes files. Any object or bucket owned by the account, or any object in the account's avatar folder, blocks deletion for manual review. |

## Storage review and retry

Wait for any profile picture uploads to finish. Then go to **Profile → Settings → Remove Current Picture** and retry deletion with your password.

If deletion still reports manual review, contact the site administrator. The avatar removal policy requires recorded ownership. An older version, a leftover object, or missing or conflicting ownership can still block deletion.

[Supabase object versioning](https://supabase.com/docs/guides/storage/buckets/object-versioning)

For operator review, inspect the owner and version for objects in the account's avatar folder and resources associated with either ownership field.

The Edge Function performs no Storage removals.

For `featured-media`, the application reads `content_cards.image_path` and `site_content.content->>'image_path'`, including the application background and featured encouragement.

Use this read-only query in the confirmed project's SQL Editor. Replace the parameter with the account UUID and keep the inventory private.

```sql
WITH owned_media AS (
  SELECT
    o.name,
    to_jsonb(o)->>'archived_at' AS archived_at
  FROM storage.objects AS o
  WHERE o.bucket_id = 'featured-media'
    AND (
      to_jsonb(o)->>'owner_id' = '<account UUID>'
      OR to_jsonb(o)->>'owner' = '<account UUID>'
    )
)
SELECT
  media.name,
  media.archived_at,
  ARRAY(
    SELECT c.id
    FROM public.content_cards AS c
    WHERE c.image_path = media.name
  ) AS card_references,
  ARRAY(
    SELECT s.content_key
    FROM public.site_content AS s
    WHERE s.content->>'image_path' = media.name
  ) AS site_references
FROM owned_media AS media
ORDER BY media.name;
```

Preserve referenced media. For a reviewed transfer, copy through the Storage API under an approved owner or service context to a new path, verify the copy and update all references, then remove the old object via the Storage API after approval.

Review version history and external references before removing any original.

[Supabase Storage metadata and API](https://supabase.com/docs/guides/storage/schema/design)

For a manual resolution, verify current owner, object identity, and references using approved Storage controls.

Use a verified conditional or exact-version operation with ownership enforced, or stop all writers for the path before acting. If neither is possible, keep the file and the account pending review.

Retry with fresh password verification so the function can check the current inventory.

Storage metadata writes lock the Auth row for each recorded account owner and for UUID folders in `profile-avatars`.

An upload that commits first is visible to the deletion inventory. If deletion commits first, the pending metadata write fails.

Supabase is expected to handle cleanup of uncommitted upload bytes. If Storage logs show that cleanup failed, contact Supabase Support.

A lost deletion response leaves the outcome unconfirmed even if deletion committed.

[Supabase upload FAQ](https://supabase.com/docs/guides/storage/uploads/faq)

## Security controls

The account deletion implementation includes the following security controls:

- Requires an authenticated user.
- Rejects anonymous users.
- Requires the current account password.
- Requires the exact confirmation text `DELETE`.
- Requires recent password authentication within five minutes.
- Independently verifies the bearer token using Supabase Auth.
- Derives the account ID and session ID from verified token claims.
- Rejects unexpected request body properties.
- Checks that the authenticated session still exists.
- Restricts the account deletion RPC to `service_role`.
- Prevents direct execution of the deletion RPC by anonymous or authenticated client roles.
- Checks Storage ownership before and during final deletion.
- Preserves shared site content and referenced media.
- Uses a database transaction for permanent deletion.
- Recalculates prayer counts on surviving requests.
- Clears the matching browser authentication state only after confirmed deletion.
- Prevents stale browser authentication state from restoring a deleted session.
- Returns an unconfirmed result when deletion cannot be verified.

Gateway JWT verification is intentionally disabled for this function. This does not make account deletion unauthenticated. The Edge Function is responsible for verifying authentication and enforcing authorization before invoking the restricted database RPC.

The Supabase service-role or secret key must remain server-side and must never be exposed through frontend environment variables or committed to GitHub.

## Authorized setup and verification

### 1. Prepare the development environment

In the existing `pray-for-me-development` project, run the read-only preflight and review the catalog before executing the prepared schema-only import draft.

Verify the imported:

- `public` schema
- `private` schema
- `on_auth_user_created` trigger on `auth.users`
- `profile-avatars` bucket settings and policies
- `featured-media` bucket settings and policies

Use fabricated accounts, profile pictures, and request data.

[Supabase schema-only restore guidance](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

### 2. Apply the database migration

Apply the following migration in the development project's SQL Editor:

`migrations/20261210000100_permanent_account_deletion.sql`

Do not reapply the migration if it has already been successfully executed.

Verify that the database functions, Storage triggers, restrictive avatar removal policy, and service-role-only RPC permissions exist.

### 3. Deploy the development Edge Function

Confirm the Supabase CLI is authenticated and linked to the intended development project.

Deploy the function using:

```cmd
supabase functions deploy delete-account --remote=<development-project-ref> --no-verify-jwt --use-api
```

For CLI versions that use `--project-ref`:

```cmd
supabase functions deploy delete-account --project-ref <development-project-ref> --no-verify-jwt --use-api
```

When running through npm on Windows Command Prompt, use `npx.cmd supabase` instead of `supabase` if the CLI is not globally installed.

Gateway JWT verification must be disabled for this deployment configuration. The Edge Function independently verifies the bearer token, authenticated user, recent password authentication, and active session before permitting account deletion.

Confirm that the CLI deployment target is the intended development project.

[Supabase CLI deployment reference](https://supabase.com/docs/reference/cli/supabase-functions-deploy)

### 4. Configure the local frontend

Set the following variables in the local `.env.local` file using the development project's credentials:

```env
VITE_SUPABASE_URL=<development-project-url>
VITE_SUPABASE_PUBLISHABLE_KEY=<development-publishable-key>
```

Start the application:

```cmd
npm run dev
```

Check the project hostname in the browser Network tab before signing in.

Do not commit `.env.local` or Supabase CLI temporary files to the repository.

The following paths must remain ignored:

```gitignore
.env.local
supabase/.temp/
```

### 5. Verify account deletion

Create three disposable users, a category, and requests with comments, prayers, and saves from both the deleting and surviving users.

Include shared media and a stale count on a surviving request.

Verify the following scenarios:

- A request without a bearer token is rejected.
- An incorrect password is rejected.
- An incorrect confirmation value is rejected.
- A stale or revoked session is rejected.
- A request body containing another user's ID is rejected.
- A live avatar blocks account deletion.
- Remove Current Picture works for the recorded owner.
- An operator-uploaded object in the target user's avatar folder survives an unauthorized removal attempt.
- The operator-uploaded object continues to block account deletion until manually resolved.
- Successful deletion redirects the user to Login.
- Login displays the account deletion success message.
- The deleted account cannot sign in again.
- Other accounts remain unaffected.
- Shared site content remains available.
- Prayer counts match the remaining activity.
- Notifications match the remaining activity.
- An interrupted deletion response reports an unconfirmed result.

### 6. Verify concurrent Storage uploads

With a fresh, avatar-free test user, start a real resumable (TUS) upload of a valid image to:

`profile-avatars/<user-id>/late.png`

Create the upload with `POST` and no file bytes, then hold the final `PATCH` until the Edge Function returns.

When deletion succeeds first:

- The pending upload must fail.
- The path must be absent from the Storage API.
- The path must be absent from `storage.objects`.

Repeat with the upload finishing first:

- Account deletion must return `409 storage_review`.
- The account must remain active.
- The uploaded file must remain intact.

Also throttle a standard upload across deletion to cover the same endpoint the Profile uses.

[Supabase resumable uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads)

### 7. Run automated tests and build

From the project root, run:

```cmd
npm test
npm run build
```

Review all test results, including skipped tests.

The database integration tests require the `PGLITE_PACKAGE_DIR` environment variable to reference the isolated PGlite package directory.

Skipped database integration tests must not be treated as passing tests.

Resolve failed tests and complete the required database integration and Storage concurrency verification before approving the production release.

## Production release order

### 1. Confirm release readiness

Before making production changes:

- Complete development verification.
- Review the database migration.
- Complete the required database integration tests.
- Complete Storage concurrency verification.
- Confirm the production Supabase project.
- Review backup and recovery options.
- Confirm no private credentials are tracked by Git.
- Obtain release approval.

### 2. Apply the production database migration

After isolated checks and release approval, apply:

`20261210000100_permanent_account_deletion.sql`

Run the migration in the confirmed production project's SQL Editor.

Verify:

- Both Storage write triggers.
- The restrictive avatar removal policy.
- The account Storage inventory function.
- The permanent account deletion RPC.
- Service-role-only RPC execution permissions.

Do not execute the migration a second time if it has already been successfully applied.

### 3. Deploy the production Edge Function

Deploy the function using:

```cmd
supabase functions deploy delete-account --remote=<production-project-ref> --no-verify-jwt --use-api
```

For CLI versions that use `--project-ref`:

```cmd
supabase functions deploy delete-account --project-ref <production-project-ref> --no-verify-jwt --use-api
```

Gateway JWT verification is disabled. The Edge Function independently verifies the bearer token, authenticated user, recent password authentication, and active session before permitting account deletion.

Confirm the CLI's deployment target before approving the deployment.

Check that a request without a user token is rejected with HTTP 401.

[Supabase CLI deployment reference](https://supabase.com/docs/reference/cli/supabase-functions-deploy)

### 4. Release the frontend

Synchronize the release branch with the latest `origin/main` and resolve any merge conflicts.

Run the automated tests and production build again after synchronization.

Push the release branch to GitHub and open a pull request targeting `main`.

Review the changes and merge the approved pull request into `main` to trigger the Azure Static Web Apps production deployment through GitHub Actions.

Do not force-push or overwrite existing production commits.

### 5. Verify the production deployment

After the Azure deployment completes successfully, verify:

- Login page loads correctly.
- Existing users can sign in.
- Profile Settings loads correctly.
- The permanent account deletion section is visible.
- Password and confirmation fields render correctly.
- Logout continues to work.
- Direct application routes load correctly.
- Existing prayer requests and shared content remain available.
- Desktop and mobile layouts render correctly.

Keep destructive account deletion verification on the disposable development project.

## Important limitations

Hard deletion cannot be reversed by rolling back the migration.

Public images may persist temporarily in caches, and backups and platform logs follow their configured retention.

This RPC checks for a live session. Other endpoints may still accept issued JWTs until expiry.

Self-service account deletion does not automatically remove Storage files. Accounts with remaining Storage resources require manual review.

A successful frontend build or initial account deletion test does not replace database integration and concurrency testing.

[Supabase user deletion and sessions](https://supabase.com/docs/guides/auth/managing-user-data#deleting-users)
