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

test("camp creation remains authenticated and creates the creator admin membership", () => {
  assert.match(sql, /created_by uuid not null default auth\.uid\(\)/);
  assert.match(sql, /with check \(created_by = \(select auth\.uid\(\)\)\)/);
  assert.match(sql, /after insert on public\.camps[\s\S]*?execute function public\.add_camp_creator_as_admin\(\)/);
  assert.match(sql, /values \(new\.id, new\.created_by, 'camp_admin'::public\.camp_role\)/);
});

test("camp creation API verifies the cookie session and inserts the authenticated user ID", async () => {
  const route = readFileSync(new URL("../app/api/camps/route.ts", import.meta.url), "utf8");
  assert.match(route, /supabase\.auth\.getUser\(\)/);
  assert.match(route, /\.from\("camps"\)\s*\.insert\(\{/);
  assert.match(route, /created_by: insertUser\.id/);
  assert.match(route, /Camp creation request/);
  assert.match(route, /session\?\.user\.id === insertUser\?\.id/);
  assert.match(route, /details: createError\.details/);
  assert.match(route, /hint: createError\.hint/);
  assert.match(route, /\.from\("camp_memberships"\)/);
  assert.match(route, /membership\?\.role !== "camp_admin"/);
});
