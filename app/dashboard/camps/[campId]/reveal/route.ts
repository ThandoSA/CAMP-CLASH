import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request:Request,{params}:{params:Promise<{campId:string}>}) {
 const {campId}=await params;const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Unauthorized"}, {status:401});
 const {data:membership}=await supabase.from("camp_memberships").select("role").eq("camp_id",campId).eq("user_id",user.id).maybeSingle();
 if(!membership||membership.role!="camp_admin")return NextResponse.json({error:"Camp admin access required"}, {status:403});
 const {data:camp}=await supabase.from("camps").select("slug,status").eq("id",campId).single();
 if(!camp||camp.status!=="completed")return NextResponse.json({error:"Complete the camp before revealing the champion."},{status:409});
 return NextResponse.redirect(new URL(`/display/${camp.slug}?reveal=1`,request.url));
}
