"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Flame, Coffee, Zap, Volume2, VolumeX } from "lucide-react";

const MODE_TIMER = [
  { id: "fokus", label: "Fokus 25m", detik: 25 * 60, xp: 25, icon: Flame, warna: "#10b981", pesan: "Mode deep work nyala! HP taruh dulu ya do 🔥" },
  { id: "sprint", label: "Sprint 15m", detik: 15 * 60, xp: 15, icon: Zap, warna: "#f59e0b", pesan: "Gaspol 15 menit anti distraksi, pasti kelar!" },
  { id: "rehat", label: "Rehat 5m", detik: 5 * 60, xp: 5, icon: Coffee, warna: "#38bdf8", pesan: "Minum air putih & renggangin bahu bentar 🫂" },
];

function bunyikanChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.12);
      osc.stop(ctx.currentTime + idx * 0.12 + 0.36);
    });
  } catch {
    // Abaikan jika browser memblokir Web Audio
  }
}

export default function FocusTimer({ tugasAktif = [], onSelesaiSesi }) {
  const [modeId, setModeId] = useState("fokus");
  const modeAktif = MODE_TIMER.find((m) => m.id === modeId) || MODE_TIMER[0];

  const [sisaDetik, setSisaDetik] = useState(modeAktif.detik);
  const [berjalan, setBerjalan] = useState(false);
  const [suaraAktif, setSuaraAktif] = useState(true);
  const [targetTugas, setTargetTugas] = useState("");
  const [sesiSelesaiHariIni, setSesiSelesaiHariIni] = useState(0);
  const onSelesaiRef = useRef(onSelesaiSesi);
  onSelesaiRef.current = onSelesaiSesi;

  useEffect(() => {
    if (!berjalan) return undefined;
    const id = setInterval(() => {
      setSisaDetik((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setBerjalan(false);
          setSesiSelesaiHariIni((c) => c + 1);
          if (suaraAktif) bunyikanChime();
          onSelesaiRef.current?.({
            mode: modeAktif.label,
            xp: modeAktif.xp,
            tugas: targetTugas,
          });
          return modeAktif.detik;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [berjalan, modeAktif.detik, modeAktif.label, modeAktif.xp, suaraAktif, targetTugas]);

  function pilihMode(id) {
    const baru = MODE_TIMER.find((m) => m.id === id) || MODE_TIMER[0];
    setModeId(id);
    setBerjalan(false);
    setSisaDetik(baru.detik);
  }

  const menit = String(Math.floor(sisaDetik / 60)).padStart(2, "0");
  const detik = String(sisaDetik % 60).padStart(2, "0");
  const progres = 1 - sisaDetik / modeAktif.detik;
  const r = 48;
  const keliling = 2 * Math.PI * r;
  const offset = keliling * (1 - progres);

  return (
    <div className="rpg-card rpg-surface min-w-0 flex flex-col justify-between rounded-3xl border-2 border-emerald-200/70 bg-gradient-to-br from-white via-emerald-50/40 to-amber-50/40 p-4 sm:p-5 shadow-pop backdrop-blur-md">
      {/* Header + Mode Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h2 className="rpg-text-strong text-sm font-extrabold tracking-tight text-forest-950">
              Mode Fokus RPG
            </h2>
            <p className="rpg-text-muted text-[11px] font-medium text-slate-500">
              Selesai 1 sesi = <span className="font-bold text-amber-600">+{modeAktif.xp} XP</span>
              {sesiSelesaiHariIni > 0 ? ` • ${sesiSelesaiHariIni} sesi hari ini` : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSuaraAktif((s) => !s)}
          aria-label={suaraAktif ? "Matikan bunyi alarm fokus" : "Nyalakan bunyi alarm fokus"}
          className="rpg-press rounded-xl border border-slate-200/80 bg-white/80 p-2 text-slate-500 transition hover:text-forest-900"
        >
          {suaraAktif ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100/80 p-1">
        {MODE_TIMER.map((m) => {
          const Icon = m.icon;
          const aktif = m.id === modeId;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => pilihMode(m.id)}
              className={`rpg-press flex items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 sm:px-2 py-1.5 text-[10px] sm:text-[11px] font-bold transition ${
                aktif
                  ? "bg-forest-950 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white/70 hover:text-forest-950"
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Ring Timer + Target Task */}
      <div className="mt-4 flex flex-col sm:flex-row items-center gap-4">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
            <circle
              cx="56"
              cy="56"
              r={r}
              fill="none"
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth="9"
            />
            <circle
              cx="56"
              cy="56"
              r={r}
              fill="none"
              stroke={modeAktif.warna}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={keliling}
              strokeDashoffset={offset}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="rpg-text-strong text-2xl font-extrabold tracking-tight text-forest-950 tabular-nums">
              {menit}:{detik}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
              {berjalan ? "LIVE" : "SIAP"}
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 w-full space-y-2.5">
          <p className="rpg-text-muted text-xs font-medium leading-relaxed text-slate-600">
            {modeAktif.pesan}
          </p>

          {tugasAktif.length > 0 && (
            <select
              aria-label="Pilih fokus tugas"
              value={targetTugas}
              onChange={(e) => setTargetTugas(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-emerald-500"
            >
              <option value="">Fokus bebas (tanpa pilih tugas)</option>
              {tugasAktif.slice(0, 8).map((t) => (
                <option key={t.id} value={t.teks}>
                  🎯 {t.teks}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBerjalan((b) => !b)}
              className={`rpg-press flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition ${
                berjalan
                  ? "bg-amber-500 hover:bg-amber-600"
                  : "bg-gradient-to-r from-forest-900 via-emerald-800 to-teal-700 hover:brightness-110"
              }`}
            >
              {berjalan ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {berjalan ? "Jeda Dulu" : "Gas Fokus!"}
            </button>
            <button
              type="button"
              onClick={() => {
                setBerjalan(false);
                setSisaDetik(modeAktif.detik);
              }}
              aria-label="Reset timer fokus"
              className="rpg-press rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-slate-600 transition hover:bg-slate-50 hover:text-forest-950"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
