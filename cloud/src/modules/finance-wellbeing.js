// Modul Tahap 2: Keuangan Cerdas & Anti-Burnout
// - Budget per kategori (peringatan 80% & 100%)
// - Prediksi saldo sampai gajian (100% dihitung kode, bukan AI)
// - Cek cocok saldo asli (/cocok)
// - Pecah tugas besar otomatis jadi langkah 15-30 menit (/pecah)
// - Mode Hari Berat (otomatis dari tidur < 6 jam atau /hariberat)
// - Streak Freeze (2x/bulan, hari sakit/libur nggak memutus streak)
// - Mode Senyap / Quiet Hours (/senyap 22:00-06:00)

const KATEGORI_LIST = ["Makan", "Transport", "Belanja", "Tagihan", "Gaji", "Lainnya"];
const MAX_FREEZE_PER_BULAN = 2;

function formatRp(angka) {
  const neg = angka < 0 ? "-" : "";
  return neg + "Rp " + Math.abs(Math.round(Number(angka) || 0)).toLocaleString("id-ID");
}

function parseNominalBebas(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return 0;
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)?/);
  if (!m) return 0;
  const base = Number(m[1].replace(",", "."));
  if (!Number.isFinite(base)) return 0;
  const unit = m[2] || "";
  const mult = unit === "jt" || unit === "juta" ? 1_000_000 : unit ? 1_000 : 1;
  return Math.round(base * mult);
}

function normalisasiKategori(raw) {
  const s = String(raw || "").trim().toLowerCase();
  const cocok = KATEGORI_LIST.find((k) => k.toLowerCase() === s);
  if (cocok) return cocok;
  if (s.includes("makan") || s.includes("minum") || s.includes("kopi") || s.includes("jajan")) return "Makan";
  if (s.includes("trans") || s.includes("bensin") || s.includes("ojek") || s.includes("grab")) return "Transport";
  if (s.includes("belanj") || s.includes("shop")) return "Belanja";
  if (s.includes("tagih") || s.includes("listrik") || s.includes("wifi") || s.includes("kos")) return "Tagihan";
  return null;
}

// --- 1. Budget per Kategori ---

export function aturBudgetKategori(data, arg = "") {
  data.pengaturan = data.pengaturan || {};
  data.pengaturan.budgetKategori = data.pengaturan.budgetKategori || {};
  const s = String(arg || "").trim();

  // Atur tanggal gajian: /budget gajian 25
  const mGajian = s.match(/^gajian\s+(\d{1,2})$/i);
  if (mGajian) {
    const tgl = Math.min(28, Math.max(1, Number(mGajian[1])));
    data.pengaturan.tanggalGajian = tgl;
    return {
      ok: true,
      pesan: `✅ Sip! Tanggal gajian diset tiap tanggal ${tgl} ya do. Ketik /prediksi buat cek estimasi saldo sampai gajian!`,
    };
  }

  // Format: /budget Makan 800rb  atau  /budget Makan hapus
  const parts = s.split(/\s+/);
  if (parts.length >= 2) {
    const kat = normalisasiKategori(parts[0]);
    if (!kat) {
      return {
        ok: false,
        pesan: `Kategori nggak ketemu. Pilih salah satu: ${KATEGORI_LIST.filter((k) => k !== "Gaji").join(", ")}.`,
      };
    }
    if (/^(hapus|nol|0|reset)$/i.test(parts[1])) {
      delete data.pengaturan.budgetKategori[kat];
      return { ok: true, pesan: `🧹 Budget kategori ${kat} udah dihapus ya do.` };
    }
    const nominal = parseNominalBebas(parts.slice(1).join(" "));
    if (nominal < 10_000) {
      return { ok: false, pesan: "Nominal budget minimal Rp 10.000 ya (contoh: /budget Makan 800rb)." };
    }
    data.pengaturan.budgetKategori[kat] = nominal;
    return {
      ok: true,
      pesan: `✅ Budget kategori *${kat}* diset ${formatRp(nominal)}/bulan! Nadia bakal otomatis kasih warning pas tembus 80% & 100%.`,
    };
  }

  return { ok: false, pesan: "" };
}

export function cekPeringatanBudgetKategori(item, transaksi = [], pengaturan = {}, kunciBulan = "") {
  if (!item || item.tipe !== "keluar") return "";
  const mapBudget = pengaturan?.budgetKategori || {};
  const kat = item.kategori || "Lainnya";
  const batas = Number(mapBudget[kat]) || 0;
  if (batas <= 0) return "";

  const totalKat = transaksi
    .filter((t) => t && t.tipe === "keluar" && (t.kategori || "Lainnya") === kat && (!kunciBulan || t.bulan === kunciBulan))
    .reduce((acc, t) => acc + (Number(t.jumlah) || 0), 0);

  const persen = Math.round((totalKat / batas) * 100);
  if (persen >= 100) {
    return `🚨 Budget kategori ${kat} udah tembus ${persen}% (${formatRp(totalKat)} / ${formatRp(batas)}) bulan ini — rem dulu ya do!`;
  }
  if (persen >= 80) {
    return `⚠️ Budget kategori ${kat} udah ${persen}% (${formatRp(totalKat)} / ${formatRp(batas)}) bulan ini, hati-hati ya!`;
  }
  return "";
}

export function formatRingkasanBudgetKategori(transaksi = [], pengaturan = {}, kunciBulan = "") {
  const mapBudget = pengaturan?.budgetKategori || {};
  const entries = Object.entries(mapBudget).filter(([, v]) => Number(v) > 0);
  if (entries.length === 0) {
    return (
      "📊 Belum ada budget per kategori yang diatur.\n" +
      "Contoh set:\n" +
      "- /budget Makan 800rb\n" +
      "- /budget Belanja 500rb\n" +
      "- /budget gajian 25"
    );
  }
  const perKat = Object.create(null);
  for (const t of transaksi) {
    if (t && t.tipe === "keluar" && (!kunciBulan || t.bulan === kunciBulan)) {
      const k = t.kategori || "Lainnya";
      perKat[k] = (perKat[k] || 0) + (Number(t.jumlah) || 0);
    }
  }
  const baris = entries.map(([kat, batas]) => {
    const pakai = perKat[kat] || 0;
    const persen = Math.round((pakai / Number(batas)) * 100);
    const ikon = persen >= 100 ? "🚨" : persen >= 80 ? "⚠️" : "✅";
    return `${ikon} ${kat}: ${formatRp(pakai)} / ${formatRp(batas)} (${persen}%)`;
  });
  return `📊 Budget Kategori Bulan Ini:\n${baris.join("\n")}\n\n(Ubah: /budget Makan 900rb • Gajian tgl ${pengaturan?.tanggalGajian || 25})`;
}

// --- 2. Prediksi Saldo Sampai Gajian (100% Matematika Kode) ---

export function hitungPrediksiGajian(transaksi = [], saldoHarian = 0, pengaturan = {}, nowWIB = new Date()) {
  const tglGajian = Math.min(28, Math.max(1, Number(pengaturan?.tanggalGajian) || 25));
  const y = nowWIB.getUTCFullYear();
  const m = nowWIB.getUTCMonth();
  const d = nowWIB.getUTCDate();

  let targetGajian = new Date(Date.UTC(y, m, tglGajian));
  if (d >= tglGajian) {
    targetGajian = new Date(Date.UTC(y, m + 1, tglGajian));
  }
  const hariIniUTC = new Date(Date.UTC(y, m, d));
  const hariMenujuGajian = Math.max(1, Math.round((targetGajian - hariIniUTC) / 86_400_000));

  // Hitung rata-rata pengeluaran harian 14 hari terakhir (hanya Kantong Harian keluar)
  const nowMs = nowWIB.getTime() - 7 * 3600 * 1000;
  const batas14Hari = nowMs - 14 * 86_400_000;
  let total14Hari = 0;
  const hariUnik = new Set();
  for (const t of transaksi) {
    if (!t || t.tipe !== "keluar") continue;
    const kantong = t.kantong || "Harian";
    if (kantong !== "Harian") continue;
    if (Number(t.id) >= batas14Hari) {
      total14Hari += Number(t.jumlah) || 0;
      if (t.tanggal) hariUnik.add(t.tanggal);
    }
  }
  const pembagiHari = Math.max(1, Math.min(14, hariUnik.size || 1));
  const rataHarian = Math.round(total14Hari / pembagiHari);
  const estimasiKeluar = rataHarian * hariMenujuGajian;
  const proyeksiSisa = Math.round(saldoHarian - estimasiKeluar);
  const batasAmanHarian = saldoHarian > 0 ? Math.floor(saldoHarian / hariMenujuGajian) : 0;

  return {
    tglGajian,
    hariMenujuGajian,
    saldoHarian: Math.round(saldoHarian),
    rataHarian,
    estimasiKeluar,
    proyeksiSisa,
    batasAmanHarian,
    status: proyeksiSisa < 0 ? "defisit" : proyeksiSisa < rataHarian * 3 ? "mepet" : "aman",
  };
}

export function formatPrediksiGajian(hasil) {
  const badge =
    hasil.status === "defisit"
      ? "🚨 Hati-hati boncos sebelum gajian!"
      : hasil.status === "mepet"
        ? "⚠️ Agak mepet nih, jaga ritme jajan ya!"
        : "✅ Aman terkendali sampai gajian!";

  return (
    `🔮 Prediksi Saldo Sampai Gajian (Tgl ${hasil.tglGajian}):\n` +
    `- Sisa waktu: ${hasil.hariMenujuGajian} hari lagi\n` +
    `- Saldo Harian sekarang: ${formatRp(hasil.saldoHarian)}\n` +
    `- Rata-rata keluar/hari (14h): ${formatRp(hasil.rataHarian)}\n` +
    `- Estimasi sisa pas gajian: ${formatRp(hasil.proyeksiSisa)}\n` +
    `- Batas aman jajan/hari: ${formatRp(hasil.batasAmanHarian)}/hari\n\n` +
    `${badge}\n(Ganti tgl gajian: /budget gajian <1-28>)`
  );
}

// --- 3. Cek Cocok Saldo Asli (/cocok) ---

export function hitungSelisihSaldo(saldoTercatat, saldoAsliInput) {
  const asli = parseNominalBebas(saldoAsliInput);
  const tercatat = Math.round(Number(saldoTercatat) || 0);
  const selisih = asli - tercatat;
  return {
    saldoTercatat: tercatat,
    saldoAsli: asli,
    selisih,
    cocok: selisih === 0,
    tipePenyesuaian: selisih >= 0 ? "masuk" : "keluar",
    jumlahPenyesuaian: Math.abs(selisih),
  };
}

// --- 4. Pecah Tugas Besar Otomatis (/pecah) ---

export function bangunPromptPecahTugas(namaTugas) {
  return [
    {
      role: "system",
      content:
        "Kamu adalah Nadia, asisten produktivitas Gen Z untuk Aldo. " +
        "Pecah 1 tugas besar menjadi 3 sampai 5 langkah kecil konkret yang masing-masing bisa dikerjakan dalam 15-30 menit.\n" +
        "ATURAN:\n" +
        "- Mulai tiap langkah dengan kata kerja aksi singkat (maks 65 karakter).\n" +
        "- Sertakan estimasi durasi singkat di akhir, mis. '(20m)'.\n" +
        '- Kembalikan HANYA JSON array string valid tanpa markdown ```, contoh: ["Riset referensi 3 contoh (15m)","Buat kerangka utama (20m)","Rapikan hasil final (20m)"]',
    },
    {
      role: "user",
      content: `Pecah tugas ini jadi langkah kecil 15-30 menit: "${String(namaTugas || "").slice(0, 180)}"`,
    },
  ];
}

export function parseLangkahKecil(rawText, namaTugas = "") {
  const str = String(rawText || "").trim();
  let arr = null;
  try {
    arr = JSON.parse(str);
  } catch {
    const m = str.match(/\[[\s\S]*\]/);
    if (m) {
      try {
        arr = JSON.parse(m[0]);
      } catch {
        arr = null;
      }
    }
  }

  const hasil = Array.isArray(arr)
    ? arr
        .map((x) => String(x || "").trim().slice(0, 90))
        .filter((x) => x.length >= 4)
        .slice(0, 5)
    : [];

  if (hasil.length >= 2) return hasil;

  const singkat = String(namaTugas || "tugas ini").trim().slice(0, 45);
  return [
    `Siapkan bahan & catatan awal untuk ${singkat} (15m)`,
    `Kerjakan bagian inti pertama dari ${singkat} (25m)`,
    `Review cepat & rapikan hasil ${singkat} (15m)`,
  ];
}

// --- 5. Mode Hari Berat (Low-Energy / Anti-Burnout) ---

export function deteksiHariBerat(data = {}, hariIniISO = "") {
  const manualAktif = Boolean(hariIniISO && data?.mode_hari_berat_tgl === hariIniISO);
  const tidur = Number(data?.kesehatan?.jam_tidur) || 0;
  const kurangTidur = tidur > 0 && tidur < 6;
  return {
    aktif: manualAktif || kurangTidur,
    alasan: manualAktif
      ? "Mode Hari Berat kamu aktifkan manual"
      : kurangTidur
        ? `Tidurmu baru ${tidur} jam dari Redmi Watch`
        : "",
    manual: manualAktif,
    kurangTidur,
  };
}

export function saringTugasHariBerat(daftarTugas = [], hariIniISO = "", batas = 3) {
  const belum = (Array.isArray(daftarTugas) ? daftarTugas : []).filter((t) => t && !t.selesai);
  const skor = (t) => {
    if (t.deadline && hariIniISO) {
      if (t.deadline < hariIniISO) return 0; // telat paling penting
      if (t.deadline === hariIniISO) return 1; // hari ini
      return 2; // ada deadline
    }
    return 3; // tanpa deadline
  };
  return belum
    .slice()
    .sort((a, b) => {
      const sa = skor(a);
      const sb = skor(b);
      if (sa !== sb) return sa - sb;
      return String(a.deadline || "9999-99-99").localeCompare(String(b.deadline || "9999-99-99"));
    })
    .slice(0, batas);
}

// --- 6. Streak Freeze (2x/bulan) ---

export function aktifkanStreakFreeze(data, hariIniISO, kunciBulan) {
  const s = { ...(data.streak || { hari: 0, terakhir: "", xp: 0, terbaik: 0 }) };
  const terpakaiBulanIni = s.freeze_bulan === kunciBulan ? Number(s.freeze_terpakai) || 0 : 0;

  if (s.freeze_tgl === hariIniISO) {
    return {
      ok: true,
      sisa: Math.max(0, MAX_FREEZE_PER_BULAN - terpakaiBulanIni),
      pesan: `🛡️ Streak Freeze udah aktif buat hari ini (${hariIniISO})! Istirahat tenang aja do, streak ${s.hari || 0} harimu aman.`,
    };
  }

  if (terpakaiBulanIni >= MAX_FREEZE_PER_BULAN) {
    return {
      ok: false,
      sisa: 0,
      pesan: `Jatah Streak Freeze bulan ini (${MAX_FREEZE_PER_BULAN}/${MAX_FREEZE_PER_BULAN}) udah kepakai semua ya do. Reset otomatis awal bulan depan!`,
    };
  }

  s.freeze_bulan = kunciBulan;
  s.freeze_terpakai = terpakaiBulanIni + 1;
  s.freeze_tgl = hariIniISO;
  data.streak = s;

  const sisa = MAX_FREEZE_PER_BULAN - s.freeze_terpakai;
  return {
    ok: true,
    sisa,
    pesan:
      `🛡️ Streak Freeze AKTIF buat hari ini (${hariIniISO})!\n` +
      `Streak ${s.hari || 0} harimu nggak bakal putus walau hari ini lagi sakit/libur. Sisa jatah bulan ini: ${sisa}/${MAX_FREEZE_PER_BULAN}.`,
  };
}

export function apakahStreakTerlindungiFreeze(streakObj, kemarinISO, duaHariLaluISO) {
  if (!streakObj || typeof streakObj !== "object") return false;
  // Jika kemarin pakai freeze dan terakhir aktif adalah 2 hari lalu (atau kemarin), streak tetap lanjut!
  if (streakObj.freeze_tgl === kemarinISO && (streakObj.terakhir === duaHariLaluISO || streakObj.terakhir === kemarinISO)) {
    return true;
  }
  return false;
}

// --- 7. Mode Senyap / Quiet Hours (/senyap) ---

function menitDariJam(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return -1;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return -1;
  return h * 60 + min;
}

export function aturJamSenyap(data, arg = "") {
  data.pengaturan = data.pengaturan || {};
  const s = String(arg || "").trim().toLowerCase();

  if (!s || s === "status") {
    const js = data.pengaturan.jamSenyap;
    if (!js || !js.aktif) {
      return {
        ok: true,
        pesan:
          "🔕 Mode Senyap saat ini: MATI.\n" +
          "Pasang jam istirahat biar Nadia nggak kirim pesan proaktif:\n" +
          "Contoh: /senyap 22:00-06:00",
      };
    }
    return {
      ok: true,
      pesan: `🔕 Mode Senyap AKTIF: ${js.mulai} – ${js.selesai} WIB.\nKetik /senyap mati untuk menonaktifkan.`,
    };
  }

  if (/^(mati|off|nonaktif|hapus)$/i.test(s)) {
    data.pengaturan.jamSenyap = { aktif: false, mulai: "", selesai: "" };
    return { ok: true, pesan: "🔔 Mode Senyap dimatikan. Semua check-in proaktif jalan normal lagi ya do." };
  }

  const m = s.match(/(\d{1,2}[:.]\d{2})\s*[-–sampai]+\s*(\d{1,2}[:.]\d{2})/);
  if (!m) {
    return {
      ok: false,
      pesan: "Format belum pas nih do. Contoh yang benar: /senyap 22:00-06:00 atau /senyap mati",
    };
  }

  const mulai = m[1].replace(".", ":").padStart(5, "0");
  const selesai = m[2].replace(".", ":").padStart(5, "0");
  if (menitDariJam(mulai) < 0 || menitDariJam(selesai) < 0 || mulai === selesai) {
    return { ok: false, pesan: "Jam nggak valid nih do (harus 00:00-23:59 dan jam mulai ≠ jam selesai)." };
  }

  data.pengaturan.jamSenyap = { aktif: true, mulai, selesai };
  return {
    ok: true,
    pesan: `🔕 Mode Senyap dipasang: *${mulai} – ${selesai} WIB*!\nNadia nggak akan nge-ping proaktif di jam itu biar istirahatmu tenang.`,
  };
}

export function sedangModeSenyap(pengaturan = {}, nowWIB = new Date()) {
  const js = pengaturan?.jamSenyap;
  if (!js || !js.aktif) return false;
  const start = menitDariJam(js.mulai);
  const end = menitDariJam(js.selesai);
  if (start < 0 || end < 0) return false;
  const nowMin = nowWIB.getUTCHours() * 60 + nowWIB.getUTCMinutes();
  if (start < end) {
    return nowMin >= start && nowMin < end;
  }
  // Lintas tengah malam, mis. 22:00 -> 06:00
  return nowMin >= start || nowMin < end;
}
