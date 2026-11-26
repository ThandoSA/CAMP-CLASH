# CAMP CLASH

CAMP CLASH is a responsive, role-based camp competition and live points system built with Next.js, Supabase, and Tailwind CSS.

## Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor** and run [camp_clash_supabase_setup.sql](./camp_clash_supabase_setup.sql) once.
3. In Supabase **Authentication > Providers**, enable Email/Password.
4. Create the first admin user in Supabase Authentication.
5. Copy `.env.example` to `.env.local` and set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
6. Start the app and sign in, then create the first camp at `/dashboard/camps/new`. The form authenticates and inserts with the same `@supabase/ssr` browser client, explicitly sets `created_by` to the signed-in user's UUID, then verifies that the SQL trigger assigned the creator as `camp_admin`.

Never expose `SUPABASE_SECRET_KEY` in this app or in a `NEXT_PUBLIC_` variable. The MVP does not use the Supabase Admin API.

## Local development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Main routes

- `/login` - Email/password sign-in
- `/dashboard` - Role-aware camp overview
- `/dashboard/camps/new` - Create a camp
- `/dashboard/camps/[campId]` - Camp settings and membership
- `/dashboard/teams` - Camp-scoped team management with logo uploads, colour selection, slogans and scoring activation
- `/dashboard/activities` - Games and Hype Session configuration
- `/dashboard/leaders` - Members and activity assignments
- `/dashboard/scores` - Ledger, adjustments, reversal, CSV export and print view
- `/leader` - Phone-first game leader score submission
- `/leaderboard` - Logged-in member standings
- `/display/[campSlug]` - Public projector view

The camp dashboard previews registered teams and indicates which active teams are ready for scorekeepers. Only active teams appear in the leader score-entry form.

## Adding game leaders

Create the user in Supabase Authentication first. The current MVP does not perform browser-side email lookup or send invitations; add the registered account to the camp from the Supabase dashboard, or implement a server-only Admin API invitation endpoint later. Camp admins can then assign that `game_leader` membership to activities on `/dashboard/leaders`.

## Public projector

Open `/display/youth-camp-2026` for the initial camp slug. Set the camp to `active` or `completed` and enable **Public scoreboard**. The page uses `get_public_leaderboard` and realtime/12-second polling. It is not a full offline application.

## Champion reveal

Complete the camp and use **Reveal champion** on the camp settings page. The action verifies camp-admin membership before opening projector reveal mode. Dense rank rules and tied teams are respected; ties are shown as ties rather than inventing a winner.

## Manual backup

Before camp day:

1. Export the Supabase database in the Dashboard or use a PostgreSQL dump with project credentials.
2. Export team logos from Supabase Storage.
3. Download score ledger CSV files from `/dashboard/scores`.
4. Store exports outside the project and keep Supabase credentials private.

## Testing

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Security and ledger behavior are enforced primarily by the supplied SQL RLS and trigger definitions. Repeat browser and Supabase tests from [tests/TEST_CHECKLIST.md](./tests/TEST_CHECKLIST.md).

## Deployment

Deploy to Vercel and add the two `NEXT_PUBLIC_SUPABASE_*` variables in Project Settings. Add the production domain to Supabase Authentication redirect/URL configuration. Run the SQL setup before using the app.
