"use client";

import {useState} from "react";
import {createClient} from "@/lib/supabase/client";

export default function LeadersManager({campId,campName,members,activities,assignments}:{campId:string;campName:string;members:any[];activities:any[];assignments:any[]}){
 const [email,setEmail]=useState("");const [role,setRole]=useState("game_leader");const [error,setError]=useState("");const [notice,setNotice]=useState("");const [rows,setRows]=useState(assignments);
 async function addMember(e:React.FormEvent){e.preventDefault();setError("");setNotice("");
   const s=createClient();
   const {data:{user}}=await s.auth.getUser();
   const {data:profile}=await s.from("profiles").select("id").limit(1);
   // Supabase browser client cannot safely look up Auth users; document the registered-user email limitation.
   setError("Enter an already-registered user: this MVP requires the Supabase admin API or Dashboard for email lookup. No secret key is used in the browser.");
 }
 async function toggleAssignment(activityId:string,userId:string){
   const s=createClient(); const existing=rows.find(r=>r.activity_id===activityId&&r.user_id===userId);
   if(existing){const {error}=await s.from("activity_assignments").delete().eq("id",existing.id);if(error){setError(error.message);return;}setRows(rows.filter(r=>r.id!==existing.id));}
   else{const {data:{user}}=await s.auth.getUser();const {data,error}=await s.from("activity_assignments").insert({activity_id:activityId,user_id:userId,assigned_by:user!.id}).select("*").single();if(error){setError(error.message);return;}setRows([...rows,data]);}
 }
 return <div><h1 className="text-3xl font-black">Leaders</h1><p className="mt-1 text-slate-400">{campName}</p>
 {error&&<div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-red-200">{error}</div>}
 {notice&&<div className="mt-4 rounded-xl bg-emerald-400/10 p-3 text-emerald-300">{notice}</div>}
 <div className="card mt-6 p-5"><h2 className="font-black">Add an existing registered user</h2><form onSubmit={addMember} className="mt-4 flex flex-col gap-3 sm:flex-row"><input className="field" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="leader@example.com" required /><select className="field sm:max-w-52" value={role} onChange={e=>setRole(e.target.value)}><option value="game_leader">Game leader</option><option value="camp_admin">Camp admin</option></select><button className="btn">Add member</button></form></div>
 <div className="mt-6 overflow-x-auto card"><table className="w-full text-left text-sm"><thead className="text-slate-400"><tr><th className="p-4">Member</th><th className="p-4">Role</th>{activities.map(a=><th className="p-4" key={a.id}>{a.name}</th>)}</tr></thead><tbody>{members.map((m,i)=><tr key={i} className="border-t border-slate-800"><td className="p-4 font-bold">{m.profiles?.display_name||"Camp member"}</td><td className="p-4 uppercase text-xs text-slate-400">{m.role}</td>{activities.map(a=>m.role==="game_leader"?<td className="p-4" key={a.id}><button className={"rounded-lg px-3 py-2 font-bold "+(rows.some(r=>r.activity_id===a.id&&r.user_id===m.user_id)?"bg-emerald-400 text-emerald-950":"btn btn-secondary")} onClick={()=>toggleAssignment(a.id,m.user_id)}>{rows.some(r=>r.activity_id===a.id&&r.user_id===m.user_id)?"Assigned":"Assign"}</button></td>:<td key={a.id}></td>)}</tr>)}</tbody></table></div>
 </div>;
}
