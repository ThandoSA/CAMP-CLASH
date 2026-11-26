"use client";

import {Suspense,useCallback,useEffect,useState} from "react";
import {useParams,useSearchParams} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

type Row={team_id:string;team_name:string;team_colour:string;logo_path:string|null;total_points:number;game_points:number;hype_points:number;other_points:number;game_wins:number;rank_position:number};

function Display(){
 const params=useParams<{campSlug:string}>();const search=useSearchParams();
 const supabase=createClient();
 const [rows,setRows]=useState<Row[]>([]);const [status,setStatus]=useState<"loading"|"live"|"reconnecting"|"offline"|"private">("loading");
 const [error,setError]=useState("");
 const refresh=useCallback(async()=>{
  const {data,error}=await supabase.rpc("get_public_leaderboard",{p_camp_slug:params.campSlug});
  if(error){setStatus("offline");setError(error.message);return;}
  setRows((data||[]) as Row[]);setStatus(data&&data.length?"live":"private");setError("");
 },[params.campSlug]);
 useEffect(()=>{
  // The initial fetch synchronizes with the public realtime external system.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  refresh();
  const interval=setInterval(()=>{if(!document.hidden) refresh();},12000);
  const channel=supabase.channel(`projector-${params.campSlug}`).on("postgres_changes",{event:"INSERT",schema:"public",table:"scoreboard_events"},()=>{
   setStatus("reconnecting");refresh();
  }).subscribe(s=>{if(s==="SUBSCRIBED")setStatus(rows.length?"live":"private");});
  const wake=window.navigator as Navigator & {wakeLock?:{request:(type:"screen")=>Promise<unknown>}};
  wake.wakeLock?.request("screen").catch(()=>undefined);
  return ()=>{clearInterval(interval);supabase.removeChannel(channel);};
 },[refresh,params.campSlug]);
 async function fullscreen(){
  try{await document.documentElement.requestFullscreen();}catch{setError("Fullscreen is blocked by this browser. Use its full-screen menu.");}
 }

 const reveal=search.get("reveal")==="1";
 const winners=reveal?rows.filter(r=>r.rank_position===rows[0]?.rank_position):[];
 const tied=reveal&&winners.length>1;
 return <main className="relative min-h-screen overflow-hidden p-6 md:p-10">
  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-sky-400 to-violet-500"/>
  <header className="flex items-center justify-between"><div><div className="text-xs font-black tracking-[.35em] text-emerald-400">CAMP CLASH</div><h1 className="mt-2 text-2xl font-black md:text-4xl">{params.campSlug.replaceAll("-"," ").toUpperCase()}</h1></div><div className="text-right"><div className="rounded-full bg-slate-900 px-3 py-2 text-xs font-bold"><span className={"mr-2 inline-block h-2 w-2 rounded-full "+(status==="live"?"bg-emerald-400":status==="loading"?"bg-amber-400":"bg-red-400")}/>{status==="live"?"Live":status==="reconnecting"?"Reconnecting":status==="offline"?"Offline":"Private or unavailable"}</div><button className="mt-2 text-xs text-slate-400" onClick={fullscreen}>Press F / Enter fullscreen</button></div></header>
  {error&&<div className="card mt-6 p-4 text-red-200">{error}</div>}
  {status==="loading"&&<div className="card mt-10 p-10 text-center text-slate-300">Loading public standings...</div>}
  {status==="private"&&rows.length===0&&<div className="card mt-10 p-10 text-center"><h2 className="text-2xl font-black">Scoreboard unavailable</h2><p className="mt-2 text-slate-400">This camp is private or has not started yet.</p></div>}
  {reveal&&rows.length>0&&<section className="card mt-8 p-8 text-center"><div className="text-5xl">{tied?"🤝":"🏆"}</div><h2 className="mt-3 text-4xl font-black">{tied?"CHAMPIONSHIP TIE":`${winners[0].team_name} WINS!`}</h2>{winners.map(w=><div key={w.team_id} className="mt-5"><div className="text-6xl font-black" style={{color:w.team_colour}}>{w.total_points}</div><div className="mt-1 text-slate-400">points</div></div>)}{tied&&<p className="mt-4 text-sm text-amber-300">Two or more teams tie. Run a tie-break challenge and record the result by correction or bonus entry.</p>}</section>}
  {!reveal&&rows.length>0&&<section className="mt-8 space-y-3">{rows.map((team,index)=><article key={team.team_id} className="card grid grid-cols-[64px_1fr_auto] items-center gap-4 p-5 md:p-6" style={{borderLeft:`8px solid ${team.team_colour}`}}><div className="text-3xl font-black md:text-5xl">{team.rank_position}</div><div><h2 className="text-xl font-black md:text-3xl">{team.team_name}</h2><div className="mt-2 text-xs text-slate-400 md:text-sm">GAME {team.game_points} · HYPE {team.hype_points} · ADJUSTMENTS {team.other_points} · WINS {team.game_wins}</div></div><div className="text-3xl font-black md:text-5xl" style={{color:team.team_colour}}>{team.total_points}</div></article>)}</section>}
 </main>;
}

export default function DisplayPage(){
 return <Suspense fallback={<main className="min-h-screen flex items-center justify-center">Loading projector...</main>}><Display /></Suspense>;
}
