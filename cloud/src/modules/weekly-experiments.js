// Modul #3: Eksperimen Mingguan (Weekly Micro-Experiments)
// Tiap minggu Nadia mengusulkan 1 eksperimen kebiasaan kecil, melacak check-in harian,
// dan mengevaluasi hasilnya dengan angka nyata dari tidur (Redmi Watch), tugas, & pengeluaran.

import { panggilOtakHybrid } from "./ai-brain.js";
import { kunciMingguWIB } from "./quotes.js";

const MAX_RIWAYAT = 8;

const EKSPERIMEN_CADANGAN = [
  {
    judul: "Mulai tugas pertama 10 menit lebih awal sebelum buka medsos",
    hipotesis: "Biar momentum pagi langsung kebentuk dan beban sore lebih enteng.",
    metrik: "tugas_dan_tidur",
  },
  {
    judul: "Taruh HP 30 menit sebelum jam tidur minimal 4 malam minggu ini",
    hipotesis: "Biar durasi tidur di Redmi Watch naik dan badan lebih fresh besok paginya.",
    metrik: "tidur",
  },
  {
    judul: "Tunggu 10 menit sebelum checkout jajan/belanja di atas Rp 30rb",
    hipotesis: "Biar pengeluaran impulsif mingguan turun tanpa berasa nyiksa diri.",
    metrik: "keuangan",
  },
  {
    judul: "Jalan santai 15 menit setelah kerja biar langkah harian minimal 5.000",
    hipotesis: "Biar kepala lebih adem, nggak burnout, dan kualitas tidur lebih bagus.",
    metrik: "kesehatan",
  },
];

export function normalisasiEksperimen(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const aktif =
    obj.aktif && typeof obj.aktif === "object" && obj.aktif.judul
      ? {
          id: String(obj.aktif.id || `exp_${Date.now()}`),
          edisi: String(obj.aktif.edisi || "").slice(0, 16),
          judul: String(obj.aktif.judul || "").trim().slice(0, 160),
          hipotesis: String(obj.aktif.hipotesis || "").trim().slice(0, 220),
          metrik: String(obj.aktif.metrik || "tugas_dan_tidur").slice(0, 30),
          status: ["usulan", "berjalan", "selesai", "dilewati"].includes(obj.aktif.status)
            ? obj.aktif.status
            : "usulan",
          mulai_tgl: String(obj.aktif.mulai_tgl || "").slice(0, 20),
          baseline: obj.aktif.baseline && typeof obj.aktif.baseline === "object" ? obj.aktif.baseline : {},
          hari_berhasil: Array.isArray(obj.aktif.hari_berhasil)
            ? [...new Set(obj.aktif.hari_berhasil.map((x) => String(x).slice(0, 12)))].slice(0, 10)
            : [],
          hasil_evaluasi: String(obj.aktif.hasil_evaluasi || "").slice(0, 500),
        }
      : null;

  const riwayat = Array.isArray(obj.riwayat)
    ? obj.riwayat.filter((r) => r && typeof r === "object" && r.judul).slice(-MAX_RIWAYAT)
    : [];

  return { aktif, riwayat };
}

/**
 * Hitung metrik nyata 7 hari terakhir secara deterministik (100% kode).
 */
export function hitungMetrikMingguan(data = {}, nowWIB = new Date()) {
  const nowMs = nowWIB.getTime() - 7 * 3600 * 1000;
  const batas7h = nowMs - 7 * 86_400_000;

  // 1. Tidur & langkah dari riwayat Redmi Watch (maks 7 entri terakhir)
  const riwWatch = Array.isArray(data?.kesehatan?.riwayat)
    ? data.kesehatan.riwayat.slice(-7)
    : [];
  const tidurValid = riwWatch.map((r) => Number(r?.jam_tidur) || 0).filter((v) => v > 0);
  if (tidurValid.length === 0 && Number(data?.kesehatan?.jam_tidur) > 0) {
    tidurValid.push(Number(data.kesehatan.jam_tidur));
  }
  const rataTidur = tidurValid.length
    ? Number((tidurValid.reduce((a, b) => a + b, 0) / tidurValid.length).toFixed(1))
    : 0;

  const langkahValid = riwWatch.map((r) => Number(r?.langkah) || 0).filter((v) => v > 0);
  if (langkahValid.length === 0 && Number(data?.kesehatan?.langkah) > 0) {
    langkahValid.push(Number(data.kesehatan.langkah));
  }
  const rataLangkah = langkahValid.length
    ? Math.round(langkahValid.reduce((a, b) => a + b, 0) / langkahValid.length)
    : 0;

  // 2. Rasio tugas selesai
  const semuaTugas = Array.isArray(data?.tugas) ? data.tugas : [];
  const tugasSelesai = semuaTugas.filter((t) => t && t.selesai).length;
  const rasioTugas = semuaTugas.length ? Math.round((tugasSelesai / semuaTugas.length) * 100) : 0;

  // 3. Total pengeluaran Kantong Harian 7 hari terakhir
  const pengeluaran7h = (Array.isArray(data?.transaksi) ? data.transaksi : [])
    .filter((t) => t && t.tipe === "keluar" && (t.kantong || "Harian") === "Harian" && Number(t.id) >= batas7h)
    .reduce((acc, t) => acc + (Number(t.jumlah) || 0), 0);

  return {
    rata_tidur: rataTidur,
    hari_data_tidur: tidurValid.length,
    rata_langkah: rataLangkah,
    tugas_selesai: tugasSelesai,
    total_tugas: semuaTugas.length,
    rasio_tugas: rasioTugas,
    pengeluaran_7h: Math.round(pengeluaran7h),
  };
}

function formatTanggalISO(nowWIB) {
  const y = nowWIB.getUTCFullYear();
  const m = String(nowWIB.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowWIB.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseUsulanEksperimenAI(rawText) {
  const s = String(rawText || "").trim();
  let parsed = null;
  try {
    parsed = JSON.parse(s);
  } catch {
    const m = s.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        parsed = JSON.parse(m[0]);
      } catch {
        parsed = null;
      }
    }
  }
  if (!parsed || typeof parsed !== "object") return null;
  const judul = String(parsed.judul || "").trim().slice(0, 150);
  const hipotesis = String(parsed.hipotesis || "").trim().slice(0, 200);
  const metrik = String(parsed.metrik || "tugas_dan_tidur").trim().slice(0, 30);
  if (judul.length < 10 || hipotesis.length < 10) return null;
  return { judul, hipotesis, metrik };
}

export async function buatUsulanEksperimenMingguan(env, data = {}, nowWIB = new Date(), opsi = {}) {
  const norm = normalisasiEksperimen(data.eksperimen);
  const edisi = kunciMingguWIB(nowWIB);
  const baseline = hitungMetrikMingguan(data, nowWIB);
  const judulLama = [
    ...(norm.riwayat || []).map((r) => r.judul),
    norm.aktif?.judul || "",
  ].filter(Boolean);

  const panggil =
    opsi.panggilAIFn ||
    (async (e, m, o) => {
      const res = await panggilOtakHybrid(e, m, o);
      return res?.text || "";
    });

  let usulan = null;
  try {
    const msgs = [
      {
        role: "system",
        content:
          "Kamu adalah Nadia, Chief of Staff Gen Z untuk Aldo. " +
          "Usulkan TEPAT 1 eksperimen kebiasaan mikro selama 7 hari (sangat kecil, gampang dijalanin, nggak bikin stres) berdasarkan data nyata minggu ini.\n" +
          "ATURAN:\n" +
          "- Harus spesifik & terukur dalam 7 hari (contoh: 'Taruh HP 20 menit sebelum tidur', 'Mulai tugas pertama 10 menit lebih pagi').\n" +
          "- DILARANG mengulang judul dari daftar eksperimen_lama.\n" +
          '- Kembalikan HANYA JSON valid: {"judul":"...","hipotesis":"...","metrik":"tidur|tugas|keuangan|kesehatan|tugas_dan_tidur"}',
      },
      {
        role: "user",
        content: JSON.stringify({
          edisi,
          metrik_minggu_ini: baseline,
          eksperimen_lama: judulLama.slice(-6),
        }),
      },
    ];
    const raw = await panggil(env, msgs, { mode: "json", temperature: 0.7, maxTokens: 260 });
    usulan = parseUsulanEksperimenAI(raw);
  } catch {
    usulan = null;
  }

  if (!usulan) {
    const kandidat = EKSPERIMEN_CADANGAN.find(
      (c) => !judulLama.some((l) => l.toLowerCase() === c.judul.toLowerCase())
    );
    usulan = kandidat || EKSPERIMEN_CADANGAN[0];
  }

  const baru = {
    id: `exp_${Date.now()}`,
    edisi,
    judul: usulan.judul,
    hipotesis: usulan.hipotesis,
    metrik: usulan.metrik,
    status: "usulan",
    mulai_tgl: formatTanggalISO(nowWIB),
    baseline,
    hari_berhasil: [],
    hasil_evaluasi: "",
  };

  data.eksperimen = { aktif: baru, riwayat: norm.riwayat };
  return baru;
}

export function terimaEksperimen(data, expId = null) {
  const norm = normalisasiEksperimen(data.eksperimen);
  if (!norm.aktif || (expId && norm.aktif.id !== expId)) {
    return { ok: false, pesan: "Usulan eksperimen itu udah nggak aktif ya do." };
  }
  norm.aktif.status = "berjalan";
  data.eksperimen = norm;
  return {
    ok: true,
    exp: norm.aktif,
    pesan:
      `🧪 Gaskeun! Eksperimen minggu ${norm.aktif.edisi} resmi jalan:\n` +
      `📌 "${norm.aktif.judul}"\n` +
      `💡 Target efek: ${norm.aktif.hipotesis}\n\n` +
      `Tiap hari yang berhasil kamu jalanin, tinggal klik tombol check-in di /eksperimen ya do! Minggu malam aku ukur hasilnya pakai data nyatamu.`,
  };
}

export function lewatiEksperimen(data, expId = null) {
  const norm = normalisasiEksperimen(data.eksperimen);
  if (!norm.aktif || (expId && norm.aktif.id !== expId)) {
    return { ok: false, pesan: "Usulan eksperimen udah nggak aktif." };
  }
  norm.aktif.status = "dilewati";
  data.eksperimen = norm;
  return {
    ok: true,
    pesan: "Oke santuy, eksperimen minggu ini aku skip dulu ya do! Kapan pun mau minta ide eksperimen lain tinggal ketik /eksperimen baru.",
  };
}

export function catatCheckinEksperimen(data, hariIniISO) {
  const norm = normalisasiEksperimen(data.eksperimen);
  if (!norm.aktif || norm.aktif.status !== "berjalan") {
    return { ok: false, baruDitambah: false, pesan: "Belum ada eksperimen yang lagi berjalan minggu ini. Ketik /eksperimen baru yuk!" };
  }
  if (norm.aktif.hari_berhasil.includes(hariIniISO)) {
    return {
      ok: true,
      baruDitambah: false,
      pesan: `✅ Check-in eksperimen hari ini (${hariIniISO}) udah tercatat kok do! Total minggu ini: ${norm.aktif.hari_berhasil.length}/7 hari.`,
    };
  }
  norm.aktif.hari_berhasil = [...norm.aktif.hari_berhasil, hariIniISO];
  data.eksperimen = norm;
  return {
    ok: true,
    baruDitambah: true,
    totalHari: norm.aktif.hari_berhasil.length,
    pesan: `🔥 Mantap! Check-in eksperimen hari ini masuk (+10 XP) — progres sekarang ${norm.aktif.hari_berhasil.length}/7 hari untuk "${norm.aktif.judul}"!`,
  };
}

export function evaluasiEksperimenMingguan(data = {}, nowWIB = new Date(), arsipkan = false) {
  const norm = normalisasiEksperimen(data.eksperimen);
  if (!norm.aktif || norm.aktif.status !== "berjalan") {
    return { ok: false, pesan: "Belum ada eksperimen aktif yang bisa dievaluasi minggu ini." };
  }

  const exp = norm.aktif;
  const sesudah = hitungMetrikMingguan(data, nowWIB);
  const sebelum = exp.baseline || {};
  const hariSukses = exp.hari_berhasil.length;

  // Guardrail anti-bias: cek kecukupan data sebelum menarik kesimpulan
  const dataCukup = hariSukses >= 3 || sesudah.hari_data_tidur >= 4 || sesudah.total_tugas >= 4;

  const deltaTidur =
    sesudah.rata_tidur > 0 && Number(sebelum.rata_tidur) > 0
      ? Number((sesudah.rata_tidur - Number(sebelum.rata_tidur)).toFixed(1))
      : null;
  const deltaTugas = sesudah.rasio_tugas - (Number(sebelum.rasio_tugas) || 0);
  const deltaKeluar = sesudah.pengeluaran_7h - (Number(sebelum.pengeluaran_7h) || 0);

  const barisAngka = [
    `- Konsistensi eksperimen: ${hariSukses}/7 hari`,
    sesudah.rata_tidur > 0
      ? `- Rata-rata tidur: ${sesudah.rata_tidur} jam` +
        (deltaTidur !== null ? ` (${deltaTidur >= 0 ? "+" : ""}${deltaTidur} jam vs minggu lalu)` : "")
      : "- Rata-rata tidur: belum ada data Watch cukup",
    `- Rasio tugas selesai: ${sesudah.rasio_tugas}% (${deltaTugas >= 0 ? "+" : ""}${deltaTugas}% vs baseline)`,
    `- Pengeluaran 7h: Rp ${sesudah.pengeluaran_7h.toLocaleString("id-ID")}` +
      (Number(sebelum.pengeluaran_7h) > 0
        ? ` (${deltaKeluar >= 0 ? "+" : "-"}Rp ${Math.abs(deltaKeluar).toLocaleString("id-ID")})`
        : ""),
  ];

  let vonis = "";
  if (!dataCukup) {
    vonis =
      "⚖️ Catatan jujur: data minggu ini belum cukup lengkap (<3 hari check-in / <4 hari data Watch), jadi belum adil buat vonis berhasil atau gagal. Mau lanjutin 1 minggu lagi?";
  } else if (hariSukses >= 4 && (deltaTidur === null || deltaTidur >= 0) && deltaTugas >= 0) {
    vonis = "🏆 Terbukti ngefek positif! Kebiasaan kecil ini layak kamu jadiin rutinitas tetap do!";
  } else if (hariSukses >= 4) {
    vonis = "👍 Konsistensimu udah cakep, walau efek angkanya masih tipis — coba pertahankan atau geser jamnya dikit minggu depan.";
  } else {
    vonis = "🧪 Eksperimen ini kayaknya agak berat dijalanin minggu ini — nggak apa-apa, kita kecilin lagi porsinya di eksperimen baru!";
  }

  const ringkasan =
    `📊 Evaluasi Eksperimen (${exp.edisi}):\n` +
    `📌 "${exp.judul}"\n\n` +
    `${barisAngka.join("\n")}\n\n${vonis}`;

  if (arsipkan) {
    exp.status = "selesai";
    exp.hasil_evaluasi = vonis;
    norm.riwayat = [...norm.riwayat, { ...exp }].slice(-MAX_RIWAYAT);
    norm.aktif = null;
    data.eksperimen = norm;
  }

  return { ok: true, dataCukup, ringkasan, sesudah };
}

export function buatTombolEksperimen(exp) {
  if (!exp) return null;
  if (exp.status === "usulan") {
    return {
      inline_keyboard: [
        [
          { text: "✅ Jalanin Minggu Ini", callback_data: `exp:terima:${exp.id}` },
          { text: "✏️ Lewati", callback_data: `exp:lewati:${exp.id}` },
        ],
      ],
    };
  }
  if (exp.status === "berjalan") {
    return {
      inline_keyboard: [
        [
          { text: "✅ Hari Ini Berhasil!", callback_data: `exp:checkin:${exp.id}` },
          { text: "📊 Lihat Evaluasi", callback_data: `exp:evaluasi:${exp.id}` },
        ],
      ],
    };
  }
  return null;
}
