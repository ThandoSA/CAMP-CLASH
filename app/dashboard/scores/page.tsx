import { createClient } from "@/lib/supabase/server";
import ScoresManager from "./ScoresManager";

export default async function ScoresPage() {
 const supabase=await createClient();
 const {data:memberships}=await supabase.from("camp_memberships").select("camp_id,camps(name)").limit(1);
 const campId=memberships?.[0]?.camp_id;
 if(!campId)return <div className="card p-6">Create or join a camp first.</div>;
 const {data:entries}=await supabase.from("score_entries").select("*,teams(name,colour),activities(name)").eq("camp_id",campId).order("created_at",{ascending:false});
 const {data:teams}=await supabase.from("teams").select("id,name").eq("camp_id",campId);
 const {data:activities}=await supabase.from("activities").select("id,name").eq("camp_id",campId);
 return <ScoresManager campId={campId} campName={(memberships?.[0]?.camps as any)?.name||"Camp"} entries={entries||[]} teams={teams||[]} activities={activities||[]} />;
}
