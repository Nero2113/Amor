# Making someone an admin (or moderator)

Staff are ordinary Amor accounts with a role. Nobody can give themselves a role from the app: it's set in the
database by the owner.

## The roles

| Role | What they can do |
|---|---|
| **admin** | Everything below, plus: organisers, mixers (create, sell, the door, refunds), opening cities, date spots. |
| **moderator** | The reports queue, chat context for reports, warnings, suspensions, bans, appeals, city-move requests. |
| **venue_admin** | Date spots only (`/venues`): edit, hide or add spots. No reports, no members' data. |

Give each person the smallest role they need. Two or three admins at most; moderators for everyone handling reports.

## Before you start

The person must have **signed in to Amor once** (at https://amor2113.vercel.app), so their account exists.

## Way 1: Supabase dashboard (recommended, no code)

1. Go to **supabase.com** and sign in. Open the **Amor** project.
2. In the left menu, click **SQL Editor**, then **New query**.
3. Paste this, change the email (and the role if needed: `admin`, `moderator` or `venue_admin`):

   ```sql
   insert into public.staff (user_id, role)
   select id, 'admin' from auth.users where email = 'their@email.com'
   on conflict (user_id) do update set role = excluded.role;
   ```

4. Click **Run**. "Success. No rows returned" means it worked.
5. Check it (optional): run

   ```sql
   select u.email, s.role from public.staff s join auth.users u on u.id = s.user_id;
   ```

   You'll see everyone with a role.
6. The person refreshes the app (or signs out and in). In **Settings** (the gear at the top) they now see a
   **Staff** card with a button for each page they may open:
   - admins and moderators: Reports, Appeals, City moves, Event media;
   - admins also: Organisers, Mixers, Cities;
   - admins and venue admins: Date spots.

   Every staff page has **← Back to Amor** at the top left.

## Checking event posters and trailers

Admins and moderators: Settings → Staff → **Event media**. Each poster or trailer an organiser adds waits
here; members see it only after you approve it. Decline anything with nudity, scams, phone numbers or other
contact details, or people who don't look like they agreed to be shown, and say why: the organiser gets a
notification with your reason and can upload a new one.

## Changing or removing a role

- **Change a role:** run step 3 again with the new role.
- **Remove someone:** run

  ```sql
  delete from public.staff
  where user_id = (select id from auth.users where email = 'their@email.com');
  ```

  They lose staff access straight away (their normal Amor account stays).

## Way 2: from a computer, with the project files (for developers)

With the project's URL and service-role key set in the terminal (never paste them anywhere public):

```bash
NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/add-staff.mjs their@email.com admin
```

Use `moderator`, `venue_admin`, or `remove` instead of `admin` as needed.

## Way 3: ask Claude

Say "make their@email.com an admin" (or moderator). Claude makes the change on the live database and confirms
who has which role.

## Good practice

- Only give roles to people you trust with members' private reports and chats.
- Remove a role as soon as someone stops helping.
- Staff actions on reports are recorded with who did them.

Current admins (2026-12-22): omoniyitamilore64@gmail.com, tensura2113@gmail.com.
