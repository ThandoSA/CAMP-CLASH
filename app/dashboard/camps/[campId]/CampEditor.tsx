"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type CampTeam = {
  id: string;
  name: string;
  colour: string;
  logo_path: string | null;
  logo_url: string | null;
  slogan: string | null;
  is_active: boolean;
};

export default function CampEditor({ camp, memberships, teams }: { camp: any; memberships: any[]; teams: CampTeam[] }) {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const activeTeams = teams.filter(team => team.is_active);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false); setError("");
    const form = new FormData(event.currentTarget);
    const updates = {
      name: form.get("name"), slug: form.get("slug"), start_date: form.get("start_date"),
      end_date: form.get("end_date"), timezone: form.get("timezone"), status: form.get("status"),
      public_scoreboard_enabled: form.get("public_scoreboard") === "on",
    };
    if (String(updates.end_date) < String(updates.start_date)) { setError("End date must be on or after the start date."); return; }
    const { error: saveError } = await createClient().from("camps").update(updates).eq("id", camp.id);
    if (saveError) setError(saveError.message); else setSaved(true);
  }
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <section className="card p-6 xl:col-span-2" aria-labelledby="registered-teams-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="registered-teams-heading" className="text-xl font-black">Registered teams</h2>
            <p className="mt-1 text-sm text-slate-400">
              {activeTeams.length} active team{activeTeams.length === 1 ? "" : "s"} ready for Game and Hype Session scoring
              {teams.length > activeTeams.length ? ` · ${teams.length - activeTeams.length} inactive` : ""}
            </p>
          </div>
          <Link className="btn btn-secondary" href={`/dashboard/teams?campId=${camp.id}`}>Manage teams</Link>
        </div>
        {teams.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-700 p-6 text-center">
            <p className="font-bold">No teams registered yet</p>
            <p className="mt-1 text-sm text-slate-400">Add teams before assigning game and Hype Session scores.</p>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map(team => (
              <article key={team.id} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3" style={{ borderLeft: `4px solid ${team.colour}` }}>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900 font-black text-slate-400">
                  {team.logo_url
                    ? <Image src={team.logo_url} alt={`${team.name} team logo`} width={48} height={48} unoptimized className="h-full w-full object-cover" />
                    : team.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-black">{team.name}</p>
                  <p className="truncate text-xs text-slate-400">{team.slogan || "No slogan"}</p>
                  <p className={`mt-1 text-[10px] font-bold uppercase ${team.is_active ? "text-emerald-300" : "text-slate-500"}`}>
                    {team.is_active ? "Ready for scoring" : "Inactive"}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <form onSubmit={submit} className="card p-6">
        <h1 className="text-3xl font-black">Camp settings</h1>
        {error && <div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-red-200">{error}</div>}
        {saved && <div className="mt-4 rounded-xl bg-emerald-400/10 p-3 text-emerald-300">Camp updated.</div>}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-bold">Camp name<input className="field mt-2" name="name" defaultValue={camp.name} required /></label>
          <label className="text-sm font-bold">Slug<input className="field mt-2" name="slug" defaultValue={camp.slug} required /></label>
          <label className="text-sm font-bold">Start date<input className="field mt-2" type="date" name="start_date" defaultValue={camp.start_date} required /></label>
          <label className="text-sm font-bold">End date<input className="field mt-2" type="date" name="end_date" defaultValue={camp.end_date} required /></label>
          <label className="text-sm font-bold">Timezone<input className="field mt-2" name="timezone" defaultValue={camp.timezone} required /></label>
          <label className="text-sm font-bold">Status<select className="field mt-2" name="status" defaultValue={camp.status}><option value="draft">Draft</option><option value="active">Active</option><option value="completed">Completed</option></select></label>
        </div>
        <label className="mt-5 flex items-center gap-3 text-sm font-bold"><input type="checkbox" name="public_scoreboard" defaultChecked={camp.public_scoreboard_enabled} /> Public scoreboard enabled</label>
        <button className="btn mt-6">Save changes</button>
      </form>
      <aside className="card p-6">
        <h2 className="font-black">Membership</h2>
        <div className="mt-4 space-y-3">
          {memberships.map((m, i) => <div key={i} className="rounded-xl bg-slate-900 p-3"><div className="font-bold">{m.profiles?.display_name || "Camp member"}</div><div className="mt-1 text-xs uppercase text-slate-400">{m.role}</div></div>)}
        </div>
        <form method="post" action={`/dashboard/camps/${camp.id}/reveal`} className="mt-5">
          <button className="btn w-full" type="submit">Reveal champion</button>
        </form>
        {camp.status !== "completed" && <p className="mt-2 text-xs text-slate-400">The camp must be completed before reveal.</p>}
      </aside>
    </div>
  );
}
