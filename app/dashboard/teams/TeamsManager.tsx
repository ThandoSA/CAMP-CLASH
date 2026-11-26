"use client";

import Image from "next/image";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Team = {
  id: string;
  camp_id: string;
  name: string;
  colour: string;
  logo_path: string | null;
  slogan: string | null;
  captain_name: string | null;
  is_active: boolean;
  sort_order: number;
};

const allowedLogoTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
const maxLogoSize = 5 * 1024 * 1024;

export default function TeamsManager({
  campId,
  campName,
  canManage,
  teams,
}: {
  campId: string;
  campName: string;
  canManage: boolean;
  teams: Team[];
}) {
  const [items, setItems] = useState(teams);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Team | null>(null);
  const [colour, setColour] = useState("#22C55E");
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const supabase = useMemo(() => createClient(), []);
  const activeCount = items.filter(team => team.is_active).length;

  function resetForm() {
    setEditing(null);
    setColour("#22C55E");
    formRef.current?.reset();
  }

  function startEditing(team: Team) {
    setError("");
    setNotice("");
    setEditing(team);
    setColour(team.colour.toUpperCase());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || saving) return;
    setSaving(true);
    setError("");
    setNotice("");

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const slogan = String(form.get("slogan") || "").trim() || null;
    const captain = String(form.get("captain") || "").trim() || null;
    const normalizedColour = colour.trim().toUpperCase();
    const file = form.get("logo");

    if (!name) {
      setError("Team name is required.");
      setSaving(false);
      return;
    }
    if (!/^#[0-9A-F]{6}$/.test(normalizedColour)) {
      setError("Colour must be a six-digit hex value, for example #22C55E.");
      setSaving(false);
      return;
    }
    if (file instanceof File && file.size > 0) {
      if (!allowedLogoTypes.has(file.type)) {
        setError("Logo must be a PNG, JPG or WebP image.");
        setSaving(false);
        return;
      }
      if (file.size > maxLogoSize) {
        setError("Logo must be 5 MB or smaller.");
        setSaving(false);
        return;
      }
    }

    const teamDetails = {
      name,
      colour: normalizedColour,
      slogan,
      captain_name: captain,
    };

    try {
      let team = editing;
      if (!team) {
        const { data, error: createError } = await supabase
          .from("teams")
          .insert({ camp_id: campId, ...teamDetails })
          .select("*")
          .single();
        if (createError) {
          setError(`Could not create team: ${createError.message}`);
          setSaving(false);
          return;
        }
        team = data as Team;
      }

      let uploadedPath: string | null = null;
      if (file instanceof File && file.size > 0) {
        const extension = file.type === "image/jpeg" ? "jpg" : file.type.slice("image/".length);
        uploadedPath = `${campId}/${team.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("team-logos")
          .upload(uploadedPath, file, { contentType: file.type, upsert: false });
        if (uploadError) {
          setItems(current => current.some(item => item.id === team!.id) ? current : [team!, ...current]);
          setNotice(editing ? "" : "Team created. You can edit it to upload a logo.");
          setError(`Could not upload the logo: ${uploadError.message}`);
          if (!editing) resetForm();
          setSaving(false);
          return;
        }
      }

      const updates = {
        ...teamDetails,
        ...(uploadedPath ? { logo_path: uploadedPath } : {}),
      };
      const { data: updatedTeam, error: updateError } = await supabase
        .from("teams")
        .update(updates)
        .eq("id", team.id)
        .select("*")
        .single();

      if (updateError || !updatedTeam) {
        if (uploadedPath) {
          const { error: cleanupError } = await supabase.storage.from("team-logos").remove([uploadedPath]);
          if (cleanupError) {
            setError(`Could not save team details: ${updateError?.message || "Team not returned"}. Uploaded file cleanup also failed: ${cleanupError.message}`);
            setSaving(false);
            return;
          }
        }
        setError(`Could not save team details: ${updateError?.message || "Team not returned"}`);
        setSaving(false);
        return;
      }

      const savedTeam = updatedTeam as Team;
      setItems(current => current.some(item => item.id === savedTeam.id)
        ? current.map(item => item.id === savedTeam.id ? savedTeam : item)
        : [savedTeam, ...current]);
      setNotice(editing ? "Team updated." : "Team created.");
      resetForm();
    } catch {
      setError("Could not save the team. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(team: Team) {
    if (!canManage) return;
    setError("");
    setNotice("");
    const { error: updateError } = await supabase
      .from("teams")
      .update({ is_active: !team.is_active })
      .eq("id", team.id);
    if (updateError) {
      setError(`Could not update team status: ${updateError.message}`);
      return;
    }
    setItems(current => current.map(item =>
      item.id === team.id ? { ...item, is_active: !team.is_active } : item,
    ));
    setNotice(`${team.name} ${team.is_active ? "deactivated" : "activated"}. ${team.is_active ? "It will no longer be available for score entry." : "It is available for Game and Hype Session scoring."}`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Teams</h1>
          <p className="mt-1 text-slate-400">{campName}</p>
        </div>
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm font-bold text-emerald-200">
          {activeCount} active team{activeCount === 1 ? "" : "s"} ready for scoring
        </div>
      </div>

      {error && <div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-red-200">{error}</div>}
      {notice && <div role="status" className="mt-4 rounded-xl bg-emerald-400/10 p-3 text-emerald-200">{notice}</div>}

      {canManage && (
        <form
          key={editing?.id || "create"}
          ref={formRef}
          onSubmit={submit}
          className="card mt-6 p-5"
        >
          <h2 className="font-black">{editing ? `Edit ${editing.name}` : "Register a team"}</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="text-sm font-bold">Team name
              <input className="field mt-2" name="name" defaultValue={editing?.name || ""} placeholder="e.g. Team Summit" required maxLength={80} />
            </label>
            <label className="text-sm font-bold">Team slogan
              <input className="field mt-2" name="slogan" defaultValue={editing?.slogan || ""} placeholder="Optional team motto" maxLength={120} />
            </label>
            <label className="text-sm font-bold">Captain name
              <input className="field mt-2" name="captain" defaultValue={editing?.captain_name || ""} placeholder="Optional" maxLength={80} />
            </label>
            <fieldset>
              <legend className="text-sm font-bold">Team colour</legend>
              <div className="mt-2 flex gap-2">
                <input
                  aria-label="Choose team colour"
                  className="h-12 w-14 cursor-pointer rounded-lg border border-slate-600 bg-transparent p-1"
                  type="color"
                  value={/^#[0-9A-F]{6}$/.test(colour) ? colour : "#22C55E"}
                  onChange={event => setColour(event.target.value.toUpperCase())}
                />
                <input
                  aria-label="Team colour hex value"
                  className="field"
                  value={colour}
                  onChange={event => setColour(event.target.value.toUpperCase())}
                  placeholder="#22C55E"
                  maxLength={7}
                  required
                />
              </div>
            </fieldset>
            <label className="text-sm font-bold md:col-span-2">Team logo
              <input className="field mt-2" type="file" name="logo" accept="image/png,image/jpeg,image/webp" />
              <span className="mt-1 block text-xs font-normal text-slate-400">PNG, JPG or WebP, up to 5 MB.</span>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn" type="submit" disabled={saving}>{saving ? "Saving..." : editing ? "Save team" : "Register team"}</button>
            {editing && <button className="btn btn-secondary" type="button" onClick={resetForm} disabled={saving}>Cancel</button>}
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <h2 className="font-black">No teams registered</h2>
          <p className="mt-2 text-sm text-slate-400">{canManage ? "Register the camp’s teams here. Active teams will be available to scorekeepers." : "A camp admin has not registered any teams yet."}</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(team => {
            const logoUrl = team.logo_path
              ? supabase.storage.from("team-logos").getPublicUrl(team.logo_path).data.publicUrl
              : null;
            return (
              <article key={team.id} className="card overflow-hidden" style={{ borderTop: `4px solid ${team.colour}` }}>
                <div className="flex items-start gap-4 p-5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-slate-950 text-2xl font-black text-slate-500">
                    {logoUrl
                      ? <Image src={logoUrl} alt={`${team.name} team logo`} width={64} height={64} unoptimized className="h-full w-full object-cover" />
                      : team.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words text-lg font-black">{team.name}</h2>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-black uppercase tracking-wide ${team.is_active ? "bg-emerald-400/10 text-emerald-300" : "bg-slate-700 text-slate-300"}`}>
                        {team.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-300">{team.slogan || "No slogan yet"}</p>
                    {team.captain_name && <p className="mt-2 text-xs text-slate-400">Captain: {team.captain_name}</p>}
                    <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                      <span className="h-3 w-3 rounded-full border border-white/30" style={{ backgroundColor: team.colour }} />
                      {team.colour}
                    </p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex gap-2 border-t border-slate-800 px-5 py-3">
                    <button className="btn btn-secondary text-sm" type="button" onClick={() => startEditing(team)}>Edit</button>
                    <button className="btn btn-secondary text-sm" type="button" onClick={() => toggleActive(team)}>
                      {team.is_active ? "Deactivate" : "Activate for scoring"}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      <p className="mt-5 text-xs text-slate-500">Only active teams appear in Game and Hype Session score entry. Team results remain in the score ledger if a team is deactivated.</p>
    </div>
  );
}
