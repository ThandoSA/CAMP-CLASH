import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

export default async function MemberLeaderboardPage() {
 const supabase=await createClient();
 const {data:memberships}=await supabase.from("camp_memberships").select("camp_id,camps(id,name,slug,status)").limit(1);
 const membership=memberships?.[0];
 if(!membership)return <main className="p-6"><div className="card p-6">Join a camp to view its leaderboard.</div></main>;
 const camp=(Array.isArray(membership.camps) ? membership.camps[0] : membership.camps) as any;
 const {data:rankings}=await supabase.rpc("get_public_leaderboard",{p_camp_slug:camp.slug});
 const {data:recent}=await supabase.from("score_entries").select("id,points,entry_type,created_at,teams(name),activities(name)").eq("camp_id",camp.id).order("created_at",{ascending:false}).limit(12);
 return <main className="mx-auto max-w-5xl p-4 md:p-8"><header className="flex items-center justify-between"><div><div className="text-xs font-black tracking-[.25em] text-emerald-400">CAMP CLASH</div><h1 className="mt-1 text-3xl font-black">{camp.name}</h1></div><Link className="btn btn-secondary" href="/leader">Game leader</Link></header>
 <div className="mt-6 space-y-3">{(rankings||[]).map((t:any)=><article key={t.team_id} className="card grid grid-cols-[48px_1fr_auto] items-center gap-3 p-4" style={{borderLeft:`5px solid ${t.team_colour}`}}><div className="text-2xl font-black">{t.rank_position}</div><div><div className="font-black">{t.team_name}</div><div className="mt-1 text-xs text-slate-400">Games {t.game_points} · Hype {t.hype_points} · Other {t.other_points} · Wins {t.game_wins}</div></div><div className="text-2xl font-black" style={{color:t.team_colour}}>{t.total_points}</div></article>)}</div>
 <section className="mt-8"><h2 className="font-black">Recent activity</h2><div className="mt-3 space-y-2">{(recent||[]).map(r=>{const team=Array.isArray(r.teams)?r.teams[0]:r.teams;const activity=Array.isArray(r.activities)?r.activities[0]:r.activities;return <div key={r.id} className="card flex justify-between p-4"><div><b>{team?.name}</b><span className="ml-2 text-sm text-slate-400">{activity?.name||r.entry_type}</span></div><b className={r.points>=0?"text-emerald-400":"text-red-400"}>{r.points>0?"+":""}{r.points}</b></div>;})}</div></section></main>;
}
