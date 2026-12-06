// Modul Quote Dinamis Mingguan — otomatis refresh tiap minggu via Gemini / AI + anti-duplikat

import { panggilOtakHybrid } from "./ai-brain.js";

const KATEGORI_VALID = ["Mindset", "Fokus", "Keuangan", "Tenang", "Konsisten", "Gen Z"];

export const QUOTE_CADANGAN = [
  {
    teks: "Kamu tidak naik ke level tujuanmu, kamu jatuh ke level sistemmu.",
    penulis: "James Clear — Atomic Habits",
    kategori: "Konsisten",
  },
  {
    teks: "Mengelola uang dengan baik bukan soal seberapa pintar kamu, tapi soal perilakumu.",
    penulis: "Morgan Housel — The Psychology of Money",
    kategori: "Keuangan",
  },
  {
    teks: "Nggak perlu langsung jadi versi paling sempurna hari ini, cukup 1% lebih rapi dari kemarin.",
    penulis: "Nadia ✨",
    kategori: "Gen Z",
  },
  {
    teks: "Fokus pada hal yang bisa kamu kontrol hari ini; sisanya cuma noise yang bikin capek kepala.",
    penulis: "Epictetus (adaptasi)",
    kategori: "Tenang",
  },
  {
    teks: "Bukan waktu yang kurang, seringkali cuma distraksi kita yang terlalu banyak.",
    penulis: "Cal Newport — Deep Work",
    kategori: "Fokus",
  },
  {
    teks: "Jangan beli barang buat bikin orang lain terkesan pakai uang yang belum tentu bikin masa depanmu aman.",
    penulis: "Nadia ✨",
    kategori: "Keuangan",
  },
  {
    teks: "Istirahat itu bagian dari kerja keras, bukan tanda kamu kalah sama target.",
    penulis: "Nadia ✨",
    kategori: "Tenang",
  },
  {
    teks: "Langkah kecil yang konsisten selalu ngalahin rencana gede yang cuma mentok di wacana.",
    penulis: "Nadia ✨",
    kategori: "Konsisten",
  },
  {
    teks: "Hal kecil yang kamu ulang setiap hari diam-diam lagi ngebentuk versi dirimu tahun depan.",
    penulis: "Aristoteles (adaptasi)",
    kategori: "Mindset",
  },
  {
    teks: "Keberanian bukan berarti nggak takut, tapi tetap jalan walaupun kepala lagi overthinking.",
    penulis: "Seneca (adaptasi)",
    kategori: "Mindset",
  },
  {
    teks: "Waspadalah terhadap kebocoran kecil; pengeluaran receh yang sering diulang bisa bikin saldo bocor halus.",
    penulis: "Benjamin Franklin (adaptasi)",
    kategori: "Keuangan",
  },
  {
    teks: "Beresin satu tugas paling nyebelin di awal hari, habis itu sisa harimu bakal jauh lebih enteng.",
    penulis: "Brian Tracy — Eat That Frog",
    kategori: "Fokus",
  },
  {
    teks: "Nggak usah bandingin bab 1 kamu sama bab 20 orang lain di media sosial.",
    penulis: "Nadia ✨",
    kategori: "Gen Z",
  },
  {
    teks: "Keberhasilan milik mereka yang terus muncul bahkan di hari saat mood lagi di bawah nol.",
    penulis: "B.J. Habibie (adaptasi)",
    kategori: "Konsisten",
  },
];

/**
 * Hitung kunci minggu ISO (berbasis Senin) dalam WIB, contoh: "2026-W49".
 * @param {Date} nowWIB - Date yang sudah digeser +7 jam (gunakan getUTC* untuk tanggal WIB)
 */
export function kunciMingguWIB(nowWIB) {
  const d = new Date(
    Date.UTC(nowWIB.getUTCFullYear(), nowWIB.getUTCMonth(), nowWIB.getUTCDate())
  );
  // ISO week date: Kamis dalam minggu yang sama menentukan tahun & nomor minggu
  const dayNum = d.getUTCDay() || 7; // Senin=1 .. Minggu=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function formatTanggalISOFromWIB(nowWIB) {
  const y = nowWIB.getUTCFullYear();
  const m = String(nowWIB.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowWIB.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalisasiSatuQuote(q) {
  if (!q || typeof q !== "object") return null;
  const teks = String(q.teks || "")
    .replace(/^["'“”\s]+|["'“”\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const penulis = String(q.penulis || "")
    .replace(/^[—–-\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (teks.length < 15 || teks.length > 220) return null;
  if (penulis.length < 2 || penulis.length > 70) return null;
  const katRaw = String(q.kategori || "").trim();
  const kategori = KATEGORI_VALID.includes(katRaw) ? katRaw : "Mindset";
  return { teks, penulis, kategori };
}

export function normalisasiQuotes(raw) {
  if (!raw || typeof raw !== "object") {
    return { edisi: "", diperbarui: "", sumber: "cadangan", daftar: [] };
  }
  const daftar = Array.isArray(raw.daftar)
    ? raw.daftar.map(normalisasiSatuQuote).filter(Boolean).slice(0, 10)
    : [];
  return {
    edisi: String(raw.edisi || "").trim().slice(0, 16),
    diperbarui: String(raw.diperbarui || "").trim().slice(0, 20),
    sumber: raw.sumber === "ai" ? "ai" : "cadangan",
    daftar,
  };
}

export function perluRefreshQuotes(quotesState, nowWIB) {
  const norm = normalisasiQuotes(quotesState);
  const edisiSekarang = kunciMingguWIB(nowWIB);
  if (!norm.daftar.length || norm.daftar.length < 4) return true;
  if (norm.edisi !== edisiSekarang) return true;
  return false;
}

export function ambilQuoteCadanganMinggu(nowWIB, jumlah = 7) {
  const edisi = kunciMingguWIB(nowWIB);
  const weekNum = Number(edisi.split("-W")[1]) || 1;
  const offset = (weekNum * 3) % QUOTE_CADANGAN.length;
  const hasil = [];
  for (let i = 0; i < Math.min(jumlah, QUOTE_CADANGAN.length); i++) {
    hasil.push(QUOTE_CADANGAN[(offset + i) % QUOTE_CADANGAN.length]);
  }
  return {
    edisi,
    diperbarui: formatTanggalISOFromWIB(nowWIB),
    sumber: "cadangan",
    daftar: hasil,
  };
}

export function parseQuotesAI(rawText, daftarLama = []) {
  const str = String(rawText || "").trim();
  if (!str) return [];

  let parsed = null;
  try {
    parsed = JSON.parse(str);
  } catch {
    const matchArr = str.match(/\[[\s\S]*\]/);
    if (matchArr) {
      try {
        parsed = JSON.parse(matchArr[0]);
      } catch {
        parsed = null;
      }
    }
  }

  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.daftar)
      ? parsed.daftar
      : parsed && Array.isArray(parsed.quotes)
        ? parsed.quotes
        : [];

  const seenLama = new Set(
    (daftarLama || []).map((q) => String(q?.teks || "").toLowerCase().trim())
  );
  const seenBaru = new Set();
  const hasil = [];

  for (const item of arr) {
    const norm = normalisasiSatuQuote(item);
    if (!norm) continue;
    const key = norm.teks.toLowerCase();
    if (seenLama.has(key) || seenBaru.has(key)) continue;
    seenBaru.add(key);
    hasil.push(norm);
    if (hasil.length >= 7) break;
  }

  return hasil;
}

export function bangunPromptQuotesMingguan(data = {}, nowWIB) {
  const edisi = kunciMingguWIB(nowWIB);
  const daftarLama = normalisasiQuotes(data.quotes).daftar;
  const tujuanAktif = (data.tujuan || [])
    .filter((t) => t && t.status !== "selesai")
    .slice(0, 4)
    .map((t) => t.judul);

  const konteks = {
    edisi_minggu: edisi,
    tanggal_wib: formatTanggalISOFromWIB(nowWIB),
    pekerjaan_aldo: data?.profil?.pekerjaan || "",
    tujuan_aktif_aldo: tujuanAktif,
    quote_minggu_lalu_DILARANG_DIULANG: daftarLama.map((q) => q.teks),
  };

  return [
    {
      role: "system",
      content:
        "Kamu adalah Nadia, asisten pribadi Gen Z Indonesia untuk Aldo. " +
        "Tugasmu membuat 7 quote/kutipan harian yang FRESH, tajam, nggak klise, dan relevan untuk edisi minggu ini.\n" +
        "ATURAN KETAT:\n" +
        "- Buat tepat 7 quote dalam bahasa Indonesia yang enak dibaca (ringkas 1-2 kalimat per quote).\n" +
        "- Variasikan: 4 quote inspiratif/bijak dari tokoh nyata dunia atau Indonesia (buku, pemikir, atlet, kreator — pastikan atribusi akurat atau tulis '(adaptasi)' jika diparafrase, DILARANG mengarang kutipan palsu atas nama tokoh) + 3 quote original bergaya Gen Z santai tapi ngena dari penulis 'Nadia ✨' (soal konsistensi, anti-boncos, anti-burnout, fokus, atau self-reminder).\n" +
        "- DILARANG KERAS mengulang atau mirip dengan daftar quote_minggu_lalu_DILARANG_DIULANG!\n" +
        "- Gunakan kategori dari daftar ini saja: Mindset | Fokus | Keuangan | Tenang | Konsisten | Gen Z.\n" +
        '- Kembalikan HANYA JSON array valid tanpa markdown ``` dengan format persis: [{"teks":"...","penulis":"...","kategori":"Mindset"}]',
    },
    {
      role: "user",
      content: `Buatkan 7 quote fresh edisi minggu ${edisi} berdasarkan konteks berikut:\n${JSON.stringify(konteks)}`,
    },
  ];
}

export async function generateQuotesMingguan(env, data = {}, nowWIB, opsi = {}) {
  const edisi = kunciMingguWIB(nowWIB);
  const diperbarui = formatTanggalISOFromWIB(nowWIB);
  const daftarLama = normalisasiQuotes(data.quotes).daftar;
  const panggil =
    opsi.panggilAIFn ||
    (async (e, m, o) => {
      const res = await panggilOtakHybrid(e, m, o);
      return res?.text || "";
    });

  try {
    const msgs = bangunPromptQuotesMingguan(data, nowWIB);
    const raw = await panggil(env, msgs, {
      mode: "json",
      temperature: 0.85,
      maxTokens: 1000,
    });
    const hasilAI = parseQuotesAI(raw, daftarLama);
    if (hasilAI.length >= 4) {
      return {
        edisi,
        diperbarui,
        sumber: "ai",
        daftar: hasilAI,
      };
    }
  } catch {
    // Fallback aman ke rotasi cadangan agar tidak pernah error/kosong
  }

  return ambilQuoteCadanganMinggu(nowWIB, 7);
}

export function pilihQuoteHariIni(quotesState, nowWIB) {
  const norm = normalisasiQuotes(quotesState);
  const pool = norm.daftar.length ? norm.daftar : ambilQuoteCadanganMinggu(nowWIB, 7).daftar;
  const idx = nowWIB.getUTCDate() % pool.length;
  return {
    quote: pool[idx],
    edisi: norm.edisi || kunciMingguWIB(nowWIB),
    sumber: norm.daftar.length ? norm.sumber : "cadangan",
  };
}
