// Modul 2: Jadwal & Pengingat Kustom (Sekali Jalan, Harian, Mingguan, Snooze 15m, Cron Window 5 Menit + Lintas Tengah Malam)

const MAX_JADWAL = 40;
const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function defaultWIB() {
  return new Date(Date.now() + 7 * 3600 * 1000);
}

function buatIdUnik(daftar = []) {
  const maxId = daftar.reduce((m, x) => Math.max(m, Number(x?.id) || 0), 0);
  return Math.max(Date.now(), maxId + 1);
}

export function formatTanggalWIB(d) {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function formatJamWIB(d) {
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function normalisasiJam(jamInput) {
  const s = String(jamInput || "")
    .trim()
    .replace(/\s*(wib|wita|wit)\s*$/i, "")
    .replace(/\./g, ":");
  const m = s.match(/^(\d{1,2}):(\d{1,2})(?::\d{2})?$/);
  if (!m) return "";
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return "";
  }
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function jamKeMenit(jamHHMM) {
  const [h, m] = jamHHMM.split(":").map(Number);
  return h * 60 + m;
}

function parseStampKeMs(stamp) {
  const m = String(stamp || "").match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/);
  if (!m) return NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0);
}

function nowMenitMs(nowWIB) {
  return Date.UTC(
    nowWIB.getUTCFullYear(),
    nowWIB.getUTCMonth(),
    nowWIB.getUTCDate(),
    nowWIB.getUTCHours(),
    nowWIB.getUTCMinutes(),
    0
  );
}

function normalisasiHari(hariInput, fallbackHari) {
  const petaHari = Object.assign(Object.create(null), {
    minggu: 0, min: 0, ahad: 0, sunday: 0, sun: 0,
    senin: 1, sen: 1, monday: 1, mon: 1,
    selasa: 2, sel: 2, tuesday: 2, tue: 2,
    rabu: 3, rab: 3, wednesday: 3, wed: 3,
    kamis: 4, kam: 4, thursday: 4, thu: 4,
    jumat: 5, jum: 5, "jum'at": 5, friday: 5, fri: 5,
    sabtu: 6, sab: 6, saturday: 6, sat: 6,
  });
  const arr = Array.isArray(hariInput) ? hariInput : hariInput !== undefined ? [hariInput] : [];
  const unik = new Set();
  for (const h of arr) {
    if (typeof h === "number" && Number.isInteger(h)) {
      if (h >= 0 && h <= 6) unik.add(h);
      else if (h === 7) unik.add(0); // ISO Sunday = 7
    } else if (typeof h === "string") {
      const low = h.trim().toLowerCase();
      if (/^[0-6]$/.test(low)) unik.add(Number(low));
      else if (low === "7") unik.add(0);
      else if (Object.hasOwn(petaHari, low)) unik.add(petaHari[low]);
    }
  }
  if (unik.size === 0 && Number.isInteger(fallbackHari)) {
    unik.add(fallbackHari);
  }
  return [...unik].sort((a, b) => a - b);
}

function cariJadwalCocok(daftar, id, kataKunci) {
  if (id !== undefined && id !== null && String(id).trim() !== "") {
    const byId = daftar.find((j) => String(j.id) === String(id));
    if (byId) return byId;
  }
  const q = String(kataKunci || "").trim().toLowerCase();
  if (q.length < 3) return null;
  const exact = daftar.find((j) => String(j.judul || "").toLowerCase() === q);
  if (exact) return exact;
  return daftar.find((j) => String(j.judul || "").toLowerCase().includes(q)) || null;
}

function pangkasJadwalAman(daftar, batas) {
  if (daftar.length <= batas) return daftar;
  // Buang pengingat sekali jalan yang sudah nonaktif & tanpa snooze sebelum menyentuh jadwal aktif
  const aktif = daftar.filter((j) => j.aktif || j.snooze_sampai);
  const arsip = daftar.filter((j) => !j.aktif && !j.snooze_sampai);
  const slotArsip = Math.max(0, batas - aktif.length);
  return [...aktif.slice(-batas), ...arsip.slice(-slotArsip)];
}

function apakahSnoozeMasihAktif(snoozeStamp, nowWIB) {
  if (!snoozeStamp) return false;
  const snoozeMs = parseStampKeMs(snoozeStamp);
  if (Number.isNaN(snoozeMs)) return false;
  const diffMenit = (nowMenitMs(nowWIB) - snoozeMs) / 60000;
  return diffMenit < 15;
}

export function kelolaJadwal(data, payload = {}, nowWIB = defaultWIB()) {
  if (!Array.isArray(data.jadwal)) data.jadwal = [];
  const aksi = String(payload.aksi || "tambah").trim().toLowerCase();

  if (aksi === "tambah") {
    const judul = String(payload.judul || "").trim().slice(0, 140);
    if (!judul) return { ok: false, pesan: "Judul pengingat tidak boleh kosong." };

    const jam = normalisasiJam(payload.jam);
    if (!jam) {
      return { ok: false, pesan: "Format jam tidak valid. Gunakan HH:MM (contoh: 15:30)." };
    }

    const ulangRaw = String(payload.ulang || "sekali").trim().toLowerCase();
    const ulang =
      ulangRaw === "harian" || ulangRaw === "setiap hari"
        ? "harian"
        : ulangRaw === "mingguan"
          ? "mingguan"
          : "sekali";

    const tglSekarang = formatTanggalWIB(nowWIB);
    let tanggal = "";
    if (ulang === "sekali") {
      const tglRaw = String(payload.tanggal || "").trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(tglRaw)) {
        tanggal = tglRaw;
      } else {
        const menitSekarang = nowWIB.getUTCHours() * 60 + nowWIB.getUTCMinutes();
        const menitJadwal = jamKeMenit(jam);
        if (menitJadwal >= menitSekarang) {
          tanggal = tglSekarang;
        } else {
          const besok = new Date(nowWIB.getTime() + 86400 * 1000);
          tanggal = formatTanggalWIB(besok);
        }
      }
    }

    const hari = ulang === "mingguan" ? normalisasiHari(payload.hari, nowWIB.getUTCDay()) : [];

    const duplikat = data.jadwal.some(
      (j) =>
        j.aktif &&
        String(j.judul || "").toLowerCase() === judul.toLowerCase() &&
        j.jam === jam &&
        j.ulang === ulang &&
        (ulang !== "sekali" || j.tanggal === tanggal)
    );
    if (duplikat) {
      return { ok: false, pesan: `Pengingat "${judul}" jam ${jam} sudah ada.` };
    }

    const item = {
      id: buatIdUnik(data.jadwal),
      judul,
      jam,
      tanggal,
      ulang,
      hari,
      aktif: true,
      terakhir_kirim: "",
      terakhir_selesai: "",
      snooze_sampai: "",
    };
    data.jadwal.push(item);
    data.jadwal = pangkasJadwalAman(data.jadwal, MAX_JADWAL);

    const ketWaktu =
      ulang === "harian"
        ? `setiap hari jam ${jam} WIB`
        : ulang === "mingguan"
          ? `tiap ${hari.map((h) => NAMA_HARI[h]).join(", ")} jam ${jam} WIB`
          : `${tanggal} jam ${jam} WIB`;

    return { ok: true, jadwal: item, pesan: `Pengingat dipasang: ${judul} (${ketWaktu})` };
  }

  const target = cariJadwalCocok(data.jadwal, payload.id, payload.kata_kunci || payload.judul);
  if (!target) {
    return { ok: false, pesan: "Jadwal pengingat tidak ditemukan." };
  }

  if (aksi === "hapus") {
    data.jadwal = data.jadwal.filter((j) => j.id !== target.id);
    return { ok: true, jadwal: target, pesan: `Pengingat dihapus: ${target.judul}` };
  }

  if (aksi === "nonaktif") {
    target.aktif = false;
    target.snooze_sampai = "";
    return { ok: true, jadwal: target, pesan: `Pengingat dimatikan: ${target.judul}` };
  }

  return { ok: false, pesan: `Aksi jadwal tidak dikenal: ${aksi}` };
}

function cariStampJatuhTempoReguler(item, nowWIB) {
  if (!item.aktif) return "";
  const jam = normalisasiJam(item.jam);
  if (!jam) return "";

  const nowMs = nowMenitMs(nowWIB);
  const kandidatHari = [nowWIB];
  // Tangani lintas tengah malam (23:56..23:59 dicek oleh cron 00:00..00:03 hari berikutnya)
  if (nowWIB.getUTCHours() === 0 && nowWIB.getUTCMinutes() < 5) {
    kandidatHari.push(new Date(nowWIB.getTime() - 86400 * 1000));
  }

  for (const refDate of kandidatHari) {
    const tgl = formatTanggalWIB(refDate);
    const hariIdx = refDate.getUTCDay();
    const stamp = `${tgl} ${jam}`;
    const occMs = parseStampKeMs(stamp);
    if (Number.isNaN(occMs)) continue;

    const selisihMenit = (nowMs - occMs) / 60000;
    if (selisihMenit < 0 || selisihMenit >= 5) continue;
    if (item.terakhir_kirim === stamp) continue;

    if (item.ulang === "sekali" && item.tanggal === tgl) return stamp;
    if (item.ulang === "harian") return stamp;
    if (item.ulang === "mingguan" && Array.isArray(item.hari) && item.hari.includes(hariIdx)) {
      return stamp;
    }
  }

  return "";
}

export function apakahJadwalJatuhTempo(item, nowWIB = defaultWIB()) {
  if (!item || typeof item !== "object") return false;
  const nowMs = nowMenitMs(nowWIB);

  // 1. Cek snooze terlebih dahulu
  if (item.snooze_sampai) {
    const snoozeMs = parseStampKeMs(item.snooze_sampai);
    if (!Number.isNaN(snoozeMs)) {
      const diffMenit = (nowMs - snoozeMs) / 60000;
      if (diffMenit >= 0 && diffMenit < 15 && item.terakhir_kirim !== item.snooze_sampai) {
        return true;
      }
    }
  }

  // 2. Cek jadwal reguler (termasuk lintas tengah malam 23:56-23:59 -> 00:00)
  return Boolean(cariStampJatuhTempoReguler(item, nowWIB));
}

export function cariPengingatJatuhTempo(daftarJadwal = [], nowWIB = defaultWIB()) {
  if (!Array.isArray(daftarJadwal) || daftarJadwal.length === 0) return [];
  const nowMs = nowMenitMs(nowWIB);
  const due = [];
  for (const item of daftarJadwal) {
    // Bersihkan snooze kadaluarsa (> 15 menit lewat) agar tidak jadi ghost reminder
    if (item && item.snooze_sampai) {
      const snoozeMs = parseStampKeMs(item.snooze_sampai);
      if (Number.isNaN(snoozeMs) || (nowMs - snoozeMs) / 60000 >= 15) {
        item.snooze_sampai = "";
      }
    }
    if (apakahJadwalJatuhTempo(item, nowWIB)) {
      due.push(item);
    }
  }
  return due;
}

export function tandaiPengingatTerkirim(item, nowWIB = defaultWIB()) {
  if (!item) return;
  const nowMs = nowMenitMs(nowWIB);

  if (item.snooze_sampai) {
    const snoozeMs = parseStampKeMs(item.snooze_sampai);
    const diffMenit = (nowMs - snoozeMs) / 60000;
    if (!Number.isNaN(snoozeMs) && diffMenit >= 0 && diffMenit < 15) {
      item.terakhir_kirim = item.snooze_sampai;
      item.snooze_sampai = "";
      if (item.ulang === "sekali") item.aktif = false;
      return;
    }
  }

  const stampCocok = cariStampJatuhTempoReguler(item, nowWIB);
  item.terakhir_kirim = stampCocok || `${formatTanggalWIB(nowWIB)} ${item.jam}`;
  if (item.ulang === "sekali") {
    item.aktif = false;
  }
}

export function snoozePengingat(data, jadwalId, nowWIB = defaultWIB(), menitTambahan = 15) {
  const daftar = Array.isArray(data?.jadwal) ? data.jadwal : [];
  const item = daftar.find((j) => String(j.id) === String(jadwalId));
  if (!item) return { ok: false, pesan: "Pengingat tidak ditemukan." };

  const targetWIB = new Date(nowWIB.getTime() + menitTambahan * 60 * 1000);
  const targetTanggal = formatTanggalWIB(targetWIB);
  const targetJam = formatJamWIB(targetWIB);
  const stamp = `${targetTanggal} ${targetJam}`;

  item.snooze_sampai = stamp;
  if (item.terakhir_kirim === stamp) {
    item.terakhir_kirim = "";
  }
  return {
    ok: true,
    item,
    targetTanggal,
    targetJam,
    pesan: `Oke siap! "${item.judul}" di-snooze ke jam ${targetJam} WIB (${targetTanggal}).`,
  };
}

export function selesaikanPengingat(data, jadwalId, nowWIB = defaultWIB()) {
  const daftar = Array.isArray(data?.jadwal) ? data.jadwal : [];
  const item = daftar.find((j) => String(j.id) === String(jadwalId));
  if (!item) return { ok: false, pesan: "Pengingat tidak ditemukan." };

  const kunciSelesai = item.terakhir_kirim || `${formatTanggalWIB(nowWIB)} ${item.jam}`;
  if (item.terakhir_selesai === kunciSelesai) {
    return {
      ok: false,
      item,
      pesan: `Pengingat "${item.judul}" udah ditandai beres sebelumnya kok!`,
    };
  }
  if (item.ulang === "sekali" && !item.aktif && !item.snooze_sampai && item.terakhir_selesai) {
    return {
      ok: false,
      item,
      pesan: `Pengingat "${item.judul}" memang sudah selesai sebelumnya.`,
    };
  }

  item.terakhir_selesai = kunciSelesai;
  item.snooze_sampai = "";
  if (item.ulang === "sekali") {
    item.aktif = false;
  }
  return {
    ok: true,
    item,
    pesan: `Mantap! Pengingat "${item.judul}" ditandai beres (+10 XP)!`,
  };
}

export function ambilJadwalHariIni(daftarJadwal = [], nowWIB = defaultWIB()) {
  const tgl = formatTanggalWIB(nowWIB);
  const hariIni = nowWIB.getUTCDay();
  return (daftarJadwal || [])
    .filter((j) => {
      const snzAktif = apakahSnoozeMasihAktif(j.snooze_sampai, nowWIB);
      if (!j.aktif && !snzAktif) return false;
      if (snzAktif && j.snooze_sampai.startsWith(tgl)) return true;
      if (!j.aktif) return false;
      if (j.ulang === "harian") return true;
      if (j.ulang === "sekali") return j.tanggal === tgl;
      if (j.ulang === "mingguan") return Array.isArray(j.hari) && j.hari.includes(hariIni);
      return false;
    })
    .sort((a, b) => String(a.jam || "").localeCompare(String(b.jam || "")));
}

export function formatDaftarJadwal(daftarJadwal = [], nowWIB = defaultWIB()) {
  const aktif = (daftarJadwal || []).filter(
    (j) => j.aktif || apakahSnoozeMasihAktif(j.snooze_sampai, nowWIB)
  );
  if (aktif.length === 0) {
    return (
      "Belum ada pengingat kustom yang aktif nih!\n\n" +
      "Cukup chat biasa ke Nadia kayak:\n" +
      "- 'ingetin jam 15:30 bayar kos'\n" +
      "- 'pasang pengingat harian jam 08:00 minum vitamin'\n" +
      "- 'setiap Senin jam 20:00 evaluasi mingguan'\n" +
      "Atau ketik /jadwal 15:30 Bayar kos"
    );
  }

  const terurut = [...aktif].sort((a, b) => String(a.jam || "").localeCompare(String(b.jam || "")));
  const baris = terurut
    .map((j, i) => {
      const label =
        j.ulang === "harian"
          ? "Harian"
          : j.ulang === "mingguan"
            ? `Mingguan (${(j.hari || []).map((h) => NAMA_HARI[h]).join(", ")})`
            : j.tanggal || "Sekali";
      const snz = apakahSnoozeMasihAktif(j.snooze_sampai, nowWIB)
        ? ` [⏰ snooze ${j.snooze_sampai.slice(11)}]`
        : "";
      return `${i + 1}. ⏰ ${j.jam} WIB — ${j.judul} (${label})${snz}`;
    })
    .join("\n");

  return (
    `🗓️ JADWAL & PENGINGAT AKTIF:\n\n${baris}\n\n` +
    "Ketik /jadwal hapus <nomor> atau langsung chat ke Nadia buat tambah/hapus jadwal ya!"
  );
}

export function buatTombolPengingat(jadwalItem) {
  return {
    inline_keyboard: [
      [
        { text: "✅ Beres", callback_data: `jadwal:selesai:${jadwalItem.id}` },
        { text: "⏰ Snooze 15m", callback_data: `jadwal:snooze:${jadwalItem.id}` },
      ],
    ],
  };
}
