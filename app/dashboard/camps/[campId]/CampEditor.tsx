"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function CampEditor({ camp, memberships }: { camp: any; memberships: any[] }) {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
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
