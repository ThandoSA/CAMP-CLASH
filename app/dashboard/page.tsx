import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: memberships } = await supabase
    .from("camp_memberships")
    .select("role,camp_id,camps(id,name,status,slug)")
    .eq("user_id", user!.id);
  const camps = (memberships?.map(m => Array.isArray(m.camps) ? m.camps[0] : m.camps).filter(Boolean) ?? []) as Array<{id:string;name:string;status:string;slug:string}>;
  const admin = memberships?.some(m => m.role === "camp_admin");

  return (
    <div>
      <h1 className="text-3xl font-black">Camp overview</h1>
      <p className="mt-2 text-slate-400">Choose or create a camp to manage live results.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(camps || []).map(camp => (
          <Link key={camp.id} href={`/dashboard/camps/${camp.id}`} className="card p-5 hover:border-emerald-400/40">
            <div className="flex items-center justify-between">
              <h2 className="font-black">{camp.name}</h2>
              <span className="rounded-full bg-slate-800 px-2 py-1 text-xs uppercase text-slate-300">{camp.status}</span>
            </div>
            <p className="mt-3 text-sm text-slate-400">/{camp.slug}</p>
          </Link>
        ))}
      </div>
      {(!camps || camps.length === 0) && (
        <div className="card mt-6 p-8 text-center">
          <h2 className="font-black">No camps yet</h2>
          {admin === false && <p className="mt-2 text-sm text-slate-400">Ask a camp admin to add you to a camp.</p>}
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="btn" href="/dashboard/camps/new">Create camp</Link>
        <Link className="btn btn-secondary" href="/leader">Game leader view</Link>
      </div>
    </div>
  );
}
