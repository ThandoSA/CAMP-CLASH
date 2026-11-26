import { createClient } from "@/lib/supabase/server";
import LeadersManager from "./LeadersManager";

export default async function LeadersPage() {
  const supabase=await createClient();
  const {data:memberships}=await supabase.from("camp_memberships").select("camp_id,camps(name)").limit(1);
  const campId=memberships?.[0]?.camp_id;
  if(!campId)return <div className="card p-6">Create or join a camp first.</div>;
  const {data:members}=await supabase.from("camp_memberships").select("user_id,role,profiles(display_name)").eq("camp_id",campId);
  const {data:activities}=await supabase.from("activities").select("id,name,category").eq("camp_id",campId).eq("is_active",true);
  const {data:assignments}=await supabase.from("activity_assignments").select("id,activity_id,user_id").eq("activity_id","00000000-0000-0000-0000-000000000000").limit(0);
  // Fetch all assignments through the activities relation where possible.
  const {data:allAssignments}=await supabase.from("activity_assignments").select("id,activity_id,user_id");
  return <LeadersManager campId={campId} campName={(memberships?.[0]?.camps as any)?.name||"Camp"} members={members||[]} activities={activities||[]} assignments={allAssignments||[]} />;
}
