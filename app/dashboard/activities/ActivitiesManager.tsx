"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ActivitiesManager({ campId, campName, activities }: { campId:string; campName:string; activities:any[] }) {
  const [items,setItems]=useState(activities);
  const [editing,setEditing]=useState<any>(null);
  const [error,setError]=useState("");
  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError("");
    const f=new FormData(e.currentTarget);
    const supabase=createClient();
    const {data:{user}}=await supabase.auth.getUser();
    const category=String(f.get("category"));
    let rules:any={};
    try { rules=JSON.parse(String(f.get("rules")||"{}")); } catch { setError("Scoring rules must be valid JSON."); return; }
    const payload={
      name:String(f.get("name")).trim(),description:String(f.get("description")).trim()||null,
      category,max_points:f.get("max_points") ? Number(f.get("max_points")) : null,
      scoring_rules:rules,scheduled_at:f.get("scheduled_at") ? new Date(String(f.get("scheduled_at"))).toISOString() : null,
    };
    if(!payload.name){setError("Activity name is required.");return;}
    let saved: any;
    if(editing){
      const {data,error}=await supabase.from("activities").update(payload).eq("id",editing.id).select("*").single();
      if(error){setError(error.message);return;} saved=data;
      setItems(items.map(i=>i.id===saved.id?saved:i));
    }else{
      const {data,error}=await supabase.from("activities").insert({...payload,camp_id:campId,created_by:user!.id}).select("*").single();
      if(error){setError(error.message);return;} saved=data;setItems([saved,...items]);
    }
    setEditing(null); e.currentTarget.reset();
  }
  async function toggle(a:any){const s=createClient();await s.from("activities").update({is_active:!a.is_active}).eq("id",a.id);setItems(items.map(i=>i.id===a.id?{...i,is_active:!i.is_active}:i));}
  return (
    <div>
      <h1 className="text-3xl font-black">Activities</h1><p className="mt-1 text-slate-400">{campName}</p>
      {error&&<div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-red-200">{error}</div>}
      <form onSubmit={submit} className="card mt-6 p-5">
        <h2 className="font-black">{editing?"Edit activity":"Add activity"}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <input className="field" name="name" defaultValue={editing?.name||""} placeholder="Activity name" required />
          <select className="field" name="category" defaultValue={editing?.category||"game"}><option value="game">Game</option><option value="hype_session">Hype Session</option></select>
          <input className="field md:col-span-2" name="description" defaultValue={editing?.description||""} placeholder="Description" />
          <input className="field" type="datetime-local" name="scheduled_at" defaultValue={editing?.scheduled_at?.slice(0,16)||""}/>
          <input className="field" type="number" min="0" name="max_points" defaultValue={editing?.max_points??""} placeholder="Maximum points" />
          <textarea className="field md:col-span-2" name="rules" rows={3} defaultValue={editing?JSON.stringify(editing.scoring_rules,null,2):'{"1":100,"2":75,"3":50,"participation":20}'} />
        </div>
        <div className="mt-4 flex gap-3"><button className="btn" type="submit">{editing?"Save activity":"Add activity"}</button>{editing&&<button type="button" className="btn btn-secondary" onClick={()=>setEditing(null)}>Cancel</button>}</div>
      </form>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {items.map(a=><article key={a.id} className="card p-5"><div className="flex justify-between gap-3"><div><h2 className="font-black">{a.name}</h2><p className="text-sm uppercase text-emerald-400">{a.category.replace("_"," ")}</p></div><span className="text-xs text-slate-400">{a.is_active?"Active":"Inactive"}</span></div><p className="mt-3 text-sm text-slate-400">{a.description||"No description"}</p><div className="mt-4 flex gap-2"><button className="btn btn-secondary text-sm" onClick={()=>setEditing(a)}>Edit</button><button className="btn btn-secondary text-sm" onClick={()=>toggle(a)}>{a.is_active?"Deactivate":"Activate"}</button></div></article>)}
      </div>
    </div>
  );
}
