// Modul #4: Tugas Latar Belakang (Autonomous Background Research Queue)
// - User cukup bilang "riset topik X, kabari besok pagi" atau "/riset <topik>"
// - Dibatasi maks 3 riset/hari agar kuota Gemini & CPU Cloudflare Workers selalu aman
// - Dieksekusi multi-langkah di cron */5 * * * * (maks 1 tugas/tick):
//   1) Pecah jadi 2 sudut pencarian web gratis
//   2) Kumpulkan fakta + link sumber asli (deduplikasi)
//   3) Sintesis ringkasan terstruktur (jujur jika sumber terbatas)
// - Dilaporkan otomatis di check-in 07:00 WIB (mode "pagi") atau langsung saat selesai (mode "segera")

import { cariWebGemini, panggilOtakHybrid } from "./ai-brain.js";

export const MAX_RISET_PER_HARI = 3;
const MAX_ANTREAN_SIMPAN = 12;

function formatTanggalISO(nowWIB, offsetHari = 0) {
  const d = new Date(nowWIB.getTime() + offsetHari * 86_400_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function normalisasiAntreanRiset(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === "object" && x.topik)
    .map((x) => ({
      id: String(x.id || `rst_${Date.now()}`),
      topik: String(x.topik || "").trim().slice(0, 240),
      kirim_mode: x.kirim_mode === "pagi" ? "pagi" : "segera",
      target_tgl: String(x.target_tgl || "").slice(0, 12),
      status: ["antre", "selesai_siap_kirim", "terkirim", "gagal"].includes(x.status)
        ? x.status
        : "antre",
      dibuat_tgl: String(x.dibuat_tgl || "").slice(0, 12),
      hasil: String(x.hasil || "").slice(0, 1800),
      sumber: Array.isArray(x.sumber) ? x.sumber.slice(0, 5) : [],
      catatan_error: String(x.catatan_error || "").slice(0, 180),
    }))
    .slice(-MAX_ANTREAN_SIMPAN);
}

export function deteksiModeKirimRiset(teks = "") {
  const s = String(teks || "").toLowerCase();
  if (/\b(besok pagi|kabari pagi|kabar besok|lapor pagi|check-?in pagi|jam 7|07:00|^pagi\s)\b/.test(s)) {
    return "pagi";
  }
  return "segera";
}

export function tambahAntreanRiset(data, { topik, kirim_mode = "segera" }, nowWIB = new Date()) {
  const bersih = String(topik || "").trim().slice(0, 220);
  if (bersih.length < 3) {
    return { ok: false, pesan: "Topik risetnya terlalu pendek nih do. Contoh: /riset perbandingan laptop 10 jutaan 2026" };
  }

  const antrean = normalisasiAntreanRiset(data.riset_antrean);
  const hariIni = formatTanggalISO(nowWIB, 0);
  const jumlahHariIni = antrean.filter((r) => r.dibuat_tgl === hariIni).length;
  if (jumlahHariIni >= MAX_RISET_PER_HARI) {
    return {
      ok: false,
      pesan: `Kuota riset latar belakang hari ini (${MAX_RISET_PER_HARI}/${MAX_RISET_PER_HARI}) udah penuh biar kuota AI-mu tetap hemat ya do. Besok otomatis reset!`,
    };
  }

  // Cegah duplikat antrean aktif untuk topik yang sama persis
  const duplikat = antrean.find(
    (r) => r.status === "antre" && r.topik.toLowerCase() === bersih.toLowerCase()
  );
  if (duplikat) {
    return {
      ok: true,
      item: duplikat,
      pesan: `🕵️ Topik "${bersih}" udah masuk antrean riset kok do — lagi aku kerjain di belakang layar!`,
    };
  }

  const mode = kirim_mode === "pagi" ? "pagi" : "segera";
  const jamWIB = nowWIB.getUTCHours();
  const targetTgl = mode === "pagi" ? (jamWIB < 7 ? hariIni : formatTanggalISO(nowWIB, 1)) : hariIni;

  const item = {
    id: `rst_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    topik: bersih,
    kirim_mode: mode,
    target_tgl: targetTgl,
    status: "antre",
    dibuat_tgl: hariIni,
    hasil: "",
    sumber: [],
    catatan_error: "",
  };

  data.riset_antrean = [...antrean, item].slice(-MAX_ANTREAN_SIMPAN);
  const jadwalKabar =
    mode === "pagi"
      ? `besok pagi pas check-in 07:00 WIB (${targetTgl})`
      : "otomatis dalam ~5 menit begitu risetnya kelar";

  return {
    ok: true,
    item,
    pesan:
      `🕵️ Siap, masuk antrean riset latar belakang!\n` +
      `📌 Topik: "${bersih}"\n` +
      `📬 Laporan akan aku kirim: ${jadwalKabar}.\n` +
      `(Sisa jatah riset hari ini: ${MAX_RISET_PER_HARI - (jumlahHariIni + 1)}/${MAX_RISET_PER_HARI})`,
  };
}

export function buatSudutPencarian(topik) {
  const bersih = String(topik || "").trim();
  const q1 = bersih;
  const q2 = /\b(apa itu|pengertian|definisi)\b/i.test(bersih)
    ? `${bersih} kelebihan kekurangan`
    : `${bersih} ringkasan terbaru perbandingan`;
  return [q1, q2];
}

export async function jalankanSatuRisetAntrean(env, data, nowWIB = new Date(), deps = {}) {
  const antrean = normalisasiAntreanRiset(data.riset_antrean);
  const idx = antrean.findIndex((r) => r.status === "antre");
  if (idx === -1) return { diproses: false, item: null };

  const item = antrean[idx];
  const cariFn = deps.cariWebFn || cariWebGemini;
  const aiFn = deps.panggilAIFn || panggilOtakHybrid;
  const nama = data?.pengaturan?.namaPanggilan || "Aldo";

  const queries = buatSudutPencarian(item.topik);
  const temuan = [];
  const sumberMap = new Map();

  for (const q of queries) {
    try {
      const res = await cariFn(env, q, nama);
      if (res && res.ok && res.ringkasan) {
        temuan.push(`[Query: ${q}]\n${res.ringkasan}`);
        for (const s of res.sumber || []) {
          if (s?.uri && !sumberMap.has(s.uri)) {
            sumberMap.set(s.uri, { title: s.title || "Sumber", uri: s.uri });
          }
        }
      }
    } catch {
      // Lanjut ke query berikutnya
    }
  }

  const sumberUnik = [...sumberMap.values()].slice(0, 5);

  if (temuan.length === 0) {
    item.status = "gagal";
    item.catatan_error = "Sumber web gratis tidak mengembalikan hasil untuk topik ini.";
    item.hasil = `Maaf do, aku udah coba riset "${item.topik}" di belakang layar tapi sumber web gratis lagi minim banget infonya. Coba persempit kata kuncinya ya!`;
    data.riset_antrean = antrean;
    return { diproses: true, item };
  }

  // Langkah 3: Sintesis eksekutif rapi + anti-halusinasi
  let sintesis = temuan[0];
  try {
    const msgs = [
      {
        role: "system",
        content:
          `Kamu adalah Nadia, Chief of Staff Gen Z untuk ${nama}. ` +
          "Rangkum hasil riset multi-sumber berikut menjadi laporan singkat yang enak dibaca di Telegram:\n" +
          "- Format: 3-4 poin temuan utama + 1 kesimpulan/rekomendasi praktis.\n" +
          "- ATURAN ANTI-HALUSINASI: HANYA pakai fakta dari bahan riset yang diberikan. Jika informasi untuk bagian tertentu tidak tersedia atau tipis, katakan jujur apa adanya.\n" +
          "- Maksimal 900 karakter, bahasa Gen Z santai tapi informatif.",
      },
      {
        role: "user",
        content: `Topik riset: "${item.topik}"\n\nBahan hasil riset:\n${temuan.join("\n\n---\n\n")}`,
      },
    ];
    const aiRes = await aiFn(env, msgs, { mode: "chat", wantJson: false, temperature: 0.4, maxTokens: 480 });
    const teks = typeof aiRes === "string" ? aiRes : aiRes?.text || "";
    if (teks && teks.trim().length >= 30) {
      sintesis = teks.trim();
    }
  } catch {
    // Tetap aman memakai temuan pertama jika sintesis gagal
  }

  item.status = "selesai_siap_kirim";
  item.hasil = sintesis.slice(0, 1600);
  item.sumber = sumberUnik;
  data.riset_antrean = antrean;
  return { diproses: true, item };
}

export function formatLaporanRiset(item) {
  if (!item) return "";
  const blokSumber = (item.sumber || []).length
    ? `\n\n🔗 Sumber:\n${item.sumber.map((s) => `- ${s.title}: ${s.uri}`).join("\n")}`
    : "\n\n(Catatan: disusun dari ringkasan pengetahuan umum karena tautan berita langsung sedang minim.)";
  return `🕵️ Laporan Riset Nadia — "${item.topik}":\n\n${item.hasil}${blokSumber}`;
}

export function ambilDanTandaiRisetSiapKirim(data, modeFilter, hariIniISO) {
  const antrean = normalisasiAntreanRiset(data.riset_antrean);
  const siap = [];
  for (const r of antrean) {
    if (r.status !== "selesai_siap_kirim" && r.status !== "gagal") continue;
    if (modeFilter === "segera" && r.kirim_mode === "segera") {
      siap.push({ ...r });
      r.status = "terkirim";
    } else if (modeFilter === "pagi" && r.kirim_mode === "pagi" && (!r.target_tgl || r.target_tgl <= hariIniISO)) {
      siap.push({ ...r });
      r.status = "terkirim";
    }
  }
  data.riset_antrean = antrean;
  return siap;
}

export function formatDaftarAntreanRiset(data) {
  const antrean = normalisasiAntreanRiset(data.riset_antrean);
  if (antrean.length === 0) {
    return (
      "🕵️ Belum ada tugas riset latar belakang.\n" +
      "Contoh:\n" +
      "- /riset perbandingan laptop 10 jutaan 2026\n" +
      "- /riset pagi tren AI developer 2026 (dikirim di check-in 07:00 WIB)\n" +
      "- Atau chat biasa: 'riset SSD NVMe terbaik, kabari besok pagi'"
    );
  }
  const ikon = {
    antre: "⏳",
    selesai_siap_kirim: "📬",
    terkirim: "✅",
    gagal: "⚠️",
  };
  const baris = antrean
    .slice(-6)
    .reverse()
    .map((r) => `${ikon[r.status] || "•"} [${r.kirim_mode}] ${r.topik} (${r.status.replace(/_/g, " ")})`);
  return `🕵️ Status Riset Latar Belakang:\n${baris.join("\n")}`;
}
