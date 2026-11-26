import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import TeamsManager from "./TeamsManager";

type SearchParams = Promise<{ campId?: string }>;

export default async function TeamsPage({ searchParams }: { searchParams: SearchParams }) {
  const { campId: requestedCampId } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <div className="card p-6">Sign in to manage teams.</div>;

  const { data: memberships, error: membershipsError } = await supabase
    .from("camp_memberships")
    .select("camp_id,role,camps(name)")
    .eq("user_id", user.id);
  if (membershipsError) return <div role="alert" className="card p-6 text-red-200">{membershipsError.message}</div>;
  if (!memberships?.length) return <div className="card p-6">Create or join a camp before managing teams.</div>;

  const selected = memberships.find(m => m.camp_id === requestedCampId) || memberships[0];
  const campRelation = Array.isArray(selected.camps) ? selected.camps[0] : selected.camps;
  const { data: teams, error: teamsError } = await supabase
    .from("teams")
    .select("*")
    .eq("camp_id", selected.camp_id)
    .order("sort_order")
    .order("name");
  if (teamsError) return <div role="alert" className="card p-6 text-red-200">{teamsError.message}</div>;

  const camps = memberships.map(m => {
    const relation = Array.isArray(m.camps) ? m.camps[0] : m.camps;
    return { id: m.camp_id, name: relation?.name || "Camp" };
  });

  return (
    <div>
      {camps.length > 1 && (
        <form action="/dashboard/teams" className="mb-5 flex flex-wrap items-end gap-3">
          <label className="min-w-52 text-sm font-bold">Selected camp
            <select className="field mt-2" name="campId" defaultValue={selected.camp_id}>
              {camps.map(camp => <option value={camp.id} key={camp.id}>{camp.name}</option>)}
            </select>
          </label>
          <button className="btn btn-secondary" type="submit">Switch camp</button>
        </form>
      )}
      <TeamsManager
        key={selected.camp_id}
        campId={selected.camp_id}
        campName={campRelation?.name || "Camp"}
        canManage={selected.role === "camp_admin"}
        teams={teams || []}
      />
      <Link href={`/dashboard/camps/${selected.camp_id}`} className="mt-5 inline-block text-sm font-bold text-emerald-300 hover:text-emerald-200">
        Back to camp dashboard
      </Link>
    </div>
  );
}
