"use client";
import {useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";

export default function ScoresManager({campId,campName,entries,teams,activities}:{campId:string;campName:string;entries:any[];teams:any[];activities:any[]}){
 const [rows,setRows]=useState(entries);const [error,setError]=useState("");const [team,setTeam]=useState("");const [activity,setActivity]=useState("");const [type,setType]=useState("");
 const filtered=useMemo(()=>rows.filter(r=>(!team||r.team_id===team)&&(!activity||(r.activity_id===activity))&&(!type||r.entry_type===type)),[rows,team,activity,type]);
 async function adjust(e:React.FormEvent<HTMLFormElement>,entryType:string){
  e.preventDefault();setError("");
  const f=new FormData(e.currentTarget);const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
  let points=Number(f.get("points"));
  if(entryType==="penalty"&&points>0)points=-points;
  if(!points){setError("Points must not be zero.");return;}
  const reason=String(f.get("reason")).trim();if(!reason){setError("A reason is required.");return;}
  const payload:any={camp_id:campId,team_id:f.get("team"),entry_type:entryType,points,reason,created_by:user!.id};
  if(entryType==="correction"&&f.get("activity"))payload.activity_id=f.get("activity");
  if(entryType==="reversal"){
   const originalId=String(f.get("original"));
   const original=rows.find(r=>r.id===originalId);if(!original){setError("Select an original score.");return;}
   if(rows.some(r=>r.entry_type==="reversal"&&r.reverses_entry_id===originalId)){setError("This score has already been reversed.");return;}
   payload.points=-Number(original.points);payload.reverses_entry_id=originalId;
  }
  const {data,error}=await supabase.from("score_entries").insert(payload).select("*,teams(name,colour),activities(name)").single();
  if(error){setError(error.message);return;}setRows([data,...rows]);e.currentTarget.reset();
 }
 function csv(){const head=["Team","Activity","Type","Points","Placement","Reason","Created"];const body=filtered.map(r=>[r.teams?.name||"",r.activities?.name||"",r.entry_type,r.points,r.placement||"",r.reason||"",r.created_at]);const all=[head,...body].map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");const url=URL.createObjectURL(new Blob([all],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="camp-clash-scores.csv";a.click();URL.revokeObjectURL(url);}
 return <div><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-black">Score ledger</h1><div className="flex gap-2"><button className="btn btn-secondary" onClick={csv}>Export CSV</button><button className="btn btn-secondary" onClick={()=>window.print()}>Print summary</button></div></div><p className="mt-1 text-slate-400">{campName}</p>
 {error&&<div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-red-200">{error}</div>}
 <details className="card mt-6 p-5"><summary className="cursor-pointer font-black">Add admin adjustment</summary><form onSubmit={e=>adjust(e,String(new FormData(e.currentTarget).get("entryType")))} className="mt-4 grid gap-3 sm:grid-cols-2">
 <select className="field" name="entryType" required><option value="bonus">Bonus</option><option value="penalty">Penalty</option><option value="correction">Correction</option><option value="reversal">Reversal</option></select><select className="field" name="team" required><option value="">Select team</option>{teams.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select><input className="field" name="points" type="number" placeholder="Points (penalty: negative or positive)" /><input className="field" name="reason" placeholder="Reason — required" required /><select className="field" name="original"><option value="">Original score (reversal)</option>{rows.filter(r=>r.entry_type!=="reversal").map(r=><option key={r.id} value={r.id}>{r.teams?.name} · {r.points} pts · {r.entry_type}</option>)}</select><button className="btn sm:col-span-2">Submit adjustment</button></form></details>
 <div className="mt-6 flex flex-wrap gap-3"><select className="field max-w-44" value={team} onChange={e=>setTeam(e.target.value)}><option value="">All teams</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><select className="field max-w-44" value={activity} onChange={e=>setActivity(e.target.value)}><option value="">All activities</option>{activities.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><select className="field max-w-44" value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>{["game","hype_session","bonus","penalty","correction","reversal"].map(t=><option key={t}>{t}</option>)}</select></div>
 <div className="mt-4 overflow-x-auto card"><table className="w-full min-w-[760px] text-sm"><thead className="text-slate-400"><tr><th className="p-4 text-left">Team</th><th className="p-4 text-left">Activity</th><th className="p-4 text-left">Type</th><th className="p-4 text-right">Points</th><th className="p-4 text-left">Reason</th><th className="p-4 text-left">Date</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id} className="border-t border-slate-800"><td className="p-4 font-bold" style={{color:r.teams?.colour}}>{r.teams?.name}</td><td className="p-4">{r.activities?.name||"—"}</td><td className="p-4 capitalize">{r.entry_type.replace("_"," ")}</td><td className={"p-4 text-right font-black "+(r.points>=0?"text-emerald-400":"text-red-400")}>{r.points>0?"+":""}{r.points}</td><td className="p-4 text-slate-400">{r.reason||"—"}</td><td className="p-4 text-slate-400">{new Date(r.created_at).toLocaleString()}</td></tr>)}</tbody></table></div></div>;
}
