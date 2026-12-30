"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  HeartPulse,
  LayoutDashboard,
  Lock,
  MessageCircle,
  Moon,
  Quote,
  RefreshCw,
  ShieldCheck,
  Sun,
  Swords,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";

// Lobby ala game (terinspirasi lobby MLBB): Nadia jadi pusat layar di kamarnya,
// info penting tampil kecil sebagai HUD, dan detail lengkap dibuka lewat panel samping.

export const LOBBY_PANELS = {
  overview: { judul: "Ringkasan Harian", lebar: "wide" },
  tugas: { judul: "Tugas, Misi & Fokus", lebar: "wide" },
  keuangan: { judul: "Keuangan & 3 Kantong", lebar: "wide" },
  jurnal: { judul: "Jurnal & Otak Nadia", lebar: "wide" },
  nadia: { judul: "Ngobrol sama Nadia", lebar: "narrow" },
};

const MENU_BAWAH = [
  { id: "overview", label: "Ringkasan", icon: LayoutDashboard },
  { id: "tugas", label: "Tugas", icon: CheckSquare },
  { id: "keuangan", label: "Keuangan", icon: Wallet },
  { id: "jurnal", label: "Jurnal & Otak", icon: BookOpen },
];

function rupiahRingkas(angka) {
  const n = Number(angka) || 0;
  const negatif = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${negatif}Rp ${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000_000) return `${negatif}Rp ${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (abs >= 10_000) return `${negatif}Rp ${Math.round(abs / 1000).toLocaleString("id-ID")} rb`;
  return `${negatif}Rp ${Math.round(abs).toLocaleString("id-ID")}`;
}

function TombolIkon({ label, onClick, children, aktif = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`rpg-press flex h-10 w-10 items-center justify-center rounded-xl border transition ${
        aktif
          ? "border-amber-300/80 bg-amber-300/20 text-amber-200"
          : "border-white/10 bg-slate-950/45 text-slate-100 hover:border-white/30 hover:bg-slate-900/70"
      } backdrop-blur-md`}
    >
      {children}
    </button>
  );
}

function MataUang({ icon: Icon, label, nilai, warna, onClick, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="rpg-press group flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/55 py-1 pl-1 pr-3.5 backdrop-blur-md transition hover:border-white/30"
    >
      <span className={`flex h-7 w-7 items-center justify-center rounded-full ${warna}`}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="flex flex-col items-start leading-none">
        <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
        <span className="mt-0.5 text-[13px] font-extrabold text-white tabular-nums">{nilai}</span>
      </span>
    </button>
  );
}

function TileKiri({ icon: Icon, label, sub, badge = false, onClick, warna }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rpg-press group relative flex w-full items-center gap-2.5 rounded-2xl border border-white/10 bg-slate-950/50 p-2 pr-3 text-left backdrop-blur-md transition hover:border-white/30 hover:bg-slate-900/70"
    >
      <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${warna}`}>
        <Icon className="h-5 w-5" />
        {badge && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-slate-950" />}
      </span>
      <span className="min-w-0">
        <span className="block text-[12px] font-bold text-white">{label}</span>
        {sub && <span className="block truncate text-[10.5px] font-medium text-slate-400">{sub}</span>}
      </span>
    </button>
  );
}

export default function NadiaLobby({
  stage,
  panelAktif,
  panelContent,
  onBukaPanel,
  onTutupPanel,
  profil,
  saldo,
  tugas = [],
  onToggleTugas,
  progresTugas,
  quest,
  kesehatan,
  quote,
  onNextQuote,
  statusNadia,
  tema,
  onToggleTema,
  onSync,
  syncing,
  onModeKlasik,
  onKunci,
}) {
  const [panelTugasTerbuka, setPanelTugasTerbuka] = useState(true);
  const panelInfo = panelAktif ? LOBBY_PANELS[panelAktif] : null;
  const panelLebar = panelInfo?.lebar === "wide";

  useEffect(() => {
    if (!panelAktif) return;
    function onKey(e) {
      if (e.key === "Escape") onTutupPanel?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelAktif, onTutupPanel]);

  const tugasAktif = tugas.filter((t) => !t.selesai);
  const tugasTampil = tugasAktif.slice(0, 6);
  const langkah = Number(kesehatan?.langkah) || 0;
  const tidur = Number(kesehatan?.jam_tidur) || 0;
  const questAktif = quest && !quest.selesai;

  // Saat panel detail terbuka, Nadia geser ke kiri supaya tetap kelihatan di samping panel
  const geserNadia = !panelAktif ? "0vw" : panelLebar ? "-31vw" : "-22vw";

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-slate-950 text-white">
      {/* Background kamar Nadia */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('/lobby/kamar-nadia.jpg'), radial-gradient(at 30% 20%, #4c1d95 0px, transparent 55%), radial-gradient(at 80% 80%, #9d174d 0px, transparent 55%), linear-gradient(135deg, #1e1b4b, #0f172a)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/70 via-transparent to-slate-950/80"
      />

      {/* Panggung Nadia (tengah — z-[25] agar tetap tajam & terang di sebelah panel Chat saat panel terbuka) */}
      <div
        className="absolute bottom-[78px] left-1/2 top-[70px] z-[25] w-[min(46vw,760px)] transition-transform duration-500 ease-out"
        style={{ transform: `translateX(calc(-50% + ${geserNadia}))` }}
      >
        {stage}
      </div>

      {/* ===== HUD Atas ===== */}
      <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 px-5 pt-4">
        {/* Profil kiri atas */}
        <button
          type="button"
          onClick={() => onBukaPanel("overview")}
          className="rpg-press flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/55 p-1.5 pr-4 text-left backdrop-blur-md transition hover:border-white/30"
        >
          <img
            src={`/nadia/${profil.mood}.jpg`}
            alt="Avatar Nadia"
            className="h-12 w-12 rounded-xl border-2 border-amber-300/80 object-cover"
          />
          <span className="min-w-[150px]">
            <span className="flex items-center gap-2">
              <span className="text-sm font-extrabold tracking-wide">ALDO</span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                <Flame className="h-3 w-3" />
                {profil.streakHari}
              </span>
            </span>
            <span className="mt-0.5 block text-[10.5px] font-semibold text-slate-300">
              Lv.{profil.level} • {profil.gelar}
            </span>
            <span className="mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-700"
                style={{ width: `${Math.max(4, profil.xpDalamLevel)}%` }}
              />
            </span>
          </span>
        </button>

        {/* Mata uang tengah atas */}
        <div className="flex items-center gap-2 pt-2">
          <MataUang
            icon={Wallet}
            label="Harian"
            nilai={rupiahRingkas(saldo.harian)}
            title={`Saldo Harian ${saldo.harianPenuh}`}
            warna="bg-emerald-400/20 text-emerald-300"
            onClick={() => onBukaPanel("keuangan")}
          />
          <MataUang
            icon={ShieldCheck}
            label="Darurat"
            nilai={rupiahRingkas(saldo.darurat)}
            title={`Dana Darurat ${saldo.daruratPenuh}`}
            warna="bg-amber-400/20 text-amber-300"
            onClick={() => onBukaPanel("keuangan")}
          />
          <MataUang
            icon={TrendingUp}
            label="Investasi"
            nilai={rupiahRingkas(saldo.investasi)}
            title={`Investasi ${saldo.investasiPenuh}`}
            warna="bg-sky-400/20 text-sky-300"
            onClick={() => onBukaPanel("keuangan")}
          />
        </div>

        {/* Ikon kanan atas */}
        <div className="flex items-center gap-1.5 pt-1.5">
          <span className="mr-1 rounded-xl border border-white/10 bg-slate-950/45 px-3 py-2 text-xs font-bold tabular-nums text-slate-200 backdrop-blur-md">
            {profil.salam} • {profil.jam}
          </span>
          <TombolIkon label="Sinkronkan data" onClick={onSync}>
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          </TombolIkon>
          <TombolIkon label={tema === "dark" ? "Panel mode terang" : "Panel mode gelap"} onClick={onToggleTema}>
            {tema === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </TombolIkon>
          <TombolIkon label="Pindah ke Mode Klasik" onClick={onModeKlasik}>
            <LayoutDashboard className="h-4 w-4" />
          </TombolIkon>
          <TombolIkon label="Kunci dashboard" onClick={onKunci}>
            <Lock className="h-4 w-4 text-rose-300" />
          </TombolIkon>
        </div>
      </header>

      {/* ===== Kolom Kiri ===== */}
      <aside
        className={`absolute left-5 top-[92px] z-10 flex w-[230px] flex-col gap-2 transition-opacity duration-300 ${
          panelAktif ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="mb-1 rounded-2xl border border-white/10 bg-slate-950/50 p-3 backdrop-blur-md">
          <p className="mb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-300/90">
            Status Hari Ini
          </p>
          <p className="text-[12px] font-bold leading-snug text-white">{statusNadia.judul}</p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">{statusNadia.sub}</p>
        </div>
        <TileKiri
          icon={Swords}
          label="Misi Harian"
          sub={quest ? (quest.selesai ? "Selesai ✓ — minta misi baru" : quest.judul) : "Minta misi dari Nadia"}
          badge={Boolean(questAktif)}
          warna="bg-amber-400/20 text-amber-300"
          onClick={() => onBukaPanel("tugas")}
        />
        <TileKiri
          icon={HeartPulse}
          label="Kesehatan"
          sub={`${langkah.toLocaleString("id-ID")} langkah • tidur ${tidur || "-"} jam`}
          warna="bg-rose-400/20 text-rose-300"
          onClick={() => onBukaPanel("overview")}
        />
        <TileKiri
          icon={BookOpen}
          label="Jurnal & Otak"
          sub="Curhat & ingatan Nadia"
          warna="bg-violet-400/20 text-violet-300"
          onClick={() => onBukaPanel("jurnal")}
        />
        {quote && (
          <button
            type="button"
            onClick={onNextQuote}
            title="Ganti quote"
            className="rpg-press mt-1 rounded-2xl border border-white/10 bg-slate-950/45 p-3 text-left backdrop-blur-md transition hover:border-white/30"
          >
            <Quote className="h-3.5 w-3.5 text-amber-300/80" />
            <p className="mt-1 line-clamp-3 text-[11px] italic leading-relaxed text-slate-200">{quote.teks}</p>
            <p className="mt-1 text-[10px] font-semibold text-slate-400">— {quote.penulis}</p>
          </button>
        )}
      </aside>

      {/* ===== Panel Tugas Kanan (ala daftar teman MLBB) ===== */}
      <aside
        className={`absolute right-0 top-[92px] z-10 flex items-start transition-all duration-300 ${
          panelAktif ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <button
          type="button"
          onClick={() => setPanelTugasTerbuka((v) => !v)}
          aria-label={panelTugasTerbuka ? "Lipat daftar tugas" : "Buka daftar tugas"}
          className="mt-16 flex h-12 w-6 items-center justify-center rounded-l-xl border border-r-0 border-white/10 bg-slate-950/60 text-slate-300 backdrop-blur-md hover:text-white"
        >
          {panelTugasTerbuka ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        {panelTugasTerbuka && (
          <div className="mr-5 w-[260px] rounded-2xl border border-white/10 bg-slate-950/60 p-3 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-extrabold tracking-wide">TUGAS HARI INI</p>
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 tabular-nums">
                {progresTugas.selesai}/{progresTugas.total}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-500"
                style={{ width: `${progresTugas.persen}%` }}
              />
            </div>
            <ul className="mt-2.5 space-y-1.5">
              {tugasTampil.length === 0 ? (
                <li className="rounded-xl bg-white/5 p-3 text-center text-[11px] text-slate-400">
                  {progresTugas.total > 0 ? "Semua beres, slay! 🏆" : "Belum ada tugas. Tambah dulu yuk!"}
                </li>
              ) : (
                tugasTampil.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => onToggleTugas(t.id)}
                      title="Tandai selesai"
                      className="group flex w-full items-center gap-2.5 rounded-xl border border-white/5 bg-white/5 px-2.5 py-2 text-left transition hover:border-emerald-300/40 hover:bg-emerald-400/10"
                    >
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-400 group-hover:border-emerald-300" />
                      <span className="line-clamp-2 text-[11.5px] font-medium leading-snug text-slate-100">{t.teks}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
            <button
              type="button"
              onClick={() => onBukaPanel("tugas")}
              className="mt-2.5 w-full rounded-xl bg-white/10 py-1.5 text-[11px] font-bold text-slate-100 transition hover:bg-white/20"
            >
              {tugasAktif.length > tugasTampil.length
                ? `Lihat semua (${tugasAktif.length})`
                : "Kelola tugas"}
            </button>
          </div>
        )}
      </aside>

      {/* ===== Bar Bawah ===== */}
      <nav className="absolute inset-x-0 bottom-0 z-10 flex h-[74px] items-stretch border-t border-white/10 bg-gradient-to-r from-slate-950/95 via-indigo-950/90 to-slate-950/95 backdrop-blur-md">
        <div className="flex items-center gap-3 pl-5 pr-6">
          <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-600 text-lg font-black text-slate-950 shadow-lg">
            {profil.level}
          </div>
          <div className="leading-tight">
            <p className="text-[11px] font-bold text-slate-300">Level</p>
            <p className="text-[12px] font-extrabold tabular-nums text-white">{profil.xpDalamLevel}/100 XP</p>
          </div>
        </div>
        <div className="flex flex-1 items-center">
          {MENU_BAWAH.map((m, i) => {
            const Icon = m.icon;
            const aktif = panelAktif === m.id;
            return (
              <div key={m.id} className="flex items-center">
                {i > 0 && <span className="h-6 w-px bg-white/15" />}
                <button
                  type="button"
                  onClick={() => (aktif ? onTutupPanel() : onBukaPanel(m.id))}
                  aria-pressed={aktif}
                  className={`flex items-center gap-2 px-6 py-2 text-[14px] font-bold tracking-wide transition ${
                    aktif ? "text-amber-300" : "text-slate-200 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {m.label}
                </button>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => (panelAktif === "nadia" ? onTutupPanel() : onBukaPanel("nadia"))}
          className="rpg-press group relative my-2 mr-5 flex min-w-[260px] items-center justify-center gap-3 overflow-hidden rounded-xl border-2 border-amber-200/80 bg-gradient-to-b from-amber-200 via-amber-300 to-amber-500 px-8 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.35)] transition hover:brightness-110"
        >
          <span className="animate-shimmer pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
          <MessageCircle className="h-6 w-6" />
          <span className="text-lg font-black tracking-wide">
            {panelAktif === "nadia" ? "TUTUP CHAT" : "NGOBROL SAMA NADIA"}
          </span>
        </button>
      </nav>

      {/* Slide-Over Detail Panel (muncul dari kanan, Nadia tetap live di kiri!) */}
      {panelAktif && panelContent && (
        <>
          <div
            aria-hidden="true"
            onClick={onTutupPanel}
            className="fixed inset-0 z-20 bg-slate-950/35 backdrop-blur-[2px] transition-opacity"
          />
          <section
            role="dialog"
            aria-label={panelInfo?.judul || "Detail Nadia"}
            className={`fixed bottom-[78px] right-4 top-[78px] z-30 flex flex-col overflow-hidden rounded-3xl border border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl animate-modal-in ${
              tema === "dark"
                ? "bg-slate-950/92 text-slate-100"
                : "bg-[#f3f7f4]/95 text-slate-900"
            } ${
              panelLebar
                ? "w-[min(980px,62vw)]"
                : "w-[min(540px,42vw)]"
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-between border-b px-5 py-3.5 ${
                tema === "dark"
                  ? "border-white/10 bg-slate-900/70"
                  : "border-slate-200/80 bg-white/80"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <h2 className="text-sm font-extrabold tracking-tight">
                  {panelInfo?.judul || "Detail"}
                </h2>
                <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                  ESC untuk tutup
                </span>
              </div>
              <button
                type="button"
                onClick={onTutupPanel}
                aria-label="Tutup panel detail"
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                  tema === "dark"
                    ? "bg-white/10 text-slate-200 hover:bg-white/20"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {panelContent}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
