"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      setError(authError.message.includes("Invalid login") ? "Email or password is incorrect." : authError.message);
      setLoading(false);
      return;
    }
    router.replace(search.get("next") || "/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-5">
      <form onSubmit={submit} className="card w-full max-w-md p-6 md:p-8">
        <div className="text-xs font-black tracking-[.28em] text-emerald-400">CAMP CLASH</div>
        <h1 className="mt-3 text-3xl font-black">Sign in</h1>
        {error && <div role="alert" className="mt-5 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{error}</div>}
        <label className="mt-6 block text-sm font-bold text-slate-300">Email
          <input className="field mt-2" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
        </label>
        <label className="mt-4 block text-sm font-bold text-slate-300">Password
          <div className="relative mt-2">
            <input className="field pr-12" type={visible ? "text" : "password"} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" className="absolute right-3 top-3 text-slate-400" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(v => !v)}>
              {visible ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </label>
        <button className="btn mt-6 w-full" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</button>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen flex items-center justify-center">Loading...</main>}>
      <LoginForm />
    </Suspense>
  );
}
