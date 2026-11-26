import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../camp_clash_supabase_setup.sql", import.meta.url), "utf8");

test("schema declares the required public ledger tables", () => {
  for (const table of ["profiles", "camps", "camp_memberships", "teams", "activities", "activity_assignments", "score_entries", "scoreboard_events"]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}\\b`));
  }
});

test("public leaderboard RPC and append-only trigger exist", () => {
  assert.match(sql, /get_public_leaderboard\(p_camp_slug text\)/);
  assert.match(sql, /prevent_score_entry_update_delete/);
  assert.match(sql, /score_entries_one_reversal_per_original/);
});

test("public RPC is revoked from PUBLIC and granted to anon and authenticated", () => {
  assert.match(sql, /revoke all on function public\.get_public_leaderboard\(text\) from public;/);
  assert.match(sql, /grant execute on function public\.get_public_leaderboard\(text\) to anon, authenticated;/);
});
