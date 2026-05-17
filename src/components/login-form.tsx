"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    setLoading(false);
    if (!response.ok) {
      setError("Credenziali non valide o configurazione mancante.");
      return;
    }

    window.location.href = "/";
  }

  return (
    <section className="w-full max-w-md rounded-lg border border-white/10 bg-white/[0.06] p-8 shadow-2xl shadow-black/30 backdrop-blur">
      <div className="mb-8 flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-md bg-emerald-400 text-slate-950">
          <ShieldCheck size={24} aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-white">VPS Manager</h1>
          <p className="text-sm text-emerald-100/70">Accesso dashboard IONOS</p>
        </div>
      </div>

      <form className="space-y-5" onSubmit={onSubmit}>
        <label className="block">
          <span className="mb-2 block text-sm text-emerald-50/80">Email admin</span>
          <input
            className="w-full rounded-md border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none ring-emerald-300/40 transition focus:border-emerald-300 focus:ring-4"
            type="text"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm text-emerald-50/80">Password</span>
          <input
            className="w-full rounded-md border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none ring-emerald-300/40 transition focus:border-emerald-300 focus:ring-4"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        {error ? <p className="rounded-md bg-rose-500/15 px-4 py-3 text-sm text-rose-100">{error}</p> : null}

        <button
          className="flex w-full items-center justify-center rounded-md bg-emerald-300 px-4 py-3 font-semibold text-slate-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
          disabled={loading}
        >
          {loading ? "Accesso..." : "Entra"}
        </button>
      </form>
    </section>
  );
}
