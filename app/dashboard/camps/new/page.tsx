"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function NewCampPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError("");
    const form = new FormData(event.currentTarget);
    const supabase = createClient();
    try {
      const { data, error: authError } = await supabase.auth.getUser();
      const { data: sessionData } = await supabase.auth.getSession();
      const hasMatchingSession =
        Boolean(sessionData.session?.access_token) &&
        sessionData.session?.user.id === data.user?.id;
      if (authError || !data.user || !hasMatchingSession) {
        router.replace(`/login?next=${encodeURIComponent("/dashboard/camps/new")}`);
        return;
      }
      if (process.env.NODE_ENV === "development") {
        console.info("Camp creation preflight", {
          execution: "browser",
          authenticatedUserId: data.user.id,
          validSession: hasMatchingSession,
        });
      }
    } catch {
      setError("Could not verify your sign-in. Check your connection and try again.");
      setLoading(false);
      return;
    }
    const slug = String(form.get("slug"));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { setError("Use lowercase letters, numbers and hyphens only."); setLoading(false); return; }
    const start = String(form.get("start_date"));
    const end = String(form.get("end_date"));
    if (end < start) { setError("End date must be on or after the start date."); setLoading(false); return; }
    try {
      const response = await fetch("/api/camps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          slug,
          start_date: start,
          end_date: end,
          timezone: form.get("timezone"),
          status: form.get("status"),
          public_scoreboard_enabled: form.get("public_scoreboard") === "on",
        }),
      });
      const result = await response.json();
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent("/dashboard/camps/new")}`);
        return;
      }
      if (!response.ok) {
        setError(result.error || "Camp creation failed. Please try again.");
        setLoading(false);
        return;
      }
      router.push(`/dashboard/camps/${result.id}`);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setLoading(false);
    }
  }
  return (
    <form onSubmit={submit} className="card max-w-2xl p-6">
      <h1 className="text-3xl font-black">Create camp</h1>
      {error && <div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-red-200">{error}</div>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-bold">Camp name<input className="field mt-2" name="name" defaultValue="Youth Camp 2026" required /></label>
        <label className="text-sm font-bold">Slug<input className="field mt-2" name="slug" defaultValue="youth-camp-2026" required /></label>
        <label className="text-sm font-bold">Start date<input className="field mt-2" type="date" name="start_date" defaultValue="2026-12-10" required /></label>
        <label className="text-sm font-bold">End date<input className="field mt-2" type="date" name="end_date" defaultValue="2026-12-12" required /></label>
        <label className="text-sm font-bold">Timezone<input className="field mt-2" name="timezone" defaultValue="Africa/Johannesburg" required /></label>
        <label className="text-sm font-bold">Status<select className="field mt-2" name="status" defaultValue="draft"><option value="draft">Draft</option><option value="active">Active</option><option value="completed">Completed</option></select></label>
      </div>
      <label className="mt-5 flex items-center gap-3 text-sm font-bold"><input type="checkbox" name="public_scoreboard" defaultChecked /> Public scoreboard enabled</label>
      <button className="btn mt-6" disabled={loading}>{loading ? "Creating..." : "Create camp"}</button>
    </form>
  );
}
