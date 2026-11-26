import { createClient } from "@/lib/supabase/server";
import CampEditor from "./CampEditor";

export default async function CampDetailPage({ params }: { params: Promise<{ campId: string }> }) {
  const { campId } = await params;
  const supabase = await createClient();
  const { data: camp } = await supabase.from("camps").select("*").eq("id", campId).single();
  if (!camp) return <div className="card p-6">Camp not found or you do not have access.</div>;
  const { data: memberships } = await supabase.from("camp_memberships").select("role, profiles(display_name)").eq("camp_id", campId);
  return <CampEditor camp={camp} memberships={memberships || []} />;
}
