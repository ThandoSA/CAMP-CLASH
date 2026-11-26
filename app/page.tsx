import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6 text-center">
      <section className="card max-w-xl p-8 md:p-12">
        <div className="text-sm font-black tracking-[0.35em] text-emerald-400">CAMP CLASH</div>
        <h1 className="mt-4 text-5xl md:text-7xl font-black">ONE CAMP.<br />ONE CHAMPION.</h1>
        <p className="mt-5 text-slate-300">Live team competition and points tracking.</p>
        <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
          <Link className="btn" href="/login">Sign in</Link>
          <Link className="btn btn-secondary" href="/leaderboard">Member leaderboard</Link>
        </div>
      </section>
    </main>
  );
}
