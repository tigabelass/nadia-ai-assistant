"use client";

import { Footprints, Moon, HeartPulse, Flame, Watch } from "lucide-react";

function RingStat({ label, nilai, satuan, persen, warna, bgRing, badge, icon: Icon, pulseIcon = false }) {
  const r = 24;
  const keliling = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Math.round(persen || 0)));
  const offset = keliling * (1 - clamped / 100);

  return (
    <div className="rpg-card rpg-surface-soft min-w-0 flex items-center gap-2.5 sm:gap-3 rounded-2xl border border-slate-100/90 bg-white/80 p-2.5 sm:p-3 shadow-sm">
      <div className="relative flex h-11 w-11 sm:h-14 sm:w-14 shrink-0 items-center justify-center">
        <svg className="h-11 w-11 sm:h-14 sm:w-14 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={bgRing}
            strokeWidth="5.5"
          />
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={warna}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={keliling}
            strokeDashoffset={offset}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <Icon
            className={`h-4 w-4 ${pulseIcon ? "animate-heartbeat" : ""}`}
            style={{ color: warna }}
          />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="rpg-text-muted truncate text-[10px] sm:text-[11px] font-semibold text-slate-500">
            {label}
          </span>
          <span
            className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] sm:text-[10px] font-extrabold tabular-nums"
            style={{ backgroundColor: bgRing, color: warna }}
          >
            {badge || `${clamped}%`}
          </span>
        </div>
        <p className="rpg-text-strong mt-0.5 truncate text-sm sm:text-base font-extrabold tracking-tight text-forest-950 tabular-nums">
          {nilai} <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400">{satuan}</span>
        </p>
      </div>
    </div>
  );
}

export default function WatchTelemetry({ kesehatan }) {
  const langkah = Number(kesehatan?.langkah) || 0;
  const tidur = Number(kesehatan?.jam_tidur) || 0;
  const detak = Number(kesehatan?.detak_jantung) || 0;
  const kalori = Number(kesehatan?.kalori) || 0;

  const persenLangkah = Math.min(100, (langkah / 8000) * 100);
  const persenTidur = Math.min(100, (tidur / 7.5) * 100);
  const persenDetak = detak > 0 ? Math.min(100, Math.max(25, ((detak - 40) / 100) * 100)) : 0;
  const persenKalori = Math.min(100, (kalori / 500) * 100);

  let statusNadia = "Watch standby — jalan dikit yuk biar badan nggak kaku 👀";
  if (tidur > 0 && tidur < 6) {
    statusNadia = `Tidur baru ${tidur} jam nih do, nanti malem wajib tidur lebih cepet ya 🫂`;
  } else if (langkah >= 8000) {
    statusNadia = "Gokil udah 8.000+ langkah! Buff stamina +100 hari ini 🔥";
  } else if (langkah >= 4000 && tidur >= 7) {
    statusNadia = "Vibes sehat banget hari ini — tidur cukup & langkah aktif aman ✨";
  } else if (detak > 0 || langkah > 0 || kalori > 0) {
    statusNadia = "Data Redmi Watch udah nyambung live — gas terus jaga ritmenya!";
  }

  const labelDetak =
    detak === 0 ? "Idle" : detak < 60 ? "Santai" : detak <= 100 ? "Normal" : "Aktif";

  return (
    <section className="rpg-card rpg-surface rounded-3xl border-2 border-white/80 bg-white/85 p-4 sm:p-5 shadow-pop backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-sm">
            <Watch className="h-5 w-5" />
            <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400 animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="rpg-text-strong text-sm font-extrabold text-forest-950">
                Redmi Watch 5 Lite
              </h2>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                {kesehatan?.tanggal ? `Sync ${kesehatan.tanggal}` : "Live Sync"}
              </span>
            </div>
            <p className="rpg-text-muted mt-0.5 text-xs font-medium text-slate-500 leading-snug">
              {statusNadia}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <RingStat
          label="Langkah"
          nilai={langkah.toLocaleString("id-ID")}
          satuan="/ 8rb"
          persen={persenLangkah}
          warna="#10b981"
          bgRing="rgba(16, 185, 129, 0.14)"
          icon={Footprints}
        />
        <RingStat
          label="Tidur"
          nilai={tidur || 0}
          satuan="jam"
          persen={persenTidur}
          warna="#0ea5e9"
          bgRing="rgba(14, 165, 233, 0.14)"
          badge={tidur === 0 ? "0%" : tidur >= 7 ? "Ideal" : "Kurang"}
          icon={Moon}
        />
        <RingStat
          label="Detak Jantung"
          nilai={detak || 0}
          satuan="bpm"
          persen={persenDetak}
          warna="#f43f5e"
          bgRing="rgba(244, 63, 94, 0.14)"
          badge={labelDetak}
          icon={HeartPulse}
          pulseIcon={detak > 0}
        />
        <RingStat
          label="Kalori Aktif"
          nilai={kalori.toLocaleString("id-ID")}
          satuan="kkal"
          persen={persenKalori}
          warna="#f59e0b"
          bgRing="rgba(245, 158, 11, 0.15)"
          icon={Flame}
        />
      </div>
    </section>
  );
}
