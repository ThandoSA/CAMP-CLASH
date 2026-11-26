"use client";

import {useState} from "react";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";

export default function LeaderSubmission({camp,activities,teams,recent}:{camp:any;activities:any[];teams:any[];recent:any[]}){
 const [activityId,setActivityId]=useState(activities[0]?.id||"");
 const [teamId,setTeamId]=useState("");const [placement,setPlacement]=useState("");const [points,setPoints]=useState("");const [loading,setLoading]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");const [rows,setRows]=useState(recent);
 const activity=activities.find(a=>a.id===activityId);
 async function submit(e:React.FormEvent){e.preventDefault();setLoading(true);setMessage("");setError("");
  if(!activity||!teamId){setError("Select an activity and team.");setLoading(false);return;}
  let finalPoints=0;
  if(activity.category==="game"&&placement){const rules=activity.scoring_rules||{};const configured=rules[String(placement)]??rules[String(Number(placement))];finalPoints=Number(configured??points);}
  else finalPoints=Number(points);
  if(!finalPoints||finalPoints<=0){setError("Points must be a positive value.");setLoading(false);return;}
  const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
  const submissionId=crypto.randomUUID();
  const {data,error:submitError}=await supabase.from("score_entries").insert({
   camp_id:camp.id,team_id:teamId,activity_id:activity.id,
   entry_type:activity.category,points:finalPoints,placement:activity.category==="game"&&placement?Number(placement):null,
   client_submission_id:submissionId,created_by:user!.id,
  }).select("id,points,placement,created_at,entry_type,teams(name),activities(name)").single();
  if(submitError){setError(submitError.message);setLoading(false);return;}
  setRows([data,...rows]);setMessage(`${activity.name} submitted: ${finalPoints} points.`);setLoading(false);setTeamId("");setPlacement("");setPoints("");
 }
 return <main className="mx-auto min-h-screen max-w-2xl p-4 pb-24"><header className="flex items-center justify-between"><div><div className="text-xs font-black tracking-[.25em] text-emerald-400">CAMP CLASH</div><h1 className="mt-1 text-2xl font-black">{camp.name}</h1></div><Link className="btn btn-secondary" href="/leaderboard">Scores</Link></header>
 {message&&<div role="status" className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 font-bold text-emerald-300">{message}</div>}
 {error&&<div role="alert" className="mt-5 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-red-200">{error}</div>}
 {activities.length===0?<div className="card mt-6 p-8 text-center"><h2 className="font-black">No assigned activities</h2><p className="mt-2 text-sm text-slate-400">Ask a camp admin to assign you to a Game or Hype Session.</p></div>:
 <form onSubmit={submit} className="card mt-6 p-5"><label className="text-sm font-bold text-slate-300">1. Select activity<select className="field mt-2" value={activityId} onChange={e=>setActivityId(e.target.value)}>{activities.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>
 <label className="mt-5 block text-sm font-bold text-slate-300">2. Select team<select className="field mt-2" value={teamId} onChange={e=>setTeamId(e.target.value)} required><option value="">Choose team</option>{teams.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
 {activity?.category==="game"&&<label className="mt-5 block text-sm font-bold text-slate-300">Placement (optional)<select className="field mt-2" value={placement} onChange={e=>setPlacement(e.target.value)}><option value="">Direct points</option>{[1,2,3,4,5,6,7,8,9,10].map(p=><option value={p} key={p}>{p}{p===1?"st":p===2?"nd":p===3?"rd":"th"} place</option>)}</select></label>}
 {(!placement||activity?.category==="hype_session")&&<label className="mt-5 block text-sm font-bold text-slate-300">Points<input className="field mt-2" type="number" min="1" value={points} onChange={e=>setPoints(e.target.value)} required /></label>}
 <button className="btn mt-6 w-full py-4 text-lg" disabled={loading}>{loading?"Submitting...":"Submit score"}</button></form>}
 <section className="mt-8"><h2 className="font-black">Recent submissions</h2><div className="mt-3 space-y-2">{rows.map(r=><div key={r.id} className="card flex items-center justify-between p-4"><div><div className="font-bold">{r.teams?.name}</div><div className="text-xs text-slate-400">{r.activities?.name}</div></div><div className="text-lg font-black text-emerald-400">+{r.points}</div></div>)}</div></section></main>;
}
