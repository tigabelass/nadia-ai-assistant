"use client";

import { useState } from "react";
import { Lock, ArrowRight, Sparkles, Loader2 } from "lucide-react";

export default function LockScreen({ onUnlock, error, loading }) {
  const [pin, setPin] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (!pin.trim() || loading) return;
    onUnlock(pin.trim());
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest-950/35 backdrop-blur-md">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white/95 p-8 shadow-elevated border border-white/80">
        {/* Dekorasi cahaya lembut */}
        <div className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-emerald-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-44 w-44 rounded-full bg-amber-200/30 blur-3xl" />

        <div className="relative flex flex-col items-center text-center">
          <img
            src="/nadia/semangat.jpg"
            alt="Nadia"
            className="mb-4 h-16 w-16 rounded-2xl object-cover border-2 border-emerald-200 shadow-glow"
          />

          <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-800 border border-forest-100 mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            Nadia • Asisten Pribadi 24/7
          </span>

          <h1 className="text-2xl font-bold tracking-tight text-forest-950">
            Hai Aldo, selamat datang!
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Masukkan PIN Admin untuk membuka ruang kendali pribadimu bareng Nadia.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 w-full space-y-3">
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN Admin..."
              autoFocus
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3.5 text-center text-base font-semibold tracking-widest text-forest-950 outline-none transition focus:border-forest-900 focus:bg-white focus:ring-4 focus:ring-forest-900/10"
            />
            <button
              type="submit"
              disabled={loading || !pin.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-forest-900 to-forest-800 px-5 py-3.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Masuk ke Dashboard
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {error && (
            <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
