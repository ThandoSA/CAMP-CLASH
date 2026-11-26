import { createClient } from "@/lib/supabase/server";
import CampEditor from "./CampEditor";

export default async function CampDetailPage({ params }: { params: Promise<{ campId: string }> }) {
  const { campId } = await params;
  const supabase = await createClient();
  const { data: camp } = await supabase.from("camps").select("*").eq("id", campId).single();
  if (!camp) return <div className="card p-6">Camp not found or you do not have access.</div>;
  const { data: memberships } = await supabase.from("camp_memberships").select("role, profiles(display_name)").eq("camp_id", campId);
  const { data: teams } = await supabase
    .from("teams")
    .select("id,name,colour,logo_path,slogan,is_active")
    .eq("camp_id", campId)
    .order("sort_order")
    .order("name");
  const teamCards = (teams || []).map(team => ({
    ...team,
    logo_url: team.logo_path
      ? supabase.storage.from("team-logos").getPublicUrl(team.logo_path).data.publicUrl
      : null,
  }));
  return <CampEditor camp={camp} memberships={memberships || []} teams={teamCards} />;
}
