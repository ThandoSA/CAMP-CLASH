import { createClient } from "@/lib/supabase/server";
import LeaderSubmission from "./LeaderSubmission";

export default async function LeaderPage() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 const {data:memberships}=await supabase.from("camp_memberships").select("camp_id,role,camps(name,status,timezone)").eq("user_id",user!.id).limit(1);
 const membership=memberships?.[0];
 if(!membership)return <main className="p-6"><div className="card p-6">You are not assigned to a camp.</div></main>;
 const campId=membership.camp_id;
 const {data:assignments}=await supabase.from("activity_assignments").select("activity_id,activities(*)").eq("user_id",user!.id);
 const activities=(assignments||[]).map(a=>a.activities).filter(Boolean);
 const {data:teams}=await supabase.from("teams").select("id,name,colour").eq("camp_id",campId).eq("is_active",true).order("sort_order");
 const {data:recent}=await supabase.from("score_entries").select("id,points,placement,created_at,entry_type,teams(name),activities(name)").eq("camp_id",campId).eq("created_by",user!.id).order("created_at",{ascending:false}).limit(10);
 return <LeaderSubmission camp={{...membership.camps,id:campId}} activities={activities as any[]} teams={teams||[]} recent={recent||[]} />;
}
