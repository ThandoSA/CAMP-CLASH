import Link from "next/link";
import { LayoutDashboard, Trophy, Users, Gamepad2, ClipboardList, UserPlus, Medal } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const links = [
  ["/dashboard", "Overview", LayoutDashboard],
  ["/dashboard/camps", "Camps", Trophy],
  ["/dashboard/teams", "Teams", Users],
  ["/dashboard/activities", "Activities", Gamepad2],
  ["/dashboard/leaders", "Leaders", UserPlus],
  ["/dashboard/scores", "Score ledger", ClipboardList],
  ["/leaderboard", "Leaderboard", Medal],
] as const;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-slate-800 bg-[#091425] p-4 md:min-h-screen md:border-b-0 md:border-r">
        <Link href="/dashboard" className="block text-sm font-black tracking-[.25em] text-emerald-400">CAMP CLASH</Link>
        <nav className="mt-5 flex gap-2 overflow-x-auto md:flex-col">
          {links.map(([href, label, Icon]) => (
            <Link key={href} href={href} className="flex min-w-max items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-300 hover:bg-slate-800 hover:text-white">
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <form action="/auth/signout" method="post" className="mt-4 hidden md:block">
          <button className="btn btn-secondary w-full" type="submit">Sign out</button>
        </form>
      </aside>
      <main className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
