// Modul Sistem Hukuman Produktif (Kombinasi #1 Misi Penebusan + #2 Denda Mager ke Dana Darurat)
// - Pemicu adil: saat evaluasi malam (19:00 WIB), ada tugas belum selesai & 0 tugas disentuh seharian.
// - Bebas hukuman otomatis saat /hariberat, /freeze, atau tidur < 6 jam di Redmi Watch (anti-toxic!).
// - Hukuman 1: Misi Penebusan acak (bisa custom daftar sendiri).
// - Hukuman 2: Denda Mager pindah Kantong Harian -> Dana Darurat via tombol konfirmasi idempoten.

export const DENDA_DEFAULT = 15_000;
const MAX_DAFTAR_HUKUMAN = 25;
const MAX_RIWAYAT_HUKUMAN = 14;

export const DAFTAR_HUKUMAN_DEFAULT = [
  "Push-up 20x (boleh dicicil 2 set)",
  "Squat 25x sekarang biar badan bangun",
  "No scroll TikTok / IG / Reels selama 1 jam penuh",
  "Beresin meja kerja / kamar minimal 5 menit",
  "Baca dokumentasi / artikel bermanfaat 10 menit tanpa buka medsos",
  "Jalan kaki santai 15 menit tanpa pegang HP",
  "Plank 45 detik + minum 2 gelas air putih",
];

const ROAST_SAVAGE_GENZ = [
  "bjirrr {n} tugas hari ini beneran cuma dipandangin doang nggak ada yg disentuh satu pun 💀",
  "plis deh do, {n} tugas nganggur seharian full dari pagi sampe malem 😭 mode rebahan menang telak nih?",
  "waduh red flag parah sih ini do 🚨 {n} tugas 0 progres seharian — waktunya tebus dosa produktivitas!",
  "bestie ini bukan chill lagi tapi udah masuk zona mager akut wkwk 💀 {n} tugas belum ada yg kelar satupun hari ini!",
];

function formatRp(angka) {
  return "Rp " + Math.abs(Math.round(Number(angka) || 0)).toLocaleString("id-ID");
}

function parseNominalDenda(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "0" || s === "nol" || s === "mati") return 0;
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)?/);
  if (!m) return -1;
  const base = Number(m[1].replace(",", "."));
  if (!Number.isFinite(base)) return -1;
  const unit = m[2] || "";
  const mult = unit === "jt" || unit === "juta" ? 1_000_000 : unit ? 1_000 : 1;
  return Math.round(base * mult);
}

export function normalisasiHukuman(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const daftar =
    Array.isArray(obj.daftar) && obj.daftar.length > 0
      ? obj.daftar
          .map((x) => String(x || "").trim().slice(0, 140))
          .filter(Boolean)
          .slice(0, MAX_DAFTAR_HUKUMAN)
      : [...DAFTAR_HUKUMAN_DEFAULT];

  const sedang =
    obj.sedang_berjalan && typeof obj.sedang_berjalan === "object" && obj.sedang_berjalan.id
      ? {
          id: String(obj.sedang_berjalan.id),
          tanggal: String(obj.sedang_berjalan.tanggal || "").slice(0, 12),
          tugas_terbengkalai: Math.max(0, Number(obj.sedang_berjalan.tugas_terbengkalai) || 0),
          misi_teks: String(obj.sedang_berjalan.misi_teks || "").slice(0, 160),
          denda_nominal: Math.max(0, Math.round(Number(obj.sedang_berjalan.denda_nominal) || 0)),
          misi_selesai: Boolean(obj.sedang_berjalan.misi_selesai),
          denda_dibayar: Boolean(obj.sedang_berjalan.denda_dibayar),
        }
      : null;

  return {
    aktif: obj.aktif !== false,
    denda_nominal:
      obj.denda_nominal !== undefined && Number.isFinite(Number(obj.denda_nominal))
        ? Math.max(0, Math.round(Number(obj.denda_nominal)))
        : DENDA_DEFAULT,
    daftar,
    terakhir_selesai_tgl: String(obj.terakhir_selesai_tgl || "").slice(0, 12),
    terakhir_kena_tgl: String(obj.terakhir_kena_tgl || "").slice(0, 12),
    sedang_berjalan: sedang,
    riwayat: Array.isArray(obj.riwayat) ? obj.riwayat.slice(-MAX_RIWAYAT_HUKUMAN) : [],
  };
}

export function tandaiAdaTugasSelesaiHariIni(data, hariIniISO) {
  const h = normalisasiHukuman(data.hukuman);
  h.terakhir_selesai_tgl = String(hariIniISO || "").slice(0, 12);
  data.hukuman = h;
  return h;
}

export function apakahAdaProgresTugasHariIni(data = {}, hariIniISO = "") {
  const h = normalisasiHukuman(data.hukuman);
  if (hariIniISO && h.terakhir_selesai_tgl === hariIniISO) return true;
  const tugas = Array.isArray(data.tugas) ? data.tugas : [];
  return tugas.some((t) => t && t.selesai && t.selesai_tgl === hariIniISO);
}

/**
 * Evaluasi apakah hari ini layak kena hukuman (0 progres seharian & tidak sedang exempt).
 */
export function evaluasiHukumanHarian(data = {}, hariIniISO = "", paksaCek = false) {
  const h = normalisasiHukuman(data.hukuman);
  data.hukuman = h;

  if (!h.aktif && !paksaCek) {
    return { kena: false, alasan: "Sistem hukuman sedang dinonaktifkan." };
  }
  if (!paksaCek && h.terakhir_kena_tgl === hariIniISO) {
    return { kena: false, alasan: "Hukuman hari ini sudah dievaluasi." };
  }

  // Bebas hukuman otomatis (anti-toxic!)
  if (!paksaCek && data.mode_hari_berat_tgl === hariIniISO) {
    return { kena: false, alasan: "Bebas hukuman karena Mode Hari Berat sedang aktif 🫂" };
  }
  if (!paksaCek && data.streak?.freeze_tgl === hariIniISO) {
    return { kena: false, alasan: "Bebas hukuman karena Streak Freeze aktif hari ini 🛡️" };
  }
  const tidur = Number(data?.kesehatan?.jam_tidur) || 0;
  if (!paksaCek && tidur > 0 && tidur < 6) {
    return { kena: false, alasan: `Bebas hukuman karena tidurmu cuma ${tidur} jam dari Redmi Watch 🫂` };
  }

  const belum = (Array.isArray(data.tugas) ? data.tugas : []).filter((t) => t && !t.selesai);
  if (belum.length === 0) {
    return { kena: false, alasan: "Semua tugas aman beres, nggak ada hukuman! 🎉" };
  }

  if (apakahAdaProgresTugasHariIni(data, hariIniISO)) {
    return { kena: false, alasan: "Aman do! Hari ini udah ada tugas yang kamu selesaikan 🔥" };
  }

  // Pilih 1 misi penebusan (hindari mengulang misi terakhir)
  const misiTerakhir = h.riwayat.length ? h.riwayat[h.riwayat.length - 1]?.misi_teks : "";
  const kandidat = h.daftar.filter((m) => m !== misiTerakhir);
  const pool = kandidat.length ? kandidat : h.daftar;
  const idx = Math.floor(Math.random() * pool.length);
  const misiTeks = pool[idx] || DAFTAR_HUKUMAN_DEFAULT[0];

  const aktifBaru = {
    id: `hkm_${Date.now()}`,
    tanggal: hariIniISO,
    tugas_terbengkalai: belum.length,
    misi_teks: misiTeks,
    denda_nominal: h.denda_nominal,
    misi_selesai: false,
    denda_dibayar: h.denda_nominal === 0,
  };

  h.sedang_berjalan = aktifBaru;
  h.terakhir_kena_tgl = hariIniISO;
  data.hukuman = h;

  const roastTemplate = ROAST_SAVAGE_GENZ[belum.length % ROAST_SAVAGE_GENZ.length];
  const roast = roastTemplate.replace("{n}", String(belum.length));
  const barisDenda =
    aktifBaru.denda_nominal > 0
      ? `\n2️⃣ Denda Mager: Pindahin *${formatRp(aktifBaru.denda_nominal)}* dari Kantong Harian → *Dana Darurat* (duitnya tetep jadi tabunganmu sendiri wkwk)`
      : "";

  const pesan =
    `🚨 HUKUMAN ZERO-DAY TURUN!\n\n` +
    `${roast}\n\n` +
    `Biar lunas & balik bersih, wajib beresin ini ya do:\n` +
    `1️⃣ Misi Penebusan: *${aktifBaru.misi_teks}*` +
    barisDenda +
    `\n\nKlik tombol di bawah begitu kelar buat nebus + dapet XP balik!`;

  return { kena: true, hukuman: aktifBaru, pesan };
}

export function buatTombolHukuman(hukuman) {
  if (!hukuman || (hukuman.misi_selesai && hukuman.denda_dibayar)) return null;
  const row = [];
  if (!hukuman.misi_selesai) {
    row.push({ text: "✅ Misi Penebusan Kelar", callback_data: `hkm:misi:${hukuman.id}` });
  }
  if (!hukuman.denda_dibayar && hukuman.denda_nominal > 0) {
    row.push({
      text: `💸 Bayar Denda ${formatRp(hukuman.denda_nominal)} → Darurat`,
      callback_data: `hkm:denda:${hukuman.id}`,
    });
  }
  return row.length ? { inline_keyboard: row.map((btn) => [btn]) } : null;
}

function arsipkanJikaLunas(h) {
  const s = h.sedang_berjalan;
  if (!s) return false;
  if (s.misi_selesai && s.denda_dibayar) {
    h.riwayat = [...h.riwayat, { ...s, lunas: true }].slice(-MAX_RIWAYAT_HUKUMAN);
    h.sedang_berjalan = null;
    return true;
  }
  return false;
}

export function selesaikanMisiHukuman(data, hukumanId) {
  const h = normalisasiHukuman(data.hukuman);
  const s = h.sedang_berjalan;
  if (!s || (hukumanId && s.id !== hukumanId)) {
    return { ok: false, baruSelesai: false, lunas: false, pesan: "Hukuman ini udah lunas atau nggak aktif lagi ya do!" };
  }
  if (s.misi_selesai) {
    return { ok: true, baruSelesai: false, lunas: false, hukuman: s, pesan: "Misi penebusannya udah kamu tandai kelar kok do! Tinggal klik tombol Denda Mager-nya aja." };
  }
  s.misi_selesai = true;
  const lunas = arsipkanJikaLunas(h);
  data.hukuman = h;
  return {
    ok: true,
    baruSelesai: true,
    lunas,
    hukuman: lunas ? null : s,
    pesan: lunas
      ? `🎉 RESPEK! Misi Penebusan "${s.misi_teks}" KELAR (+15 XP) — hukuman hari ini 100% LUNAS! Besok minimal sentuh 1 tugas biar nggak kena lagi ya do 🔥`
      : `✅ Mantap! Misi Penebusan "${s.misi_teks}" udah kelar (+15 XP)!\nTinggal klik tombol Denda Mager (${formatRp(s.denda_nominal)} → Dana Darurat) biar 100% lunas!`,
  };
}

export function bayarDendaHukuman(data, hukumanId, tanggalStr, bulanStr) {
  const h = normalisasiHukuman(data.hukuman);
  const s = h.sedang_berjalan;
  if (!s || (hukumanId && s.id !== hukumanId)) {
    return { ok: false, baruDibayar: false, lunas: false, pesan: "Denda ini udah dibayar atau hukumannya udah lunas ya do!" };
  }
  if (s.denda_dibayar || s.denda_nominal <= 0) {
    return { ok: true, baruDibayar: false, lunas: false, hukuman: s, pesan: "Denda Mager udah kebayar kok do! Nggak bakal kepotong 2x." };
  }

  const itemTransfer = {
    id: Date.now(),
    tipe: "transfer",
    jumlah: s.denda_nominal,
    kategori: "Pindah Kantong",
    dari: "Harian",
    ke: "Dana Darurat",
    catatan: `Denda Mager (${s.tanggal})`,
    tanggal: tanggalStr,
    bulan: bulanStr,
  };
  data.transaksi = Array.isArray(data.transaksi) ? data.transaksi : [];
  data.transaksi.push(itemTransfer);

  s.denda_dibayar = true;
  const lunas = arsipkanJikaLunas(h);
  data.hukuman = h;

  return {
    ok: true,
    baruDibayar: true,
    lunas,
    itemTransfer,
    hukuman: lunas ? null : s,
    pesan: lunas
      ? `💸 Denda Mager ${formatRp(s.denda_nominal)} berhasil masuk ke *Dana Darurat* (+15 XP)!\n🎉 Hukuman 100% LUNAS — kena hukuman tapi tabungan malah nambah, valid banget wkwk 🔥`
      : `💸 Denda Mager ${formatRp(s.denda_nominal)} udah pindah ke *Dana Darurat* (+15 XP)!\nTinggal beresin Misi Penebusan: "${s.misi_teks}" biar 100% lunas!`,
  };
}

export function kelolaPerintahHukuman(data, arg = "") {
  const h = normalisasiHukuman(data.hukuman);
  data.hukuman = h;
  const s = String(arg || "").trim();
  const low = s.toLowerCase();

  if (!s || low === "status") {
    const daftarStr = h.daftar.map((m, i) => `${i + 1}. ${m}`).join("\n");
    const blokAktif = h.sedang_berjalan
      ? `\n⚠️ Hukuman Aktif (${h.sedang_berjalan.tanggal}):\n` +
        `- Misi: ${h.sedang_berjalan.misi_teks} (${h.sedang_berjalan.misi_selesai ? "✅ Kelar" : "⏳ Belum"})\n` +
        `- Denda: ${formatRp(h.sedang_berjalan.denda_nominal)} → Darurat (${h.sedang_berjalan.denda_dibayar ? "✅ Lunas" : "⏳ Belum"})\n`
      : "\n✅ Belum ada hukuman aktif — pertahanin minimal 1 tugas selesai/hari ya do!\n";

    return {
      ok: true,
      berubah: false,
      hukumanAktif: h.sedang_berjalan,
      pesan:
        `⚖️ Sistem Hukuman Zero-Day (${h.aktif ? "AKTIF ✅" : "MATI ⏸️"}):\n` +
        `- Denda Mager → Dana Darurat: *${formatRp(h.denda_nominal)}*\n` +
        `- Bebas otomatis saat: /hariberat, /freeze, atau tidur < 6 jam\n` +
        blokAktif +
        `\n📋 Daftar Misi Penebusan (${h.daftar.length}):\n${daftarStr}\n\n` +
        `Perintah:\n` +
        `- /hukuman tambah <misi baru>\n` +
        `- /hukuman hapus <nomor>\n` +
        `- /hukuman denda <nominal> (mis. 25rb / 0)\n` +
        `- /hukuman mati | nyala\n` +
        `- /hukuman tes (coba simulasi sekarang)`,
    };
  }

  if (low === "mati" || low === "off") {
    h.aktif = false;
    return { ok: true, berubah: true, pesan: "⏸️ Sistem Hukuman Zero-Day dimatiin dulu ya do. Ketik /hukuman nyala kalau mau aktifin lagi." };
  }

  if (low === "nyala" || low === "on") {
    h.aktif = true;
    return { ok: true, berubah: true, pesan: "✅ Sistem Hukuman Zero-Day AKTIF lagi! Jangan sampai 0 progres seharian ya do 🔥" };
  }

  if (low.startsWith("denda ")) {
    const val = parseNominalDenda(s.slice(6).trim());
    if (val < 0) {
      return { ok: false, berubah: false, pesan: "Nominal nggak kebaca nih do. Contoh: /hukuman denda 20rb atau /hukuman denda 0" };
    }
    h.denda_nominal = val;
    return {
      ok: true,
      berubah: true,
      pesan:
        val === 0
          ? "✅ Denda Mager dinonaktifkan (Rp 0) — sekarang cuma pakai Misi Penebusan aja ya do."
          : `✅ Denda Mager diubah ke *${formatRp(val)}* (otomatis pindah ke Dana Darurat kalau 0 tugas selesai seharian)!`,
    };
  }

  if (low.startsWith("tambah ")) {
    const teks = s.slice(7).trim().slice(0, 140);
    if (teks.length < 4) {
      return { ok: false, berubah: false, pesan: "Tulis hukuman minimal 4 huruf ya (contoh: /hukuman tambah Push-up 25x)." };
    }
    if (h.daftar.some((x) => x.toLowerCase() === teks.toLowerCase())) {
      return { ok: false, berubah: false, pesan: `Hukuman "${teks}" udah ada di daftar kok do.` };
    }
    h.daftar = [...h.daftar, teks].slice(-MAX_DAFTAR_HUKUMAN);
    return { ok: true, berubah: true, pesan: `✅ Hukuman baru ditambahkan: "${teks}" (total ${h.daftar.length} misi penebusan)!` };
  }

  if (low.startsWith("hapus ")) {
    const target = s.slice(6).trim();
    const num = Number(target);
    if (Number.isInteger(num) && num >= 1 && num <= h.daftar.length) {
      const dibuang = h.daftar[num - 1];
      h.daftar = h.daftar.filter((_, i) => i !== num - 1);
      if (h.daftar.length === 0) h.daftar = [...DAFTAR_HUKUMAN_DEFAULT];
      return { ok: true, berubah: true, pesan: `🗑️ Dihapus dari daftar hukuman: "${dibuang}".` };
    }
    const idx = h.daftar.findIndex((x) => x.toLowerCase().includes(target.toLowerCase()));
    if (idx !== -1) {
      const dibuang = h.daftar[idx];
      h.daftar = h.daftar.filter((_, i) => i !== idx);
      if (h.daftar.length === 0) h.daftar = [...DAFTAR_HUKUMAN_DEFAULT];
      return { ok: true, berubah: true, pesan: `🗑️ Dihapus dari daftar hukuman: "${dibuang}".` };
    }
    return { ok: false, berubah: false, pesan: "Nomor/kata hukuman nggak ketemu. Ketik /hukuman buat lihat nomornya." };
  }

  return { ok: false, berubah: false, pesan: "Perintah nggak dikenal. Ketik /hukuman buat lihat semua opsi ya do!" };
}
