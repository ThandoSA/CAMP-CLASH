import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function CampsPage() {
  const supabase = await createClient();
  const { data: camps } = await supabase.from("camps").select("*").order("created_at", { ascending: false });
  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">Camps</h1>
        <Link className="btn" href="/dashboard/camps/new">Create camp</Link>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {(camps || []).map(camp => (
          <Link key={camp.id} href={`/dashboard/camps/${camp.id}`} className="card p-5">
            <h2 className="font-black">{camp.name}</h2>
            <p className="mt-2 text-sm text-slate-400">{camp.start_date} – {camp.end_date}</p>
            <p className="mt-2 text-xs uppercase text-emerald-400">{camp.status}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
