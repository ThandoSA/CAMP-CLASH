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
    const slug = String(form.get("slug"));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { setError("Use lowercase letters, numbers and hyphens only."); setLoading(false); return; }
    const start = String(form.get("start_date"));
    const end = String(form.get("end_date"));
    if (end < start) { setError("End date must be on or after the start date."); setLoading(false); return; }

    const name = String(form.get("name")).trim();
    const timezone = String(form.get("timezone")).trim();
    const status = String(form.get("status"));
    const payload = {
      name,
      slug,
      start_date: start,
      end_date: end,
      timezone,
      status,
      public_scoreboard_enabled: form.get("public_scoreboard") === "on",
    };

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        if (process.env.NODE_ENV === "development") {
          console.error("Camp creation authentication failed", {
            execution: "browser",
            authenticatedUserId: user?.id ?? null,
            validSession: false,
            code: authError?.code,
            message: authError?.message,
          });
        }
        router.replace(`/login?next=${encodeURIComponent("/dashboard/camps/new")}`);
        return;
      }

      if (process.env.NODE_ENV === "development") {
        console.info("Creating camp with authenticated browser client", {
          execution: "browser",
          authenticatedUserId: user.id,
          validSession: true,
          projectHost: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).host,
          insertPayload: { ...payload, created_by: user.id },
        });
      }

      const { error: createError } = await supabase
        .from("camps")
        .insert({ ...payload, created_by: user.id });

      if (createError) {
        if (process.env.NODE_ENV === "development") {
          console.error("Camp creation failed", {
            execution: "browser",
            authenticatedUserId: user.id,
            validSession: true,
            projectHost: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).host,
            insertPayload: { ...payload, created_by: user.id },
            code: createError.code,
            message: createError.message,
            details: createError.details,
            hint: createError.hint,
          });
        }
        setError(
          process.env.NODE_ENV === "development"
            ? `Camp creation failed (${createError.code || "unknown"}): ${createError.message}${createError.details ? ` Details: ${createError.details}` : ""}${createError.hint ? ` Hint: ${createError.hint}` : ""}`
            : "Camp creation failed. Check the camp details and try again.",
        );
        setLoading(false);
        return;
      }

      const { data: camp, error: campReadError } = await supabase
        .from("camps")
        .select("id")
        .eq("slug", slug)
        .eq("created_by", user.id)
        .single();

      if (campReadError || !camp) {
        if (process.env.NODE_ENV === "development") {
          console.error("Camp created but could not be read after insert", {
            execution: "browser",
            authenticatedUserId: user.id,
            projectHost: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).host,
            code: campReadError?.code,
            message: campReadError?.message,
            details: campReadError?.details,
            hint: campReadError?.hint,
          });
        }
        setError("The camp was created, but the app could not load it. Refresh the camp list or contact your administrator.");
        setLoading(false);
        return;
      }

      const { data: membership, error: membershipError } = await supabase
        .from("camp_memberships")
        .select("role")
        .eq("camp_id", camp.id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (membershipError || membership?.role !== "camp_admin") {
        if (process.env.NODE_ENV === "development") {
          console.error("Camp creator membership verification failed", {
            campId: camp.id,
            authenticatedUserId: user.id,
            code: membershipError?.code,
            message: membershipError?.message,
            details: membershipError?.details,
            hint: membershipError?.hint,
          });
        }
        setError("The camp was created, but its admin membership could not be verified. Please refresh or contact your camp administrator.");
        setLoading(false);
        return;
      }

      router.push(`/dashboard/camps/${camp.id}`);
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
