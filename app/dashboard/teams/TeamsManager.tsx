"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function TeamsManager({ campId, campName, teams }: { campId:string; campName:string; teams:any[] }) {
  const [items, setItems] = useState(teams);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<any>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const colour = String(form.get("colour")).toUpperCase();
    const slogan = String(form.get("slogan")).trim() || null;
    const captain = String(form.get("captain")).trim() || null;
    if (!/^#[0-9A-F]{6}$/.test(colour)) { setError("Colour must be a six-digit hex value, for example #22C55E."); return; }
    if (!name) { setError("Team name is required."); return; }
    const supabase = createClient();
    let team = editing;
    if (editing) {
      const { error: saveError } = await supabase.from("teams").update({ name, colour, slogan, captain_name: captain }).eq("id", editing.id);
      if (saveError) { setError(saveError.message); return; }
      team = { ...editing, name, colour, slogan, captain_name: captain };
    } else {
      const { data, error: createError } = await supabase.from("teams").insert({ camp_id:campId, name, colour, slogan, captain_name:captain }).select("*").single();
      if (createError) { setError(createError.message); return; }
      team = data;
    }
    const file = form.get("logo") as File;
    if (file && file.size > 0) {
      if (file.size > 5242880) { setError("Logo must be smaller than 5 MB."); return; }
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (!["png","jpg","jpeg","webp"].includes(ext || "")) { setError("Logo must be PNG, JPG or WebP."); return; }
      const path = `${campId}/${team.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("team-logos").upload(path, file, { upsert: true });
      if (uploadError) { setError(uploadError.message); return; }
      await supabase.from("teams").update({ logo_path:path }).eq("id", team.id);
      team = { ...team, logo_path:path };
    }
    setItems(editing ? items.map(i => i.id === team.id ? team : i) : [team, ...items]);
    setEditing(null);
  }

  async function toggle(team:any) {
    const supabase = createClient();
    await supabase.from("teams").update({ is_active:!team.is_active }).eq("id", team.id);
    setItems(items.map(i => i.id === team.id ? { ...i, is_active:!i.is_active } : i));
  }

  return (
    <div>
      <h1 className="text-3xl font-black">Teams</h1><p className="mt-1 text-slate-400">{campName}</p>
      {error && <div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-red-200">{error}</div>}
      <form onSubmit={submit} className="card mt-6 p-5">
        <h2 className="font-black">{editing ? "Edit team" : "Add team"}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <input className="field" name="name" defaultValue={editing?.name || ""} placeholder="Team name" required />
          <input className="field" name="colour" defaultValue={editing?.colour || "#22C55E"} placeholder="#22C55E" required />
          <input className="field" name="slogan" defaultValue={editing?.slogan || ""} placeholder="Slogan" />
          <input className="field" name="captain" defaultValue={editing?.captain_name || ""} placeholder="Captain name" />
          <input className="field" type="file" name="logo" accept="image/png,image/jpeg,image/webp" />
        </div>
        <div className="mt-4 flex gap-3"><button className="btn" type="submit">{editing ? "Save team" : "Add team"}</button>{editing && <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>}</div>
      </form>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(team => (
          <article key={team.id} className="card p-5" style={{borderTop:`4px solid ${team.colour}`}}>
            <h2 className="font-black">{team.name}</h2><p className="mt-1 text-sm text-slate-400">{team.slogan || "No slogan"}</p>
            <div className="mt-4 flex gap-2"><button className="btn btn-secondary text-sm" onClick={() => setEditing(team)}>Edit</button><button className="btn btn-secondary text-sm" onClick={() => toggle(team)}>{team.is_active ? "Deactivate" : "Activate"}</button></div>
          </article>
        ))}
      </div>
    </div>
  );
}
