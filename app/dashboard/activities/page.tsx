import { createClient } from "@/lib/supabase/server";
import ActivitiesManager from "./ActivitiesManager";

export default async function ActivitiesPage() {
  const supabase = await createClient();
  const { data: memberships } = await supabase.from("camp_memberships").select("camp_id,camps(name)").limit(1);
  const campId = memberships?.[0]?.camp_id;
  if (!campId) return <div className="card p-6">Create or join a camp first.</div>;
  const { data: activities } = await supabase.from("activities").select("*").eq("camp_id", campId).order("sort_order");
  return <ActivitiesManager campId={campId} campName={(memberships?.[0]?.camps as any)?.name || "Camp"} activities={activities || []} />;
}
