import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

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

test("camp form authenticates, inserts without RETURNING, then reads after creator membership trigger", () => {
  const form = readFileSync(new URL("../app/dashboard/camps/new/page.tsx", import.meta.url), "utf8");
  assert.match(form, /createClient\(\)/);
  assert.match(form, /supabase\.auth\.getUser\(\)/);
  assert.match(form, /\.from\("camps"\)\s*\.insert\(\{\s*\.\.\.payload,\s*created_by:\s*user\.id\s*\}\);/s);
  assert.match(form, /\.from\("camps"\)\s*\.select\("id"\)\s*\.eq\("slug",\s*slug\)\s*\.eq\("created_by",\s*user\.id\)/s);
  assert.match(form, /\.from\("camp_memberships"\)/);
  assert.match(form, /membership\?\.role !== "camp_admin"/);
  assert.doesNotMatch(form, /debug_camp_clash_auth_context/);
  assert.doesNotMatch(form, /console\.(?:info|warn|error|debug)\(/);
  assert.doesNotMatch(form, /fetch\(["']\/api\/camps/);
  assert.equal(existsSync(new URL("../app/api/camps/route.ts", import.meta.url)), false);
});

test("SQL setup contains no temporary camp auth diagnostic and retains camp RLS and creator trigger", () => {
  assert.doesNotMatch(sql, /debug_camp_clash_auth_context/);
  assert.match(sql, /create policy "Authenticated users create camps for themselves"[\s\S]*?with check \(created_by = \(select auth\.uid\(\)\)\)/);
  assert.match(sql, /create trigger on_camp_created_add_creator[\s\S]*?after insert on public\.camps[\s\S]*?execute function public\.add_camp_creator_as_admin\(\)/);
});

test("team manager validates colours, stores logos under camp/team paths, and protects non-admin UI", () => {
  const manager = readFileSync(new URL("../app/dashboard/teams/TeamsManager.tsx", import.meta.url), "utf8");
  assert.match(manager, /#\[0-9A-F\]\{6\}/);
  assert.match(manager, /\$\{campId\}\/\$\{team\.id\}\/\$\{crypto\.randomUUID\(\)\}/);
  assert.match(manager, /from\("team-logos"\)\s*\.upload/);
  assert.match(manager, /canManage && \(/);
  assert.match(manager, /Activate for scoring/);
});

test("camp dashboard previews teams and score entry uses active teams", () => {
  const campPage = readFileSync(new URL("../app/dashboard/camps/[campId]/page.tsx", import.meta.url), "utf8");
  const campEditor = readFileSync(new URL("../app/dashboard/camps/[campId]/CampEditor.tsx", import.meta.url), "utf8");
  const leaderPage = readFileSync(new URL("../app/leader/page.tsx", import.meta.url), "utf8");
  assert.match(campPage, /\.from\("teams"\)/);
  assert.match(campEditor, /Registered teams/);
  assert.match(campEditor, /Ready for scoring/);
  assert.match(leaderPage, /\.eq\("is_active",true\)/);
});
