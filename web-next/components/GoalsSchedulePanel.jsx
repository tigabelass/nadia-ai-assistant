"use client";

import { useState } from "react";
import { Target, BellRing, Plus, Check, Trash2, Clock, Sparkles } from "lucide-react";

const NAMA_ULANG = {
  sekali: "Sekali",
  harian: "Tiap Hari",
  mingguan: "Mingguan",
};

export default function GoalsSchedulePanel({
  tujuan = [],
  jadwal = [],
  onUpdateTujuan,
  onUpdateJadwal,
  onGoalSelesai,
}) {
  const [filterTipe, setFilterTipe] = useState("semua");
  const [formTujuanTerbuka, setFormTujuanTerbuka] = useState(false);
  const [judulTujuan, setJudulTujuan] = useState("");
  const [tipeTujuan, setTipeTujuan] = useState("pendek");
  const [katTujuan, setKatTujuan] = useState("Karir");

  const [formJadwalTerbuka, setFormJadwalTerbuka] = useState(false);
  const [judulJadwal, setJudulJadwal] = useState("");
  const [jamJadwal, setJamJadwal] = useState("08:00");
  const [ulangJadwal, setUlangJadwal] = useState("harian");

  const tujuanTerfilter = (tujuan || []).filter((t) =>
    filterTipe === "semua" ? true : t.tipe === filterTipe
  );
  const jadwalAktif = (jadwal || []).filter((j) => j && j.aktif !== false);

  function tambahTujuanBaru(e) {
    e.preventDefault();
    const judul = judulTujuan.trim();
    if (!judul) return;
    const item = {
      id: Date.now(),
      tipe: tipeTujuan,
      judul,
      kategori: katTujuan,
      progres: 0,
      status: "aktif",
      dibuat: new Date().toISOString().slice(0, 10),
    };
    onUpdateTujuan([...(tujuan || []), item]);
    setJudulTujuan("");
    setFormTujuanTerbuka(false);
  }

  function tambahProgresTujuan(id, delta) {
    let baruSelesai = null;
    const next = (tujuan || []).map((t) => {
      if (t.id !== id) return t;
      const sebelum = Number(t.progres) || 0;
      const sesudah = Math.min(100, Math.max(0, sebelum + delta));
      const selesai = sesudah >= 100;
      if (selesai && t.status !== "selesai") baruSelesai = t.judul;
      return { ...t, progres: sesudah, status: selesai ? "selesai" : "aktif" };
    });
    onUpdateTujuan(next);
    if (baruSelesai) onGoalSelesai?.(baruSelesai);
  }

  function hapusTujuan(id) {
    onUpdateTujuan((tujuan || []).filter((t) => t.id !== id));
  }

  function tambahJadwalBaru(e) {
    e.preventDefault();
    const judul = judulJadwal.trim();
    if (!judul || !/^\d{2}:\d{2}$/.test(jamJadwal)) return;
    const item = {
      id: Date.now(),
      judul,
      jam: jamJadwal,
      ulang: ulangJadwal,
      tanggal: ulangJadwal === "sekali" ? new Date().toISOString().slice(0, 10) : "",
      hari: ulangJadwal === "mingguan" ? [1, 3, 5] : [],
      aktif: true,
      terakhir_kirim: "",
      snooze_hingga: "",
    };
    onUpdateJadwal([...(jadwal || []), item]);
    setJudulJadwal("");
    setFormJadwalTerbuka(false);
  }

  function toggleAktifJadwal(id) {
    onUpdateJadwal(
      (jadwal || []).map((j) => (j.id === id ? { ...j, aktif: j.aktif === false } : j))
    );
  }

  function hapusJadwal(id) {
    onUpdateJadwal((jadwal || []).filter((j) => j.id !== id));
  }

  return (
    <section className="grid gap-4 sm:gap-6 xl:grid-cols-12">
      {/* Panel Tujuan (Goals) */}
      <div className="min-w-0 xl:col-span-7 rpg-card rpg-surface rounded-3xl border-2 border-white/80 bg-white/85 p-4 sm:p-5 shadow-pop backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                <Target className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="rpg-text-strong truncate text-sm font-extrabold text-forest-950">
                  Papan Tujuan & Target
                </h2>
                <p className="rpg-text-muted truncate text-[11px] text-slate-500">
                  Sinkron sama <code className="font-bold">/tujuan</code> Telegram
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFormTujuanTerbuka((v) => !v)}
              className="sm:hidden rpg-press shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              Baru
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="grid flex-1 sm:flex-none grid-cols-3 rounded-full bg-slate-100 p-0.5 text-[11px] font-bold">
              {[
                { id: "semua", label: "Semua" },
                { id: "pendek", label: "Pendek" },
                { id: "panjang", label: "Panjang" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTipe(tab.id)}
                  className={`rounded-full px-2.5 py-1 text-center transition ${
                    filterTipe === tab.id
                      ? "bg-forest-950 text-white"
                      : "text-slate-500 hover:text-forest-950"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFormTujuanTerbuka((v) => !v)}
              className="hidden sm:inline-flex rpg-press shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Baru
            </button>
          </div>
        </div>

        {formTujuanTerbuka && (
          <form
            onSubmit={tambahTujuanBaru}
            className="animate-modal-in mt-3.5 grid gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 sm:grid-cols-12"
          >
            <input
              type="text"
              value={judulTujuan}
              onChange={(e) => setJudulTujuan(e.target.value)}
              placeholder="Contoh: Nabung 10 juta / lancar TypeScript..."
              className="sm:col-span-6 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-emerald-600"
              required
            />
            <select
              value={tipeTujuan}
              onChange={(e) => setTipeTujuan(e.target.value)}
              aria-label="Jangka waktu tujuan"
              className="sm:col-span-3 rounded-xl border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="pendek">Jangka Pendek</option>
              <option value="panjang">Jangka Panjang</option>
            </select>
            <select
              value={katTujuan}
              onChange={(e) => setKatTujuan(e.target.value)}
              aria-label="Kategori tujuan"
              className="sm:col-span-3 rounded-xl border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="Karir">Karir</option>
              <option value="Finansial">Finansial</option>
              <option value="Kesehatan">Kesehatan</option>
              <option value="Belajar">Belajar</option>
              <option value="Umum">Umum</option>
            </select>
            <div className="sm:col-span-12 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormTujuanTerbuka(false)}
                className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rpg-press rounded-xl bg-forest-950 px-4 py-1.5 text-xs font-bold text-white"
              >
                Simpan Target
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {tujuanTerfilter.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-emerald-500/70" />
              <p className="mt-2 text-xs font-semibold text-slate-500">
                Belum ada tujuan aktif di kategori ini.
              </p>
              <p className="text-[11px] text-slate-400">
                Klik tombol <strong>+ Baru</strong> atau ketik <code>/tujuan</code> di Telegram!
              </p>
            </div>
          ) : (
            tujuanTerfilter.map((g) => {
              const p = Math.min(100, Math.max(0, Number(g.progres) || 0));
              const selesai = g.status === "selesai" || p >= 100;
              return (
                <div
                  key={g.id}
                  className={`rpg-surface-soft rounded-2xl border p-3.5 transition ${
                    selesai
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-slate-100 bg-slate-50/60 hover:border-emerald-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          g.tipe === "panjang"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {g.tipe === "panjang" ? "Panjang" : "Pendek"}
                      </span>
                      <p
                        className={`rpg-text-strong truncate text-xs font-bold ${
                          selesai ? "line-through text-emerald-700" : "text-forest-950"
                        }`}
                      >
                        {g.judul}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {!selesai && (
                        <>
                          <button
                            type="button"
                            onClick={() => tambahProgresTujuan(g.id, 10)}
                            className="rpg-press rounded-lg bg-emerald-100 px-2 py-1 text-[10px] font-extrabold text-emerald-800 hover:bg-emerald-200"
                          >
                            +10%
                          </button>
                          <button
                            type="button"
                            onClick={() => tambahProgresTujuan(g.id, 100)}
                            aria-label={`Selesaikan tujuan ${g.judul}`}
                            className="rpg-press rounded-lg bg-forest-900 p-1 text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => hapusTujuan(g.id)}
                        aria-label={`Hapus tujuan ${g.judul}`}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          selesai
                            ? "bg-emerald-500"
                            : "bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-400"
                        }`}
                        style={{ width: `${p}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-extrabold text-slate-600 tabular-nums">
                      {p}%
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Panel Jadwal & Pengingat Aktif */}
      <div className="min-w-0 xl:col-span-5 rpg-card rpg-surface rounded-3xl border-2 border-white/80 bg-white/85 p-4 sm:p-5 shadow-pop backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm">
              <BellRing className="h-4 w-4" />
            </div>
            <div>
              <h2 className="rpg-text-strong text-sm font-extrabold text-forest-950">
                Jadwal & Alarm Nadia
              </h2>
              <p className="rpg-text-muted text-[11px] text-slate-500">
                {jadwalAktif.length} pengingat aktif • otomatis ping Telegram
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFormJadwalTerbuka((v) => !v)}
            className="rpg-press inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-amber-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Alarm
          </button>
        </div>

        {formJadwalTerbuka && (
          <form
            onSubmit={tambahJadwalBaru}
            className="animate-modal-in mt-3.5 space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3"
          >
            <input
              type="text"
              value={judulJadwal}
              onChange={(e) => setJudulJadwal(e.target.value)}
              placeholder="Contoh: Minum vitamin / review coding..."
              className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-amber-500"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={jamJadwal}
                onChange={(e) => setJamJadwal(e.target.value)}
                aria-label="Jam pengingat WIB"
                className="rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 outline-none"
                required
              />
              <select
                value={ulangJadwal}
                onChange={(e) => setUlangJadwal(e.target.value)}
                aria-label="Frekuensi pengingat"
                className="rounded-xl border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="harian">Tiap Hari</option>
                <option value="sekali">Sekali Saja</option>
                <option value="mingguan">Mingguan (Sen/Rab/Jum)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormJadwalTerbuka(false)}
                className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rpg-press rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
              >
                Pasang Alarm
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 space-y-2 max-h-64 overflow-y-auto pr-1">
          {(jadwal || []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center">
              <Clock className="mx-auto h-6 w-6 text-amber-500/70" />
              <p className="mt-2 text-xs font-semibold text-slate-500">
                Belum ada pengingat terjadwal.
              </p>
              <p className="text-[11px] text-slate-400">
                Pasang di sini atau chat Nadia: &ldquo;ingetin tiap jam 21:00 belajar&rdquo;
              </p>
            </div>
          ) : (
            jadwal.map((j) => {
              const aktif = j.aktif !== false;
              return (
                <div
                  key={j.id}
                  className={`rpg-surface-soft flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 transition ${
                    aktif
                      ? "border-amber-100 bg-amber-50/40"
                      : "border-slate-100 bg-slate-50/50 opacity-60"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0 rounded-xl bg-forest-950 px-2.5 py-1 text-xs font-extrabold text-amber-300 tabular-nums">
                      {j.jam}
                    </span>
                    <div className="min-w-0">
                      <p className="rpg-text-strong truncate text-xs font-bold text-forest-950">
                        {j.judul}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-400">
                        {NAMA_ULANG[j.ulang] || "Sekali"} • WIB
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleAktifJadwal(j.id)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                        aktif
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                          : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                      }`}
                    >
                      {aktif ? "ON" : "OFF"}
                    </button>
                    <button
                      type="button"
                      onClick={() => hapusJadwal(j.id)}
                      aria-label={`Hapus jadwal ${j.judul}`}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
