# CAMP CLASH repeatable test checklist

Run these after the Supabase SQL setup and with at least one camp admin and one game leader.

- [ ] Camp creator becomes `camp_admin` automatically.
- [ ] Game leader submits a `game` entry to an assigned Game.
- [ ] Game leader submits a `hype_session` entry to an assigned Hype Session.
- [ ] Game leader cannot submit to an unassigned activity.
- [ ] Game leader cannot submit bonus, penalty, correction or reversal entries.
- [ ] Updating or deleting an existing score returns an append-only ledger error.
- [ ] Camp admin creates and edits teams and activities.
- [ ] Camp admin assigns a registered game leader to activities.
- [ ] Reversal exactly negates the original points and team, and repeated reversal is rejected.
- [ ] Public RPC returns no rows while disabled or while camp status is draft.
- [ ] Public RPC returns no private score rows, submitter IDs, reasons or emails.
- [ ] Projector refetches after a scoreboard event and also after the polling interval.
- [ ] Retrying a submission with the same `client_submission_id` does not create duplicate points.
- [ ] RPC totals, game wins and dense rank order match the expected standings and ties.
- [ ] Team colour validation rejects values not formatted as `#RRGGBB`.
- [ ] CSV export and print summary are readable and contain the filtered ledger.
