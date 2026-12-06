"use client";

import { useEffect, useRef, useState } from "react";
import {
  Command,
  Plus,
  Wallet,
  Sparkles,
  Sun,
  Moon,
  X,
  CheckSquare,
  RefreshCw,
  ArrowRight,
  Target,
  Lock,
} from "lucide-react";

export default function QuickCommandBar({
  tema,
  onToggleTema,
  onQuickTambahTugas,
  onQuickCatatUang,
  onPindahTab,
  onRefreshQuote,
  refreshingQuotes,
  onKunci,
  jamSekarang,
  avatarMood = "semangat",
}) {
  const [terbuka, setTerbuka] = useState(false);
  const [modeModal, setModeModal] = useState("menu"); // menu | tugas | uang
  const [teksTugas, setTeksTugas] = useState("");
  const [nominalUang, setNominalUang] = useState("");
  const [catatanUang, setCatatanUang] = useState("");
  const [kategoriUang, setKategoriUang] = useState("Makan");
  const [tipeUang, setTipeUang] = useState("keluar");
  const inputRef = useRef(null);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModeModal("menu");
        setTerbuka((v) => !v);
      } else if (e.key === "Escape") {
        setTerbuka(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (terbuka) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [terbuka, modeModal]);

  function bukaMode(m) {
    setModeModal(m);
    setTerbuka(true);
  }

  function submitTugas(e) {
    e.preventDefault();
    const bersih = teksTugas.trim();
    if (!bersih) return;
    onQuickTambahTugas(bersih);
    setTeksTugas("");
    setTerbuka(false);
  }

  function submitUang(e) {
    e.preventDefault();
    const angka = Number(String(nominalUang).replace(/[^\d]/g, ""));
    if (!angka || angka <= 0) return;
    onQuickCatatUang({
      tipe: tipeUang,
      jumlah: angka,
      kategori: kategoriUang,
      catatan: catatanUang.trim() || kategoriUang,
    });
    setNominalUang("");
    setCatatanUang("");
    setTerbuka(false);
  }

  return (
    <>
      {/* Mobile Native-Style App Header + 3-Col Symmetrical Quick Dock */}
      <div className="space-y-2.5 sm:hidden">
        <div className="rpg-surface flex items-center justify-between gap-2 rounded-2xl border-2 border-white/85 bg-white/85 px-3 py-2 shadow-soft backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={`/nadia/${avatarMood}.jpg`}
              alt="Nadia"
              className="h-8 w-8 shrink-0 rounded-xl object-cover border border-emerald-300"
            />
            <div className="min-w-0">
              <p className="rpg-text-strong truncate text-sm font-extrabold leading-tight text-forest-950">
                Nadia
              </p>
              <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {jamSekarang ? `${jamSekarang} WIB` : "Online 24/7"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => bukaMode("menu")}
              aria-label="Buka Menu Cepat"
              className="rpg-press flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-600"
            >
              <Command className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleTema}
              aria-label={tema === "dark" ? "Tema Matcha Terang" : "Tema Arcade Gelap"}
              className="rpg-press flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-forest-950 shadow-sm"
            >
              {tema === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-indigo-600" />
              )}
            </button>
            {onKunci && (
              <button
                type="button"
                onClick={onKunci}
                aria-label="Kunci layar"
                className="rpg-press flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Equal Quick Action Grid */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => bukaMode("tugas")}
            className="rpg-press flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-2.5 py-2.5 text-xs font-extrabold text-white shadow-sm"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Tugas</span>
          </button>
          <button
            type="button"
            onClick={() => bukaMode("uang")}
            className="rpg-press flex items-center justify-center gap-1.5 rounded-2xl bg-amber-500 px-2.5 py-2.5 text-xs font-extrabold text-white shadow-sm"
          >
            <Wallet className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Uang</span>
          </button>
          <button
            type="button"
            onClick={() => onPindahTab("nadia")}
            className="rpg-press flex items-center justify-center gap-1.5 rounded-2xl bg-forest-950 px-2.5 py-2.5 text-xs font-extrabold text-emerald-300 shadow-sm"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate">Nadia</span>
          </button>
        </div>
      </div>

      {/* Desktop / Tablet Sleek Toolbar */}
      <div className="rpg-surface hidden sm:flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-white/80 bg-white/80 px-3.5 py-2.5 shadow-soft backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => bukaMode("tugas")}
            className="rpg-press inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Tugas Cepat
          </button>
          <button
            type="button"
            onClick={() => bukaMode("uang")}
            className="rpg-press inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-amber-600"
          >
            <Wallet className="h-3.5 w-3.5" />
            Catat Uang
          </button>
          <button
            type="button"
            onClick={() => onPindahTab("nadia")}
            className="rpg-press inline-flex items-center gap-1.5 rounded-xl bg-forest-950 px-3 py-1.5 text-xs font-extrabold text-emerald-300 shadow-sm transition hover:bg-forest-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Chat Nadia
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => bukaMode("menu")}
            aria-label="Buka Command Palette (Ctrl+K)"
            className="rpg-press inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-emerald-300 hover:text-forest-950"
          >
            <Command className="h-3.5 w-3.5" />
            <span>Menu Cepat</span>
            <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-slate-500 border border-slate-200">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTema}
            aria-label={tema === "dark" ? "Ganti ke tema Matcha Pop Terang" : "Ganti ke tema Midnight Arcade Gelap"}
            title={tema === "dark" ? "Mode Matcha Pop (Terang)" : "Mode Midnight Arcade (Gelap)"}
            className="rpg-press inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-extrabold text-forest-950 shadow-sm transition hover:bg-amber-50"
          >
            {tema === "dark" ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span>Matcha</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-600" />
                <span>Arcade</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Modal Command Palette */}
      {terbuka && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command Bar Cepat Nadia"
          className="fixed inset-0 z-50 flex items-end sm:items-start justify-center bg-slate-950/55 px-3 pb-4 sm:px-4 sm:pt-24 backdrop-blur-sm"
          onClick={() => setTerbuka(false)}
        >
          <div
            className="animate-modal-in rpg-surface w-full max-w-lg overflow-hidden rounded-3xl border-2 border-emerald-200/80 bg-white shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Command className="h-4 w-4 text-emerald-600" />
                <span className="rpg-text-strong text-sm font-extrabold text-forest-950">
                  {modeModal === "tugas"
                    ? "Tambah Tugas Kilat"
                    : modeModal === "uang"
                      ? "Catat Transaksi Kilat"
                      : "Command Center Nadia"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTerbuka(false)}
                aria-label="Tutup command bar"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode Switch Pills */}
            <div className="flex gap-1.5 bg-slate-50/80 px-5 py-2.5 border-b border-slate-100">
              {[
                { id: "menu", label: "Pintasan" },
                { id: "tugas", label: "+ Tugas" },
                { id: "uang", label: "+ Uang" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModeModal(t.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    modeModal === t.id
                      ? "bg-forest-950 text-white"
                      : "text-slate-500 hover:bg-white hover:text-forest-950"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Body Modal */}
            <div className="p-4 sm:p-5 max-h-[70vh] overflow-y-auto">
              {modeModal === "menu" && (
                <div className="grid gap-2">
                  {[
                    {
                      label: "Tambah Tugas Baru",
                      desc: "Langsung masuk ke todolist & sync cloud",
                      icon: CheckSquare,
                      badge: "+15 XP",
                      onClick: () => setModeModal("tugas"),
                    },
                    {
                      label: "Catat Pengeluaran / Pemasukan",
                      desc: "Update saldo Kantong Harian dalam 3 detik",
                      icon: Wallet,
                      badge: "Kilat",
                      onClick: () => setModeModal("uang"),
                    },
                    {
                      label: "Ngobrol / Curhat sama Nadia",
                      desc: "Buka chat Gen Z AI & alat bantu keputusan",
                      icon: Sparkles,
                      badge: "Gemini 3.5",
                      onClick: () => {
                        onPindahTab("nadia");
                        setTerbuka(false);
                      },
                    },
                    {
                      label: "Buka Papan Tujuan & Jadwal",
                      desc: "Cek target jangka pendek/panjang & alarm",
                      icon: Target,
                      badge: "Telegram",
                      onClick: () => {
                        onPindahTab("overview");
                        setTerbuka(false);
                      },
                    },
                    {
                      label: refreshingQuotes ? "Lagi meracik 7 quote baru..." : "Refresh 7 Quote AI Baru",
                      desc: "Bikin batch quote fresh anti-bosen sekarang",
                      icon: RefreshCw,
                      badge: "AI Fresh",
                      onClick: () => {
                        onRefreshQuote?.();
                        setTerbuka(false);
                      },
                    },
                  ].map((aksi) => {
                    const Icon = aksi.icon;
                    return (
                      <button
                        key={aksi.label}
                        type="button"
                        onClick={aksi.onClick}
                        className="rpg-press rpg-surface-soft flex w-full items-center justify-between gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm border border-slate-100">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="rpg-text-strong truncate text-xs font-extrabold text-forest-950">
                              {aksi.label}
                            </p>
                            <p className="rpg-text-muted truncate text-[11px] text-slate-500">
                              {aksi.desc}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            {aksi.badge}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {modeModal === "tugas" && (
                <form onSubmit={submitTugas} className="space-y-3">
                  <label htmlFor="quick-task-input" className="rpg-text-muted block text-xs font-bold text-slate-600">
                    Mau beresin apa hari ini, Do?
                  </label>
                  <input
                    id="quick-task-input"
                    ref={inputRef}
                    type="text"
                    value={teksTugas}
                    onChange={(e) => setTeksTugas(e.target.value)}
                    placeholder="Contoh: Rapihin portfolio / bayar tagihan wifi..."
                    className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500"
                    required
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setTerbuka(false)}
                      className="rounded-xl px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="rpg-press rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
                    >
                      Gas Tambah!
                    </button>
                  </div>
                </form>
              )}

              {modeModal === "uang" && (
                <form onSubmit={submitUang} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTipeUang("keluar")}
                      className={`rounded-xl py-2 text-xs font-extrabold transition ${
                        tipeUang === "keluar"
                          ? "bg-rose-500 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      Pengeluaran
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipeUang("masuk")}
                      className={`rounded-xl py-2 text-xs font-extrabold transition ${
                        tipeUang === "masuk"
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      Pemasukan
                    </button>
                  </div>

                  <input
                    ref={inputRef}
                    type="number"
                    min="1"
                    value={nominalUang}
                    onChange={(e) => setNominalUang(e.target.value)}
                    placeholder="Nominal (contoh: 35000)"
                    className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-800 outline-none focus:border-amber-500 tabular-nums"
                    required
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={kategoriUang}
                      onChange={(e) => setKategoriUang(e.target.value)}
                      aria-label="Kategori transaksi"
                      className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                    >
                      <option value="Makan">Makan</option>
                      <option value="Transport">Transport</option>
                      <option value="Belanja">Belanja</option>
                      <option value="Tagihan">Tagihan</option>
                      <option value="Gaji">Gaji</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                    <input
                      type="text"
                      value={catatanUang}
                      onChange={(e) => setCatatanUang(e.target.value)}
                      placeholder="Catatan singkat..."
                      className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setTerbuka(false)}
                      className="rounded-xl px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="rpg-press rounded-xl bg-amber-500 px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-amber-600"
                    >
                      Simpan Transaksi
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
