"use client";

import { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Zap, Flame, Loader2 } from "lucide-react";
import { jawabInstanNadia } from "./nadiaInstantAnswers";

const GAYA_LIST = [
  { id: "santai", label: "Santai" },
  { id: "tegas", label: "Tegas" },
  { id: "ringkas", label: "Ringkas" },
];

export default function NadiaChat({
  apiBase,
  adminPin,
  tugas,
  transaksi,
  pengaturan,
  streak,
  onTransaksiDitambah,
  onDataSync,
  onToast,
  formatRupiah,
  onMoodChange,
  onSpeak,
}) {
  const [gaya, setGaya] = useState("santai");
  const [moodNadia, setMoodNadia] = useState("semangat");
  const [inputCatat, setInputCatat] = useState("");
  const [loadingCatat, setLoadingCatat] = useState(false);
  const [statusCatat, setStatusCatat] = useState("");

  const [inputTanya, setInputTanya] = useState("");
  const [loadingTanya, setLoadingTanya] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "nadia",
      mood: "semangat",
      text: "Hii Aldo! Aku Nadia nihh. Mau catat jajan, cek saldo, minta di-roast, atau sekadar curhat santai? Langsung chat di sini aja yuk!",
    },
  ]);

  const chatEndRef = useRef(null);
  const putaranInstanRef = useRef(0);

  function updateMood(next) {
    setMoodNadia(next);
    onMoodChange?.(next);
  }

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loadingTanya]);

  function headers() {
    return {
      "Content-Type": "application/json",
      "X-Admin-Pin": adminPin,
    };
  }

  async function handleCatat(e) {
    e?.preventDefault();
    const teks = inputCatat.trim();
    if (!teks || loadingCatat) return;

    setLoadingCatat(true);
    updateMood("mikir");
    setStatusCatat("");
    try {
      const res = await fetch(`${apiBase}/api/catat`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ teks }),
      });
      const raw = await res.text();
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        updateMood("peduli");
        setStatusCatat("Server sedang sibuk (" + res.status + "). Coba lagi sebentar ya.");
        return;
      }
      if (!res.ok) {
        updateMood("peduli");
        setStatusCatat("Error: " + (data.error || "Gagal memproses."));
        return;
      }
      if (!data.valid) {
        updateMood("peduli");
        setStatusCatat(data.pesan);
        return;
      }

      onTransaksiDitambah(data);
      updateMood("senang");
      onSpeak?.({
        mood: "senang",
        nod: true,
        text: `Sip Aldo, transaksi ${data.catatan || data.kategori} sebesar ${data.jumlah} rupiah udah aku catat rapi ya!`,
      });
      if (data.tipe === "transfer") {
        setStatusCatat(
          `Pindah Kantong: ${data.dari} → ${data.ke} (${formatRupiah(data.jumlah)}) - ${data.catatan}`
        );
      } else {
        const tanda = data.tipe === "masuk" ? "+" : "-";
        setStatusCatat(
          `Tercatat: [${data.kategori} • ${data.kantong || "Harian"}] ${tanda}${formatRupiah(data.jumlah)} - ${data.catatan}`
        );
      }
      setInputCatat("");
      onToast("Nadia berhasil mencatat transaksimu!");
    } catch (err) {
      setStatusCatat("Gagal terhubung ke Nadia: " + err.message);
    } finally {
      setLoadingCatat(false);
    }
  }

  async function kirimPertanyaan(teksCustom) {
    const pertanyaan = typeof teksCustom === "string" ? teksCustom : inputTanya.trim();
    if (!pertanyaan || loadingTanya) return;

    const isRoast = pertanyaan.startsWith("Roast pengeluaran");
    const labelTampil = isRoast
      ? "🔥 Roast keuanganku bulan ini dong!"
      : pertanyaan;

    setMessages((prev) => [...prev, { role: "user", text: labelTampil }]);
    if (typeof teksCustom !== "string") setInputTanya("");

    // Jalur Instan 0ms: pertanyaan template & data lokal (Ringkasan, Pengeluaran Terbesar, Tugas, Simulasi Darurat, Roast!)
    // langsung dihitung akurat dari data yang sudah ada di memori tanpa nunggu LLM mikir 5-8 detik!
    const instan = jawabInstanNadia({
      pertanyaan,
      gaya,
      tugas,
      transaksi,
      pengaturan,
      streak,
      formatRupiah,
      putaran: putaranInstanRef.current,
    });
    if (instan) {
      putaranInstanRef.current += 1;
      updateMood(instan.mood);
      onSpeak?.({
        mood: instan.mood,
        nod: true,
        text: instan.jawaban,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "nadia",
          mood: instan.mood,
          text: instan.jawaban,
          logAksi: instan.logAksi,
          uiCards: instan.uiCards,
        },
      ]);
      return;
    }

    setLoadingTanya(true);
    updateMood("mikir");

    try {
      const res = await fetch(`${apiBase}/api/tanya`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ pertanyaan, tugas, transaksi, gaya }),
      });
      const raw = await res.text();
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        updateMood("peduli");
        setMessages((prev) => [
          ...prev,
          { role: "nadia", mood: "peduli", text: "Eh maaf, server lagi agak sibuk (" + res.status + "). Coba kirim ulang ya!" },
        ]);
        return;
      }
      if (!res.ok) {
        updateMood("peduli");
        setMessages((prev) => [
          ...prev,
          { role: "nadia", mood: "peduli", text: "Maaf, ada kendala: " + (data.error || "Gagal memproses.") },
        ]);
        return;
      }
      const nextMood = ["senang", "semangat", "peduli", "mikir"].includes(data.mood)
        ? data.mood
        : "semangat";
      const logAksi = Array.isArray(data.logAksi) ? data.logAksi : [];
      const uiCards = Array.isArray(data.uiCards) ? data.uiCards : [];
      updateMood(nextMood);
      onSpeak?.({
        mood: nextMood,
        nod: isRoast || logAksi.length > 0,
        text: data.jawaban,
      });
      setMessages((prev) => [
        ...prev,
        { role: "nadia", mood: nextMood, text: data.jawaban, logAksi, uiCards },
      ]);
      if (data.dataTerbaru && onDataSync) {
        onDataSync(data.dataTerbaru);
      }
      if (logAksi.length > 0) {
        onToast(`Nadia menjalankan ${logAksi.length} aksi otomatis!`);
      }
    } catch (err) {
      updateMood("peduli");
      setMessages((prev) => [
        ...prev,
        { role: "nadia", mood: "peduli", text: "Gagal terhubung ke server Nadia: " + err.message },
      ]);
    } finally {
      setLoadingTanya(false);
    }
  }

  return (
    <div className="rpg-surface rounded-3xl border-2 border-emerald-900/10 bg-white/90 p-4 sm:p-6 shadow-pop backdrop-blur-sm">
      {/* Header Nadia */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between border-b border-slate-100 pb-4 sm:pb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative h-12 w-12 sm:h-14 sm:w-14 shrink-0">
            <img
              src={`/nadia/${moodNadia}.jpg`}
              alt="Nadia"
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl object-cover border-2 border-emerald-200/80 shadow-soft transition-all duration-300"
            />
            <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="rpg-text-strong text-base sm:text-lg font-extrabold tracking-tight text-forest-950">
                Nadia — Asisten Pribadi
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200/70">
                <Sparkles className="h-3 w-3" />
                AI 24/7
              </span>
            </div>
            <p className="rpg-text-muted text-xs text-slate-500 leading-snug">
              Ngobrol biasa buat tugas, uang, misi RPG, atau curhat santai.
            </p>
          </div>
        </div>

        {/* Pilih Gaya */}
        <div className="grid grid-cols-3 sm:flex items-center gap-1 rounded-full bg-slate-100 p-1">
          {GAYA_LIST.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setGaya(g.id);
                onToast(`Gaya bicara Nadia: ${g.label}`);
              }}
              className={`rounded-full px-3 py-1.5 text-center text-xs font-semibold transition ${
                gaya === g.id
                  ? "bg-forest-900 text-white shadow-sm"
                  : "text-slate-500 hover:text-forest-900"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 sm:mt-5 grid gap-4 sm:gap-5 lg:grid-cols-12">
        {/* Panel Catat Cepat */}
        <div className="min-w-0 lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-100 bg-gradient-to-b from-slate-50/80 to-white p-4 sm:p-5 rpg-surface-soft">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-forest-950">
              <Zap className="h-4 w-4 text-amber-500" />
              Catat Transaksi Cepat
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Tulis seperti chat biasa, Nadia otomatis masukkan ke kantong & kategori yang tepat.
            </p>

            <form onSubmit={handleCatat} className="mt-4 flex gap-2">
              <input
                type="text"
                value={inputCatat}
                onChange={(e) => setInputCatat(e.target.value)}
                placeholder="Contoh: tadi beli kopi 25 ribu"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-forest-900 focus:ring-4 focus:ring-forest-900/10"
              />
              <button
                type="submit"
                disabled={loadingCatat || !inputCatat.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-800 disabled:opacity-50"
              >
                {loadingCatat ? <Loader2 className="h-4 w-4 animate-spin" /> : "Catat"}
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                "tadi beli kopi 25 ribu",
                "sisihkan 500 ribu ke dana darurat",
                "pindah 300 ribu ke investasi",
              ].map((contoh) => (
                <button
                  key={contoh}
                  type="button"
                  onClick={() => setInputCatat(contoh)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-forest-200 hover:bg-forest-50 hover:text-forest-900"
                >
                  {contoh}
                </button>
              ))}
            </div>
          </div>

          {statusCatat && (
            <div className="mt-4 rounded-xl border border-emerald-200/70 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-forest-900">
              {statusCatat}
            </div>
          )}
        </div>

        {/* Panel Chat Nadia */}
        <div className="min-w-0 lg:col-span-7 flex flex-col rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 sm:p-4 rpg-surface-soft">
          <div className="flex-1 space-y-3 overflow-y-auto max-h-72 pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex items-end gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {m.role === "nadia" && (
                  <img
                    src={`/nadia/${m.mood || "semangat"}.jpg`}
                    alt="Nadia"
                    className="h-7 w-7 shrink-0 rounded-full object-cover border border-emerald-200 shadow-sm"
                  />
                )}
                <div className="max-w-[82%] space-y-1.5">
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
                      m.role === "user"
                        ? "bg-forest-900 text-white rounded-br-sm"
                        : "bg-white text-slate-700 border border-slate-100 rounded-bl-sm"
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.logAksi && m.logAksi.length > 0 && (
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/90 px-3 py-2 text-[11px] font-semibold text-emerald-900 space-y-0.5">
                      {m.logAksi.map((aksi, i) => (
                        <div key={i}>{aksi}</div>
                      ))}
                    </div>
                  )}
                  {m.uiCards && m.uiCards.length > 0 && (
                    <div className="space-y-2 pt-0.5">
                      {m.uiCards.map((card, ci) => {
                        if (card.type === "darurat") {
                          return (
                            <div
                              key={ci}
                              className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-3.5 shadow-sm"
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-forest-950">
                                <span>🛡️ Simulasi Dana Darurat</span>
                                <span className="text-emerald-700">{card.persen}%</span>
                              </div>
                              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500"
                                  style={{ width: `${card.persen}%` }}
                                />
                              </div>
                              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                                <span>Terkumpul: <strong>{formatRupiah(card.saldoDarurat)}</strong></span>
                                <span>Target: <strong>{formatRupiah(card.target)}</strong></span>
                              </div>
                              {card.kurang > 0 ? (
                                <p className="mt-1.5 text-[11px] font-medium text-emerald-800">
                                  Kurang {formatRupiah(card.kurang)} • estimasi ~{card.estimasiBulan} bln (ritme {formatRupiah(card.ritmeNabung)}/bln)
                                </p>
                              ) : (
                                <p className="mt-1.5 text-[11px] font-bold text-emerald-700">
                                  Target Dana Darurat 100% tercapai!
                                </p>
                              )}
                            </div>
                          );
                        }
                        if (card.type === "btc") {
                          return (
                            <div
                              key={ci}
                              className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/90 to-white p-3.5 shadow-sm"
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                                <span>₿ Bitcoin Spot ({card.sumber})</span>
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">
                                  Disiplin Spot
                                </span>
                              </div>
                              <p className="mt-1.5 text-lg font-extrabold text-forest-950 tabular-nums">
                                {formatRupiah(card.hargaIdr)}
                              </p>
                              {card.highIdr && (
                                <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                                  24j: {formatRupiah(card.lowIdr)} – {formatRupiah(card.highIdr)}
                                </p>
                              )}
                            </div>
                          );
                        }
                        if (card.type === "saldo" && card.saldo) {
                          return (
                            <div
                              key={ci}
                              className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm text-center"
                            >
                              <div>
                                <p className="text-[10px] text-slate-400">Harian</p>
                                <p className="text-xs font-bold text-forest-950 tabular-nums">
                                  {formatRupiah(card.saldo.Harian)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-400">Darurat</p>
                                <p className="text-xs font-bold text-emerald-700 tabular-nums">
                                  {formatRupiah(card.saldo["Dana Darurat"])}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-400">Investasi</p>
                                <p className="text-xs font-bold text-sky-700 tabular-nums">
                                  {formatRupiah(card.saldo.Investasi)}
                                </p>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loadingTanya && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-100 bg-white px-4 py-2.5 text-xs font-medium text-slate-500 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-forest-900" />
                  Nadia sedang mengetik...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Chips (swipe horizontal di HP biar super ringkas & rapi) */}
          <div className="mt-3 flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar border-t border-slate-200/70 pt-3 pb-0.5">
            <button
              type="button"
              disabled={loadingTanya}
              onClick={() =>
                kirimPertanyaan("Buat ringkasan singkat kondisi tugas dan keuangan saya saat ini.")
              }
              className="shrink-0 whitespace-nowrap rounded-full bg-forest-50 border border-forest-200 px-3 py-1 text-xs font-semibold text-forest-900 transition hover:bg-forest-100 disabled:opacity-50"
            >
              Ringkasan Data
            </button>
            <button
              type="button"
              disabled={loadingTanya}
              onClick={() => kirimPertanyaan("Pengeluaran terbesar saya di kategori apa?")}
              className="shrink-0 whitespace-nowrap rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-forest-200 hover:text-forest-900 disabled:opacity-50"
            >
              Pengeluaran terbesar?
            </button>
            <button
              type="button"
              disabled={loadingTanya}
              onClick={() => kirimPertanyaan("Tugas apa saja yang belum selesai?")}
              className="shrink-0 whitespace-nowrap rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-forest-200 hover:text-forest-900 disabled:opacity-50"
            >
              Tugas belum selesai?
            </button>
            <button
              type="button"
              disabled={loadingTanya}
              onClick={() =>
                kirimPertanyaan(
                  "Ajarin aku 1 konsep coding santai (JavaScript/API/SQL) singkat pakai contoh nyata, terus kasih 1 kuis mini dong Nad!"
                )
              }
              className="shrink-0 whitespace-nowrap rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-xs font-semibold text-sky-800 transition hover:bg-sky-100 disabled:opacity-50"
            >
              💻 Belajar Coding
            </button>
            <button
              type="button"
              disabled={loadingTanya}
              onClick={() => kirimPertanyaan("Cek simulasi progres Dana Darurat aku dong Nad!")}
              className="shrink-0 whitespace-nowrap rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
            >
              🛡️ Simulasi Darurat
            </button>
            <button
              type="button"
              disabled={loadingTanya}
              onClick={() => kirimPertanyaan("Nad, cek harga Bitcoin Spot sekarang dong!")}
              className="shrink-0 whitespace-nowrap rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-amber-300 hover:text-amber-800 disabled:opacity-50"
            >
              ₿ Harga BTC
            </button>
            <button
              type="button"
              disabled={loadingTanya}
              onClick={() =>
                kirimPertanyaan(
                  "Roast pengeluaran keuangan saya bulan ini dengan gaya bercanda, lucu, akrab, tapi tetap perhatian dan kasih 1 saran hemat yang manis."
                )
              }
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
            >
              <Flame className="h-3.5 w-3.5 text-amber-600" />
              Roast Keuanganku
            </button>
          </div>

          {/* Input Chat */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              kirimPertanyaan();
            }}
            className="mt-2.5 flex gap-2"
          >
            <input
              type="text"
              value={inputTanya}
              onChange={(e) => setInputTanya(e.target.value)}
              placeholder="Tanya Nadia tentang tugas atau keuanganmu..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-forest-900 focus:ring-4 focus:ring-forest-900/10"
            />
            <button
              type="submit"
              disabled={loadingTanya || !inputTanya.trim()}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-forest-900 px-4 py-2.5 text-white shadow-sm transition hover:bg-forest-800 disabled:opacity-50"
              aria-label="Kirim pertanyaan"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
